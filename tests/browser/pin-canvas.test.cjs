const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("both pin styles keep the skinned defender on the moving deck through impact, counts and kickout", async () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
  const M = window.RingsideMatch;
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { landing, footprints, canvasDeck, followCanvas } = await import("../../ui/js/ringside-canvas.mjs");
  const deck = canvasDeck();

  // Skin the actual bind meshes. A joint above the mat doesn't guarantee
  // the shoulder, seat or fingertips clear it when the deck recoils.
  const rigs = ["male", "female"].map((model, i) => {
    const joints = require("../../assets/ringside/" + model + ".json").map((j) => new Vector3(...j));
    const bones = joints.map(() => new Matrix4());
    const data = fs.readFileSync("assets/ringside/" + model + ".bin");
    const vertices = Array.from({ length: data.readUInt32LE() }, (_, index) => {
      const at = 4 + index * 24;
      const position = new Vector3(...[0, 2, 4].map((k) => data.readInt16LE(at + k) / 12000));
      const weights = [];
      for (let k = 0; k < 4; k++) {
        const weight = data[at + 20 + k] / 255;
        if (weight) weights.push({ bone: bones[data[at + 16 + k]], weight });
      }
      return { position, weights, joint: data[at + 16] };
    });
    return { joints, bones, vertices, scale: new Vector3(1.14, i ? 0.93 : 1, 1) };
  });
  const point = new Vector3(),
    tmp = new Vector3();
  function measure(p, { joints, bones, vertices, scale }) {
    poseRig(bones, joints, p);
    let low = Infinity,
      hips = Infinity,
      back = Infinity;
    for (const { position, weights, joint } of vertices) {
      point.set(0, p.y, 0);
      for (const { bone, weight } of weights)
        point.addScaledVector(tmp.copy(position).applyMatrix4(bone), weight);
      const gap = scale.y * (point.y - (p.canvasFloor?.(point.x, point.z) ?? 0));
      low = Math.min(low, gap);
      if (joint < 2) hips = Math.min(hips, gap);
      if (joint === 2) back = Math.min(back, gap);
    }
    return { low, hips, back };
  }

  for (const winner of [0, 1])
    for (const coverStyle of ["hook", "press"]) {
      const teams = ["a", "b"].map((uid) => [{ uid, look: { style: "Power" }, fatigue: 20 }]);
      const match = { winner, coverStyle, move: "aerial", finish: "Pin", minutes: 3, teams };
      const tracks = rigs.map((_, side) => M.timeline(match, side));
      const run = M.program(match, true);
      const near = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === "cover");
      const beat = { ...near, offense: winner };
      const { impact, counts, escape } = beat.attempt;
      function check(frame, counting) {
        const sample = (f) => activePoses(match, tracks, rigs, f, M);
        const hit = landing(match, frame, M);
        deck.update(hit, hit && footprints(hit, sample(hit.frame), rigs));
        const rig = rigs[1 - winner];
        const poses = sample(frame);
        const p = poses[1 - winner];
        if (hit) followCanvas(p, rig.scale, 1 - winner, deck.height);
        const { low, hips, back } = measure(p, rig);
        const where = coverStyle + " side " + winner + " at " + (frame.u ?? frame.t);
        assert.ok(low >= -0.001, where + " clipped the deck at " + low);
        if (counting) {
          const top = measure(poses[winner], rigs[winner]);
          assert.ok(top.low >= -0.001, where + " pinner clipped the deck at " + top.low);
          assert.ok(hips < 0.016, where + " raised hips off the mat at " + hips);
          // Allow for the shader's breathing displacement at the shoulder blades.
          assert.ok(back >= 0.008 && back < 0.018, where + " back gap " + back);
        }
      }
      for (const t of [20.25, 20.29, 20.4, ...M.count]) check({ t }, M.count.includes(t));
      for (const u of [impact, impact + 0.005, ...counts, escape + 0.058]) {
        check({ ...run.at(beat.start + u * beat.length), beat, u }, counts.includes(u));
      }
    }
});
