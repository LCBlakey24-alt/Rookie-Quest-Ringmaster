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
  vm.runInContext(fs.readFileSync("ui/js/arena-layout.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/calendar.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/talent.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/roster.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/inbox.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/sponsors.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/finance.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/broadcast.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/territory.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/seasons.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/tv.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/owner.js", "utf8"), context);
  vm.runInContext(fs.readFileSync("ui/js/voice.js", "utf8"), context);
  return {
    Y: context.window.RingmasterVoice,
    O: context.window.RingmasterOwner,
    V: context.window.RingmasterTv,
    Z: context.window.RingmasterSeasons,
    S: context.window.RingmasterState,
    M: context.window.RingmasterSim,
    C: context.window.RingmasterCalendar,
    R: context.window.RingmasterRoster,
    I: context.window.RingmasterInbox,
    W: context.window.RingmasterTerritory,
    T: context.window.RingmasterTalent,
    P: context.window.RingmasterSponsors,
    B: context.window.RingmasterBroadcast,
    F: context.window.RingmasterFinance,
    context,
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

test("import rejects a save whose mode disagrees with its own records, in both directions", () => {
  const { S, data } = setup();
  S.startCampaign({ ...profile, mode: "gm" });
  const before = JSON.stringify([...data.entries()].sort());
  const show = (extra) => ({ id: "week-1", week: 1, overall: 70, card: [], ...extra });
  const save = (mode, keys) => ({
    version: 1,
    keys: { ringmaster_brand_profile: { brand_name: "Edited", ...(mode && { mode }) }, ringmaster_week: 2, ...keys },
  });
  const verdict = { delta: 0, reasons: [], note: "" };
  const gmRecords = {
    "an owner file": { ringmaster_owner: { confidence: 60, lastWeek: 0, plans: {}, verdicts: [] } },
    "an owner's verdict on a show": { ringmaster_show_history: [show({ owner: verdict })] },
    "an owner's verdict on the last report": { ringmaster_last_show_report: show({ owner: verdict }) },
    "a show stamped GM": { ringmaster_show_history: [show({ owner: null, careerMode: "gm" })] },
    "a last report stamped GM": { ringmaster_last_show_report: show({ careerMode: "gm" }) },
  };
  for (const [label, keys] of Object.entries(gmRecords)) {
    // A deleted mode reads as Promoter, so it is no way round the check.
    for (const mode of ["booker", undefined])
      assert.throws(() => S.importPrototypeSave(save(mode, keys)), /General Manager career/, `${label}, mode ${mode}`);
    assert.doesNotThrow(() => S.validateSave(save("gm", keys)), label);
  }
  const promoter = { ringmaster_show_history: [show({ owner: null, careerMode: "booker" })] };
  assert.throws(() => S.importPrototypeSave(save("gm", promoter)), /Promoter career/);
  assert.throws(() => S.importPrototypeSave(save("gm", { ringmaster_show_history: [show({ careerMode: "owner" })] })), /Unknown career mode/);
  assert.equal(JSON.stringify([...data.entries()].sort()), before, "the working career is untouched");

  // Shows settled before the stamp existed still load in either mode.
  for (const mode of ["booker", "gm", undefined])
    for (const owner of [undefined, null])
      assert.doesNotThrow(() => S.validateSave(save(mode, { ringmaster_show_history: [show({ owner })] })));
  S.importPrototypeSave(save("booker", promoter));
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
  assert.equal(M.evaluateGoal(result(protect, 60, { dirty: true })).met, true);
  assert.equal(M.evaluateGoal(result(protect, 60, { protectedLoser: true })).met, true);
  assert.equal(M.evaluateGoal(result(protect, 50, { dirty: true })).met, false, "a protected finish needs a watchable match");
  assert.match(M.evaluateGoal(result(protect, 50, { dirty: true })).note, /look like an excuse/);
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

const bout = (a, b, winner, finish = "Clean pin") => ({
  type: "Match",
  name: `${a} vs ${b}`,
  participants: `${a}, ${b}`,
  winner,
  finish,
});
function inboxCareer(mode = "booker") {
  const kit = setup();
  kit.S.startCampaign({ ...profile, mode });
  // Quiet agents by default, so each test raises only the message it is about.
  kit.S.setRoster(kit.R.ensureContracts().map((w) => ({ ...w, momentum: 10 })));
  kit.show = (week, card, cash = 1000) =>
    kit.S.addShowHistoryEntry({ week, showName: `Week ${week}`, overall: 70, card, fallout: { cash } });
  kit.morale = (name) => kit.R.load().find((w) => w.name === name).morale;
  return kit;
}
test("a wrestler who loses twice in a row writes in, quoting both saved results; one loss raises nothing", () => {
  const { I, show } = inboxCareer();
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  assert.equal(I.afterShow(1).raised.length, 0);
  show(2, [bout("Kayla Stone", "J. Strike", "Kayla Stone", "Submission")]);
  const raised = I.afterShow(2).raised;
  assert.equal(raised.length, 1);
  const message = I.read()[0];
  assert.equal(message.from, "J. Strike");
  assert.equal(message.status, "open");
  assert.equal(JSON.stringify(message.evidence.map((e) => [e.week, e.text])), JSON.stringify([
      [2, "Lost to Kayla Stone in Kayla Stone vs J. Strike (Submission)."],
      [1, "Lost to Raven Blade in Raven Blade vs J. Strike (Clean pin)."],
    ]));
  assert.equal(I.afterShow(2).raised.length, 0, "running it again raises no duplicate");
});
test("a promised win is kept by the next saved result, and the reply and outcome stay on the record", () => {
  const { I, S, show, morale } = inboxCareer();
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  show(2, [bout("Kayla Stone", "J. Strike", "Kayla Stone")]);
  I.afterShow(2);
  S.advanceWeek();
  S.advanceWeek();
  const id = I.read()[0].id,
    before = morale("J. Strike");
  assert.equal(JSON.stringify(I.optionsFor(I.read()[0]).map((o) => o.commitment || "")), JSON.stringify(["win", "", ""]));
  I.answer(id, "promise");
  assert.equal(morale("J. Strike"), before + 3);
  assert.throws(() => I.answer(id, "dismiss"), /already been dealt with/);
  assert.equal(JSON.stringify(I.pendingCommitments().map((c) => [c.kind, c.about, c.byWeek])), JSON.stringify([["win", "J. Strike", 4]]));
  show(3, [bout("J. Strike", "Nova Vale", "J. Strike")]);
  assert.equal(I.afterShow(3).resolved.join(), id);
  const done = I.read().find((m) => m.id === id);
  assert.equal(done.commitment.status, "kept");
  assert.equal(morale("J. Strike"), before + 3 + 6);
  assert.match(done.record.map((r) => r.text).join(" | "), /You replied: Promise a win.*\| Promise kept on the Week 3 show/);
  assert.equal(I.pendingCommitments().length, 0);
});
test("a promise is broken only once its deadline passes, and costs morale once", () => {
  const { I, S, show, morale } = inboxCareer();
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  show(2, [bout("Kayla Stone", "J. Strike", "Kayla Stone")]);
  I.afterShow(2);
  S.advanceWeek();
  S.advanceWeek();
  const id = I.read()[0].id;
  I.answer(id, "promise");
  const promised = morale("J. Strike");
  show(3, [bout("Raven Blade", "Nova Vale", "Raven Blade")]);
  assert.equal(I.afterShow(3).resolved.length, 0);
  assert.equal(morale("J. Strike"), promised);
  show(4, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  assert.equal(I.afterShow(4).resolved.join(), id);
  assert.equal(I.read().find((m) => m.id === id).commitment.status, "broken");
  assert.equal(morale("J. Strike"), promised - 10);
  I.afterShow(4);
  assert.equal(morale("J. Strike"), promised - 10);
});
test("an unanswered message is marked ignored at the next show and costs morale", () => {
  const { I, show, morale } = inboxCareer();
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  show(2, [bout("Kayla Stone", "J. Strike", "Kayla Stone")]);
  I.afterShow(2);
  const before = morale("J. Strike");
  show(3, [bout("Raven Blade", "Kayla Stone", "Raven Blade")]);
  const result = I.afterShow(3);
  assert.equal(result.ignored.length, 1);
  assert.equal(I.read().find((m) => m.type === "streak").status, "ignored");
  assert.equal(morale("J. Strike"), before - 5);
  assert.equal(result.raised.some((id) => /streak-j-strike/.test(id)), false, "no repeat inside the quiet period");
});
test("an agent asks for dates only for a popular wrestler left off two shows; the promise is kept by any appearance", () => {
  const { I, S, R, show } = inboxCareer();
  const roster = R.load();
  roster.forEach((w) => (w.momentum = w.name === "Nova Vale" ? 80 : 10));
  S.setRoster(roster);
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  assert.equal(I.afterShow(1).raised.length, 0);
  show(2, [bout("J. Strike", "Raven Blade", "J. Strike")]);
  I.afterShow(2);
  const message = I.read()[0];
  assert.equal(message.type, "dates");
  assert.equal(message.from, "Nova Vale's agent");
  assert.match(message.evidence[0].text, /Not used on any of your 2 shows/);
  S.advanceWeek();
  S.advanceWeek();
  I.answer(message.id, "promise");
  show(3, [{ type: "Promo", name: "Nova speaks", participants: "Nova Vale" }]);
  I.afterShow(3);
  assert.equal(I.read().find((m) => m.id === message.id).commitment.status, "kept");
});
test("the owner asks a General Manager for a costed plan after a loss, never a Promoter; the outcome moves the budget", () => {
  const booker = inboxCareer("booker");
  booker.show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")], -3000);
  assert.equal(booker.I.afterShow(1).raised.length, 0);

  const { I, S, show } = inboxCareer("gm");
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")], -3000);
  I.afterShow(1);
  const message = I.read()[0];
  assert.equal(message.from, "The owner");
  assert.match(message.evidence[0].text, /The show lost \$3,000/);
  S.advanceWeek();
  I.answer(message.id, "promise");
  const cash = S.getCampaignState().cash;
  show(2, [bout("Raven Blade", "Kayla Stone", "Raven Blade")], 500);
  I.afterShow(2);
  assert.equal(S.getCampaignState().cash, cash + 5000);
  assert.equal(I.read().find((m) => m.id === message.id).commitment.status, "kept");
});
test("a General Manager can promise a match but not a win", () => {
  const { I, show } = inboxCareer("gm");
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  show(2, [bout("Kayla Stone", "J. Strike", "Kayla Stone")]);
  I.afterShow(2);
  const streak = I.read().find((m) => m.type === "streak");
  assert.equal(JSON.stringify(I.optionsFor(streak).map((o) => o.commitment || "")), JSON.stringify(["match", "", ""]));
});
test("the inbox travels with the save and is cleared by a new career", () => {
  const { I, S, show } = inboxCareer();
  show(1, [bout("Raven Blade", "J. Strike", "Raven Blade")]);
  show(2, [bout("Kayla Stone", "J. Strike", "Kayla Stone")]);
  I.afterShow(2);
  const save = S.exportPrototypeSave(),
    before = JSON.stringify(I.read());
  S.startCampaign(profile);
  assert.equal(I.read().length, 0);
  S.importPrototypeSave(save);
  assert.equal(JSON.stringify(I.read()), before);
});

function worldCareer() {
  const kit = setup();
  kit.S.startCampaign(profile);
  kit.clashWeek = [1, 2, 3, 4].find((w) => kit.C.dateFor(w).competing);
  kit.quietWeek = [1, 2, 3, 4].find((w) => !kit.C.dateFor(w).competing);
  return kit;
}
test("every rival runs its own show each week, and the same career and week always give the same result", () => {
  const { W, C, data } = worldCareer();
  const first = W.preview(1, 80);
  assert.equal(first.shows.length, C.RIVALS.length);
  for (const show of first.shows) {
    assert.ok(show.rating >= 30 && show.rating <= 98, show.name);
    assert.ok(Math.abs(show.popularity - show.popularityBefore) <= 1 + W.CLASH_SWING, show.name);
  }
  assert.equal(JSON.stringify(W.preview(1, 80)), JSON.stringify(first));
  assert.equal(data.has("ringmaster_world"), false, "a preview saves nothing");
  const other = setup();
  other.S.startCampaign({ ...profile, brand_name: "Somewhere Else" });
  assert.notEqual(JSON.stringify(other.W.read().rivals), JSON.stringify(W.read().rivals));
});
test("a career from before the rivals were renamed keeps them: same ids, popularity, wrestlers, dates and shows under the new names", () => {
  const { S, W, C, data } = setup();
  S.startCampaign({ brand_name: "Old Save Wrestling", show_name: "Old Save Live", mode: "booker", starting_cash: 500000 });
  const old = ["Beacon State Championship", "Black Hour Wrestling", "Lucha Obsidiana", "Kod\u014d Strong Pro"],
    now = ["American Wrestling Union", "Royal British Wrestling", "Lucha Nacional Mexicana", "Japan Ring Wrestling"];
  assert.deepEqual([...C.RIVALS], now);
  assert.deepEqual(old.map(C.rivalName), now);
  assert.equal(C.rivalName("Someone Else"), "Someone Else");
  // What the version with the old names drew for this brand.
  const world = W.read();
  assert.deepEqual([...world.rivals.map((r) => r.id)], ["beacon-state-championship", "black-hour-wrestling", "lucha-obsidiana", "kodo-strong-pro"]);
  assert.deepEqual([...world.rivals.map((r) => r.popularity)], [56, 52, 61, 71]);
  assert.deepEqual([...world.rivals.map((r) => r.roster[0])], ["RM100", "RM124", "RM148", "RM172"]);
  assert.deepEqual([...W.preview(1, 80).shows.map((s) => s.rating)], [69, 73, 76, 86]);
  assert.equal(C.dateFor(11).rival, "Royal British Wrestling");
  // A world saved with the old names in it.
  data.set("ringmaster_world", JSON.stringify({
    rivals: world.rivals.map((r, i) => ({ ...r, name: old[i], popularity: 60 + i, shows: 3 })),
    folded: [{ id: "black-hour-wrestling", name: old[1], week: 2 }],
  }));
  const loaded = W.read();
  assert.ok(loaded.rivals.every((r) => now.includes(r.name) && r.shows === 3));
  assert.equal(loaded.rivals.find((r) => r.id === "kodo-strong-pro").popularity, 63);
  assert.deepEqual([...W.folded().map((f) => f.name)], ["Royal British Wrestling"]);
  assert.notEqual(C.dateFor(11).rival, "Royal British Wrestling", "a company that closed runs no show");
  assert.equal(W.rival(old[3]).name, "Japan Ring Wrestling", "an old name still finds the company");
});
test("a clash night is won, lost or drawn on the two saved scores and moves popularity both ways; a quiet week moves nothing of yours", () => {
  const { W, C, clashWeek, quietWeek } = worldCareer();
  const rival = C.dateFor(clashWeek).rival,
    theirs = W.preview(clashWeek, 0).clash.rivalRating,
    drift = (score) => {
      const result = W.preview(clashWeek, score),
        show = result.shows.find((s) => s.name === rival);
      return [result.clash.outcome, result.popularity, show.popularity];
    };
  const [, , base] = drift(theirs);
  assert.equal(JSON.stringify(drift(theirs)), JSON.stringify(["drew", 0, base]));
  assert.equal(JSON.stringify(drift(theirs + 1)), JSON.stringify(["won", 2, base - 2]));
  assert.equal(JSON.stringify(drift(theirs - 1)), JSON.stringify(["lost", -2, base + 2]));
  assert.match(W.preview(clashWeek, theirs + 1).clash.note, new RegExp(`against ${rival}'s ${theirs}\\. You won the night and gained 2 popularity`));
  const quiet = W.preview(quietWeek, 99);
  assert.equal(quiet.clash, null);
  assert.equal(quiet.popularity, 0);
});
test("a week is saved once, updates each rival and the head-to-head record, and travels with the save", () => {
  const { W, S, clashWeek } = worldCareer();
  const expected = W.preview(clashWeek, 99);
  const saved = W.commit(clashWeek, 99);
  assert.equal(JSON.stringify(saved), JSON.stringify(expected));
  assert.equal(W.commit(clashWeek, 10), null, "a second settlement of the week changes nothing");
  assert.equal(JSON.stringify(W.record()), JSON.stringify({ wins: 1, losses: 0, draws: 0 }));
  for (const rival of W.read().rivals) {
    assert.equal(rival.shows, 1);
    assert.equal(rival.lastShow.week, clashWeek);
    assert.equal(rival.popularity, expected.shows.find((s) => s.id === rival.id).popularity);
  }
  const save = S.exportPrototypeSave(),
    before = JSON.stringify(W.read());
  S.startCampaign(profile);
  assert.equal(W.read().results.length, 0);
  assert.equal(W.read().rivals.every((r) => r.shows === 0), true);
  S.importPrototypeSave(save);
  assert.equal(JSON.stringify(W.read()), before);
});
test("the territory ranks every promotion, yours included, by popularity", () => {
  const { W, S, C } = worldCareer();
  S.setCampaignState({ popularity: 100 });
  let table = W.standings();
  assert.equal(table.length, C.RIVALS.length + 1);
  assert.equal(table[0].you, true);
  assert.equal(table.map((p) => p.rank).join(), "1,2,3,4,5");
  S.setCampaignState({ popularity: 0 });
  table = W.standings();
  assert.equal(table.at(-1).you, true);
  for (let i = 1; i < table.length; i++) assert.ok(table[i - 1].popularity >= table[i].popularity);
});

test("a weekly date can move venue and price before it runs; the special event keeps its arena; a run date is fixed", () => {
  const { S, C, data } = setup();
  S.startCampaign({ ...profile, starting_cash: 50000 });
  const before = C.dateFor(1);
  assert.equal([before.venueId, before.priceId, before.capacity, before.ticket, before.hire].join(), "home,standard,1200,20,6000");
  assert.equal(data.has("ringmaster_calendar"), false);
  const hall = C.setPlan(1, { venue: "hall", price: "value" });
  assert.equal([hall.venueId, hall.priceId, hall.capacity, hall.ticket, hall.hire].join(), "hall,value,600,14,2500");
  assert.equal(C.setPlan(1, { price: "premium" }).venueId, "hall", "changing the price keeps the venue");
  assert.equal(S.getCampaignState().cash, 50000, "nothing is charged until the show settles");
  assert.throws(() => C.setPlan(1, { venue: "moon" }), /venue on the list/);
  assert.throws(() => C.setPlan(1, { price: "free" }), /price on the list/);
  C.confirmSpecial(2);
  assert.throws(() => C.setPlan(2, { venue: "hall" }), /special event arena is already booked/);
  assert.equal(C.setPlan(2, { price: "premium" }).ticket, 49);
  assert.equal(C.dateFor(2).venueId, "special");
  S.addShowHistoryEntry({ week: 1, showName: "One", overall: 70 });
  S.advanceWeek();
  assert.throws(() => C.setPlan(1, { venue: "civic" }), /passed|already been run/);
});
test("demand follows price, capacity caps the crowd, and each option is costed before you choose", () => {
  const { S, C } = setup();
  S.startCampaign(profile);
  const quiet = [1, 2, 3, 4].find((w) => !C.dateFor(w).competing);
  const by = Object.fromEntries(C.options(quiet).map((o) => [`${o.venueId}/${o.priceId}`, o]));
  assert.equal(Object.keys(by).length, 9);
  const home = by["home/standard"];
  assert.equal(home.chosen, true);
  assert.equal(home.demand, 1315);
  assert.equal(home.attendance, 1200);
  assert.equal(home.turnedAway, 115);
  assert.equal(home.net, 1200 * 20 - 6000);
  assert.ok(by["home/value"].demand > home.demand && home.demand > by["home/premium"].demand);
  assert.equal(by["civic/standard"].attendance, 1315, "a bigger room lets everyone in");
  assert.equal(by["hall/standard"].attendance, 600);
  for (const o of Object.values(by)) {
    assert.equal(o.attendance, Math.min(o.capacity, o.demand));
    assert.equal(o.net, o.attendance * o.ticket - o.hire);
  }
  assert.ok(by["home/premium"].gate / by["home/premium"].attendance > home.gate / home.attendance);
  const p = C.projection(C.dateFor(quiet), S.getCampaignState());
  assert.equal(p.net, home.net, "the report charges exactly what the board showed");
});
test("a full house earns trust, a half-empty one costs it, and a bigger rival takes more of the crowd", () => {
  const { S, C, W } = setup();
  S.startCampaign(profile);
  const quiet = [1, 2, 3, 4].find((w) => !C.dateFor(w).competing),
    clash = [1, 2, 3, 4].find((w) => C.dateFor(w).competing),
    campaign = S.getCampaignState();
  const full = C.crowdEffect(C.dateFor(quiet), C.projection(C.dateFor(quiet), campaign));
  assert.equal(full.fanTrust, 1);
  assert.match(full.note, /home arena was full and about 115 more wanted tickets/);
  const big = C.setPlan(quiet, { venue: "civic", price: "premium" });
  const empty = C.crowdEffect(big, C.projection(big, campaign));
  assert.equal(empty.fanTrust, -1);
  assert.match(empty.note, /civic centre was less than half full/);
  const middling = C.setPlan(quiet, { venue: "civic", price: "standard" });
  assert.equal(C.crowdEffect(middling, C.projection(middling, campaign)).fanTrust, 0);

  const rival = W.rival(C.dateFor(clash).rival);
  const pullAt = (popularity) => C.projection(C.dateFor(clash), { ...campaign, popularity }).rivalPull;
  assert.equal(pullAt(rival.popularity), 0.25);
  assert.ok(pullAt(rival.popularity - 20) > 0.25 && pullAt(rival.popularity - 20) <= 0.4);
  assert.ok(pullAt(rival.popularity + 20) < 0.25 && pullAt(rival.popularity + 20) >= 0.1);
  assert.match(C.describe(C.dateFor(clash), C.projection(C.dateFor(clash), campaign)), /took \d+% of the crowd/);
});

test("every wrestler has one permanent ID: founders by name, signings by their directory record, strangers none", () => {
  const { S, R, T } = setup();
  S.startCampaign(profile);
  assert.equal(S.getRoster().some((w) => w.id), false, "a save from before IDs");
  const roster = R.ensureContracts();
  assert.equal(roster.map((w) => w.id).join(), "RM001,RM002,RM003,RM004,RM005,RM006,RM007,RM008");
  assert.equal(S.getRoster()[0].id, "RM001", "the ID is written into the save");
  assert.equal(T.idOf({ name: "Anyone", castingId: "RM412" }), "RM412");
  assert.equal(T.idOf({ name: "Renamed Founder", id: "RM005" }), "RM005");
  assert.equal(T.idOf({ name: "Total Stranger" }), "");
  assert.equal(T.idOf({ name: "Forged", id: "RM9999" }), "");
  assert.equal(T.resolve("j. strike", roster), "RM005");
  assert.equal(JSON.stringify(T.portrait("RM001")), JSON.stringify({ sheet: "../assets/scouting/page-0.webp", position: "0% 0%" }));
  assert.equal(JSON.stringify(T.portrait("RM1000")), JSON.stringify({ sheet: "../assets/scouting/page-9.webp", position: "100% 100%" }));
  assert.equal(T.portrait("nobody"), null);
  assert.equal(T.portraitStyle(""), "");
});
test("a saved result follows the wrestler's ID, not the name they had that night", () => {
  const { S, R, I } = setup();
  S.startCampaign(profile);
  R.ensureContracts();
  S.addShowHistoryEntry({
    week: 1,
    overall: 70,
    card: [{ type: "Match", name: "Opener", participants: "Raven Blade vs. J. Strike", participantIds: ["RM001", "RM005"], winner: "Raven Blade", winnerId: "RM001", finish: "Clean Pinfall" }],
  });
  S.setRoster(S.getRoster().map((w) => (w.id === "RM005" ? { ...w, name: "Jay Strike" } : w)));
  const seen = I.appearances("Jay Strike");
  assert.equal(seen.length, 1);
  assert.equal(seen[0].result, "loss");
  assert.equal(I.appearances("Raven Blade")[0].result, "win");
  assert.equal(I.appearances("Nova Vale").length, 0);
});
test("each rival opens with its own 24 wrestlers from the pool: no founders, no overlap, fixed by the career", () => {
  const { W, T } = worldCareer();
  const rosters = W.read().rivals.map((r) => r.roster),
    all = rosters.flat();
  assert.equal(rosters.every((r) => r.length === 24), true);
  assert.equal(new Set(all).size, 96);
  assert.equal(all.every((id) => T.numberOf(id) > 8 && T.numberOf(id) <= 208), true, "only the featured group");
  assert.equal(JSON.stringify(W.read().rivals.map((r) => r.roster)), JSON.stringify(rosters));
  const other = setup();
  other.S.startCampaign({ ...profile, brand_name: "Somewhere Else" });
  assert.notEqual(JSON.stringify(other.W.read().rivals.map((r) => r.roster)), JSON.stringify(rosters));
  assert.equal(W.employer(rosters[2][5]).id, W.read().rivals[2].id);
  assert.equal(W.employer("RM001"), null);
});
test("rival main events are between their own wrestlers and build the records scouting reads", () => {
  const { W } = worldCareer();
  for (let week = 1; week <= 6; week++) {
    const result = W.commit(week, 70);
    for (const show of result.shows) {
      const roster = W.read().rivals.find((r) => r.id === show.id).roster;
      assert.ok(roster.includes(show.mainEvent.winner) && roster.includes(show.mainEvent.loser), `${show.name} week ${week}`);
      assert.notEqual(show.mainEvent.winner, show.mainEvent.loser);
    }
  }
  const world = W.read(),
    totals = Object.values(world.records).reduce((t, r) => [t[0] + r.wins, t[1] + r.losses], [0, 0]);
  assert.equal(totals.join(), "24,24", "six weeks, four rivals, one winner and one loser each");
  const winner = world.results[0].shows[0].mainEvent.winner;
  assert.ok(W.recordOf(winner).wins >= 1);
  assert.equal(JSON.stringify(W.recordOf("RM001")), JSON.stringify({ wins: 0, losses: 0 }));
});
test("a wrestler you buy out leaves their rival for good and keeps their record", () => {
  const { W, S } = worldCareer();
  W.commit(1, 70);
  const show = W.read().results[0].shows[0],
    star = show.mainEvent.winner;
  assert.equal(W.release(star), true);
  assert.equal(W.release(star), false, "they can only leave once");
  assert.equal(W.release("RM001"), false);
  assert.equal(W.employer(star), null);
  assert.equal(W.read().rivals.find((r) => r.id === show.id).roster.length, 23);
  assert.equal(W.recordOf(star).wins, 1);
  for (let week = 2; week <= 12; week++) {
    const mine = W.commit(week, 70).shows.find((s) => s.id === show.id).mainEvent;
    assert.ok(mine.winner !== star && mine.loser !== star, `week ${week}`);
  }
  const save = S.exportPrototypeSave();
  S.startCampaign(profile);
  assert.equal(W.employer(star).id, show.id, "a new career starts from the opening rosters");
  S.importPrototypeSave(save);
  assert.equal(W.employer(star), null);
});

function sponsorKit() {
  const kit = setup();
  kit.context.window.RingmasterState.startCampaign(profile);
  return kit;
}
test("the sponsor list is invented, unique and tiered by how popular you are", () => {
  const { P, S } = sponsorKit();
  assert.equal(P.SPONSORS.length, 100);
  assert.equal(new Set(P.SPONSORS.map((s) => s.id)).size, 100);
  assert.equal(new Set(P.SPONSORS.map((s) => s.name)).size, 100);
  for (const s of P.SPONSORS) assert.ok(s.name && s.category && s.tagline && s.fee > 0 && /^#[0-9a-f]{6}$/.test(s.colour), s.id);
  assert.equal(P.available(0).every((s) => s.tier === 1), true);
  assert.ok(P.available(0).length >= 15);
  assert.equal(P.available(60).some((s) => s.tier === 2), true);
  assert.equal(P.available(60).some((s) => s.tier === 3), false);
  assert.equal(P.available(75).length, 100);
  assert.equal(P.available().length, P.available(S.getCampaignState().popularity).length);
});
test("a card can carry two segment sponsors, each brand once, and only brands that will work with you", () => {
  const { P } = sponsorKit();
  const seg = (name, sponsorId) => ({ type: "Match", name, participants: "A vs. B", sponsorId });
  assert.equal(P.bookingProblems([seg("One", "big-ottos"), seg("Two", "copperline"), seg("Three", "")], "northgate", 50).length, 0);
  assert.match(P.bookingProblems([seg("One", "big-ottos"), seg("Two", "copperline"), seg("Three", "northgate")], "", 50).join(" "), /Only 2 segments can be sponsored/);
  assert.match(P.bookingProblems([seg("One", "big-ottos"), seg("Two", "big-ottos")], "", 50).join(" "), /Big Otto's Burgers is on this show more than once/);
  assert.match(P.bookingProblems([seg("One", "big-ottos")], "big-ottos", 50).join(" "), /more than once/);
  assert.match(P.bookingProblems([seg("One", "meridian")], "", 50).join(" "), /Meridian Motors will not sponsor a promotion with popularity under 75/);
  assert.match(P.bookingProblems([seg("One", "made-up")], "", 50).join(" "), /not on the list/);
  assert.match(P.bookingProblems([], "comet", 50).join(" "), /Comet Streaming will not put its name on your ring yet/);
});
test("sponsors pay at settlement by the crowd that came and what happened in their segment", () => {
  const { P } = sponsorKit();
  const card = [
    { type: "Match", name: "Opener", participants: "A vs. B", finish: "Clean Pinfall", sponsorId: "copperline" },
    { type: "Match", name: "Main Event", participants: "C vs. D", finish: "Dirty Pinfall", sponsorId: "big-ottos" },
    { type: "Promo", name: "Talk", participants: "E" },
  ];
  const plain = P.settle(card, [{ index: 0, score: 70 }, { index: 1, score: 95 }, { index: 2, score: 60 }], 1200, "");
  assert.equal(plain.lines.length, 2);
  assert.equal(plain.lines[0].amount, 1100, "the base fee at a full home arena");
  assert.equal(plain.lines[1].amount, 450, "a family brand pays half for a dirty finish, whatever it scored");
  assert.match(plain.lines[1].note, /family brand does not want its name on a dirty finish/);
  assert.equal(plain.total, 1550);
  assert.equal(plain.fanTrust, 0);

  const hot = P.settle(card, [{ index: 0, score: 80 }, { index: 1, score: 95 }], 1200, "");
  assert.equal(hot.lines[0].amount, 1375, "a quarter more for a segment that scored 80");
  assert.equal(P.settle(card, [{ index: 0, score: 70 }], 600, "").lines[0].amount, 550, "half the crowd, half the fee");
  assert.equal(P.settle(card, [{ index: 0, score: 70 }], 100, "").lines[0].amount, 550, "never under half");
  assert.equal(P.settle(card, [{ index: 0, score: 70 }], 9000, "").lines[0].amount, 2750, "never over two and a half times");

  const sold = P.settle(card, [{ index: 0, score: 70 }, { index: 1, score: 70 }], 1200, "northgate");
  assert.equal(sold.lines.length, 3);
  assert.equal(sold.lines[2].placement, "ring");
  assert.equal(sold.lines[2].amount, 2000, "the ring pays double");
  assert.equal(sold.fanTrust, -1);
  assert.match(sold.note, /felt like an advert/);

  const cage = [{ type: "Match", name: "Cage", participants: "A vs. B", matchType: "Cage Match", finish: "Clean Pinfall" }];
  assert.equal(P.settle(cage, [{ index: 0, score: 90 }], 1200, "sudsworth").lines[0].amount, 850, "a family brand on the ring pays half after a cage match");
  assert.equal(P.settle(cage, [{ index: 0, score: 90 }], 1200, "steelbrook").lines[0].amount, 2200);
  assert.equal(P.quote(P.byId("copperline"), 1200), 1100);
  assert.equal(P.quote(P.byId("copperline"), 1200, "ring"), 2200);
});
test("the ring deal is set per date, costs nothing until settlement, travels with the save and locks once the date has run", () => {
  const { P, S } = sponsorKit();
  assert.equal(P.ringFor(1), null);
  assert.equal(P.setRing(1, "copperline").name, "Copperline Tools");
  assert.equal(P.ringFor(2), null);
  assert.throws(() => P.setRing(1, "nobody"), /sponsor on the list/);
  S.setCampaignState({ popularity: 10 });
  assert.throws(() => P.setRing(1, "meridian"), /will not work with a promotion your size yet/);
  const save = S.exportPrototypeSave();
  S.startCampaign(profile);
  assert.equal(P.ringFor(1), null, "a new career has no deals");
  S.importPrototypeSave(save);
  assert.equal(P.ringFor(1).id, "copperline");
  assert.equal(P.setRing(1, ""), null);
  S.addShowHistoryEntry({ week: 1, overall: 70 });
  S.advanceWeek();
  assert.throws(() => P.setRing(1, "copperline"), /already been run/);
});
test("the broadcast card names both sides, the kind of match, the stake and the sponsor", () => {
  const { B, R, P } = sponsorKit();
  const roster = R.ensureContracts();
  assert.equal(JSON.stringify(B.sides("Raven Blade & Kayla Stone vs. J. Strike")), JSON.stringify([["Raven Blade", "Kayla Stone"], ["J. Strike"]]));
  const html = B.matchCard(
    { type: "Match", participants: "Raven Blade vs. J. Strike", matchType: "Cage Match", titleMatch: true, titleName: "RQ World Championship" },
    roster,
    P.byId("ironjaw"),
  );
  assert.match(html, /data-talent="RM001"[\s\S]*Raven Blade[\s\S]*VS[\s\S]*data-talent="RM005"[\s\S]*J\. Strike/);
  assert.match(html, /Cage Match/);
  assert.match(html, /RQ World Championship/);
  assert.match(html, /Presented by<\/span> <b>Ironjaw Energy<\/b> <i>Bite down\. Power up\.<\/i>/);
  assert.match(html, /page-0\.webp/);
  assert.equal(B.matchCard({ type: "Promo", participants: "Raven Blade" }, roster), "");
  assert.equal(B.matchCard({ type: "Match", participants: "Raven Blade" }, roster), "");
  assert.match(B.matchCard({ type: "Match", participants: "<b>X</b> vs. Nobody Known" }, roster), /&lt;b&gt;X&lt;\/b&gt;/);
});

test("a wrestler with a photo of their own uses it everywhere; everyone else keeps their directory portrait", () => {
  const { T, B, R, S, context } = setup();
  S.startCampaign(profile);
  const roster = R.ensureContracts();
  assert.equal(T.hasPhoto("RM005"), false, "no list, no photos");
  context.window.RingmasterTalentPhotos = ["RM005"];
  assert.equal(T.hasPhoto("RM005"), true);
  assert.equal(T.portraitStyle("RM005"), "background-image:url(../assets/portraits/talent/RM005.webp);background-position:center top;background-size:cover");
  assert.match(T.portraitStyle("RM001"), /page-0\.webp\);background-position:0% 0%$/);
  const card = B.matchCard({ type: "Match", participants: "Raven Blade vs. J. Strike" }, roster);
  assert.match(card, /portraits\/talent\/RM005\.webp/);
  assert.match(card, /scouting\/page-0\.webp/);
  context.window.RingmasterTalentPhotos = ["RM9999", "junk"];
  assert.equal(T.portraitStyle("RM9999"), "");
});

test("who is booked changes the score: tired or unhappy wrestlers cost a match, stars and momentum lift it", () => {
  const { M } = setup();
  const match = { type: "Match", name: "Main", participants: "Ace vs. Bolt", mins: 12, finish: "Clean pin", winner: "Ace" };
  const person = (name, extra = {}) => ({ name, popularity: 60, momentum: 50, morale: 60, fatigue: 10, ...extra });
  const scoreWith = (roster) => M.scoreCard([match], roster ? { roster } : {})[0];
  const plain = scoreWith(null);
  assert.equal(plain.performerEffect.score, 0, "no roster, no effect");
  assert.equal(scoreWith([person("Ace"), person("Bolt")]).score, plain.score, "an average pair changes nothing");
  assert.equal(scoreWith([person("Someone Else")]).score, plain.score, "unknown names add nothing");

  const worn = scoreWith([person("Ace", { fatigue: 70 }), person("Bolt", { fatigue: 45 })]);
  assert.equal(worn.performerEffect.condition, -4);
  assert.equal(worn.score, plain.score - 4);
  assert.match(worn.performerEffect.notes.join(" "), /Ace worked worn down/);

  const unhappy = scoreWith([person("Ace", { morale: 40 }), person("Bolt")]);
  assert.equal(unhappy.score, plain.score - 2);

  const stars = scoreWith([person("Ace", { popularity: 85, momentum: 75, morale: 80 }), person("Bolt", { popularity: 80, momentum: 70, morale: 78 })]);
  assert.equal(stars.performerEffect.star, 5);
  assert.equal(stars.performerEffect.momentum, 2);
  assert.equal(stars.performerEffect.condition, 2);
  assert.equal(stars.score, Math.min(99, plain.score + 9));

  const promo = M.performerEffect({ type: "Promo", participants: "Ace" }, [person("Ace", { fatigue: 90, morale: 30 })]);
  assert.equal(promo.condition, 0, "fitness and mood only count in matches");
  const wreck = M.performerEffect({ type: "Match", participants: "A vs. B vs. C vs. D" }, ["A", "B", "C", "D"].map((n) => person(n, { fatigue: 80, morale: 40 })));
  assert.equal(wreck.condition, -10, "the cost is capped");
});

test("running costs and merchandise are quoted per show, and a weak show sells less", () => {
  const { S, F } = setup();
  S.startCampaign({ ...profile, starting_cash: 100000 });
  assert.equal(S.getCampaignState().cash, 100000);
  const steady = F.preview({ special: false }, 1200, 70);
  assert.equal(steady.runningCosts, 12000);
  assert.equal(steady.merchandise, 3600);
  assert.equal(steady.interest, 0);
  assert.equal(steady.net, -8400);
  assert.equal(F.preview({ special: false }, 1200, 80).merchandise, 7200);
  assert.equal(F.preview({ special: false }, 1200, 50).merchandise, 1200);
  assert.equal(F.preview({ special: true }, 3000, 80).runningCosts, 24000);
  assert.equal(F.preview({ special: false }, 1200).merchandise, 3600, "the board quotes a steady show");
  assert.equal(steady.notes.length, 2);
});

test("cash can go below zero, the overdraft charges interest, and four shows in the red end the career", () => {
  const { S, F } = setup();
  S.startCampaign({ ...profile, starting_cash: 5000 });
  assert.equal(F.status().code, "solvent");
  S.applyFallout({ cash: -25000 });
  assert.equal(S.getCampaignState().cash, -20000, "the loss is no longer forgiven at zero");
  assert.equal(F.commit().code, "overdrawn");
  assert.equal(F.interest(-20000), 1000);
  const quoted = F.preview({ special: false }, 1000, 60);
  assert.equal(quoted.interest, 1000);
  assert.match(quoted.notes[2], /Overdraft interest: \$1,000 on a balance of -\$20,000/);
  assert.match(F.status().note, /End 3 more shows in the red/);
  assert.equal(F.bookingProblems().length, 0);
  F.commit();
  F.commit();
  assert.match(F.status().note, /End 1 more show in the red/);
  S.applyFallout({ cash: 30000 });
  assert.equal(F.commit().code, "solvent", "one show back in the black clears the count");
  assert.equal(F.read().weeksInRed, 0);
  S.applyFallout({ cash: -40000 });
  for (let i = 0; i < 4; i++) F.commit();
  assert.equal(F.status().code, "insolvent");
  assert.match(F.bookingProblems()[0], /This career is over/);
  S.startCampaign({ ...profile, starting_cash: 5000 });
  assert.equal(F.read().weeksInRed, 0, "a new career starts with a clean record");
});

test("harder goals: a build needs a worthy opponent, an ending needs a hot feud, and each goal carries stakes", () => {
  const { M } = setup();
  const roster = [
    { name: "Star", popularity: 80, momentum: 60 },
    { name: "Peer", popularity: 72 },
    { name: "Nobody", popularity: 40 },
  ];
  const seg = (extra) => ({ type: "Match", name: "M", participants: "Star vs. Peer", winner: "Star", finish: "Clean pin", ...extra });
  const judge = (segment, score, context, finish = {}) => M.evaluateGoal({ index: 0, score, segment, finishEffect: finish }, context);

  const worthy = judge(seg({ goal: "build", goalTarget: "Star" }), 70, { roster });
  assert.equal(worthy.met, true);
  assert.equal(JSON.stringify([worthy.stakes.wrestler, worthy.stakes.momentum, worthy.stakes.popularity]), JSON.stringify(["Star", 4, 2]));
  const squash = judge(seg({ goal: "build", goalTarget: "Star", participants: "Star vs. Nobody" }), 90, { roster });
  assert.equal(squash.met, false);
  assert.match(squash.note, /popularity 40/);
  assert.equal(squash.stakes.momentum, -3);
  assert.equal(judge(seg({ goal: "build", goalTarget: "Star", participants: "Star vs. Nobody" }), 90, {}).met, true, "without a roster the old rule applies");

  const lost = judge(seg({ goal: "protect", goalTarget: "Peer" }), 62, { roster });
  assert.equal(lost.met, false);
  assert.equal(JSON.stringify([lost.stakes.wrestler, lost.stakes.momentum, lost.stakes.morale]), JSON.stringify(["Peer", -4, -3]));

  const storylines = [{ id: "hot", name: "Hot Feud", heat: 80 }, { id: "cold", name: "Cold Feud", heat: 30 }];
  const ending = judge(seg({ goal: "end", storylineId: "hot", storylineName: "Hot Feud" }), 75, { storylines });
  assert.equal(ending.met, true);
  assert.equal(JSON.stringify([ending.stakes.cash, ending.stakes.companyPopularity, ending.stakes.wrestler]), JSON.stringify([12000, 2, ""]));
  const flat = judge(seg({ goal: "end", storylineId: "cold", storylineName: "Cold Feud" }), 90, { storylines });
  assert.equal(flat.met, false);
  assert.match(flat.note, /heat 30/);
  assert.equal(flat.stakes.fanTrust, -3);

  const outlook = M.goalOutlook(seg({ goal: "build", goalTarget: "Star", participants: "Star vs. Nobody", winner: "Nobody" }), { roster });
  assert.equal(outlook.warnings.length, 2);
  assert.match(outlook.warnings[0], /Book someone at 70 or higher/);
  assert.match(outlook.warnings[1], /Nobody is booked to win/);
  assert.equal(M.goalOutlook(seg({ goal: "end", storylineId: "cold" }), { storylines }).warnings.length, 1);
  assert.equal(M.goalOutlook(seg({ goal: "build", goalTarget: "Star" }), { roster }).warnings.length, 0);
  assert.equal(M.goalOutlook({ type: "Promo", goal: "build" }, {}), null);
});

test("a promotion in trouble can borrow, cut wages or release a wrestler, and each costs something", () => {
  const { S, F, R } = setup();
  S.startCampaign({ ...profile, starting_cash: 100000 });
  R.ensureContracts();
  assert.equal(F.loanOffer().available, false, "the bank does not lend to a healthy promotion");
  assert.match(F.wageCutOffer().reason, /less than \$25,000/);
  S.setCampaignState({ ...S.getCampaignState(), cash: -10000 });

  const loan = F.takeLoan();
  assert.equal(S.getCampaignState().cash, 40000);
  assert.equal(loan.balance, 60000);
  assert.throws(() => F.takeLoan(), /still owe \$60,000/);
  const quoted = F.preview({ special: false }, 1000, 60);
  assert.equal(quoted.loanPayment, 4000);
  assert.equal(quoted.net, 3000 - 12000 - 4000);
  assert.match(quoted.notes.join(" "), /Loan repayment: \$4,000 \(\$56,000 still owed after tonight\)/);
  F.commit();
  assert.equal(F.read().loan.balance, 56000, "one repayment per settled show");

  S.setCampaignState({ ...S.getCampaignState(), cash: 10000 });
  const payBefore = R.payroll().total, moraleBefore = S.getRoster().map((w) => w.morale);
  const saving = F.cutWages();
  assert.ok(saving > 0);
  assert.equal(R.payroll().total, payBefore - saving);
  assert.equal(JSON.stringify(S.getRoster().map((w) => w.morale)), JSON.stringify(moraleBefore.map((m) => Math.max(0, m - 10))));
  assert.match(F.wageCutOffer().reason, /will not accept another cut before Week 9/);

  const champion = F.releaseOffer("L. Cross");
  assert.equal(champion.available, false);
  assert.equal(F.releaseOffer("Raven Blade").available, false);
  const someone = S.getRoster().find((w) => w.name === "Kayla Stone");
  const offer = F.releaseOffer(someone.name);
  assert.equal(offer.available, true);
  const payAfterCut = R.payroll().total, cash = S.getCampaignState().cash;
  F.release(someone.name);
  assert.equal(S.getRoster().some((w) => w.name === someone.name), false);
  assert.equal(S.getCampaignState().cash, cash - offer.severance);
  assert.equal(R.payroll().total, payAfterCut - offer.saving);
  assert.equal(F.read().released[0].name, someone.name);
});

test("a champion cannot be released, and a closed career offers no rescue", () => {
  const { S, F, R } = setup();
  S.startCampaign({ ...profile, starting_cash: 1000 });
  R.ensureContracts();
  S.writeJson(S.STORAGE_KEYS.titles, [{ name: "Test Title", champion: "Raven Blade" }]);
  assert.match(F.releaseOffer("Raven Blade").reason, /holds the Test Title/);
  S.writeJson(S.STORAGE_KEYS.finance, { weeksInRed: 4 });
  assert.equal(F.status().code, "insolvent");
  assert.equal(F.loanOffer().available, false);
  assert.equal(F.wageCutOffer().available, false);
});

test("an overdrawn career survives export and import", () => {
  const { S, F } = setup();
  S.startCampaign({ ...profile, starting_cash: 1000 });
  S.applyFallout({ cash: -31000 });
  F.commit();
  const save = S.exportPrototypeSave();
  S.startCampaign({ ...profile, starting_cash: 99999 });
  S.importPrototypeSave(save);
  assert.equal(S.getCampaignState().cash, -30000);
  assert.equal(F.read().weeksInRed, 1);
});

test("a save from before contracts, IDs, rivals, sponsors and finance loads and can book a show", () => {
  const { S, R, F, W, P, C, M } = setup();
  const old = {
    version: 1,
    exportedAt: "2025-01-01T00:00:00.000Z",
    keys: {
      ringmaster_brand_profile: { brand_name: "Old Save Wrestling", show_name: "Old Save Live", mode: "booker", starting_cash: 500000 },
      ringmaster_campaign_state: { cash: 480000, week: 3, popularity: 66, fanTrust: 70, morale: 71, storyClarity: 64 },
      ringmaster_week: 3,
      ringmaster_roster_state: [
        { name: "Raven Blade", role: "High-flying rebel", popularity: 64, morale: 70, fatigue: 18, momentum: 58, notes: [] },
        { name: "J. Strike", role: "Technician", popularity: 57, morale: 72, fatigue: 15, momentum: 52, notes: [] },
        { name: "Someone Custom", role: "Created wrestler", popularity: 50, morale: 60, fatigue: 0, momentum: 50 },
      ],
      ringmaster_show_history: [{ week: 2, overall: 70, fallout: { cash: 4000, notes: [] } }],
    },
  };
  S.importPrototypeSave(old);
  const roster = R.ensureContracts();
  assert.equal(roster.length, 3);
  assert.ok(roster.every((w) => w.contract && w.contract.weeksLeft > 0), "contracts are derived for old wrestlers");
  assert.equal(roster.find((w) => w.name === "Raven Blade").id, "RM001");
  assert.equal(F.read().weeksInRed, 0);
  assert.equal(F.read().loan, null);
  assert.equal(F.status().code, "solvent");
  assert.equal(W.standings().length, 5, "rivals are created for an old career");
  assert.equal(P.ringFor(3), null);
  const date = C.dateFor(3);
  assert.ok(C.projection(date, S.getCampaignState()).attendance > 0);
  const card = [{ type: "Match", name: "Opener", participants: "Raven Blade vs. J. Strike", winner: "Raven Blade", mins: 10, finish: "Clean Pinfall", matchType: "Singles Match" }];
  assert.equal(M.validateCard(card).length, 0);
  assert.equal(R.bookingProblems(card).length, 0);
  assert.ok(M.scoreCard(card, { roster })[0].score > 0);
});

test("gains slow near the top, running costs follow the building, and a solid show earns a little popularity", () => {
  const { M, F } = setup();
  assert.equal(M.dampGain(4, 70), 4);
  assert.equal(M.dampGain(4, 85), 2);
  assert.equal(M.dampGain(4, 95), 1);
  assert.equal(M.dampGain(1, 85), 0);
  assert.equal(M.dampGain(-5, 95), -5, "losses are never softened");
  assert.equal(F.runningCosts({ venueId: "hall" }), 3000);
  assert.equal(F.runningCosts({ venueId: "home" }), 12000);
  assert.equal(F.runningCosts({ venueId: "civic" }), 16000);
  assert.equal(F.runningCosts({ special: true, venueId: "special" }), 24000);
  assert.equal(M.buildFallout({ overall: 70 }).popularity, 1);
  assert.equal(M.buildFallout({ overall: 60 }).popularity, 0);
  assert.equal(M.buildFallout({ overall: 80 }).fanTrust, 3);
});

test("a season is twelve weeks and its finale draws a quarter more", () => {
  const { C } = setup();
  assert.equal(C.seasonOf(1), 1);
  assert.equal(C.seasonOf(12), 1);
  assert.equal(C.seasonOf(13), 2);
  assert.ok(C.isFinale(12) && C.isFinale(24) && !C.isFinale(11) && !C.isFinale(13));
  const weekly = C.dateFor(11), finale = C.dateFor(12);
  assert.equal(finale.finale, true);
  assert.equal(finale.season, 1);
  if (!weekly.special && !finale.special) assert.equal(finale.market, Math.round(weekly.market * C.FINALE_DRAW));
  assert.ok(C.options(12).every((o) => o.market === finale.market), "venue options carry the finale market");
});

test("a season is reviewed once, on its finale, with awards from the saved cards", () => {
  const { S, Z } = setup();
  S.startCampaign(profile);
  S.setRoster([
    { name: "Raven Blade", id: "RM001", popularity: 60, morale: 60 },
    { name: "J. Strike", id: "RM002", popularity: 50, morale: 60 },
    { name: "Mara Quinn", id: "RM003", popularity: 40, morale: 60 },
  ]);
  const start = Z.current();
  assert.equal(start.season, 1);
  assert.equal(start.late, false);
  assert.deepEqual(Z.current(), start, "the starting picture is not retaken");
  const match = (winner, loser, name) => ({ type: "Match", name, participants: `${winner} vs. ${loser}`, winner, finish: "Clean Pinfall" });
  for (let week = 1; week <= 12; week += 1)
    S.addShowHistoryEntry({
      id: `week-${week}`,
      week,
      showName: `Show ${week}`,
      overall: week === 12 ? 90 : 70,
      card: [match("Raven Blade", "J. Strike", "Opener"), { type: "Promo", name: "Words", participants: "—" }, match(week % 2 ? "Mara Quinn" : "Raven Blade", "J. Strike", "Main")],
      scores: [60, 50, week === 7 ? 95 : 70],
      fallout: { cash: 2000 },
      storyResults: [{ storylineName: "The long road", heatAfter: 60 + week }],
      titleResults: week === 6 ? [{ changed: true }] : [],
      world: week === 4 ? { clash: { outcome: "won" } } : week === 8 ? { clash: { outcome: "lost" } } : {},
    });
  const roster = S.getRoster();
  roster.find((w) => w.name === "Mara Quinn").popularity = 55;
  S.setRoster(roster);
  S.writeJson(S.STORAGE_KEYS.campaignState, { ...S.getCampaignState(), cash: start.cash + 24000, popularity: start.popularity + 6, fanTrust: start.fanTrust + 4 });

  assert.equal(Z.commit(11), null, "a review waits for the finale");
  const review = Z.commit(12);
  assert.ok(review);
  assert.equal(review.shows, 12);
  assert.equal(review.finale.overall, 90);
  assert.equal(review.average, Math.round(((11 * 70 + 90) / 12) * 10) / 10);
  assert.equal(review.parts.find((p) => p.id === "rating").value, Math.round(((11 * 70 + 180) / 13) * 10) / 10, "the finale counts twice");
  assert.equal(review.parts.find((p) => p.id === "money").value, 6);
  assert.equal(review.parts.find((p) => p.id === "rivals").value, 0);
  assert.equal(review.parts.find((p) => p.id === "fans").value, 3.2, "(6 popularity + 4 fan trust / 2) × 0.4");
  assert.equal(review.titleChanges, 1);
  assert.deepEqual({ ...review.record }, { won: 1, lost: 1, drew: 0 });
  const award = (id) => review.awards.find((a) => a.id === id);
  assert.equal(award("wrestler").name, "Raven Blade");
  assert.match(award("wrestler").detail, /^18 wins/);
  assert.equal(award("breakout").name, "Mara Quinn");
  assert.equal(award("match").detail.includes("Week 7, scored 95"), true);
  assert.equal(award("feud").name, "The long road");
  assert.equal(award("show").name, "Show 12");
  assert.equal(review.grade, review.score >= 85 ? "A" : review.score >= 77 ? "B" : review.score >= 70 ? "C" : review.score >= 62 ? "D" : "F");

  const morale = () => Object.fromEntries(S.getRoster().map((w) => [w.name, w.morale]));
  assert.deepEqual(morale(), { "Raven Blade": 65, "J. Strike": 60, "Mara Quinn": 65 });
  assert.equal(Z.commit(12), null, "a second settlement of the same finale does nothing");
  assert.deepEqual(morale(), { "Raven Blade": 65, "J. Strike": 60, "Mara Quinn": 65 }, "awards lift morale once");
  assert.equal(Z.reviews().length, 1);
  assert.equal(Z.reviewFor(1).grade, review.grade);

  S.setWeek(13);
  const next = Z.current();
  assert.equal(next.season, 2);
  assert.equal(next.late, undefined, "season two starts from the picture filed at the finale");
  assert.equal(next.roster.find((r) => r.name === "Mara Quinn").popularity, 55);
});

test("season cash result reconciles deposits, module purchases, show ledgers and financing without double counting", () => {
  const { S,C,F,Z,O,context }=setup();
  const I=context.window.RingmasterProductionInventory;
  S.startCampaign({ ...profile, mode:"gm", starting_cash:20000 });
  // Direct booking/purchases precede the first season/dashboard snapshot.
  C.confirmSpecial(4);
  assert.equal(S.getCampaignState().cash,10000);
  F.takeLoan();
  I.buy("ramp-lights");
  const started=Z.current();
  assert.equal(started.cash,20000,"opening bank was recorded before any direct-page expense");
  assert.equal(started.borrowedTotal,0);
  assert.equal(started.exactOpening,true);
  let progress=O.progress().objectives.find(o=>o.id==="money");
  assert.equal(progress.actual,-17200,"loan advances are excluded even before the first show");
  assert.equal(progress.met,false);
  // Show ledger includes any repayment actually made that night; this is
  // already cash paid, not a second deduction from the season.
  S.addShowHistoryEntry({week:1,overall:80,fallout:{cash:30000},card:[]});
  S.applyFallout({cash:30000});
  const review=Z.build(1,started), f=review.finances;
  assert.equal(f.openingCash,20000);
  assert.equal(f.closingCash,82800);
  assert.equal(f.showNet,30000);
  assert.equal(f.deposits,10000);
  assert.equal(f.loanAdvances,50000);
  assert.equal(f.otherCashMovement,-7200);
  assert.equal(f.cashChange,62800);
  assert.equal(f.cashChange,f.showNet-f.deposits+f.otherCashMovement+f.loanAdvances);
  assert.equal(f.result,12800);
  assert.equal(review.net,12800);
  assert.equal(O.progress().objectives.find(o=>o.id==="money").actual,12800);
  S.setWeek(12);
  const filed=Z.commit(12);
  const verdict=O.commit(12,{overall:80,net:30000},filed);
  assert.equal(verdict.verdict.objectives.find(o=>o.id==="money").actual,12800);
  S.setWeek(13);
  const next=Z.current();
  assert.equal(next.cash,82800);
  assert.equal(next.borrowedTotal,50000);
  assert.equal(Z.build(2,next).net,0,"no old financing or outlay leaks into next season");
});

test("legacy active openings and archived reviews keep explicit financial scope without retroactive grading", () => {
  const { S,Z }=setup();
  S.startCampaign({...profile,starting_cash:50000});
  const historical={season:1,net:12345,grade:"B",score:81,awards:[]};
  S.writeJson(S.STORAGE_KEYS.seasons,{reviews:[historical],started:{season:2,week:13,cash:50000,popularity:67,fanTrust:68,roster:[]}});
  S.setWeek(17);
  S.setCampaignState({cash:60000});
  const review=Z.build(2,Z.current());
  assert.equal(review.finances.basis,"legacy-cash-change");
  assert.equal(review.finances.loanAdvances,null);
  assert.equal(review.net,10000);
  assert.deepEqual(JSON.parse(JSON.stringify(Z.reviewFor(1))),historical);
  const older=S.exportPrototypeSave();
  delete older.keys[S.STORAGE_KEYS.seasons].started;
  S.importPrototypeSave(older);
  const start=Z.current();
  assert.equal(start.financeWeek,17);
  assert.equal(start.exactOpening,false);
  assert.equal(Z.build(2,start).net,0);
});

test("an older save that reaches a season midway counts it from then, and its review survives export and import", () => {
  const { S, Z } = setup();
  S.startCampaign(profile);
  S.setWeek(9);
  assert.equal(Z.current().late, true);
  S.addShowHistoryEntry({ id: "w12", week: 12, showName: "Finale", overall: 64, card: [], fallout: { cash: -8000 } });
  const review = Z.commit(12);
  assert.equal(review.late, true);
  assert.equal(review.shows, 1);
  assert.equal(review.awards.length, 1, "only the show award without scored matches");
  const saved = S.exportPrototypeSave();
  const other = setup();
  other.S.importPrototypeSave(saved);
  assert.equal(other.Z.reviewFor(1).score, review.score);
  assert.equal(other.Z.commit(12), null, "an imported finale is not reviewed again");
});

test("chemistry grows with good meetings, sours with flops, and wears out when booked two weeks running", () => {
  const { M } = setup();
  const match = { type: "Match", name: "Main", participants: "Raven Blade vs. J. Strike" };
  const show = (week, score, participants = "J. Strike vs. Raven Blade") => ({ week, card: [{ type: "Promo", participants: "—" }, { type: "Match", participants }], scores: [50, score] });
  assert.equal(M.chemistry(match, [], 5).score, 0, "a first meeting has no chemistry");
  const good = [show(1, 78), show(2, 74)];
  const c = M.chemistry(match, good, 6, "before");
  assert.equal(c.score, 2, "two good meetings in either order");
  assert.equal(c.meetings, 2);
  assert.match(c.notes[0], /met 2 times and click \(\+2\)/);
  assert.equal(M.chemistry(match, [show(1, 50), show(2, 40), show(3, 45)], 9).score, -2, "flops count down to the floor");
  assert.equal(M.chemistry(match, [show(1, 80), show(2, 80), show(3, 80), show(4, 80)], 9).score, 3, "capped at +3");
  const running = M.chemistry(match, [show(4, 80), show(5, 80)], 6, "before");
  assert.equal(running.overexposed, true);
  assert.equal(running.score, 2 - 3);
  assert.match(running.notes.join(" "), /last two weeks \(-3\)/);
  assert.equal(M.chemistry(match, [show(6, 80)], 6).score, 0, "tonight's own show does not count");
  assert.equal(M.chemistry({ ...match, type: "Promo" }, good, 6).score, 0);
  const scored = M.scoreCard([match], { history: good, week: 6 })[0],
    plain = M.scoreCard([match], {})[0];
  assert.equal(scored.score - plain.score, 2, "scoreCard adds exactly what the board quotes");
  assert.equal(scored.chemistryEffect.score, 2);
});

test("injuries are rare, quoted from the same chance the report rolls, and heal one show at a time", () => {
  const { S, M, R } = setup();
  const spread = new Array(100).fill(0);
  for (let i = 0; i < 20000; i += 1) spread[M.roll(`spread-${i}`)] += 1;
  assert.ok(Math.min(...spread) > 140 && Math.max(...spread) < 260, "the roll is close to uniform");
  S.startCampaign(profile);
  S.setRoster([
    { name: "Raven Blade", id: "RM001", popularity: 70, morale: 70, fatigue: 10 },
    { name: "J. Strike", id: "RM002", popularity: 60, morale: 70, fatigue: 70 },
    { name: "Kayla Stone", id: "RM003", popularity: 60, morale: 70, fatigue: 0 },
  ]);
  const roster = R.load(),
    singles = { type: "Match", name: "Opener", matchType: "Singles Match", participants: "Raven Blade vs. J. Strike", mins: 10 },
    ladder = { type: "Match", name: "Ladder", matchType: "Ladder Match", participants: "Raven Blade vs. J. Strike", mins: 25 };
  assert.equal(R.injuryChance(roster[0], singles).chance, 1);
  assert.equal(R.injuryChance(roster[1], singles).chance, 4, "worn down adds 3");
  const risky = R.injuryChance(roster[1], ladder);
  assert.equal(risky.chance, 1 + M.matchTypeEffect(ladder).injuryRisk + 3 + 1);
  assert.match(risky.reasons.join(", "), /Ladder Match \+\d+%, worn down \+3%, over 20 minutes \+1%/);
  assert.equal(R.injuryChance(roster[0], { type: "Promo", participants: "Raven Blade" }).chance, 0);

  // Find a week where the ladder match hurts someone, as the report would.
  let week = 1, hurt = [];
  while (!(hurt = R.injuriesFor([ladder], week, roster)).length) week += 1;
  assert.deepEqual(R.injuriesFor([ladder], week, roster), hurt, "the same week rolls the same injuries");
  assert.ok(hurt[0].weeksOut >= 2 && hurt[0].weeksOut <= 5, "a risky match keeps them out longer");
  const name = hurt[0].name;
  R.settleInjuries(hurt, week);
  const injured = () => R.load().find((w) => w.name === name);
  assert.equal(injured().injury.weeksOut, hurt[0].weeksOut);
  assert.equal(R.status(injured()).code, "injured");
  assert.equal(R.status(injured()).canWrestle, false);
  assert.equal(R.status(injured()).canAppear, true, "they can still talk");
  assert.match(R.bookingProblems([singles]).join(" "), new RegExp(`${name} is injured`));
  assert.equal(R.bookingProblems([{ type: "Promo", name: "Words", participants: name }]).length, 0);
  assert.ok(R.concerns().some((c) => c.includes(`${name} is injured`)));
  for (let left = hurt[0].weeksOut - 1; left >= 1; left -= 1) {
    R.settleInjuries([], week + hurt[0].weeksOut - left);
    assert.equal(injured().injury.weeksOut, left);
  }
  const back = R.settleInjuries([], week + 10);
  assert.deepEqual([...back.healed], [name]);
  assert.equal(injured().injury, undefined);
  assert.equal(R.status(injured()).canWrestle, true);
  assert.match(injured().notes.join(" "), /back from injury/);
});

test("ending a feud that is Payoff Ready pays half as much again", () => {
  const { M } = setup();
  const seg = { type: "Match", goal: "end", storylineId: "s1", storylineName: "Grudge", participants: "A vs. B", winner: "A", finish: "Clean Pinfall" };
  const hot = M.goalStakes(seg, true, { storylines: [{ id: "s1", heat: 80, status: "Hot" }] }),
    ready = M.goalStakes(seg, true, { storylines: [{ id: "s1", heat: 80, status: "Payoff Ready" }] });
  assert.equal(hot.cash, 12000);
  assert.equal(ready.cash, 18000);
  const judged = M.evaluateGoal({ segment: seg, score: 80, index: 2, finishEffect: {} }, { storylines: [{ id: "s1", heat: 80, status: "Payoff Ready" }] });
  assert.equal(judged.met, true);
  assert.equal(judged.storylineId, "s1", "the report can finish the story it names");
});

test("a TV deal is offered to a popular promotion, pays every show once, and three strikes end it", () => {
  const { S, V } = setup();
  S.startCampaign(profile);
  S.setCampaignState({ ...S.getCampaignState(), popularity: 77 });
  assert.match(V.offer().reason, /popularity 78 or more/);
  S.setCampaignState({ ...S.getCampaignState(), popularity: 81 });
  assert.match(V.offer().reason, /4 shows first/);
  for (let w = 1; w <= 4; w += 1) S.addShowHistoryEntry({ id: `w${w}`, week: w, overall: 70 });
  S.setWeek(5);
  const offer = V.offer();
  assert.equal(offer.available, true);
  assert.equal(offer.fee, V.feeFor(81));
  assert.equal(offer.fee, 5750, "$3,000 plus $250 for each point over 70, to the nearest $250");
  V.accept();
  assert.throws(() => V.accept(), /already on/);
  assert.equal(V.preview(4), null, "the deal starts with this week's show");
  const quoted = V.preview(5);
  assert.equal(quoted.fee, offer.fee);
  assert.equal(quoted.popularity, 0, "the board quotes the fee only");
  const good = V.preview(5, 72);
  assert.equal(good.strike, false);
  assert.equal(good.popularity, 1);
  assert.equal(V.read().deal.paid.length, 0, "preview writes nothing");
  assert.equal(V.commit(5, 72).fee, offer.fee);
  assert.equal(V.commit(5, 72), null, "a week is paid once");
  assert.equal(V.read().deal.shows, 1);
  assert.equal(V.commit(6, 55).strikes, 1);
  assert.equal(V.commit(7, 58).strikes, 2);
  const third = V.preview(8, 40);
  assert.equal(third.cancelled, true);
  assert.match(third.note, /cancelled the deal/);
  V.commit(8, 40);
  assert.equal(V.read().deal, null);
  assert.equal(V.read().past[0].cancelled, true);
  assert.equal(V.preview(9, 80), null);
  S.setWeek(10);
  assert.match(V.offer().reason, /talk again in Week 16/);
  S.setWeek(16);
  assert.equal(V.offer().available, true);
  const saved = S.exportPrototypeSave();
  const other = setup();
  other.S.importPrototypeSave(saved);
  assert.equal(other.V.read().past.length, 1, "the TV history survives export and import");
});

test("a TV deal that is kept runs its twelve shows and then ends", () => {
  const { S, V } = setup();
  S.startCampaign(profile);
  S.setCampaignState({ ...S.getCampaignState(), popularity: 80 });
  for (let w = 1; w <= 4; w += 1) S.addShowHistoryEntry({ id: `w${w}`, week: w, overall: 70 });
  S.setWeek(5);
  V.accept();
  for (let w = 5; w <= 15; w += 1) assert.equal(V.commit(w, 70).ends, false);
  const last = V.commit(16, 70);
  assert.equal(last.ends, true);
  assert.match(last.note, /last show of the deal/);
  assert.equal(V.read().past[0].shows, 12);
  assert.equal(V.read().past[0].cancelled, false);
});

test("sponsors remember their deals: delivering raises the fee, flops and halved payments lower it", () => {
  const { S, P } = setup();
  S.startCampaign(profile);
  S.setCampaignState({ ...S.getCampaignState(), popularity: 50 });
  const ironjaw = P.byId("ironjaw"), otto = P.byId("big-ottos");
  assert.deepEqual({ ...P.relationship("ironjaw") }, { level: 0, deals: 0, factor: 1, status: "new", label: "New" });
  const base = P.quote(ironjaw, 1200);
  const line = (sponsorId, outcome, index = 1) => ({ sponsorId, placement: "segment", index, amount: 1000, outcome, note: "" });
  const show = (week, lines, scores = [60, 82]) => ({ week, overall: 70, scores, card: [], sponsors: { lines } });
  S.addShowHistoryEntry(show(1, [line("ironjaw", "delivered"), line("big-ottos", "halved", 0)]));
  S.addShowHistoryEntry(show(2, [line("ironjaw", "delivered"), line("big-ottos", "flat", 0)]));
  S.addShowHistoryEntry(show(3, [line("ironjaw", "delivered")]));
  const warm = P.relationship("ironjaw");
  assert.equal(warm.level, 6);
  assert.equal(warm.status, "partner");
  assert.equal(warm.factor, 1.06);
  assert.equal(P.relationLabel(warm), "Partner +6%");
  assert.equal(P.quote(ironjaw, 1200), Math.round((ironjaw.fee * 1.06) / 50) * 50, "the fee carries the relationship");
  assert.equal(base, ironjaw.fee);
  assert.ok(P.available(50).some((x) => x.id === "ironjaw"), "a partner works with you below its tier's popularity");
  assert.equal(P.available(50, []).some((x) => x.id === "ironjaw"), false, "without the history it would not");
  const sour = P.relationship("big-ottos");
  assert.equal(sour.level, -5);
  assert.equal(sour.status, "pulled-out");
  assert.equal(P.available(90).some((x) => x.id === "big-ottos"), false);
  assert.match(P.bookingProblems([{ name: "Opener", sponsorId: "big-ottos" }]).join(" "), /pulled out/);
  assert.throws(() => P.setRing(4, "big-ottos"), /pulled out/);
  // Settlement records each deal's outcome for next time.
  const card = [{ name: "Opener", type: "Match", sponsorId: "ironjaw", participants: "A vs. B", finish: "Clean Pinfall" }, { name: "Main", type: "Match", sponsorId: "copperline", participants: "C vs. D", finish: "Clean Pinfall" }];
  const paid = P.settle(card, [{ index: 0, score: 85 }, { index: 1, score: 50 }], 1200);
  assert.equal(paid.lines.map((l) => l.outcome).join(","), "delivered,flat");
  assert.match(paid.lines[0].note, /partner \+6% on the fee/);
  assert.match(paid.lines[1].note, /scored 50 and they noticed/);
  // Older saved deals without an outcome are read from their note and scores.
  assert.equal(P.relationship("x", [{ sponsors: { lines: [{ sponsorId: "x", note: "who paid a quarter more" }, { sponsorId: "x", note: "who paid half" }, { sponsorId: "x", index: 0, note: "" }] }, scores: [40] }]).level, 2 - 3 - 2);
});

test("rivals court wrestlers whose deals are ending, sign them when the deal runs out, and leave champions alone", () => {
  const { S, W, R, T } = setup();
  S.startCampaign(profile);
  S.setRoster([
    { name: "Raven Blade", id: "RM001", popularity: 75, morale: 80, contract: { wage: 1500, weeksLeft: 1 } },
    { name: "J. Strike", id: "RM002", popularity: 50, morale: 40, contract: { wage: 1000, weeksLeft: 2 } },
    { name: "Kayla Stone", id: "RM003", popularity: 50, morale: 80, contract: { wage: 1000, weeksLeft: 1 } },
    { name: "L. Cross", id: "RM004", popularity: 85, morale: 50, contract: { wage: 2000, weeksLeft: 1 } },
  ]);
  S.writeJson(S.STORAGE_KEYS.titles, [{ id: "world", name: "World", champion: "L. Cross", status: "Active" }]);
  const top = W.strongest();
  const courted = W.courted();
  assert.deepEqual(courted.map((c) => c.name).join(","), "Raven Blade,J. Strike", "a star and an unhappy wrestler; not the happy one, not the champion");
  assert.ok(courted.every((c) => c.rivalName === top.name));
  assert.equal(courted.find((c) => c.name === "Raven Blade").leavesTonight, true);
  assert.equal(courted.find((c) => c.name === "J. Strike").leavesTonight, false);
  // Settlement: contracts tick, then those courted and now out of contract leave.
  const leaving = courted.filter((c) => c.leavesTonight);
  R.tickContracts();
  const gone = W.poach(leaving, 5);
  assert.equal(gone.length, 1);
  assert.equal(S.getRoster().some((w) => w.name === "Raven Blade"), false, "Raven Blade left");
  assert.ok(S.getRoster().some((w) => w.name === "Kayla Stone"), "an expired but uncourted wrestler stays, unsigned");
  assert.equal(W.employer("RM001").name, top.name, "and now works for the rival");
  assert.ok(W.rival(top.name).roster.includes("RM001"));
  assert.equal(W.poach(leaving, 5).length, 0, "poaching twice does nothing");
  // Bought back from the rival, they leave its roster again.
  assert.equal(W.release("RM001"), true);
  assert.equal(W.employer("RM001"), null);
});

test("a rival under water folds once, its wrestlers go free, and it runs no more dates", () => {
  const { S, W, C } = setup();
  S.startCampaign(profile);
  const world = W.read(), victim = world.rivals[0];
  S.writeJson(S.STORAGE_KEYS.world, { rivals: world.rivals.map(({ roster, ...r }) => (r.id === victim.id ? { ...r, popularity: 20 } : r)), results: [], record: world.record, records: {}, departed: [] });
  const freeAgent = W.rival(victim.name).roster[0];
  const preview = W.preview(3, 70);
  assert.equal(preview.folds.length, 1);
  assert.equal(preview.folds[0].name, victim.name);
  assert.equal(W.read().folded.length, 0, "preview writes nothing");
  W.commit(3, 70);
  assert.equal(W.read().folded.length, 1);
  assert.equal(W.rival(victim.name), null);
  assert.equal(W.employer(freeAgent), null, "its wrestlers are free agents");
  assert.equal(W.standings().some((r) => r.name === victim.name), false);
  const rivalsAfter = new Set();
  for (let week = 1; week <= 96; week += 1) if (C.dateFor(week).competing) rivalsAfter.add(C.dateFor(week).rival);
  assert.equal(rivalsAfter.has(victim.name), false, "the closed rival has no more dates");
  assert.ok(rivalsAfter.size >= 2, "the others still do");
  assert.equal(W.commit(3, 70), null, "a settled week is not run again");
});

test("the strongest rival counter-programs a special event and the head-to-head doubles", () => {
  const { S, W, C } = setup();
  S.startCampaign({ ...profile, starting_cash: 200000 });
  const top = W.strongest();
  S.setCampaignState({ ...S.getCampaignState(), popularity: top.popularity + 5 });
  assert.equal(C.counterRival(), top.name, "within 10 points, they answer");
  S.setCampaignState({ ...S.getCampaignState(), popularity: top.popularity + 11 });
  assert.equal(C.counterRival(), "", "too far behind to bother");
  S.setCampaignState({ ...S.getCampaignState(), popularity: top.popularity });
  const week = [1, 2, 3, 4].find((w) => !C.specialProblem(w));
  C.confirmSpecial(week);
  const date = C.dateFor(week);
  assert.equal(date.special, true);
  assert.equal(date.competing, true);
  assert.equal(date.counter, true);
  assert.equal(date.rival, top.name);
  const night = W.preview(week, 99);
  assert.equal(night.clash.counter, true);
  assert.equal(night.clash.popularity, W.CLASH_SWING * 2);
  assert.match(night.clash.note, /counter-programmed show/);
});

test("a Promoter has no owner: nothing is previewed, committed or saved", () => {
  const { S, O, data } = setup();
  S.startCampaign({ brand_name: "Own Shop", mode: "booker", starting_cash: 150000 });
  assert.equal(O.active(), false);
  assert.equal(O.plan(), null);
  assert.equal(O.progress(), null);
  assert.equal(O.preview(1, { overall: 30, net: -9000 }), null);
  assert.equal(O.commit(1, { overall: 30, net: -9000 }, null), null);
  assert.equal(O.dismissed(), null);
  assert.equal(O.bookingProblems().length, 0);
  assert.equal(data.has(S.STORAGE_KEYS.owner), false);
});

test("a GM's season objectives are set once, from where the season began, and do not move", () => {
  const { S, O } = setup();
  S.startCampaign({ brand_name: "Hired Hand", mode: "gm", starting_cash: 150000 });
  const pop = S.getCampaignState().popularity;
  const made = O.plan(1);
  assert.equal(made.objectives.map((o) => o.id).join(","), "grade,money,fans");
  assert.equal(made.objectives[0].target, "C");
  assert.equal(made.objectives[1].target, 0);
  assert.equal(made.objectives[2].target, pop + 3);
  S.setCampaignState({ ...S.getCampaignState(), popularity: pop + 10 });
  assert.equal(O.plan(1).objectives[2].target, pop + 3, "a later rise does not move the target");
  assert.equal(O.objectivesFor(3, { popularity: 95 })[0].target, "B");
  assert.equal(O.objectivesFor(3, { popularity: 95 })[1].target, 40000);
  assert.equal(O.objectivesFor(3, { popularity: 95 })[2].target, 95, "near the top the owner asks only to hold it");
  assert.equal(O.objectivesFor(2, { popularity: 89 })[2].target, 90);
});

test("each show moves the owner's confidence once, at settlement only", () => {
  const { S, O } = setup();
  S.startCampaign({ brand_name: "Hired Hand", mode: "gm", starting_cash: 150000 });
  const bad = O.preview(1, { overall: 50, net: -4000 });
  assert.equal(bad.delta, O.SHOW.loss + O.SHOW.poor);
  assert.equal(bad.before, O.START);
  assert.equal(O.read().confidence, O.START, "a preview changes nothing");
  assert.equal(O.commit(1, { overall: 50, net: -4000 }, null).night.after, O.START - 4);
  assert.equal(O.commit(1, { overall: 50, net: -4000 }, null), null, "the same week is not applied twice");
  assert.equal(O.preview(1, { overall: 50, net: -4000 }), null);
  assert.equal(O.read().confidence, O.START - 4);
  assert.equal(O.commit(2, { overall: 80, net: 5000 }, null).night.delta, O.SHOW.great);
  assert.equal(O.preview(3, { overall: 65, net: 100 }).delta, 0);
  assert.equal(O.read().confidence, O.START - 3);
});

test("the owner judges the season review: praise, a warning, and dismissal on a final warning", () => {
  const { S, O } = setup();
  S.startCampaign({ brand_name: "Hired Hand", mode: "gm", starting_cash: 150000 });
  const pop = S.getCampaignState().popularity;
  O.plan(1);
  const good = O.commit(12, { overall: 80, net: 6000 }, { season: 1, grade: "A", net: 30000, fans: { popularity: [pop, pop + 5] } });
  assert.equal(good.verdict.met, 3);
  assert.equal(good.verdict.change, 3 * O.REVIEW.met + O.REVIEW.grade.A);
  assert.equal(good.verdict.after, O.START + O.SHOW.great + 3 * O.REVIEW.met + O.REVIEW.grade.A);
  assert.equal(good.dismissed, null);
  assert.equal(O.verdict(1).met, 3);
  assert.equal(O.read().plans[2].objectives[1].target, 20000, "season two asks for a profit");

  const { S: S2, O: O2 } = setup();
  S2.startCampaign({ brand_name: "On Thin Ice", mode: "gm", starting_cash: 150000 });
  O2.plan(1);
  S2.writeJson(S2.STORAGE_KEYS.owner, { ...O2.read(), confidence: 50 });
  const warned = O2.commit(12, { overall: 70, net: 100 }, { season: 1, grade: "C", net: 100, fans: { popularity: [60, 58] } });
  assert.equal(warned.verdict.met, 2);
  assert.equal(warned.verdict.after, 50 + 2 * O2.REVIEW.met + O2.REVIEW.missed);
  assert.equal(warned.verdict.status.code, "satisfied");
  S2.writeJson(S2.STORAGE_KEYS.owner, { ...O2.read(), confidence: 40 });
  const fired = O2.commit(24, { overall: 58, net: -500 }, { season: 2, grade: "F", net: -20000, fans: { popularity: [58, 55] } });
  assert.equal(fired.verdict.met, 0);
  assert.equal(fired.verdict.fired, true);
  assert.equal(fired.dismissed.reason, "review");
  assert.equal(O2.dismissed().season, 2);
  assert.match(O2.bookingProblems()[0], /dismissed/);
  assert.equal(O2.commit(25, { overall: 90, net: 9000 }, null), null, "nothing moves after dismissal");
});

test("a show that leaves the owner's confidence at 10 or less ends the job at once", () => {
  const { S, O } = setup();
  S.startCampaign({ brand_name: "Last Chance", mode: "gm", starting_cash: 150000 });
  S.writeJson(S.STORAGE_KEYS.owner, { confidence: 13, lastWeek: 0 });
  const night = O.preview(5, { overall: 40, net: -8000 });
  assert.equal(night.fired, true);
  assert.equal(night.after, 9);
  const done = O.commit(5, { overall: 40, net: -8000 }, null);
  assert.equal(done.dismissed.reason, "show");
  assert.equal(O.dismissed().week, 5);
  assert.equal(O.status(9, null).code, "final");
});

test("the owner is part of the save and cleared by a new career", () => {
  const { S, O } = setup();
  S.startCampaign({ brand_name: "Hired Hand", mode: "gm", starting_cash: 150000 });
  O.commit(1, { overall: 40, net: -1000 }, null);
  const save = S.exportPrototypeSave();
  assert.ok(save.keys[S.STORAGE_KEYS.owner]);
  S.startCampaign({ brand_name: "Fresh Start", mode: "gm", starting_cash: 150000 });
  assert.equal(O.read().confidence, O.START);
  S.importPrototypeSave(save);
  assert.equal(O.read().confidence, O.START - 4);
});

test("commentary lines come from a fixed catalogue and fit the result", () => {
  const { Y } = setup();
  assert.equal(Y.line("announcer.entrance", { name: "Raven Blade" }), "Making their way to the ring: Raven Blade!");
  assert.equal(Y.line("announcer.entrance-champion", { name: "L. Cross", title: "RQ World Championship" }), "Making their way to the ring, the RQ World Championship champion: L. Cross!");
  assert.equal(Y.line("no.such.line"), "");
  assert.equal(Y.callFor(85, "A"), "call.great");
  assert.equal(Y.callFor(70, "A"), "call.solid");
  assert.equal(Y.callFor(40, "A"), "call.poor");
  assert.equal(Y.callFor(90, "—"), "call.draw");
  assert.equal(Y.closeFor(80), "close.hot");
  assert.equal(Y.closeFor(60), "close.steady");
  assert.equal(Y.closeFor(50), "close.cold");
  for (const text of Object.values(Y.LINES)) assert.ok(text.length < 90, "lines stay short enough to fit the playback");
  // Without a speech engine nothing is spoken, but the request is still logged.
  assert.equal(Y.say("call.great", { winner: "Kayla Stone" }), false);
  assert.equal(Y.log[0].text, "Kayla Stone wins it! What a match!");
  assert.equal(Y.log[0].muted, true);
});

test("an identical import changes the slot revision, ordinary reads and no-op writes do not", () => {
  const { S } = setup();
  S.startCampaign(profile);
  const before = S.getRevision();
  const save = S.exportPrototypeSave();
  S.setWeek(1);
  assert.equal(S.getRevision(), before);
  assert.equal(save.keys.ringmaster_slot_revision, undefined);
  S.importPrototypeSave(save);
  assert.notEqual(S.getRevision(), before);
});

test("bad save sections and conflicting weeks are rejected before any writes", () => {
  const { S, data } = setup();
  S.startCampaign(profile);
  const before = new Map(data);
  const k = S.STORAGE_KEYS;
  for (const [key, value] of [
    [k.week, 9],
    [k.rosterState, [{}]],
    [k.titles, [{ id: "world", champion: 5 }]],
    [k.storylines, [{ id: "feud" }, { id: "feud" }]],
    [k.rosterState, [{ name: "North" }, { name: "north " }]],
    [k.rosterState, [{ name: "One", id: "RM001" }, { name: "Two", id: "RM001" }]],
    [k.rosterState, [{ name: "North", contract: { weeksLeft: -1, wage: 50 } }]],
    [k.bookingCard, [{ type: "Match", participants: 123 }]],
    [k.showHistory, [{ week: 1, card: [null] }]],
  ]) {
    const save = S.exportPrototypeSave();
    save.keys[key] = value;
    assert.throws(() => S.importPrototypeSave(save));
    assert.deepEqual(data, before);
  }
  const old = S.exportPrototypeSave();
  delete old.keys[k.week];
  old.keys[k.campaignState].week = 8;
  S.importPrototypeSave(old);
  assert.equal(S.getWeek(), 8);
  S.setRoster([]);
  S.importPrototypeSave(S.exportPrototypeSave());
  assert.equal(S.getRoster().length, 0);
});

test("failure on the last write rolls back PPVs, loans, releases, renewals and inbox replies", () => {
  const { S, C, F, R, I, data, context } = setup();
  S.startCampaign({ ...profile, mode: "gm", starting_cash: 15000 });
  R.ensureContracts();
  S.writeJson(S.STORAGE_KEYS.inbox, { messages: [{ id: "m", type: "plan", week: 1, status: "open" }] });
  const before = new Map(data);
  const storage = context.window.localStorage, set = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === "ringmaster_slot_revision") throw Error("Storage is full");
    set(key, value);
  };
  for (const action of [
    () => C.confirmSpecial(1),
    () => F.takeLoan(),
    () => F.cutWages(),
    () => F.release("Kayla Stone"),
    () => R.renew("Kayla Stone"),
    () => I.answer("m", "decline"),
    () => S.setWeek(2),
    () => S.startCampaign({ ...profile, brand_name: "Second" }),
  ]) {
    assert.throws(action, /Storage is full/);
    assert.deepEqual(data, before);
    assert.ok(S.isCurrent());
  }
  storage.setItem = set;
  S.setCampaignState({ cash: -9500 });
  I.answer("m", "decline");
  assert.equal(S.getCampaignState().cash, -11500);
  assert.throws(() => I.answer("m", "decline"), /already/);
});

test("the special-event preview uses the confirmed arena, rival, price and deposit", () => {
  const { S, C, F } = setup();
  S.startCampaign({ ...profile, starting_cash: 150000 });
  C.setPlan(2, { price: "premium" });
  const before = S.getRevision();
  const date = C.previewSpecial(2);
  const preview = F.forecast(date, []);
  assert.equal(S.getRevision(), before);
  const confirmed = C.confirmSpecial(2);
  assert.deepEqual(date, confirmed);
  assert.deepEqual(F.forecast(confirmed, []), preview);
  assert.equal(S.getCampaignState().cash, 150000 - date.depositPaid);
});

test("production package fit follows the booked venue, not the presentation tier", () => {
  const { S, C } = setup();
  S.startCampaign({ ...profile, starting_cash: 150000 });
  const before = S.getRevision();
  const premium = { equipmentId: "equip_premium" };
  assert.match(C.equipmentProblem(C.dateFor(1), premium), /Home arena/i);
  assert.equal(C.equipmentProblem(C.dateFor(1), { equipment: { id: "equip_standard" } }), "");
  assert.equal(C.equipmentProblem(C.dateFor(1), null), "");
  assert.equal(S.getRevision(), before, "fit previews do not write");
  C.setPlan(1, { venue: "hall" });
  const hall = C.dateFor(1);
  for (const id of ["equip_basic", "equip_old_school", "legacy"]) {
    assert.equal(C.equipmentProblem(hall, { equipmentId: id }), "");
  }
  assert.match(C.equipmentProblem(hall, { equipment: { id: "equip_standard" } }), /Home arena/i);
  assert.match(C.equipmentProblem(hall, { equipmentId: "equip_standard", equipment: { id: "equip_basic" } }), /cannot fit/);
  assert.match(C.equipmentProblem(hall, premium), /Civic centre/i);
  C.setPlan(1, { venue: "civic" });
  assert.equal(C.equipmentProblem(C.dateFor(1), premium), "");
  assert.equal(C.equipmentProblem(C.previewSpecial(2), premium), "");
});

function setupBooking(mode) {
  const env = setup();
  const { S, context } = env;
  vm.runInContext(fs.readFileSync("ui/js/locker.js", "utf8"), context);
  Object.assign(context, context.window);
  vm.runInContext(fs.readFileSync("ui/js/promotion.js", "utf8"), context);
  S.startCampaign({ ...profile, mode });
  const match = { name: "Main event", type: "Match", mins: 20, participants: "L. Cross vs. Victor Kane" };
  return { ...env, L: context.window.RingmasterLocker, match, promotion: vm.runInContext("Promotion", context) };
}

test("calendar presentation tiers and GM lock agree, even when an old draft names a stadium", () => {
  const { S, C } = setup();
  S.startCampaign({ ...profile, mode: "gm", starting_cash: 100000 });
  const tiers = { hall: "hall", home: "fieldhouse", civic: "theatre", special: "arena" };
  for (const venue of ["hall", "home", "civic"]) {
    C.setPlan(1, { venue });
    assert.equal(C.dateFor(1).venueTier, tiers[venue]);
    assert.ok(C.options(1).every(o => o.venueTier === tiers[o.venueId]));
  }
  assert.equal(C.previewSpecial(2).venueTier, "arena");
  const card = [{ name: "Old draft", type: "Match", participants: "L. Cross vs. Victor Kane", venueTier: "stadium" }];
  S.setBookingCard(card);
  C.setPlan(1, { venue: "hall" });
  S.beginBroadcast(C.dateFor(1).venueTier);
  assert.equal(S.getBookingCard()[0].venueTier, "hall");
  S.beginBroadcast("stadium");
  assert.equal(S.getBookingCard()[0].venueTier, "hall", "an active broadcast cannot be restamped");
  S.startCampaign({ ...profile, mode: "gm" });
  S.setBookingCard(card);
  S.beginBroadcast(); // older GM lock before the authoritative tier was recorded
  S.beginBroadcast(C.dateFor(1).venueTier);
  assert.equal(S.getBookingCard()[0].venueTier, "stadium", "old locked presentation is not changed");
});

test("only an already-locked broadcast may settle an old incompatible equipment package", () => {
  const { S, C, match, promotion } = setupBooking("gm");
  C.setPlan(1, { venue: "hall" });
  S.writeJson(S.STORAGE_KEYS.productionSetup, { equipmentId: "equip_premium", equipment: { id: "equip_premium", cost: 30000 } });
  const card = [{ ...match, venueTier: "stadium" }];
  const problem = () => promotion.bookingProblems(card, { checkEquipment: !S.liveShow() });
  assert.match(problem().join(" "), /cannot fit the community hall/);
  assert.equal(S.liveShow(), null);
  S.beginBroadcast(); // emulate a legacy/imported GM lock, predating the fit rule
  assert.equal(problem().length, 0);
  assert.throws(() => C.setPlan(1, { venue: "home" }), /live GM broadcast/);
});

test("supplemental module purchases are atomic, mutually exclusive with hire, and survive save/reload", () => {
  const { S, C, F, context, data } = setup();
  const I = context.window.RingmasterProductionInventory;
  S.startCampaign({ ...profile, mode: "gm", starting_cash: 150000 });
  C.setPlan(1, { venue: "hall" });
  const before = S.getRevision(), bank = S.getCampaignState().cash;
  assert.equal(I.preview().hireCost, 0);
  assert.equal(S.getRevision(), before);
  assert.throws(()=>I.buy("side-banners"), /home arena/i);
  assert.throws(()=>I.hire("side-banners"), /home arena/i);
  assert.equal(S.getCampaignState().cash, bank);
  const quote = I.hire("ramp-lights");
  assert.equal(quote.hireCost, 900);
  assert.equal(S.getCampaignState().cash, bank);
  assert.equal(F.forecast(C.dateFor(1), []).moduleHire, 900);
  const storage = context.window.localStorage, set = storage.setItem, beforeFail = new Map(data);
  storage.setItem = (key,value) => { if(key==="ringmaster_slot_revision") throw new Error("full"); set(key,value); };
  assert.throws(()=>I.buy("ramp-lights"), /full/);
  storage.setItem = set;
  assert.deepEqual(data,beforeFail,"purchase/ownership/reservation roll back together");
  const purchased = I.buy("ramp-lights");
  assert.equal(S.getCampaignState().cash, bank - 7200);
  assert.equal(purchased.hireCost, 0);
  assert.equal(purchased.items[0].mode,"owned");
  assert.equal(purchased.rating,0.5);
  assert.throws(()=>I.buy("ramp-lights"), /already owned/);
  assert.throws(()=>I.hire("ramp-lights"), /owned/);
  assert.equal(S.getCampaignState().cash, bank-7200);
  const saved=S.exportPrototypeSave();
  S.startCampaign(profile);
  assert.equal(Object.keys(I.read().owned).length,0);
  S.importPrototypeSave(saved);
  assert.equal(I.preview().items[0].mode,"owned");
  assert.equal(I.read().owned["ramp-lights"].cost,7200);
  S.beginBroadcast();
  assert.throws(()=>I.remove("ramp-lights"),/live GM broadcast/);
  S.settleBroadcast(()=>S.setWeek(2));
  assert.equal(I.preview().items.length,0,"weekly reservations expire without another hire");
  assert.equal(I.useOwned("ramp-lights").hireCost,0);
});

test("a show has one ring: a bigger one is hired by the night, or bought and then used every week", () => {
  const { S, C, F, context } = setup();
  const I = context.window.RingmasterProductionInventory;
  S.startCampaign({ ...profile, starting_cash: 100000 });
  C.setPlan(1, { venue: "home" });
  const ring = (week = 1) => I.rings(C.dateFor(week)).find((r) => r.chosen).feet;
  const booked = (week = 1) => Array.from(I.preview(C.dateFor(week)).items, (i) => `${i.id} ${i.mode}`);
  // The 16-foot ring is the company's from the start, and costs nothing.
  assert.equal(ring(), 16);
  assert.deepEqual(booked(), []);
  assert.deepEqual(Array.from(I.rings(C.dateFor(1)), (r) => r.hire), [0, 1200, 2400]);

  // Choosing a size takes the place of the last one. Nobody pays for two.
  I.chooseRing("ring-18");
  assert.equal(I.chooseRing("ring-20").hireCost, 2400);
  assert.deepEqual(booked(), ["ring-20 hire"]);
  assert.equal(F.forecast(C.dateFor(1), []).moduleHire, 2400);
  assert.equal(I.hire("fence").hireCost, 3100, "the rest of the equipment is left alone");
  assert.equal(I.chooseRing("").hireCost, 700);
  assert.deepEqual([ring(), ...booked()], [16, "fence hire"]);

  // A community hall has room for 18 feet and no more.
  C.setPlan(1, { venue: "hall" });
  assert.match(I.rings(C.dateFor(1))[2].problem, /home arena/i);
  assert.throws(() => I.chooseRing("ring-20"), /home arena/i);
  assert.equal(I.chooseRing("ring-18").hireCost, 1900);
  C.setPlan(1, { venue: "home" });

  // Bought once, it goes to every show with room for it at no more cost.
  const bank = S.getCampaignState().cash;
  I.buy("ring-20");
  assert.equal(S.getCampaignState().cash, bank - 19200);
  assert.deepEqual(booked(), ["fence hire", "ring-20 owned"]);
  C.setPlan(2, { venue: "home" });
  C.setPlan(3, { venue: "hall" });
  assert.deepEqual([ring(2), ...booked(2)], [20, "ring-20 owned"]);
  assert.equal(ring(3), 16, "it does not fit in a community hall");
  assert.deepEqual(Array.from(I.preview(C.dateFor(3)).problems), [], "and the small one goes instead");
  assert.equal(ring(8), 20, "the special event has it too");
  // It can still be left at home for a night.
  I.chooseRing("");
  assert.deepEqual([ring(), ring(2)], [16, 20]);

  // Saves carry it, and one with two rings on the same night is refused.
  I.useOwned("ring-20");
  const saved = S.exportPrototypeSave();
  S.startCampaign(profile);
  assert.equal(ring(), 16);
  S.importPrototypeSave(saved);
  assert.equal(ring(), 20);
  saved.keys[S.STORAGE_KEYS.productionInventory].plan.modes["ring-18"] = "hire";
  assert.throws(() => S.importPrototypeSave(saved), /production inventory/);
});

test("module fit is evaluated against current booked venue; invalid imported plans and duplicate modes are rejected", () =>{
  const { S,C,context }=setup();
  const I=context.window.RingmasterProductionInventory;
  S.startCampaign({ ...profile, starting_cash: 100000 });
  assert.equal(I.hire("side-banners").hireCost,1800);
  C.setPlan(1,{venue:"hall"});
  assert.match(I.preview().problems.join(" "),/home arena/i);
  assert.equal(I.preview().hireCost,0,"oversized modules are never charged or activated");
  I.remove("side-banners");
  assert.equal(I.preview().problems.length,0);
  // Stage lights fit the smallest booked venue and add up with the rest.
  const lit=I.hire("stage-lamps");
  assert.equal(lit.hireCost,600);assert.equal(lit.rating,0.3);
  assert.equal(I.hire("ramp-lights").hireCost,1500);
  assert.equal(I.preview().rating,0.8);
  // The standing area fits the hall too. Points add up to one decimal place.
  assert.equal(I.hire("fence").hireCost,2200);
  assert.equal(I.preview().rating,1.2);
  assert.throws(()=>I.hire("main-screen"),/home arena/i);
  I.remove("stage-lamps");I.remove("ramp-lights");I.remove("fence");
  C.setPlan(1,{venue:"home"});
  assert.equal(I.hire("main-screen").hireCost,4200);
  assert.equal(I.preview().rating,2);
  I.remove("main-screen");
  // Only the special event's arena can carry the over-ring frame.
  assert.throws(()=>I.hire("over-ring"),/special event arena/i);
  for(const venue of ["hall","home","civic"]){C.setPlan(1,{venue});assert.throws(()=>I.buy("over-ring"),/special event arena/i);}
  C.setPlan(1,{venue:"home"});
  I.buy("side-banners");
  const stable=S.exportPrototypeSave(), raw=JSON.stringify(stable.keys);
  for(const edit of [
    inv=>{inv.plan.modes["side-banners"]="hire"},
    inv=>{inv.owned["bad"]={week:1,cost:1}},
    inv=>{inv.plan.week=9},
    inv=>{inv.owned["side-banners"].cost=-1}
  ]){
    const bad=JSON.parse(JSON.stringify(stable));
    edit(bad.keys[S.STORAGE_KEYS.productionInventory]);
    assert.throws(()=>S.importPrototypeSave(bad),/production inventory/);
    assert.equal(JSON.stringify(S.exportPrototypeSave().keys),raw);
  }
  S.startCampaign({...profile,starting_cash:500});
  assert.throws(()=>I.buy("ramp-lights"),/Insufficient/);
  assert.equal(S.getCampaignState().cash,500);
});

test("every extra module matches a Workshop part and says what it shows; all fit the special event", async () => {
  const { OPTIONS, available } = await import("../../ui/js/arena-kit.mjs");
  const { S, C, F, context } = setup();
  const I=context.window.RingmasterProductionInventory;
  assert.deepEqual(Object.keys(I.modules).sort(),OPTIONS.map(o=>o.id).sort());
  for(const option of OPTIONS){
    const item=I.modules[option.id];
    assert.equal(item.id,option.id);assert.equal(item.hire,option.cost,option.id+" costs the same in both");
    assert.equal(item.buy,8*item.hire);assert.ok(item.detail.length>20);
    // Wherever it can be booked, the match has room to draw it.
    for(const date of ["hall","home","civic","special"])if(I.fits({venueId:date},option.id))
      assert.ok(available(C.VENUES[date].venueTier,option),option.id+" in "+date);
  }
  S.startCampaign({ ...profile, starting_cash: 400000 });
  const date=C.confirmSpecial(1);
  assert.equal(date.venueId,"special");
  for(const id of Object.keys(I.modules))I.hire(id);
  const all=I.preview();
  // Everything but the 18-foot ring, which made way for the 20-foot one.
  assert.deepEqual(Array.from(all.items,i=>i.id).sort(),Object.keys(I.modules).filter(id=>id!=="ring-18").sort());
  assert.equal(all.venueTier,"arena");assert.equal(all.hireCost,41100);assert.equal(all.rating,15.8);
  assert.equal(all.problems.length,0);
  assert.equal(F.forecast(date,[]).moduleHire,41100);
  // Ownership survives export and import, and stops the hire.
  I.buy("over-ring");
  const saved=S.exportPrototypeSave();
  S.startCampaign(profile);S.importPrototypeSave(saved);
  assert.equal(I.read().owned["over-ring"].cost,60000);
  assert.equal(I.preview().hireCost,33600);
});

test("GM decisions use permanent identities across case, order and renames", () => {
  const { S, match, promotion } = setupBooking("gm");
  const decide = (participants) => promotion.resolve([{ ...match, participants }])[0];
  const first = decide(match.participants);
  assert.ok(["RM003", "RM004"].includes(first.winnerId));
  assert.equal(decide("VICTOR KANE vs l. cross").winnerId, first.winnerId);
  assert.equal(decide("l. CROSS vs. vICTOR kANE").winner, first.winner);
  const roster = S.getRoster();
  Object.assign(roster.find((w) => w.name === "L. Cross"), { id: "RM003", name: "Crossfire" });
  S.setRoster(roster);
  assert.equal(decide("Crossfire vs. Victor Kane").winnerId, first.winnerId);
  assert.equal(match.winner, undefined);
});

test("a defence needs its holder, and a belt or payoff can only be booked once", () => {
  const { S, match, promotion } = setupBooking("gm");
  const defence = { ...match, titleMatch: true, titleId: "world" };
  assert.equal(promotion.bookingProblems([defence]).length, 0);
  const wrong = { ...defence, participants: "Nova Vale vs. Victor Kane" };
  assert.match(promotion.bookingProblems([wrong]).join(), /book L. Cross/i);
  assert.match(promotion.bookingProblems([defence, defence]).join(), /already on the line/);
  const end = { ...match, goal: "end", storylineId: "crown" };
  assert.match(promotion.bookingProblems([end, end]).join(), /only end once/);
  S.writeJson(S.STORAGE_KEYS.storylines, [{ id: "crown", status: "Finished" }]);
  assert.match(promotion.bookingProblems([end]).join(), /ongoing storyline/);
  S.writeJson(S.STORAGE_KEYS.titles, [{ id: "world", status: "Vacant", champion: "Vacant" }]);
  assert.equal(promotion.bookingProblems([wrong]).length, 0);
  S.writeJson(S.STORAGE_KEYS.finance, { weeksInRed: 4 });
  assert.match(promotion.bookingProblems([wrong]).join(), /career is over/);
});

test("draws and no contests cannot award a win, a title or a build goal", () => {
  const { M, match, promotion } = setupBooking("booker");
  for (const finish of ["Time Limit Draw", "No Contest"]) {
    const segment = { ...match, finish, winner: "Victor Kane", winnerId: "RM004", goal: "build",
      goalTarget: "Victor Kane", titleMatch: true, titleId: "world" };
    const actual = promotion.resolve([segment])[0];
    assert.equal(actual.winner, "—");
    assert.equal(actual.winnerId, "");
    assert.equal(M.titleCanChange(actual), false);
    assert.equal(M.evaluateGoal({ segment, score: 95 }).met, false);
  }
});

test("legacy title results, streaks and draws follow the ID across ring names", () => {
  const { S, L, R, match } = setupBooking("booker");
  const win = {
    ...match,
    titleId: "world",
    titleMatch: true,
    winner: "Victor Kane",
    participantIds: ["RM003", "RM004"],
    winnerId: "RM004",
  };
  S.addShowHistoryEntry({ week: 1, card: [win], titleResults: [{ titleId: "world", changed: true }] });
  S.addShowHistoryEntry({ week: 2, card: [win] });
  S.setWeek(3);
  const revision = S.getRevision();
  assert.equal(L.read().records.RM004.streak, 2);
  assert.equal(L.read().history[0].week, 1);
  assert.equal(S.getRevision(), revision);
  const [world, breakout] = S.getTitles();
  const row = (t) => L.standings(t).find((r) => r.uid === "RM004");
  assert.equal(row(breakout).score - row(world).score, 12);
  const traits = L.traits(row(world).members[0]);
  S.setRoster(R.load().map((w) => (w.id === "RM004" ? { ...w, ringName: "Cold Front" } : w)));
  assert.deepEqual(L.traits(row(world).members[0]), traits);
  L.settle([{ ...match, finish: "Time Limit Draw", winner: "—" }], 3, R.load(), [], []);
  S.setWeek(4);
  const rec = row(world).rec;
  assert.equal(rec.draws, 1);
  assert.equal(rec.wins, 2);
  assert.equal(rec.streak, 0);
  assert.equal(L.read().records.RM003.losses, 2);
  assert.throws(() => L.settle([], 3, R.load(), [], []), /already/);
  S.importPrototypeSave(S.exportPrototypeSave());
  assert.equal(row(world).rec.wins, 2);
});

test("passing over the leader twice creates an enforceable claim, faction costs and a fight", () => {
  const { S, R, L } = setupBooking("gm");
  const [world] = S.getTitles();
  const person = (uid) => L.byId(R.load(), uid);
  L.meeting("RM004", "faction", "RM008", "The Yard");
  const before = person("RM008").morale;
  const card = L.proposal(world, "defence", ["RM006"]).card;
  assert.equal(L.reactions(card)[0].uid, "RM004");
  for (const week of [1, 2]) {
    L.settle([{ ...card[0], winner: "L. Cross" }], week, R.load(), [], L.reactions(card));
    S.setWeek(week + 1);
  }
  assert.equal(person("RM008").morale, before - 2);
  assert.equal(person("RM004").incident.with, "RM006");
  assert.equal(L.read().relations[L.pair("RM004", "RM006")], -50);
  assert.equal(L.standings(world)[0].claim.reason, "Passed over twice");
  assert.throws(() => L.proposal(world, "defence", ["RM006"]), /mandatory/);
  assert.throws(() => L.proposal(world, "eliminator", ["RM006", "RM004"]), /mandatory/);
  L.meeting("RM004", "discipline");
  assert.equal(person("RM004").incident, undefined);
  assert.equal(L.read().relations[L.pair("RM004", "RM006")], -5);
  assert.throws(() => L.meeting("RM004", "listen"), /One meeting/);
  const defence = L.proposal(world, "defence", ["RM004"]).card;
  L.settle([{ ...defence[0], winner: "L. Cross" }], 3, R.load(), [], []);
  assert.equal(L.read().rights["belt:world"], undefined);
});

test("a different belt cannot fulfil the promise and a broken promise costs morale once", () => {
  const { S, R, L, I, match } = setupBooking("gm");
  const [world] = S.getTitles();
  const card = L.proposal(world, "defence", ["RM006"]).card;
  S.addShowHistoryEntry({ week: 1, card, backlash: L.reactions(card) });
  I.afterShow(1);
  S.setWeek(2);
  const complaint = I.open().find((m) => m.type === "title");
  I.answer(complaint.id, "promise");
  const morale = () => L.byId(R.load(), "RM004").morale;
  const before = morale();
  S.addShowHistoryEntry({
    week: 2,
    card: [{ ...match, titleId: "breakout", titleMatch: true, participantIds: ["RM003", "RM004"] }],
  });
  I.afterShow(2);
  assert.equal(I.pendingCommitments().length, 1);
  S.setWeek(3);
  S.addShowHistoryEntry({ week: 3, card: [] });
  I.afterShow(3);
  assert.equal(I.read().find((m) => m.id === complaint.id).commitment.status, "broken");
  assert.equal(morale(), before - 12);
  I.afterShow(3);
  assert.equal(morale(), before - 12);
});

test("high ego can veto a scripted loss, while GM results still belong to the engine", () => {
  for (const mode of ["booker", "gm"]) {
    const { S, L, R, promotion } = setupBooking(mode);
    S.setRoster(R.load().map((w) => (w.id === "RM004" ? { ...w, morale: 39 } : w)));
    const propose = (protect) => L.proposal(S.getTitles()[0], "defence", ["RM004"], ["a"], protect).card;
    if (mode === "booker") assert.throws(() => propose(false), /unprotected loss/);
    else assert.equal(propose(false)[0].winner, "—");
    assert.equal(promotion.bookingProblems(propose(true)).length, 0);
  }
});

test("a mentor earns trust at a fatigue cost, and salary demands apply at both desks", () => {
  const { S, L, R } = setupBooking("booker");
  const get = (uid) => L.byId(R.load(), uid);
  S.setCampaignState({ cash: 30000 });
  const senior = get("RM003");
  L.meeting("RM006", "mentor", senior.id);
  assert.throws(() => L.meeting("RM002", "mentor", senior.id), /mentor/);
  L.settle([], 1, R.load(), [], []);
  S.setWeek(2);
  assert.equal(get("RM006").technique, 51);
  assert.equal(get("RM003").fatigue, senior.fatigue + 2);
  assert.equal(L.read().relations[L.pair("RM003", "RM006")], 8);
  const talent = get("RM006");
  talent.contract.weeksLeft = 2;
  S.setRoster(R.load().map((w) => (w.id === talent.id ? talent : w)));
  const wage = L.demand(talent);
  assert.ok(wage > talent.contract.wage);
  assert.equal(R.renewalOffer(talent).wage, wage);
  L.meeting(talent.id, "deal");
  assert.equal(S.getCampaignState().cash, 30000 - 2 * wage);
  assert.equal(get(talent.id).contract.weeksLeft, 14);
  assert.equal(get(talent.id).contract.wage, wage);
});

test("a requested transfer joins an active rival, a release costs severance, champions stay", () => {
  for (const action of ["release", "transfer"]) {
    const { S, L, R, W, F } = setupBooking("gm");
    S.setCampaignState({ cash: 20000 });
    S.setRoster(R.load().map((w) => (["RM004", "RM006"].includes(w.id) ? { ...w, morale: 32 } : w)));
    L.settle([], 1, R.load(), [], []);
    S.setWeek(2);
    assert.ok(L.byId(R.load(), "RM006").exitRequest);
    assert.equal(L.byId(R.load(), "RM006").exitRequestWeek,1);
    assert.throws(() => L.meeting("RM004", action), /holds/);
    const rival = W.strongest(),
      cost = F.releaseOffer("Nova Vale").severance;
    L.meeting("RM006", action);
    assert.equal(L.byId(R.load(), "RM006"), undefined);
    if (action === "transfer") assert.equal(W.employer("RM006").id, rival.id);
    assert.equal(S.getCampaignState().cash, 20000 - (action === "transfer" ? 0 : cost));
  }
});

test("standalone eliminators and tournament rounds cannot be combined with a defence", () => {
  const { S, L, R } = setupBooking("booker");
  const [world] = S.getTitles();
  const { card } = L.proposal(world, "eliminator", ["RM006", "RM004"]);
  const semis = L.proposal(world, "semi", []).card;
  const defence = L.proposal(world, "defence", ["RM004"]).card;
  assert.ok(L.problems([...semis, ...card]).length);
  assert.ok(L.problems([...semis, ...defence]).length);
  assert.ok(L.problems(semis.slice(0, 1)).length);
  L.settle(semis, 1, R.load(), [], []);
  S.setWeek(2);
  assert.match(L.problems(defence).join(), /tournament/);
  L.cancel(world);
  L.settle(card, 2, R.load(), [], []);
  S.setWeek(3);
  assert.equal(L.read().rights["belt:world"].uid, "RM006");
  assert.match(L.problems(defence).join(), /mandatory/);
});

test("GM team decisions are reproducible, and a saved card cannot preselect a side", () => {
  const { S, L, promotion } = setupBooking("gm");
  const tag = S.getTitles()[2];
  const { card } = L.proposal(tag, "defence", ["team:weather"]);
  S.setBookingCard(card);
  const one = promotion.resolve(card)[0];
  assert.equal(one.winnerIds.length, 2);
  assert.equal(promotion.resolve(card)[0].winningTeamId, one.winningTeamId);
  for (const field of ["winningTeam", "winningTeamId", "winnerIds"]) {
    const save = S.exportPrototypeSave();
    save.keys[S.STORAGE_KEYS.bookingCard][0][field] = one[field];
    assert.throws(() => S.importPrototypeSave(save), /scripted/);
  }
  const altered = { ...card[0], participants: "Victor Kane & Nova Vale vs. J. Strike & Brick Atlas" };
  assert.match(promotion.bookingProblems([altered]).join(), /two-on-two/);
  L.meeting("RM003", "team", "RM001", "Flash Flood");
  assert.equal(L.standings(tag).find((row) => row.name === "Flash Flood").members.length, 2);
});

test("the live GM lock survives failed settlement and invalid locker imports without partial writes", () => {
  const { S, L, match, data, fail } = setupBooking("gm");
  S.setBookingCard([match]);
  L.meeting("RM006", "listen");
  S.beginBroadcast();
  const before = new Map(data);
  const save = S.exportPrototypeSave();
  save.keys[S.STORAGE_KEYS.locker].brackets["belt:world"] = ["RM003", "RM003"];
  assert.throws(() => S.importPrototypeSave(save), /locker room/);
  assert.throws(() => S.clearBookingCard(), /live GM/);
  fail();
  assert.throws(() => S.settleBroadcast(() => S.setWeek(2)), /Quota/);
  assert.deepEqual(data, before);
  assert.equal(S.liveShow().week, 1);
  S.settleBroadcast(() => S.setWeek(2));
  assert.ok(!S.liveShow());
});

function studioCareer() {
  const env = setupBooking("booker");
  env.context.crypto = globalThis.crypto;
  env.context.fetch = async () => ({
    ok: true,
    json: async () => JSON.parse(fs.readFileSync("assets/scouting/directory.json")),
  });
  for (const file of ["studio", "ringside-art", "ringside-match"])
    vm.runInContext(fs.readFileSync("ui/js/" + file + ".js", "utf8"), env.context);
  const { RingmasterStudio: studio, RingsideMatch: match } = env.context.window;
  return { ...env, studio, match };
}

test("dated show artwork wins over series defaults and never buys a free PPV", () => {
  const { S, C, studio } = studioCareer();
  S.setCampaignState({ cash: 80000 });
  const art = { image: "arena", colour: "#aca23b" };
  const weekly = studio.schedule("weekly", { ...art, name: "On the Edge" });
  const special = studio.schedule("special", { ...art, name: "The Summit" });
  assert.equal(S.scheduledShow(C.dateFor(1)).id, weekly.id);
  assert.equal(S.getCampaignState().cash, 80000);
  C.confirmSpecial(1);
  assert.equal(S.getCampaignState().cash, 70000);
  assert.equal(S.scheduledShow(C.dateFor(1)).id, special.id);
  studio.schedule("week-1", weekly.id);
  assert.equal(S.scheduledShow(C.dateFor(1)).id, weekly.id);
  assert.equal(C.dateFor(1).special, true);
  studio.schedule("week-1", "");
  assert.equal(S.scheduledShow(C.dateFor(1)).id, special.id);
  assert.throws(() => studio.schedule("weekly", { ...art, name: "on the edge" }), /already saved/);
  S.setWeek(2);
  assert.throws(() => studio.schedule("week-1", weekly.id), /upcoming/);
  assert.equal(S.scheduledShow(C.dateFor(2)).id, weekly.id);
});

test("studio signing, art and cash roll back together when storage fails", async () => {
  const { S, studio, fail, data } = studioCareer();
  const design = {
    name: "Ocean Argon",
    rating: 35,
    gear: "#ba1245",
    skin: "#a95b40",
    style: "High flyer",
    alignment: "Face",
    hair: "Crop",
    build: "Lean",
    personality: "Professional",
    image: "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",
  };
  await assert.rejects(studio.sign(design), /enough cash/);
  S.setCampaignState({ cash: 60000 });
  const before = new Map(data);
  fail();
  await assert.rejects(studio.sign(design), /Quota/);
  assert.deepEqual(data, before);
  const person = await studio.sign(design);
  assert.ok(S.customId(person.id));
  assert.equal(S.getCampaignState().cash, 42500);
  const raw = S.exportPrototypeSave();
  raw.keys[S.STORAGE_KEYS.studio].wrestlers = [];
  assert.throws(() => S.importPrototypeSave(raw), /Missing custom/);
  const valid = S.exportPrototypeSave();
  valid.keys[S.STORAGE_KEYS.studio].wrestlers[0].image =
    "data:image/webp;base64,UklGRi" + "a".repeat(S.studioLimit);
  assert.throws(() => S.importPrototypeSave(valid), /storage is full/);
});

test("ringside plays resolved teams, draws, non-pin finishes and archived aliases without settling", () => {
  const { S, R, L, match, promotion } = studioCareer();
  const before = S.getRevision();
  const card = L.proposal(S.getTitles()[2], "defence", ["team:weather"], ["b"]).card;
  const [tag] = match.bouts(promotion.resolve(card), R.load());
  assert.ok(tag.tags);
  assert.equal(tag.winner, 1);
  assert.match(match.caption(tag, match.bell), /Heavy Weather wins/);
  for (const finish of ["Time Limit Draw", "No Contest", "DQ", "Clean Submission", "Clean Pinfall"]) {
    const [seg] = promotion.resolve([
      { type: "Match", participants: "Victor Kane vs. L. Cross", winner: "L. Cross", finish },
    ]);
    seg.aliases = ["The King", "The Baron"];
    const [m] = match.bouts([seg], R.load());
    const draw = /Draw|Contest/.test(finish);
    assert.equal(m.winner, draw ? -1 : 1);
    assert.equal(match.caption(m, match.bell), draw ? finish : "The Baron wins · " + finish);
    if (finish === "Clean Submission") assert.match(match.caption(m, match.count[1]), /Submission/);
    if (draw || finish === "DQ") assert.doesNotMatch(match.caption(m, match.count[1]), /TWO/);
    for (const side of [0, 1]) {
      const track = match.timeline(m, side);
      for (let i = 0; i <= match.duration * 10; i++)
        assert.ok(
          Object.values(match.pose(track, i / 10))
            .flat()
            .every(Number.isFinite),
        );
    }
  }
  assert.equal(before, S.getRevision());
});

test("bundled portraits match the directory, with separate creator sets and a sheet fallback", () => {
  const { S, T, context } = studioCareer();
  vm.runInContext(fs.readFileSync("ui/js/talent-photos.js", "utf8"), context);
  const ids = context.window.RingmasterTalentPhotos;
  const files = fs.readdirSync("assets/portraits/talent").filter((n) => n.endsWith(".webp"));
  assert.deepEqual(Array.from(ids, (id) => id + ".webp").sort(), files.sort());
  const directory = JSON.parse(fs.readFileSync("assets/scouting/directory.json", "utf8"));
  for (const { id } of directory.slice(0, 44)) {
    assert.equal(T.portrait(id).sheet, "../assets/portraits/talent/" + id + ".webp");
    assert.equal(context.window.RingsideArt.appearance(id).uniform, true);
    if (T.numberOf(id) <= 8) assert.equal(T.fullBody(id), "../assets/portraits/figures/" + id + ".webp");
  }
  for (const set of S.studioPhotos) {
    assert.equal(T.fullBody(set), "");
    for (const dir of ["studio", "figures"]) assert.ok(fs.existsSync("assets/portraits/" + dir + "/" + set + ".webp"));
  }
  context.window.RingmasterTalentPhotos = [];
  assert.equal(T.portrait("RM050").sheet, "../assets/scouting/page-0.webp");
  assert.equal(T.fullBody("RM050"), "");
});

test("career photo sets survive export, reject forged and duplicate keys and never double-charge", async () => {
  const { S, T, studio } = studioCareer();
  S.setCampaignState({ cash: 100000 });
  const design = {
    name: "Crimson Vale", rating: 35, gear: "#ba1245", skin: "#a95b40", style: "Technician",
    alignment: "Face", hair: "Long", build: "Athletic", personality: "Professional", photo: "rush",
    image: "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",
  };
  const first = await studio.sign(design);
  await assert.rejects(studio.sign({ ...design, name: "Mint Flyer" }), /already belongs/);
  assert.equal(S.getCampaignState().cash, 82500);
  const second = await studio.sign({ ...design, name: "Mint Flyer", photo: "frost" });
  const save = S.exportPrototypeSave();
  S.importPrototypeSave(save);
  assert.equal(T.fullBody(first.id), "../assets/portraits/figures/rush.webp");
  assert.equal(T.fullBody(second.id), "../assets/portraits/figures/frost.webp");
  for (const forged of ["rush", "../RM001", "RM004", ["tempest"], null]) {
    const copy = S.exportPrototypeSave();
    copy.keys[S.STORAGE_KEYS.studio].wrestlers[1].photo = forged;
    assert.throws(() => S.importPrototypeSave(copy), /Invalid Creation Studio/);
    assert.equal(T.fullBody(second.id), "../assets/portraits/figures/frost.webp");
  }
  const changed = S.exportPrototypeSave();
  changed.keys[S.STORAGE_KEYS.studio].wrestlers[0].frame = "unknown";
  assert.throws(() => S.importPrototypeSave(changed), /Invalid Creation Studio/);
  delete save.keys[S.STORAGE_KEYS.studio].wrestlers[0].photo;
  S.importPrototypeSave(save);
  assert.equal(T.fullBody(first.id), "");
  assert.equal(T.portrait(first.id).sheet, design.image);
});

test("ringside stills match the wrestlers, match rules, move and settled winner", () => {
  const { match } = studioCareer();
  const sol = {
    uid: "CW99", name: "New alias",
    look: { photo: "tempest", hair: "Mask", gear: "#00afbf", build: "Athletic", skin: "#bd714a" },
  };
  const kane = { uid: "RM004", look: {} };
  const bout = {
    teams: [[sol], [kane]],
    format: "Singles Match",
    finish: "Clean Pinfall",
    winner: 0,
    move: "aerial",
  };
  const shots = (options) => match.cutaways({ ...bout, ...options });
  assert.equal(shots().length, 5);
  assert.ok(shots().every((s) => s.from < s.until && s.until < match.bell));
  for (const winner of [-1, 1]) assert.ok(shots({ winner }).every((s) => s.until < 10));
  assert.ok(shots({ finish: "DQ" }).every((s) => s.until < 10));
  assert.ok(shots({ finish: "Clean Submission" }).every((s) => s.until < match.count[0]));
  assert.equal(shots({ tags: true }).length, 0);
  assert.equal(shots({ format: "Steel Cage", cage: true }).length, 0);
  assert.equal(shots({ teams: [[kane], [sol]] }).length, 0);
  const edited = { ...sol, look: { ...sol.look, hair: "Crop" } };
  assert.equal(shots({ teams: [[edited], [kane]] }).length, 0);
  const cross = { uid: "RM003", look: {} };
  const cage = shots({ teams: [[cross], [kane]], format: "Steel Cage", cage: true, move: "kick" });
  assert.ok(cage.some((s) => s.sheet.endsWith("/cage.webp") && s.cell === 2));
  const opener = shots({ teams: [[{ uid: "RM001", look: {} }], [{ uid: "RM005", look: {} }]] });
  assert.ok(opener.some((s) => s.sheet.endsWith("/raven.webp") && s.cell === 3));
});

test("both 3D rigs have finite, repeatable joint transforms through the three finishes and a draw", async () => {
  const { match } = studioCareer();
  const { positions, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  for (const model of ["male", "female"]) {
    const pivots = require("../../assets/ringside/" + model + ".json").map((v) => new Vector3(...v));
    assert.equal(pivots.length, 47);
    const palette = pivots.map(() => new Matrix4());
    for (const [move, winner, finish] of [
      ["aerial", 0, "Clean Pinfall"],
      ["power", 1, "Clean Pinfall"],
      ["kick", 0, "Clean Submission"],
      ["kick", -1, "Time Limit Draw"],
    ]) {
      const m = { move, winner, finish };
      for (const side of [0, 1]) {
        const track = match.timeline(m, side);
        function sample(t) {
          const p = positions(m, side, track, t, match);
          poseRig(palette, pivots, p);
          return [p.x, p.y, p.z, p.yaw, ...palette.flatMap((mat) => mat.elements)];
        }
        const first = sample(12.25);
        for (let i = 0; i <= match.duration * 10; i++) assert.ok(sample(i / 10).every(Number.isFinite));
        assert.deepEqual(sample(12.25), first);
      }
    }
  }
});

test("motion library separates foot plants, strikes, recoil, counts and bell cues", async () => {
  const { match } = studioCareer();
  const { default: clips } = await import("../../ui/js/ringside-clips.mjs");
  const { positions, official } = await import("../../ui/js/ringside-pose.mjs");
  const m = { move: "kick", winner: 0, finish: "Clean Pinfall" };
  for (const step of [clips.advance, clips.retreat, clips.sidestep]) {
    assert.deepEqual(step[0], [0, 0, 0]);
    assert.deepEqual(step.at(-1), [1, 0, 0]);
    assert.ok(step.some(([x, h]) => x > 0 && x < 1 && h > 0.025));
    assert.ok(step.every(([x], i) => !i || x >= step[i - 1][0]));
  }
  assert.notDeepEqual(clips.advance, clips.retreat);
  assert.notDeepEqual(clips.sidestep, clips.advance);
  for (const [time, side, move] of match.events(m)) {
    const actor = match.timeline(m, side);
    const target = match.timeline(m, 1 - side);
    const p = positions(m, side, actor, time, match);
    const before = positions(m, side, actor, time - 0.67, match);
    const recoil = positions(m, 1 - side, target, time + 0.12, match);
    assert.ok(Math.abs(recoil.nod) > 0.2, move + " reaction");
    if (move === "kick" || move === "high") {
      assert.ok(p.feet[1].z > 0.63 && p.feet[1].y > 0.2, "kick extends and rises");
      assert.ok(p.feet[0].y + p.y < 0.15, "supporting foot stays low");
    } else {
      const hand = move === "jab" ? 0 : 1;
      assert.ok(p.hands[hand].z > before.hands[hand].z + 0.14, move + " extends");
    }
  }
  const mat = (bout) =>
    match
      .cues(bout)
      .filter((c) => c.sound === "mat")
      .map((c) => c.at);
  assert.deepEqual(mat(m), match.count);
  for (const [i, t] of match.count.entries()) {
    const ref = official(m, t, match);
    assert.equal(match.caption(m, t), ["ONE", "TWO", "THREE!"][i]);
    assert.ok(ref.y < 0.4 && ref.y + ref.hands[1].y < 0.06);
    assert.ok(official(m, t - 0.34, match).hands[1].y > 0.6);
  }
  for (const finish of ["DQ", "Count out", "Clean Submission", "Time Limit Draw"]) {
    const bout = { ...m, finish, winner: finish.includes("Draw") ? -1 : 1 };
    assert.equal(mat(bout).length, 0);
    assert.doesNotMatch(match.caption(bout, match.count[2]), /THREE/);
  }
});

test("tag partners follow continuous paths on both sides of the exchange", async () => {
  const { match } = studioCareer();
  const { positions } = await import("../../ui/js/ringside-pose.mjs");
  const m = { move: "power", winner: 1, finish: "Clean Pinfall", tags: true };
  for (const side of [0, 1]) {
    const track = match.timeline(m, side);
    for (const member of [0, 1]) {
      const at = (time) => positions(m, side, track, time, match, member);
      let last = at(11);
      for (let i = 1; i <= 270; i++) {
        const now = at(11 + i / 60);
        assert.ok(Math.hypot(last.x - now.x, last.y - now.y, last.z - now.z) < 0.09);
        last = now;
      }
      // The fresh partner has taken over. The other is out on the apron.
      const { x, z } = at(16);
      assert.ok(member ? x > -1 : Math.abs(x) + Math.abs(z) > 3.454);
    }
  }
});

test("a face stays with the original identity after a rename", async () => {
  const { likeness } = await import("../../ui/js/ringside-model.mjs");
  const kane = { uid: "RM004", name: "Victor Kane", look: {} };
  assert.deepEqual(likeness(kane), likeness({ ...kane, name: "A new name" }));
  assert.notDeepEqual(likeness(kane), likeness({ ...kane, uid: "RM005" }));
});

test("neither the official nor the lifting arm flips on the way down", async () => {
  const { match } = studioCareer();
  const { positions, official, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const m = { move: "power", winner: 0, finish: "Clean Pinfall" };
  const track = match.timeline(m, 0);
  for (const model of ["male", "female"]) {
    const rest = require("../../assets/ringside/" + model + ".json").map((v) => new Vector3(...v));
    const joints = rest.map(() => new Matrix4());
    for (const actor of [(t) => positions(m, 0, track, t, match), (t) => official(m, t, match)]) {
      let previous;
      for (let frame = 19 * 60; frame < 24 * 60; frame++) {
        const p = actor(frame / 60);
        poseRig(joints, rest, p);
        const elbows = [6, 12].map((j) => rest[j].clone().applyMatrix4(joints[j]));
        if (previous)
          elbows.forEach((e, i) =>
            assert.ok(
              e.distanceTo(previous[i]) < 0.165,
              model + " elbow " + i + " moved " + e.distanceTo(previous[i]) + "m in 1/60s at " + frame / 60,
            ),
          );
        previous = elbows;
      }
    }
  }
});

test("the report casts the selected official with a stable fallback for old shows", async () => {
  const { refereeCast } = await import("../../ui/js/ringside-arena.mjs");
  assert.equal(refereeCast("Sandra Steel").uid, "r_sandra_steel");
  assert.equal(refereeCast("Eddie Quickcount").uid, "r_eddie_quick");
  assert.equal(refereeCast("Marta Grit").look.frame, "female");
  assert.equal(refereeCast("Barry Bump").look.official, true);
  assert.deepEqual(refereeCast(), refereeCast("Unknown"));
});

test("full match clock, two walkouts, named exchanges and replay respect the booked finish", () => {
  const { S, R, match, promotion } = studioCareer();
  const revision = S.getRevision();
  for (const minutes of [1, 7, 13, 180]) {
    const [s] = promotion.resolve([
      {
        type: "Match",
        participants: "Victor Kane vs. L. Cross",
        winner: "L. Cross",
        finish: "Clean Pinfall",
        mins: minutes,
      },
    ]);
    const [m] = match.bouts([s], R.load());
    const show = match.program(m, true);
    assert.equal(show.bell, 15.5 + 60 * minutes);
    assert.equal(show.at(3).beat.walk, 0);
    assert.equal(show.at(9).beat.walk, 1);
    assert.equal(show.at(show.bell).label, m.result);
    assert.equal(show.at(show.bell).elapsed, minutes * 60);
    assert.equal(show.at(show.closing).t, match.closing);
    assert.equal(show.at(show.duration).t, match.duration);
    assert.equal(show.sounds.filter((e) => e.sound === "mat").length, 3);
    assert.ok(show.sounds.every((e, i) => !i || show.sounds[i - 1].at <= e.at));
    if (minutes === 1) continue;
    const beats = show.chapters.map((e) => show.at(e.at).beat).filter((b) => b?.key);
    for (const k of ["drag", "turn", "suplex", "chokeslam", "powerbomb", "rebound", "counter"])
      assert.ok(
        beats.some((b) => b.key === k),
        k,
      );
    assert.ok(beats.at(-1).fatigue[0] > beats[0].fatigue[0]);
    const b = beats.find((e) => e.key === "counter");
    const miss = b.hits.find((h) => h[3]);
    assert.ok(miss);
    assert.equal(show.at(b.start + b.length * miss[0]).label, "Ducks under");
    assert.equal(
      show.sounds.some((e) => e.sound === "strike" && Math.abs(e.at - b.start - b.length * miss[0]) < 0.001),
      false,
    );
    const short = match.program(m);
    assert.equal(short.duration, 27);
    const [archived] = match.bouts(
      [
        {
          ...s,
          participantIds: m.teams.flat().map((a) => a.uid),
          roles: m.teams.flat().map((a) => R.load().find((w) => w.id === a.uid).role),
          startFatigue: m.teams.flat().map((a) => a.fatigue),
        },
      ],
      [],
    );
    assert.deepEqual(match.program(archived, true).sounds, show.sounds);
  }
  assert.equal(S.getRevision(), revision);
});

test("dry runs reach the right tag member, preserve tap-outs, and keep a draw unscored", () => {
  const { S, R, L, match, promotion } = studioCareer();
  const card = L.proposal(S.getTitles()[2], "defence", ["team:weather"], ["b"]).card;
  const [tag] = match.bouts(promotion.resolve(card), R.load());
  const show = match.program(tag, true);
  const switchAt = show.chapters.find((c) => c.title === "Tag exchange").at;
  assert.ok(show.at(switchAt - 0.1).t < match.tagAt);
  assert.ok(show.at(switchAt + 2).t > match.tagAt);
  for (const finish of ["Clean Submission", "DQ", "Time Limit Draw"]) {
    const m = { ...tag, finish, winner: finish === "Time Limit Draw" ? -1 : 0 };
    const run = match.program(m, true);
    assert.equal(run.sounds.filter((e) => e.sound === "mat").length, 0);
    assert.match(run.at(run.bell - 1).label, finish === "Clean Submission" ? /Submission/ : /official/);
  }
});

test("paired samples preserve a common hand target and repeated seeks", async () => {
  const { match, R, promotion } = studioCareer();
  const { positions, exchange } = await import("../../ui/js/ringside-pose.mjs");
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const [m] = match.bouts(
    promotion.resolve([
      {
        type: "Match",
        participants: "Victor Kane vs. L. Cross",
        winner: "L. Cross",
        finish: "Clean Pinfall",
        mins: 5,
      },
    ]),
    R.load(),
  );
  const run = match.program(m, true);
  for (const key of ["drag", "turn"]) {
    const beat = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
    for (let n = 22; n <= 77; n += 5) {
      const f = run.at(beat.start + (beat.length * n) / 100);
      const wrists = [0, 1].map((side) => {
        const base = () => positions(m, side, match.timeline(m, side), f.t, match);
        const p = exchange(base(), side, f, match);
        assert.deepEqual(exchange(base(), side, f, match), p);
        const arm = key === "drag" && side !== beat.offense ? 0 : 1;
        const sign = side ? -1 : 1;
        return p.hands[arm]
          .clone()
          .applyAxisAngle(new Vector3(0, 1, 0), (sign * Math.PI) / 2 + p.yaw)
          .add(new Vector3(sign * p.x, p.y, sign * p.z));
      });
      assert.ok(wrists[0].distanceTo(wrists[1]) < 0.03, key + " grip drifted");
    }
  }
});

test("automatic covers use the wrestler in the ring and the booked time on both playback clocks", () => {
  const { match } = studioCareer();
  const side = (name, fatigue) => ({ uid: name, look: { style: "Striker" }, fatigue });
  const singles = {
    teams: [[side("a", 25)], [side("b", 8)]],
    winner: 0,
    finish: "Pin",
    minutes: 20,
    move: "kick",
  };
  for (const full of [true, false]) {
    const finish = (m) => {
      const run = match.program(m, full);
      return run.at(run.bell - (match.bell - match.count[0])).coverStyle;
    };
    assert.equal(finish(singles), "press");
    assert.equal(finish({ ...singles, winner: 1 }), "hook");
    assert.equal(finish({ ...singles, minutes: 3 }), "hook");
    assert.equal(finish({ ...singles, finish: "Submission" }), undefined);
    const tags = { ...singles, tags: true, teams: [[side("a", 0), side("c", 52)], [side("b", 99), side("d", 8)]] };
    assert.equal(finish(tags), "press");
    assert.equal(finish({ ...tags, winner: 1 }), "hook");
  }
  // The eventual winner may be the one kicking out earlier in the match.
  const run = match.program(singles, true);
  const pin = run.chapters.map(({ at }) => run.at(at).beat).find((b) => b?.key === "cover");
  for (const u of pin.attempt.counts) assert.equal(run.at(pin.start + pin.length * u).coverStyle, "hook");
});

test("escapes follow the referee clock and never count as a result", () => {
  const { S, match, R, promotion } = studioCareer();
  const [source] = match.bouts(
    promotion.resolve([
      {
        type: "Match",
        participants: "Victor Kane vs. L. Cross",
        winner: "Victor Kane",
        mins: 5,
        finish: "Clean Pinfall",
      },
    ]),
    R.load(),
  );
  const rev = S.getRevision();
  for (const minutes of [1, 2, 3, 13, 180]) {
    for (const [winner, finish] of [
      [0, "Clean Pinfall"],
      [1, "Clean Submission"],
      [-1, "Time Limit Draw"],
    ]) {
      const m = { ...source, minutes, winner, finish, result: "booked result" };
      const run = match.program(m, true);
      const getBeat = (key) => run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
      const cover = getBeat("cover"),
        lock = getBeat("wristlock"),
        knee = getBeat("knee");
      assert.ok(lock && knee && cover);
      assert.ok(lock.start < knee.start && knee.start < cover.start);
      const at = (b, u) => b.start + b.length * u;
      const escape = at(cover, cover.attempt.escape);
      const [one, two] = cover.attempt.counts.map((f) => at(cover, f));
      assert.deepEqual(
        Array.from(
          run.sounds.filter((e) => e.sound === "count"),
          (e) => e.at,
        ),
        [one, two],
      );
      assert.ok(Math.abs(two - one - 0.78) < 1e-6 && escape > two && escape < two + 0.78);
      assert.equal(run.at(one - 0.01).call, 0);
      assert.equal(run.at(one).call, 1);
      assert.equal(run.at(two).call, 2);
      assert.equal(run.at(escape).label, "Kickout!");
      assert.equal(run.at(escape).call, 0);
      assert.equal(run.at(two).call, 2);
      assert.equal(run.at(at(lock, lock.attempt.escape)).label, "Rope break!");
      assert.equal(run.at(at(knee, knee.hits[0][0])).label, "Knee to the body");
      assert.ok(!run.sounds.some((e) => e.sound === "bell" && e.at > 15.5 && e.at < run.bell));
      assert.equal(run.at(run.bell).label, m.result);
      assert.equal(run.bell, 15.5 + 60 * minutes);
      assert.equal(
        match.program(m).sounds.some((e) => e.sound === "count"),
        false,
      );
    }
  }
  for (const format of ["Ladder Match", "Cage Match", "Hardcore Match", "Squash Match"]) {
    const run = match.program({ ...source, format }, true);
    const keys = run.chapters.map((c) => run.at(c.at).beat?.key);
    assert.ok(!keys.includes("wristlock"));
    assert.equal(keys.includes("cover"), /Cage|Hardcore/.test(format));
  }
  assert.equal(S.getRevision(), rev);
});

test("an offset tie-up separates the inside shoulders while both boots stay planted", async () => {
  const { match } = studioCareer();
  const { contact } = await import("../../ui/js/ringside-contact.mjs");
  const { stance, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const joints = require("../../assets/ringside/male.json").map((p) => new Vector3(...p));
  const rigs = [0, 1].map(() => ({ joints, scale: new Vector3(1, 1, 1) }));
  const poses = rigs.map(() => ({ ...stance(), x: -0.047, z: 0.215, spine: 0, twist: 0 }));
  const feet = () => poses.map((p) => p.feet.map((f) => new Vector3(p.x + f.z, p.y + f.y, p.z - f.x)));
  const gap = () => {
    const inside = poses.map((p, i) => {
      const m = joints.map(() => new Matrix4());
      poseRig(m, joints, p, true);
      const q = joints[5].clone().applyMatrix4(m[2]);
      const s = i ? -1 : 1;
      return new Vector3(s * (p.x + q.z), p.y + q.y, s * (p.z - q.x));
    });
    return inside[0].distanceTo(inside[1]);
  };
  const planted = feet();
  assert.ok(gap() < 0.08);
  contact(poses, rigs, { t: 5.5 }, { winner: 0, finish: "Pin" }, match);
  assert.ok(gap() > 0.158, "the shoulders still cross despite clear torsos");
  for (const [i, pair] of feet().entries())
    for (const [j, foot] of pair.entries()) assert.ok(foot.distanceTo(planted[i][j]) < 1e-6);
});

test("the paired solver tracks different heights, preserves misses and is independent of seek order", async () => {
  const { match } = studioCareer();
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const m = {
    teams: ["Striker", "Technician"].map((style, i) => [{ uid: String(i), look: { style }, fatigue: 20 }]),
    winner: 0,
    finish: "Clean Pinfall",
    minutes: 5,
    move: "kick",
  };
  const tracks = [match.timeline(m, 0), match.timeline(m, 1)];
  const rigs = ["female", "male"].map((name, i) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
    scale: new Vector3(i ? 1.14 : 0.92, i ? 1 : 0.93, 1),
  }));
  const run = match.program(m, true);
  const moves = run.chapters.map((c) => run.at(c.at).beat).filter((b) => b?.key);
  const read = (f) =>
    activePoses(m, tracks, rigs, f, match).map((p, i) => {
      const { joints, scale } = rigs[i];
      const matrices = joints.map(() => new Matrix4());
      poseRig(matrices, joints, p);
      const s = i ? -1 : 1;
      return joints.map((v, j) =>
        v
          .clone()
          .applyMatrix4(matrices[j])
          .multiply(scale)
          .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + (s * Math.PI) / 2)
          .add(new Vector3(p.x * s, p.y * scale.y, p.z * s)),
      );
    });
  for (let pass = 0; pass < 2; pass++) {
    rigs.reverse();
    // The far leg comes up in front of the shoulder, held behind the knee, and
    // the near one stays down. Check both pinning sides.
    for (const offense of [0, 1]) {
      const beat = { ...moves.find((b) => b.key === "cover"), offense };
      for (const u of beat.attempt.counts) {
        const pair = read({ ...run.at(beat.start + u * beat.length), beat, u });
        const top = pair[offense],
          pinned = pair[1 - offense],
          knee = pinned[offense ? 9 : 15];
        const arm = offense ? 11 : 5;
        assert.ok(knee.y > pinned[offense ? 15 : 9].y + 0.2, "raises the near leg");
        assert.ok(pinned[offense ? 16 : 10].y < 0.21, "near boot leaves the mat");
        const spine = top[3].clone().sub(top[1]).normalize();
        const ahead = knee.clone().sub(top[arm]).dot(spine);
        assert.ok(ahead > 0.1, "knee sits beside the armpit, not in front of the shoulder: " + ahead);
        const across = (joint) => top[joint].clone().sub(knee).dot(spine);
        assert.ok(across(arm + 1) < -0.08 && across(arm + 2) > 0.06, "arm should pass behind the knee");
        assert.ok(top[offense ? 40 : 25].distanceTo(knee) < 0.22, "fingers lose the hooked knee");
        const frame = { ...run.at(beat.start + u * beat.length), beat, u };
        const press = read({ ...frame, coverStyle: "press" });
        const back = press[1 - offense];
        for (const ankle of [10, 16]) assert.ok(back[ankle].y < 0.21, "tired cover lifts a boot");
        for (const wrist of [7, 13]) {
          const fingers = wrist === 7 ? 25 : 40;
          const forearm = back[wrist].clone().sub(back[wrist - 1]);
          const hand = back[fingers].clone().sub(back[wrist]);
          assert.ok(hand.dot(forearm) > 0, "resting hand folds back over the wrist");
        }
        assert.ok(press[offense][0].y < top[0].y - 0.038, "the tired wrestler should sink into the cover");
        assert.deepEqual(read(frame), pair, "reviewing the press changed the original grip");
      }
    }
    for (const [t, s, type] of match.events(m)) {
      const pair = read({ t });
      const tip = pair[s][type === "jab" ? 7 : type === "cross" ? 13 : 16];
      const other = pair[1 - s];
      const punch = type === "jab" || type === "cross";
      const goal = other[type === "kick" ? 2 : 4];
      const distance = goal.distanceTo(tip);
      // The wrist stops a fist length short of the face. strike.test.cjs
      // checks the skinned hand and sole against the receiving surface.
      const range = punch ? [0.255, 0.276] : type === "kick" ? [0.3, 0.338] : [0.224, 0.27];
      assert.ok(distance >= range[0] && distance <= range[1], type + " gap " + distance);
      if (punch) {
        assert.ok(Math.abs(tip.y - goal.y) < 0.068);
        // A punch can reach the correct height with the forearm pointing
        // straight up. Check extension at the actual contact frame as well.
        const j = type === "jab" ? 5 : 11;
        const arm = pair[s];
        const span = arm[j].distanceTo(arm[j + 1]) + arm[j + 1].distanceTo(tip);
        assert.ok(arm[j].distanceTo(tip) > span * 0.88, type + " elbow too folded");
      }
      if (type === "jab") {
        const guard = pair[s][13];
        assert.ok(guard.y > pair[s][4].y - 0.213, "jab drops the rear guard");
        for (const dt of [-0.145, 0.143]) {
          const wrist = read({ t: t + dt })[s][7];
          assert.ok(wrist.distanceTo(tip) > 0.266, "jab hangs at extension");
        }
      }
      for (const dt of [-0.062, 0.062]) {
        const drift = pair[s][10].distanceTo(read({ t: t + dt })[s][10]);
        assert.ok(drift < 0.029, type + " support foot " + drift);
      }
    }
    const counter = moves.find((b) => b.key === "counter");
    const [phase, s] = counter.hits.find((hit) => hit[3]);
    const miss = read(run.at(counter.start + phase * counter.length));
    assert.ok(miss[s][13].distanceTo(miss[1 - s][4]) > 0.236);
    // Check that the moving arm crosses the upper chest.
    const line = moves.find((b) => b.key === "rebound");
    const [contactAt, side, type] = line.hits[0];
    assert.equal(type, "clothesline");
    const strike = line.start + contactAt * line.length;
    const land = line.start + line.landing * line.length;
    assert.ok(Math.abs(land - strike - 0.356) < 1e-6);
    assert.ok(run.sounds.some((e) => e.sound === "strike" && Math.abs(e.at - strike) < 1e-6));
    assert.ok(run.sounds.some((e) => e.sound === "slam" && Math.abs(e.at - land) < 1e-6));
    const atHit = read(run.at(strike));
    const arm = atHit[side],
      target = atHit[1 - side];
    const chest = target[2].clone().lerp(target[3], 0.63);
    const distance = (a, b) => {
      const segment = b.clone().sub(a);
      const fraction = chest.clone().sub(a).dot(segment) / segment.lengthSq();
      return a
        .clone()
        .lerp(b, Math.max(0, Math.min(1, fraction)))
        .distanceTo(chest);
    };
    const gap = Math.min(distance(arm[5], arm[6]), distance(arm[6], arm[7]));
    assert.ok(gap > 0.125 && gap < 0.226, "arm misses the upper chest or passes through it");
    assert.ok(arm[7].distanceTo(target[4]) > 0.21, "wrist punches through face");
    const atMat = read(run.at(land));
    assert.ok((atMat[side][0].x - arm[0].x) * (side ? -1 : 1) > 0.31, "runner stops at contact");
    const fallen = atMat[1 - side];
    assert.ok(fallen[4].y < 0.31 && fallen[0].y < 0.18);
    assert.ok(read(run.at(land + 0.14))[1 - side][10].y > fallen[10].y + 0.132, "boots settle too soon");
    // Winded, the receiver stays down for a second, rises where the fall
    // ended and is standing in time to hand over to the next exchange.
    const hips = (time) => read(run.at(time))[1 - side][0];
    assert.ok(hips(land + 1).y < 0.3, "pops straight back up");
    const rising = hips(line.start + 0.9 * line.length);
    assert.ok(rising.y > 0.38, "still flat late in the exchange");
    assert.ok(Math.hypot(rising.x - fallen[0].x, rising.z - fallen[0].z) < 0.12, "glides while kneeling");
    assert.ok(hips(line.start + 0.97 * line.length).y > 0.77, "not up for the handover");
    assert.deepEqual(read(run.at(strike)), atHit);
    const along = (a, b, p) => {
      const way = b.clone().sub(a);
      const part = Math.max(0, Math.min(1, p.clone().sub(a).dot(way) / way.lengthSq()));
      return a.clone().lerp(b, part).distanceTo(p);
    };
    // Clearance is measured between the animated skull pivots throughout recovery too.
    for (const key of ["suplex", "powerbomb", "chokeslam"]) {
      const beat = { ...moves.find((b) => b.key === key), offense: 0 };
      const sample = (u) => ({ ...run.at(beat.start + u * beat.length), beat, u });
      if (key === "suplex") {
        for (const u of [0.26, 0.27]) {
          const [a, b] = read(sample(u));
          // The draped arm goes over the near shoulder and behind the neck.
          const throat = a[3].clone().lerp(a[4], 0.5);
          assert.ok(along(b[6], b[7], throat) > 0.08, "draped arm crosses the throat");
          const chest = a[1].clone().lerp(a[2], 0.6);
          for (const j of [6, 7]) assert.ok(b[j].y > chest.y + 0.2, "draped arm crosses the chest");
          assert.ok(b[7].y - a[11].y > 0.11, "wrist falls below the upper shoulder");
        }
      }
      for (let i = 0; i <= 200; i++) {
        const u = i / 200;
        const pair = read(sample(u));
        const clearance = pair[0][4].distanceTo(pair[1][4]);
        assert.ok(clearance > 0.3, key + " head clearance " + clearance + " at " + u);
      }
      const before = (sec) => read(sample(beat.landing - sec / beat.length));
      const [low, high] = { suplex: [1.92, 1.17], powerbomb: [1.93, 0.98], chokeslam: [1.48, 0.8] }[key];
      const crouch = before(low),
        top = before(high);
      for (const j of [9, 15]) {
        const angle = (rig) =>
          rig[j - 1]
            .clone()
            .sub(rig[j])
            .angleTo(rig[j + 1].clone().sub(rig[j]));
        assert.ok(angle(top[0]) - angle(crouch[0]) > 0.52, key + " has too little knee drive");
        assert.ok(crouch[1][j + 1].y < 0.112, key + " feet float before pickup");
      }
      // Measure solved wrist pivots against the supporting body part.
      // Leave space for the skin and palm between the two skeletons.
      const [lifter, lifted] = top;
      const grip = (wrist, anchor, min, max) => {
        const gap = lifter[wrist].distanceTo(anchor);
        assert.ok(gap >= min && gap <= max, key + " wrist " + wrist + " gap " + gap);
      };
      if (key === "chokeslam") {
        // One wrist in front of the throat, the other outside the near hip.
        grip(13, lifted[3], 0.08, 0.17);
        grip(7, lifted[0], 0.2, 0.32);
      } else if (key === "suplex") {
        // The near arm is locked round the neck and the far hand has the ribs.
        // The opponent's draped arm lies behind the lifter's neck, never in it.
        grip(7, lifted[3], 0.08, 0.2);
        grip(13, lifted[2], 0.12, 0.3);
        const throat = lifter[3].clone().lerp(lifter[4], 0.5);
        assert.ok(along(lifted[6], lifted[7], throat) > 0.08, "draped forearm passes through the neck");
        // Check continuity across the exact end of contact, which can
        // otherwise hide a popped elbow inside a fast 60 Hz frame.
        const release = (0.714 * (0.62 - 0.572)) / 0.13;
        const elbow = (time) => before(time)[1][6];
        assert.ok(elbow(release + 0.0001).distanceTo(elbow(release - 0.0001)) < 0.003);
      } else {
        grip(7, lifted[14].clone().lerp(lifted[15], 0.27), 0.11, 0.18);
        grip(13, lifted[8].clone().lerp(lifted[9], 0.27), 0.11, 0.18);
      }
      if (key !== "suplex") {
        const lift = read(sample(0.48))[0];
        const impact = read(sample(0.62))[0];
        // The classic powerbomb drives down on to both knees and comes up
        // through a half kneel. Its boots stay planted under load until the
        // kneel begins.
        const rise = read(sample(key === "powerbomb" ? 0.85 : 0.77))[0];
        const planted = key === "powerbomb" ? read(sample(0.59))[0] : impact;
        for (const foot of [10, 16])
          assert.ok(planted[foot].distanceTo(lift[foot]) < 0.024, key + " foot moved under load");
        if (key === "powerbomb")
          for (const knee of [9, 15]) assert.ok(impact[knee].y < 0.2, "powerbomb lands without kneeling");
        for (const wrist of [7, 13])
          assert.ok(impact[wrist].y < impact[2].y, key + " returned to guard before impact");
        assert.ok(rise[0].y > impact[0].y + 0.12, key + " attacker fell backwards");
      }
    }
    for (const beat of moves) {
      const at = (u) => run.at(beat.start + u * beat.length);
      const first = read(at(0.436));
      read(at(0.81));
      assert.deepEqual(read(at(0.436)), first, beat.key + " changed on seek");
    }
  }
});

test("a close tie-up separates the torsos without moving the planted boot targets", async () => {
  const { match } = studioCareer();
  const { contact } = await import("../../ui/js/ringside-contact.mjs");
  const { stance } = await import("../../ui/js/ringside-pose.mjs");
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const joints = require("../../assets/ringside/male.json").map((p) => new Vector3(...p));
  const rigs = [0.92, 1.14].map((width) => ({ joints, scale: new Vector3(width, 1, 1) }));
  const poses = rigs.map(() => ({ ...stance(), x: -0.102, spine: 0, twist: 0 }));
  const boots = () => poses.map((p) => p.feet.map((foot) => [p.x + foot.z, p.y + foot.y]));
  const before = boots();
  contact(poses, rigs, { t: 5.5 }, { winner: 0, finish: "Pin" }, match);
  assert.ok(-poses[0].x - poses[1].x > 0.294);
  assert.ok(poses[0].x < poses[1].x, "the lighter wrestler should yield more");
  const after = boots();
  for (const side of [0, 1])
    for (const boot of [0, 1])
      for (const axis of [0, 1])
        assert.ok(Math.abs(after[side][boot][axis] - before[side][boot][axis]) < 1e-6);
});

test("both meshes skin all ten fingers and close the grip without changing bone lengths", async () => {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { stance, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { jointCount } = await import("../../ui/js/ringside-hands.mjs");
  for (const name of ["male", "female"]) {
    const rig = require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p));
    assert.equal(rig.length, jointCount);
    const mesh = fs.readFileSync("assets/ringside/" + name + ".bin");
    const used = new Set();
    for (let v = 0; v < mesh.readUInt32LE(); v++) {
      const at = 4 + 24 * v;
      let total = 0;
      for (let j = 0; j < 4; j++) {
        const w = mesh[at + 20 + j];
        total += w;
        if (w) used.add(mesh[at + 16 + j]);
      }
      assert.equal(total, 255);
    }
    for (let j = 17; j < jointCount; j++) assert.ok(used.has(j), "missing finger weights " + j);
    assert.ok(Math.max(...used) < jointCount);
    const matrices = rig.map(() => new Matrix4());
    const pose = stance();
    function hand(curl) {
      pose.curl.fill(curl);
      poseRig(matrices, rig, pose);
      return rig.map((v, i) => v.clone().applyMatrix4(matrices[i]));
    }
    const open = hand(0),
      closed = hand(1);
    for (const i of [0, 1]) {
      const wrist = 7 + i * 6;
      for (let digit = 0; digit < 5; digit++) {
        const root = 17 + 15 * i + 3 * digit,
          end = root + 2;
        assert.ok(open[root].distanceTo(closed[root]) < 1e-6);
        assert.ok(open[end].distanceTo(closed[end]) > 0.035);
        if (digit > 0)
          assert.ok(open[end].distanceTo(open[wrist]) > closed[end].distanceTo(closed[wrist]) + 0.025);
        for (const points of [open, closed, hand(0.45)]) {
          for (const j of [root, root + 1])
            assert.ok(Math.abs(points[j].distanceTo(points[j + 1]) - rig[j].distanceTo(rig[j + 1])) < 1e-6);
        }
      }
    }
    assert.deepEqual(hand(0), open);
  }
});

test("hands catch, tighten and release on the match clock and a fall accelerates until impact", async () => {
  const { match: M } = studioCareer();
  const { positions, exchange, official } = await import("../../ui/js/ringside-pose.mjs");
  const m = {
    teams: ["Powerhouse", "Striker"].map((style, i) => [{ uid: String(i), look: { style }, fatigue: 25 }]),
    winner: 0,
    move: "power",
    finish: "Pin",
    minutes: 5,
  };
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  const opening = (t) => positions(m, 0, tracks[0], t, M);
  assert.ok(opening(5.08).curl[0] < 0.16);
  assert.ok(opening(5.55).curl[0] > 0.62);
  assert.equal(opening(7.46).curl[0], 1);
  assert.ok(opening(7.75).curl[0] < 0.7);
  const run = M.program(m, true);
  const find = (key) => run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
  for (const key of ["powerbomb", "suplex", "chokeslam"]) {
    const beat = find(key);
    const impact = beat.start + beat.length * beat.landing;
    assert.ok(run.sounds.some((e) => e.sound === "slam" && Math.abs(e.at - impact) < 1e-6));
    const sample = (t, lead) => {
      const side = lead ? beat.offense : 1 - beat.offense;
      const f = run.at(beat.start + t * (key === "suplex" ? 0.79 : 1) * beat.length);
      return exchange(positions(m, side, tracks[side], f.t, M), side, f, M);
    };
    assert.ok(sample(0.2, true).curl[1] < 0.18);
    assert.ok(sample(0.44, true).tension[1] > 0.95);
    assert.ok(sample(0.62, true).curl[1] < 0.14);
    const hip = (t) => sample(t, false).y;
    assert.ok(hip(0.61) - hip(0.62) > hip(0.58) - hip(0.59), key);
    assert.ok(hip(0.637) > hip(0.62) + 0.025, key);
    assert.ok(Math.abs(hip(0.68) - hip(0.62)) < 0.01, key);
  }
  const lock = find("wristlock");
  const t = lock.start + lock.length * lock.attempt.escape;
  const side = 1 - lock.offense;
  const grip = (at) => {
    const f = run.at(at);
    return exchange(positions(m, side, tracks[side], f.t, M), side, f, M).curl[1];
  };
  assert.ok(grip(t) > 0.64);
  assert.ok(grip(t + 0.1 * lock.length) < 0.3);
  const cover = find("cover");
  for (const phase of cover.attempt.counts) {
    const f = run.at(cover.start + phase * cover.length);
    assert.ok(official(m, f.t, M, f).curl.every((c) => c < 0.03));
  }
});

test("impact physics follows the receiver, preserves holds and ignores misses", async () => {
  const { match: M } = studioCareer();
  const { reactToImpact } = await import("../../ui/js/ringside-ragdoll.mjs");
  const { stance } = await import("../../ui/js/ringside-pose.mjs");
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const rigs = ["male", "female"].map((name, i) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
    scale: new Vector3(i ? 1.14 : 0.92, i ? 0.93 : 1, 1),
  }));
  const reference = () => [stance(), stance()];
  for (const hitter of [0, 1]) {
    const receiver = 1 - hitter;
    function exchange(seconds, kind = "cross", missed = false) {
      const pair = reference();
      const beat = { key: "counter", length: 6, start: 9, hits: [[0.5, hitter, kind, missed]] };
      reactToImpact(pair, rigs, {}, { beat, u: 0.5 + seconds / beat.length }, M, reference);
      assert.deepEqual(pair[hitter], stance(), "impulse applied to the attacker");
      return pair[receiver];
    }
    for (const dt of [-0.01, 0, 0.51]) assert.deepEqual(exchange(dt), stance());
    assert.deepEqual(exchange(0.13, "cross", true), stance());
    const first = exchange(0.12);
    assert.ok(first.hitReaction > 0.45);
    assert.deepEqual(first.feet, stance().feet, "a standing hit unplanted the boots");
    assert.ok(first.hands[0].distanceTo(stance().hands[0]) > 0.04);
    assert.ok(first.look * exchange(0.12, "jab").look < 0, "jab and cross turn the same way");
    assert.ok(exchange(0.06, "kick").nod > 0, "body shot should fold forward");
    assert.deepEqual(exchange(0.1, "knee").hands, stance().hands);
    assert.ok(exchange(0.44).hitReaction < first.hitReaction * 0.1);
    assert.deepEqual(exchange(0.12), first, "seek changed the physical pose");
  }
});

test("the same fall carries different momentum into the legs and returns control for a cover", async () => {
  const { match: M } = studioCareer();
  const { reactToImpact } = await import("../../ui/js/ringside-ragdoll.mjs");
  const { fallPlan } = await import("../../ui/js/ringside-fall.mjs");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { stance } = await import("../../ui/js/ringside-pose.mjs");
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const joints = require("../../assets/ringside/male.json").map((p) => new Vector3(...p));
  const rigs = [0, 1].map(() => ({ joints, scale: new Vector3(1, 1, 1) }));
  const m = { winner: 0, finish: "Pin", move: "power" };
  const beat = { start: 10, length: 8, offense: 0, key: "powerbomb", landing: 0.62, variant: 1 };
  function drop(dt, speed) {
    // Identical landing pose, different measured approach velocity.
    const sample = ({ u }) => {
      const p = stance();
      p.y = 0.16 + (beat.landing - u) * beat.length * speed;
      p.pitch = -Math.PI / 2;
      for (const foot of p.feet) foot.applyAxisAngle(new Vector3(1, 0, 0), p.pitch);
      return [stance(), p];
    };
    const pair = sample({ u: beat.landing });
    reactToImpact(pair, rigs, m, { beat, u: beat.landing + dt / beat.length }, M, sample);
    return pair[1];
  }
  const fast = drop(0.17, 6.2);
  assert.ok(fast.feet[0].y > drop(0.17, 2.5).feet[0].y + 0.04);
  assert.ok(fast.feet[0].y > drop(0.51, 6.2).feet[0].y);
  // The body is still down when the partial reaction used to let go. The
  // authored recovery has it back once the fall's own tail runs out.
  assert.notDeepEqual(drop(0.64, 6.2), drop(0, 6.2));
  assert.deepEqual(drop(fallPlan.tail.powerbomb, 6.2), drop(0, 6.2));
  const run = (match, t) =>
    activePoses(
      match,
      [0, 1].map((i) => M.timeline(match, i)),
      rigs,
      { t },
      M,
    );
  const react = run(m, 20.39);
  assert.ok(react[1].hitReaction > 0.5 && !react[0].hitReaction);
  assert.ok(!run(m, M.count[0])[1].hitReaction);
  assert.ok(!run({ ...m, finish: "DQ" }, 20.39)[1].hitReaction);
  assert.ok(!run({ ...m, winner: -1 }, 20.39)[1].hitReaction);
  assert.deepEqual(run(m, 20.39), react);
});

test("the canvas depresses locally, rolls out to a pinned edge and resets on a seek", async () => {
  const { canvasDeck, landing } = await import("../../ui/js/ringside-canvas.mjs");
  const { match: M } = studioCareer();
  const m = { winner: 1, move: "aerial", finish: "Pin" };
  assert.equal(landing(m, { t: 16.7 }, M), null);
  assert.equal(landing(m, { t: 16.77 }, M).frame.t, 16.71);
  const finish = landing(m, { t: 20.3 }, M);
  assert.equal(finish.receiver, 0);
  assert.equal(finish.frame.t, 20.25);
  assert.equal(landing(m, { t: 21.25 }, M), null);
  assert.equal(landing({ ...m, winner: -1 }, { t: 20.3 }, M), null);
  assert.equal(landing(m, { t: 20.3, beat: { key: "flurry" } }, M), null);

  const deck = canvasDeck();
  const { position, normal } = deck.geometry.attributes;
  const loads = [{ x: 0, z: 0, dx: 0.55, dz: 0, weight: 1 }];
  deck.update(finish, loads);
  const first = position.array.slice();
  const low = deck.height(0, 0);
  assert.ok(low < -0.075 && low > -0.09);
  assert.ok(deck.height(0.5, 0) < -0.07, "load is spread along the back");
  assert.ok(Math.abs(deck.height(0, 1.26)) < 0.001, "wave has not arrived");
  deck.update({ dt: 0.17 }, loads);
  assert.ok(deck.height(0, 0) > 0.02, "centre rebounds");
  deck.update({ dt: 0.225 }, loads);
  assert.ok(deck.height(0, 1.26) < -0.01, "ripple travels out");
  assert.ok(normal.array.every(Number.isFinite));
  // The live deck is rotated 45 degrees. Check both interpolation
  // triangles and the perimeter against the actual rendered mesh.
  const stride = Math.sqrt(position.count);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    if (i < stride || i >= position.count - stride || i % stride === 0 || i % stride === stride - 1)
      assert.equal(position.getY(i), 0);
    assert.ok(Math.abs(deck.height(x, z) - position.getY(i)) < 1e-6);
  }
  const triangles = deck.geometry.index.array;
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.subarray(i, i + 3);
    const centre = (axis) => (position[axis](a) + position[axis](b) + position[axis](c)) / 3;
    assert.ok(Math.abs(deck.height(centre("getX"), centre("getZ")) - centre("getY")) < 1e-6);
  }
  deck.update(finish, loads);
  assert.deepEqual(position.array, first);
  deck.update(null);
  assert.ok(position.array.every((v, i) => i % 3 !== 1 || v === 0));
  assert.equal(deck.height(0.15, 0), 0);
});

test("each landing follows the loaded canvas and mirrors the trailing leg", async () => {
  const { match: M } = studioCareer();
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { landing, canvasDeck, footprints, followCanvas } = await import("../../ui/js/ringside-canvas.mjs");
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const m = {
    teams: [
      [{ uid: "one", look: { style: "Powerhouse" }, fatigue: 30 }],
      [{ uid: "two", look: { style: "Striker" }, fatigue: 55 }],
    ],
    minutes: 3,
    move: "kick",
    winner: 0,
    finish: "Pin",
  };
  const rigs = ["female", "male"].map((name, i) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
    scale: new Vector3(i ? 1.14 : 0.92, i ? 1 : 0.93, 1),
  }));
  const tracks = [0, 1].map((i) => M.timeline(m, i));
  const run = M.program(m, true);
  const moves = run.chapters.map((c) => run.at(c.at).beat);
  const deck = canvasDeck();
  for (const key of ["powerbomb", "chokeslam", "suplex", "rebound"]) {
    const source = moves.find((b) => b?.key === key);
    for (const offense of [0, 1])
      for (const variant of [1, -1]) {
        const beat = { ...source, offense, variant };
        const at = (dt) => ({ ...run.at(beat.start), beat, u: beat.landing + dt / beat.length });
        const read = (frame) => activePoses(m, tracks, rigs, frame, M);
        assert.equal(landing(m, at(-0.002), M), null);
        const hit = landing(m, at(0.05), M);
        const { receiver } = hit;
        const loads = footprints(hit, read(hit.frame), rigs);
        assert.equal(loads.length, key === "suplex" ? 2 : 1);
        deck.update(hit, loads);
        for (const { x, z } of loads) assert.ok(deck.height(x, z) < -0.045, key);
        const { scale, joints } = rigs[receiver];
        const p = read(at(0.05))[receiver];
        const before = p.y;
        followCanvas(p, scale, receiver, deck.height);
        assert.ok((p.y - before) * scale.y < -0.04, key + " floats over the canvas");
        const q = read(at(0.2))[receiver];
        const matrices = joints.map(() => new Matrix4());
        poseRig(matrices, joints, q);
        const y = (j) => joints[j].clone().applyMatrix4(matrices[j]).y;
        assert.ok((y(10) - y(16)) * variant > 0.08, key + " loses leg stagger");
        if (key === "chokeslam") assert.ok(q.y + Math.max(y(7), y(13)) > 0.37);
      }
  }
});

test("drop trajectory accelerates to the mat on the same clock in short and long matches", async () => {
  const { match: M } = studioCareer();
  const { positions, exchange } = await import("../../ui/js/ringside-pose.mjs");
  const m = {
    teams: ["Powerhouse", "Striker"].map((style, i) => [{ uid: String(i), look: { style }, fatigue: 25 }]),
    winner: 0,
    move: "power",
    finish: "Pin",
  };
  const tracks = [0, 1].map((side) => M.timeline(m, side));
  const checkFall = (height, duration, name) => {
    const high = height(-duration);
    const mat = height(0);
    const halfway = height(-duration / 2);
    assert.ok(high - mat > 1.21, name + " loses height before release");
    assert.ok(halfway > mat + 0.66 * (high - mat), name + " floats down");
    const speed = (height(-1 / 60) - mat) * 60;
    assert.ok(speed > 4.1 && speed < 6.6, name + " speed " + speed);
    assert.ok(height(0.023) < mat && height(0.122) > mat + 0.027, name + " mat compression");
  };
  checkFall((s) => positions(m, 1, tracks[1], 20.25 + s, M).y, 0.63, "overhead");
  for (const minutes of [2, 13]) {
    const show = M.program({ ...m, minutes }, true);
    for (const [key, seconds] of [
      ["powerbomb", 0.452],
      ["suplex", 0.714],
      ["chokeslam", 0.426],
    ]) {
      const beat = show.chapters.map((c) => show.at(c.at).beat).find((b) => b?.key === key);
      const receiver = 1 - beat.offense;
      const height = (offset) => {
        const frame = show.at(beat.start + beat.landing * beat.length + offset);
        return exchange(positions(m, receiver, tracks[receiver], frame.t, M), receiver, frame, M).y;
      };
      checkFall(height, seconds, key);
    }
  }
});

test("entrance steps strike the deck and ramp on cue, then stay planted through the weight shift", async () => {
  const { match: M } = studioCareer();
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { entrance, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { ball, boots, soleDepth } = await import("../../ui/js/ringside-boots.mjs");
  const { rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  const teams = ["one", "two"].map((uid) => [{ uid, name: uid, look: { style: "Technician" }, fatigue: 10 }]);
  const m = { teams, minutes: 3, move: "power", winner: 0, finish: "Pin" };
  const run = M.program(m, true);
  assert.ok(!M.program(m, false).sounds.some((c) => c.sound === "footstep"));
  for (const [side, model] of ["male", "female"].entries()) {
    const scale = new Vector3(side ? 1.14 : 0.92, side ? 0.93 : 1, 1);
    const rest = require("../../assets/ringside/" + model + ".json").map((v) => new Vector3(...v));
    const palette = rest.map(() => new Matrix4());
    const pair = boots(rest);
    const { position, joints, weights } = pair.attributes;
    const soles = [[], []];
    for (let i = 0; i < position.count; i++) {
      const j = joints.getX(i);
      assert.ok(j === 10 || j === 16);
      const v = new Vector3().fromBufferAttribute(position, i);
      assert.ok(Math.abs(weights.getX(i) + weights.getY(i) - 1) < 1e-6);
      if (Math.abs(v.y - rest[j].y + soleDepth) < 1e-6) {
        assert.equal(weights.getX(i), 1);
        soles[+(j === 16)].push(v);
      }
    }
    assert.ok(soles.every((points) => points.length >= 8));
    const read = (time, foot) => {
      const p = entrance(run.at(time), side ? -0.578 : 0.578, scale);
      poseRig(palette, rest, p);
      const j = foot ? 16 : 10;
      const world = (v) =>
        v
          .clone()
          .applyMatrix4(palette[j])
          .multiply(scale)
          .add(new Vector3(p.x, p.y * scale.y, p.z));
      // The toes bend at the ball, as in the shader that draws the boot.
      const bent = (v) => {
        const past = v.z - rest[j].z - ball,
          bend = p.flex[foot];
        if (past <= 0) return v;
        return new Vector3(v.x, v.y + past * Math.sin(bend), v.z + past * (Math.cos(bend) - 1));
      };
      const sole = soles[foot].map((v) => world(bent(v)));
      const heights = sole.map((v) => v.y - rampHeight(v.z));
      const at = (z) => world(new Vector3(rest[j].x, rest[j].y - soleDepth, rest[j].z + z));
      return {
        ankle: world(rest[j]),
        low: Math.min(...heights),
        high: Math.max(...heights),
        toes: Math.max(...heights.filter((_, i) => soles[foot][i].z > rest[j].z + ball)),
        heel: at(-0.084),
        ball: at(ball),
      };
    };
    const steps = run.sounds.filter((c) => c.sound === "footstep" && run.at(c.at).beat.walk === side);
    // Two and a half steps a second at this pace is a walk, not a shuffle.
    assert.ok(steps.length >= 12 && steps.length <= 14);
    let previous;
    for (const [i, cue] of steps.entries()) {
      const { foot } = cue.options;
      assert.equal(foot, i % 2);
      const contact = read(cue.at, foot);
      assert.ok(Math.abs(contact.low) < 0.002, model + " missing contact at " + cue.at);
      if (i > 3) {
        // The heel lands first with the toes up, and the foot is flat on the
        // slope soon after.
        assert.ok(contact.toes > 0.06 && contact.high < 0.14, "lands flat-footed");
        const flat = read(cue.at + 0.1, foot);
        assert.ok(flat.high < 0.002, "sole follows the slope from heel to toe");
        assert.ok(contact.ankle.z - previous.z > 0.75, "alternate feet move down the ramp");
        // A walking boot passes close to the floor, but never scuffs it.
        for (let dt = 0.06; dt < 0.3; dt += 0.02)
          assert.ok(read(cue.at - dt, foot).low > (dt < 0.11 ? 0.025 : 0.008), "swing clears ramp");
        for (let dt = 0.02; dt < 0.1; dt += 0.02) {
          const rolling = read(cue.at + dt, foot);
          assert.ok(rolling.heel.distanceTo(contact.heel) < 0.006, "heel slides as it lands");
          assert.ok(Math.abs(rolling.low) < 0.002, "boot leaves the ramp as it rolls down");
        }
      }
      if (i < steps.length - 1) {
        const mid = read(cue.at + 0.1, foot);
        for (const dt of [0.14, 0.2, 0.26, 0.32, 0.38, 0.43]) {
          if (cue.at + dt > run.at(cue.at).beat.start + 6.98) continue;
          const later = read(cue.at + dt, foot);
          assert.ok(later.ball.distanceTo(mid.ball) < 0.004, "loaded boot moved at " + dt);
          assert.ok(Math.abs(later.low) < 0.002, "loaded boot leaves the ramp at " + dt);
          // Up on the ball, the toes stay down and bend.
          assert.ok(later.toes < 0.012, "stands on the tip of the toes at " + dt);
        }
        assert.ok(read(cue.at + 0.43, foot).heel.y - mid.heel.y > 0.03, "heel never comes up");
      }
      assert.deepEqual(read(cue.at, foot), contact, "seek must reconstruct the same plant");
      previous = contact.ankle;
    }
    pair.dispose();
  }
});

test("a turn keeps the supporting heel and toe anchored across different builds", async () => {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { stance, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { footwork } = await import("../../ui/js/ringside-footwork.mjs");
  const up = new Vector3(0, 1, 0);
  const at = (t) => ({ x: 0.29 * t, z: 0.13 * t, yaw: 1.25 * t });
  for (const width of [0.92, 1.14]) {
    const rest = require("../../assets/ringside/male.json").map((p) => new Vector3(...p));
    const matrices = rest.map(() => new Matrix4());
    const scale = new Vector3(width, 1, 1);
    function sample(t) {
      const pose = { ...stance(), ...at(t), y: 0.88 };
      footwork(pose, at, t, scale);
      poseRig(matrices, rest, pose);
      return [-0.08, 0.24].map((z) =>
        rest[10]
          .clone()
          .add(new Vector3(0, -0.09, z))
          .applyMatrix4(matrices[10])
          .multiply(scale)
          .applyAxisAngle(up, pose.yaw + Math.PI / 2)
          .add(new Vector3(pose.x, pose.y, pose.z)),
      );
    }
    const start = sample(0.31);
    for (const t of [0.39, 0.47, 0.54, 0.6]) {
      sample(t).forEach((pt, i) => assert.ok(pt.distanceTo(start[i]) < 0.006, "pivot slipped at " + t));
    }
  }
});

test("a wrestler steps into and back out of a clinch one boot at a time", async () => {
  const { match } = studioCareer();
  const { stance, exchange, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const rest = require("../../assets/ringside/male.json").map((p) => new Vector3(...p));
  const matrices = rest.map(() => new Matrix4());
  const scale = new Vector3(1.14, 1, 1);
  const beat = { key: "clinch", offense: 0, fatigue: [0, 0], length: 8, hits: [], variant: 0 };
  const read = (u) => {
    const p = exchange({ ...stance(), x: -0.84, y: 0.935 }, 0, { time: u * 8, beat, u }, match, scale);
    poseRig(matrices, rest, p);
    return [10, 16].map((i) =>
      rest[i]
        .clone()
        .applyMatrix4(matrices[i])
        .multiply(scale)
        .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + Math.PI / 2)
        .add(new Vector3(p.x, p.y, p.z)),
    );
  };
  const ready = read(0);
  for (const u of [0.04, 0.96]) {
    const [lead, rear] = read(u);
    assert.ok(rear.distanceTo(ready[1]) < 0.002);
    assert.ok(lead.y > 0.14);
  }
  for (const u of [0.08, 0.92]) {
    const [lead, rear] = read(u);
    const boundary = read(u < 0.5 ? 0.12 : 0.88);
    assert.ok(lead.distanceTo(boundary[0]) < 0.002);
    assert.ok(rear.y > 0.14);
  }
});

test("a double booking reads the closer first, and draws break a losing streak", () => {
  for (const closer of ["Raven Blade", "—"]) {
    const { I, show } = inboxCareer();
    const loss = bout("Raven Blade", "J. Strike", "J. Strike");
    show(1, [loss, bout("Raven Blade", "Kayla Stone", closer)]);
    show(2, [loss]);
    I.afterShow(2);
    assert.equal(I.appearances("Raven Blade")[1].result, closer === "—" ? "draw" : "win");
    assert.ok(!I.open().some(m => m.type === "streak" && m.uid === "RM001"));
  }
});

test("similarly spelled wrestlers get separate replies, including imported slug collisions", () => {
  const { S, R, I, show } = inboxCareer();
  const roster = R.load();
  for (const [i, name] of ["Ana A", "Ana-A"].entries()) Object.assign(roster[i], { name, momentum:70 });
  S.setRoster(roster);
  show(1, []);
  show(2, []);
  I.afterShow(2);
  const ids = () => new Set(I.open().map(m => m.id));
  assert.equal(ids().size, 2);
  const save = S.exportPrototypeSave();
  for (const m of save.keys[S.STORAGE_KEYS.inbox].messages) {
    delete m.uid;
    m.id = "msg-2-dates-ana-a";
  }
  S.importPrototypeSave(save);
  S.setWeek(3);
  assert.equal(ids().size, 2);
  for (const id of ids()) I.answer(id, "promise");
  const chosen = I.read().find(m => m.about === "Ana A");
  assert.equal(chosen.uid, "RM001");
  const wrong = { type:"Promo", participants:"Ana A", participantIds:["RM002"] };
  assert.equal(I.appearances("Ana A", [{ week:3, card:[wrong] }]).length,0, "saved ID takes precedence");
  show(3, [wrong]);
  I.afterShow(3);
  assert.equal(I.pendingCommitments()[0].uid, "RM001");
});

test("rematch and headline promises can be earned and delivered in one match, regardless of winner", () => {
  for (const mode of ["booker","gm"]) {
    const { S, R, I, show, morale } = inboxCareer(mode);
    const opener = { ...bout("Raven Blade","J. Strike","Raven Blade", "Dirty Pinfall"), effort:"push" };
    const main = bout("Kayla Stone","Mara Voltage","Kayla Stone");
    S.addShowHistoryEntry({ week:1, scores:[83,74], card:[opener,main] });
    I.afterShow(1);
    assert.deepEqual([...I.open()].map(m=>m.type).sort(),["rematch","spotlight"]);
    S.advanceWeek();
    for (const m of I.open()) I.answer(m.id,"promise");
    const save = S.exportPrototypeSave();
    S.importPrototypeSave(save);
    const runback = bout("Raven Blade","J. Strike","J. Strike");
    const wrong = {...runback,participants:"J. Strike, Raven Blade, Victor Kane"};
    const promo = { type:"Promo", name:"Interview", participants:"L. Cross" };
    const status = card => Object.fromEntries(I.outlook(card).map(x => [x.kind, x.status]));
    assert.deepEqual(status([wrong,main]),{rematch:"pending",spotlight:"pending"});
    assert.deepEqual(status([runback,main]),{rematch:"kept",spotlight:"pending"});
    assert.deepEqual(status([main,runback,promo]),{rematch:"kept",spotlight:"kept"});
    assert.deepEqual(S.exportPrototypeSave().keys,save.keys, "the booking check is read-only");
    const before = morale("Raven Blade");
    show(2,[main,runback,promo]);
    assert.equal(I.afterShow(2).resolved.length,2);
    assert.equal(morale("Raven Blade"),before+6);
    assert.equal(I.afterShow(2).resolved.length,0);
    assert.equal(morale("Raven Blade"),before+6);
    assert.equal(R.load().length,8);
  }
});

test("GM can book a decider after two different singles winners without choosing a third result", () => {
  const { I, show, S } = inboxCareer("gm");
  show(1, [bout("Raven Blade","J. Strike","Raven Blade")]);
  show(2, [bout("J. Strike","Raven Blade","J. Strike")]);
  I.afterShow(2);
  S.setWeek(3);
  const ask = I.open()[0];
  assert.equal(ask.type,"rematch");
  assert.equal(ask.opponentId,"RM005");
  I.answer(ask.id,"promise");
  assert.equal(I.outlook([bout("J. Strike","Raven Blade","—","Competitive result")])[0].status,"kept");
  assert.equal(I.outlook([bout("Kayla Stone","Raven Blade","—","Competitive result")])[0].status,"pending");
});

test("a professional can request early rest, promos are allowed and recovery only happens once", () => {
  for (const deliver of [false,true]) {
    const { I, show, R, S } = inboxCareer();
    const roster = R.load();
    Object.assign(roster[0], { fatigue:53, personality:"Professional" });
    S.setRoster(roster);
    const contest = bout("Raven Blade","Kayla Stone","Raven Blade");
    show(1,[contest]);
    I.afterShow(1);
    S.advanceWeek();
    const ask = I.open()[0];
    assert.equal(ask.type,"rest");
    assert.equal(I.answer(ask.id,"promise").commitment.byWeek,2);
    const before = R.load()[0];
    const card = deliver ? [{ type:"Promo", participants:"Raven Blade" }] : [contest];
    const state = deliver ? "kept" : "broken";
    assert.equal(I.outlook(card)[0].status,state);
    show(2,card);
    I.afterShow(2);
    I.afterShow(2);
    const after = R.load()[0];
    assert.equal(after.fatigue, before.fatigue + (deliver ? -8 : 0));
    assert.equal(after.morale, before.morale + (deliver ? 4 : -10));
    assert.equal(I.read().find(m=>m.id===ask.id).commitment.status,state);
  }
});

test("the owner judges the next show, does not accept break-even and respects an older saved deadline", () => {
  for (const old of [true,false]) {
    const { I, show, S } = inboxCareer("gm");
    show(1,[],-1);
    I.afterShow(1);
    S.advanceWeek();
    const pledge = I.answer(I.open()[0].id,"promise");
    assert.equal(pledge.commitment.byWeek,2);
    if (old) {
      const save = S.exportPrototypeSave();
      save.keys[S.STORAGE_KEYS.inbox].messages[0].commitment.byWeek = 3;
      S.importPrototypeSave(save);
    }
    const cash = S.getCampaignState().cash;
    assert.equal(I.outlook([])[0].status,"estimate");
    assert.equal(I.outlook([],0)[0].cash,old ? 0 : -5000);
    show(2,[],0);
    I.afterShow(2);
    S.advanceWeek();
    show(3,[],100);
    I.afterShow(3);
    assert.equal(S.getCampaignState().cash, cash + (old ? 5000 : -5000));
  }
});

test("the roster and the locker room share one renewal per person and week", () => {
  for (const officeFirst of [true,false]) {
    const { S, L, R } = setupBooking("booker");
    S.setCampaignState({ cash: 30000 });
    const w = R.load()[0];
    S.setRoster(R.load().map(x => x.id === w.id ? { ...x,exitRequest:"Transfer" } : x));
    const office = () => L.meeting(w.id,"deal");
    const roster = () => R.renew(w.name);
    (officeFirst ? office : roster)();
    const agreed = S.exportPrototypeSave().keys;
    assert.throws(officeFirst ? roster : office,/already renewed/);
    assert.deepEqual(S.exportPrototypeSave().keys,agreed);
  }
});

test("rebranding preserves rival roster identities, results and future calendar in both modes", () => {
  for (const mode of ["booker", "gm"]) {
    const { S, W, C } = setup();
    S.startCampaign({ brand_name: "Original", mode });
    W.commit(1, 70);
    S.addShowHistoryEntry({ id: "one", week: 1, overall: 70 });
    S.advanceWeek();
    const before = JSON.stringify(W.read());
    const future = JSON.stringify(W.preview(2, 68));
    const dates = JSON.stringify([2, 3, 4, 5, 8, 12].map(w => C.dateFor(w)));
    S.setBrandProfile({ ...S.getBrandProfile(), brand_name: "New Brand", territory_seed: "spoofed", mode: mode === "gm" ? "booker" : "gm" });
    assert.equal(S.getCareerMode(), mode);
    assert.equal(S.getTerritorySeed(), "Original");
    assert.equal(W.standings().find(r => r.you).name, "New Brand");
    assert.equal(JSON.stringify(W.read()), before);
    assert.equal(JSON.stringify(W.preview(2, 68)), future);
    assert.equal(JSON.stringify([2, 3, 4, 5, 8, 12].map(w => C.dateFor(w))), dates);
    const save = S.exportPrototypeSave();
    S.startCampaign({ brand_name: "Different Career" });
    S.importPrototypeSave(save);
    assert.equal(JSON.stringify(W.read()), before);
    assert.equal(JSON.stringify(S.exportPrototypeSave().keys), JSON.stringify(save.keys));
  }
});

test("old version 1 saves freeze the current territory on rebrand or import", () => {
  const { S, W, C, data } = setup();
  S.startCampaign({ brand_name: "Legacy Hall" });
  W.commit(1, 65);
  S.advanceWeek();
  const legacy = S.exportPrototypeSave();
  delete legacy.keys.ringmaster_brand_profile.territory_seed;
  // Legacy localStorage already on disk, without an import first.
  data.set(S.STORAGE_KEYS.brandProfile, JSON.stringify(legacy.keys.ringmaster_brand_profile));
  const before = JSON.stringify(W.read());
  const dates = JSON.stringify([2, 3, 4].map(w => C.dateFor(w)));
  S.setBrandProfile({ ...S.getBrandProfile(), brand_name: "Renamed Legacy" });
  assert.equal(S.getTerritorySeed(), "Legacy Hall");
  assert.equal(JSON.stringify(W.read()), before);
  assert.equal(JSON.stringify([2, 3, 4].map(w => C.dateFor(w))), dates);
  S.importPrototypeSave(legacy);
  assert.equal(S.getBrandProfile().territory_seed, "Legacy Hall");
  assert.equal(JSON.stringify(W.read()), before);
  const migrated = S.exportPrototypeSave();
  const invalid = JSON.parse(JSON.stringify(migrated));
  invalid.keys.ringmaster_brand_profile.territory_seed = {};
  assert.throws(() => S.importPrototypeSave(invalid), /Invalid territory seed/);
  assert.equal(JSON.stringify(S.exportPrototypeSave().keys), JSON.stringify(migrated.keys));
});

test("the 100-show archive limit does not cap lifetime territory standings", () => {
  const { S, W } = setup();
  S.startCampaign({ brand_name: "Career Year 1", mode: "gm" });
  for (let week = 1; week <= 105; week++) {
    S.addShowHistoryEntry({ id: "qa" + week, week, overall: 55 });
    W.commit(week, 55);
    S.advanceWeek();
  }
  assert.equal(S.getShowHistory().length, 100);
  assert.equal(S.getShowHistory().at(-1).week, 6);
  assert.equal(S.getLifetimeShowCount(), 105);
  const standings = W.standings();
  assert.equal(standings.find(r => r.you).shows, 105);
  assert.ok(standings.length > 1);
  for (const rival of standings.filter(r => !r.you)) assert.equal(rival.shows, 105);
  const save = S.exportPrototypeSave();
  S.startCampaign({ brand_name: "Another" });
  S.importPrototypeSave(save);
  assert.equal(S.getLifetimeShowCount(), 105);
  assert.equal(JSON.stringify(W.standings()), JSON.stringify(standings));
  // A short legacy archive cannot establish missing earlier reports.
  S.startCampaign({ brand_name: "Short legacy" });
  S.setWeek(12);
  S.addShowHistoryEntry({ id: "late", week: 12, overall: 70 });
  assert.equal(S.getLifetimeShowCount(), 1);
});
