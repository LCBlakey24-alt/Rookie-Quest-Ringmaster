// The stage builder, in a disposable in-browser career: a stage put together
// from pieces, saved, booked for a show and seen in its 3D match. Serve this
// checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/stage-builder.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const shots = process.env.STAGE_SCREENSHOTS;
const flags = ["--no-sandbox", "--enable-unsafe-swiftshader"];

(async () => {
  const launch = (args) =>
    chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium", args });
  const browser = await launch(flags);
  try {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1400, height: 900 } });
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    const ready = () =>
      page.waitForFunction(
        () =>
          document.documentElement.dataset.ready === "yes" && document.getElementById("wait").hidden === true,
      );
    const pieces = () => page.locator("#pieces button").allTextContents();
    const add = (name) => page.click(`#shelf button:text-is("${name}")`);
    const set = (key, value) =>
      page.locator(`[data-key="${key}"]`).evaluate((el, next) => {
        el.value = next;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }, value);
    const save = () => page.evaluate(() => JSON.stringify(RingmasterState.exportPrototypeSave().keys));

    await page.goto(base + "main_menu.html");
    await page.evaluate(() =>
      RingmasterState.startCampaign({ brand_name: "Fictional Foundry", mode: "gm", starting_cash: 300000 }),
    );
    const untouched = await save();
    await page.goto(base + "stage_builder.html?building=arena");
    await ready();

    // A screen, a tube or a lamp needs a frame to hold it.
    const screen = page.locator('#shelf button:text-is("Screen")');
    assert.equal(await screen.isDisabled(), true);
    assert.match(await screen.getAttribute("title"), /frame/i);
    assert.equal((await pieces()).length, 0);
    for (const name of ["Upright frame", "Upright frame", "Light tube", "Tall screen", "Moving light"])
      await add(name);
    assert.equal((await pieces()).length, 5);
    assert.equal((await page.textContent("#wrong")).trim(), "", "nothing is left hanging in the air");

    // The tube stays on its frame while it slides and turns.
    await page.click('#pieces button:has-text("Light tube")');
    await page.selectOption('[data-key="glow"]', "run");
    await set("share", 0.8);
    await set("turn2", 40);
    assert.equal(Number(await page.inputValue('[data-key="share"]')).toFixed(1), "0.8");
    assert.equal((await page.textContent("#wrong")).trim(), "");

    // The ramp goes with the stage. One step back undoes one change.
    await page.click('[data-area="ramp"]');
    await page.selectOption('[data-key="floor"]', "squares");
    await ready();
    await page.selectOption('[data-key="beams"]', "sky");
    await ready();
    await page.selectOption('[data-key="ramp"]', "runway");
    await ready();
    await page.click("#undo");
    await ready();
    assert.equal(await page.inputValue('[data-key="ramp"]'), "slope");
    assert.equal((await pieces()).length, 5);
    if (shots) await page.screenshot({ path: `${shots}/builder.png` });

    assert.equal(await save(), untouched, "nothing is saved until it is asked for");
    await page.fill("#name", 'Arch <b>"one"</b>');
    await page.click("#save");
    const [design] = await page.evaluate(() => RingmasterStageDesigns.list());
    assert.equal(design.build.pieces.length, 5);
    assert.deepEqual([design.build.floor, design.build.beams], ["squares", "sky"]);
    assert.match(design.art, /^data:image\//);

    // On a narrow screen nothing runs off the side.
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(base + "stage_builder.html?building=school&stage=" + design.id);
    await ready();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.equal(await page.inputValue("#name"), 'Arch <b>"one"</b>');
    if (shots) await page.screenshot({ path: `${shots}/narrow.png` });
    await page.setViewportSize({ width: 1400, height: 900 });

    // It is on the booking page, with its picture, its own ramp and its price.
    await page.goto(base + "booking_board_v2.html");
    await page.waitForSelector("#stageArt");
    const money = await page.getAttribute("[data-night-estimate]", "data-night-estimate");
    await page.click(`[data-design="${design.id}"]`);
    assert.equal(await page.textContent("#stageName"), 'Arch <b>"one"</b>');
    assert.equal(await page.inputValue("#floorChoice"), "squares");
    assert.equal(await page.inputValue("#beamsChoice"), "sky");
    assert.equal(await page.isDisabled("#stageReset"), true);
    const cost = Number(await page.getAttribute("#stageCost", "data-cost"));
    assert.ok(cost > 0, "it has to be built");
    const left = await page.getAttribute("[data-night-estimate]", "data-night-estimate");
    assert.equal(Number(money) - Number(left), cost, "and the night pays for it");

    // The show is held on it. From here a General Manager's show is live, and every other page leads to it.
    await page.goto(base + "post_show_report_v2.html");
    await page.click("#playMatches");
    await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
    if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
    await page.selectOption("#bout", "0");
    await page.click("#matchView");
    await page.click("#risk3D");
    const canvas = page.locator("#ringside canvas");
    await page.waitForSelector('#ringside canvas[data-scene="3d"]');
    // Past the title card and into the hall.
    await page.selectOption("#length", "full");
    await page.selectOption("#angle", "arena");
    await page.locator("#timecode").evaluate((el) => {
      el.value = 15.8;
      el.dispatchEvent(new Event("input"));
    });
    await page.waitForSelector("#ringside canvas[data-stage]");
    assert.equal(await canvas.getAttribute("data-stage"), "custom");
    assert.equal(await canvas.getAttribute("data-floor"), "squares");
    assert.equal(await canvas.getAttribute("data-beams"), "sky");
    if (shots) await page.screenshot({ path: `${shots}/show.png` });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }

  // Without 3D graphics the page says so, and the rest of the game is a link away.
  const plain = await launch(["--no-sandbox", "--disable-gpu", "--disable-3d-apis"]);
  try {
    const page = await plain.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base + "stage_builder.html");
    await page.waitForFunction(() => /3D/.test(document.getElementById("wait").textContent));
    assert.deepEqual(errors, []);
  } finally {
    await plain.close();
  }
  console.log(
    "PASS: frames first, tube slid and turned on its frame, ramp chosen and undone, nothing saved until asked, design booked with its picture and its price, shown in the 3D match, narrow screen, no 3D graphics",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
