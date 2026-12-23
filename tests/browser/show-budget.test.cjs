// What a show looks like has a price, and nobody puts on what they can't pay for.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const career = require("./test-career.cjs");
// The career runs in its own realm, so compare plain copies.
const plain = (value) => JSON.parse(JSON.stringify(value));
const pyro = import("../../ui/js/show-pyro.mjs");
const { layout: Layout } = career("promoter");
const bill = (...args) => plain(Layout.bill(...args));
const line = ({ items }, id) => items.find((item) => item.id === id);

function world() {
  const window = { localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  const context = vm.createContext({ window, console });
  for (const file of ["world-art", "arena-layout", "ringmaster-state", "ringmaster-sim", "world-shows"])
    vm.runInContext(fs.readFileSync(`ui/js/${file}.js`, "utf8"), context, { filename: file });
  return window.RingmasterShows;
}

test("every ready-made show pays for its stage, equipment and fireworks out of its own budget", () => {
  const Shows = world();
  assert.equal(Shows.all.length, 80);
  for (const show of Shows.all) {
    const { size } = Shows.promotions[show.country],
      { gate, television, takings, budget, items, spent } = plain(Shows.budget(show));
    assert.equal(takings, gate + television, show.id);
    assert.equal(
      spent,
      items.reduce((sum, { cost }) => sum + cost, 0),
    );
    assert.ok(spent <= budget, `${show.id} spends ${spent} of ${budget}`);
    assert.ok(budget < takings / 3, `${show.id} has the rest of the night to pay for`);
    assert.ok(items.every(({ name, cost }) => name && cost > 0));
    // The sky is for a stadium, and the small companies fire nothing on an ordinary night.
    const { fireworks } = show.arena;
    assert.equal(fireworks === "sky", show.tier === "stadium", show.id);
    if (size === "local") {
      assert.equal(fireworks === "none", show.kind === "weekly", show.id);
      assert.notEqual(fireworks, "full", show.id);
      assert.equal(television, 0);
    }
    if (show.tier === "school")
      for (const costly of ["beams", "lasers", "screens"]) assert.equal(line({ items }, costly), undefined);
  }
  // A big company has more to spend than a middling one, and that has more than a small one.
  const most = (size) =>
    Math.max(
      ...Shows.all
        .filter((s) => Shows.promotions[s.country].size === size)
        .map((s) => Shows.budget(s).budget),
    );
  assert.ok(most("national") > 2 * most("touring") && most("touring") > 2 * most("local"));
});

test("the building's own stage is free everywhere, and a bigger building makes every other one dearer", () => {
  const tiers = ["school", "hall", "fieldhouse", "theatre", "arena", "stadium"];
  for (const tier of tiers) {
    assert.deepEqual(bill({}, tier), { items: [], cost: 0, rating: 0 }, tier);
    assert.equal(bill({ stage: "house", ramp: "level", barricade: "hexagon", mat: "black" }, tier).cost, 0);
  }
  for (const { id } of Layout.STAGES.slice(1)) {
    const costs = tiers.map((tier) => bill({ stage: id }, tier).cost);
    costs.forEach((cost, i) => assert.ok(cost > (costs[i - 1] ?? 0), `${id} in a ${tiers[i]}`));
    const used = bill({ stage: id }, "arena", { built: true }).cost,
      screens = bill({ stage: id }, "arena", { screens: true }).cost;
    assert.ok(used < costs[4] / 3 && screens < costs[4], id);
    assert.equal(bill({ stage: id }, "arena").items.length, 1, "it comes with its ramp and lights");
  }
  // A change is a line of its own, and what is taken away costs nothing.
  const changed = bill({ stage: "header", floor: "carpet", beams: "off", parts: { fire: "all" } }, "arena");
  assert.deepEqual(
    changed.items.map(({ id }) => id),
    ["stage", "floor", "fire"],
  );
  assert.ok(line(changed, "stage").cost < bill({ stage: "header" }, "arena").cost);
  // The walkway over the crowd is a runway wherever there is no room for it.
  assert.equal(bill({ ramp: "high" }, "hall").items[0].name, "Ring-high runway");
  assert.equal(bill({ ramp: "high" }, "arena").items[0].name, "Walkway over the crowd");
});

test("a stage of your own costs by the piece, up to a limit", () => {
  const own = (pieces) =>
    bill({ stage: "custom", design: "own-0123456789abcdef" }, "hall", {
      design: { version: 1, name: "My stage", wide: 11, high: 7, pieces },
    });
  const truss = { kind: "truss" },
    screen = { kind: "screen" };
  assert.deepEqual(own([truss]).items[0].name, "My stage");
  assert.ok(own(Array(20).fill(screen)).cost > own(Array(20).fill(truss)).cost);
  assert.equal(own(Array(160).fill(screen)).cost, own(Array(120).fill(screen)).cost);
});

test("a display no bigger than the crew's own is free, and none is bigger than the building", async () => {
  const { displays, displaySize, pyroSize } = await pyro;
  assert.deepEqual(plain(Layout.FIREWORKS.map(({ id }) => id)), displays);
  assert.deepEqual(plain(Layout.FIREWORKS_ROOM), pyroSize);
  const cost = (fireworks, tier, more) => line(bill({ fireworks }, tier, more), "fireworks")?.cost ?? 0;
  const arena = displays.map((id) => cost(id, "arena"));
  assert.deepEqual(arena, [0, 300, 1500, 6000, 6000], "an arena has no room for the sky");
  assert.equal(cost("sky", "stadium"), 18000);
  assert.equal(cost("sky", "school"), 0);
  assert.equal(cost("small", "arena", { included: "small" }), 0);
  assert.equal(cost("big", "arena", { included: "small" }), 1500);
  assert.equal(cost("full", "arena", { level: 10 }), 3000, "with the best fireworks package");
  // What is paid for is what goes off. A show from before there was a choice has it all.
  for (const [venueTier, most] of Object.entries(pyroSize)) {
    assert.equal(displaySize({ venueTier }), most);
    assert.equal(displaySize({ venueTier, arena: {} }), most);
    displays.forEach((fireworks, i) =>
      assert.equal(displaySize({ venueTier, arena: { fireworks } }), Math.min(i, most)),
    );
  }
  assert.match(Layout.problem({ fireworks: "nuclear" }), /fireworks on the list/);
  assert.equal(Layout.clean({ fireworks: "nuclear" }).fireworks, undefined);
});

function show(mode = "promoter") {
  const game = career(mode);
  const {
    RingmasterStaging: Staging,
    RingmasterFinance: Finance,
    RingmasterProductionInventory: Gear,
  } = game.window;
  const { state, calendar } = game;
  return {
    ...game,
    Staging,
    Finance,
    Gear,
    now: () => plain(Staging.preview()),
    choose: (arena, week = state.getWeek()) => plain(calendar.setPlan(week, { arena }).arena),
    bank: (cash) => state.setCampaignState({ ...state.getCampaignState(), cash }),
    problems: () => plain(game.promotion.bookingProblems([])).filter((text) => /in the bank/.test(text)),
  };
}

test("tonight's look is in the forecast, and a show the bank can't cover doesn't go on", () => {
  const { Finance, Staging, Gear, calendar, now, choose, bank, problems, state } = show();
  const forecast = () => Finance.forecast(calendar.dateFor(1), []);
  const before = forecast().net;
  assert.equal(now().cost, 0, "a new career pays nothing until it chooses something");
  choose({ stage: "castle", fireworks: "big" });
  const { cost, items, rating, problem } = now();
  assert.deepEqual(
    items.map(({ id }) => id),
    ["stage", "fireworks"],
  );
  assert.ok(cost > 3000 && rating > 0 && !problem);
  assert.equal(forecast().net, before - cost);
  assert.equal(forecast().staging.cost, cost);
  assert.equal(state.getCampaignState().cash, 150000, "choosing takes no money");
  bank(cost);
  assert.deepEqual(problems(), []);
  bank(cost - 1);
  assert.equal(problems().length, 1);
  // Hired equipment comes out of the same money.
  bank(cost + 100);
  Gear.hire("stage-lamps");
  assert.match(problems()[0], /hired equipment \$600/);
  // The free stage always puts it right, even with an overdraft.
  bank(-5000);
  assert.equal(problems().length, 1);
  Staging.plain(1);
  assert.equal(now().cost, 0);
  assert.deepEqual(problems(), []);
});

test("a stage stays for later shows at a quarter of the price, and fireworks are for one night", () => {
  const { choose, now, state, calendar, Staging } = show();
  assert.equal(choose({ stage: "castle", fireworks: "big" }).fireworks, "big");
  const first = now();
  const next = plain(calendar.dateFor(2).arena);
  assert.deepEqual([next.stage, next.fireworks], ["castle", "small"]);
  assert.equal(plain(calendar.dateFor(1).arena).fireworks, "big");
  state.addShowHistoryEntry({ id: "week-1", week: 1, calendar: plain(calendar.dateFor(1)) });
  state.advanceWeek();
  const again = now();
  assert.equal(again.items.length, 1);
  assert.ok(again.items[0].built);
  assert.ok(again.cost < line(first, "stage").cost / 3);
  // Another stage is new, and the page prices it before it is chosen.
  const date = calendar.dateFor(2),
    price = Staging.prices(date),
    quote = plain(price(date.arena, { stage: "city" }));
  assert.equal(quote.items[0].built, undefined);
  choose({ stage: "city" });
  assert.equal(now().cost, quote.cost);
});

test("screen-built scenery halves the price of a stage, and the fireworks package takes money off", () => {
  const { choose, now, bank, Gear, state } = show();
  choose({ stage: "machine", fireworks: "big" });
  const dear = now();
  bank(500000);
  Gear.hire("led-scenery");
  assert.ok(line(now(), "stage").cost < line(dear, "stage").cost);
  state.setCampaignState({ ...state.getCampaignState(), touringLevels: { fireworks: 4 } });
  assert.equal(line(now(), "fireworks").cost, 1200);
});
