// One card answers two people. Verify the whole route, including replay, on
// unaccelerated hardware. The GM test has no winner inputs.
const assert = require("node:assert/strict");
const { findRoster } = require("./paged-roster-helpers.cjs");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-webgl"],
  });
  try {
    for (const mode of ["booker", "gm"]) {
      const p = await browser.newPage({ reducedMotion: "reduce" });
      const faults = [];
      p.on("pageerror", (e) => faults.push(e.message));
      const go = (f) => p.goto(base + f);
      const snapshot = () => p.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      const advance = async () => {
        await p.click("#advanceWeek");
        await p.waitForURL("**/campaign_dashboard.html");
      };
      const gm = mode === "gm";
      await go("main_menu.html");
      await p.evaluate((mode) => {
        RingmasterState.startCampaign({ brand_name: "Northstar", mode, starting_cash: 150000 });
        localStorage.setItem(
          "ringmaster_settings",
          JSON.stringify({ tvMode: mode === "gm", reduceMotion: true }),
        );
      }, mode);
      await go("roster_momentum.html");
      const original = await snapshot();
      const compare = '[data-compare="Raven Blade"]';
      await (await findRoster(p, '[data-talent="RM001"] .open-office')).click();
      await p.click(".compare-link");
      await p.click('[data-offer="long"]');
      await p.keyboard.press("Escape");
      assert.deepEqual(await snapshot(), original);
      await p.click(compare);
      await p.click('[data-offer="bridge"]');
      await p.click("#acceptDeal");
      await p.waitForSelector("#contractTalks", { state: "hidden" });
      assert.equal(await p.isDisabled(compare), true);
      assert.equal((await snapshot()).ringmaster_campaign_state.cash, 149250);
      await go("booking_board_v2.html");
      await p.click('[data-edit="1"]');
      await p.selectOption("#effort", "push");
      if (!gm) await p.selectOption("#finish", "Dirty Pinfall");
      await p.click("#addSegment");
      // Quicker than the page: both buttons wait for the last script instead of losing the click.
      const late = "**/js/{ring-picker.mjs,ringside-player.js,ringside-stage.js}";
      await p.route(late, async (route) => {
        await new Promise((done) => setTimeout(done, 700));
        await route.continue();
      });
      await p.reload({ waitUntil: "commit" });
      await p.click("#runShow");
      await p.waitForURL("**/post_show_report_v2.html", { waitUntil: "commit" });
      await advance();
      await p.unroute(late);
      const show = (await snapshot()).ringmaster_show_history[0];
      assert.equal(show.ledger.find((r) => r.id === "payroll").amount, -11230);
      const spotlight = await p.evaluate(() => RingmasterInbox.open().find((m) => m.type === "spotlight"));
      assert.ok(spotlight, JSON.stringify(show.scores));
      const before = await snapshot();
      // Bounded HQ hides inactive panels. Open Inbox using the public tab,
      // then follow the actual message link, preserving the same save check.
      if (await p.locator("#hqTabs").isVisible())
        await p.locator('[data-screen-tab="inbox"]').click();
      const spotlightLink = p.locator('[data-open="' + spotlight.id + '"] a');
      const nextInboxPage = p.locator('#inboxRows + .screen-pages button').last();
      for (let visits = 0; !(await spotlightLink.isVisible()); visits++) {
        assert.ok(visits < 100 && (await nextInboxPage.isVisible()) && !(await nextInboxPage.isDisabled()), "Spotlight message reachable through HQ Inbox tabs/pages");
        await nextInboxPage.click();
      }
      await spotlightLink.click();
      await p.waitForSelector('[data-id="' + spotlight.id + '"]');
      for (const width of [390, 768, 1440, 1920]) {
        await p.setViewportSize({ width, height: 960 });
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          ),
          mode + " " + width,
        );
      }
      await p.fill("#find", spotlight.subject);
      assert.equal(await p.locator("[data-thread]").count(), 1);
      await p.fill("#find", "");
      assert.deepEqual(await snapshot(), before, "reading mail must not change the save");
      await p.click('[data-reply="promise"]');
      if (!gm) {
        await p.click('[data-thread*="rematch"]');
        await p.click('[data-reply="promise"]');
      }
      await p.click('[data-filter="pending"]');
      assert.equal(await p.locator("[data-thread]").count(), gm ? 1 : 2);
      await p.evaluate(() => RingmasterState.importPrototypeSave(RingmasterState.exportPrototypeSave()));
      await go("booking_board_v2.html");
      await p.click("[data-headline]");
      const promised = gm ? 1 : 2;
      assert.equal(await p.locator('[data-outlook="kept"]').count(), promised);
      if (gm)
        assert.ok(
          (await snapshot()).ringmaster_booking_card
            .filter((s) => s.type === "Match")
            .every((s) => s.winner === "—"),
        );
      await p.reload();
      await p.click("#runShow");
      await p.waitForURL("**/post_show_report_v2.html");
      const rows = '[data-verdict="kept"]';
      const verdicts = await p.locator(rows).allTextContents();
      assert.equal(verdicts.length, promised);
      await advance();
      const settled = await snapshot();
      assert.equal(
        settled.ringmaster_inbox.messages.filter((m) => m.commitment?.status === "kept").length,
        promised,
      );
      await go("post_show_report_v2.html?view=last");
      assert.deepEqual(await p.locator(rows).allTextContents(), verdicts);
      assert.deepEqual(await snapshot(), settled);
      assert.deepEqual(faults, []);
      console.log("PASS", mode, "contract, headline, promises, save, archive and four widths");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
