const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
function setup() {
  const data = new Map();
  let fail = false;
  const storage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (fail) {
        fail = false;
        throw Error("Quota exceeded");
      }
      data.set(k, String(v));
    },
    removeItem: (k) => data.delete(k),
  };
  const context = vm.createContext({
    window: { localStorage: storage },
    console,
  });
  for (const name of ["state", "sim"])
    vm.runInContext(
      fs.readFileSync(`ui/js/ringmaster-${name}.js`, "utf8"),
      context,
    );
  return {
    S: context.window.RingmasterState,
    M: context.window.RingmasterSim,
    data,
    fail: () => {
      fail = true;
    },
  };
}
const profile = { brand_name: "Northstar", starting_cash: 0 };
test("new campaigns reset every campaign section and preserve player settings", () => {
  const { S, data } = setup();
  data.set("ringmaster_settings", '{"largeText":true}');
  S.startCampaign({ brand_name: "Old", starting_cash: 100 });
  S.setWeek(9);
  S.writeJson(S.STORAGE_KEYS.titles, [{ id: "old" }]);
  S.setBookingCard([{ name: "old" }]);
  S.startCampaign(profile);
  assert.equal(S.getWeek(), 1);
  assert.equal(S.getCampaignState().cash, 0);
  assert.equal(S.getBookingCard().length, 0);
  assert.equal(data.has(S.STORAGE_KEYS.titles), false);
  assert.equal(data.has("ringmaster_settings"), true);
});
test("full save roundtrip includes titles, stories and week", () => {
  const { S } = setup();
  S.startCampaign(profile);
  S.setWeek(4);
  S.writeJson(S.STORAGE_KEYS.titles, [{ id: "world", champion: "Kayla" }]);
  S.writeJson(S.STORAGE_KEYS.storylines, [{ id: "rivalry", heat: 80 }]);
  const save = S.exportPrototypeSave();
  S.startCampaign({ brand_name: "Other", starting_cash: 100 });
  S.importPrototypeSave(save);
  assert.equal(S.getWeek(), 4);
  assert.equal(S.getBrandProfile().brand_name, "Northstar");
  assert.equal(S.readJson(S.STORAGE_KEYS.titles)[0].champion, "Kayla");
  assert.equal(S.readJson(S.STORAGE_KEYS.storylines)[0].heat, 80);
});
test("invalid import cannot mutate a campaign", () => {
  const { S } = setup();
  S.startCampaign(profile);
  const before = JSON.stringify(S.exportPrototypeSave().keys);
  for (const payload of [
    { version: 99, keys: {} },
    {
      version: 1,
      keys: { ringmaster_brand_profile: profile, ringmaster_week: -1 },
    },
    {
      version: 1,
      keys: { ringmaster_brand_profile: profile, ringmaster_booking_card: {} },
    },
  ])
    assert.throws(() => S.importPrototypeSave(payload));
  assert.equal(JSON.stringify(S.exportPrototypeSave().keys), before);
});
test("missing save sections replace rather than merge old career data", () => {
  const { S } = setup();
  S.startCampaign(profile);
  S.writeJson(S.STORAGE_KEYS.titles, [{ id: "old" }]);
  S.importPrototypeSave({
    version: 1,
    keys: {
      ringmaster_brand_profile: { brand_name: "Imported" },
      ringmaster_week: 2,
    },
  });
  assert.equal(S.readJson(S.STORAGE_KEYS.titles), null);
  assert.equal(S.getWeek(), 2);
});
test("failed campaign write restores previous storage", () => {
  const { S, fail } = setup();
  S.startCampaign(profile);
  const before = JSON.stringify(S.exportPrototypeSave().keys);
  fail();
  assert.throws(() => S.startCampaign({ brand_name: "Replacement" }));
  assert.equal(JSON.stringify(S.exportPrototypeSave().keys), before);
});
test("corrupt weeks and booking types do not leak into UI", () => {
  const { S, data } = setup();
  data.set(S.STORAGE_KEYS.week, '"bad"');
  data.set(S.STORAGE_KEYS.bookingCard, "{}");
  assert.equal(S.getWeek(), 1);
  assert.equal(S.getBookingCard().length, 0);
});
const match = {
  name: "Main Event",
  type: "Match",
  participants: "L. Cross vs. Victor Kane",
  mins: 18,
  winner: "Victor Kane",
  finish: "Clean Pinfall",
  titleMatch: true,
  titleId: "world",
};
test("empty cards, invalid winners, durations and non-match titles cannot run", () => {
  const { M } = setup();
  for (const card of [
    [],
    [{ ...match, winner: "Unknown" }],
    [{ ...match, mins: -1 }],
    [{ ...match, mins: Infinity }],
    [{ ...match, type: "Promo" }],
    [{ ...match, titleId: "" }],
    [{ ...match, participants: "L. Cross vs. L. Cross" }],
  ])
    assert.ok(M.validateCard(card).length);
  assert.equal(M.validateCard([match]).length, 0);
});
test("championships stay put on DQ, count-out and draws", () => {
  const { M } = setup();
  for (const finish of [
    "DQ",
    "Count-Out",
    "No Contest",
    "Time Limit Draw",
    "Ref Mistake",
  ])
    assert.equal(M.titleCanChange({ ...match, finish }), false);
  assert.equal(M.titleCanChange(match), true);
  assert.equal(M.titleCanChange({ ...match, winner: "Unknown" }), false);
});
test("intel requires an exact, nonempty participant name", () => {
  const { M } = setup();
  assert.equal(M.intelEffect(match, { name: "", reacted: true }).boost, 0);
  assert.equal(M.intelEffect(match, { name: "Cross", reacted: true }).boost, 0);
  assert.equal(
    M.intelEffect(match, { name: "L. Cross", reacted: true }).boost,
    2,
  );
});
test("zero loser momentum protection survives finish resolution", () => {
  const { M } = setup();
  assert.equal(
    M.finishEffect({ ...match, protectLoser: true }).loserMomentum,
    0,
  );
});
test("user names are escaped for HTML templates", () => {
  const { S } = setup();
  assert.equal(
    S.escapeHtml('<img src=x onerror="bad()">'),
    "&lt;img src=x onerror=&quot;bad()&quot;&gt;",
  );
});

test("career mode is fixed at career start and survives rebranding", () => {
  const { S } = setup();
  S.startCampaign({ ...profile, mode: "gm" });
  S.setBrandProfile({ brand_name: "Northstar Reborn", mode: "booker", primary_color: "#fff" });
  assert.equal(S.getCareerMode(), "gm");
  assert.equal(S.getBrandProfile().brand_name, "Northstar Reborn");
  S.setBrandProfile({ brand_name: "No Mode Field" });
  assert.equal(S.getCareerMode(), "gm");

  S.startCampaign({ ...profile, mode: "booker" });
  S.setBrandProfile({ brand_name: "Northstar", mode: "gm" });
  assert.equal(S.getCareerMode(), "booker");
});
test("careers saved before modes existed stay Booker and cannot be switched", () => {
  const { S, data } = setup();
  data.set("ringmaster_brand_profile", '{"brand_name":"Old Hall"}');
  assert.equal(S.getCareerMode(), "booker");
  S.setBrandProfile({ brand_name: "Old Hall", mode: "gm" });
  assert.equal(S.getCareerMode(), "booker");
});
test("import rejects GM saves with scripted results and leaves the current career alone", () => {
  const { S, data } = setup();
  S.startCampaign({ ...profile, mode: "gm" });
  const before = JSON.stringify([...data.entries()].sort());
  const save = (mode, card) => ({
    version: 1,
    keys: {
      ringmaster_brand_profile: { brand_name: "Imported", mode },
      ringmaster_booking_card: card,
    },
  });
  const match = (extra) => ({ name: "Main Event", type: "Match", participants: "L. Cross vs. Victor Kane", mins: 12, ...extra });
  for (const card of [
    [match({ winner: "L. Cross", finish: "Competitive result" })],
    [match({ winner: "—", finish: "Interference" })],
    [match({ winner: "—", finish: "Competitive result", protectLoser: true })],
  ])
    assert.throws(() => S.importPrototypeSave(save("gm", card)), /scripted result/);
  assert.throws(() => S.importPrototypeSave(save("owner", [])), /Unknown career mode/);
  assert.equal(JSON.stringify([...data.entries()].sort()), before);

  S.importPrototypeSave(save("gm", [match({ winner: "—", finish: "Competitive result", protectLoser: false }), { name: "Promo", type: "Promo", participants: "Kayla Stone", mins: 5, winner: "Kayla Stone", finish: "Promo Win" }]));
  assert.equal(S.getCareerMode(), "gm");
  S.importPrototypeSave(save("booker", [match({ winner: "L. Cross", finish: "Clean Pinfall" })]));
  assert.equal(S.getCareerMode(), "booker");
});

test("booking goals are judged on what actually happened, not on what was planned", () => {
  const { M } = setup();
  const result = (segment, score, finishEffect = {}) => ({
    index: 0,
    score,
    finishEffect,
    segment: { type: "Match", participants: "Raven Blade vs. J. Strike", winner: "Raven Blade", storylineId: "s1", storylineName: "Breakout Division Pressure", ...segment },
  });
  assert.equal(M.evaluateGoal(result({}, 90)), null);
  assert.equal(M.evaluateGoal(result({ type: "Promo", goal: "build", goalTarget: "Raven Blade" }, 90)), null);

  const build = { goal: "build", goalTarget: "Raven Blade" };
  assert.equal(M.evaluateGoal(result(build, 80)).met, true);
  assert.equal(M.evaluateGoal(result(build, 60)).met, false);
  assert.match(M.evaluateGoal(result({ ...build, winner: "J. Strike" }, 95)).note, /did not win/);

  const protect = { goal: "protect", goalTarget: "J. Strike" };
  assert.equal(M.evaluateGoal(result(protect, 50)).met, false);
  assert.equal(M.evaluateGoal(result(protect, 50, { dirty: true })).met, true);
  assert.equal(M.evaluateGoal(result(protect, 50, { protectedLoser: true })).met, true);
  assert.equal(M.evaluateGoal(result(protect, 80)).met, true);
  assert.equal(M.evaluateGoal(result({ ...protect, winner: "J. Strike" }, 40)).met, true);

  const end = { goal: "end" };
  assert.equal(M.evaluateGoal(result(end, 75)).met, true);
  assert.equal(M.evaluateGoal(result(end, 75, { unclear: true })).met, false);
  assert.equal(M.evaluateGoal(result(end, 60)).met, false);
  assert.equal(M.evaluateGoal(result(end, 75)).storylineName, "Breakout Division Pressure");
});
test("a card with a goal needs the wrestler or storyline the goal is about", () => {
  const { M } = setup();
  const match = (extra) => [{ name: "Opener", type: "Match", participants: "Raven Blade vs. J. Strike", mins: 10, winner: "Raven Blade", finish: "Clean Pinfall", ...extra }];
  assert.equal(M.validateCard(match({})).length, 0);
  assert.equal(M.validateCard(match({ goal: "build", goalTarget: "raven blade" })).length, 0);
  assert.match(M.validateCard(match({ goal: "build", goalTarget: "L. Cross" }))[0], /needs a wrestler who is in the match/);
  assert.match(M.validateCard(match({ goal: "protect" }))[0], /needs a wrestler who is in the match/);
  assert.match(M.validateCard(match({ goal: "end" }))[0], /needs a linked storyline/);
  assert.equal(M.validateCard(match({ goal: "end", storylineId: "s1" })).length, 0);
  assert.match(M.validateCard(match({ goal: "bury" }))[0], /unknown booking goal/);
});
