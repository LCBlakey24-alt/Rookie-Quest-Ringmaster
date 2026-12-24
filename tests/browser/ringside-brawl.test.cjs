const test = require("node:test");
const assert = require("node:assert/strict");
const { M, plain, booked, builds, skeletons, inRing } = require("./pair-stage.cjs");

// Exchanges of blows, which the fifth move book brought in: who hits whom and
// how it is answered, and then what the two bodies do about it.
const styles = ["Striker", "Technician", "Powerhouse", "High flyer", "Brawler", "Showboat"];
function fight(week, book = 5, minutes = 18) {
  const m = booked([styles[week % 6], styles[(week * 7 + 1) % 6]], book);
  Object.assign(m, { minutes, winner: week % 2 });
  m.context.week = week;
  return m;
}
function beats(run) {
  const seen = new Map();
  for (let t = 16; t < run.closing; t += 0.5) {
    const { beat } = run.at(t);
    if (beat?.key) seen.set(beat.start, beat);
  }
  return [...seen.values()];
}
const trades = (run) => beats(run).filter((b) => b.trade);

test("a fight is traded blow by blow, with some of them blocked or slipped", () => {
  const count = { landed: 0, block: 0, slip: 0 },
    places = { middle: 0, ropes: 0, corner: 0 };
  const kinds = new Set();
  let replies = 0,
    total = 0;
  for (let week = 1; week <= 30; week++) {
    const run = M.program(fight(week), true);
    for (const b of trades(run)) {
      total++;
      places[b.trade.to]++;
      let last = 0;
      assert.ok(b.hits.length >= 3 && b.hits.length <= 12, `${b.hits.length} blows`);
      b.hits.forEach(([u, side, type, miss, blow], i) => {
        assert.ok(u > last && u < 0.9, "one after another, and done before the next exchange");
        // Nobody throws two in the time of one, or answers before the other is back.
        assert.ok((u - last) * b.length > 0.38, `${type} after ${((u - last) * b.length).toFixed(2)} s`);
        last = u;
        assert.ok(side === 0 || side === 1);
        assert.equal(!!miss, blow.answer === "slip", "what is slipped does not land");
        if (blow.answer) assert.ok(!blow.drive && !blow.last, "a big one is felt");
        count[blow.answer ?? "landed"]++;
        kinds.add(type);
        if (i && side !== b.hits[i - 1][1]) replies++;
        const sound = run.sounds.some(
          (s) => s.sound === "strike" && Math.abs(s.at - (b.start + u * b.length)) < 1e-6,
        );
        assert.equal(sound, !blow.answer, "only what lands is heard landing");
      });
      if (b.key === "counter") {
        const turn = b.hits.find((h) => h[1] !== b.offense);
        assert.ok(turn, "control changes hands");
        assert.ok(
          b.hits.some((h) => h[3] && h[0] < turn[0]),
          "on a blow that missed",
        );
      }
    }
  }
  assert.ok(total > 500);
  for (const [place, n] of Object.entries(places)) assert.ok(n > 40, `${n} at the ${place}`);
  for (const type of ["jab", "cross", "forearm", "chop", "hook", "kick", "low", "high"])
    assert.ok(kinds.has(type), type);
  const answered = (count.block + count.slip) / (count.landed + count.block + count.slip);
  assert.ok(answered > 0.12 && answered < 0.4, `${(100 * answered).toFixed(0)}% are answered`);
  assert.ok(replies > 0.6 * total, `${replies} changes of hand in ${total} exchanges`);
});

test("shows booked before keep the exchanges they had", () => {
  for (const book of [0, 1, 3, 4])
    for (const week of [1, 2, 3])
      for (const b of beats(M.program(fight(week, book), true))) {
        assert.equal(b.trade, undefined);
        for (const h of b.hits ?? []) assert.ok(h.length <= 4);
      }
  // The new ones change nothing but the blows: same exchanges, same finish.
  // Flyers aside, who take to the ropes more often.
  for (const week of [1, 4, 5, 6]) {
    const [old, now] = [4, 5].map((book) => M.program(fight(week, book), true));
    assert.equal(old.duration, now.duration);
    assert.equal(old.closing, now.closing);
    const outline = (run) => plain(beats(run).map((b) => [b.key, b.start, b.offense, b.ai?.energy]));
    assert.deepEqual(outline(old), outline(now));
  }
});

// Every frame of a few exchanges, with everything measured on the way.
async function measure(size, weeks) {
  const plan = await inRing(size);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { tradeState } = await import("../../ui/js/ringside-brawl.mjs");
  const { officialRoute } = await import("../../ui/js/ringside-pose.mjs");
  const { rigsOf, solve } = await skeletons();
  const worst = {};
  const most = (what, value, at) => {
    if (!(value <= worst[what]?.value)) worst[what] = { value, at };
  };
  const reach = {},
    seen = new Set();
  for (const week of weeks) {
    const m = fight(week, 5, 9),
      run = M.program(m, true),
      rigs = rigsOf(builds[week % builds.length]),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    const at = (t) => solve(activePoses(m, tracks, rigs, run.at(t), M), rigs);
    // One of each kind a match has, rather than every one of them.
    const some = trades(run).filter((b) => {
      const kind = `${b.key} ${b.trade.to} ${week % builds.length}`;
      return !seen.has(kind) && seen.add(kind);
    });
    for (const beat of some) {
      const { feet } = tradeState(
        beat,
        0.5,
        rigs.map((r) => r.scale),
      );
      const print = [[], []];
      let was;
      for (let i = 0; i <= beat.length * 60; i++) {
        const s = i / 60,
          t = beat.start + s,
          u = s / beat.length;
        const out = at(t),
          where = `${beat.key} to the ${beat.trade.to}, week ${week} at ${t.toFixed(2)} s, ${size} ft`;
        // The first and last moments still belong to the exchanges either side.
        if (u > 0.13 && u < 0.87) {
          out.forEach((body, side) => {
            [10, 16].forEach((ankle, n) => {
              const rows = feet[side][n],
                k = rows.findLastIndex((r) => r.lift <= s);
              // Off the floor with a kick, or lifted to meet one.
              const busy = beat.hits.some(([f, by, type, , { answer }]) => {
                const gap = Math.abs(f * beat.length - s);
                if (by === side) return n && /kick|low|high/.test(type) && gap < 0.78;
                return !n && type === "low" && answer && gap < 0.45;
              });
              if (busy || s < rows[k].land + 0.04 || s > (rows[k + 1]?.lift ?? 99) - 0.02) return;
              const p = print[side][n];
              if (p?.k !== k) print[side][n] = { k, x: body[ankle].x, z: body[ankle].z };
              else most("a planted boot slides", Math.hypot(body[ankle].x - p.x, body[ankle].z - p.z), where);
            });
            if (was)
              most(
                "the hips travel",
                Math.hypot(body[0].x - was[side][0].x, body[0].z - was[side][0].z) * 60,
                where,
              );
            most(
              "the hips reach past the ropes",
              (Math.abs(body[0].x) + Math.abs(body[0].z)) * Math.SQRT1_2 - plan.ropeLine,
              where,
            );
            most("a head drops", -body[4].y, where);
          });
          const [a, b] = out;
          most("the hips come together", -Math.hypot(a[0].x - b[0].x, a[0].z - b[0].z), where);
          most("the heads come together", -a[4].distanceTo(b[4]), where);
          const ref = officialRoute(t, t, t, run.at(t), m.winner ? 1 : -1);
          for (const body of out)
            most("the referee is in the way", -Math.hypot(body[0].x - ref.x, body[0].z - ref.z), where);
        }
        was = u > 0.13 ? out : null;
      }
      for (const [u, side, type, , { part, answer }] of beat.hits) {
        const out = at(beat.start + u * beat.length),
          a = out[side],
          b = out[1 - side];
        const limb = /kick|high|low/.test(type) ? a[16] : type === "jab" ? a[7] : a[13];
        const target = { head: b[4], chest: b[2], body: b[1], leg: b[8].clone().lerp(b[9], 0.7) }[part];
        (reach[`${type}${answer ? " " + answer : ""}`] ??= []).push(limb.distanceTo(target));
      }
    }
  }
  await inRing(16);
  return { worst, reach };
}
const limits = {
  "a planted boot slides": 0.02,
  "the hips travel": 3.6,
  "the hips reach past the ropes": -0.08,
  "a head drops": -0.85,
  "the hips come together": -0.75,
  "the heads come together": -0.24,
  "the referee is in the way": -0.7,
};
// What lands touches, what is blocked stops on the arms or the shin, and what is
// slipped goes by without touching anything.
const within = {
  jab: [0.2, 0.36],
  cross: [0.2, 0.42],
  forearm: [0.15, 0.32],
  chop: [0.25, 0.46],
  hook: [0.3, 0.58],
  kick: [0.3, 0.5],
  low: [0.08, 0.16],
  high: [0.2, 0.34],
  "jab block": [0.3, 0.45],
  "cross block": [0.3, 0.45],
  "forearm block": [0.24, 0.4],
  "hook block": [0.45, 0.68],
  "kick block": [0.4, 0.6],
  "low block": [0.18, 0.3],
  "high block": [0.24, 0.45],
  "cross slip": [0.24, 0.8],
  "forearm slip": [0.24, 0.8],
};
for (const [size, weeks] of [
  [16, [1, 2, 3, 4]],
  [20, [5, 6, 7, 8]],
])
  test(`feet stay planted, blows arrive and nobody walks through anybody in a ${size} ft ring`, async (t) => {
    const { worst, reach } = await measure(size, weeks);
    for (const [what, limit] of Object.entries(limits)) {
      const { value, at } = worst[what];
      t.diagnostic(`${what}: ${value.toFixed(3)} (${at})`);
      assert.ok(value <= limit, `${what}: ${value.toFixed(3)} against ${limit}, in ${at}`);
    }
    // From the wrist or the ankle to the middle of what it is aimed at.
    for (const [type, gaps] of Object.entries(reach)) {
      const least = Math.min(...gaps),
        far = Math.max(...gaps);
      const text = `${type}: ${least.toFixed(2)} to ${far.toFixed(2)} m from its target`;
      t.diagnostic(`${text}, ${gaps.length} times`);
      const [near, off] = within[type];
      assert.ok(least >= near && far <= off, `${text} against ${near} to ${off}`);
    }
  });

// A blow that sends somebody back leaves them time to stop before they have to
// come forward again, and a late last blow does not hurry anybody off the pads.
test("nobody is rushed off their feet in any fight", async () => {
  await inRing(16);
  const { tradeState } = await import("../../ui/js/ringside-brawl.mjs");
  const weights = [0.94, 1.12];
  let fastest = [0];
  for (let week = 1; week <= 30; week++)
    for (const b of trades(M.program(fight(week), true))) {
      const scales = [week % 2, (week >> 1) % 2].map((n) => ({ x: weights[n], y: 1 }));
      let was;
      for (let i = 0; i <= b.length * 30; i++) {
        const { roots } = tradeState(b, i / 30 / b.length, scales);
        if (was)
          roots.forEach(({ x, z }, side) => {
            const speed = Math.hypot(x - was[side].x, z - was[side].z) * 30;
            if (speed > fastest[0])
              fastest = [
                speed,
                `${b.key} to the ${b.trade.to}, week ${week} at ${(b.start + i / 30).toFixed(2)} s`,
              ];
          });
        was = roots;
      }
    }
  assert.ok(fastest[0] < 3.3, `${fastest[0].toFixed(2)} m/s in ${fastest[1]}`);
});

test("the same moment of a fight always gives the same picture", async () => {
  await inRing(16);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf } = await skeletons();
  const rigs = rigsOf(builds[1]);
  // Two separate programmes of one match, one played forwards and one in jumps.
  const show = () => {
    const m = fight(3, 5, 9),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    return { run, at: (t) => plain(activePoses(m, tracks, rigs, run.at(t), M)) };
  };
  const first = show(),
    beat = trades(first.run).find((b) => b.trade.to !== "middle");
  const times = Array.from({ length: 60 }, (_, i) => beat.start + (i / 60) * beat.length);
  const forwards = times.map(first.at);
  const again = show();
  for (const i of times.map((_, i) => (i * 37) % 60)) assert.deepEqual(again.at(times[i]), forwards[i]);
});
