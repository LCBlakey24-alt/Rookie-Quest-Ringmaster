// Exercise the management loop in disposable browser profiles, without WebGL.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-webgl"],
  });
  try {
    for (const mode of ["booker", "gm"]) {
      const p = await browser.newPage({ reducedMotion: "reduce" });
      const errors = [],
        meshes = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (/ringside-.*\.mjs|\/ringside\/.*\.bin/.test(r.url())) meshes.push(r.url());
      });
      const go = (f) => p.goto(base + f + ".html");
      const snapshot = () => p.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      const card = () => p.evaluate(() => RingmasterState.getBookingCard());
      const click = (selector) => p.click(selector);
      const choose = (uid) => click('[data-talent="' + uid + '"]');
      const edit = (i) => click('[data-edit="' + i + '"]');
      const apply = async () => {
        await click("#addSegment");
        await p.waitForSelector("#formHome #segmentFields");
      };
      await go("main_menu");
      await p.evaluate((mode) => {
        const S = RingmasterState;
        S.startCampaign({ brand_name: "Horizon Wrestling", mode });
        const roster = S.getRoster();
        roster.find((w) => w.name === "Brick Atlas").injury = { since: 1, weeksOut: 1 };
        S.setRoster(roster);
      }, mode);
      await go("campaign_dashboard");
      if (await p.locator("#hqTabs").isVisible()) await click('[data-screen-tab="calendar"]');
      p.once("dialog", (d) => d.accept());
      await click('[data-special="4"]');
      await p.waitForSelector("#calendarRows [data-special]", { state: "detached" });
      await go("booking_board_v2");
      await p.fill("#name", "Draft to keep");
      const before = await snapshot();
      await edit(1);
      await p.fill("#name", "Discard this");
      await click("#openLineup");
      await click("#clearLineup");
      assert.ok(await p.isDisabled('[data-talent="RM007"]'));
      assert.match(await p.innerText('[data-talent="RM007"]'), /Injured/);
      await p.selectOption("#filterAvailability", "free");
      assert.equal(await p.locator('[data-talent="RM007"], [data-talent="RM004"]').count(), 0);
      await p.fill("#findTalent", "High flyer");
      assert.equal(await p.locator(".talent-choice").count(), 1);
      assert.equal(await p.locator(".talent-choice").getAttribute("data-talent"), "RM001");
      await p.fill("#findTalent", "Showboat");
      assert.ok(await p.isVisible('[data-talent="RM006"]'));
      await p.keyboard.press("Escape");
      if (await p.isVisible("#lineup")) await click("#cancelLineup");
      await click("#cancelEdit");
      await p.waitForSelector("#formHome #segmentFields");
      assert.equal(await p.inputValue("#name"), "Draft to keep");
      assert.deepEqual(await snapshot(), before);
      await edit(2);
      await click("#openLineup");
      assert.ok(await p.isEnabled('[data-talent="RM007"]'), "an injured wrestler may talk");
      await click("#cancelLineup");
      await click("#cancelEdit");
      await p.waitForSelector("#formHome #segmentFields");
      await edit(1);
      await p.selectOption("#matchType", "Triple Threat");
      await apply();
      assert.ok(await p.isDisabled("#runShow"));
      assert.match(await p.innerText("#warnings"), /exactly 3/);
      await edit(1);
      await p.selectOption("#matchType", "Singles Match");
      await p.selectOption("#effort", "push");
      assert.match(await p.innerText("#effortNote"), /Adds 12 fatigue/);
      await click("#openLineup");
      await choose("RM005");
      assert.ok(await p.isDisabled("#useLineup"));
      await choose("RM006");
      assert.match(await p.innerText('[data-talent="RM006"]'), /3% injury risk/);
      for (const width of [390, 768, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        assert.ok(
          await p.evaluate(() =>
            [document.documentElement, ...document.querySelectorAll("dialog[open]")].every(
              (d) => d.scrollWidth <= d.clientWidth + 1,
            ),
          ),
        );
      }
      await click("#useLineup");
      assert.equal(await p.isVisible("#winner"), mode === "booker");
      if (mode === "booker") await p.fill("#winner", "Nova Vale");
      await apply();
      const changed = await card();
      assert.equal(changed.length, 4);
      assert.equal(changed[1].participants, "Raven Blade vs. Nova Vale");
      assert.equal(changed[1].effort, "push");
      assert.equal(changed[1].storylineId, before.ringmaster_booking_card[1].storylineId);
      assert.equal(changed[1].winner, mode === "booker" ? "Nova Vale" : "—");
      assert.deepEqual(changed[3], before.ringmaster_booking_card[3]);
      await p.reload();
      assert.deepEqual(await card(), changed);
      // Run the opening month, including a PPV. Skip the player entirely after week one.
      for (let week = 1; week <= 4; week++) {
        if (week > 1) await go("booking_board_v2");
        if (week === 2) {
          await edit(1);
          await p.selectOption("#effort", "conserve");
          await apply();
        }
        assert.equal(await p.isDisabled("#runShow"), false, await p.innerText("#warnings"));
        await click(week === 1 ? "#watchShow" : "#runShow");
        if (week === 1) {
          await p.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
          await click("#finish");
          await click("#returnReport");
          assert.match(await p.innerText("#segments"), /pushed the pace/);
        }
        if (week === 2) {
          await p.waitForSelector("#segments > .seg");
          assert.match(await p.innerText("#segments"), /conserved energy/);
        }
        await click("#advanceWeek");
        await p.waitForURL("**/campaign_dashboard.html");
        assert.equal(await p.evaluate(() => RingmasterState.getWeek()), week + 1);
        if (week === 1) {
          const raven = await p.evaluate(() =>
            RingmasterState.getRoster().find((w) => w.name === "Raven Blade"),
          );
          assert.equal(raven.fatigue, 22);
        }
      }
      const saved = await snapshot();
      assert.equal(saved.ringmaster_show_history.length, 4);
      assert.equal(
        saved.ringmaster_show_history.filter((h) => h.card[0].eventFormat === "Pay-per-view").length,
        1,
      );
      await p.evaluate(() => {
        const S = RingmasterState,
          data = S.exportPrototypeSave();
        S.startCampaign({ brand_name: "Replace me", mode: "booker" });
        S.importPrototypeSave(data);
      });
      assert.deepEqual(await snapshot(), saved);
      await go("show_history");
      await click('a[href*="view=last"]');
      await click("#playMatches");
      await click("#finish");
      await click("#returnReport");
      assert.deepEqual(await snapshot(), saved);
      assert.deepEqual(meshes, []);
      assert.deepEqual(errors, []);
      console.log(
        "PASS",
        mode,
        "edit, availability, effort, first month, save round trip and replay without 3D",
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
