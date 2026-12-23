const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("ui/js/ringside-match.js", "utf8");
function load(code) {
  const window = {};
  vm.runInNewContext(code, { window });
  return window.RingsideMatch;
}
const M = load(source);
// The same programme with the pop-up choice switched off.
const choice = /const popup =\s*key === "powerbomb" && [^;]+;/;
assert.match(source, choice);
const classic = load(source.replace(choice, "const popup = false;"));

const roster = (styles) =>
  styles.map((style, i) => [{ uid: String(i), look: { style }, fatigue: 20 + 10 * i }]);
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

test("an agile receiver is popped up without changing the seeded programme", () => {
  const run = M.program(match, true);
  const plain = classic.program(match, true);
  const bombs = beatsOf(run, "powerbomb");
  assert.ok(bombs.length >= 2);
  for (const b of bombs) assert.equal(b.form, "popup");
  // Only the move's name tells the two apart. Chapters, sounds, the clock and
  // every other beat value stay identical. Each programme comes from its own
  // context, so compare plain copies.
  const titles = run.chapters.map((c) => c.title);
  assert.equal(titles.filter((title) => title === "Pop-up powerbomb").length, bombs.length);
  assert.ok(!titles.includes("Powerbomb"));
  const plainCopy = (x) => JSON.stringify(x).replaceAll('"Pop-up powerbomb"', '"Powerbomb"');
  assert.equal(plainCopy(run.chapters), plainCopy(plain.chapters));
  assert.equal(plainCopy(run.sounds), plainCopy(plain.sounds));
  assert.equal(run.duration, plain.duration);
  assert.equal(run.bell, plain.bell);
  for (const { at } of run.chapters) {
    const { form, ...rest } = run.at(at).beat ?? {};
    assert.equal(plainCopy(rest), plainCopy(plain.at(at).beat ?? {}));
  }
  // The mat sound sits on the shared landing marker of each pop-up.
  for (const b of bombs) {
    assert.equal(b.landing, 0.62);
    const slam = run.sounds.find(
      (s) => s.sound === "slam" && Math.abs(s.at - (b.start + b.landing * b.length)) < 1e-9,
    );
    assert.ok(slam, "slam cue at landing");
  }
  // A grounded receiver still takes the classic powerbomb.
  const heavy = M.program({ ...match, teams: roster(["Powerhouse", "Brawler"]) }, true);
  for (const b of beatsOf(heavy, "powerbomb")) assert.equal(b.form, undefined);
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

test("both rigs share one clip: seated top, standing finish, planted feet and clear legs", async () => {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { throws } = await import("../../ui/js/ringside-throws.mjs");
  const run = M.program(match, true);
  const tracks = [M.timeline(match, 0), M.timeline(match, 1)];
  const beat = beatsOf(run, "powerbomb")[0];
  const offense = beat.offense,
    receiver = 1 - offense;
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
    const read = (u) =>
      activePoses(match, tracks, rigs, { ...run.at(beat.start + u * beat.length), beat, u }, M).map(
        (p, i) => {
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
        },
      );

    // Top pose: hips above the shoulder line, knees bent, trunk upright.
    for (const u of [0.48, 0.52, 0.56]) {
      const [A, B] = [read(u)[offense], read(u)[receiver]];
      const shoulders = Math.max(A[5].y, A[11].y);
      assert.ok(B[0].y > shoulders + 0.05, `${label} seated above the shoulders at ${u}`);
      for (const [h, k, a] of [
        [8, 9, 10],
        [14, 15, 16],
      ])
        assert.ok(angle(B, h, k, a) < 120, `${label} knee bent at ${u}`);
      assert.ok(B[3].clone().sub(B[0]).angleTo(up) < 0.6, `${label} upright trunk at ${u}`);
      // Roles hold: the attacker stands, the receiver is off the mat.
      assert.ok(Math.max(A[10].y, A[16].y) < 0.15 && Math.min(B[10].y, B[16].y) > 0.6, label);
    }
    // Still in the air just before the marker, on the mat at it.
    assert.ok(read(beat.landing - 0.02)[receiver][0].y > 0.45, `${label} not down early`);
    const impact = read(beat.landing);
    assert.ok(impact[receiver][0].y < 0.25, `${label} receiver on the mat`);
    // The attacker finishes on the feet, not on the knees.
    const A = impact[offense];
    assert.ok(Math.min(A[9].y, A[15].y) > 0.3 && Math.max(A[10].y, A[16].y) < 0.15, `${label} standing`);
    assert.ok(read(0.95)[offense][0].y > 0.88 * rigs[offense].scale.y, `${label} stands back up`);

    let last, plant;
    for (let k = 0; k <= beat.length * hz; k++) {
      const u = k / hz / beat.length;
      const [A, B] = (() => {
        const pair = read(u);
        return [pair[offense], pair[receiver]];
      })();
      // The attacker's boots stay planted from the catch to the release.
      if (u >= 0.27 && u <= release) {
        plant ??= [A[10].clone(), A[16].clone()];
        assert.ok(
          A[10].distanceTo(plant[0]) < 0.01 && A[16].distanceTo(plant[1]) < 0.01,
          `${label} slide ${u}`,
        );
      }
      // No snapped limb or popped pose on either rig.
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
      // The receiver's legs pass round the attacker's arms, head and legs.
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
  }
});
