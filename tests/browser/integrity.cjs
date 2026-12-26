// Reproduce failed purchases, stale tabs and competing settlements in a disposable career.
// Start the repository's static server on 127.0.0.1:3000 before running.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const board = "booking_board_v2.html", report = "post_show_report_v2.html";
const go = (page, path) => page.goto(base + path);
const snapshot = (page) => page.evaluate(() => ({
  keys: RingmasterState.exportPrototypeSave().keys,
  revision: RingmasterState.getRevision(),
}));
const failCommitOnce = (page) => page.evaluate(() => {
  const original = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (key === "ringmaster_slot_revision") {
      Storage.prototype.setItem = original;
      throw new Error("Test quota failure");
    }
    return original.call(this, key, value);
  };
});
const start = (page, mode = "gm") => page.evaluate((mode) => {
  RingmasterState.startCampaign({ brand_name: "Northstar", mode });
}, mode);

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    ctx.setDefaultTimeout(8000);
    const a = await ctx.newPage(), b = await ctx.newPage();
    const errors = [], dialogs = [];
    for (const tab of [a, b]) {
      tab.on("pageerror", (error) => errors.push(error.message));
      tab.on("dialog", (dialog) => {
        dialogs.push(dialog.message());
        return dialog.dismiss();
      });
    }
    await go(a, "main_menu.html");
    await start(a);
    await go(a, board);
    await go(a, report);
    await go(b, "main_menu.html");
    await start(b);
    await go(b, board);
    const newSlot = await snapshot(b);
    await a.click("#advanceWeek");
    assert.match(dialogs.pop(), /another tab/);
    assert.deepEqual(await snapshot(b), newSlot, "old report cannot enter a new career");

    // Promoter previews can still be revised. GM broadcasts lock at bell time.
    await start(b, "booker");
    await go(b, board);
    await go(a, report);
    await b.reload(); // The first report takes a season-opening snapshot.
    await b.evaluate(() => RingmasterCalendar.confirmSpecial(1));
    const special = await snapshot(b);
    await a.click("#advanceWeek");
    assert.match(dialogs.pop(), /another tab/);
    assert.deepEqual(await snapshot(b), special, "a weekly preview cannot settle a PPV");
    await go(a, board);
    await go(b, board);
    await b.click("#clearCard");
    const empty = await snapshot(b);
    await a.click("#resetDefault");
    assert.match(dialogs.pop(), /another tab/);
    assert.deepEqual(await snapshot(b), empty, "an older board cannot restore the previous card");

    await start(b);
    await go(b, "title_management.html");
    await b.click('[data-edit="0"]');
    for (const id of ["champion", "prestige", "defences", "weeksSinceDefended", "status", "deleteTitle"])
      assert.ok(await b.isDisabled("#" + id), id);
    await b.fill("#name", "North <em>Star</em>");
    await b.evaluate(() => {
      document.getElementById("champion").value = "Nova Vale";
      document.getElementById("prestige").value = 100;
    });
    await b.click("#addUpdate");
    await b.click("#saveTitles");
    assert.equal(await b.locator(".belt-name em").count(), 0);
    assert.equal(await b.locator(".belt-name").first().textContent(), "North <em>Star</em>");
    const title = await b.evaluate(() => RingmasterState.getTitles()[0]);
    assert.equal(title.champion, "L. Cross");
    assert.equal(title.prestige, 68);
    const original = await snapshot(b);
    await failCommitOnce(b);
    await b.click("#upgradeQuality");
    assert.match(await b.textContent("#statusBox"), /quota failure/);
    await b.click("#saveTitles");
    assert.deepEqual(await snapshot(b), original, "a failed upgrade cannot leak into Save Titles");
    await b.click("#upgradeQuality");
    const upgraded = await snapshot(b);
    assert.notEqual(upgraded.keys.ringmaster_titles[0].quality, title.quality);
    assert.ok(upgraded.keys.ringmaster_campaign_state.cash < original.keys.ringmaster_campaign_state.cash);

    await go(b, "production_team.html");
    await b.click('[data-id="crew_indie_scramble"]');
    assert.deepEqual(await snapshot(b), upgraded, "shopping is free");
    await b.click("#saveReturn");
    await b.waitForURL("**/" + board);
    const cost = await b.evaluate(() => {
      const setup = RingmasterState.getStaffSetup().productionSetup;
      return setup.crew.cost + setup.equipment.cost;
    });
    assert.ok(cost > 0);
    const forecast = await b.evaluate(() =>
      RingmasterFinance.forecast(RingmasterCalendar.dateFor(1), RingmasterState.getBookingCard()));
    assert.equal(forecast.productionCost, cost);
    assert.equal(Number(await b.locator("[data-night-estimate]").getAttribute("data-night-estimate")), forecast.net);
    await go(b, "campaign_dashboard.html");
    if(await b.locator("#hqTabs").isVisible())await b.locator('[data-screen-tab="checklist"]').click();
    assert.ok(await b.evaluate((net) => document.body.innerText.includes(
      "A steady night leaves about " + RingmasterFinance.money(net)), forecast.net));
    await go(b, "production_team.html");
    await b.click('[data-id="equip_premium"]');
    assert.match(await b.textContent("#productionFit"), /cannot fit the home arena/);
    assert.ok(await b.isDisabled("#saveReturn"));
    await go(b, board);
    await b.selectOption("#venueChoice", "civic");
    await go(b, "production_team.html");
    await b.click('[data-id="equip_premium"]');
    assert.match(await b.textContent("#productionFit"), /Fits tonight’s venue: Civic centre/);
    assert.ok(await b.isEnabled("#saveReturn"));
    const preHire = await snapshot(b);
    await b.click("#saveReturn");
    await b.waitForURL("**/" + board);
    assert.equal((await snapshot(b)).keys.ringmaster_campaign_state.cash, preHire.keys.ringmaster_campaign_state.cash, "selecting a package is not a purchase");
    await b.selectOption("#venueChoice", "hall");
    assert.match(await b.textContent("#warnings"), /cannot fit the community hall/);
    assert.ok(await b.isDisabled("#runShow"));
    assert.ok(await b.isDisabled("#watchShow"));
    const invalid = await snapshot(b);
    await go(b, report);
    assert.ok(await b.isDisabled("#advanceWeek"));
    assert.match(await b.textContent("#segments"), /cannot fit the community hall/);
    assert.deepEqual(await snapshot(b), invalid, "direct navigation cannot begin or settle an incompatible show");
    await go(b, board);
    await b.selectOption("#venueChoice", "civic");
    assert.ok(await b.isEnabled("#runShow"), "upgrading the booked venue immediately restores the show");
    assert.equal(await b.inputValue("#venueTier"), "theatre");
    assert.ok(await b.isDisabled("#venueTier"), "artwork cannot independently enlarge the booked venue");
    assert.match(await b.getAttribute("#arenaArt", "src"), /theatre\.webp$/);
    await b.selectOption("#venueChoice", "hall");
    assert.equal(await b.inputValue("#venueTier"), "hall");
    assert.match(await b.getAttribute("#arenaArt", "src"), /hall\.webp$/);
    assert.ok((await b.evaluate(()=>RingmasterState.getBookingCard())).every(s=>s.venueTier==="hall"));
    await go(b, "production_team.html");
    assert.ok(await b.isDisabled("#saveReturn"), "stored old hire is kept, with an explicit fix");
    await b.click("#houseSetup");
    await b.waitForURL("**/" + board);
    assert.equal((await snapshot(b)).keys.ringmaster_production_setup, null);

    // Run a compatible premium hire once, then change the package for the
    // next week. The archived ledger remains the original night's actual cost.
    await start(b);
    await go(b, board);
    await b.selectOption("#venueChoice", "civic");
    await go(b, "production_team.html");
    await b.click('[data-id="crew_indie_scramble"]');
    await b.click('[data-id="equip_premium"]');
    await b.click("#saveReturn");
    await b.waitForURL("**/" + board);
    // Simulate an old direct report card which carried independent stadium art.
    await b.evaluate(()=>RingmasterState.setBookingCard(RingmasterState.getBookingCard().map(s=>({...s,venueTier:"stadium"}))));
    await go(b, report);
    assert.ok(await b.isEnabled("#advanceWeek"));
    assert.ok((await b.evaluate(()=>RingmasterState.getBookingCard())).every(s=>s.venueTier==="theatre"));
    await b.reload();
    assert.ok((await b.evaluate(()=>RingmasterState.getBookingCard())).every(s=>s.venueTier==="theatre"), "GM resume keeps the locked actual venue");
    const productionAmount = Number(await b.locator('[data-ledger="production"]').getAttribute("data-amount"));
    assert.equal(productionAmount, -34500);
    const beforePremium = await snapshot(b);
    await b.click("#advanceWeek");
    await b.waitForURL("**/campaign_dashboard.html");
    let premiumHistory = (await snapshot(b)).keys.ringmaster_show_history;
    assert.equal(premiumHistory.length, 1);
    assert.equal(premiumHistory[0].calendar.venueId, "civic");
    assert.equal(premiumHistory[0].calendar.venueTier, "theatre");
    assert.ok(premiumHistory[0].card.every(s=>s.venueTier==="theatre"), "historical playback records the paid-for venue");
    assert.equal(premiumHistory[0].ledger.find(x => x.id === "production").amount, productionAmount);
    assert.match(premiumHistory[0].ledger.find(x => x.id === "production").sub, /Premium Stage Build/);
    assert.equal((await snapshot(b)).keys.ringmaster_campaign_state.cash,
      beforePremium.keys.ringmaster_campaign_state.cash + premiumHistory[0].fallout.cash);
    await go(b, "production_team.html");
    await b.click("#houseSetup");
    await b.waitForURL("**/" + board);
    const beforeArchive = await snapshot(b);
    await go(b, report + "?view=last&week=1");
    assert.equal(Number(await b.locator('[data-ledger="production"]').getAttribute("data-amount")), productionAmount);
    await b.reload();
    assert.deepEqual(await snapshot(b), beforeArchive, "reopening a settled hire never charges it again");

    await start(b, "booker");
    await go(b, board);
    await b.click("#reactIntel");
    await b.locator("[data-del]").last().click();
    assert.equal((await snapshot(b)).keys.ringmaster_pre_show_intel.reacted, false);
    await b.evaluate(() => {
      const card = RingmasterState.getBookingCard();
      card.at(-1).participants = "L. Cross vs. Nova Vale";
      RingmasterState.setBookingCard(card);
    });
    await go(b, report);
    const before = await snapshot(b);
    await failCommitOnce(b);
    await b.click("#advanceWeek");
    await b.waitForFunction(() => !document.getElementById("advanceWeek").disabled);
    assert.match(dialogs.pop(), /quota failure/);
    assert.deepEqual(await snapshot(b), before, "late failure rolled back every section");
    await b.click("#advanceWeek");
    await b.waitForURL("**/campaign_dashboard.html");
    const settled = (await snapshot(b)).keys;
    assert.equal(settled.ringmaster_show_history.length, 1);
    assert.equal(settled.ringmaster_titles[0].defences, 3);
    assert.equal(settled.ringmaster_storylines[0].weeksActive, 4);
    assert.equal(settled.ringmaster_campaign_state.cash,
      before.keys.ringmaster_campaign_state.cash + settled.ringmaster_last_show_report.fallout.cash);
    const notes = settled.ringmaster_last_show_report.fallout.notes;
    const complaints = notes.filter((n) => n.includes("ranked #"));
    assert.ok(complaints.length > 0);
    assert.equal(new Set(complaints).size, complaints.length, "retry cannot repeat morale notes");

    await start(b);
    await go(b, board);
    await go(a, report);
    await go(b, report);
    // Hold the actual career lock until both reports have requested settlement.
    await a.evaluate(async () => {
      await new Promise((ready) => navigator.locks.request("ringmaster-career", () =>
        new Promise((release) => { window.releaseBoth = release; ready(); })));
    });
    const collision = Promise.any([a, b].map((page) => page.waitForEvent("dialog")));
    await Promise.all([a.click("#advanceWeek"), b.click("#advanceWeek")]);
    assert.match((await collision).message(), /Another tab is saving this show/);
    await a.waitForFunction(async () => {
      const {pending, held} = await navigator.locks.query();
      return pending.filter((l) => l.name === "ringmaster-career").length === 1 &&
        held.filter((l) => l.name.startsWith("ringmaster-show-")).length === 1;
    });
    assert.equal((await snapshot(a)).keys.ringmaster_week, 1);
    await a.evaluate(() => window.releaseBoth());
    await Promise.any([a, b].map((page) => page.waitForURL("**/campaign_dashboard.html")));
    const winner = a.url().endsWith("campaign_dashboard.html") ? a : b;
    const other = winner === a ? b : a;
    await other.waitForFunction(() => !document.getElementById("advanceWeek").disabled);
    const result = (await snapshot(winner)).keys;
    assert.equal(result.ringmaster_week, 2);
    assert.equal(result.ringmaster_show_history.length, 1);
    assert.equal(result.ringmaster_titles[0].defences, 3);
    assert.match(dialogs.pop(), /Another tab is saving this show/);
    await other.click("#advanceWeek");
    assert.match(dialogs.pop(), /career changed/);
    assert.deepEqual((await snapshot(winner)).keys, result, "stale retry cannot settle again");
    await start(winner);
    await winner.evaluate(() => {
      const roster = RingmasterState.getRoster()
        .filter((w) => ["L. Cross", "Raven Blade", "Nova Vale"].includes(w.name));
      roster.find((w) => w.name === "Raven Blade").injury = { weeksOut: 2 };
      RingmasterState.setRoster(roster);
      RingmasterState.writeJson(RingmasterState.STORAGE_KEYS.storylines, []);
    });
    await go(winner, board);
    const short = await winner.evaluate(() => RingmasterState.getBookingCard());
    const matches = short.filter((s) => s.type === "Match");
    assert.equal(matches.length, 1);
    assert.equal(matches[0].participants, "L. Cross vs. Nova Vale");
    assert.equal(matches[0].storylineId, "");
    assert.equal(await winner.isDisabled("#runShow"), false);
    await winner.click("#pickContender");
    assert.ok(await winner.getByRole("button", {name: "Raven Blade", exact: true}).isDisabled());
    assert.equal(await winner.locator("#defenceSlot option").count(), 1);
    await winner.keyboard.press("Escape");
    await winner.evaluate(() => RingmasterState.setRoster([]));
    await go(winner, "performance.html");
    assert.equal(await winner.isDisabled("#train"), true);
    await go(winner, board);
    await winner.click("#resetDefault");
    assert.ok(await winner.isDisabled("#runShow"));
    assert.match(await winner.textContent("#warnings"), /two fit, signed wrestlers/);

    await start(winner);
    await go(winner, "title_management.html");
    await winner.fill("#name", "Northstar Cup");
    await winner.click("#addUpdate");
    await winner.click("#saveTitles");
    const cup = await winner.evaluate(() => RingmasterState.getTitles().at(-1));
    assert.equal(cup.status, "Vacant");
    await winner.evaluate((cup) => RingmasterState.setBookingCard([{
      name: "Final", type: "Match", participants: "Raven Blade vs. Nova Vale",
      mins: 20, titleMatch: true, titleId: cup.id, winner: "—", finish: "Competitive result",
    }]), cup);
    await go(winner, report);
    assert.match(await winner.textContent("#titleOutcomes"), /won the vacant title/);
    await winner.click("#advanceWeek");
    await winner.waitForURL("**/campaign_dashboard.html");
    const awarded = await winner.evaluate(() => RingmasterState.getTitles().at(-1));
    assert.equal(awarded.status, "Active");
    assert.equal(awarded.champion, await winner.evaluate(() => RingmasterState.getLastShowReport().card[0].winner));
    // The full directory must never rebuild a world for each sort comparison.
    await start(winner);
    await go(winner, board);
    await winner.evaluate(() => {
      for (let week = 1; week <= 24; week++) RingmasterTerritory.commit(week, 72);
    });
    await go(winner, "scouting.html");
    await winner.waitForSelector("#cards article");
    const reads = await winner.evaluate(() => {
      const original = Storage.prototype.getItem;
      let count = 0;
      Storage.prototype.getItem = function (key) {
        if (key === "ringmaster_world") count++;
        return original.call(this, key);
      };
      try {
        const order = document.getElementById("order");
        return ["record", "rating"].map((value) => {
          order.value = value;
          count = 0;
          order.dispatchEvent(new Event("input"));
          return count;
        });
      } finally {
        Storage.prototype.getItem = original;
      }
    });
    assert.deepEqual(reads, [1, 1]);
    assert.match(await winner.textContent("#count"), /1000 wrestlers/);

    // Play a show in each mode, then change only the mode in the exported file.
    // The menu refuses it, says why and leaves the career being played alone.
    await b.close();
    for (const [mode, other, said] of [["gm", "booker", /General Manager career/], ["booker", "gm", /Promoter career/]]) {
      await go(a, "main_menu.html");
      await start(a, mode);
      await go(a, board);
      await go(a, report);
      await a.click("#advanceWeek");
      await a.waitForURL("**/campaign_dashboard.html");
      await go(a, "main_menu.html");
      const played = await snapshot(a);
      assert.equal(played.keys.ringmaster_show_history[0].careerMode, mode);
      assert.equal(played.keys.ringmaster_last_show_report.careerMode, mode);
      const choose = (career) => a.setInputFiles("#saveFile", {
        name: "save.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ version: 1, keys: { ...played.keys, ringmaster_brand_profile: { ...played.keys.ringmaster_brand_profile, mode: career } } })),
      });
      const asked = dialogs.length;
      await choose(other);
      await a.getByText(said).waitFor();
      assert.equal(dialogs.length, asked, "refused before asking to replace the career");
      assert.deepEqual(await snapshot(a), played, mode + " career unchanged");
      // The unedited save gets as far as asking to replace the current career.
      const question = a.waitForEvent("dialog");
      await choose(mode);
      assert.match((await question).message(), /Replace the current campaign/);
      // The career still plays by its own rules: only a Promoter picks winners.
      await go(a, board);
      await a.click('[data-edit="1"]');
      assert.equal(await a.inputValue("#type"), "Match");
      assert.equal(await a.isVisible("#winner"), mode === "booker", mode + " winner control");
    }
    assert.deepEqual(errors, []);
    console.log("PASS: obsolete careers and editors, PPV changes, GM titles, paid upgrades, production quotes, deleted intel, retry, concurrent settlement, short rosters, vacant titles, one world read per scouting sort and saves edited to the other career mode");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
