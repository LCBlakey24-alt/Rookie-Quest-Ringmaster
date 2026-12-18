const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const window = {};
for (const name of ["ai", "match", "cut", "player"]) {
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-" + name + ".js", "utf8"), { window });
}
const { lastImpact } = window.RingsidePlayer;

function coverage(minutes, finish) {
  const actor = (uid, style) => ({ uid, name: uid, look: { style }, fatigue: 15 });
  const teams = [[actor("Rook", "High flyer")], [actor("Pearl", "Striker")]];
  const match = {
    context: {
      version: 1,
      week: 3,
      workers: teams.flat().map(({ look, fatigue }) => ({
        style: look.style,
        fatigue,
        technique: 60,
        morale: 61,
        momentum: 53,
      })),
    },
    teams,
    minutes,
    finish,
    tags: false,
    move: "aerial",
    winner: finish === "No Contest" ? -1 : 0,
    format: "Singles Match",
    result: "SECRET RESULT",
  };
  const full = window.RingsideMatch.program(match, true);
  return [window.RingsideMatch.program(match), full, window.RingsideCut.program(match, full)];
}

test("last impact uses only past contact, ignoring missed punches and the count", () => {
  for (const finish of ["Clean Pinfall", "No Contest"]) {
    for (const schedule of coverage(13, finish)) {
      let previous;
      for (const cue of schedule.sounds) {
        if (cue.sound === "strike" || cue.sound === "slam") {
          assert.equal(lastImpact(schedule, cue.at - 0.001)?.hit, previous);
          previous = schedule.at(cue.at).time;
          const clip = lastImpact(schedule, cue.at);
          assert.equal(clip.hit, previous);
          if (schedule.sourceSpan) {
            const tvStart = cue.at - (clip.hit - clip.from);
            assert.ok(Math.abs(schedule.at(tvStart).time - clip.from) < 1e-7, "setup was on air");
          } else assert.equal(clip.from, clip.hit - 1.4);
          assert.equal(clip.to, clip.hit, "never show future action");
        } else assert.equal(lastImpact(schedule, cue.at)?.hit, previous);
      }
      const atBell = lastImpact(schedule, schedule.bell);
      assert.equal(atBell.hit, previous);
      assert.equal(atBell.to, previous + 0.8);
    }
  }
});

test("TV replay maps to the source impact, even after long cuts, with no match mutation", () => {
  const [, full, tv] = coverage(180, "Clean Pinfall");
  const before = JSON.stringify(tv.sounds);
  let afterEdit = false;
  for (const { at, sound } of tv.sounds) {
    if (!["strike", "slam"].includes(sound)) continue;
    const clip = lastImpact(tv, at + 0.24);
    if (clip.hit - at > 60) afterEdit = true;
    assert.ok(full.sounds.some((cue) => cue.at === clip.hit && cue.sound === sound));
    assert.ok(Math.abs(clip.to - clip.hit - 0.24) < 1e-8);
    for (let t = clip.from; t <= clip.to; t += 1 / 60) {
      assert.equal(full.at(t).time, t);
      assert.notEqual(full.at(t).label, "SECRET RESULT");
    }
  }
  assert.ok(afterEdit);
  assert.equal(JSON.stringify(tv.sounds), before);
});

test("a strike near an edit cannot reveal a skipped exchange in the setup", () => {
  const [, , tv] = coverage(13, "Clean Pinfall");
  const cue = tv.sounds.find((s) => s.sound === "strike" && Math.abs(tv.at(s.at).t - 15.95) < 1e-6);
  const clip = lastImpact(tv, cue.at + 0.5);
  assert.ok(clip.hit - tv.at(cue.at - 1.4).time > 2, "fixture has a cut in the lead-in");
  assert.ok(Math.abs(clip.hit - clip.from - 1) < 1e-6, "start at the finish sequence");
  for (let t = clip.from; t <= clip.to; t += 1 / 60) {
    const broadcast = tv.at(cue.at + (t - clip.hit));
    assert.ok(Math.abs(t - broadcast.time) < 1e-7);
  }
});
