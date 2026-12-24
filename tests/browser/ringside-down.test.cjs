const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {
  M,
  AI,
  plain,
  booked,
  beatsOf,
  builds,
  skeletons,
  inRing,
  between,
  overlap,
} = require("./pair-stage.cjs");

const styles = ["Striker", "Technician", "Powerhouse", "High flyer", "Brawler", "Showboat"];
const fight = (week, book = 5) => {
  const m = booked([styles[week % 6], styles[(week * 5 + 2) % 6]], book);
  m.context.week = week;
  return m;
};
const heavy = ["rebound", "powerbomb", "chokeslam", "suplex", "dropkick"];
const beatsIn = (run) => {
  const seen = new Map();
  for (const c of run.chapters) {
    const { beat } = run.at(c.at + 1e-6);
    if (beat?.key) seen.set(beat.start, beat);
  }
  return [...seen.values()].sort((a, b) => a.start - b.start);
};
const falls = (run) => beatsIn(run).filter((b) => b.down);
// From the moment they hit the mat until they start to get up for good.
const flat = (b) => {
  const s = b.down.sides[1 - b.offense];
  return s.up - b.landing * b.length;
};
const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

test("the more somebody has taken, the longer they stay down and the harder it is to get up", () => {
  const all = [],
    thirds = [[], [], []];
  for (let week = 1; week <= 40; week++) {
    const run = M.program(fight(week), true);
    for (const b of falls(run)) {
      const s = b.down.sides[1 - b.offense];
      const seconds = flat(b);
      assert.ok(seconds > 0.9 && seconds < 10, `${b.key} keeps them down for ${seconds.toFixed(1)} s`);
      assert.ok(s.hurt >= 0 && s.hurt <= 1);
      assert.ok(s.done > s.up, "getting up takes time");
      all.push({ hurt: s.hurt, seconds, rise: s.done - s.up, tries: s.tries.length });
      thirds[Math.min(2, Math.floor((3 * b.start) / run.closing))].push(seconds);
    }
  }
  all.sort((a, b) => a.hurt - b.hurt);
  const n = Math.floor(all.length / 3);
  const [fresh, spent] = [all.slice(0, n), all.slice(-n)];
  const of = (list, key) => average(list.map((x) => x[key]));
  assert.ok(of(spent, "seconds") > 1.8 * of(fresh, "seconds"), "longer on the mat");
  assert.ok(of(spent, "rise") > of(fresh, "rise") + 0.4, "slower on the way up");
  assert.ok(of(spent, "tries") > of(fresh, "tries") + 0.4, "more attempts that fail");
  const [early, middle, late] = thirds.map(average);
  assert.ok(early < middle && middle < late, "and it builds up over the match");
});

test("every heavy landing keeps somebody down, and nothing else does", () => {
  for (let week = 1; week <= 12; week++)
    for (const b of beatsIn(M.program(fight(week), true))) {
      const should = heavy.includes(b.key) && !b.attempt;
      assert.equal(!!b.down, should, `${b.key} ${b.form ?? ""}`);
    }
});

test("shows booked before get up as fast as they did", () => {
  for (const book of [0, 1, 3, 4])
    for (let week = 1; week <= 6; week++) {
      const run = M.program(fight(week, book), true);
      assert.equal(falls(run).length, 0);
      assert.ok(!("held" in run.at(run.closing / 2)));
    }
});

test("the time on the mat comes out of the match and not on top of it", () => {
  for (let week = 1; week <= 20; week++) {
    const before = M.program(fight(week, 4), true),
      run = M.program(fight(week), true);
    assert.equal(run.duration, before.duration);
    assert.equal(run.closing, before.closing);
    const beats = beatsIn(run);
    let gaps = 0;
    beats.forEach((b, i) => {
      const end = b.start + b.length + (b.down?.hold ?? 0);
      const next = beats[i + 1]?.start ?? run.closing + 60;
      assert.ok(next > end - 1e-6, "one exchange ends before the next begins");
      if (next > end + 1e-6) gaps++;
    });
    // Round the middle of the match, and before the finish.
    assert.ok(gaps <= 2, `${gaps} gaps`);
  }
});

test("the clock of the exchange stands still and goes on without a jump", async () => {
  const { downTime, ownTime, later } = await import("../../ui/js/ringside-down.mjs");
  const run = M.program(fight(5), true);
  for (const b of falls(run)) {
    const { hinge, hold, sides } = b.down;
    const end = b.length + hold;
    const was = [null, null];
    let last = -1;
    for (let t = 0.02; t < end - 0.02; t += 1 / 60) {
      const frame = run.at(b.start + t);
      assert.ok(Math.abs(downTime(frame) - t) < 1e-6, "seconds since the start of the exchange");
      assert.ok(frame.u >= last, "never backwards");
      last = frame.u;
      const ahead = later(frame, 0.5) + frame.u * b.length;
      const there = run.at(b.start + Math.min(t + 0.5, end - 1e-3));
      if (t + 0.5 < end - 1e-3) assert.ok(Math.abs(ahead - there.u * b.length) < 1e-6, "half a second on");
      for (const side of [0, 1]) {
        const own = ownTime(b, side, t);
        assert.ok(own > -1e-9 && own < b.length + 1e-9);
        // Somebody getting up on an elbow and falling back moves both ways.
        if (was[side] != null) assert.ok(Math.abs(own - was[side]) < 4 / 60, `a jump at ${t.toFixed(2)} s`);
        was[side] = own;
      }
    }
    // Both of them are back on the clock of the exchange when it ends.
    for (const side of [0, 1])
      assert.ok(Math.abs(ownTime(b, side, end - 0.1) - (b.length - 0.1)) < 0.02, `side ${side}`);
    assert.ok(sides[1 - b.offense].up < hinge + hold);
  }
});

test("the commentary says who is down, who tries and who gets up", () => {
  const seen = new Set();
  for (let week = 1; week <= 30; week++) {
    const m = fight(week),
      run = M.program(m, true);
    for (const b of falls(run)) {
      const { idle, sides } = b.down;
      const down = sides[1 - b.offense],
        name = m.teams[1 - b.offense][0].name;
      const says = (t) => AI.desk(m, null, run.at(b.start + t)).line;
      const rises = says(down.done - 0.05);
      assert.match(rises, new RegExp(`${name} (is getting|finally gets) back up`));
      for (const n of down.tries) {
        if (n.at + 0.6 > b.landing * b.length + 1.7)
          assert.equal(says(n.at + 0.6), `${name} tries to get up.`);
        const after = n.at + n.lift + n.held + 0.3;
        if (after > b.landing * b.length + 1.7) assert.match(says(after), /can’t do it, and goes back down/);
      }
      if (idle?.stomps) assert.match(says(idle.stomps[0]), /puts the boots in/);
      seen.add(idle?.act ?? "nobody waits");
    }
  }
  assert.deepEqual([...seen].sort(), ["breathe", "nobody waits", "stalk", "stomp", "taunt"]);
});

test("the highlights keep an exchange whole, with the time on the mat", () => {
  const window = { RingsideMatch: M, RingsideAI: AI };
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-cut.js", "utf8"), { window });
  const shown = new Set();
  for (let week = 1; week <= 12; week++) {
    const m = fight(week),
      full = M.program(m, true),
      tv = window.RingsideCut.program(m, full);
    const slot = tv.duration - tv.celebration;
    assert.ok(slot >= 60 && slot <= 88, `${slot.toFixed(1)} s in week ${week}`);
    const seconds = new Map();
    for (let t = 0; t < tv.duration; t += 0.1) {
      const { beat } = tv.at(t);
      if (beat?.key) seconds.set(beat, (seconds.get(beat) ?? 0) + 0.1);
    }
    for (const [beat, there] of seconds) {
      const whole = beat.length + (beat.down?.hold ?? 0);
      assert.ok(Math.abs(there - whole) < 0.25, `${beat.key}: ${there.toFixed(1)} of ${whole.toFixed(1)} s`);
      if (beat.down) shown.add(beat.key);
    }
  }
  assert.ok(shown.size > 1);
});

// Every kind of fall with everything the other one can do about it, twice.
async function measure(size) {
  await inRing(size);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf, solve } = await skeletons();
  const worst = {},
    seen = new Map();
  const most = (what, value, at) => {
    if (!(value <= worst[what]?.value)) worst[what] = { value, at };
  };
  for (let week = 1; week <= 24; week++) {
    const m = fight(week),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    for (const beat of falls(run)) {
      const { offense } = beat,
        { idle, sides, hinge, hold } = beat.down;
      const kind = [beat.key, beat.form ?? "", idle?.act ?? "-"].join(" "),
        nth = seen.get(kind) ?? 0;
      if (nth > 1) continue;
      seen.set(kind, nth + 1);
      const rigs = rigsOf(builds[(nth + week) % builds.length]);
      const at = (t) => solve(activePoses(m, tracks, rigs, run.at(beat.start + t), M), rigs);
      const fell = beat.landing * beat.length,
        end = beat.length + hold;
      const victim = 1 - offense;
      const print = [null, null];
      let was;
      for (let t = fell + 0.1; t < end - 0.02; t += 1 / 60) {
        const out = at(t);
        const where = `${kind}, week ${week}, ${(t - fell).toFixed(2)} s after the landing, ${size} ft`;
        if (was)
          out.forEach((body, side) => {
            for (const j of [0, 4, 6, 7, 9, 10, 12, 13, 15, 16])
              if (t > fell + 0.3)
                most(
                  "a limb jumps",
                  body[j].distanceTo(was[side][j]) * 60,
                  `${side === offense ? "up" : "down"} ${j}, ${where}`,
                );
          });
        // Flat on the mat, but for the bounce and for the times they try.
        const s = sides[victim];
        const trying =
          s.tries.some((n) => t > n.at && t < n.at + n.lift + n.held + n.drop) ||
          idle?.stomps?.some((n) => t > n && t < n + 0.9);
        if (t > fell + 1.6 && t < s.up && !trying) {
          most("the hips are off the mat", out[victim][0].y, where);
          most("the head is off the mat", out[victim][4].y, where);
        }
        if (idle && t > hinge + 0.4 && t < hinge + hold - 0.2) {
          // The boots of the one who walks round.
          [10, 16].forEach((ankle, i) => {
            const p = out[offense][ankle];
            if (p.y > 0.105) print[i] = null;
            else if (!print[i]) print[i] = { x: p.x, z: p.z, since: t };
            else if (t < print[i].since + 0.06) Object.assign(print[i], { x: p.x, z: p.z });
            else most("a planted boot slides", Math.hypot(p.x - print[i].x, p.z - print[i].z), where);
          });
          most("they leave the ring", Math.abs(out[offense][0].x) + Math.abs(out[offense][0].z), where);
        }
        const kicking = idle?.stomps?.some((n) => t > n - 0.3 && t < n + 0.35);
        // The first second belongs to the move itself, and its own tests.
        if (t > fell + 1.35 && t < s.up + 0.2) {
          const { by, what } = overlap(...out);
          most(kicking ? "the boot goes in too deep" : "the bodies overlap", by, `${what}, ${where}`);
        }
        was = out;
      }
      for (const n of idle?.stomps ?? []) {
        const out = at(n + 0.02);
        const sole = [10, 16].map((ankle) =>
          between(out[offense][ankle - 1], out[offense][ankle], out[victim][0], out[victim][2]),
        );
        most("the stomp misses", Math.min(...sole), kind);
      }
      const last = at(end - 0.05);
      last.forEach((body) => most("somebody is not back up", -body[4].y, kind));
    }
  }
  await inRing(16);
  return { worst, seen };
}
const limits = {
  "a limb jumps": { 16: 11, 18: 11, 20: 12 },
  "a planted boot slides": 0.05,
  "the hips are off the mat": 0.2,
  "the head is off the mat": 0.35,
  "they leave the ring": 2.6,
  "the bodies overlap": 0.08,
  "the boot goes in too deep": 0.12,
  "the stomp misses": 0.3,
  "somebody is not back up": -1.2,
};
for (const size of [16, 18, 20])
  test(`nobody jumps, floats or goes through anybody on the mat of a ${size} ft ring`, async (t) => {
    const { worst, seen } = await measure(size);
    t.diagnostic(`${seen.size} kinds of fall`);
    const wrong = [];
    for (const [what, limit] of Object.entries(limits)) {
      const { value, at } = worst[what],
        most = limit[size] ?? limit;
      t.diagnostic(`${what}: ${value.toFixed(3)} (${at})`);
      if (!(value <= most)) wrong.push(`${what}: ${value.toFixed(3)} against ${most}, in ${at}`);
    }
    assert.deepEqual(wrong, []);
  });

test("the same moment on the mat always gives the same picture", async () => {
  await inRing(16);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf } = await skeletons();
  const rigs = rigsOf(builds[2]);
  const show = () => {
    const m = fight(4),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    return { run, at: (t) => plain(activePoses(m, tracks, rigs, run.at(t), M)) };
  };
  const first = show(),
    beat = falls(first.run).find((b) => b.down.idle?.stomps);
  const from = beat.start + beat.landing * beat.length;
  const times = Array.from({ length: 60 }, (_, i) => from + (i / 60) * (beat.down.hold + 3));
  const forwards = times.map(first.at);
  const again = show();
  for (const i of times.map((_, i) => (i * 37) % 60)) assert.deepEqual(again.at(times[i]), forwards[i]);
});
