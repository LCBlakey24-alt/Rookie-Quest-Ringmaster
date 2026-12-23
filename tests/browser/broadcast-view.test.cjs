const test = require("node:test");
const assert = require("node:assert/strict");

// The broadcast camera has to show the move. For every pairing, from both
// corners, this measures how much of each wrestler hides behind the other.
const { booked, stage } = require("./pair-stage.cjs");
const pair = ["Powerhouse", "Brawler"];

// How far a sight line passes from the segment a-b.
function clearance(from, to, a, b) {
  let best = Infinity;
  for (let i = 0; i <= 8; i++) {
    const q = a.clone().lerp(b, i / 8);
    const line = to.clone().sub(from);
    const w = Math.max(0, Math.min(1, q.clone().sub(from).dot(line) / line.lengthSq()));
    best = Math.min(best, from.clone().addScaledVector(line, w).distanceTo(q));
  }
  return best;
}
// Share of one wrestler's head, chest and hips behind the other's body.
function hidden(from, me, other) {
  const solid = [
    [0, 2, 0.15],
    [2, 3, 0.15],
    [3, 4, 0.1],
    [8, 9, 0.08],
    [14, 15, 0.08],
  ];
  const spots = [
    [me[4], 0.45],
    [me[2], 0.3],
    [me[0], 0.25],
  ];
  return spots.reduce((sum, [q, share]) => {
    // Stop short of the point itself, so touching is not hiding.
    const to = from.clone().lerp(q, 1 - 0.14 / from.distanceTo(q));
    return sum + (solid.some(([a, b, r]) => clearance(from, to, other[a], other[b]) < r) ? share : 0);
  }, 0);
}

// The moment, in seconds from the landing, that each shot has to show, and how
// much of either wrestler may be hidden on average while it does.
const shots = [
  ["rebound", undefined, -0.75, 0.9, 0.05],
  ["suplex", undefined, 1.6, 3.2, 0.075],
  ["powerbomb", undefined, -3.5, -1.5, 0.05],
  ["powerbomb", "spinebuster", 1, 3, 0.05],
  ["powerbomb", "driver", 1.4, 3, 0.05],
  ["powerbomb", "cutter", -2.2, 1.2, 0.06],
  ["cover", undefined, 0.8, 2.6, 0.35],
];

test("the broadcast camera shows both wrestlers through the key moment of every move", async () => {
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { broadcastShot } = await import("../../ui/js/ringside-broadcast.mjs");
  for (const [key, form, from, until, most] of shots) {
    const each = await stage(booked(pair, 1), key);
    let sum = 0,
      count = 0;
    for (const { beat, poses, pair: at } of each(form)) {
      // A match always turns these two moves the way that opens to the cameras.
      const turned = form === "spinebuster" || form === "cutter" ? -1 : 1;
      const variant = turned * (beat.offense ? -1 : 1);
      for (let dt = from; dt <= until; dt += 0.1) {
        const { lead, opponent } = at(dt, variant);
        const action = poses(dt, variant).map((p, side) => ({
          x: (side ? -1 : 1) * p.x,
          z: (side ? -1 : 1) * p.z,
        }));
        const eye = new Vector3(...broadcastShot(beat, beat.landing + dt / beat.length, action).from);
        sum += Math.max(hidden(eye, lead, opponent), hidden(eye, opponent, lead));
        count++;
      }
    }
    const share = sum / count;
    assert.ok(share < most, `${form ?? key}: ${(100 * share).toFixed(0)}% hidden`);
  }
});

// The clock covers the top of the picture and the caption bar the bottom. On a
// scale from -1 to 1 up the frame, they leave -0.67 to 0.84 clear.
test("heads stay under the clock and boots stay in sight through every lift", async () => {
  const { PerspectiveCamera, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { broadcastShot } = await import("../../ui/js/ringside-broadcast.mjs");
  const lens = new PerspectiveCamera(36, 16 / 9, 0.1, 60);
  const lifts = [
    ["suplex"],
    ["chokeslam"],
    ["powerbomb", null],
    ["powerbomb", "popup"],
    ["powerbomb", "spinebuster"],
    ["powerbomb", "driver"],
    ["powerbomb", "cutter"],
  ];
  for (const [key, form] of lifts) {
    const each = await stage(booked(pair, 1), key);
    for (const { label, beat, poses, pair: at } of each(form)) {
      const turned = form === "spinebuster" || form === "cutter" ? -1 : 1;
      const variant = turned * (beat.offense ? -1 : 1);
      for (let dt = -4; dt <= 1.5; dt += 0.1) {
        const { lead, opponent } = at(dt, variant);
        const action = poses(dt, variant).map((p, side) => ({
          x: (side ? -1 : 1) * p.x,
          z: (side ? -1 : 1) * p.z,
        }));
        const { from, aim } = broadcastShot(beat, beat.landing + dt / beat.length, action);
        lens.position.set(...from);
        lens.lookAt(...aim);
        lens.updateMatrixWorld();
        const height = (q, by) =>
          q
            .clone()
            .add(new Vector3(0, by, 0))
            .project(lens).y;
        for (const body of [lead, opponent]) {
          const when = `${key} ${label} at ${dt.toFixed(1)}`;
          const crown = height(body[4], 0.15);
          assert.ok(crown < 0.8, `${when}: head at ${crown.toFixed(2)}`);
          for (const ankle of [10, 16]) {
            const sole = height(body[ankle], -0.09);
            assert.ok(sole > -0.76, `${when}: boot at ${sole.toFixed(2)}`);
          }
        }
      }
    }
  }
});

test("the camera walks round the ring at an operator's pace and is the same from either corner", async () => {
  const { broadcastShot } = await import("../../ui/js/ringside-broadcast.mjs");
  const still = [
    { x: 0.5, z: 0 },
    { x: -0.5, z: 0 },
  ];
  const beats = shots.map(([key, form]) => ({
    key,
    form,
    length: 8.6,
    landing: key === "suplex" ? 0.49 : 0.62,
  }));
  beats.push(
    { key: "chokeslam", length: 8.6, landing: 0.62 },
    { key: "dropkick", length: 8.6, landing: 0.46 },
  );
  for (const beat of beats) {
    const attempt = beat.key === "cover" ? { impact: 0.26, escape: 0.68 } : undefined;
    const heading = (u, offense = 0) => {
      const { from, aim } = broadcastShot({ ...beat, attempt, offense }, u, still);
      return Math.atan2(from[0] - aim[0], from[2] - aim[2]);
    };
    for (let u = 0; u < 0.995; u += 0.005) {
      const rate = Math.abs(heading(u + 0.005) - heading(u)) / (0.005 * beat.length);
      assert.ok(rate < 0.75, `${beat.form ?? beat.key} at ${u.toFixed(3)}: ${rate.toFixed(2)} rad/s`);
      assert.ok(Math.abs(heading(u) + heading(u, 1)) < 1e-9, `${beat.form ?? beat.key} is not mirrored`);
      // Always on the hard camera's side of the ring.
      assert.ok(Math.abs(heading(u)) < 1.25, `${beat.form ?? beat.key} crosses the line`);
    }
  }
});
