const test = require("node:test");
const assert = require("node:assert/strict");
const { M, plain, booked, builds, skeletons, inRing, overlap } = require("./pair-stage.cjs");

const styles = ["Striker", "Technician", "Powerhouse", "High flyer", "Brawler", "Showboat"];
const fight = (week, book = 6) => {
  const m = booked([styles[week % 6], styles[(week * 5 + 2) % 6]], book);
  m.context.week = week;
  m.winner = week % 2;
  return m;
};
const beatsIn = (run) => {
  const seen = new Map();
  for (const c of run.chapters) {
    const { beat } = run.at(c.at + 1e-6);
    if (beat?.key) seen.set(beat.start, beat);
  }
  return [...seen.values()].sort((a, b) => a.start - b.start);
};
const drops = (run) => beatsIn(run).filter((b) => b.down?.idle?.act === "drop");
const weeks = Array.from({ length: 40 }, (_, i) => i + 1);

test("from the sixth book somebody flat on their back has elbows and knees dropped on them", () => {
  const seen = { elbow: 0, knees: 0, miss: 0, hit: 0 };
  for (const week of weeks) {
    const run = M.program(fight(week), true);
    for (const b of drops(run)) {
      const { idle, sides, hinge, hold } = b.down;
      const victim = sides[1 - b.offense];
      seen[idle.kind]++;
      seen[idle.miss ? "miss" : "hit"]++;
      // Only somebody who is lying there, face up, and only by the one standing.
      assert.ok(victim && !sides[b.offense], "one is down and the other is up");
      assert.ok(!["driver", "cutter"].includes(b.form), b.form);
      assert.ok(idle.at > victim.from + 2, "not before they have been seen to lie there");
      assert.ok(idle.at < hinge + hold - 2.4, "and with time to get back up after it");
      // Nobody gets up while it is coming down.
      assert.equal(victim.tries.length, 0);
      assert.ok(idle.miss ? victim.up > idle.at : victim.up > idle.at + 0.8);
    }
    // The fifth book knows nothing about it.
    assert.equal(drops(M.program(fight(week, 5), true)).length, 0);
  }
  for (const [what, count] of Object.entries(seen)) assert.ok(count >= 8, `${what}: ${count}`);
  assert.ok(seen.hit + seen.miss >= 60, "about twice a match");
});

test("only somebody about to take the match over rolls out of the way, and they are up first", () => {
  let rolls = 0;
  for (const week of weeks) {
    const m = fight(week),
      run = M.program(m, true),
      beats = beatsIn(run);
    beats.forEach((b, i) => {
      const idle = b.down?.idle;
      if (!idle?.miss) return;
      rolls++;
      const next = beats[i + 1]?.offense ?? m.winner;
      assert.equal(next, 1 - b.offense, "the next exchange belongs to the one who rolled");
      const { hinge, hold, sides } = b.down;
      const s = sides[1 - b.offense];
      assert.ok(s.quick);
      assert.ok(s.up < idle.at + 0.6, "they do not lie there after it");
      assert.ok(s.done < hinge + hold - 1.4, "on their feet well before the one who missed");
      // The desk gives them the match from the moment the other one hits the mat.
      const lead = (dt) => run.at(b.start + idle.at + dt).desk.lead;
      assert.equal(lead(-0.3), b.offense);
      assert.equal(lead(0.1), 1 - b.offense);
      assert.match(run.at(b.start + idle.at + 0.3).desk.line, /rolls out of the way/);
      assert.match(run.at(b.start + idle.at + 2).desk.line, /is up first/);
      // The crowd hears it.
      const loud = run.sounds.filter(
        (c) => c.sound === "crowd" && Math.abs(c.at - b.start - idle.at) < 0.2 && c.options?.heat > 0.8,
      );
      assert.equal(loud.length, 1);
    });
  }
  assert.ok(rolls >= 20, `${rolls} rolls in ${weeks.length} matches`);
});

test("the match is as long as it was, and ends as it did", () => {
  for (const week of weeks.slice(0, 12)) {
    const [five, six] = [5, 6].map((book) => M.program(fight(week, book), true));
    assert.equal(six.duration, five.duration);
    assert.equal(six.bell, five.bell);
    // Longer on the mat here and there, so a few exchanges fewer.
    assert.ok(Math.abs(beatsIn(six).length - beatsIn(five).length) <= 5);
    assert.deepEqual(plain(six.closing), plain(five.closing));
  }
});

// From a point to the nearest place on a line between two others.
const away = (p, a, b) => {
  const along = b.clone().sub(a);
  const k = Math.max(0, Math.min(1, p.clone().sub(a).dot(along) / along.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(along, k));
};

// Every drop in thirty matches, a sixtieth of a second at a time.
async function measure(size) {
  await inRing(size);
  const { ropeLine } = await import("../../ui/js/ring-plan.mjs");
  // Hips this far inside the ropes, measured the way the ring is turned.
  const edge = ropeLine * Math.SQRT2;
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf, solve } = await skeletons();
  const worst = {},
    seen = new Map();
  const most = (what, value, at) => {
    if (!(value <= worst[what]?.value)) worst[what] = { value, at };
  };
  for (const week of weeks.slice(0, 30)) {
    const m = fight(week),
      run = M.program(m, true),
      tracks = [0, 1].map((side) => M.timeline(m, side));
    for (const beat of drops(run)) {
      const { offense } = beat,
        { idle, sides, hinge, hold } = beat.down;
      const kind = [beat.key, beat.form ?? "", idle.kind, idle.miss ? "miss" : "hit"].join(" "),
        nth = seen.get(kind) ?? 0;
      if (nth > 1) continue;
      seen.set(kind, nth + 1);
      const rigs = rigsOf(builds[(nth + week) % builds.length]);
      const at = (t) => solve(activePoses(m, tracks, rigs, run.at(beat.start + t), M), rigs);
      const end = beat.length + hold,
        victim = 1 - offense,
        s = sides[victim];
      const print = [null, null];
      let was;
      for (let t = idle.at - 1.6; t < end - 0.02; t += 1 / 60) {
        const out = at(t);
        const where = `${kind}, week ${week}, ${(t - idle.at).toFixed(2)} s after it lands, ${size} ft`;
        // Somebody rolling goes round fast, and the one coming down is coming down.
        const rolling = idle.miss && t > idle.at - 0.65 && t < idle.at + 0.2;
        if (was)
          out.forEach((body, side) => {
            for (const j of [0, 4, 6, 7, 9, 10, 12, 13, 15, 16])
              most(
                rolling && side === victim ? "a limb jumps in the roll" : "a limb jumps",
                body[j].distanceTo(was[side][j]) * 60,
                `${side === offense ? "up" : "down"} ${j}, ${where}`,
              );
          });
        for (const body of out)
          most("they leave the ring", Math.abs(body[0].x) + Math.abs(body[0].z) - edge, where);
        // Boots that are down stay where they are, but for the knees going down and coming up.
        const standing =
          t < idle.at - 0.45 || (!idle.miss && t > idle.at + (idle.kind === "knees" ? 3.1 : 2.6));
        if (standing && t > hinge + 0.4 && t < hinge + hold - 0.2)
          [10, 16].forEach((ankle, i) => {
            const p = out[offense][ankle];
            if (p.y > 0.105) print[i] = null;
            else if (!print[i]) print[i] = { x: p.x, z: p.z, since: t };
            else if (t < print[i].since + 0.06) Object.assign(print[i], { x: p.x, z: p.z });
            else most("a planted boot slides", Math.hypot(p.x - print[i].x, p.z - print[i].z), where);
          });
        else print.fill(null);
        out.forEach((body, side) => {
          for (const j of [0, 4, 9, 10, 15, 16])
            most(
              "somebody is under the mat",
              -body[j].y,
              `${side === offense ? "up" : "down"} ${j}, ${where}`,
            );
        });
        // Apart from where it lands, nobody is inside anybody.
        const landing = !idle.miss && t > idle.at - 0.2 && t < idle.at + 1.4;
        if (t < s.up + 0.2) {
          const { by, what } = overlap(...out);
          most(landing ? "it goes in too deep" : "the bodies overlap", by, `${what}, ${where}`);
        }
        was = out;
      }
      const out = at(idle.at + 0.02);
      // The right elbow, or the nearer knee, against the line from hips to chest.
      const points = idle.kind === "knees" ? [9, 15] : [12];
      const tip = Math.min(...points.map((n) => away(out[offense][n], out[victim][0], out[victim][2])));
      if (idle.miss) {
        most("the roll does not get them clear", -tip, kind);
        most("it lands in the air", out[offense][points[0]].y, kind);
      } else most("it lands beside them", tip, kind);
      const last = at(end - 0.05);
      last.forEach((body) => most("somebody is not back up", -body[4].y, kind));
      // Up and waiting while the other one is still on their knees.
      if (idle.miss) {
        const then = at(s.done + 0.8);
        most("the one who rolled is not up first", then[offense][4].y - then[victim][4].y, kind);
      }
    }
  }
  await inRing(16);
  return { worst, seen };
}
const limits = {
  "a limb jumps": { 16: 12, 18: 12, 20: 12 },
  "a limb jumps in the roll": 16,
  "a planted boot slides": 0.05,
  "they leave the ring": -0.45,
  "somebody is under the mat": 0.03,
  "the bodies overlap": 0.08,
  "it goes in too deep": 0.14,
  "it lands beside them": 0.3,
  "the roll does not get them clear": -0.3,
  "it lands in the air": 0.3,
  "somebody is not back up": -1.2,
  "the one who rolled is not up first": -0.25,
};
for (const size of [16, 18, 20])
  test(`an elbow or both knees land where they should in a ${size} ft ring, and a roll gets clear`, async (t) => {
    const { worst, seen } = await measure(size);
    t.diagnostic(`${seen.size} kinds of drop`);
    assert.ok(seen.size >= 8);
    const wrong = [];
    for (const [what, limit] of Object.entries(limits)) {
      const { value, at } = worst[what] ?? {},
        most = limit[size] ?? limit;
      t.diagnostic(`${what}: ${value?.toFixed(3)} (${at})`);
      if (!(value <= most)) wrong.push(`${what}: ${value?.toFixed(3)} against ${most}, in ${at}`);
    }
    assert.deepEqual(wrong, []);
  });

test("the same moment of a drop or a roll always gives the same picture", async () => {
  await inRing(16);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf } = await skeletons();
  const rigs = rigsOf(builds[1]);
  let checked = 0;
  for (const week of weeks.slice(0, 8)) {
    const show = () => {
      const m = fight(week),
        run = M.program(m, true),
        tracks = [0, 1].map((side) => M.timeline(m, side));
      return { run, at: (t) => plain(activePoses(m, tracks, rigs, run.at(t), M)) };
    };
    const first = show();
    for (const beat of drops(first.run)) {
      const times = [-0.5, -0.2, 0, 0.1, 0.7, 2.2].map((dt) => beat.start + beat.down.idle.at + dt);
      const forward = times.map((t) => first.at(t));
      // Backwards, from a fresh copy of the same match.
      const again = show();
      const back = [...times].reverse().map((t) => again.at(t));
      assert.deepEqual(back.reverse(), forward);
      checked++;
    }
  }
  assert.ok(checked >= 6);
});
