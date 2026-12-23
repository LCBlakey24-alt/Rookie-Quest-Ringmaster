const test = require("node:test");
const assert = require("node:assert/strict");

// The two bodies as capsules, a little slimmer than the skin. Flesh gives
// where they hold each other, so some overlap is a grip. More than that is a
// limb passing through a body.
const { booked, stage } = require("./pair-stage.cjs");
const lifts = [
  ["suplex", undefined, 0.105],
  ["chokeslam", undefined, 0.105],
  ["powerbomb", null, 0.115],
  ["powerbomb", "popup", 0.115],
  ["powerbomb", "spinebuster", 0.115],
  ["powerbomb", "driver", 0.115],
  ["powerbomb", "cutter", 0.12],
];

// Shortest distance between the segments a-b and c-d.
function between(a, b, c, d) {
  const u = b.clone().sub(a),
    v = d.clone().sub(c),
    w = a.clone().sub(c);
  const [uu, uv, vv, uw, vw] = [u.dot(u), u.dot(v), v.dot(v), u.dot(w), v.dot(w)];
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const span = uu * vv - uv * uv;
  let s = uu < 1e-9 ? 0 : span > 1e-9 ? clamp((uv * vw - vv * uw) / span) : 0;
  const t = vv < 1e-9 ? 0 : clamp((uv * s + vw) / vv);
  if (uu > 1e-9) s = clamp((uv * t - uw) / uu);
  return a.clone().addScaledVector(u, s).distanceTo(c.clone().addScaledVector(v, t));
}
function body(q) {
  const across = q[5].clone().sub(q[11]).normalize();
  const front = across.clone().cross(q[3].clone().sub(q[0])).normalize();
  const chest = q[2].clone().lerp(q[3], 0.55);
  const crown = q[4].clone().sub(q[3]).normalize();
  const skull = q[4].clone().addScaledVector(crown, 0.075).addScaledVector(front, 0.055);
  const parts = [["head", skull, skull, 0.105]];
  for (const i of [0, 1]) {
    const [shoulder, elbow, wrist, hip, knee, ankle] = [5, 6, 7, 8, 9, 10].map((j) => q[j + 6 * i]);
    const flank = (p) =>
      p
        .clone()
        .addScaledVector(front, 0.06)
        .addScaledVector(across, i ? -0.06 : 0.06);
    const palm = wrist.clone().lerp(q[23 + 15 * i], 0.7);
    parts.push(
      ["trunk", flank(q[0]), flank(chest), 0.115],
      ["upper arm", shoulder, elbow, 0.05],
      ["forearm", elbow, wrist, 0.04],
      ["hand", palm, palm, 0.045],
      ["thigh", hip, knee, 0.08],
      ["shin", knee, ankle, 0.052],
    );
  }
  return parts;
}

test("no limb passes through the other wrestler in a lift", async () => {
  for (const [key, form, most] of lifts) {
    const each = await stage(booked(["Powerhouse", "Brawler"], 1), key);
    let worst = [0];
    for (const { label, beat, pair } of each(form)) {
      const turned = form === "spinebuster" || form === "cutter" ? -1 : 1;
      for (let dt = -4.2; dt <= 0.4; dt += 0.05) {
        const { lead, opponent } = pair(dt, turned * (beat.offense ? -1 : 1));
        const other = body(opponent);
        for (const [mine, a, b, r] of body(lead))
          for (const [theirs, c, d, s] of other) {
            const depth = r + s - between(a, b, c, d);
            if (depth > worst[0]) worst = [depth, `${mine} in ${theirs}, ${label} at ${dt.toFixed(2)}`];
          }
      }
    }
    if (process.env.VERBOSE) console.log(form ?? key, (100 * worst[0]).toFixed(1), worst[1]);
    assert.ok(worst[0] < most, `${form ?? key}: ${(100 * worst[0]).toFixed(1)} cm, ${worst[1]}`);
  }
});

// Drawn on two full-size rigs, a taller lifter used to have the opponent sunk
// into the shoulders and a shorter one had them floating above.
test("a powerbomb seats the opponent on the shoulders, whatever the two heights", async () => {
  for (const form of [null, "popup"]) {
    const each = await stage(booked(["Powerhouse", "Brawler"], 1), "powerbomb");
    for (const { label, pair } of each(form)) {
      const { lead, opponent } = pair(-0.8);
      const seat = opponent[0].y - (lead[5].y + lead[11].y) / 2;
      assert.ok(seat > 0.1 && seat < 0.22, `${label}: hips ${seat.toFixed(2)} above the shoulders`);
    }
  }
});

// The lifter gets up from the knees one boot at a time. The boot used to be
// pulled straight through under the hip, and the knee jumped as it folded.
test("the front boot comes through without the knee jumping", async () => {
  for (const form of [null, "spinebuster"]) {
    const each = await stage(booked(["Powerhouse", "Brawler"], 1), "powerbomb");
    for (const { label, beat, pair } of each(form)) {
      const turned = form ? -1 : 1;
      const at = (dt) => pair(dt, turned * (beat.offense ? -1 : 1)).lead;
      let a = at(0.3),
        b = at(0.3 + 1 / 60);
      for (let dt = 0.3 + 2 / 60; dt < 2.4; dt += 1 / 60) {
        const c = at(dt);
        for (const knee of [9, 15]) {
          const jump = 60 * Math.abs(c[knee].distanceTo(b[knee]) - b[knee].distanceTo(a[knee]));
          assert.ok(jump < 3, `${label}: knee speed jumps ${jump.toFixed(1)} m/s at ${dt.toFixed(2)}`);
        }
        [a, b] = [b, c];
      }
    }
  }
});

// Stepping round the falling opponent, the pinner used to leave the outside
// hand behind in the ring and walk their own chest through it.
test("a pinner's forearms stay out of their own chest on the way down", async () => {
  const each = await stage(booked(["Powerhouse", "Brawler"], 1), "cover");
  for (const { label, pair } of each(null)) {
    for (let dt = -1.8; dt <= 0.4; dt += 0.05) {
      const parts = body(pair(dt).lead);
      for (const [, a, b, r] of parts.filter(([part]) => part === "forearm"))
        for (const [, c, d, s] of parts.filter(([part]) => part === "trunk")) {
          const depth = 100 * (r + s - between(a, b, c, d));
          assert.ok(depth < 11, `${label}: ${depth.toFixed(1)} cm at ${dt.toFixed(2)}`);
        }
    }
  }
});
