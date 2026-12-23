const test = require("node:test");
const assert = require("node:assert/strict");

// The chokeslam takes the throat at arm's length, steps in beside the opponent,
// lifts them as high as the attacker's own arm goes and drives them down on to
// their back. It is measured on four pairings, from both corners and with the
// opponent rolling to either side.
const { M, booked, beatsOf, stage, hz, opposite } = require("./pair-stage.cjs");

const match = booked(["Powerhouse", "Striker"], 3);
const beats = beatsOf(M.program(match, true), "chokeslam");
const bend = (joints, a, b, c) =>
  180 - (joints[a].clone().sub(joints[b]).angleTo(joints[c].clone().sub(joints[b])) * 180) / Math.PI;
const cm = (n) => (100 * n).toFixed(1) + " cm";
// From the far corner the whole hold changes hands.
const sides = (beat) => {
  const same = (i) => (beat.offense ? opposite(i) : i);
  return { throat: same(13), hip: same(7), near: same(16), elbow: [11, 12, 13].map(same) };
};
// How far a joint is ahead of the attacker's corner and out to the side that
// the opponent falls on.
const ahead = (beat, q) => (beat.offense ? -q.x : q.x);

test("the matches book the chokeslam", () => {
  assert.ok(beats.length);
});

test("the throat is taken with an almost straight arm and held there until the drive", async () => {
  const each = await stage(match, "chokeslam");
  for (const { label, beat, pair } of each("chokeslam"))
    for (let t = -3.3; t <= -0.5; t += 0.05) {
      const { lead, opponent } = pair(t);
      const { throat, hip, elbow } = sides(beat);
      const at = `${label} at ${t.toFixed(2)}`;
      const gap = lead[throat].distanceTo(opponent[3]);
      assert.ok(gap > 0.08 && gap < 0.22, `${at}: the wrist is ${cm(gap)} from the neck`);
      // Shown off at arm's length first, with the heads well apart.
      if (t < -2.5) {
        assert.ok(bend(lead, ...elbow) < 75, `${at}: the arm bends ${bend(lead, ...elbow).toFixed(0)}°`);
        const heads = lead[4].distanceTo(opponent[4]);
        assert.ok(heads > 0.6, `${at}: heads ${cm(heads)} apart`);
      }
      if (t > -1.55) {
        const hold = lead[hip].distanceTo(opponent[0]);
        assert.ok(hold < 0.36, `${at}: the other hand is ${cm(hold)} from the hips`);
      }
    }
});

test("the lift goes up to the end of a straight arm and never drops before the drive", async () => {
  const each = await stage(match, "chokeslam");
  for (const { label, beat, pair } of each("chokeslam")) {
    const { elbow } = sides(beat);
    const { lead, opponent } = pair(-0.45);
    assert.ok(
      bend(lead, ...elbow) < 45,
      `${label}: the lifting arm bends ${bend(lead, ...elbow).toFixed(0)}°`,
    );
    assert.ok(opponent[4].y > lead[4].y + 0.25, `${label}: lifted only ${cm(opponent[4].y - lead[4].y)}`);
    for (const boot of [10, 16])
      assert.ok(opponent[boot].y > 0.3, `${label}: boot ${boot} is ${cm(opponent[boot].y)} up`);
    let before = pair(-1.45).opponent[0].y;
    for (let t = -1.45; t <= -0.45; t += 1 / hz) {
      const now = pair(t).opponent[0].y;
      assert.ok(now > before - 0.004, `${label}: the lift sinks at ${t.toFixed(2)}`);
      before = now;
    }
    // One drop: the pelvis only gets faster until the back meets the mat.
    const y = (t) => pair(t).opponent[0].y;
    assert.ok(y(0) < 0.2, `${label}: lands ${cm(y(0))} up`);
    let speed = 0;
    for (let t = -0.26; t <= 0; t += 1 / hz) {
      const now = (y(t - 1 / hz) - y(t)) * hz;
      assert.ok(now > speed - 0.35, `${label}: the fall brakes at ${t.toFixed(2)}`);
      speed = now;
    }
    assert.ok(speed > 4.5, `${label}: lands at ${speed.toFixed(1)} m/s`);
  }
});

test("the bodies stay beside each other: no torso or head passes through the other", async () => {
  const each = await stage(match, "chokeslam");
  for (const { label, beat, pair } of each("chokeslam"))
    for (const variant of [1, -1])
      for (let t = -4.5; t <= 3; t += 0.05) {
        const { lead, opponent } = pair(t, variant);
        const at = `${label}, roll ${variant}, at ${t.toFixed(2)}`;
        const heads = lead[4].distanceTo(opponent[4]);
        assert.ok(heads > 0.28, `${at}: heads ${cm(heads)} apart`);
        const chests = lead[2].distanceTo(opponent[2]);
        assert.ok(chests > 0.24, `${at}: chests ${cm(chests)} apart`);
        // The opponent always falls on the camera's side, legs outside the boot.
        if (t > -0.3 && t < 0.1) {
          const { near } = sides(beat);
          for (const j of [10, 16]) {
            const gap = opponent[j].z - lead[near].z;
            if (ahead(beat, opponent[j]) < ahead(beat, lead[near]) + 0.2)
              assert.ok(gap > 0.05, `${at}: a falling boot is ${cm(gap)} outside the attacker's`);
          }
        }
      }
});

test("nothing jumps, and both corners play the same hold", async () => {
  const each = await stage(match, "chokeslam");
  const seen = new Map();
  for (const { label, beat, pair } of each("chokeslam")) {
    let before = pair(-4.4);
    for (let t = -4.4 + 1 / hz; t <= 3; t += 1 / hz) {
      const now = pair(t);
      for (const who of ["lead", "opponent"])
        for (const j of [0, 4, 6, 7, 9, 10, 12, 13, 15, 16]) {
          const step = now[who][j].distanceTo(before[who][j]);
          assert.ok(
            step < 0.17,
            `${label}: ${who} joint ${j} moves ${cm(step)} in a frame at ${t.toFixed(2)}`,
          );
        }
      before = now;
    }
    // Mirror the far corner's picture on to the near corner's.
    const pairing = label.split(" from ")[0];
    const shots = [-3.2, -2.8, -1.4, -0.9, -0.45, -0.1].map((t) => pair(t));
    if (!beat.offense) seen.set(pairing, shots);
    else
      for (const [k, shot] of shots.entries())
        for (const who of ["lead", "opponent"])
          for (let j = 0; j < 17; j++) {
            const q = shot[who][opposite(j)].clone();
            q.x *= -1;
            const off = q.distanceTo(seen.get(pairing)[k][who][j]);
            assert.ok(off < 0.03, `${label}: ${who} joint ${j} is ${cm(off)} from the other corner's`);
          }
  }
});
