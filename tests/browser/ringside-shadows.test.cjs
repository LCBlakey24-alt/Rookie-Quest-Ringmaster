const test = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");

test("one shadow batch follows the skinned boots, ramp, flexing mat and arbitrary seeks", async (t) => {
  const { Scene, TextureLoader } = await import("../../ui/vendor/three/three.module.min.js");
  const { contactShadows } = await import("../../ui/js/ringside-shadows.mjs");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  const { stance, entrance } = await import("../../ui/js/ringside-pose.mjs");
  const { rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  const { canvasDeck } = await import("../../ui/js/ringside-canvas.mjs");
  t.mock.method(TextureLoader.prototype, "loadAsync", async () => null);
  t.mock.method(globalThis, "fetch", async (file) => new Response(await readFile("ui/" + file)));
  const scene = new Scene();
  const batch = contactShadows(scene);
  assert.equal(scene.children.length, 1);
  const [mesh] = scene.children;
  const { geometry } = mesh;
  const { position, ends, penumbra } = geometry.attributes;
  const draw = (n, actor, walk = false, ground = null, outside = null) => {
    batch.begin(walk, ground, outside);
    for (let i = 0; i < n; i++) batch.add(actor);
    batch.end();
  };
  const close = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + " vs " + b);
  const verify = (height) => {
    const n = position.updateRanges[0].count / 3;
    for (let i = 0; i < n; i++) {
      close(position.getY(i), 0.005 + height(position.getX(i), position.getZ(i)));
    }
  };
  for (const frame of ["male", "female"]) {
    const look = { frame, hair: "Shaved", build: "Lean", skin: "#bd714a", gear: "#00afbf" };
    const actor = await wrestler({ uid: "RM001", look });
    actor.update(stance(), 0);
    draw(1, actor);
    const single = geometry.drawRange.count;
    const vertices = position.updateRanges[0].count / 3;
    const before = position.array.slice(0, 3 * vertices);
    // The boot projects along its facing direction. Lift the whole rig
    // and the patch moves away from the key, softens and grows.
    const sole = (vertices / 15) * 8;
    assert.ok(ends.getZ(sole) - ends.getX(sole) > 0.18);
    const heel = [ends.getX(sole), ends.getY(sole), penumbra.getX(sole), penumbra.getY(sole)];
    assert.ok(heel[3] > 0.61);
    actor.body.position.y += 0.7;
    draw(1, actor);
    close(ends.getX(sole) - heel[0], 0.14);
    close(ends.getY(sole) - heel[1], -0.28);
    assert.ok(penumbra.getX(sole) > heel[2] && penumbra.getY(sole) < 0.3 * heel[3]);

    actor.update(stance(), 1);
    draw(1, actor);
    assert.ok(ends.getZ(sole) - ends.getX(sole) < -0.18);
    const deck = canvasDeck();
    deck.update({ dt: 0.05 }, [{ x: 0, z: 0, dx: 0.23, dz: 0.14, weight: 1 }]);
    draw(5, actor, false, deck.height);
    const detailed = geometry.drawRange.count;
    assert.ok(detailed > single * 5);
    assert.ok(geometry.drawRange.start + detailed <= geometry.index.count);
    verify(deck.height);
    // A fight at ringside: two wrestlers and the referee over two floors fill
    // the batch, and legs down on the mats do not shade the canvas above them.
    draw(3, actor, false, deck.height, -0.995);
    assert.equal(geometry.drawRange.start + geometry.drawRange.count, geometry.index.count);
    const floors = () => {
      const n = position.updateRanges[0].count / 3;
      const down = Array.from({ length: n }, (_, i) => position.getY(i)).filter((y) => y < -0.9);
      return down.length / n;
    };
    assert.equal(floors(), 0.5);
    actor.body.position.y -= 1.2;
    actor.body.updateMatrixWorld(true);
    draw(1, actor, false, deck.height, -0.995);
    assert.ok(floors() > 0.6, floors() + " of the shadow is on the mats");
    actor.update(stance(), 1);
    const beat = { length: 7, gait: { start: 1.74, step: 0.293, swing: 0.89 } };
    actor.update(entrance({ beat, u: 0.4 }, 0, actor.body.scale), 0);
    draw(1, actor, true);
    assert.equal(geometry.drawRange.count, detailed / 5);
    verify((x, z) => rampHeight(z));

    draw(0, actor);
    assert.equal(mesh.visible, false);
    assert.equal(geometry.drawRange.count, 0);
    actor.update(stance(), 0);
    draw(1, actor);
    assert.deepEqual(position.array.slice(0, 3 * vertices), before);
    actor.dispose();
  }
});
