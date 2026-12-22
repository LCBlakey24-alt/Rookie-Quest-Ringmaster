// The full-body physics that owns a wrestler between hitting the canvas and
// the authored recovery. It may only ever change the picture.
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const kinds = ["suplex", "powerbomb", "chokeslam", "rebound", "dropkick"];
const builds = [
  // Heavy against light, on both bodies and mixed.
  {
    models: ["male", "male"],
    scales: [
      [1.14, 1],
      [0.92, 1],
    ],
  },
  {
    models: ["female", "male"],
    scales: [
      [0.92, 0.93],
      [1.14, 1],
    ],
  },
  {
    models: ["male", "female"],
    scales: [
      [1.14, 1],
      [1.14, 0.93],
    ],
  },
];

async function setup({ models, scales } = builds[0]) {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { decodeGroundMesh } = await import("../../ui/js/ringside-ragdoll-preview.mjs");
  const { canvasDeck, followCanvas, footprints, landing } = await import("../../ui/js/ringside-canvas.mjs");
  const { fallPlan, solved, falling, kneeRange } = await import("../../ui/js/ringside-fall.mjs");
  const teams = [
    [{ uid: "one", look: { style: "Powerhouse" }, fatigue: 30 }],
    [{ uid: "two", look: { style: "Striker" }, fatigue: 55 }],
  ];
  const match = { teams, minutes: 3, move: "kick", winner: 0, finish: "Pin" };
  const run = M.program(match, true);
  const tracks = [M.timeline(match, 0), M.timeline(match, 1)];
  const read = (file) => fs.readFileSync("assets/ringside/" + file);
  const rigs = models.map((model, i) => ({
    joints: JSON.parse(read(model + ".json")).map((p) => new Vector3(...p)),
    scale: new Vector3(...scales[i], 1),
  }));
  const beats = run.chapters.map((c) => run.at(c.at + 0.01).beat).filter(Boolean);
  const beatOf = (key) => beats.find((b) => b.key === key && !b.attempt);
  const frameAt = (beat, dt, more) => ({
    ...run.at(beat.start + beat.landing * beat.length + dt),
    beat,
    u: beat.landing + dt / beat.length,
    ...more,
  });
  const pose = (frame, m = match) => activePoses(m, tracks, rigs, frame, M);
  // Every trunk and leg vertex of both bodies, by the pivot that owns it.
  const skins = models.map((model) => {
    const b = read(model + ".bin");
    const mesh = decodeGroundMesh(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    const parts = { back: [], hands: [] };
    for (let j = 0; j < mesh.count; j += 2) {
      const w = [0, 1, 2, 3].map((k) => mesh.weights[j * 4 + k]);
      const owner = mesh.indices[j * 4 + w.indexOf(Math.max(...w))];
      if (owner < 3) parts.back.push(j);
      else if (owner === 7 || owner === 13 || owner > 16) parts.hands.push(j);
    }
    return { mesh, parts };
  });
  // Lowest skin over the moving canvas in ring metres, as the arena draws it.
  function clearance(beat, dt, side, part, more) {
    const frame = frameAt(beat, dt, more);
    const hit = landing(match, frame, M);
    const poses = pose(frame);
    const deck = canvasDeck();
    deck.update(hit, footprints(hit, pose(hit.frame), rigs));
    const p = poses[side],
      rig = rigs[side];
    followCanvas(p, rig.scale, side, deck.height, rig.joints);
    const matrices = rig.joints.map(() => new Matrix4());
    poseRig(matrices, rig.joints, p);
    const { mesh, parts } = skins[side];
    const at = new Vector3(),
      v = new Vector3();
    let low = Infinity;
    for (const j of parts[part]) {
      v.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = mesh.weights[j * 4 + k];
        if (w)
          v.addScaledVector(
            at.fromArray(mesh.points, j * 3).applyMatrix4(matrices[mesh.indices[j * 4 + k]]),
            w,
          );
      }
      low = Math.min(low, (p.y + v.y - p.canvasFloor(v.x, v.z)) * rig.scale.y);
    }
    return low;
  }
  const joints = (p, side) => {
    const matrices = rigs[side].joints.map(() => new Matrix4());
    poseRig(matrices, rigs[side].joints, p);
    return rigs[side].joints.map((j, i) => {
      const q = j.clone().applyMatrix4(matrices[i]);
      q.y = (q.y + p.y) * rigs[side].scale.y;
      return q;
    });
  };
  return {
    match,
    run,
    tracks,
    rigs,
    beatOf,
    frameAt,
    pose,
    clearance,
    joints,
    fallPlan,
    solved,
    falling,
    kneeRange,
  };
}
const variants = (beat) =>
  [0, 1].flatMap((offense) => [1, -1].map((variant) => ({ ...beat, offense, variant })));

test("physics starts at the contact, ends with its tail and never touches a pin", async () => {
  const { beatOf, frameAt, pose, run, fallPlan } = await setup();
  const scripted = { scriptedLandings: true };
  for (const key of kinds) {
    const beat = beatOf(key),
      tail = fallPlan.tail[key];
    for (const dt of [-1, -0.2, -1 / 60, 0, tail, tail + 0.3])
      assert.deepEqual(pose(frameAt(beat, dt)), pose(frameAt(beat, dt, scripted)), key + " at " + dt);
    assert.notDeepEqual(
      pose(frameAt(beat, 0.2)),
      pose(frameAt(beat, 0.2, scripted)),
      key + " stays scripted",
    );
  }
  // Two booked falls carry a cover. Their fall, count and kickout are the
  // referee's business, so both versions are one and the same.
  const cover = run.chapters.map((c) => run.at(c.at + 0.01).beat).find((b) => b?.attempt);
  assert.ok(cover);
  for (let t = cover.start; t < cover.start + cover.length; t += 0.11)
    assert.deepEqual(pose(run.at(t)), pose({ ...run.at(t), ...scripted }), "cover at " + t);
  for (let t = run.bell - 8; t < run.duration; t += 0.23)
    assert.deepEqual(pose(run.at(t)), pose({ ...run.at(t), ...scripted }), "finish at " + t);
});

test("nothing jumps when the physics takes over or lets go", async () => {
  const { beatOf, frameAt, pose, joints, fallPlan } = await setup();
  for (const key of kinds)
    for (const beat of variants(beatOf(key))) {
      const sides = fallPlan.both.includes(key) ? [0, 1] : [1 - beat.offense];
      for (const side of sides) {
        const at = (dt) => joints(pose(frameAt(beat, dt))[side], side).slice(0, 17);
        for (const edge of [0, fallPlan.tail[key]]) {
          const a = at(edge - 1e-4),
            b = at(edge + 1e-4);
          for (const [j, q] of a.entries())
            assert.ok(
              q.distanceTo(b[j]) < 0.003,
              [key, beat.offense, beat.variant, edge, j, q.distanceTo(b[j])].join(" "),
            );
        }
        // No part of a fall moves faster than a hard swing of a boot.
        let last = at(0);
        for (let k = 1; k < 60 * fallPlan.tail[key]; k++) {
          const now = at(k / 60);
          for (const [j, q] of now.entries())
            assert.ok(q.distanceTo(last[j]) * 60 < 11, [key, "part", j, "frame", k].join(" "));
          last = now;
        }
      }
    }
});

test("any order of seeks rebuilds the same fall, with a warm or a cold cache", async () => {
  const { beatOf, frameAt, pose } = await setup();
  const times = [0.05, 0.2, 0.33, 0.5, 0.65];
  const forward = kinds.map((key) => times.map((dt) => pose(frameAt(beatOf(key), dt))));
  // Backwards, and with enough other falls between to push each one out of
  // the store, so most of these are solved again from nothing.
  for (const [i, key] of [...kinds.entries()].reverse())
    for (const [n, dt] of [...times.entries()].reverse()) {
      for (let k = 0; k < 9; k++) pose(frameAt({ ...beatOf("suplex"), start: 500 + k + n * 10 }, 0.02));
      assert.deepEqual(pose(frameAt(beatOf(key), dt)), forward[i][n], key + " at " + dt);
    }
  const { pose: again, beatOf: same, frameAt: at } = await setup();
  assert.deepEqual(again(at(same("powerbomb"), 0.33)), forward[1][2]);
});

test("the fall reads the match and leaves it alone", async () => {
  const { match, run, beatOf, frameAt, pose } = await setup();
  const freeze = (o) => {
    if (o && typeof o === "object" && !Object.isFrozen(o)) Object.values(Object.freeze(o)).forEach(freeze);
    return o;
  };
  const before = JSON.stringify([match, run.chapters, run.sounds, run.duration, run.bell]);
  for (const key of kinds)
    for (const dt of [0.02, 0.3, 0.6]) pose(freeze(frameAt(freeze({ ...beatOf(key) }), dt)), match);
  assert.equal(JSON.stringify([match, run.chapters, run.sounds, run.duration, run.bell]), before);
  assert.deepEqual(M.program(match, true).at(run.duration), run.at(run.duration));
});

test("a landed back rests on the moving canvas instead of hovering or sinking", async () => {
  let scriptedGap = 0,
    count = 0;
  for (const build of builds) {
    const { beatOf, clearance } = await setup(build);
    for (const key of kinds) {
      const beat = beatOf(key),
        side = 1 - beat.offense;
      for (const dt of [0.08, 0.14, 0.2, 0.3]) {
        const gap = clearance(beat, dt, side, "back");
        const where = [build.models, key, dt, gap.toFixed(4)].join(" ");
        assert.ok(gap < 0.025, "hovers " + where);
        assert.ok(gap > -0.008, "sinks " + where);
        scriptedGap += clearance(beat, dt, side, "back", { scriptedLandings: true });
        count++;
      }
      for (const dt of [0.12, 0.25, 0.4]) {
        const hand = clearance(beat, dt, side, "hands");
        assert.ok(hand > -0.003, ["hand in the mat", build.models, key, dt, hand.toFixed(4)].join(" "));
      }
    }
  }
  // The defect this replaced: the back floated over the ring on average.
  assert.ok(scriptedGap / count > 0.03, scriptedGap / count);
});

test("legs come down under gravity, one after the other, and knees never fold forwards", async () => {
  const { match, beatOf, frameAt, pose, joints, falling, solved, rigs, tracks, kneeRange } = await setup();
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  for (const key of ["suplex", "powerbomb", "chokeslam", "rebound"])
    for (const beat of variants(beatOf(key))) {
      const side = 1 - beat.offense;
      const boots = (dt) => {
        const a = joints(pose(frameAt(beat, dt))[side], side);
        return [a[10].y, a[16].y];
      };
      const where = [key, beat.offense, beat.variant].join(" ");
      const track = Array.from({ length: 31 }, (_, k) => boots(k / 60));
      const peak = track.map((_, i) => i).sort((a, b) => Math.max(...track[b]) - Math.max(...track[a]))[0];
      assert.ok(peak < 18, where + " boots still rising at " + peak);
      assert.ok(
        Math.max(...track.map(([a, b]) => Math.abs(a - b))) > 0.05,
        where + " legs move as one plank",
      );
      if (key !== "powerbomb") assert.ok(Math.max(...boots(0.5)) < 0.17, where + " " + boots(0.5));

      const frame = frameAt(beat, 0.3, { scriptedLandings: true });
      const booked = (f) => activePoses(match, tracks, rigs, { ...f, scriptedLandings: true }, M);
      const { state } = solved(booked(frame), rigs, falling(frame), match, frame, booked, side);
      const at = (s, i) => new Vector3(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]);
      for (const [n, s] of state.entries()) {
        if (n < 6) continue;
        const across = at(s, 8).sub(at(s, 14));
        for (const [hip, knee, ankle] of [
          [8, 9, 10],
          [14, 15, 16],
        ]) {
          const thigh = at(s, knee).sub(at(s, hip)).normalize();
          const axis = across.clone().projectOnPlane(thigh);
          if (axis.length() < 0.2 * across.length()) continue;
          const shin = at(s, ankle).sub(at(s, knee)).normalize();
          const forward = -shin.dot(axis.normalize().cross(thigh));
          assert.ok(
            forward < Math.sin(kneeRange.slack) + 0.12,
            [where, "knee", knee, n, forward.toFixed(2)].join(" "),
          );
        }
      }
    }
});
