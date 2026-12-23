// Disposable browser QA: changing the promotion's public name must not reroll
// its opponents. The lifetime count test uses synthetic historical entries.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium", args: ["--no-sandbox", "--disable-webgl"] });
  try {
    for (const mode of ["booker", "gm"]) {
      const page = await browser.newPage({ reducedMotion: "reduce" });
      const go = (f) => page.goto(base + f);
      await go("main_menu.html");
      await page.click("#newCareer");
      await page.selectOption("#mode", mode);
      await page.fill("#brandName", "Original");
      await page.click("#saveContinue");
      await page.waitForURL("**/campaign_dashboard.html");
      await go("booking_board_v2.html");
      await page.click("#runShow");
      await page.waitForURL("**/post_show_report_v2.html");
      await page.click("#advanceWeek");
      await page.waitForURL("**/campaign_dashboard.html");
      const snapshot = () => page.evaluate(() => ({
        world: RingmasterTerritory.read(),
        history: RingmasterState.getShowHistory(),
        future: RingmasterTerritory.preview(2, 68),
        dates: [2, 3, 4, 5].map(w => RingmasterCalendar.dateFor(w)),
        mode: RingmasterState.getCareerMode(),
        week: RingmasterState.getWeek(),
      }));
      const before = await snapshot();
      await go("brand_creator.html");
      assert.ok(await page.locator("#mode").isDisabled());
      await page.fill("#brandName", "New Brand");
      await page.click("#saveContinue");
      await page.waitForURL("**/campaign_dashboard.html");
      assert.deepEqual(await snapshot(), before);
      await page.evaluate(() => {
        const data = RingmasterState.exportPrototypeSave();
        RingmasterState.startCampaign({ brand_name: "Temporary" });
        RingmasterState.importPrototypeSave(data);
      });
      await page.reload();
      assert.deepEqual(await snapshot(), before);
      // Prepare a disposable 105-week fixture in the actual game runtime.
      await page.evaluate(() => {
        RingmasterState.startCampaign({ brand_name: "Archive example" });
        for (let week=1; week<=105; week++) {
          RingmasterState.addShowHistoryEntry({ id: "qa" + week, week, overall: 55 });
          RingmasterTerritory.commit(week, 55);
          RingmasterState.advanceWeek();
        }
      });
      await go("campaign_dashboard.html");
      assert.equal(await page.evaluate(() => RingmasterTerritory.standings().find(r => r.you).shows), 105);
      await go("show_history.html");
      assert.equal(await page.locator("#totalShows").textContent(), "105");
      assert.match(await page.locator("#count").textContent(), /100 of 100 archived shows/);
      await go("main_menu.html");
      assert.match(await page.locator("#profileSub").textContent(), /105 shows in the books/);
      await page.close();
      console.log("PASS", mode, "real show → actual rebrand → restored world, 105 total / 100 archived");
    }
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
