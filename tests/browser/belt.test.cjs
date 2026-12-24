const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

// The championship belt as an object: worn round a waist on the ramp, then
// loose between two pairs of hands.
async function cast(t, looks) {
  const { TextureLoader } = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  t.mock.method(TextureLoader.prototype, "loadAsync", async () => null);
  t.mock.method(globalThis, "fetch", async (file) => new Response(fs.readFileSync("ui/" + file)));
  return Promise.all(looks.map((look, i) => wrestler({ uid: "RM00" + (i + 1), look })));
}
const looks = ["male", "female"].flatMap((frame) =>
  ["Lean", "Heavy"].map((build) => ({
    frame,
    build,
    hair: "Short",
    skin: "#bd714a",
    gear: "#00afbf",
    attire: "Classic trunks",
  })),
);

test("a worn belt goes once round the waist, outside the skin and without folding back", async (t) => {
  const { waistline } = await import("../../ui/js/ringside-belt.mjs");
  const actors = await cast(t, looks);
  for (const { body } of actors) {
    const { geometry } = body.children[0];
    const { position, joints, weights } = geometry.attributes;
    // Skin of the hips and stomach at the belt's own height, arms left out.
    const skin = [];
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) - (geometry.userData.waist - 0.022);
      let trunk = 0;
      for (let j = 0; j < 4; j++) if (joints.getComponent(i, j) < 3) trunk += weights.getComponent(i, j);
      if (Math.abs(y) < 0.045 && trunk > 0.95) skin.push([position.getX(i) * body.scale.x, position.getZ(i)]);
    }
    assert.ok(skin.length > 40, skin.length + " points of skin");
    for (let level = 1; level <= 10; level++) {
      const line = waistline(geometry, body.scale, level);
      assert.ok(line.half > 0.38 && line.half < 0.75, "half a waist is " + line.half.toFixed(2) + " m");
      const curve = Array.from({ length: 121 }, (_, i) => line.at(-line.half + (i / 60) * line.half));
      const flat = curve.map(({ at }) => [at.x * body.scale.x, at.z]);
      let turned = 0;
      for (let i = 1; i < flat.length; i++) {
        const [a, b] = [flat[i - 1], flat[i]].map(([x, z]) => Math.atan2(x, z - 0.045));
        const step = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        assert.ok(step > -1e-3, "the belt folds back on itself");
        turned += step;
        assert.ok(Math.hypot(flat[i][0] - flat[i - 1][0], flat[i][1] - flat[i - 1][1]) < 0.03);
      }
      assert.ok(Math.abs(turned - 2 * Math.PI) < 0.12, "once round: " + turned.toFixed(2));
      // Every point of skin lies inside the curve, judged from its outward side.
      for (const [x, z] of skin) {
        const angle = Math.atan2(x, z - 0.045);
        const k = curve.reduce(
          (best, { normal }, i) =>
            normal.x * Math.sin(angle) + normal.z * Math.cos(angle) >
            curve[best].normal.x * Math.sin(angle) + curve[best].normal.z * Math.cos(angle)
              ? i
              : best,
          0,
        );
        const { normal } = curve[k];
        const gap = (flat[k][0] - x) * normal.x + (flat[k][1] - z) * normal.z;
        assert.ok(gap > 0, `level ${level} belt is ${(-gap).toFixed(3)} m under the skin`);
      }
    }
  }
  for (const actor of actors) actor.dispose();
});

test("the belt has a place on the finer body that a close shot brings in", async (t) => {
  const { wearBelt } = await import("../../ui/js/ringside-belt.mjs");
  const { refine } = await import("../../ui/js/ringside-detail.mjs");
  const actors = await cast(t, looks);
  for (const actor of actors) {
    const [skin] = actor.body.children;
    const plain = skin.geometry;
    skin.geometry = refine(plain);
    assert.ok(skin.geometry.attributes.position.count > plain.attributes.position.count);
    assert.equal(skin.geometry.userData.waist, plain.userData.waist);
    const { position } = wearBelt(actor, 7, null).geometry.attributes;
    let low = Infinity,
      high = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      assert.ok(Number.isFinite(position.getX(i) + y + position.getZ(i)), "every point of it is somewhere");
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    assert.ok(low > plain.userData.waist - 0.25 && high < plain.userData.waist + 0.25);
    actor.dispose();
  }
});

test("a worn belt moves with the hips and stomach, is lit with its wearer and casts a shadow", async (t) => {
  const { wearBelt } = await import("../../ui/js/ringside-belt.mjs");
  const { castLayer } = await import("../../ui/js/ringside-keylight.mjs");
  const [actor] = await cast(t, looks.slice(0, 1));
  const parts = actor.body.children.length;
  const belt = wearBelt(actor, 7, null);
  assert.equal(actor.body.children.length, parts + 1);
  const { joints, weights } = belt.geometry.attributes;
  for (let i = 0; i < joints.count; i++) {
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const w = weights.getComponent(i, j);
      sum += w;
      if (w) assert.ok(joints.getComponent(i, j) < 3, "only the pelvis and lower spine carry it");
    }
    assert.ok(Math.abs(sum - 1) < 1e-5);
  }
  const skin = actor.body.children[0].material.uniforms;
  const { lit, cast: shadow } = belt.userData;
  for (const name of ["stage", "shadowMap", "toLight", "bones"])
    assert.equal(lit.uniforms[name], skin[name], name + " is the wearer's own");
  assert.ok(belt.layers.isEnabled(castLayer) && belt.layers.isEnabled(0));
  assert.equal(shadow.vertexShader, lit.vertexShader);
  assert.doesNotMatch(shadow.fragmentShader, /shadowMap/);
  actor.dispose();
});

test("a loose belt hangs level between the hands, front to the crowd, and lies flat on the table", async (t) => {
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { looseBelt, beltGrips, beltSize } = await import("../../ui/js/ringside-belt.mjs");
  const [actor] = await cast(t, looks.slice(0, 1));
  for (let level = 1; level <= 10; level++) {
    const belt = looseBelt(level, null, actor);
    const { position } = belt.body.children[0].geometry.attributes;
    for (const heading of [0, 1.1, -2.4]) {
      const held = { at: new Vector3(0.3, 1.2, 0.8), heading, tilt: 0 };
      belt.place(held);
      const [left, right] = beltGrips(held);
      assert.ok(Math.abs(left.y - right.y) < 1e-6);
      assert.ok(Math.abs(left.distanceTo(right) - 2 * beltSize.grip) < 0.12);
      for (const grip of [left, right]) {
        let nearest = Infinity;
        for (let i = 0; i < position.count; i++)
          nearest = Math.min(nearest, grip.distanceTo(new Vector3().fromBufferAttribute(position, i)));
        assert.ok(nearest < 0.03, `level ${level} grip is ${nearest.toFixed(3)} m from the leather`);
      }
    }
    belt.place({ at: new Vector3(0, 0.5, 0), heading: 0, tilt: 0, flat: true });
    const heights = Array.from({ length: position.count }, (_, i) => position.getY(i));
    assert.ok(Math.max(...heights) - Math.min(...heights) < 0.1, "flat on the table");
    belt.dispose();
  }
  actor.dispose();
});

test("missing belt artwork leaves the match without a belt instead of stopping it", async (t) => {
  const { TextureLoader } = await import("../../ui/vendor/three/three.module.min.js");
  const { beltArt } = await import("../../ui/js/ringside-belt.mjs");
  t.mock.method(TextureLoader.prototype, "loadAsync", async () => {
    throw Error("offline");
  });
  assert.equal(await beltArt(3), null);
});
