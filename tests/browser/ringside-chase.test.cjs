const test = require("node:test");
const assert = require("node:assert/strict");
const { M, AI, plain, booked, builds, skeletons, inRing } = require("./pair-stage.cjs");

// Running the ropes, from the fifth move book: into the ropes, past the other one
// in the middle, into the far ropes, and somebody is laid out.
const styles = ["Striker", "Technician", "Powerhouse", "High flyer", "Brawler", "Showboat"];
function fight(week, book = 5) {
  const m = booked([styles[week % 6], styles[(week * 5 + 2) % 6]], book);
  Object.assign(m, { minutes: 18, winner: week % 2 });
  m.context.week = week;
  return m;
}
function runs(run) {
  const seen = new Map();
  for (let t = 16; t < run.closing; t += 0.5) {
    const { beat } = run.at(t);
    if (beat?.key === "rebound") seen.set(beat.start, beat);
  }
  return [...seen.values()];
}

test("the ropes are run three ways, and only somebody with spring leaps over", () => {
  const passes = { drop: 0, frog: 0, duck: 0 };
  for (let week = 1; week <= 40; week++) {
    const m = fight(week),
      run = M.program(m, true);
    for (const b of runs(run)) {
      passes[b.chase.pass]++;
      if (b.chase.pass === "frog") {
        assert.match(m.context.workers[b.offense].style, /Striker|High flyer|Showboat/);
        assert.ok(b.ai.energy[b.offense] > 0.3, "not on tired legs");
      }
      // Heard in the ropes both times, a moment before the body is deepest in them.
      const hit = b.start + b.hits[0][0] * b.length;
      for (const n of [3, 1])
        assert.ok(
          run.sounds.some((s) => s.sound === "corner" && Math.abs(s.at - (hit - n * b.chase.leg)) < 0.1),
        );
    }
  }
  for (const [pass, n] of Object.entries(passes)) assert.ok(n > 25, `${n} times ${pass}`);
});

test("shows booked before keep the clothesline they had", () => {
  for (const book of [0, 1, 3, 4])
    for (const week of [1, 2, 3, 4])
      for (const b of runs(M.program(fight(week, book), true))) assert.equal(b.chase, undefined);
});

test("the commentary says who is running and what happens in the middle", () => {
  const said = {};
  for (let week = 1; week <= 12; week++) {
    const m = fight(week),
      run = M.program(m, true);
    for (const b of runs(run)) {
      const { pass, leg } = b.chase,
        hit = b.start + b.hits[0][0] * b.length;
      const [who, rival] = [b.offense, 1 - b.offense].map((side) => m.teams[side][0].name);
      const line = (t) => AI.desk(m, null, run.at(hit + t)).line;
      said[pass] = [-3 * leg, -1.6, -0.5, 0.3].map((t) =>
        line(t).replaceAll(who, "A").replaceAll(rival, "B"),
      );
    }
  }
  assert.deepEqual(said, {
    drop: [
      "A sends B into the ropes.",
      "A drops flat and B has to go over.",
      "B comes back off the ropes.",
      "A cuts B down with a clothesline.",
    ],
    frog: [
      "A sends B into the ropes.",
      "A leaps clean over B.",
      "B comes back off the ropes.",
      "A cuts B down with a clothesline.",
    ],
    duck: [
      "B sends A into the ropes.",
      "A ducks under the arm.",
      "A hits the far ropes.",
      "A comes back and takes B down with a clothesline.",
    ],
  });
});

// The bodies as rounded sticks, thinner than they are drawn.
const parts = [
  ["trunk", 0, 2, 0.13],
  ["chest", 2, 3, 0.13],
  ["head", 3, 4, 0.1],
  ["arm", 5, 6, 0.05],
  ["forearm", 6, 7, 0.04],
  ["arm", 11, 12, 0.05],
  ["forearm", 12, 13, 0.04],
  ["thigh", 8, 9, 0.08],
  ["shin", 9, 10, 0.055],
  ["thigh", 14, 15, 0.08],
  ["shin", 15, 16, 0.055],
];
function between(p, q, r, s) {
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const d = q.clone().sub(p),
    e = s.clone().sub(r),
    f = p.clone().sub(r);
  const a = d.lengthSq(),
    b = d.dot(e),
    c = e.lengthSq(),
    h = d.dot(f),
    k = e.dot(f);
  let u = clamp((b * k - h * c) / Math.max(1e-9, a * c - b * b));
  const v = clamp((b * u + k) / c);
  u = clamp((b * v - h) / a);
  return p.clone().addScaledVector(d, u).distanceTo(r.clone().addScaledVector(e, v));
}
function overlap(one, two) {
  let most = { by: -9 };
  for (const [a, i, j, r] of parts)
    for (const [b, k, l, s] of parts) {
      const by = r + s - between(one[i], one[j], two[k], two[l]);
      if (by > most.by) most = { by, what: `${a} and ${b}` };
    }
  return most;
}

// Every frame of each way across, both ways round and in both directions.
async function measure(size) {
  const plan = await inRing(size);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { chaseState } = await import("../../ui/js/ringside-chase.mjs");
  const { officialRoute } = await import("../../ui/js/ringside-pose.mjs");
  const { rigsOf, solve } = await skeletons();
  const worst = {},
    seen = new Set();
  const most = (what, value, at) => {
    if (!(value <= worst[what]?.value)) worst[what] = { value, at };
  };
  for (let week = 1; week <= 40 && seen.size < 12; week++) {
    const m = fight(week),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    for (const beat of runs(run)) {
      const { offense, variant } = beat,
        { pass } = beat.chase;
      const kind = [pass, offense, variant].join(" ");
      if (seen.has(kind)) continue;
      const rigs = rigsOf(builds[seen.size % builds.length]);
      seen.add(kind);
      const at = (t) => solve(activePoses(m, tracks, rigs, run.at(t), M), rigs);
      const { times } = chaseState(beat, 0, rigs[0].scale);
      const print = [[], []];
      let was;
      for (let i = 0; i <= beat.length * 60; i++) {
        const t = beat.start + i / 60,
          s = i / 60 - times.hit,
          u = i / 60 / beat.length,
          where = `${pass}, side ${offense}, variant ${variant}, ${s.toFixed(2)} s from the hit, ${size} ft`;
        const out = at(t);
        // The first and last moments still belong to the exchanges either side.
        if (u > 0.13 && u < 0.87) {
          out.forEach((body, side) => {
            const { feet, runs: runner, step } = chaseState(beat, side, rigs[side].scale);
            // Laid out, the boots leave the floor with everything else.
            const standing = side === offense || s < -0.02;
            // Mirrored, the left boot does what the right one was planned to.
            [10, 16].forEach((ankle, i) => {
              const n = variant < 0 ? 1 - i : i;
              let key = null;
              if (runner && s > -3 * times.leg - 0.4 && s < 0) {
                // The middle of the time a running boot is down.
                const phase = ((((s + step / 2) / (2 * step) - n / 2) % 1) + 1) % 1;
                if (phase > 0.06 && phase < 0.18)
                  key = `run ${Math.floor((s + step / 2) / (2 * step) - n / 2)}`;
              } else if (!runner || s > 0.7) {
                const k = feet[n].findLastIndex((r) => r.lift <= s);
                if (s > feet[n][k].land + 0.04 && s < (feet[n][k + 1]?.lift ?? 99) - 0.02) key = `step ${k}`;
              }
              const p = print[side][n];
              if (key == null || !standing) return;
              if (p?.key !== key) print[side][n] = { key, x: body[ankle].x, z: body[ankle].z };
              else
                most(
                  key.startsWith("run") ? "a running boot slides" : "a planted boot slides",
                  Math.hypot(body[ankle].x - p.x, body[ankle].z - p.z),
                  where,
                );
            });
            if (was) most("the hips travel", body[0].distanceTo(was[side][0]) * 60, where);
            most(
              "the hips sink into the ropes",
              (Math.abs(body[0].x) + Math.abs(body[0].z)) * Math.SQRT1_2 - plan.ropeLine,
              where,
            );
          });
          const ref = officialRoute(t, t, t, run.at(t), m.winner ? 1 : -1);
          for (const body of out)
            most("the referee is in the way", -Math.hypot(body[0].x - ref.x, body[0].z - ref.z), where);
          // Apart from the whip and the clothesline, nobody touches anybody.
          if (s > times.go + 0.25 && (s < -0.16 || s > 0.3)) {
            const { by, what } = overlap(...out);
            most("the bodies overlap", by, `${what}, ${where}`);
          }
        }
        was = u > 0.13 ? out : null;
      }
      // In the middle: over, or under.
      const middle = [-0.12, -0.06, 0, 0.06].map((s) => at(beat.start + times.hit + times.pass + s));
      const [lead, other] = [offense, 1 - offense];
      if (pass === "frog")
        most("the leap is too low", Math.max(...middle.map((o) => o[other][4].y - o[lead][0].y)), kind);
      if (pass === "drop")
        most("the one on the canvas is not flat", Math.max(...middle.map((o) => o[lead][4].y)), kind);
      if (pass === "duck") most("the head is not under", Math.max(...middle.map((o) => o[lead][4].y)), kind);
      const hit = at(beat.start + times.hit),
        right = variant > 0 ? 13 : 7;
      most(
        "the arm misses",
        between(hit[lead][right - 1], hit[lead][right], hit[other][2], hit[other][4]),
        kind,
      );
      const landed = at(beat.start + beat.landing * beat.length + 0.05);
      most("the other one is still up", landed[other][2].y, kind);
    }
  }
  assert.equal(seen.size, 12, "every way across was seen from every side");
  await inRing(16);
  return worst;
}
const limits = {
  "a planted boot slides": 0.02,
  "a running boot slides": 0.03,
  "the hips travel": { 16: 5.2, 18: 6, 20: 6.7 },
  "the hips sink into the ropes": 0.16,
  "the referee is in the way": -0.7,
  "the bodies overlap": 0.08,
  "the leap is too low": 0,
  "the one on the canvas is not flat": 0.5,
  "the head is not under": 1.3,
  "the arm misses": 0.22,
  "the other one is still up": 0.45,
};
for (const size of [16, 18, 20])
  test(`the ropes are run at full speed in a ${size} ft ring, and nobody goes through anybody`, async (t) => {
    const worst = await measure(size);
    for (const [what, limit] of Object.entries(limits)) {
      const { value, at } = worst[what],
        most = limit[size] ?? limit;
      t.diagnostic(`${what}: ${value.toFixed(3)} (${at})`);
      assert.ok(value <= most, `${what}: ${value.toFixed(3)} against ${most}, in ${at}`);
    }
  });

test("the same moment of a run always gives the same picture", async () => {
  await inRing(16);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf } = await skeletons();
  const rigs = rigsOf(builds[2]);
  const show = () => {
    const m = fight(2),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    return { run, at: (t) => plain(activePoses(m, tracks, rigs, run.at(t), M)) };
  };
  const first = show(),
    [beat] = runs(first.run);
  const times = Array.from({ length: 60 }, (_, i) => beat.start + (i / 60) * beat.length);
  const forwards = times.map(first.at);
  const again = show();
  for (const i of times.map((_, i) => (i * 37) % 60)) assert.deepEqual(again.at(times[i]), forwards[i]);
});
