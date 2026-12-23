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
  for (const tier of [...Object.keys(layout.STANDARD), "somewhere"]) {
    const usual = layout.complete({}, tier);
    assert.equal(usual.barricade, barricadeFor({}, tier), tier);
    assert.ok(Math.abs(wallFor({ arena: usual }) - apronEdge - usual.ringside) < 1e-9);
  }
});

test("a set-up belongs to its date, and later dates keep it until it changes", () => {
  const { calendar } = career("booker");
  const at = (week) => plain(calendar.dateFor(week).arena);
  const usual = at(1);
  calendar.setPlan(3, { arena: { barricade: "square" } });
  calendar.setPlan(3, { arena: { ringside: 4.4 } });
  assert.deepEqual(at(3), { barricade: "square", ringside: 4.4 }, "one part changes without the other");
  assert.deepEqual(at(2), usual, "earlier dates are untouched");
  assert.deepEqual(at(5), at(3));
  // Changing the venue or the price keeps the set-up.
  calendar.setPlan(5, { venue: "hall", price: "premium" });
  assert.deepEqual(at(5), at(3));
  calendar.setPlan(4, { arena: { ringside: 3 } });
  assert.deepEqual(at(5), { barricade: "square", ringside: 3 });
  assert.deepEqual(at(3), { barricade: "square", ringside: 4.4 });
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
