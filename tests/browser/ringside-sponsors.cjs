// A disposable career takes the sponsors who ask to be at ringside, sees them round the ring, is paid once
// and finds them there again in the archive; serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/ringside-sponsors.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/",
  shots = process.env.SPONSOR_SCREENSHOTS;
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
    // Record what is written on the match picture, without changing it.
    await page.addInitScript(() => {
      const write = CanvasRenderingContext2D.prototype.fillText;
      window.__written = [];
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        if (this.canvas.closest?.("#ringside")) window.__written.push(String(text));
        return write.call(this, text, ...rest);
      };
    });
    const board = "booking_board_v2.html",
      report = "post_show_report_v2.html";
    const go = (path) => page.goto(base + path);
    const cash = () => page.evaluate(() => RingmasterState.getCampaignState().cash);
    const offers = () =>
      page.$$eval(".offer", (all) =>
        all.map(({ dataset: { place, sponsor, accepted } }) => ({ place, sponsor, accepted })),
      );
    const estimate = async () =>
      Number(await page.locator("[data-night-estimate]").getAttribute("data-night-estimate"));

    // A week when somebody wants the mat and somebody else the replays.
    await go(board);
    await page.evaluate(() => {
      const S = RingmasterState;
      let ask = [];
      for (let tries = 0; tries < 400; tries++) {
        S.startCampaign({ brand_name: `Northstar ${tries}`, mode: "booker", starting_cash: 150000 });
        S.setCampaignState({ ...S.getCampaignState(), popularity: 62 });
        ask = RingmasterSponsors.offers(RingmasterCalendar.dateFor(1)).map(({ place }) => place);
        if (["mat", "barricade", "replay"].every((place) => ask.includes(place))) return;
      }
      throw Error("no such week: " + ask);
    });
    await page.reload();
    await page.waitForSelector(".offer");
    const asked = await offers();
    assert.ok(asked.length >= 3 && asked.every(({ accepted }) => accepted === "false"));
    assert.match(await page.textContent("#sponsorBrief"), /No sponsors on this show yet/);
    const start = await estimate();

    // Every offer taken moves the night's money, and the page says when it is too many.
    const take = (place) => page.click(`.offer[data-place="${place}"] button`);
    await take("mat");
    assert.equal(
      await page.evaluate(() => document.activeElement.textContent),
      "Drop",
      "the button keeps its place",
    );
    const mat = asked.find(({ place }) => place === "mat");
    const paid = Number(await page.locator("[data-sponsor-total]").getAttribute("data-sponsor-total"));
    assert.ok(paid > 0);
    assert.equal(await estimate(), start + paid);
    const nameOf = (id) => page.evaluate((id) => RingmasterSponsors.byId(id).name, id);
    await page.waitForFunction(
      (name) => document.querySelector("#ringNote")?.textContent.includes(name),
      await nameOf(mat.sponsor),
    );
    // It starts in the middle and goes wherever it is put on the picture of the ring.
    const spots = () =>
      page.$$eval('.spot-map button:not([data-owner=""])', (all) => all.map((b) => b.dataset.spot));
    const press = (spot) => page.click(`.spot-map [data-spot="${spot}"]`);
    await page.waitForSelector(".spot-map button");
    assert.deepEqual(await spots(), ["middle"]);
    await press("middle");
    assert.match(await page.textContent("[data-spot-note]"), /paid to be on the mat, so it keeps a place/);
    assert.deepEqual(await spots(), ["middle"], "nobody who has paid is left off");
    await press("side-3");
    await press("corner-2");
    await press("middle");
    assert.deepEqual(await spots(), ["corner-2", "side-3"]);
    if (shots) await page.locator(".hall-setup").screenshot({ path: shots + "/mat-places.png" });
    assert.equal(await estimate(), start + paid, "where it goes costs nothing");
    await take("barricade");
    assert.doesNotMatch(await page.textContent("#sponsorBrief"), /fan trust/);
    await take("replay");
    assert.match(
      await page.textContent("#sponsorBrief"),
      /3 sponsors is a lot for one show: it will cost 1 fan trust/,
    );
    if (shots) await page.locator("#sponsorOffers").screenshot({ path: shots + "/offers.png" });
    await take("barricade");
    assert.doesNotMatch(await page.textContent("#sponsorBrief"), /fan trust/, "and one can be dropped again");
    await take("barricade");
    await page.reload();
    await page.waitForSelector(".offer");
    assert.deepEqual(
      (await offers()).filter(({ accepted }) => accepted === "true").map(({ place }) => place),
      ["mat", "barricade", "replay"],
      "the deals are kept",
    );
    assert.ok(await page.isEnabled("#runShow"));

    // In the match they are round the ring, and the replay says who brought it.
    const expected = asked
      .filter(({ place }) => ["mat", "barricade", "replay"].includes(place))
      .map(({ place, sponsor }) => `${place}:${sponsor}`)
      .join(",");
    const watch = async (label) => {
      const before = await page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      await page.click("#playMatches");
      await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
      if (await page.locator("#bout option[value='opening']").count()) await page.selectOption("#bout", "0");
      if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
      await page.selectOption("#length", "full");
      await page.click("#matchView");
      await page.click("#risk3D");
      const canvas = page.locator("#ringside canvas");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
      const at = (time) =>
        page.locator("#timecode").evaluate((el, time) => {
          el.value = time;
          el.dispatchEvent(new Event("input"));
        }, time);
      await page.evaluate(() => (window.__written.length = 0));
      await at(15.8);
      assert.equal(await canvas.getAttribute("data-sponsors"), expected, label);
      assert.equal(
        await canvas.getAttribute("data-mat-spots"),
        `corner-2:${mat.sponsor} side-3:${mat.sponsor}`,
        label + " places on the mat",
      );
      const seen = await page.evaluate(() => window.__written);
      assert.ok(
        seen.includes(`ON THE MAT  ·  ${(await nameOf(mat.sponsor)).toUpperCase()}`),
        label + " credit",
      );
      if (shots) {
        await page.selectOption("#angle", "hard");
        await at(24);
        await page.screenshot({ path: `${shots}/${label}.png` });
        await page.selectOption("#angle", "broadcast");
      }
      // The last big landing again, brought to you by.
      await at(120);
      assert.equal(await canvas.getAttribute("data-replay-sponsor"), "", "only on a replay");
      await page.selectOption("#chapter", "replay");
      await page.waitForFunction(() => document.querySelector("#ringside canvas").dataset.replaySponsor);
      assert.equal(
        await canvas.getAttribute("data-replay-sponsor"),
        asked.find((o) => o.place === "replay").sponsor,
      );
      if (shots) {
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${shots}/${label}-replay.png` });
      }
      await page.click("#returnReport");
      assert.deepEqual(
        await page.evaluate(() => RingmasterState.exportPrototypeSave().keys),
        before,
        "watching changes nothing",
      );
    };
    await go(report);
    await watch("live");
    const lines = await page.$$eval("[data-ringside-sponsors] [data-place]", (all) =>
      all.map((x) => x.dataset.place),
    );
    assert.deepEqual(lines, ["mat", "barricade", "replay"]);
    const before = await cash();
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    const [show] = await page.evaluate(() => RingmasterState.getShowHistory());
    assert.deepEqual(
      show.sponsors.lines.map((l) => l.placement),
      ["mat", "barricade", "replay"],
    );
    assert.equal(show.ledger.filter(({ id }) => id === "sponsors").length, 1);
    assert.equal(await cash(), before + show.fallout.cash, "paid once");

    // Next week starts with none, and the old show still has its own.
    await go(board);
    await page.waitForSelector("#sponsorOffers");
    assert.ok((await offers()).every(({ accepted }) => accepted === "false"));
    const bank = await cash();
    await go(report + "?view=last&week=1");
    await watch("archive");
    assert.equal(await cash(), bank);
    await page.evaluate(() => RingmasterState.validateSave(RingmasterState.exportPrototypeSave()));

    // The whole list can be narrowed down.
    await go("sponsors.html");
    assert.equal(await page.locator(".sponsor-card:visible").count(), 100);
    await page.check("#sponsorOpen");
    const willing = await page.locator(".sponsor-card:visible").count();
    assert.ok(willing > 20 && willing < 100);
    await page.selectOption("#sponsorTrade", "Drinks");
    const drinks = await page.locator(".sponsor-card:visible").count();
    assert.ok(drinks > 1 && drinks < willing);
    assert.match(await page.textContent("#sponsorSummary"), new RegExp(`Showing ${drinks}\\.`));

    // Every ready-made show says who paid to be there.
    await go("world_shows.html?company=US");
    await page.waitForSelector(".world-show");
    await page.click("#us-finale [data-sponsors] summary");
    assert.match(
      await page.innerText("#us-finale [data-sponsors]"),
      /sponsors at ringside[^]*Main event[^]*Mat: main sponsor/i,
    );
    if (shots) await page.locator("#us-finale").screenshot({ path: shots + "/world.png" });
    assert.deepEqual(errors, []);
    console.log("ok ringside sponsors");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
