const test = require("node:test");
const assert = require("node:assert/strict");
const career = require("./test-career.cjs");
// The career runs in its own realm, so compare plain copies.
const plain = (value) => JSON.parse(JSON.stringify(value));
const plan = import("../../ui/js/hall-plan.mjs");

test("the booking page and the 3D hall agree on every shape, room and distance", async () => {
  const { layout } = career("booker");
  const { barricadeFor, barricadeShapes, space, wallFor, apronEdge } = await plan;
  assert.deepEqual(plain(layout.BARRICADES.map((item) => item.id)), barricadeShapes);
  const { step, ...range } = plain(layout.SPACE);
  assert.deepEqual(range, space);
  assert.equal(step, 0.1);
  for (const tier of [...Object.keys(layout.HALLS), "somewhere"]) {
    const usual = layout.complete({}, tier);
    assert.equal(usual.barricade, "square", tier);
    assert.equal(barricadeFor({}), "square");
    assert.ok(Math.abs(wallFor({ arena: usual }) - apronEdge - usual.ringside) < 1e-9);
  }
});

test("a set-up belongs to its date, and later dates keep it until it changes", () => {
  const { calendar } = career("booker");
  const at = (week) => plain(calendar.dateFor(week).arena);
  const usual = at(1);
  const { hall, fireworks } = usual;
  calendar.setPlan(3, { arena: { barricade: "circle" } });
  calendar.setPlan(3, { arena: { ringside: 4.4 } });
  assert.deepEqual(
    at(3),
    { barricade: "circle", ringside: 4.4, hall, fireworks },
    "one part changes without the other",
  );
  assert.deepEqual(at(2), usual, "earlier dates are untouched");
  assert.deepEqual(at(5), at(3));
  // Changing the venue or the price keeps the set-up.
  calendar.setPlan(5, { venue: "hall", price: "premium" });
  assert.deepEqual(at(5), { ...at(3), hall: "timber" }, "in the usual building of that size");
  calendar.setPlan(4, { arena: { ringside: 3 } });
  assert.deepEqual(at(5), { barricade: "circle", ringside: 3, hall: "timber", fireworks });
  assert.deepEqual(at(3), { barricade: "circle", ringside: 4.4, hall, fireworks });
});

test("each size of venue remembers the building you like, and a building belongs to its size", () => {
  const { calendar, layout } = career("booker");
  const at = (week) => calendar.dateFor(week).arena.hall;
  const building = (week, hall) => calendar.setPlan(week, { arena: { hall } });
  building(1, "armoury");
  assert.equal(at(1), "armoury");
  calendar.setPlan(1, { venue: "hall" });
  assert.equal(at(1), "timber", "another size starts with its usual building");
  building(1, "bingo");
  calendar.setPlan(1, { venue: "civic" });
  building(1, "ballroom");
  for (const [venue, hall] of [
    ["home", "armoury"],
    ["hall", "bingo"],
    ["civic", "ballroom"],
  ]) {
    calendar.setPlan(1, { venue });
    assert.equal(at(1), hall, venue);
  }
  assert.equal(at(3), "armoury", "and the dates after it");
  // A building is only ever used for its own size, and has to be on the list.
  calendar.setPlan(1, { venue: "home" });
  building(1, "opera");
  assert.equal(at(1), "armoury");
  for (const wrong of ["moon", "__proto__", 4, null])
    assert.throws(() => building(1, wrong), /building on the list/, String(wrong));
  assert.equal(at(1), "armoury");
  // Every building on every list can be chosen, and none is on two lists.
  const all = Object.values(plain(layout.HALLS)).flat();
  assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
  assert.ok(all.length >= 14);
});

test("the stadium is one more place to hold a special event, once a season", () => {
  const { calendar, state } = career("gm");
  const { stadium, special } = calendar.VENUES;
  assert.ok(stadium.capacity > special.capacity * 3);
  state.setCampaignState({ cash: stadium.deposit - 1 });
  assert.throws(() => calendar.confirmSpecial(4, "stadium"), /deposit/i);
  assert.equal(calendar.dateFor(4).special, false);
  state.setCampaignState({ cash: 400000 });
  assert.throws(() => calendar.confirmSpecial(4, "moon"), /arena|stadium|venue/i);
  // What the dashboard offers is what is booked.
  const offer = plain(calendar.previewSpecial(4, "stadium"));
  assert.equal(offer.venueTier, "stadium");
  assert.equal(calendar.dateFor(4).special, false, "looking changes nothing");
  assert.equal(state.getCampaignState().cash, 400000);
  calendar.confirmSpecial(4, "stadium");
  assert.equal(state.getCampaignState().cash, 400000 - stadium.deposit, "the deposit is paid once");
  assert.throws(() => calendar.confirmSpecial(4, "stadium"));
  assert.equal(state.getCampaignState().cash, 400000 - stadium.deposit);
  const booked = plain(calendar.dateFor(4));
  for (const key of ["venueId", "venueTier", "capacity", "hire", "ticket", "market", "following"])
    assert.deepEqual(booked[key], offer[key], key);
  assert.equal(booked.arena.hall, "bowl");
  assert.throws(() => calendar.setPlan(4, { venue: "hall" }), /stadium is already booked/);
  assert.equal(calendar.setPlan(4, { arena: { hall: "dome" } }).arena.hall, "dome");
  const toWeek = (week) => {
    while (state.getWeek() < week) state.advanceWeek();
  };
  // One stadium show a season. The arena can still be hired for another.
  toWeek(5);
  assert.throws(() => calendar.confirmSpecial(8, "stadium"), /one show a season, and yours is in Week 4/);
  calendar.confirmSpecial(8);
  assert.equal(calendar.dateFor(8).venueId, "special");
  assert.equal(calendar.dateFor(8).arena.hall, "modern");
  toWeek(13);
  assert.equal(calendar.specialProblem(16, "stadium"), "", "a new season, a new stadium show");
});

test("a special event booked before the stadium existed is still in the arena", () => {
  const { calendar, state } = career("booker");
  state.setCampaignState({ cash: 90000 });
  calendar.confirmSpecial(4);
  const saved = state.readJson(state.STORAGE_KEYS.calendar, {});
  const entry = Object.values(saved.specials)[0];
  assert.equal(Object.hasOwn(entry, "venue"), false, "an arena show is saved as it always was");
  const before = plain(calendar.dateFor(4));
  for (const venue of ["moon", "home", 7, null, "__proto__"]) {
    const specials = Object.fromEntries(Object.keys(saved.specials).map((key) => [key, { ...entry, venue }]));
    state.writeJson(state.STORAGE_KEYS.calendar, { ...saved, specials });
    assert.deepEqual(plain(calendar.dateFor(4)), before, String(venue));
  }
});

test("a stadium pays for a famous name and ruins a small one", () => {
  const { calendar } = career("booker");
  const takings = (venue, popularity) => {
    const date = calendar.previewSpecial(4, venue);
    const night = calendar.projection(date, { popularity, fanTrust: popularity });
    return { ...night, profit: night.gate - date.hire };
  };
  let last = 0;
  for (let popularity = 0; popularity <= 100; popularity += 5) {
    const stadium = takings("stadium", popularity),
      arena = takings("special", popularity);
    assert.ok(stadium.attendance >= last, "a bigger name never draws fewer");
    last = stadium.attendance;
    assert.ok(stadium.attendance <= stadium.capacity);
    if (popularity <= 55) {
      assert.equal(stadium.demand, arena.demand, "no more people than the arena would draw");
      assert.ok(stadium.profit < 0, `a loss at ${popularity}`);
    }
  }
  assert.ok(takings("stadium", 90).profit > takings("special", 90).profit * 1.3);
  assert.ok(takings("stadium", 100).fill > 0.6);
});

test("a set-up never changes the venue, the gate or a special event", () => {
  const { calendar, state } = career("gm");
  state.setCampaignState({ cash: 90000 });
  calendar.confirmSpecial(4);
  assert.equal(calendar.dateFor(4).special, true);
  for (const at of [1, 4]) {
    const { arena, ...before } = plain(calendar.dateFor(at));
    calendar.setPlan(at, {
      arena: { barricade: arena.barricade === "square" ? "circle" : "square", ringside: 5 },
    });
    const { arena: after, ...rest } = plain(calendar.dateFor(at));
    assert.deepEqual(rest, before);
    assert.equal(after.ringside, 5);
  }
});

test("a set-up that makes no sense is refused, or ignored in an old or edited save", () => {
  const { calendar, state } = career("booker");
  const usual = plain(calendar.dateFor(1).arena);
  for (const arena of [
    null,
    "square",
    { barricade: "moat" },
    { ringside: 1 },
    { ringside: 60 },
    { ringside: NaN },
  ])
    assert.throws(() => calendar.setPlan(1, { arena }), /barricade|metres|set-up/, JSON.stringify(arena));
  assert.deepEqual(plain(calendar.dateFor(1).arena), usual);
  const saved = state.readJson(state.STORAGE_KEYS.calendar, {});
  for (const arena of ["square", 7, [], { barricade: "constructor", ringside: "wide" }]) {
    state.writeJson(state.STORAGE_KEYS.calendar, { ...saved, plans: { ...saved.plans, 1: { arena } } });
    assert.deepEqual(plain(calendar.dateFor(1).arena), usual, JSON.stringify(arena));
  }
  state.writeJson(state.STORAGE_KEYS.calendar, {
    ...saved,
    plans: { ...saved.plans, 1: { arena: { ringside: 90 } } },
  });
  assert.equal(calendar.dateFor(1).arena.ringside, 5, "a distance off the scale is brought back onto it");
});
