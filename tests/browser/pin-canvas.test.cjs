const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { M: staged, beatsOf, booked } = require("./pair-stage.cjs");

// Skin the actual bind meshes. A joint above the mat doesn't guarantee
// the shoulder, seat or fingertips clear it when the deck recoils.
async function skinned(builds) {
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const rigs = builds.map(([model, ...scale]) => {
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
    return { joints, bones, vertices, scale: new Vector3(...scale, 1) };
  });
  const point = new Vector3(),
    tmp = new Vector3();
  function measure(p, { joints, bones, vertices, scale }) {
    poseRig(bones, joints, p);
    let low = Infinity,
      hips = Infinity,
      back = Infinity,
      head = Infinity;
    for (const { position, weights, joint } of vertices) {
      point.set(0, p.y, 0);
      for (const { bone, weight } of weights)
        point.addScaledVector(tmp.copy(position).applyMatrix4(bone), weight);
      const gap = scale.y * (point.y - (p.canvasFloor?.(point.x, point.z) ?? 0));
      low = Math.min(low, gap);
      if (joint < 2) hips = Math.min(hips, gap);
      if (joint === 2) back = Math.min(back, gap);
      if (joint === 4) head = Math.min(head, gap);
    }
    return { low, hips, back, head };
  }
  return { rigs, measure };
}

test("both pin styles keep the skinned defender on the moving deck through impact, counts and kickout", async () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
  const M = window.RingsideMatch;
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { landing, footprints, canvasDeck, followCanvas } = await import("../../ui/js/ringside-canvas.mjs");
  const deck = canvasDeck();
  const { rigs, measure } = await skinned([
    ["male", 1.14, 1],
    ["female", 1.14, 0.93],
  ]);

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

test("a sunset flip counts the shoulders down on the deck and rolls out without the head going under", async () => {
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { landing, footprints, canvasDeck, followCanvas } = await import("../../ui/js/ringside-canvas.mjs");
  const { flipPhase } = await import("../../ui/js/ringside-flips.mjs");
  const deck = canvasDeck();
  for (const builds of [
    [
      ["male", 1, 1],
      ["male", 1, 1],
    ],
    [
      ["male", 1.14, 1.06],
      ["female", 0.92, 0.93],
    ],
    [
      ["female", 0.92, 0.93],
      ["male", 1.14, 1.06],
    ],
  ]) {
    const { rigs, measure } = await skinned(builds);
    const { m, run, beat } = flip();
    const tracks = [staged.timeline(m, 0), staged.timeline(m, 1)];
    const at = (u) => run.at(beat.start + u * beat.length);
    const lead = beat.offense;
    const hit = landing(m, at(beat.landing), staged);
    const loads = footprints(hit, activePoses(m, tracks, rigs, hit.frame, staged), rigs);
    const { counts } = beat.attempt;
    const steps = Array.from({ length: 36 }, (_, k) => flipPhase(beat, 0.05 + k * 0.1));
    for (const u of [...steps, ...counts]) {
      deck.update(landing(m, at(u), staged), loads);
      const poses = activePoses(m, tracks, rigs, at(u), staged);
      const [top, under] = [lead, 1 - lead].map((side) => {
        followCanvas(poses[side], rigs[side].scale, side, deck.height, rigs[side].joints);
        return measure(poses[side], rigs[side]);
      });
      const where = `${builds.join(" on ")} at ${u.toFixed(3)}`;
      assert.ok(top.low > -0.006, `${where}: attacker ${top.low} below the deck`);
      assert.ok(under.low > -0.006, `${where}: opponent ${under.low} below the deck`);
      assert.ok(under.head > 0, `${where}: head ${under.head} below the deck`);
      if (!counts.includes(u)) continue;
      assert.ok(under.back < 0.045, `${where}: shoulders ${under.back} off the deck`);
      assert.ok(under.hips > 0.08, `${where}: hips only ${under.hips} up, not folded over`);
    }
  }
});

// The booked match with the first sunset flip in it.
function flip() {
  for (let week = 1; week < 9; week++) {
    const m = booked(["High Flyer", "Powerhouse"], 3);
    // Both fresh enough to go for a leg hook, which is the pin this replaces.
    for (const team of m.teams) team[0].fatigue = 25;
    m.context.week = week;
    const run = staged.program(m, true);
    const beat = beatsOf(run, "cover").find((b) => b.form === "sunset");
    if (beat) return { m, run, beat };
  }
  throw Error("no sunset flip in eight weeks");
}

test("nothing under the ring shows through the deepest dent", async () => {
  const { canvasDeck, deepest } = await import("../../ui/js/ringside-canvas.mjs");
  const deck = canvasDeck();
  // Two heavy bodies landing on the same spot, sampled through the press.
  const loads = [0, 1].map(() => ({ x: 0, z: 0, dx: 0.4, dz: 0, weight: 2 }));
  let low = 0;
  for (let dt = 0; dt < 0.4; dt += 0.01) {
    deck.update({ dt }, loads);
    for (let x = -1.5; x <= 1.5; x += 0.1) low = Math.min(low, deck.height(x, 0));
  }
  assert.ok(Math.abs(low + deepest) < 0.004, `deck reached ${low}`);
  // The hidden frame is drawn just below that, as a slab under the canvas.
  const arena = fs.readFileSync("ui/js/ringside-arena.mjs", "utf8");
  const top = arena.match(/const top = -deepest - (0\.\d+)[,;]/);
  assert.ok(top && +top[1] >= 0.02, "the ring frame keeps clear of the deepest dent");
});
