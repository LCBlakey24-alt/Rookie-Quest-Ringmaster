// Taking over a ready-made company: its wrestlers, champion, stages, ring and event names in a
// disposable in-browser career, from the brand list to a watched show. Serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/company-career.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const shots = process.env.COMPANY_SCREENSHOTS;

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
    page.on("response", (response) => response.status() >= 400 && errors.push(response.url()));
    page.on("dialog", (dialog) => dialog.accept());
    const go = (path) => page.goto(base + path);
    const board = "booking_board_v2.html",
      report = "post_show_report_v2.html";
    const saved = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
    const picture = async (name, options = {}) =>
      shots && (await page.screenshot({ path: `${shots}/${name}.png`, ...options }));
    // The last match of the night in 3D, without touching the save.
    const watch = async (label) => {
      const before = await saved();
      await page.click("#playMatches");
      await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
      if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
      await page.selectOption("#bout", { index: 1 });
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
      const seen = await page.locator("#ringside canvas").evaluate((c) => ({
        hall: c.dataset.hall,
        stage: c.dataset.stage,
        ring: c.dataset.ringStyle,
        mat: c.dataset.mat,
        brand: c.dataset.brand,
        barrier: c.dataset.barrier,
        modules: c.dataset.productionModules,
      }));
      await picture(label);
      await page.click("#returnReport");
      assert.deepEqual(await saved(), before, "watching changes nothing");
      return seen;
    };

    await go("select_brand.html");
    await page.fill("#search", "Royal British");
    assert.equal(await page.locator(".card").count(), 1);
    assert.match(await page.getAttribute(".card a", "href"), /world_shows\.html\?company=GB$/);
    await page.click(".card button.primary");
    await page.waitForURL("**/campaign_dashboard.html");
    await picture("dashboard");
    const company = await page.evaluate(() => {
      const { shows, rivals } = RingmasterState.getHouse();
      return {
        roster: RingmasterState.getRoster().map((w) => w.name),
        titles: RingmasterState.getTitles().map((t) => `${t.name}: ${t.champion}`),
        weekly: shows.weekly,
        first: shows.first,
        rivals: rivals.map((r) => r.name),
      };
    });
    assert.equal(company.roster.length, 10);
    assert.ok(!company.roster.includes("Raven Blade"));
    assert.equal(company.titles[0], "RBW Championship: Shale Morrow");
    assert.ok(!company.rivals.includes("Royal British Wrestling"));

    // The first card is the company's own, on its own stage and ring.
    await go(board);
    const card = await page.innerText("body");
    assert.match(await page.textContent("#meta"), /RBW Ruckus/);
    await page.waitForSelector("#stageArt");
    await picture("booking", { fullPage: true });
    const names = await page.evaluate(() => {
      document.getElementById("resetDefault").click();
      return RingmasterState.getBookingCard().map((s) => s.participants);
    });
    assert.ok(
      names.some((n) => /Shale Morrow vs\. Rowan Sundown/.test(n)),
      names.join(" | "),
    );
    assert.ok(!/Raven Blade|Victor Kane|Kayla Stone/.test(card + names), "no founders on the board");
    await page.waitForSelector("#ringChoice");
    assert.equal(await page.inputValue("#ringChoice"), "velvet");
    assert.equal(await page.inputValue("#matChoice"), "white");
    assert.equal(await page.isChecked("#logoChoice"), false);
    assert.equal(await page.textContent("#stageName"), await stageName(page, company.weekly.arena.stage));
    // A company known all over the country owns a full-size ring with screens all round it.
    const ownLook = {
      mat: "white border",
      brand: "GB",
      barrier: "screens",
      modules: "stage-lamps,main-screen,led-apron,led-posts,led-barricade,led-scenery,ring-20",
    };
    await go(report);
    assert.match(await page.innerText("body"), /RBW Ruckus/);
    assert.deepEqual(await watch("weekly"), {
      hall: "brick",
      stage: company.weekly.arena.stage,
      ring: "velvet",
      ...ownLook,
    });
    assert.equal(await page.locator("#ringside canvas").getAttribute("data-ring-size"), "20");
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");

    // The month's special event has its own name and stage. The ring is changed for that night only.
    await page.evaluate(() => {
      RingmasterState.setCampaignState({ cash: 400000 });
      RingmasterCalendar.confirmSpecial(2, "special");
    });
    await page.reload();
    assert.match(await page.textContent('[data-week="2"]'), new RegExp(company.first.name));
    await go(board);
    assert.match(
      await page.locator("#ppvEdition option:checked").textContent(),
      new RegExp(`^${company.first.name} · Royal British Wrestling$`),
    );
    await page.waitForSelector("#ringChoice");
    await page.selectOption("#ringChoice", "steel");
    assert.match(await page.textContent("#ringNote"), /steel ropes/i);
    // A plain black mat with a border and the company's logo on it.
    await page.selectOption("#matChoice", "black");
    await page.selectOption("#edgeChoice", "border");
    await page.check("#logoChoice");
    assert.match(
      await page.getAttribute("#matPicture", "aria-label"),
      /faded black mat, border, with the logo/,
    );
    await picture("mat");
    await go(report);
    assert.match(await page.innerText("body"), new RegExp(company.first.name));
    const event = await watch("event");
    assert.deepEqual([event.stage, event.ring], [company.first.arena.stage, "steel"]);
    assert.deepEqual([event.mat, event.brand], ["black border logo", "GB"]);
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    await go(board);
    await page.waitForSelector("#ringChoice");
    assert.equal(await page.inputValue("#ringChoice"), "velvet", "next week is the weekly show again");

    // Finished shows keep the look they had, and the whole career moves in one file.
    await go(report + "?view=last&week=1");
    assert.deepEqual(await watch("archive"), {
      hall: "brick",
      stage: company.weekly.arena.stage,
      ring: "velvet",
      ...ownLook,
    });
    const same = await page.evaluate(() => {
      const save = RingmasterState.exportPrototypeSave(),
        house = JSON.stringify(RingmasterState.getHouse());
      RingmasterState.startCampaign({ brand_name: "Somebody Else", starting_cash: 1 });
      RingmasterState.importPrototypeSave(JSON.parse(JSON.stringify(save)));
      return JSON.stringify(RingmasterState.getHouse()) === house;
    });
    assert.ok(same);
    assert.deepEqual(errors, []);
    console.log("ok company career");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

const stageName = (page, id) =>
  page.evaluate((id) => RingmasterArenaLayout.STAGES.find((s) => s.id === id).name, id);
