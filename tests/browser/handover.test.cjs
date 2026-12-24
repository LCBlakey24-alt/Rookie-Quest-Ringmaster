const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { M: full, booked, inRing } = require("./pair-stage.cjs");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const match = {
  teams: ["Striker", "Technician"].map((style, i) => [{ uid: String(i), look: { style }, fatigue: 20 }]),
  winner: 0,
  finish: "Clean Pinfall",
  minutes: 5,
  move: "kick",
};
const run = M.program(match, true);
const beats = [...new Set(run.chapters.map((c) => run.at(c.at).beat).filter((b) => b?.key))];
const joined = (a, b) => Math.abs(a.start + a.length - b.start) < 1e-6;
const pairs = beats.slice(1).flatMap((b, i) => (joined(beats[i], b) ? [[beats[i], b]] : []));
// Each exchange fades in and out over this share of its length.
const edge = 0.12;
const hz = 60;

// Solved, scaled joints in ring space for both wrestlers.
async function reader() {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const rigs = ["female", "male"].map((name, i) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
    scale: new Vector3(i ? 1.14 : 0.92, i ? 1 : 0.93, 1),
  }));
  const tracks = [M.timeline(match, 0), M.timeline(match, 1)];
  const poses = (frame) => activePoses(match, tracks, rigs, frame, M);
  const read = (frame) =>
    poses(frame).map((p, i) => {
      const { joints, scale } = rigs[i];
      const matrices = joints.map(() => new Matrix4());
      poseRig(matrices, joints, p);
      const s = i ? -1 : 1;
      const points = joints.map((v, j) =>
        v
          .clone()
          .applyMatrix4(matrices[j])
          .multiply(scale)
          .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + (s * Math.PI) / 2)
          .add(new Vector3(p.x * s, p.y * scale.y, p.z * s)),
      );
      return { points, root: new Vector3(p.x * s, 0, p.z * s), sell: p.sell || 0 };
    });
  // Every frame from the last move's action to the next one's.
  const across = ([a, b]) => {
    const frames = [];
    const from = b.start - edge * a.length,
      to = b.start + edge * b.length;
    for (let k = 0; from + k / hz <= to; k++) frames.push(read(run.at(from + k / hz)));
    frames.push(read(run.at(to)));
    return frames;
  };
  return { poses, read, across };
}

test("back-to-back exchanges know their neighbours and keep every contact clear of the handover", () => {
  assert.ok(pairs.length > 20);
  for (const [a, b] of pairs) {
    assert.equal(run.at(a.start + 0.95 * a.length).next, b);
    assert.equal(run.at(b.start + 0.05 * b.length).prev, a);
  }
  // The opening, the tag and the finish keep their own settled stance.
  const firsts = beats.filter((b, i) => !i || !joined(beats[i - 1], b));
  const lasts = beats.filter((b, i) => i === beats.length - 1 || !joined(b, beats[i + 1]));
  assert.ok(firsts.length >= 2 && lasts.length >= 2);
  for (const b of firsts) assert.equal(run.at(b.start + 0.05 * b.length).prev, null);
  for (const b of lasts) assert.equal(run.at(b.start + 0.95 * b.length).next, null);
  // Strikes, landings and counts all fall inside the move's own share.
  for (const b of beats) {
    const { counts = [], impact, escape } = b.attempt || {};
    const cues = [...b.hits.map((hit) => hit[0]), b.landing, ...counts, impact, escape];
    for (const u of cues.filter((u) => u != null))
      assert.ok(u > edge && u < 1 - edge, b.key + " cue at " + u);
  }
});

test("no moment falls between two exchanges, however the sums round", () => {
  for (let week = 1; week <= 12; week++) {
    const m = booked(["Striker", "Technician"], 4);
    m.context.week = week;
    const played = full.program(m, true);
    const all = [...new Set(played.chapters.map((c) => played.at(c.at + 0.01).beat).filter((b) => b?.key))];
    let seams = 0;
    for (const [i, b] of all.slice(1).entries()) {
      if (!joined(all[i], b)) continue;
      seams++;
      const end = all[i].start + all[i].length;
      for (const at of [b.start, end])
        for (const off of [-1e-6, -2e-9, -1e-9, -4e-10, 0, 4e-10, 1e-9, 1e-6])
          assert.ok(played.at(at + off).beat, `${all[i].key} to ${b.key} at ${at} ${off} in week ${week}`);
    }
    assert.ok(seams > 20, `${seams} exchanges follow on`);
  }
});

// A move that comes back from the ropes has further to go in the largest ring.
function inBothRings(name, play) {
  for (const size of [16, 20])
    test(`${name} (${size} ft ring)`, async () => {
      try {
        await inRing(size);
        await play();
      } finally {
        await inRing(16);
      }
    });
}

inBothRings("wrestlers walk from one move into the next without the trip back to a reset spot", async () => {
  const { across } = await reader();
  let extra = 0;
  for (const pair of pairs) {
    const frames = across(pair);
    for (const side of [0, 1]) {
      let path = 0;
      for (let k = 1; k < frames.length; k++)
        path += frames[k][side].root.distanceTo(frames[k - 1][side].root);
      const direct = frames[0][side].root.distanceTo(frames.at(-1)[side].root);
      const name = pair.map((b) => b.key).join(" to ") + " side " + side;
      // The old shared reset cost up to 1.4 m here for a 0.7 m change.
      assert.ok(
        path - direct < 0.7,
        name + " walks " + path.toFixed(2) + " m for " + direct.toFixed(2) + " m",
      );
      extra += path - direct;
    }
  }
  assert.ok(extra / (2 * pairs.length) < 0.25, "mean detour " + (extra / (2 * pairs.length)).toFixed(3));
});

inBothRings("the handover is one continuous motion on planted boots, the same from any seek", async () => {
  const { read, across } = await reader();
  let slide = 0,
    boots = 0;
  for (const pair of pairs) {
    const [, b] = pair;
    const name = pair.map((beat) => beat.key).join(" to ");
    const before = read(run.at(b.start - 1e-4)),
      after = read(run.at(b.start + 1e-4));
    const frames = across(pair);
    for (const side of [0, 1]) {
      for (const [j, point] of before[side].points.entries())
        assert.ok(point.distanceTo(after[side].points[j]) < 0.002, name + " jumps at the boundary");
      for (const j of [7, 13, 10, 16])
        for (let k = 1; k < frames.length; k++) {
          const step = frames[k][side].points[j].distanceTo(frames[k - 1][side].points[j]);
          assert.ok(step < 0.19, name + " joint " + j + " moves " + step.toFixed(3) + " m in a frame");
        }
      // A boot within 12 mm of its lowest point is down. Add up how far it
      // travels while it is.
      for (const j of [10, 16]) {
        const low = Math.min(...frames.map((f) => f[side].points[j].y));
        let planted = 0;
        for (let k = 1; k < frames.length; k++) {
          const p = frames[k - 1][side].points[j],
            q = frames[k][side].points[j];
          if (p.y < low + 0.012 && q.y < low + 0.012) planted += Math.hypot(q.x - p.x, q.z - p.z);
        }
        assert.ok(planted < 0.45, name + " boot slides " + planted.toFixed(3) + " m");
        slide += planted;
        boots++;
      }
    }
  }
  assert.ok(slide / boots < 0.1, "mean planted slide " + (slide / boots).toFixed(3));
  // No frame depends on the one drawn before it.
  const [a, b] = pairs[3];
  const times = [-0.11, -0.06, -0.01, 0.01, 0.06, 0.11].map((u) => b.start + u * (u < 0 ? a : b).length);
  const numbers = (time) => read(run.at(time)).flatMap((w) => w.points.flatMap((p) => [p.x, p.y, p.z]));
  const forward = times.map(numbers);
  const backward = [...times].reverse().map(numbers).reverse();
  assert.deepEqual(backward, forward);
});

inBothRings("only the handover reads the neighbours: every move plays the same on its own", async () => {
  const { poses } = await reader();
  const numbers = (frame) =>
    poses(frame).flatMap((p) => [p.x, p.y, p.z, p.yaw, p.spine, ...p.hands.flatMap((h) => [h.x, h.y, h.z])]);
  for (const b of beats)
    for (let u = edge; u <= 1 - edge + 1e-9; u += 0.04) {
      const frame = run.at(b.start + u * b.length);
      assert.deepEqual(numbers({ ...frame, prev: null, next: null }), numbers(frame), b.key + " at " + u);
    }
});

test("a wrestler gets up from a landing favouring it, then lets go before the next hold", async () => {
  const { read, poses } = await reader();
  const find = (key) => beats.find((b) => b.key === key && joined(b, beats[beats.indexOf(b) + 1] || {}));
  for (const key of ["powerbomb", "chokeslam", "suplex", "rebound", "dropkick"]) {
    const b = find(key);
    assert.ok(b, key);
    const receiver = 1 - b.offense;
    const at = (u) => read(run.at(b.start + u * b.length));
    // Flat on the canvas there is nothing to favour yet.
    assert.equal(at(b.landing + 0.02)[receiver].sell, 0, key + " sells on the mat");
    // Back on their feet, the receiver is hunched over the landing.
    const up = at(0.985);
    assert.ok(up[receiver].sell > 0.4, key + " receiver stands up fresh: " + up[receiver].sell);
    assert.ok(up[receiver].points[0].y > 0.72, key + " receiver is still down at the handover");
    // Only a suplex or a dropkick puts the attacker on the mat too.
    const shared = key === "suplex" || key === "dropkick";
    assert.equal(up[b.offense].sell > 0, shared, key + " attacker");
    assert.ok(up[b.offense].sell < up[receiver].sell);
    // It carries across the boundary, then both hands are free again
    // before the next exchange takes hold.
    const next = beats[beats.indexOf(b) + 1];
    const into = (u) => read(run.at(next.start + u * next.length))[receiver].sell;
    assert.ok(Math.abs(into(0.001) - at(0.999)[receiver].sell) < 0.02, key + " sell jumps at the boundary");
    assert.ok(into(0.05) > 0.05 && into(0.05) < into(0.001));
    if (!["powerbomb", "chokeslam", "suplex", "rebound", "dropkick", "knee", "cover"].includes(next.key))
      for (const u of [edge, 0.3, 0.6, 1 - edge])
        assert.equal(into(u), 0, key + " still selling in " + next.key);
  }
  // The hunch is real geometry. Both wrestlers are equally tired here, so
  // the one who took the powerbomb is the one bent over, head lowered.
  const b = find("powerbomb");
  const receiver = 1 - b.offense;
  const frame = run.at(b.start + 0.985 * b.length);
  const pair = poses(frame);
  assert.ok(pair[receiver].spine > pair[b.offense].spine + 0.12, "no hunch");
  assert.ok(pair[receiver].nod > pair[b.offense].nod + 0.07, "head stays up");
  // One hand goes to the small of the back, behind the hips.
  const { points } = read(frame)[receiver];
  const facing = points[4].clone().sub(points[0]).setY(0).normalize();
  const reach = [7, 13].map((wrist) => points[wrist].clone().sub(points[0]).dot(facing));
  assert.ok(Math.min(...reach) < -0.02, "no hand behind the hips: " + reach.map((r) => r.toFixed(3)));
});

test("the same landing is felt for longer by a tired wrestler and not at all after a miss", async () => {
  const { selling } = await import("../../ui/js/ringside-pose.mjs");
  const source = beats.find((b) => b.key === "dropkick");
  const receiver = 1 - source.offense;
  const standing = { y: 0.9, pitch: 0 };
  const level = (fatigue, seconds, p = standing) => {
    const beat = { ...source, fatigue: [fatigue, fatigue] };
    const u = beat.landing + seconds / beat.length;
    return selling(p, receiver, { beat, u, prev: null, next: beat }, 1)?.level ?? 0;
  };
  assert.equal(level(0.5, -0.1), 0, "sold before the landing");
  assert.ok(level(0.5, 0.1) < level(0.5, 1), "eases in");
  assert.ok(level(0.9, 2) > level(0.1, 2) + 0.15, "fatigue makes it heavier");
  // Fresh, it is fading four seconds on. Tired, it has not started to.
  assert.ok(level(0.1, 4) < 0.75 * level(0.1, 2));
  assert.ok(Math.abs(level(0.9, 4) - level(0.9, 2)) < 1e-9);
  // Nothing shows through a wrestler who is down or bent double.
  assert.equal(level(0.9, 2, { y: 0.3, pitch: 0 }), 0);
  assert.equal(level(0.9, 2, { y: 0.9, pitch: 1.2 }), 0);
  // A countered strike, a hold and a lock-up put nobody on the canvas.
  for (const key of ["counter", "flurry", "body", "hold", "wristlock", "clinch", "drag", "turn"]) {
    const beat = beats.find((b) => b.key === key);
    if (!beat) continue;
    for (const side of [0, 1])
      for (const u of [0.3, 0.6, 0.9])
        assert.equal(selling(standing, side, { beat, u, prev: null, next: null }, 1), null, key);
  }
});

test("a hand-built exchange with no neighbours still eases to and from the stance it is given", async () => {
  const { exchange } = await import("../../ui/js/ringside-pose.mjs");
  const beat = beats.find((b) => b.key === "powerbomb");
  for (const side of [0, 1])
    for (const u of [0, 1]) {
      const rest = { y: 0.92, pitch: 0 };
      assert.equal(exchange(rest, side, { beat, u }, M), rest);
      assert.deepEqual(rest, { y: 0.92, pitch: 0 });
    }
});
