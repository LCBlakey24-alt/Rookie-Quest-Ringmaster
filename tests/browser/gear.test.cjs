// Use the shipped body topology and weights. Only the network and texture
// decoder need browser stand-ins for the offline rig checks.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

async function actors(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  const { stance } = await import("../../ui/js/ringside-pose.mjs");
  t.mock.method(T.TextureLoader.prototype, "loadAsync", async () => new T.Texture());
  t.mock.method(
    globalThis,
    "fetch",
    async (url) => new Response(readFileSync(resolve(__dirname, "../../ui", url))),
  );
  return { T, wrestler, stance };
}

test("studio gear stays sewn to both hips through a kick, impact and replay seek", async (t) => {
  const { T, wrestler, stance } = await actors(t);
  const look = { skin: "#984d39", gear: "#226a91", hair: "Shaved" };
  for (const frame of ["male", "female"]) {
    for (const attire of [undefined, "Classic", "Sash", "Fringe"]) {
      const actor = await wrestler({ look: { ...look, frame, attire } });
      const fabric = actor.body.children.find((m) => m.material.defines.GEAR);
      if (!attire || attire === "Classic") {
        assert.equal(fabric, undefined);
        actor.dispose();
        continue;
      }
      const { position, uv } = fabric.geometry.attributes;
      const { position: skin, joints, weights } = actor.body.children[0].geometry.attributes;
      const palette = actor.drawn.matrices;
      const waist = [];
      for (let j = 0; j < skin.count; j++) {
        if (skin.getY(j) >= 0.115 && skin.getY(j) <= 0.185 && Math.abs(skin.getX(j)) >= 0.1) waist.push(j);
      }
      function draw(p, t) {
        actor.update(p, 1, t);
        // Reconstruct the skinned waistband independently of the solver.
        const belt = waist.map((j) => {
          const bind = new T.Vector3().fromBufferAttribute(skin, j);
          const v = new T.Vector3();
          for (let k = 0; k < 4; k++)
            v.addScaledVector(
              bind.clone().applyMatrix4(palette[joints.getComponent(j, k)]),
              weights.getComponent(j, k),
            );
          return v;
        });
        const points = [];
        let hips = 0;
        for (let i = 0; i < position.count; i++) {
          const point = new T.Vector3().fromBufferAttribute(position, i);
          assert.ok(Number.isFinite(point.length()));
          if (uv.getY(i) === 0) {
            const side = Math.sign(point.x);
            hips |= side > 0 ? 1 : 2;
            const near = Math.min(...belt.map((vertex) => vertex.distanceTo(point)));
            assert.ok(near < 0.03, frame + " waist pin detached by " + near);
          } else {
            const above = points[i - (attire === "Fringe" ? 2 : 7)];
            assert.ok(point.distanceTo(above) < 0.044, "fabric overstretched");
            assert.ok(point.y + p.y >= (p.canvasFloor?.(point.x, point.z) ?? 0), "pierced mat");
          }
          points.push(point);
        }
        assert.equal(hips, 3);
        return position.array.slice();
      }
      const p = stance();
      const guard = draw(p, 0.4);
      const hit = draw({ ...p, hitReaction: 1 }, 0.4);
      let travel = 0;
      for (let i = 0; i < position.count; i++) {
        const d = new T.Vector3().fromArray(guard, i * 3).distanceTo(new T.Vector3().fromArray(hit, i * 3));
        if (!uv.getY(i)) assert.equal(d, 0);
        else travel = Math.max(travel, d);
      }
      assert.ok(travel > 0.025, "a free hem should move after a hit");
      const kick = stance();
      kick.feet[1].set(-0.12, 0.12, 0.8);
      draw(kick, 1);
      const flat = stance();
      flat.pitch = -Math.PI / 2;
      flat.y = 0.15;
      flat.canvasFloor = (x, z) => 0.014 * Math.cos(z * 3);
      flat.feet.forEach((f) => f.set(f.x, -0.05, 0.84));
      draw(flat, 3);
      assert.deepEqual(draw(p, 0.4), guard);
      let released = false;
      fabric.geometry.addEventListener("dispose", () => {
        released = true;
      });
      actor.dispose();
      assert.ok(released);
    }
  }
});

test("the powerbomb grip presses a sash under the hand in either draw order", async (t) => {
  const { T, wrestler } = await actors(t);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const window = {};
  require("node:vm").runInNewContext(readFileSync("ui/js/ringside-match.js", "utf8"), { window });
  const M = window.RingsideMatch;
  const teams = ["alpha", "beta"].map((uid) => [
    { uid, name: uid, look: { style: "Powerhouse" }, fatigue: 20 },
  ]);
  const m = { teams, minutes: 16, winner: 0, finish: "Pin", move: "power" };
  const run = M.program(m, true);
  const beat = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === "powerbomb");
  const look = { skin: "#984d39", gear: "#226a91", hair: "Shaved" };
  const pair = await Promise.all([
    wrestler({ look: { ...look, frame: "male", build: "Heavy", attire: "Fringe" } }),
    wrestler({ look: { ...look, frame: "female", build: "Lean", attire: "Sash" } }),
  ]);
  const [attacker, receiver] = pair;
  const fabric = receiver.body.children.find((m) => m.material.defines.GEAR).geometry;
  const rigs = pair.map((a) => a.rig);
  const tracks = pair.map((_, i) => M.timeline(m, i));
  function draw(step, order) {
    const frame = run.at(beat.start + (beat.length * step) / 72);
    const poses = activePoses(m, tracks, rigs, frame, M);
    for (const i of order) pair[i].update(poses[i], i, frame.time, true);
    const at = (i) => attacker.joint(i).applyMatrix4(attacker.body.matrix);
    // Measure the fabric against the posed palm and fingers in world space.
    const parts = [
      [7, 23, 0.038],
      [13, 38, 0.038],
      [23, 25, 0.026],
      [38, 40, 0.026],
    ].map(([a, b, r]) => [new T.Line3(at(a), at(b)), r]);
    const { position, uv } = fabric.attributes;
    const wearer = receiver.body.matrix.clone().invert();
    // How far the fabric inside the hand lies over it rather than under it,
    // seen from the hip.
    const error = () => {
      let over = 0;
      const p = new T.Vector3(),
        nearest = new T.Vector3();
      for (let i = 0; i < position.count; i++) {
        if (uv.getY(i) === 0) continue;
        p.fromBufferAttribute(position, i).applyMatrix4(receiver.body.matrix);
        for (const [part, r] of parts) {
          if (part.closestPointToPoint(p, true, nearest).distanceTo(p) > r) continue;
          const hand = nearest.applyMatrix4(wearer).x,
            sash = position.getX(i);
          over += Math.max(0, (sash - hand) * Math.sign(sash));
        }
      }
      return over;
    };
    receiver.drape(poses[1], frame.time);
    const free = error();
    for (const i of order) pair[i].drape(poses[i], frame.time, pair[1 - i]);
    return { free, held: error(), vertices: position.array.slice() };
  }
  let free = 0,
    held = 0;
  // The palms cross the sash as they slide round the flanks from the
  // waistlock to the thighs, while the receiver flips onto the shoulders.
  const pose = draw(39, [0, 1]);
  for (let n = 32; n <= 48; n++) {
    const f = draw(n, [0, 1]);
    free += f.free;
    held += f.held;
  }
  assert.ok(free > 0.1, "the sampled grip must cross the free sash");
  assert.ok(held < 0.65 * free, "grabbed sash pressed through the palm");
  assert.deepEqual(draw(39, [1, 0]), pose);
  pair.forEach((actor) => actor.dispose());
});
