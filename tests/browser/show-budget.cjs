// A disposable career pays for how its show looks, once; serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/show-budget.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/",
  shots = process.env.BUDGET_SCREENSHOTS;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("dialog", (dialog) => dialog.accept());
    // What the match player is given, without changing it.
    await page.route("**/js/ringside-player.js", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          "\n;(()=>{const {install}=window.RingsidePlayer;window.RingsidePlayer.install=(args)=>{window.__arena=args.show.arena;return install(args)}})();",
      });
    });
    const board = "booking_board_v2.html",
      report = "post_show_report_v2.html";
    const go = (path) => page.goto(base + path);
    const bank = (cash) =>
      page.evaluate((cash) => {
        const state = RingmasterState.getCampaignState();
        if (cash !== undefined) RingmasterState.setCampaignState({ ...state, cash });
        return cash ?? state.cash;
      }, cash);
    const look = () =>
      page.evaluate(() => ({
        cost: Number(document.querySelector("#stageCost").dataset.cost),
        row: document.querySelector("[data-staging] b")?.textContent ?? "",
        night: Number(document.querySelector("[data-night-estimate]").dataset.nightEstimate),
      }));

    await go(board);
    await page.evaluate(() =>
      RingmasterState.startCampaign({ brand_name: "Northstar", mode: "booker", starting_cash: 150000 }),
    );
    await page.reload();
    await page.waitForSelector("#stageCost");
    const plain = await look();
    assert.deepEqual(
      [plain.cost, plain.row],
      [0, ""],
      "a new career pays nothing for the building's own stage",
    );
    assert.equal(await page.textContent('[data-stage="house"] [data-price]'), "Free");
    assert.equal(await page.inputValue("#fireworksChoice"), "small");
    assert.equal(await page.locator('#fireworksChoice option[value="full"]').count(), 0, "no height for it");

    // Every change is priced before it is made, and the night's money follows it.
    await page.click(".stage-list summary");
    const quoted = await page.textContent('[data-stage="castle"] [data-price]');
    await page.click('[data-stage="castle"]');
    const castle = await look();
    assert.equal("$" + castle.cost.toLocaleString("en-US"), quoted);
    assert.equal(castle.row, "−" + quoted);
    assert.equal(castle.night, plain.night - castle.cost);
    assert.match(await page.textContent('#fireworksChoice option[value="big"]'), /\(\+\$1,500\)/);
    await page.selectOption("#fireworksChoice", "big");
    const both = await look();
    assert.equal(both.cost, castle.cost + 1500);
    assert.equal(await page.locator(".stage-list").first().getAttribute("open"), "", "the list stays open");
    if (shots) await page.locator("#stageSetup").screenshot({ path: shots + "/budget.png" });
    assert.equal(await bank(), 150000, "nothing is paid until the show runs");
    assert.ok(await page.isEnabled("#runShow"));

    // A bigger building costs more to fill.
    await page.selectOption("#venueChoice", "civic");
    await page.waitForSelector("#stageCost");
    assert.ok((await look()).cost > both.cost);
    await page.selectOption("#venueChoice", "home");
    await page.waitForSelector("#stageCost");

    // Without the money the show can't run, on this page or the report's, until the look is cheaper.
    await bank(2000);
    await page.reload();
    await page.waitForSelector("#stageMoney.over");
    assert.ok(await page.isDisabled("#runShow"));
    assert.ok(await page.isDisabled("#watchShow"));
    assert.match(await page.textContent("#warnings"), /cost \$4,000, and there is \$2,000 in the bank/);
    assert.match(await page.textContent('[data-stage="castle"] [data-price]'), /too much/);
    if (shots) await page.locator("#stageMoney").screenshot({ path: shots + "/too-much.png" });
    await go(report);
    assert.ok(await page.isDisabled("#advanceWeek"));
    await go(board);
    await page.click("#stagePlain");
    assert.equal((await look()).cost, 0);
    assert.ok(await page.isEnabled("#runShow"));
    assert.doesNotMatch(await page.textContent("#warnings"), /in the bank/);

    // The night is paid for once, and the report keeps what was paid and what was seen.
    await bank(150000);
    await page.reload();
    await page.waitForSelector("#stageCost");
    await page.click(".stage-list summary");
    await page.click('[data-stage="castle"]');
    await page.selectOption("#fireworksChoice", "big");
    await go(report);
    const staging = await page.evaluate(() => RingmasterStaging.preview());
    assert.equal(staging.cost, both.cost);
    const amount = () => page.locator('[data-ledger="staging"]').getAttribute("data-amount");
    assert.equal(await amount(), String(-both.cost));
    assert.equal((await page.evaluate(() => window.__arena)).fireworks, "big");
    const before = await bank();
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    const [show] = await page.evaluate(() => RingmasterState.getShowHistory());
    assert.equal(show.staging.cost, both.cost);
    assert.equal(show.staging.problem, undefined);
    assert.equal(show.ledger.filter(({ id }) => id === "staging").length, 1);
    assert.equal(
      show.ledger.reduce((sum, { amount }) => sum + amount, 0),
      show.fallout.cash,
    );
    assert.equal(await bank(), before + show.fallout.cash);
    assert.deepEqual([show.calendar.arena.stage, show.calendar.arena.fireworks], ["castle", "big"]);

    // Next week the castle comes out of the truck, and the fireworks are the usual ones.
    await go(board);
    await page.waitForSelector("#stageCost");
    const again = await look();
    assert.ok(again.cost > 0 && again.cost < castle.cost / 3);
    assert.equal(await page.inputValue("#fireworksChoice"), "small");
    assert.match(await page.textContent('[data-stage="castle"] [data-price]'), /used before/);

    // Looking back costs nothing, and shows what was paid then.
    const cash = await bank();
    await go(report + "?view=last&week=1");
    assert.equal(await amount(), String(-both.cost));
    assert.equal((await page.evaluate(() => window.__arena)).fireworks, "big");
    assert.equal(await bank(), cash);
    // The save it all leaves is a sound one.
    await page.evaluate(() => RingmasterState.validateSave(RingmasterState.exportPrototypeSave()));

    // Every ready-made show says what it had to spend, and spends no more.
    await go("world_shows.html?company=NG");
    await page.waitForSelector(".world-show");
    const purses = await page.$$eval(".purse[data-budget]", (all) =>
      all.map(({ dataset }) => [Number(dataset.spent), Number(dataset.budget)]),
    );
    assert.equal(purses.length, 4);
    for (const [spent, budget] of purses) assert.ok(spent > 0 && spent <= budget);
    await page.click("#ng-weekly .purse[data-budget] summary");
    assert.match(await page.innerText("#ng-weekly .purse[data-budget]"), /Tickets\s+\$2,250/);
    if (shots) await page.locator("#ng-weekly").screenshot({ path: shots + "/purse.png" });
    assert.deepEqual(errors, []);
    console.log("ok show budget");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
