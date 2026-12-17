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
  assert.equal(P.SPONSORS.length, 40);
  assert.equal(new Set(P.SPONSORS.map((s) => s.id)).size, 40);
  assert.equal(new Set(P.SPONSORS.map((s) => s.name)).size, 40);
  for (const s of P.SPONSORS) assert.ok(s.name && s.category && s.tagline && s.fee > 0 && /^#[0-9a-f]{6}$/.test(s.colour), s.id);
  assert.equal(P.available(0).every((s) => s.tier === 1), true);
  assert.ok(P.available(0).length >= 15);
  assert.equal(P.available(60).some((s) => s.tier === 2), true);
  assert.equal(P.available(60).some((s) => s.tier === 3), false);
  assert.equal(P.available(75).length, 40);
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
  const someone = S.getRoster().find((w) => w.name !== "L. Cross");
  const offer = F.releaseOffer(someone.name);
  assert.equal(offer.available, true);
  const payAfterCut = R.payroll().total, cash = S.getCampaignState().cash;
  F.release(someone.name);
  assert.equal(S.getRoster().some((w) => w.name === someone.name), false);
  assert.equal(S.getCampaignState().cash, cash - offer.severance);
  assert.equal(R.payroll().total, payAfterCut - offer.saving);
  assert.equal(F.read().released[0].name, someone.name);
  assert.equal(typeof champion.available, "boolean");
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
  S.writeJson(S.STORAGE_KEYS.campaignState, { ...S.getCampaignState(), popularity: start.popularity + 6, fanTrust: start.fanTrust + 4 });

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
