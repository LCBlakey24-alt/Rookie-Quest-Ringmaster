// The barricade and the space at ringside, chosen on the booking page, in a
// disposable in-browser career. Serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/hall-setup.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const shots = process.env.HALL_SCREENSHOTS;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1360, height: 900 } });
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const go = (path) => page.goto(base + path);
    const board = "booking_board_v2.html",
      report = "post_show_report_v2.html";
    const saved = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
    const date = () => page.evaluate(() => RingmasterCalendar.dateFor(RingmasterState.getWeek()).arena);
    const slide = (metres) =>
      page.locator("#ringsideChoice").evaluate((el, value) => {
        el.value = value;
        el.dispatchEvent(new Event("input"));
        el.dispatchEvent(new Event("change"));
      }, metres);
    // The hall a 3D match is shown in, without touching the save.
    const watch = async (label) => {
      const before = await saved();
      await page.click("#playMatches");
      await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
      if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
      await page.selectOption("#length", "full");
      await page.click("#matchView");
      await page.click("#risk3D");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
      await page.selectOption("#angle", "arena");
      await page.locator("#timecode").evaluate((el) => {
        el.value = 15.8;
        el.dispatchEvent(new Event("input"));
      });
      const canvas = page.locator("#ringside canvas");
      const seen = {
        barricade: await canvas.getAttribute("data-barricade"),
        ringside: Number(await canvas.getAttribute("data-ringside")),
      };
      if (shots) await page.screenshot({ path: `${shots}/${label}.png` });
      await page.click("#returnReport");
      assert.deepEqual(await saved(), before, "watching changes nothing");
      return seen;
    };

    await go("main_menu.html");
    await page.evaluate(() =>
      RingmasterState.startCampaign({ brand_name: "Fictional Foundry", mode: "gm", starting_cash: 150000 }),
    );
    await go(board);
    // Untouched, each venue has its own usual set-up.
    assert.deepEqual(await date(), { barricade: "circle", ringside: 3.6 });
    await page.selectOption("#venueChoice", "hall");
    assert.equal(await page.inputValue("#barricadeChoice"), "hexagon");
    await page.selectOption("#venueChoice", "home");
    assert.equal(await page.inputValue("#barricadeChoice"), "circle");

    const money = await page.getAttribute("[data-night-estimate]", "data-night-estimate");
    const outline = () => page.locator("#hallPlan svg path").first().getAttribute("d");
    await page.waitForSelector("#hallPlan svg");
    const round = await outline();
    await page.selectOption("#barricadeChoice", "square");
    await page.waitForFunction(
      (was) => document.querySelector("#hallPlan svg path").getAttribute("d") !== was,
      round,
    );
    const usual = await outline();
    await slide(4.4);
    await page.waitForFunction(
      (was) => document.querySelector("#hallPlan svg path").getAttribute("d") !== was,
      usual,
    );
    assert.equal(await page.textContent("#ringsideMetres"), "4.4 m");
    assert.match(await page.getAttribute("#hallPlan svg", "aria-label"), /4\.4 metres/);
    assert.deepEqual(await date(), { barricade: "square", ringside: 4.4 });
    assert.equal(
      await page.getAttribute("[data-night-estimate]", "data-night-estimate"),
      money,
      "it costs nothing",
    );
    if (shots) await page.locator("#dateBrief").screenshot({ path: `${shots}/booking.png` });
    await page.reload();
    assert.equal(await page.inputValue("#barricadeChoice"), "square");
    assert.equal(await page.textContent("#ringsideMetres"), "4.4 m");

    await go(report);
    assert.deepEqual(await watch("square"), { barricade: "square", ringside: 4.4 });
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    const [first] = (await saved()).ringmaster_show_history;
    assert.deepEqual(first.calendar.arena, { barricade: "square", ringside: 4.4 }, "saved with the show");

    // The next show starts from the same set-up, and can change it.
    await go(board);
    assert.deepEqual(await date(), { barricade: "square", ringside: 4.4 });
    await page.selectOption("#barricadeChoice", "hexagon");
    await slide(2.8);
    assert.deepEqual(await date(), { barricade: "hexagon", ringside: 2.8 });
    await go(report);
    assert.deepEqual(await watch("hexagon"), { barricade: "hexagon", ringside: 2.8 });
    // The first show replays in the hall it was held in.
    await go(report + "?view=last&week=1");
    assert.deepEqual(await watch("archive"), { barricade: "square", ringside: 4.4 });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: usual set-ups, barricade and ringside space chosen at no cost, plan drawn, reload, live 3D, saved with the show, carried to the next one, archived replay unchanged",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
