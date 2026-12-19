const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Technique checks for the throws and tie-ups, on solved joints in the ring.
// Each threshold fails on the motion it replaced and passes with margin now.
const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const match = {
  teams: [
    [{ uid: "one", look: { style: "Powerhouse" }, fatigue: 30 }],
    [{ uid: "two", look: { style: "Striker" }, fatigue: 55 }],
  ],
  minutes: 3,
  move: "kick",
  winner: 0,
  finish: "Pin",
};
// Light and heavy, female and male pairings.
const pairings = [
  [
    ["male", 1.14, 1],
    ["male", 0.92, 1],
  ],
  [
    ["male", 0.92, 1],
    ["male", 1.14, 1],
  ],
  [
    ["female", 1.01, 0.93],
    ["male", 1.14, 1],
  ],
  [
    ["male", 1.14, 1],
    ["female", 0.92, 0.93],
  ],
];

async function setup() {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const run = M.program(match, true);
  const tracks = [M.timeline(match, 0), M.timeline(match, 1)];
  const up = new Vector3(0, 1, 0);
  const source = (key) => run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
  // Every seeded side and mirror, for each pairing.
  const cases = [];
  for (const pairing of pairings) {
    const rigs = pairing.map(([name, bulk, height]) => ({
      joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
      scale: new Vector3(bulk, height, 1),
    }));
    const label = pairing.map((r) => r.join(" ")).join(" vs ");
    const read = (beat, u) =>
      activePoses(match, tracks, rigs, { ...run.at(beat.start + u * beat.length), beat, u }, M).map(
        (p, i) => {
          const { joints, scale } = rigs[i];
          const matrices = joints.map(() => new Matrix4());
          poseRig(matrices, joints, p);
          const s = i ? -1 : 1;
          const P = joints.map((v, j) =>
            v
              .clone()
              .applyMatrix4(matrices[j])
              .multiply(scale)
              .applyAxisAngle(up, p.yaw + (s * Math.PI) / 2)
              .add(new Vector3(p.x * s, p.y * scale.y, p.z * s)),
          );
          P.pose = p;
          return P;
        },
      );
    for (const offense of [0, 1])
      for (const variant of [-1, 1]) {
        const beat = (key) => ({ ...source(key), offense, variant });
        cases.push({
          label: `${label} off${offense} v${variant}`,
          read,
          beat,
          offense,
          receiver: 1 - offense,
        });
      }
  }
  return { cases, Vector3 };
}

// Closest distance between segments a0-a1 and b0-b1.
function segment(a0, a1, b0, b1) {
  const d1 = a1.clone().sub(a0),
    d2 = b1.clone().sub(b0),
    r = a0.clone().sub(b0);
  const a = d1.dot(d1),
    e = d2.dot(d2),
    f = d2.dot(r),
    c = d1.dot(r),
    b = d1.dot(d2),
    den = a * e - b * b;
  let s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
  let t = (b * s + f) / e;
  if (t < 0) {
    t = 0;
    s = Math.min(1, Math.max(0, -c / a));
  } else if (t > 1) {
    t = 1;
    s = Math.min(1, Math.max(0, (b - c) / a));
  }
  return a0.clone().addScaledVector(d1, s).distanceTo(b0.clone().addScaledVector(d2, t));
}
// Pelvis to mid-chest: the part of the trunk a limb can pass through.
const trunk = (P) => [P[0], P[2].clone().lerp(P[3], 0.55)];

test("every back landing slaps both palms out wide on the mat with the chin tucked", async () => {
  const { cases } = await setup();
  for (const { label, read, beat, receiver } of cases)
    for (const key of ["powerbomb", "suplex", "chokeslam"]) {
      const b = beat(key);
      const P = read(b, b.landing + 0.02 / b.length)[receiver];
      const spine = P[3].clone().sub(P[0]).normalize();
      for (const [wrist, d] of [
        [7, 1],
        [13, -1],
      ]) {
        // After a chokeslam the protective hand stays at the throat.
        if (key === "chokeslam" && d !== b.variant) continue;
        const v = P[wrist].clone().sub(P[0]);
        const out = v.addScaledVector(spine, -v.dot(spine)).length();
        assert.ok(out > 0.55, `${label} ${key} palm ${wrist} out ${out.toFixed(3)}`);
        assert.ok(P[wrist].y < 0.1, `${label} ${key} palm ${wrist} on the mat`);
      }
      assert.ok(P.pose.nod > 0.6, `${label} ${key} chin tucked ${P.pose.nod.toFixed(3)}`);
    }
});

test("a classic powerbomb lands the receiver astride the kneeling lifter", async () => {
  const { cases, Vector3 } = await setup();
  for (const { label, read, beat, offense, receiver } of cases) {
    const b = beat("powerbomb");
    const pair = read(b, b.landing + 0.1 / b.length);
    const [A, B] = [pair[offense], pair[receiver]];
    const across = B[8].clone().sub(B[14]).setY(0).normalize();
    const left = B[10].clone().sub(A[0]).dot(across),
      right = B[16].clone().sub(A[0]).dot(across);
    assert.ok(left * right < 0, `${label} one boot each side of the lifter`);
    assert.ok(Math.min(Math.abs(left), Math.abs(right)) > 0.4, `${label} legs astride`);
    assert.ok(new Vector3().subVectors(B[10], B[16]).length() > 0.8, `${label} legs apart`);
  }
});

test("a chokeslam receiver falls with the legs together, between the lifter's knees", async () => {
  const { cases } = await setup();
  for (const { label, read, beat, receiver } of cases) {
    const b = beat("chokeslam");
    for (const dt of [-0.15, -0.1, -0.05]) {
      const B = read(b, b.landing + dt / b.length)[receiver];
      assert.ok(B[10].distanceTo(B[16]) < 0.2, `${label} ankles together ${dt}`);
    }
  }
});

test("the suplex lifter's near arm stays out of the receiver's trunk through the lift", async () => {
  const { cases } = await setup();
  for (const { label, read, beat, offense, receiver } of cases) {
    const b = beat("suplex");
    for (let u = 0.27; u <= 0.345; u += 0.005) {
      const pair = read(b, u);
      const [A, B] = [pair[offense], pair[receiver]];
      const gap = Math.min(segment(A[5], A[6], ...trunk(B)), segment(A[6], A[7], ...trunk(B)));
      assert.ok(gap > 0.1, `${label} arm in trunk at ${u.toFixed(3)}: ${gap.toFixed(3)}`);
    }
  }
});

test("classic powerbomb knees rise around the lifter's head, not through the chest", async () => {
  const { cases } = await setup();
  for (const { label, read, beat, offense, receiver } of cases) {
    const b = beat("powerbomb");
    for (let u = 0.44; u <= 0.52; u += 0.004) {
      const pair = read(b, u);
      const [A, B] = [pair[offense], pair[receiver]];
      const gap = Math.min(segment(B[8], B[9], ...trunk(A)), segment(B[14], B[15], ...trunk(A)));
      assert.ok(gap > 0.18, `${label} thigh in chest at ${u.toFixed(3)}: ${gap.toFixed(3)}`);
    }
  }
});

test("an arm-control hold keeps the heads beside each other, not crown to crown", async () => {
  const { cases } = await setup();
  for (const { label, read, beat } of cases) {
    const b = beat("hold");
    for (let u = 0.25; u <= 0.75; u += 0.05) {
      const [A, B] = read(b, u);
      assert.ok(A[4].distanceTo(B[4]) > 0.3, `${label} heads apart at ${u.toFixed(2)}`);
    }
  }
});
