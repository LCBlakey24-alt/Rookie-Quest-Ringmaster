const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringmaster-sim.js", "utf8"), { window });
const sim = window.RingmasterSim;
const match = {
  type: "Match",
  participants: "Raven Blade vs. J. Strike",
  winner: "Raven Blade",
  finish: "Clean Pinfall",
  mins: 12,
};

test("named formats count distinct entrants, including both teams in a tag match", () => {
  const three = match.participants + " vs. Kayla Stone";
  const four = three + " vs. Victor Kane";
  const teams = "Raven Blade & Kayla Stone vs. J. Strike & Victor Kane";
  for (const [matchType, size, valid, invalid] of [
    ["Singles Match", 2, match.participants, three],
    ["Triple Threat", 3, three, match.participants],
    ["Fatal Four Way", 4, four, three],
    ["Tag Team Match", 4, teams, teams.replace("Victor Kane", "raven blade")],
  ]) {
    assert.equal(sim.entrantCount(matchType), size);
    const check = (participants) => sim.validateCard([{ ...match, matchType, participants }]);
    assert.equal(check(valid).length, 0);
    assert.match(check(invalid).join(" "), new RegExp("needs exactly " + size));
  }
});

test("open fields and old cards keep their flexibility while new bookings enforce counts", () => {
  const participants = match.participants + " vs. Kayla Stone";
  const field = { ...match, participants };
  assert.equal(sim.validateCard([field]).length, 0);
  assert.equal(sim.validateCard([{ ...field, matchType: "Ladder Match" }]).length, 0);
  const singles = { ...field, matchType: "Singles Match" };
  const locked = { checkFormats: false };
  assert.equal(sim.validateCard([singles], locked).length, 0);
  assert.match(sim.validateCard([singles])[0], /exactly 2/);
  assert.match(sim.validateCard([{ ...singles, participants: "Raven Blade" }], locked)[0], /at least two/);
  assert.match(sim.validateCard([{ ...singles, winner: "Nobody" }], locked)[0], /choose a winner/);
});

test("a GM challenger push warns about weak opposition without predicting the winner", () => {
  const goal = { ...match, goal: "build", goalTarget: "Raven Blade" };
  const gm = { ...goal, winner: "—", finish: "Competitive result" };
  assert.equal(sim.goalOutlook(gm).warnings.length, 0);
  const roster = [{ name: "Raven Blade", popularity: 85 }, { name: "J. Strike", popularity: 50 }];
  const warnings = sim.goalOutlook(gm, { roster }).warnings;
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /Book someone at 75 or higher/);
  assert.match(sim.goalOutlook({ ...goal, winner: "J. Strike" }).warnings[0], /J. Strike is booked to win/);
  for (const finish of ["Time Limit Draw", "No Contest"])
    assert.match(sim.goalOutlook({ ...goal, finish, winner: "—" }).warnings[0], /no win/);
});

vm.runInNewContext(fs.readFileSync("ui/js/roster.js", "utf8"), { window });
const roster = window.RingmasterRoster;
const fresh = { name: "Raven Blade", fatigue: 10 };

test("match effort trades points for workload, leaving stipulation risk intact", () => {
  const opener = { ...match, name: "Opener", matchType: "Singles Match" };
  const normal = sim.scoreCard([opener])[0];
  for (const [effort, score, fatigue, chance] of [
    ["standard", 0, 0, 1],
    ["conserve", -3, -4, 1],
    ["push", 3, 6, 3],
  ]) {
    const segment = { ...opener, effort };
    const result = sim.scoreCard([segment])[0];
    assert.equal(result.score, normal.score + score);
    assert.equal(result.matchTypeEffect.fatigue, normal.matchTypeEffect.fatigue + fatigue);
    assert.equal(sim.workload(segment), 6 + fatigue);
    assert.equal(sim.workload(segment, result.matchTypeEffect), 6 + fatigue);
    assert.equal(result.matchTypeEffect.injuryRisk, normal.matchTypeEffect.injuryRisk);
    assert.equal(roster.injuryChance(fresh, segment).chance, chance);
    assert.equal(result.segment.winner, opener.winner);
    if (effort !== "standard") assert.match(result.matchTypeEffect.notes.at(-1), /fatigue/);
  }
  const ladder = { ...opener, matchType: "Ladder Match", mins: 21, effort: "push" };
  const risk = roster.injuryChance({ ...fresh, fatigue: 65 }, ladder);
  assert.equal(risk.chance, 1 + 5 + 1 + 3 + 2);
  assert.match(risk.reasons.join(" "), /Push the pace/);
  assert.equal(sim.matchTypeEffect(ladder).injuryRisk, 5);
});

test("pushing the pace can cause an injury from the same roll used with standard effort", () => {
  const bout = { ...match, name: "High Stakes" };
  const week = 2;
  const pushed = { ...bout, effort: "push" };
  const roll = sim.roll(`injury|${week}|0|${bout.name}|${fresh.name}`);
  assert.ok(roll >= 1 && roll < 3);
  assert.equal(roster.injuriesFor([bout], week, [fresh]).length, 0);
  const injuries = roster.injuriesFor([pushed], week, [fresh]);
  assert.equal(injuries.length, 1);
  assert.equal(injuries[0].chance, roster.injuryChance(fresh, pushed).chance);
  assert.deepEqual(injuries, roster.injuriesFor([pushed], week, [fresh]));
});

test("older saves, unexpected effort values and non-match appearances retain their defaults", () => {
  for (const effort of [undefined, "standard", null, ["push"], "__proto__", "constructor", { risk: -1 }]) {
    const segment = { ...match, effort };
    assert.equal(sim.effortFor(segment), sim.EFFORT.standard);
    assert.deepEqual(sim.matchTypeEffect(segment), sim.matchTypeEffect(match));
    assert.deepEqual(roster.injuryChance(fresh, segment), roster.injuryChance(fresh, match));
  }
  const promo = { ...match, type: "Promo" };
  assert.deepEqual(sim.matchTypeEffect({ ...promo, effort: "push" }), sim.matchTypeEffect(promo));
  assert.equal(roster.injuryChance(fresh, { ...promo, effort: "push" }).chance, 0);
});
