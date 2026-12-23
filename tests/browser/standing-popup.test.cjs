const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// The standing pop-up is a viewer-only form of the pop-up powerbomb. It was
// authored from written descriptions of the technique, not from video.
// Matches never choose it; the viewer swaps it into a copy of one beat.
const source = fs.readFileSync("ui/js/ringside-match.js", "utf8");
const window = {};
vm.runInNewContext(source, { window });
const M = window.RingsideMatch;

const roster = (styles) =>
  styles.map((style, i) => [{ uid: String(i), look: { style }, fatigue: 20 + 10 * i }]);
// The viewer's fixture: the first powerbomb is a run-in pop-up.
const match = {
  teams: roster(["Powerhouse", "High Flyer"]),
  winner: 0,
  finish: "Pin",
  minutes: 5,
  move: "power",
};
const beatsOf = (run, key) => [
  ...new Set(run.chapters.map((c) => run.at(c.at).beat).filter((b) => b?.key === key)),
];
const hz = 60;

test("matches never choose the standing pop-up", () => {
  assert.doesNotMatch(source, /standing"/);
  const styles = ["Powerhouse", "High flyer", "Luchador", "Striker", "Brawler", "Technician"];
  let popups = 0;
  for (const a of styles)
    for (const b of styles)
      for (const move of ["power", "kick", "aerial"]) {
        const run = M.program({ ...match, teams: roster([a, b]), move }, true);
        for (const { at } of run.chapters) {
          const form = run.at(at).beat?.form;
          assert.notEqual(form, "standing");
          popups += form === "popup";
        }
      }
  // The scan covers programmes that do pick the run-in pop-up.
  assert.ok(popups > 0);
});

test("the standing clock keeps the landing cue and the drop of the run-in", async () => {
  const { throwPhase, throws } = await import("../../ui/js/ringside-throws.mjs");
  const run = M.program(match, true);
  const beat = beatsOf(run, "powerbomb")[0];
  assert.equal(beat.form, "popup");
  const { length, landing } = beat;
  const phase = (u, form) => throwPhase("powerbomb", u, length, form);
  // The landing cue is the programme's slam sound, unchanged.
  const slam = run.sounds.find(
    (s) => s.sound === "slam" && Math.abs(s.at - (beat.start + landing * length)) < 1e-9,
  );
  assert.ok(slam, "slam cue at landing");
  assert.equal(phase(landing, "standing"), 0.62);
  assert.ok(phase(landing - 0.001, "standing") < 0.62);
  // Never runs backwards.
  let last = -1;
  for (let u = 0; u <= 1; u += 1 / 2000) {
    const t = phase(u, "standing");
    assert.ok(t >= last - 1e-12, `monotonic at ${u}`);
    last = t;
  }
  // Same seconds from the top of the seat to the mat, and the same after.
  const drop = throws.powerbomb.drop / length;
  for (let u = landing - drop + 1e-6; u <= 1; u += 1 / 400)
    assert.ok(Math.abs(phase(u, "standing") - phase(u, "popup")) < 1e-9, `shared drop at ${u}`);
  // The toss starts later than on the run-in and the seat is shorter.
  const at = (target, form) => {
    let lo = 0,
      hi = landing;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (phase(m, form) < target) lo = m;
      else hi = m;
    }
    return lo * length;
  };
  assert.ok(at(0.25, "standing") > at(0.25, "popup") + 0.5);
  const seat = (form) => at(0.49, form) - at(0.44, form);
  assert.ok(seat("standing") < 0.6 && seat("standing") < seat("popup"));
});

// Short and tall, light and heavy, female and male pairings.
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

test("walk in, high toss, seated catch, planted feet, clear legs and the same finish", async () => {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { throwPhase, throws } = await import("../../ui/js/ringside-throws.mjs");
  const run = M.program(match, true);
  const tracks = [M.timeline(match, 0), M.timeline(match, 1)];
  const popup = beatsOf(run, "powerbomb")[0];
  const beat = { ...popup, form: "standing" };
  const offense = beat.offense,
    receiver = 1 - offense;
  const phase = (u, form = "standing") => throwPhase("powerbomb", u, beat.length, form);
  const at = (target) => {
    let lo = 0,
      hi = beat.landing;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (phase(m) < target) lo = m;
      else hi = m;
    }
    return hi;
  };
  const release = beat.landing - throws.powerbomb.drop / beat.length;
  const up = new Vector3(0, 1, 0);
  const angle = (P, a, b, c) => (P[a].clone().sub(P[b]).angleTo(P[c].clone().sub(P[b])) * 180) / Math.PI;
  const capsule = (P, a, b, keep = 8) =>
    Array.from({ length: keep + 1 }, (_, s) => P[a].clone().lerp(P[b], s / 8));
  for (const pairing of pairings) {
    const rigs = pairing.map(([name, bulk, height]) => ({
      joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
      scale: new Vector3(bulk, height, 1),
    }));
    const label = pairing.map((r) => r.join(" ")).join(" vs ");
    const read = (u, b = beat) =>
      activePoses(match, tracks, rigs, { ...run.at(b.start + u * b.length), beat: b, u }, M).map((p, i) => {
        const { joints, scale } = rigs[i];
        const matrices = joints.map(() => new Matrix4());
        poseRig(matrices, joints, p);
        const s = i ? -1 : 1;
        return joints.map((v, j) =>
          v
            .clone()
            .applyMatrix4(matrices[j])
            .multiply(scale)
            .applyAxisAngle(up, p.yaw + (s * Math.PI) / 2)
            .add(new Vector3(p.x * s, p.y * scale.y, p.z * s)),
        );
      });

    // Seated on the shoulders through the short seat.
    for (const t of [0.453, 0.47, 0.487]) {
      const pair = read(at(t));
      const [A, B] = [pair[offense], pair[receiver]];
      const shoulders = Math.max(A[5].y, A[11].y);
      assert.ok(B[0].y > shoulders + 0.05, `${label} seated above the shoulders at t ${t}`);
      for (const [h, k, a] of [
        [8, 9, 10],
        [14, 15, 16],
      ])
        assert.ok(angle(B, h, k, a) < 120, `${label} knee bent at t ${t}`);
      assert.ok(B[3].clone().sub(B[0]).angleTo(up) < 0.6, `${label} upright trunk at t ${t}`);
      assert.ok(Math.max(A[10].y, A[16].y) < 0.15 && Math.min(B[10].y, B[16].y) > 0.6, label);
    }
    // Still in the air just before the landing cue, on the mat at it.
    assert.ok(read(beat.landing - 0.02)[receiver][0].y > 0.45, `${label} not down early`);
    const impact = read(beat.landing);
    assert.ok(impact[receiver][0].y < 0.25, `${label} receiver on the mat`);
    const A = impact[offense];
    assert.ok(Math.min(A[9].y, A[15].y) > 0.3 && Math.max(A[10].y, A[16].y) < 0.15, `${label} standing`);
    assert.ok(read(0.95)[offense][0].y > 0.88 * rigs[offense].scale.y, `${label} stands back up`);

    let last,
      plant,
      gap,
      peak = { y: -1 };
    // The first moments blend in from the previous exchange.
    const walk = [at(0.07), at(0.235)];
    for (let k = 0; k <= beat.length * hz; k++) {
      const u = k / hz / beat.length;
      const pair = read(u);
      const [A, B] = [pair[offense], pair[receiver]];
      // A walk, not a run, and no backing off: the gap only closes.
      if (u >= walk[0] && u <= walk[1]) {
        const now = Math.hypot(A[0].x - B[0].x, A[0].z - B[0].z);
        if (gap !== undefined) assert.ok(now <= gap + 0.002, `${label} gap opens at ${u}`);
        if (last) {
          const speed = Math.hypot(B[0].x - last[1][0].x, B[0].z - last[1][0].z) * hz;
          assert.ok(speed < 1, `${label} walking speed ${speed.toFixed(2)} at ${u}`);
        }
        gap = now;
      }
      // The high silhouette: hips well above the attacker's head.
      if (B[0].y > peak.y) peak = { y: B[0].y, head: A[4].y, u };
      if (phase(u) >= 0.27 && u <= release) {
        plant ??= [A[10].clone(), A[16].clone()];
        assert.ok(
          A[10].distanceTo(plant[0]) < 0.01 && A[16].distanceTo(plant[1]) < 0.01,
          `${label} slide ${u}`,
        );
      }
      if (last)
        for (const [P, Q] of [
          [A, last[0]],
          [B, last[1]],
        ])
          for (const [joints, limit] of [
            [[6, 12], 0.165],
            [[7, 13, 10, 16], 0.19],
            [[9, 15], 0.2],
          ])
            for (const j of joints) assert.ok(P[j].distanceTo(Q[j]) < limit, `${label} ${j} step at ${u}`);
      last = [A, B];
      if (u > 0.2 && u < 0.8) {
        const torso = rigs[offense].scale.x * 0.06 + 0.088;
        const parts = [
          [capsule(A, 5, 6), 0.05],
          [capsule(A, 6, 7, 7), 0.042],
          [capsule(A, 11, 12), 0.05],
          [capsule(A, 12, 13, 7), 0.042],
          [capsule(A, 8, 9), 0.08],
          [capsule(A, 9, 10), 0.058],
          [capsule(A, 14, 15), 0.08],
          [capsule(A, 15, 16), 0.058],
          [[A[0], A[2], A[2].clone().lerp(A[3], 0.63)], torso],
          [[A[3]], 0.102],
          [[A[4]], 0.123],
        ];
        for (const [a, b, r] of [
          [8, 9, 0.075],
          [9, 10, 0.055],
          [14, 15, 0.075],
          [15, 16, 0.055],
        ])
          for (const x of capsule(B, a, b))
            for (const [Q, s] of parts)
              for (const y of Q) assert.ok(r + s - x.distanceTo(y) < 0.045, `${label} legs clip at ${u}`);
      }
    }
    assert.ok(gap < 0.9, `${label} walks in to arm's length`);
    assert.ok(
      peak.y > peak.head + 0.1,
      `${label} hips peak ${(peak.y - peak.head).toFixed(3)} above the head`,
    );
    // From the landing on, the run-in and the standing form settle the same
    // way, so the next exchange starts from the same place.
    for (let u = beat.landing; u <= 1; u += 1 / 200) {
      const [a, b] = [read(u, popup), read(u)];
      for (const i of [0, 1])
        for (let j = 0; j < a[i].length; j++)
          assert.ok(a[i][j].distanceTo(b[i][j]) < 0.05, `${label} settles apart at ${u}`);
    }
    for (const i of [0, 1])
      read(1)[i].forEach((p, j) =>
        assert.ok(p.distanceTo(read(1, popup)[i][j]) < 0.002, `${label} end ${j}`),
      );
  }
});
