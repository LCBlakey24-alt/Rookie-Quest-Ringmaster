const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
for (const file of ["ai", "match"]) {
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-" + file + ".js", "utf8"), { window });
}
const M = window.RingsideMatch;
const AI = window.RingsideAI;

function match({ week = 1, tags = false, left, right, ...opts } = {}) {
  const star = { style: "Powerhouse", fatigue: 15, technique: 60, morale: 56, momentum: 65 };
  const workers = [
    { ...star, ...left },
    { ...star, style: "High flyer", ...right },
  ];
  if (tags) {
    workers.splice(1, 0, { ...star, style: "Technician", fatigue: 10 });
    workers.push({ ...star, style: "Striker", fatigue: 32 });
  }
  const actors = workers.map((w, i) => ({
    name: "Wrestler " + i,
    uid: "RM00" + (i + 1),
    look: { style: w.style },
    fatigue: w.fatigue,
  }));
  return {
    teams: [actors.slice(0, actors.length / 2), actors.slice(actors.length / 2)],
    index: 2,
    tags,
    minutes: 13,
    move: "power",
    finish: "Clean Pinfall",
    winner: 0,
    label: "Special match",
    result: "Booked result",
    format: tags ? "Tag Team Match" : "Singles Match",
    context: { version: 1, week, workers },
    ...opts,
  };
}

function exchanges(full) {
  return full.chapters.map((c) => full.at(c.at).beat).filter((b) => b?.ai);
}

test("a managed bout is replayable from immutable IDs and show context, independent of the finish", () => {
  const m = match({ week: 22 });
  const before = JSON.stringify(m);
  const full = M.program(m, true);
  const actions = exchanges(full);
  for (const { at, text } of full.summary.moments.slice().reverse()) {
    const sample = full.at(at + full.bell - m.minutes * 60);
    assert.equal(sample.desk.line, text);
    assert.equal(sample.elapsed.toFixed(3), at.toFixed(3));
    assert.deepEqual(M.program(m, true).at(sample.time), sample);
  }
  assert.equal(JSON.stringify(m), before);
  assert.equal(full.summary.moments.length, 3);
  assert.equal(full.summary.control[0] + full.summary.control[1], 100);
  assert.equal(full.summary.swings, actions.filter((b) => b.key === "counter").length);
  assert.equal(full.summary.attempts, 1);
  const renamed = JSON.parse(before);
  renamed.teams[1][0].name = "New alias";
  renamed.winner = 1;
  renamed.finish = "Clean Submission";
  assert.deepEqual(exchanges(M.program(renamed, true)), actions);
  renamed.context.week++;
  assert.notDeepEqual(exchanges(M.program(renamed, true)), actions);
  for (const finish of ["Clean Pinfall", "Clean Submission", "No Contest", "Time Limit", "DQ"]) {
    const winner = /No Contest|Time Limit/.test(finish) ? -1 : 1;
    const bout = match({ finish, winner, result: finish });
    const run = M.program(bout, true);
    assert.equal(run.at(run.bell).label, finish);
    assert.equal(run.at(run.bell - 0.1).label === "THREE!", finish === "Clean Pinfall");
    assert.equal(run.at(run.bell - 0.1).desk.lead, M.decision(bout) ? null : winner);
    assert.equal(run.at(run.bell).desk, undefined);
  }
});

test("control turns on the reply, the duck cannot score a hit and both corners get fresh partners", () => {
  const m = match({ tags: true });
  const full = M.program(m, true);
  const beats = exchanges(full);
  const middle = Math.ceil(beats.length / 2);
  const first = beats[middle];
  assert.equal(first.ai.run, 1);
  assert.equal(first.ai.setup, null);
  const handoff = first.start - (first.t - M.tagAt);
  assert.equal(full.at(handoff - 0.01).desk.lead, null);
  assert.deepEqual([...full.at(handoff).desk.energy], [90, 68]);
  assert.match(full.at(handoff).desk.line, /Wrestler 1 and Wrestler 3/);
  const turns = beats.filter((b) => b.key === "counter");
  assert.ok(turns.length);
  for (const b of turns) {
    const miss = b.hits.find((h) => h[3]);
    const reply = b.hits.find((h) => h[1] !== b.offense);
    const point = (h) => b.start + h[0] * b.length;
    const strike = (h) => full.sounds.some((s) => s.sound === "strike" && s.at === point(h));
    assert.equal(strike(miss), false);
    assert.equal(strike(reply), true);
    assert.match(full.at(point(miss)).desk.line, /ducks/);
    assert.doesNotMatch(full.at(point(reply) - 0.001).label, /Reversal/);
    assert.match(full.at(point(reply)).label, /^Reversal/);
    assert.equal(full.at(point(reply) - 0.001).desk.lead, b.offense);
    assert.equal(full.at(point(reply)).desk.lead, 1 - b.offense);
  }
  for (const [i, b] of beats.entries()) {
    if (i && i !== middle) {
      assert.deepEqual(b.ai.energy, beats[i - 1].ai.after);
      assert.notEqual(b.key, beats[i - 1].key);
    }
    assert.ok(b.ai.after.every((e) => e >= 0 && e <= 1));
    assert.ok(b.ai.heat >= 0 && b.ai.heat <= 1);
    for (const [, side, type] of b.hits) {
      if (type === "high") assert.ok(i >= middle && side === 1);
    }
  }
});

test("the format governs near falls, rope escapes, and title-match escalation", () => {
  for (const format of ["Cage Match", "Hardcore Match", "Ladder Match", "Squash Match", "Singles Match"]) {
    const m = match({ minutes: 20, format, stakes: true });
    const full = M.program(m, true);
    const beats = exchanges(full);
    const attempts = beats.filter((b) => b.key === "cover");
    assert.equal(attempts.length, /Squash|Ladder/.test(format) ? 0 : 2);
    assert.equal(beats.filter((b) => b.key === "wristlock").length, Number(format === "Singles Match"));
    for (const b of attempts) {
      assert.equal(b.offense, beats[beats.indexOf(b) - 1].ai.lead);
      const at = b.start + b.attempt.escape * b.length;
      assert.equal(full.at(at - 0.01).call, 2);
      assert.match(full.at(at).desk.line, /gets a shoulder up/);
    }
    if (format === "Squash Match") assert.ok(full.summary.control[m.winner] > 75);
  }
  const run = M.program(match({ move: "aerial" }), true);
  const frame = (t) => run.at(run.bell - M.bell + t);
  assert.match(frame(17.5).desk.line, /heads for/);
  assert.match(frame(19.155).desk.line, /dives/);
  assert.match(frame(20.25).desk.line, /landing/);
});

test("roster style, technique, fatigue and booked pace shift choices over repeated bookings", () => {
  function season(left, effort = "standard") {
    const totals = { owned: 0, throws: 0, rests: 0, kicks: 0, energy: 0, count: 0 };
    for (let week = 1; week <= 10; week++) {
      const run = M.program(match({ week, left, effort }), true);
      assert.equal(run.at(run.bell).elapsed, 780);
      totals.energy += run.summary.energy[0];
      for (const b of exchanges(run)) {
        totals.count++;
        if (b.ai.lead) continue;
        totals.owned++;
        if (["powerbomb", "chokeslam", "suplex"].includes(b.key)) totals.throws++;
        if (b.key === "dropkick") totals.kicks++;
        if (b.ai.rest) totals.rests++;
      }
    }
    return totals;
  }
  const power = season({ style: "Powerhouse" });
  const flyer = season({ style: "Luchador" });
  assert.ok(power.throws > flyer.throws * 2);
  assert.ok(flyer.kicks > power.kicks * 2);
  assert.ok(season({ technique: 90 }).owned > season({ technique: 20 }).owned);
  const tired = season({ fatigue: 76 });
  assert.ok(tired.owned < power.owned);
  assert.ok(tired.rests / tired.owned > power.rests / power.owned);
  const fast = season({}, "push");
  const slow = season({}, "conserve");
  assert.ok(fast.count > slow.count && fast.energy < slow.energy);
  assert.ok(fast.throws > slow.throws);
});

test("unrecognised or corrupt snapshots fall back to the legacy projection", () => {
  const { context } = match();
  assert.equal(AI.context(context, 2), context);
  assert.equal(AI.context(context, 4), undefined);
  assert.equal(AI.context({ ...context, version: 2 }, 2), undefined);
  context.workers[1].morale = Infinity;
  assert.equal(AI.context(context, 2), undefined);
  assert.equal(M.program(match({ context: undefined }), true).summary, null);
});

test("short squashes fill three distinct replay slots without inventing an escape", () => {
  for (let week = 1; week <= 12; week++) {
    const m = match({ minutes: 1, format: "Squash Match", week });
    const full = M.program(m, true);
    const shots = full.summary.moments.map(({ at }) => full.at(full.bell - 60 + at).beat);
    assert.equal(new Set(shots).size, 3);
    assert.ok(shots.every((b) => b.ai && !b.attempt));
  }
});

test("tag specialists improve handoff timing, with no bonus in singles", () => {
  function leads(style, tags, member) {
    let wins = 0;
    for (let week = 1; week <= 80; week++) {
      const m = match({ tags, week });
      m.context.workers[member].style = style;
      const beats = AI.plan(m, 8, 4, 9);
      if (beats[4].ai.lead === 0) wins++;
    }
    return wins;
  }
  assert.equal(leads("All-rounder", false, 0), leads("Tag specialist", false, 0));
  for (const member of [0, 1]) {
    assert.ok(leads("Tag specialist", true, member) > leads("All-rounder", true, member));
  }
});
