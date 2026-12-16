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
  vm.runInContext(fs.readFileSync("ui/js/calendar.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/roster.js", "utf8"), context);
  return {
    S: context.window.RingmasterState,
    M: context.window.RingmasterSim,
    C: context.window.RingmasterCalendar,
    R: context.window.RingmasterRoster,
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

test("each month has four home dates, exactly one rival date, and no special event until one is confirmed", () => {
  const { S, C } = setup();
  S.startCampaign(profile);
  for (const month of [1, 2, 5]) {
    const dates = C.weeksIn(month).map((week) => C.dateFor(week));
    assert.equal(dates.length, 4);
    assert.equal(dates.filter((d) => d.competing).length, 1);
    assert.ok(dates.every((d) => d.type === C.WEEKLY && d.venue === "Home arena" && d.month === month));
  }
  assert.equal(JSON.stringify(C.dateFor(3)), JSON.stringify(C.dateFor(3)));
  assert.equal(C.monthOf(4), 1);
  assert.equal(C.monthOf(5), 2);
});
test("confirming the special event charges the deposit once and fixes the date", () => {
  const { S, C } = setup();
  S.startCampaign({ ...profile, starting_cash: 100000 });
  assert.match(C.specialProblem(5), /current month/);
  const date = C.confirmSpecial(3);
  assert.equal(date.type, C.SPECIAL);
  assert.equal(date.depositPaid, 10000);
  assert.equal(S.getCampaignState().cash, 90000);
  assert.throws(() => C.confirmSpecial(4), /already confirmed/);
  assert.throws(() => C.confirmSpecial(3), /already confirmed/);
  assert.equal(S.getCampaignState().cash, 90000);
  assert.equal(C.dateFor(3).special, true);
  assert.equal(C.dateFor(2).special, false);
  assert.equal(C.dateFor(7).special, false);

  const exported = JSON.parse(JSON.stringify(S.exportPrototypeSave()));
  S.startCampaign(profile);
  assert.equal(C.dateFor(3).special, false, "a new career starts with an empty calendar");
  S.importPrototypeSave(exported);
  assert.equal(C.dateFor(3).special, true);
});
test("a past date or an empty bank cannot host the special event", () => {
  const { S, C } = setup();
  S.startCampaign({ ...profile, starting_cash: 9999 });
  assert.throws(() => C.confirmSpecial(2), /deposit/);
  S.setCampaignState({ ...S.getCampaignState(), cash: 50000 });
  S.addShowHistoryEntry({ week: 1, overall: 70 });
  S.setWeek(2);
  assert.throws(() => C.confirmSpecial(1), /already been run/);
  assert.equal(S.getCampaignState().cash, 50000);
  C.confirmSpecial(2);
  assert.equal(S.getCampaignState().cash, 40000);
});
test("a date charges its venue and banks its gate; a rival night and the deposit change the sums", () => {
  const { C } = setup();
  const campaign = { popularity: 67, fanTrust: 68 };
  const home = { capacity: 1200, ticket: 20, hire: 6000, depositPaid: 0, special: false, competing: false };
  const quiet = C.projection(home, campaign);
  assert.equal(quiet.attendance, 986);
  assert.equal(quiet.gate, 19720);
  assert.equal(quiet.net, 13720);
  const clash = C.projection({ ...home, competing: true }, campaign);
  assert.equal(clash.attendance, 740);
  assert.ok(clash.net < quiet.net);
  const special = C.projection({ capacity: 5000, ticket: 35, hire: 40000, depositPaid: 10000, special: true, competing: false }, campaign);
  assert.equal(special.hireDue, 30000);
  assert.equal(special.net, special.gate - 30000);
  assert.ok(C.projection(home, { popularity: 100, fanTrust: 100 }).attendance <= 1200);
  assert.ok(C.projection({ ...home, competing: true }, { popularity: 0, fanTrust: 0 }).attendance >= 240);
});
test("talent conflicts name double-booked and worn-down wrestlers on the card", () => {
  const { C } = setup();
  const roster = [{ name: "Raven Blade", fatigue: 72 }, { name: "J. Strike", fatigue: 20 }, { name: "Brick Atlas", fatigue: 90 }];
  const match = (participants) => ({ type: "Match", participants });
  const found = C.talentConflicts([match("Raven Blade vs. J. Strike"), match("J. Strike vs. Nova Vale"), { type: "Promo", participants: "Brick Atlas" }], roster);
  assert.equal(found.length, 2);
  assert.match(found.join(" "), /J\. Strike is booked in 2 matches/);
  assert.match(found.join(" "), /Raven Blade is wrestling on fatigue 72/);
  assert.equal(C.fatigueOutlook(roster, 2).map((w) => w.name).join(), "Brick Atlas");
});

test("every wrestler has a stable contract, and payroll covers only those under contract", () => {
  const { S, R } = setup();
  S.startCampaign(profile);
  const first = R.load(), again = R.load();
  assert.equal(first.length, 8);
  assert.equal(JSON.stringify(first.map((w) => w.contract)), JSON.stringify(again.map((w) => w.contract)));
  assert.ok(first.every((w) => w.contract.weeksLeft >= 6 && w.contract.weeksLeft <= 14 && w.contract.wage === R.wageFor(w.popularity)));
  assert.equal(R.payroll().count, 8);
  assert.equal(R.payroll().total, first.reduce((sum, w) => sum + w.contract.wage, 0));
  const roster = R.ensureContracts();
  roster[0].contract.weeksLeft = 0;
  S.setRoster(roster);
  assert.equal(R.payroll().count, 7);
  assert.equal(R.payroll().total, roster.slice(1).reduce((sum, w) => sum + w.contract.wage, 0));
  assert.equal(R.signingContract(60).weeksLeft, 12);
});
test("contracts tick down once a week, expire, and an expired wrestler stops being paid", () => {
  const { S, R } = setup();
  S.startCampaign(profile);
  const roster = R.ensureContracts();
  roster[0].contract.weeksLeft = 3;
  roster[1].contract.weeksLeft = 1;
  S.setRoster(roster);
  let news = R.tickContracts();
  assert.equal(news.expired.join(), roster[1].name);
  assert.ok(news.expiring.includes(roster[0].name));
  assert.equal(R.status(R.load()[1]).code, "expired");
  const before = R.load()[1].contract.weeksLeft;
  news = R.tickContracts();
  assert.equal(R.load()[1].contract.weeksLeft, before, "an expired deal does not go negative");
  assert.equal(news.expired.length, 0);
  assert.match(R.concerns().join(" "), new RegExp(roster[1].name.replace(".", "\\.") + "'s contract has expired"));
  assert.match(R.concerns().join(" "), new RegExp(roster[0].name.replace(".", "\\.") + "'s contract ends in 1 week\\."));
});
test("a card cannot run with unsigned, expired, refusing or exhausted wrestlers in a match", () => {
  const { S, R } = setup();
  S.startCampaign(profile);
  const roster = R.ensureContracts();
  const by = (name) => roster.find((w) => w.name === name);
  const match = (participants) => ({ type: "Match", participants });
  assert.equal(R.bookingProblems([match("Raven Blade vs. J. Strike")]).length, 0);
  assert.match(R.bookingProblems([match("Raven Blade vs. Total Stranger")])[0], /Total Stranger is not on your roster/);
  assert.equal(R.bookingProblems([{ type: "Promo", participants: "Total Stranger" }]).length, 0);

  by("Raven Blade").fatigue = 85;
  by("J. Strike").morale = 34;
  by("Kayla Stone").contract.weeksLeft = 0;
  by("Nova Vale").fatigue = 84;
  by("Nova Vale").morale = 35;
  S.setRoster(roster);
  const problems = R.bookingProblems([
    match("Raven Blade vs. J. Strike"),
    match("raven blade vs. Nova Vale"),
    { type: "Promo", participants: "Kayla Stone" },
    { type: "Promo", participants: "J. Strike" },
  ]);
  assert.equal(problems.length, 3);
  assert.match(problems.join(" "), /Raven Blade is exhausted \(fatigue 85\)/);
  assert.match(problems.join(" "), /J\. Strike refuses to wrestle while morale is 34/);
  assert.match(problems.join(" "), /Kayla Stone's contract has expired/);
  assert.equal(R.status(by("Nova Vale")).code, "tired");
  assert.equal(R.bookingProblems([{ type: "Promo", participants: "Raven Blade" }]).length, 0);
});
test("renewal adds twelve weeks and charges the bonus once; unhappy or unaffordable deals change nothing", () => {
  const { S, R } = setup();
  S.startCampaign({ ...profile, starting_cash: 10000 });
  const roster = R.ensureContracts();
  roster[0].contract.weeksLeft = 0;
  roster[1].morale = 39;
  S.setRoster(roster);
  const offer = R.renewalOffer(roster[0]);
  assert.equal(offer.bonus, offer.wage * 2);
  const renewed = R.renew(roster[0].name);
  assert.equal(renewed.contract.weeksLeft, 12);
  assert.equal(S.getCampaignState().cash, 10000 - offer.bonus);
  assert.equal(R.status(R.load()[0]).canWrestle, true);

  const snapshot = JSON.stringify([S.getRoster(), S.getCampaignState()]);
  assert.throws(() => R.renew(roster[1].name), /will not sign a new deal while morale is 39/);
  S.setCampaignState({ ...S.getCampaignState(), cash: 100 });
  const poor = JSON.stringify([S.getRoster(), S.getCampaignState()]);
  assert.throws(() => R.renew(roster[2].name), /cannot cover/);
  assert.throws(() => R.renew("Total Stranger"), /not on your roster/);
  assert.equal(JSON.stringify([S.getRoster(), S.getCampaignState()]), poor);
  assert.notEqual(snapshot, "");
});
