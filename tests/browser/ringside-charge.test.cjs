const test = require("node:test");
const assert = require("node:assert/strict");
const { M, AI, plain, booked, builds, skeletons, inRing, between, overlap } = require("./pair-stage.cjs");

// Into the corner, from the fifth move book: whipped into the pads, somebody charges
// in after them, and it lands or it does not.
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
const charges = (run) => runs(run).filter((b) => b.charge);

test("some runs go to the corner instead, and end there three ways", () => {
  const ways = { crash: 0, dodge: 0, climb: 0 };
  let all = 0;
  for (let week = 1; week <= 40; week++) {
    const m = fight(week),
      run = M.program(m, true);
    for (const b of runs(run)) {
      all++;
      assert.ok(!b.charge !== !b.chase, "the ropes or the corner, never both and never neither");
      if (!b.charge) continue;
      ways[b.charge.way]++;
      if (b.charge.way === "climb") {
        assert.match(m.context.workers[b.offense].style, /Striker|High flyer|Showboat/);
        assert.ok(b.ai.energy[b.offense] > 0.3, "not on tired legs");
      }
      // Heard twice in the pads: one body, and then the other.
      const hit = b.start + b.hits[0][0] * b.length;
      const heard = run.sounds.filter(
        (s) => s.sound === "corner" && s.options?.kind === "pad" && s.at > hit - 5 && s.at < hit,
      );
      assert.equal(heard.length, 2);
    }
  }
  for (const [way, n] of Object.entries(ways)) assert.ok(n > 15, `${n} times ${way}`);
  const share = Object.values(ways).reduce((a, b) => a + b) / all;
  assert.ok(share > 0.3 && share < 0.55, `${share.toFixed(2)} of the runs`);
});

test("shows booked before keep the clothesline they had", () => {
  for (const book of [0, 1, 3, 4])
    for (const week of [1, 2, 3, 4])
      for (const b of runs(M.program(fight(week, book), true))) assert.equal(b.charge, undefined);
});

test("the commentary follows the charge, whichever way it goes", () => {
  const said = {};
  for (let week = 1; week <= 12; week++) {
    const m = fight(week),
      run = M.program(m, true);
    for (const b of charges(run)) {
      const hit = b.start + b.hits[0][0] * b.length;
      const [who, rival] = [b.offense, 1 - b.offense].map((side) => m.teams[side][0].name);
      said[b.charge.way] = [-3.5, -2.6, -2.2, -1.5, 0.3].map((t) =>
        AI.desk(m, null, run.at(hit + t))
          .line.replaceAll(who, "A")
          .replaceAll(rival, "B"),
      );
    }
  }
  assert.deepEqual(said, {
    crash: [
      "A sends B into the corner.",
      "A goes in after B.",
      "A goes in after B.",
      "A crushes B in the corner!",
      "A lays B out with a clothesline on the way out of the corner.",
    ],
    dodge: [
      "B sends A into the corner.",
      "B comes charging in.",
      "B comes charging in.",
      "Nobody home! B hits the pads.",
      "A is waiting, and cuts B down with a clothesline.",
    ],
    climb: [
      "B sends A into the corner.",
      "B comes charging in.",
      "A goes up and over B!",
      "Nobody home! B hits the pads.",
      "A is waiting, and cuts B down with a clothesline.",
    ],
  });
});

// Every frame of each way it goes, both ways round and in both directions.
async function measure(size) {
  const plan = await inRing(size);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { chargeCorner, chargeState } = await import("../../ui/js/ringside-charge.mjs");
  const { officialRoute } = await import("../../ui/js/ringside-pose.mjs");
  const { rigsOf, solve } = await skeletons();
  const worst = {},
    seen = new Map();
  const most = (what, value, at) => {
    if (!(value <= worst[what]?.value)) worst[what] = { value, at };
  };
  for (let week = 1; week <= 40; week++) {
    const m = fight(week),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    for (const beat of charges(run)) {
      const { offense, variant } = beat,
        { way } = beat.charge;
      const kind = [way, offense].join(" "),
        nth = seen.get(kind) ?? 0;
      if (nth > 1) continue;
      seen.set(kind, nth + 1);
      const rigs = rigsOf(builds[(nth * 2 + offense) % builds.length]);
      const at = (t) => solve(activePoses(m, tracks, rigs, run.at(t), M), rigs);
      const { times, D } = chargeState(beat, 0, rigs[0].scale);
      const { x: corner } = chargeCorner(beat);
      const [lead, other] = [offense, 1 - offense];
      const print = [[], []];
      let was;
      for (let i = 0; i <= beat.length * 60; i++) {
        const t = beat.start + i / 60,
          s = i / 60 - times.hit,
          u = i / 60 / beat.length,
          where = `${way}, side ${offense}, variant ${variant}, ${s.toFixed(2)} s from the hit, ${size} ft`;
        const out = at(t);
        // The first and last moments still belong to the exchanges either side.
        if (u > 0.13 && u < 0.87) {
          out.forEach((body, side) => {
            const { feet, whips, step } = chargeState(beat, side, rigs[side].scale);
            // Laid out, the boots leave the floor with everything else.
            const standing = side === offense || s < -0.02;
            const from = whips ? times.run + 0.3 : times.go,
              until = whips ? times.crash : times.pads;
            // Mirrored, the left boot does what the right one was planned to.
            [10, 16].forEach((ankle, i) => {
              const n = variant < 0 ? 1 - i : i;
              let key = null;
              if (s > from && s < until - (whips && way === "crash" ? 0.26 : 0.1)) {
                // The middle of the time a running boot is down.
                const beats = (s - until + 0.02 + 8 * step) / (2 * step) - n / 2;
                const phase = ((beats % 1) + 1) % 1;
                if (phase > 0.06 && phase < 0.15) key = `run ${Math.floor(beats)}`;
              } else if (s < from - 0.45 || s > until + 0.32) {
                const k = feet[n].findLastIndex((r) => r.lift <= s);
                if (s > feet[n][k].land + 0.04 && s < (feet[n][k + 1]?.lift ?? 99) - 0.02) key = `step ${k}`;
              }
              // Up on the ropes, or in the air over somebody.
              const aloft = way === "climb" && side === lead && s > times.up - 0.1 && s < times.land + 0.05;
              const p = print[side][n];
              if (key == null || !standing || aloft) return;
              if (p?.key !== key) print[side][n] = { key, x: body[ankle].x, z: body[ankle].z };
              else
                most(
                  key.startsWith("run") ? "a running boot slides" : "a planted boot slides",
                  Math.hypot(body[ankle].x - p.x, body[ankle].z - p.z),
                  where,
                );
            });
            if (was) most("the hips travel", body[0].distanceTo(was[side][0]) * 60, where);
            most("the hips go into the pads", Math.abs(body[0].x) - D, where);
            most("a head goes into the pads", Math.abs(body[4].x) - (plan.pads.out - 0.1), where);
          });
          const ref = officialRoute(t, t, t, run.at(t), m.winner ? 1 : -1);
          for (const body of out)
            most("the referee is in the way", -Math.hypot(body[0].x - ref.x, body[0].z - ref.z), where);
          // Apart from the whip, the splash and the clothesline, nobody touches anybody.
          const { by, what } = overlap(...out);
          const splash = way === "crash" && s > times.crash - 0.2 && s < times.crash + 0.6;
          if (splash) most("the splash goes in too deep", by, `${what}, ${where}`);
          else if (s > times.go + 0.25 && (s < -0.16 || s > 0.3))
            most("the bodies overlap", by, `${what}, ${where}`);
        }
        was = u > 0.13 ? out : null;
      }
      const moment = (s) => at(beat.start + times.hit + s);
      // Round the far side, or the camera sees nothing but their back.
      if (way !== "climb") most("the way out hides the corner", moment(times.crash + 0.5)[lead][0].z, kind);
      // Their back is on the pads at the end of the whip.
      const whipped = way === "crash" ? other : lead;
      most("the back misses the pads", D - moment(times.pads + 0.06)[whipped][0].x * corner, kind);
      if (way === "crash") {
        const hit = moment(times.crash + 0.05);
        most(
          "the splash misses",
          between(hit[lead][2], hit[lead][3], hit[other][2], hit[other][3]) - 0.26,
          kind,
        );
      } else {
        const hit = moment(times.crash + 0.04)[other];
        const nearest = Math.max(...[2, 3, 4, 5, 11].map((j) => hit[j].x * corner));
        most("the charge stops short of the pads", plan.pads.out - plan.pads.depth / 2 - nearest, kind);
      }
      if (way === "climb") {
        // Both boots on the middle ropes and both hands on the top ones.
        const up = moment(-2.2)[lead];
        const along = ({ x, z }) => Math.abs(Math.abs(x) + Math.abs(z) - plan.ropeLine * Math.SQRT2);
        for (const j of [10, 16]) {
          most("a boot misses the rope", along(up[j]), kind);
          most("a boot is not on top of the rope", Math.abs(up[j].y - 0.968), kind);
        }
        const held = moment(-2.42)[lead];
        for (const j of [7, 13]) most("a hand misses the rope", along(held[j]), kind);
      }
      const hit = moment(0),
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
  assert.deepEqual([...seen.values()], [2, 2, 2, 2, 2, 2], "every way it goes, twice from each side");
  await inRing(16);
  return worst;
}
const limits = {
  "a planted boot slides": 0.02,
  "a running boot slides": 0.03,
  "the hips travel": { 16: 5.2, 18: 6, 20: 6.7 },
  "the hips go into the pads": 0.08,
  "a head goes into the pads": 0,
  "the referee is in the way": -0.7,
  "the bodies overlap": 0.08,
  "the way out hides the corner": -0.08,
  "the splash goes in too deep": 0.14,
  "the back misses the pads": 0.08,
  "the splash misses": 0.12,
  "the charge stops short of the pads": 0.15,
  "a boot misses the rope": 0.06,
  "a boot is not on top of the rope": 0.05,
  "a hand misses the rope": 0.08,
  "the arm misses": 0.22,
  "the other one is still up": 0.45,
};
for (const size of [16, 18, 20])
  test(`the corner is hit at full speed in a ${size} ft ring, and nobody goes through anybody`, async (t) => {
    const worst = await measure(size);
    const wrong = [];
    for (const [what, limit] of Object.entries(limits)) {
      const { value, at } = worst[what],
        most = limit[size] ?? limit;
      t.diagnostic(`${what}: ${value.toFixed(3)} (${at})`);
      if (!(value <= most)) wrong.push(`${what}: ${value.toFixed(3)} against ${most}, in ${at}`);
    }
    assert.deepEqual(wrong, []);
  });

test("the same moment of a charge always gives the same picture", async () => {
  await inRing(16);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf } = await skeletons();
  const rigs = rigsOf(builds[2]);
  const week = [1, 2, 3, 4, 5, 6, 7, 8].find((w) =>
    charges(M.program(fight(w), true)).some((b) => b.charge.way === "climb"),
  );
  const show = () => {
    const m = fight(week),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    return { run, at: (t) => plain(activePoses(m, tracks, rigs, run.at(t), M)) };
  };
  const first = show(),
    beat = charges(first.run).find((b) => b.charge.way === "climb");
  const times = Array.from({ length: 60 }, (_, i) => beat.start + (i / 60) * beat.length);
  const forwards = times.map(first.at);
  const again = show();
  for (const i of times.map((_, i) => (i * 37) % 60)) assert.deepEqual(again.at(times[i]), forwards[i]);
});
