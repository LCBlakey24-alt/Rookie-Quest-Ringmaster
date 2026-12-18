const test = require("node:test");
const assert = require("node:assert/strict");
const career = require("./test-career.cjs");

const tag = {
  type: "Match",
  matchType: "Tag Team Match",
  name: "Main event",
  mins: 15,
  participants: "Raven Blade & J. Strike vs. L. Cross & Victor Kane",
};

test("booking either partner credits the pair, keeps their promises and respects the booked finish", () => {
  const { state, roster, locker, inbox, promotion } = career("booker");
  const match = { ...tag, winner: "j. strike", finish: "Dirty Pinfall", protectLoser: true };
  assert.equal(promotion.bookingProblems([match]).length, 0);
  const card = promotion.resolve([match]);
  assert.equal(card[0].winner, "J. Strike");
  assert.equal(card[0].winnerId, "RM005");
  assert.deepEqual([...card[0].winnerIds], ["RM001", "RM005"]);
  assert.equal(card[0].winningTeam, "Raven Blade & J. Strike");
  assert.equal(card[0].winningTeamId, undefined);
  assert.equal(card[0].finish, "Dirty Pinfall");
  assert.equal(card[0].protectLoser, true);
  assert.equal(match.winnerIds, undefined);
  state.writeJson(state.STORAGE_KEYS.inbox, {
    messages: [
      { id: "request", week: 1, status: "open", type: "streak", about: "Raven Blade", uid: "RM001" },
    ],
  });
  inbox.answer("request", "promise");
  locker.settle(card, 1, roster.load(), [], []);
  state.addShowHistoryEntry({ week: 1, card });
  inbox.afterShow(1);
  assert.equal(inbox.read().find((m) => m.id === "request").commitment.status, "kept");
  assert.equal(inbox.appearances("Raven Blade")[0].result, "win");
  assert.equal(inbox.appearances("Victor Kane")[0].result, "loss");
  const { records } = locker.read();
  assert.equal(records.RM001.wins, 1);
  assert.equal(records.RM005.wins, 1);
  assert.equal(records.RM003.losses, 1);
  assert.equal(records.RM004.losses, 1);
});

test("GM tags keep the same individual result through a broadcast lock and award their partner a win", () => {
  const { state, promotion } = career("gm");
  const booked = { ...tag, winner: "—", finish: "Competitive result" };
  state.setBookingCard([booked]);
  const resolve = (match) => promotion.resolve([match])[0];
  const legacy = resolve({ ...booked, matchType: "Fatal Four Way" });
  assert.equal(legacy.winnerIds, undefined);
  state.beginBroadcast();
  state.importPrototypeSave(state.exportPrototypeSave());
  const result = resolve(state.getBookingCard()[0]);
  assert.equal(result.winnerId, legacy.winnerId);
  const team = ["RM001", "RM005"].includes(legacy.winnerId) ? ["RM001", "RM005"] : ["RM003", "RM004"];
  assert.deepEqual([...result.winnerIds], team);
  assert.equal(state.getBookingCard()[0].winnerIds, undefined);
  const swapped = resolve({
    ...tag,
    participants: "Victor Kane & L. Cross VS J. Strike & RAVEN BLADE",
    winner: "Raven Blade",
    winnerIds: ["RM001", "RM004"],
    finish: "No Contest",
    protectLoser: true,
  });
  assert.equal(swapped.winnerId, result.winnerId);
  assert.deepEqual([...swapped.winnerIds].sort(), team);
  assert.equal(swapped.finish, "Clean Pinfall");
  assert.equal(swapped.protectLoser, false);
});

test("time limits and no contests erase stale team results and give all four a draw", () => {
  for (const finish of ["Time Limit Draw", "No Contest"]) {
    const { roster, locker, promotion } = career("booker");
    const card = promotion.resolve([
      {
        ...tag,
        winner: "Victor Kane",
        winnerId: "RM004",
        winnerIds: ["RM003", "RM004"],
        winningTeam: "Stale name",
        winningTeamId: "team:weather",
        finish,
      },
    ]);
    assert.equal(card[0].winner, "—");
    assert.equal(card[0].winnerId, "");
    assert.equal(card[0].winnerIds, undefined);
    assert.equal(card[0].winningTeam, undefined);
    assert.equal(card[0].winningTeamId, undefined);
    assert.equal(promotion.bookingProblems(card).length, 0);
    locker.settle(card, 1, roster.load(), [], []);
    for (const id of ["RM001", "RM005", "RM003", "RM004"]) assert.equal(locker.read().records[id].draws, 1);
  }
});

test("new tag bookings require two distinct pairs and retain the registered championship route", () => {
  for (const mode of ["gm", "booker"]) {
    const { promotion, state, locker } = career(mode);
    const match = { ...tag, winner: mode === "gm" ? "—" : "Raven Blade" };
    for (const participants of [
      "Raven Blade vs J. Strike & Victor Kane & L. Cross",
      "Raven Blade vs J. Strike vs Victor Kane vs L. Cross",
      "Raven Blade & J. Strike vs Victor Kane & RAVEN BLADE",
    ])
      assert.ok(promotion.bookingProblems([{ ...match, participants }]).length);
    assert.ok(promotion.bookingProblems([{ ...match, titleMatch: true, titleId: "world" }]).length);
    const { card } = locker.proposal(state.getTitles()[2], "defence", ["team:weather"]);
    assert.equal(promotion.bookingProblems(card).length, 0);
    const [result] = promotion.resolve(card);
    assert.ok(card[0].teamIds.includes(result.winningTeamId));
    assert.equal(result.winnerIds.length, 2);
    if (mode === "gm") {
      const old = { ...match, participants: "Raven Blade vs Victor Kane vs L. Cross" };
      assert.equal(promotion.bookingProblems([old], { checkFormats: false }).length, 0);
    }
  }
});

test("tag goals credit partners and measure only the opponents' popularity", () => {
  const { promotion, sim } = career("booker");
  const match = {
    ...tag,
    winner: "Raven Blade",
    finish: "Clean Pinfall",
    goal: "build",
    goalTarget: "J. Strike",
  };
  const [segment] = promotion.resolve([match]);
  const roster = [
    { name: "Raven Blade", popularity: 95 },
    { name: "J. Strike", popularity: 75 },
    { name: "L. Cross", popularity: 52 },
    { name: "Victor Kane", popularity: 58 },
  ];
  const warnings = sim.goalOutlook(match, { roster }).warnings;
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /opponent at popularity 58/);
  assert.equal(sim.evaluateGoal({ segment, score: 90 }, { roster }).met, false);
  roster[3].popularity = 70;
  assert.equal(sim.goalOutlook(match, { roster }).warnings.length, 0);
  assert.equal(sim.evaluateGoal({ segment, score: 90 }, { roster }).met, true);
  assert.equal(sim.evaluateGoal({ segment: { ...segment, goal: "protect" }, score: 22 }).met, true);
  assert.equal(
    sim.evaluateGoal({ segment: { ...segment, goalTarget: "Victor Kane" }, score: 90 }).met,
    false,
  );
  assert.equal(sim.evaluateGoal({ segment: { ...segment, finish: "No Contest" }, score: 90 }).met, false);
  assert.equal(
    sim.evaluateGoal({ segment: { ...segment, matchType: "Fatal Four Way" }, score: 90 }).met,
    false,
  );
});
