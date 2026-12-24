// The building, the barricade, the space at ringside and the stage, chosen on the
// booking page, and the stadium, booked on the dashboard, in a disposable in-browser career. Serve this checkout before running.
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
        ring: Number(await canvas.getAttribute("data-ring-size")),
        hall: await canvas.getAttribute("data-hall"),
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
      RingmasterState.startCampaign({ brand_name: "Fictional Foundry", mode: "gm", starting_cash: 300000 }),
    );
    await go(board);
    // Untouched, each venue has its own usual set-up.
    assert.deepEqual(await date(), { barricade: "square", ringside: 3.6, hall: "brick", fireworks: "small" });
    await page.selectOption("#venueChoice", "hall");
    assert.equal(await page.inputValue("#barricadeChoice"), "square");
    const buildings = () => page.locator("#hallChoice option").allTextContents();
    assert.deepEqual(await buildings(), ["Timber hall", "Bingo hall"]);
    await page.selectOption("#hallChoice", "bingo");
    const about = await page.textContent("#hallNote");
    await page.selectOption("#hallChoice", "timber");
    assert.notEqual(await page.textContent("#hallNote"), about);
    await page.selectOption("#venueChoice", "home");
    assert.equal(await page.inputValue("#barricadeChoice"), "square");
    assert.equal(await page.inputValue("#hallChoice"), "brick");

    const money = await page.getAttribute("[data-night-estimate]", "data-night-estimate");
    const outline = () => page.locator("#hallPlan svg path").first().getAttribute("d");
    await page.waitForSelector("#hallPlan svg");
    const round = await outline();
    await page.selectOption("#hallChoice", "armoury");
    await page.selectOption("#barricadeChoice", "circle");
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
    assert.deepEqual(await date(), {
      barricade: "circle",
      ringside: 4.4,
      hall: "armoury",
      fireworks: "small",
    });
    assert.equal(
      await page.getAttribute("[data-night-estimate]", "data-night-estimate"),
      money,
      "it costs nothing",
    );

    // A bigger ring does cost, and moves the barricade out with it.
    const estimate = async () =>
        Number(await page.getAttribute("[data-night-estimate]", "data-night-estimate")),
      ringWidth = () =>
        page
          .waitForSelector("#hallPlan svg")
          .then((svg) =>
            svg.evaluate((el) => Number(el.querySelector('rect[fill="#f2f2f2"]').getAttribute("width"))),
          );
    assert.deepEqual(await page.locator("#ringSizeChoice option").allTextContents(), [
      "16 by 16 feet · yours",
      "18 by 18 feet · hire $1,200",
      "20 by 20 feet · hire $2,400",
    ]);
    const smallRing = await ringWidth();
    await page.selectOption("#ringSizeChoice", "ring-18");
    assert.equal(await estimate(), Number(money) - 1200);
    await page.selectOption("#ringSizeChoice", "ring-20");
    assert.equal(await estimate(), Number(money) - 2400, "one ring is paid for, not two");
    assert.ok(Math.abs((await ringWidth()) - smallRing - 4 * 0.305) < 0.01, "four feet wider on the plan");
    assert.match(await page.getAttribute("#hallPlan svg", "aria-label"), /4\.4 metres/);
    if (shots) await page.locator("#dateBrief").screenshot({ path: `${shots}/booking.png` });
    await page.reload();
    assert.equal(await page.inputValue("#ringSizeChoice"), "ring-20");
    assert.equal(await page.inputValue("#barricadeChoice"), "circle");
    assert.equal(await page.textContent("#ringsideMetres"), "4.4 m");

    await go(report);
    assert.deepEqual(await watch("circle"), {
      ring: 20,
      barricade: "circle",
      ringside: 4.4,
      hall: "armoury",
    });
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    const [first] = (await saved()).ringmaster_show_history;
    assert.deepEqual(
      first.calendar.arena,
      { barricade: "circle", ringside: 4.4, hall: "armoury", fireworks: "small" },
      "saved with the show",
    );

    // The next show starts from the same set-up, and can change it.
    await go(board);
    assert.deepEqual(await date(), {
      barricade: "circle",
      ringside: 4.4,
      hall: "armoury",
      fireworks: "small",
    });
    assert.equal(await page.inputValue("#ringSizeChoice"), "", "the hired ring went back");
    await page.selectOption("#barricadeChoice", "hexagon");
    await slide(2.8);
    assert.deepEqual(await date(), {
      barricade: "hexagon",
      ringside: 2.8,
      hall: "armoury",
      fireworks: "small",
    });
    await go(report);
    assert.deepEqual(await watch("hexagon"), {
      ring: 16,
      barricade: "hexagon",
      ringside: 2.8,
      hall: "armoury",
    });
    // The first show replays in the hall it was held in, with the ring it hired.
    await go(report + "?view=last&week=1");
    assert.deepEqual(await watch("archive"), {
      ring: 20,
      barricade: "circle",
      ringside: 4.4,
      hall: "armoury",
    });

    // A ready-made stage comes with its own ramp and lights, and each of those can
    // be changed. The page shows a picture of it and loads none of the 3D match.
    await go(report);
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    const asked3D = [];
    page.on("request", (request) => asked3D.push(request.url()));
    await go(board);
    await page.waitForSelector("#stageArt");
    assert.equal(await page.textContent("#stageName"), "The building's own");
    assert.equal(await page.isDisabled("#stageReset"), true);
    const before = await page.getAttribute("[data-night-estimate]", "data-night-estimate");
    await page.click(".stage-list summary");
    assert.equal(
      await page.locator("[data-stage]").count(),
      await page.evaluate(() => RingmasterArenaLayout.STAGES.length),
    );
    await page.click('[data-stage="castle"]');
    assert.equal(await page.textContent("#stageName"), "Castle");
    assert.equal(await page.getAttribute('[data-stage="castle"]', "aria-pressed"), "true");
    assert.equal(await page.getAttribute('[data-stage="house"]', "aria-pressed"), "false");
    assert.equal(await page.inputValue("#part-fire"), "all");
    assert.equal(await page.inputValue("#floorChoice"), "boards");
    await page.waitForFunction(() => document.getElementById("stageArt").naturalWidth === 480);
    await page.selectOption("#part-lasers", "stage");
    await page.selectOption("#rampChoice", "runway");
    // The floor can be one great screen, and moving lights can stand along it.
    assert.equal(await page.isDisabled("#movesChoice"), true, "nothing to move yet");
    await page.selectOption("#floorChoice", "screen");
    await page.selectOption("#beamsChoice", "sky");
    await page.selectOption("#movesChoice", "wave");
    const castle = {
      barricade: "hexagon",
      ringside: 2.8,
      hall: "armoury",
      fireworks: "small",
      stage: "castle",
      ramp: "runway",
      floor: "screen",
      beams: "sky",
      moves: "wave",
      parts: { lasers: "stage" },
    };
    assert.deepEqual(await date(), castle);
    const cost = Number(await page.getAttribute("#stageCost", "data-cost"));
    assert.ok(cost > 0, "a castle has a price");
    const left = await page.getAttribute("[data-night-estimate]", "data-night-estimate");
    assert.equal(Number(before) - Number(left), cost, "and the night pays it");
    if (shots) await page.locator("#stageSetup").screenshot({ path: `${shots}/stage-picker.png` });
    await page.reload();
    await page.waitForSelector("#stageArt");
    assert.equal(await page.inputValue("#rampChoice"), "runway");
    assert.equal(await page.inputValue("#part-lasers"), "stage");
    await page.click("#stageReset");
    const { ramp, floor, beams, parts, ...rest } = castle;
    const { moves, ...plainCastle } = rest;
    assert.equal(moves, "wave");
    assert.deepEqual(await date(), plainCastle, "its own ramp and lights are back");
    await page.selectOption("#part-lasers", "stage");
    await page.selectOption("#rampChoice", "runway");
    await page.selectOption("#floorChoice", floor);
    await page.selectOption("#beamsChoice", beams);
    assert.deepEqual(await date(), { ...plainCastle, ramp, parts, floor, beams });
    assert.ok(!asked3D.some((url) => /ringside-(venue|arena|stage)|three\.module/.test(url)));
    await go(report);
    await watch("castle");
    const canvas = page.locator("#ringside canvas");
    assert.equal(await canvas.getAttribute("data-stage"), "castle");
    assert.equal(await canvas.getAttribute("data-ramp"), "runway");
    assert.equal(await canvas.getAttribute("data-floor"), "screen");
    assert.equal(await canvas.getAttribute("data-beams"), "sky");
    // The first show was held before a stage was chosen, and still is.
    await go(report + "?view=last&week=1");
    await watch("archive-stage");
    assert.equal(await canvas.getAttribute("data-stage"), "house");
    assert.equal(await canvas.getAttribute("data-ramp"), "slope");

    // The season's stadium show: offered with its costs, and booked once.
    await go(report);
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    await page.evaluate(() => {
      RingmasterState.setWeek(4);
      RingmasterState.setCampaignState({ popularity: 50 });
    });
    await go("campaign_dashboard.html");
    const cash = () => page.evaluate(() => RingmasterState.getCampaignState().cash);
    const stadium = await page.evaluate(() => ({ ...RingmasterCalendar.VENUES.stadium }));
    const purse = await cash();
    let asked = "";
    page.once("dialog", (dialog) => {
      asked = dialog.message();
      dialog.dismiss();
    });
    await page.click('[data-stadium="4"]');
    assert.match(asked, /National stadium, 20,000 seats/);
    assert.match(asked, /one show a season/);
    assert.match(
      asked,
      /loses \$[\d,]+ in the stadium and leaves \$[\d,]+ in the arena/,
      "a small name is warned",
    );
    assert.equal(await cash(), purse, "saying no costs nothing");
    page.once("dialog", (dialog) => dialog.accept());
    await page.click('[data-stadium="4"]');
    await page.waitForSelector("#calendarRows [data-stadium]", { state: "detached" });
    assert.equal(await cash(), purse - stadium.deposit);
    assert.match(await page.textContent('[data-week="4"]'), /Special event · National stadium/);
    if (shots) await page.screenshot({ path: `${shots}/dashboard.png` });
    await go(board);
    assert.equal(await page.isDisabled("#venueChoice"), true);
    assert.match(await page.textContent("#venueChoice"), /National stadium · 20,000 seats/);
    assert.deepEqual(await buildings(), ["Open-air bowl", "White dome", "Football ground"]);
    await page.selectOption("#hallChoice", "dome");
    if (shots) await page.locator("#dateBrief").screenshot({ path: `${shots}/stadium-booking.png` });
    await go(report);
    assert.equal((await watch("stadium")).hall, "dome");
    assert.deepEqual(errors, []);
    console.log(
      "PASS: usual set-ups, building, barricade and ringside space chosen at no cost, a bigger ring hired for one night, plan drawn, reload, live 3D, saved with the show, carried to the next one, archived replay unchanged, a stage chosen with its ramp and lights, stadium booked once from the dashboard and shown",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
