const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const window = {};
for (const file of ["ai", "match", "cut"]) {
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-" + file + ".js", "utf8"), { window });
}
const M = window.RingsideMatch;
const cut = window.RingsideCut.program;

function match(minutes, tags = false) {
  const actor = (uid, style, fatigue) => ({ uid, name: uid, look: { style }, fatigue });
  const teams = [[actor("Rook", "High flyer", 15)], [actor("Pearl", "Striker", 42)]];
  if (tags) {
    teams[0].push(actor("Sun", "Lucha", 10));
    teams[1].push(actor("Moon", "Powerhouse", 12));
  }
  return {
    teams,
    tags,
    minutes,
    move: "aerial",
    winner: 0,
    format: tags ? "Tag Team Match" : "Singles Match",
    finish: "Clean Pinfall",
    result: "SECRET RESULT",
  };
}

test("TV coverage keeps the source timeline, chapters, audio and result at 1 to 180 minutes", () => {
  for (const minutes of [1, 2, 3, 10, 14, 33, 60, 180]) {
    for (const tags of [false, true]) {
      const m = match(minutes, tags);
      const full = M.program(m, true);
      const tv = cut(m, full);
      // The match itself keeps its television slot. The celebration follows it whole.
      const slot = tv.duration - tv.celebration;
      assert.ok(slot >= 65 && slot <= 88 && tv.duration <= full.duration);
      assert.ok(tv.celebration > 8 && tv.celebration === full.celebration);
      const after = tv.closing - tv.celebration;
      assert.equal(tv.at(after + 1).time, full.closing - full.celebration + 1);
      assert.ok(tv.at(after + 1).beat.finale);
      assert.equal(tv.at(0).time, 0);
      assert.equal(tv.at(tv.duration).time, full.duration);
      assert.equal(tv.at(tv.closing).time, full.closing);
      assert.equal(tv.at(tv.bell).time, full.bell);
      assert.equal(tv.at(tv.bell).elapsed, minutes * 60);
      assert.equal(tv.at(tv.bell).label, m.result);
      assert.equal(tv.at(tv.bell - (M.bell - 16.36)).t, 16.36);
      assert.ok(tv.chapters.every((c) => !c.title.includes(m.result)));
      const markers = new Map(full.chapters.map((c) => [c.at, c.title]));
      const selected = new Set(tv.chapters.map((c) => tv.at(c.at).beat));
      for (const { at, title } of tv.chapters) {
        const sample = tv.at(at);
        assert.equal(markers.get(sample.time), title);
        const b = sample.beat;
        if (b?.key) {
          assert.equal(sample.u, 0);
          assert.equal(tv.at(at + b.length - 0.00001).beat, b);
          const next = tv.at(at + b.length).beat;
          assert.ok(!next?.key || selected.has(next), "the splice must not flash a skipped exchange");
        }
      }
      const tag = tv.chapters.find((c) => c.title === "Tag exchange");
      assert.equal(!!tag, tags);
      if (tags) {
        assert.ok(tv.at(tag.at - 0.2).t < M.tagAt);
        assert.ok(tv.at(tag.at + 2).t > M.tagAt);
      }
      const original = new Set(full.sounds.map((c) => c.at + " " + c.sound));
      let previous = -1;
      const count = [];
      for (const cue of tv.sounds) {
        assert.ok(cue.at >= previous);
        previous = cue.at;
        const sample = tv.at(cue.at);
        assert.ok(original.delete(sample.time + " " + cue.sound), "cue must refer to one real source sound");
        if (cue.sound === "count") count.push(sample.call);
      }
      assert.deepEqual(count, [1, 2]);
      const number = (name) => tv.sounds.filter((c) => c.sound === name).length;
      assert.equal(number("bell"), 2);
      assert.equal(number("stinger"), 3);
      assert.equal(number("mat"), 3);
      assert.equal(number("corner"), 7);
      let clock = -1,
        cuts = 0;
      for (let i = 0; i < tv.duration; i += 0.17) {
        const { tv: condensed, cut: jump, ...frame } = tv.at(i);
        assert.ok(condensed && frame.full);
        if (jump) cuts++;
        assert.ok(frame.time > clock);
        clock = frame.time;
        assert.deepEqual(frame, { ...full.at(frame.time) });
      }
      assert.equal(cuts > 0, minutes > 1);
    }
  }
});

test("a comeback and its follow-up stay in order, with chapter and sound times local to the cut", () => {
  const m = match(15);
  const full = M.program(m, true);
  const beats = full.chapters.map((c) => full.at(c.at).beat).filter((b) => b?.key);
  // Give this fixture one clear turnover and an immediate scoring attack.
  for (const b of beats) b.ai = { lead: b.offense, swing: false, heat: 0.1 };
  const shift = beats.findIndex(
    (b, i) => i > beats.length / 3 && b.key === "counter" && !beats[i + 1].attempt,
  );
  assert.ok(shift > 0);
  const pair = beats.slice(shift, shift + 2);
  pair[0].ai = { lead: 1, swing: true, heat: 0.76 };
  pair[1].ai = { lead: 1, swing: false, heat: 1 };
  full.summary = { swings: 1 };
  const saved = JSON.stringify(full);
  const tv = cut(m, full);
  const chosen = tv.chapters.map((c) => tv.at(c.at).beat);
  assert.ok(chosen.includes(pair[0]));
  assert.ok(chosen.includes(pair[1]));
  assert.equal(tv.summary, full.summary);
  const rerun = cut(m, full);
  assert.deepEqual(rerun.chapters, tv.chapters);
  assert.deepEqual(rerun.sounds, tv.sounds);
  assert.deepEqual(tv.at(12), rerun.at(12));
  assert.equal(JSON.stringify(full), saved);
});

test("the edit honours stipulations, decisions and submissions", () => {
  for (const [format, finish, winner] of [
    ["Ladder Match", "Time Limit Draw", -1],
    ["Cage Match", "DQ", 1],
    ["Submission Only", "Clean Submission", 0],
    ["Squash Match", "No Contest", -1],
  ]) {
    const m = { ...match(8), format, finish, winner };
    const tv = cut(m, M.program(m, true));
    assert.ok(!tv.sounds.some((e) => e.sound === "mat"));
    assert.equal(
      tv.chapters.some((c) => tv.at(c.at).beat?.key === "cover"),
      format === "Cage Match",
    );
    assert.equal(
      tv.chapters.some((c) => tv.at(c.at).beat?.key === "wristlock"),
      format === "Submission Only",
    );
    assert.match(tv.at(tv.bell - 1).label, winner === 0 ? /Submission/ : /official/);
    assert.equal(tv.at(tv.bell).label, m.result);
  }
});

test("AI edits show the report moments and every third of the booked match at each effort", () => {
  for (const effort of ["conserve", "standard", "push"]) {
    for (const minutes of [1, 2, 4, 9, 20, 60, 180]) {
      const m = match(minutes, minutes % 2 === 0);
      m.effort = effort;
      m.stakes = true;
      m.context = {
        week: 8,
        version: 1,
        workers: m.teams.flat().map((actor) => ({
          style: actor.look.style,
          fatigue: actor.fatigue,
          technique: 69,
          morale: 77,
          momentum: 58,
        })),
      };
      const full = M.program(m, true);
      const tv = cut(m, full);
      assert.equal(tv.summary, full.summary);
      const slot = tv.duration - tv.celebration;
      assert.ok(slot >= 65 && slot <= 88);
      const selected = tv.chapters.map((c) => tv.at(c.at)).filter((s) => s.beat?.ai);
      const thirds = new Set(selected.map((s) => Math.floor((3 * s.elapsed) / s.running)));
      assert.equal(thirds.size, 3);
      for (const event of full.summary.moments) {
        const source = full.at(15.5 + event.at);
        assert.ok(
          selected.some((s) => s.beat === source.beat),
          "the TV cut must show each moment in the breakdown",
        );
      }
      const counts = tv.sounds.filter((e) => e.sound === "count");
      assert.ok(counts.length >= 2);
      for (let i = 0; i < counts.length; i++) assert.equal(tv.at(counts[i].at).call, 1 + (i % 2));
      const slaps = tv.sounds.filter((e) => e.sound === "mat");
      assert.equal(slaps.length, 3);
      for (let i = 0; i < slaps.length; i++) {
        assert.equal(tv.at(slaps[i].at).t, M.count[i]);
        assert.equal(tv.at(slaps[i].at).label, ["ONE", "TWO", "THREE!"][i]);
        assert.ok(tv.at(slaps[i].at - 0.001).t < M.count[i]);
      }
      for (const c of tv.chapters) {
        const b = tv.at(c.at).beat;
        if (!b?.attempt) continue;
        const escape = c.at + b.attempt.escape * b.length;
        const label = b.attempt.counts ? "Kickout!" : "Rope break!";
        assert.notEqual(tv.at(escape - 0.001).label, label);
        assert.equal(tv.at(escape).label, label);
      }
    }
  }
});
