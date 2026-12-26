// Start python -m http.server 3000 in the repository root before running.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { findRoster, countRoster } = require("./paged-roster-helpers.cjs");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
        // The suite reads finished pages; motion has its own scenario at the end.
        reducedMotion: "reduce",
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const go = (file) => page.goto(base + file);
    await go("main_menu.html");
    assert.equal(await page.locator("#continueCareer").isVisible(), false);
    await page.locator("#newCareer").click();
    await page.locator("#brandName").fill("Northstar <test>");
    await page.locator("#saveContinue").click();
    await page.waitForURL("**/campaign_dashboard.html");
    assert.equal(
      await page.locator("#brandTitle").textContent(),
      "Northstar <test>",
    );
    await go("booking_board_v2.html");
    assert.equal(await page.locator("#segCount").textContent(), "4");
    await page.locator("#clearCard").click();
    assert.equal(await page.locator("#runShow").isDisabled(), true);
    await page.reload();
    assert.equal(await page.locator("#segCount").textContent(), "0");
    await go("post_show_report_v2.html");
    assert.equal(await page.locator("#advanceWeek").isDisabled(), true);
    assert.equal(await page.evaluate(() => RingmasterState.getWeek()), 1);
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.ok(Number(await page.locator("#overall").textContent()) > 0);
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    assert.equal(await page.evaluate(() => RingmasterState.getWeek()), 2);
    const cash = await page.evaluate(
      () => RingmasterState.getCampaignState().cash,
    );
    assert.equal(
      await page.evaluate(() => RingmasterState.getShowHistory().length),
      1,
    );
    await go("post_show_report_v2.html?view=last");
    assert.equal(await page.locator("#advanceWeek").isVisible(), false);
    await page.reload();
    assert.equal(
      await page.evaluate(() => RingmasterState.getCampaignState().cash),
      cash,
    );
    // Two segments in the same feud accumulate, but only one week of story age passes.
    await page.evaluate(() => {
      const S = RingmasterState;
      S.startCampaign({ brand_name: "Regression", starting_cash: 100000 });
      S.writeJson(S.STORAGE_KEYS.storylines, [
        {
          id: "feud",
          name: "Test feud",
          participants: "L. Cross vs. Victor Kane",
          heat: 50,
          clarity: 60,
          status: "Building",
          weeksActive: 2,
        },
      ]);
      S.writeJson(S.STORAGE_KEYS.titles, [
        {
          id: "world",
          name: "World",
          champion: "L. Cross",
          prestige: 60,
          status: "Active",
          quality: "TV Ready",
          notes: [],
        },
      ]);
      S.setBookingCard([
        {
          name: "Opener",
          type: "Match",
          matchType: "Singles Match",
          participants: "L. Cross vs. Victor Kane",
          winner: "Victor Kane",
          finish: "DQ",
          mins: 12,
          titleMatch: true,
          titleId: "world",
          storylineId: "feud",
        },
        {
          name: "Follow-up",
          type: "Promo",
          participants: "L. Cross",
          winner: "L. Cross",
          finish: "Promo Win",
          mins: 5,
          storylineId: "feud",
        },
      ]);
    });
    await go("post_show_report_v2.html");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const result = await page.evaluate(() => ({
      story: RingmasterState.readJson("ringmaster_storylines")[0],
      title: RingmasterState.readJson("ringmaster_titles")[0],
      report: RingmasterState.getLastShowReport(),
    }));
    assert.equal(result.title.champion, "L. Cross");
    assert.equal(result.story.weeksActive, 3);
    assert.equal(
      result.report.storyResults[1].heatBefore,
      result.report.storyResults[0].heatAfter,
    );
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const file of [
        "main_menu.html",
        "campaign_dashboard.html",
        "booking_board_v2.html",
        "post_show_report_v2.html?view=last",
        "brand_creator.html",
        "select_brand.html",
        "brand_assets.html",
      ]) {
        await go(file);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          `${file} overflows at ${width}`,
        );
      }
    }
    // The same challenger selection must book a scripted finish or a competitive match.
    for (const mode of ["booker", "gm"]) {
      await go("main_menu.html");
      await page.evaluate(
        (mode) =>
          RingmasterState.startCampaign({ brand_name: "Contender test", mode }),
        mode,
      );
      await go("booking_board_v2.html");
      await page.click("#pickContender");
      await page
        .locator("#contenderRows")
        .getByRole("button", { name: "Kayla Stone" })
        .click();
      assert.equal(
        await page.locator("#plannedWinner").isVisible(),
        mode === "booker",
      );
      if (mode === "booker")
        await page.selectOption("#plannedWinner", "Kayla Stone");
      await page.click("#confirmDefence");
      const card = await page.evaluate(() => RingmasterState.getBookingCard());
      assert.equal(card.length, 4);
      assert.equal(card[3].participants, "L. Cross vs. Kayla Stone");
      assert.equal(card[3].winner, mode === "booker" ? "Kayla Stone" : "—");
      await page.click("#runShow");
      await page.click("#advanceWeek");
      await page.waitForURL("**/campaign_dashboard.html");
      await go("booking_board_v2.html");
      await page.click("#pickContender");
      const formerOpponent =
        mode === "booker"
          ? "L. Cross"
          : await page.evaluate(() =>
              RingmasterState.getLastShowReport().card.at(-1).winner ===
              "L. Cross"
                ? "Kayla Stone"
                : "L. Cross",
            );
      const previousRow = page
        .locator("#contenderRows tr")
        .filter({
          has: page.getByRole("button", { name: formerOpponent, exact: true }),
        });
      assert.match(await previousRow.textContent(), /Week 1 · 1 total/);
    }
    // A GM career cannot be rebranded into Booker to unlock scripted finishes.
    page.once("dialog", (d) => d.accept());
    await go("brand_creator.html?new=1");
    await page.locator("#mode").selectOption("gm");
    await page.locator("#brandName").fill("Ironworks Athletic");
    await page.locator("#saveContinue").click();
    await page.waitForURL("**/campaign_dashboard.html");
    await go("brand_creator.html");
    assert.equal(await page.locator("#mode").isDisabled(), true);
    assert.equal(await page.locator("#modeLocked").isVisible(), true);
    await page.evaluate(() => {
      const mode = document.querySelector("#mode");
      mode.disabled = false;
      mode.value = "booker";
    });
    await page.locator("#brandName").fill("Ironworks Rebranded");
    await page.locator("#saveContinue").click();
    await page.waitForURL("**/campaign_dashboard.html");
    assert.deepEqual(
      await page.evaluate(() => [
        RingmasterState.getCareerMode(),
        RingmasterState.getBrandProfile().brand_name,
      ]),
      ["gm", "Ironworks Rebranded"],
    );
    await go("booking_board_v2.html");
    assert.equal(await page.locator("#winner").isVisible(), false);
    assert.equal(await page.locator("#finish").isVisible(), false);
    assert.match(await page.locator("#meta").textContent(), /General Manager/);
    // A GM sets a goal but not the result; the report and its archive show what happened.
    await page.locator("#name").fill("Proving Ground");
    await page.locator("#participants").fill("Raven Blade vs. J. Strike");
    await page.locator("#goal").selectOption("build");
    await page.locator("#goalTarget").fill("Nobody Booked");
    await page.locator("#addSegment").click();
    assert.equal(await page.locator("#runShow").isDisabled(), true);
    await page.locator("#segments [data-del]").last().click();
    await page.locator("#goalTarget").fill("Raven Blade");
    await page.locator("#addSegment").click();
    assert.match(await page.locator("#segments").textContent(), /Goal: Build a challenger · Raven Blade/);
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    const liveGoal = await page.locator("#segments [data-goal]").textContent();
    assert.match(liveGoal, /Goal (achieved|missed): Build a challenger · Raven Blade/);
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const saved = await page.evaluate(() => RingmasterState.getLastShowReport());
    assert.equal(saved.goalResults.length, 1);
    const goalMatch = saved.card[saved.goalResults[0].index];
    assert.equal(
      saved.goalResults[0].met,
      goalMatch.winner === "Raven Blade" &&
        /achieved/.test(liveGoal),
    );
    await go("post_show_report_v2.html?view=last");
    assert.equal(await page.locator("#segments [data-goal]").textContent(), liveGoal);
    const roundTrip = await page.evaluate(() => {
      const before = JSON.stringify(RingmasterState.exportPrototypeSave().keys);
      RingmasterState.importPrototypeSave(RingmasterState.exportPrototypeSave());
      return before === JSON.stringify(RingmasterState.exportPrototypeSave().keys);
    });
    assert.equal(roundTrip, true);
    // Calendar: one special event per month, charged once, on the date the calendar says.
    page.on("dialog", (d) => d.accept());
    await go("brand_creator.html?new=1");
    await page.locator("#brandName").fill("Harbour City Wrestling");
    await page.locator("#saveContinue").click();
    await page.waitForURL("**/campaign_dashboard.html");
    assert.equal(await page.locator("#calendarRows .data-row").count(), 4);
    assert.equal(await page.locator("#calendarRows [data-special]").count(), 4);
    const cashOf = () => page.evaluate(() => RingmasterState.getCampaignState().cash);
    const startCash = await cashOf();
    await page.locator('[data-special="2"]').click();
    await page.waitForLoadState("load");
    await page.locator('#calendarRows [data-week="2"]').waitFor();
    assert.equal(await cashOf(), startCash - 10000);
    assert.equal(await page.locator("#calendarRows [data-special]").count(), 0);
    assert.match(await page.locator('#calendarRows [data-week="2"]').textContent(), /Special event/);
    const runWeek = async () => {
      await go("booking_board_v2.html");
      const format = await page.locator("#eventFormat").inputValue();
      assert.equal(await page.locator("#eventFormat").isDisabled(), true);
      const brief = await page.locator("#dateBrief").textContent() + await page.locator("#pledges").textContent();
      await page.locator("#resetDefault").click();
      await page.locator("#runShow").click();
      await page.waitForURL("**/post_show_report_v2.html");
      await page.locator("#advanceWeek").click();
      await page.waitForURL("**/campaign_dashboard.html");
      return { format, brief, show: await page.evaluate(() => RingmasterState.getShowHistory()[0]) };
    };
    const week1 = await runWeek();
    assert.equal(week1.format, "Weekly show");
    assert.equal(week1.show.calendar.venue, "Home arena");
    assert.equal(week1.show.calendar.hireDue, 6000);
    assert.equal(week1.show.calendar.net, week1.show.calendar.gate - 6000);
    assert.match(week1.brief, /Venue hire−\$6,000/);
    const beforeSpecial = await cashOf();
    const week2 = await runWeek();
    assert.equal(week2.format, "Pay-per-view");
    assert.equal(week2.show.calendar.venue, "Special event arena");
    assert.equal(week2.show.calendar.hireDue, 30000);
    assert.match(week2.show.showName, /^PPV · /);
    assert.equal(await cashOf(), Math.max(0, beforeSpecial + week2.show.fallout.cash));
    assert.equal(week2.show.calendar.competing, /same night/.test(week2.brief));
    const afterSpecial = await cashOf();
    await go("post_show_report_v2.html?view=last");
    await page.reload();
    await go("campaign_dashboard.html");
    assert.equal(await cashOf(), afterSpecial);
    assert.equal(await page.locator('#calendarRows [data-status="done"]').count(), 2);
    assert.equal(await page.locator("#calendarRows [data-special]").count(), 0);
    assert.equal(
      await page.evaluate(() => { try { RingmasterCalendar.confirmSpecial(4); return "moved"; } catch (e) { return e.message; } }),
      "This month's special event is already confirmed.",
    );
    const week3 = await runWeek();
    assert.equal(week3.format, "Weekly show");
    // Roster: payroll is charged with each show, contracts tick, and availability blocks a card.
    assert.equal(week3.show.calendar.payroll, week1.show.calendar.payroll);
    assert.ok(week1.show.calendar.payroll > 0);
    assert.match(week1.brief, /Payroll8 wrestlers under contract−\$[\d,]+/);
    assert.equal(
      week1.show.fallout.notes.some((n) => /^Payroll: \$[\d,]+ paid to 8 wrestlers/.test(n)),
      true,
    );
    const contractsNow = await page.evaluate(() => RingmasterRoster.load().map((w) => [w.name, w.contract.weeksLeft]));
    await go("roster_momentum.html");
    assert.equal(await countRoster(page, "#grid [data-renew]"), 8);
    await page.evaluate(() => {
      const roster = RingmasterRoster.load();
      const set = (name, change) => Object.assign(roster.find((w) => w.name === name), change);
      set("Raven Blade", { fatigue: 90 });
      set("J. Strike", { morale: 20 });
      set("Kayla Stone", { contract: { wage: 1400, weeksLeft: 0 } });
      RingmasterState.setRoster(roster);
    });
    await go("booking_board_v2.html");
    // The house card swaps out wrestlers who cannot wrestle; an angle still needs its performer signed.
    await page.locator("#resetDefault").click();
    const subbed = await page.evaluate(() => RingmasterState.getBookingCard().filter((s) => s.substitute));
    console.log("  substitutes: " + subbed.map((s) => `${s.name}: ${s.participants} (${s.substitute})`).join("; "));
    const singles = subbed.find((s) => s.name === "Singles Match");
    assert.ok(singles, "the singles match had its wrestlers replaced");
    assert.doesNotMatch(singles.participants, /Raven Blade|J\. Strike/);
    assert.match(await page.locator("[data-substitute]").first().textContent(), /replaces Raven Blade \(exhausted\)/);
    assert.equal(await page.locator("#runShow").isDisabled(), false);
    assert.ok(await page.evaluate(() => !RingmasterState.getBookingCard().some((s) => s.participants.includes("Kayla Stone"))));
    // Booked by hand, the unavailable wrestlers block the card.
    await page.evaluate(() => {
      const card = RingmasterState.getBookingCard();
      const i = card.findIndex((s) => s.name === "Singles Match");
      card[i] = { ...card[i], participants: "Raven Blade vs. J. Strike", winner: "Raven Blade", substitute: "" };
      card.push({ name: "Expired guest", type: "Angle", mins: 4, participants: "Kayla Stone" });
      RingmasterState.setBookingCard(card);
    });
    await page.reload();
    assert.equal(await page.locator("#runShow").isDisabled(), true);
    const blocked = await page.locator("#warnings").textContent();
    assert.match(blocked, /Raven Blade is exhausted/);
    assert.match(blocked, /J\. Strike refuses to wrestle/);
    assert.match(blocked, /Kayla Stone's contract has expired/);
    const weekBefore = await page.evaluate(() => RingmasterState.getWeek());
    await go("post_show_report_v2.html");
    assert.equal(await page.locator("#advanceWeek").isDisabled(), true);
    assert.equal(await page.evaluate(() => RingmasterState.getWeek()), weekBefore);
    await go("campaign_dashboard.html");
    assert.match(await page.locator("#officeNotes").textContent(), /Kayla Stone's contract has expired/);
    await go("roster_momentum.html");
    assert.equal(await (await findRoster(page, '[data-renew="J. Strike"]')).isDisabled(), true);
    const cashBeforeRenewal = await cashOf();
    const kaylaOffer = await page.evaluate(() =>
      RingmasterRoster.renewalOffer(RingmasterRoster.load().find((w) => w.name === "Kayla Stone")),
    );
    assert.equal(kaylaOffer.bonus, kaylaOffer.wage * 2);
    await (await findRoster(page, '[data-renew="Kayla Stone"]')).click();
    await page.locator("#renewalNotice").getByText(/Kayla Stone signed through Week/).waitFor();
    assert.equal(await cashOf(), cashBeforeRenewal - kaylaOffer.bonus);
    assert.equal(
      await page.evaluate(() => RingmasterRoster.load().find((w) => w.name === "Kayla Stone").contract.weeksLeft),
      12,
    );
    await page.evaluate(() => {
      const roster = RingmasterRoster.load();
      Object.assign(roster.find((w) => w.name === "Raven Blade"), { fatigue: 10 });
      Object.assign(roster.find((w) => w.name === "J. Strike"), { morale: 70 });
      RingmasterState.setRoster(roster);
    });
    const week4 = await runWeek();
    assert.equal(week4.format, "Weekly show");
    const contractsAfter = await page.evaluate(() => Object.fromEntries(RingmasterRoster.load().map((w) => [w.name, w.contract.weeksLeft])));
    for (const [name, weeks] of contractsNow)
      assert.equal(contractsAfter[name], name === "Kayla Stone" ? 11 : weeks - 1, name);
    assert.equal(
      await page.evaluate(() => RingmasterState.getRoster().some((w) => /unsigned/i.test(w.role || ""))),
      false,
    );
    // Backstage inbox: messages come from saved results, a promise is judged on later shows.
    // The calendar career left its messages unanswered; that is recorded, not lost.
    // Requests just raised on the current show still have a week to answer.
    const neglected = await page.evaluate(() => RingmasterInbox.read().filter(m => m.week < RingmasterState.getWeek() - 1));
    assert.ok(neglected.length > 0 && neglected.every((m) => m.status === "ignored" && /No reply before the Week \d show/.test(m.record[0].text)));
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Inbox City Wrestling", mode: "booker", starting_cash: 100000 }));
    assert.equal(await page.evaluate(() => RingmasterInbox.read().length), 0);
    await runWeek();
    assert.equal(await page.evaluate(() => RingmasterInbox.read().length), 0, "one loss is not a streak");
    await runWeek();
    const inboxNow = await page.evaluate(() => RingmasterInbox.read());
    assert.ok(inboxNow.length > 0, "two shows with repeat losers must raise a message");
    for (const m of inboxNow) {
      assert.ok(m.evidence.length > 0, `${m.id} cites no saved event`);
      for (const ev of m.evidence) assert.ok(ev.week >= 1 && ev.week <= 2, `${m.id} cites week ${ev.week}`);
    }
    const openStreak = inboxNow.find((m) => m.status === "open" && m.type === "streak");
    assert.ok(openStreak, "expected an open losing-streak message after week 2");
    const streakLosses = await page.evaluate(
      (name) => RingmasterInbox.appearances(name).filter((a) => a.isMatch).slice(0, 2).map((a) => a.result),
      openStreak.about,
    );
    assert.deepEqual(streakLosses, ["loss", "loss"]);
    await go("campaign_dashboard.html");
    assert.match(await page.locator(`#inboxRows [data-open="${openStreak.id}"]`).textContent(), /Two losses in a row/);
    assert.match(await page.locator('.site-nav a[href="inbox.html"], nav a[href="inbox.html"]').first().textContent(), /Inbox \(\d+\)/);
    await go("inbox.html");
    const moraleBefore = await page.evaluate((n) => RingmasterRoster.load().find((w) => w.name === n).morale, openStreak.about);
    await page.locator(`[data-thread="${openStreak.id}"]`).click();
    const card = page.locator(`[data-id="${openStreak.id}"]`);
    assert.match(await card.textContent(), /Lost to .* in /);
    await card.locator('[data-reply="promise"]').click();
    assert.equal(await page.locator(`[data-id="${openStreak.id}"] [data-reply]`).count(), 0);
    assert.equal(await page.locator(`[data-id="${openStreak.id}"] [data-commitment="pending"]`).count(), 1);
    assert.equal(
      await page.evaluate((n) => RingmasterRoster.load().find((w) => w.name === n).morale, openStreak.about),
      Math.min(100, moraleBefore + 3),
    );
    await page.reload();
    assert.equal(await page.locator(`[data-id="${openStreak.id}"][data-status="answered"]`).count(), 1);
    const week5 = await runWeek();
    assert.match(week5.brief, new RegExp(`${openStreak.about} needs a win by Week 4`));
    const judge = () =>
      page.evaluate((id) => {
        const m = RingmasterInbox.read().find((x) => x.id === id);
        return {
          commitment: m.commitment,
          record: m.record.map((r) => r.text),
          wins: RingmasterInbox.appearances(m.about).filter((a) => a.week >= 3 && a.result === "win").map((a) => a.week),
          morale: RingmasterRoster.load().find((w) => w.name === m.about).morale,
        };
      }, openStreak.id);
    let verdict = await judge();
    if (!verdict.wins.length) {
      assert.equal(verdict.commitment.status, "pending", "one week of grace remains");
      await runWeek();
      verdict = await judge();
    }
    assert.equal(verdict.commitment.status, verdict.wins.length ? "kept" : "broken");
    assert.match(verdict.record.at(-1), verdict.wins.length ? /Promise kept on the Week \d show/ : /Promise broken on the Week 4 show/);
    const inboxSettled = await page.evaluate(() => localStorage.getItem("ringmaster_inbox"));
    await go("post_show_report_v2.html?view=last");
    await go("show_history.html");
    assert.equal(await page.evaluate(() => localStorage.getItem("ringmaster_inbox")), inboxSettled, "reading old reports must not touch the inbox");
    const inboxSave = await page.evaluate(() => RingmasterState.exportPrototypeSave());
    await page.evaluate((save) => {
      localStorage.removeItem("ringmaster_inbox");
      RingmasterState.importPrototypeSave(save);
    }, inboxSave);
    assert.equal(await page.evaluate(() => localStorage.getItem("ringmaster_inbox")), inboxSettled);
    await go("inbox.html");
    await page.locator(`[data-thread="${openStreak.id}"]`).click();
    assert.equal(await page.locator(`[data-id="${openStreak.id}"] [data-commitment="${verdict.commitment.status}"]`).count(), 1);
    console.log(`  inbox: ${openStreak.about} promise ${verdict.commitment.status}; ${inboxNow.length} messages after week 2`);
    // The territory: rivals run their own shows; a clash night is settled once, on the saved scores.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Territory Test Wrestling", mode: "booker", starting_cash: 100000 }));
    await go("campaign_dashboard.html");
    assert.equal(await page.locator("#worldRows [data-promotion]").count(), 5);
    assert.match(await page.locator("#worldRecord").textContent(), /0 won · 0 lost · 0 drawn/);
    const rivalsAtStart = await page.evaluate(() => RingmasterTerritory.read().rivals);
    let clashes = 0;
    for (let w = 1; w <= 4; w++) {
      const before = await page.evaluate(() => ({ pop: RingmasterState.getCampaignState().popularity, world: localStorage.getItem("ringmaster_world") }));
      await go("booking_board_v2.html");
      await page.locator("#resetDefault").click();
      const date = await page.evaluate(() => RingmasterCalendar.dateFor(RingmasterState.getWeek()));
      assert.equal(await page.locator("#dateBrief [data-rival-form]").count(), date.competing ? 1 : 0);
      await page.locator("#runShow").click();
      await page.waitForURL("**/post_show_report_v2.html");
      assert.equal(await page.evaluate(() => localStorage.getItem("ringmaster_world")), before.world, "opening the report must not move the territory");
      const reportText = await page.locator("body").textContent();
      assert.equal(/Head to head:/.test(reportText), date.competing);
      await page.locator("#advanceWeek").click();
      await page.waitForURL("**/campaign_dashboard.html");
      const after = await page.evaluate(() => ({
        show: RingmasterState.getShowHistory()[0],
        world: RingmasterTerritory.read(),
        pop: RingmasterState.getCampaignState().popularity,
      }));
      assert.equal(after.world.results.length, w);
      assert.equal(after.world.rivals.every((r) => r.shows === w && r.lastShow.week === w), true);
      assert.equal(after.show.world.week, w);
      if (date.competing) {
        clashes += 1;
        const clash = after.show.world.clash;
        assert.equal(clash.rival, date.rival);
        assert.equal(clash.yourRating, Math.round(after.show.overall));
        assert.equal(clash.outcome, clash.yourRating > clash.rivalRating ? "won" : clash.yourRating < clash.rivalRating ? "lost" : "drew");
        assert.equal(clash.popularity, clash.outcome === "won" ? 2 : clash.outcome === "lost" ? -2 : 0);
        assert.ok(after.show.fallout.notes.includes(clash.note), "the swing is itemised in the saved fallout");
        assert.ok(reportText.includes(clash.note));
      } else assert.equal(after.show.world.clash, null);
      assert.equal(after.pop, Math.max(0, Math.min(100, before.pop + after.show.fallout.popularity)), "popularity moved by the saved fallout, once");
    }
    assert.equal(clashes, 1, "one clash night in the month");
    const territory = await page.evaluate(() => ({ record: RingmasterTerritory.record(), table: RingmasterTerritory.standings(), raw: localStorage.getItem("ringmaster_world") }));
    assert.equal(territory.record.wins + territory.record.losses + territory.record.draws, 1);
    assert.match(await page.locator("#worldRecord").textContent(), new RegExp(`${territory.record.wins} won · ${territory.record.losses} lost · ${territory.record.draws} drawn`));
    assert.equal(await page.locator('#worldRows [data-rank="1"]').getAttribute("data-promotion"), territory.table[0].id);
    assert.notEqual(JSON.stringify(territory.table.filter((p) => !p.you).map((p) => p.popularity)), JSON.stringify(rivalsAtStart.map((r) => r.popularity)), "rivals should have moved on their own results");
    await go("post_show_report_v2.html?view=last");
    assert.equal(await page.evaluate(() => localStorage.getItem("ringmaster_world")), territory.raw, "the archive must not move the territory");
    console.log(`  territory: ${JSON.stringify(territory.record)}; ${territory.table.map((p) => `${p.rank}. ${p.name} ${p.popularity}`).join(", ")}`);
    // Venue economics: the board costs every option, the choice is charged once, and a run date is fixed.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Venue Test Wrestling", mode: "booker", starting_cash: 100000 }));
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.equal(await page.locator("#venueOptions tbody tr").count(), 9);
    assert.equal(await page.locator('#venueOptions [data-chosen="true"]').getAttribute("data-option"), "home/standard");
    await page.locator("#venueChoice").selectOption("hall");
    await page.locator("#priceChoice").selectOption("premium");
    assert.equal(await page.locator('#venueOptions [data-chosen="true"]').getAttribute("data-option"), "hall/premium");
    const promised = Number(await page.locator('#venueOptions [data-chosen="true"] [data-net]').getAttribute("data-net"));
    assert.match(await page.locator("#dateBrief").textContent(), /community hall · 600 seats at \$28/);
    await page.reload();
    assert.equal(await page.locator("#venueChoice").inputValue(), "hall");
    const cashBeforeVenue = await cashOf();
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.equal(await cashOf(), cashBeforeVenue, "choosing and opening the report charge nothing");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const venueShow = await page.evaluate(() => RingmasterState.getShowHistory()[0]);
    assert.equal([venueShow.calendar.venueId, venueShow.calendar.priceId, venueShow.calendar.capacity, venueShow.calendar.ticket, venueShow.calendar.hireDue].join(), "hall,premium,600,28,2500");
    assert.equal(venueShow.calendar.net, promised, "the settled gate is the one the board showed");
    assert.equal(venueShow.calendar.attendance, Math.min(600, venueShow.calendar.demand));
    assert.equal(venueShow.fallout.notes.some((n) => /community hall was full/.test(n)), venueShow.calendar.fill >= 0.95);
    assert.match(await page.locator('#calendarRows [data-week="1"]').textContent(), /Community hall/);
    assert.match(await page.locator('#calendarRows [data-week="2"]').textContent(), /Home arena/);
    assert.equal(
      await page.evaluate(() => { try { RingmasterCalendar.setPlan(1, { venue: "civic" }); return "changed"; } catch (error) { return error.message; } }),
      "That date has passed.",
    );
    assert.equal(await page.evaluate(() => RingmasterCalendar.dateFor(1).venueId), "hall");
    console.log(`  venue: hall/premium drew ${venueShow.calendar.attendance} of ${venueShow.calendar.demand} wanting in, net $${venueShow.calendar.net}`);
    // Talent: IDs and portraits on the roster, rival rosters in scouting, a buyout that moves a wrestler.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Talent Test Wrestling", mode: "booker", starting_cash: 400000 }));
    await runWeek();
    await runWeek();
    const lastCard = await page.evaluate(() => RingmasterState.getShowHistory()[0].card);
    for (const segment of lastCard.filter((s) => s.type === "Match")) {
      assert.equal(segment.participantIds.every((id) => /^RM00[1-8]$/.test(id)), true, segment.name);
      assert.ok(segment.participantIds.includes(segment.winnerId), segment.name);
    }
    assert.equal(await page.locator("#worldRows [data-main-event]").count(), 4);
    assert.equal(await page.locator('#worldRows [data-promotion="you"]').getAttribute("data-roster"), "8");
    await page.waitForFunction(() => ![...document.querySelectorAll("#worldRows [data-main-event]")].some((n) => /RM\d{3}/.test(n.textContent)));
    await go("roster_momentum.html");
    assert.equal(await (await findRoster(page, '[data-talent="RM001"] .talent-face')).getAttribute("style"), "background-image:url(../assets/portraits/talent/RM001.webp);background-position:center top;background-size:cover");
    assert.equal(await countRoster(page, "#grid [data-talent]"), 8);
    await go("scouting.html");
    await page.locator(".scout-card").first().waitFor();
    assert.match(await page.locator("#count").textContent(), /^1000 wrestlers found/);
    await page.locator("#availability").selectOption("rival");
    assert.match(await page.locator("#count").textContent(), /^96 wrestlers found/);
    await page.locator("#order").selectOption("record");
    const target = await page.evaluate(() => {
      const card = document.querySelector(".scout-card");
      return { id: card.dataset.talent, employer: card.dataset.employer, text: card.textContent, record: RingmasterTerritory.recordOf(card.dataset.talent) };
    });
    assert.ok(target.record.wins >= 1 && target.record.losses === 0, "best record first");
    assert.match(target.text, new RegExp(`${target.record.wins}–0 in main events`));
    assert.match(target.text, /Buy out \$/);
    const cashBeforeBuyout = await cashOf();
    const quoted = Number((await page.locator(`[data-talent="${target.id}"] button`).textContent()).replace(/[^0-9]/g, ""));
    await page.locator(`[data-talent="${target.id}"] button`).click();
    assert.match(await page.locator("#terms").textContent(), /Buying out their .* contract costs \$/);
    await page.locator("#confirm").click();
    await page.locator("#status").filter({ hasText: "signed and is available" }).waitFor();
    assert.equal(await cashOf(), cashBeforeBuyout - quoted);
    const moved = await page.evaluate((id) => ({
      mine: RingmasterRoster.load().find((w) => w.id === id),
      employer: RingmasterTerritory.employer(id),
      rivalSize: RingmasterTerritory.read().rivals.map((r) => r.roster.length).sort().join(),
    }), target.id);
    assert.equal(moved.mine.id, target.id);
    assert.equal(moved.employer, null);
    assert.equal(moved.rivalSize, "23,24,24,24");
    assert.match(await page.locator("#count").textContent(), /^95 wrestlers found/);
    await go("roster_momentum.html");
    assert.equal(await countRoster(page, `#grid [data-talent="${target.id}"]`), 1);
    console.log(`  talent: bought out ${moved.mine.name} (${target.id}, ${target.record.wins}-0) from ${target.employer} for $${quoted}`);
    // Sponsors and the broadcast card: deals are quoted on the board, shown on the match card and paid once.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Sponsor Test Wrestling", mode: "booker", starting_cash: 100000 }));
    await go("sponsors.html");
    assert.equal(await page.locator(".sponsor-card").count(), 100);
    assert.equal(await page.locator('.sponsor-card[data-open="false"]').count(), await page.evaluate(() => RingmasterSponsors.SPONSORS.length - RingmasterSponsors.available().length));
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.equal(await page.locator("#sponsor option").count(), (await page.evaluate(() => RingmasterSponsors.available().length)) + 1);
    assert.match(await page.locator("#sponsorBrief").textContent(), /No sponsors on this show yet/);
    await page.evaluate(() => {
      const card = RingmasterState.getBookingCard();
      card[1].sponsorId = "big-ottos";
      card[3].sponsorId = "ironjaw";
      RingmasterState.setBookingCard(card);
    });
    await page.reload();
    for (const side of [1, 3]) await page.selectOption(`#apronSetup [data-part="${side}"] [data-set="sponsor"]`, "copperline");
    assert.equal(await page.locator("#cardList [data-sponsor], .card [data-sponsor]").count() >= 2, true);
    const quotedSponsors = Number(await page.locator("#sponsorBrief [data-sponsor-total]").getAttribute("data-sponsor-total"));
    assert.match(await page.locator("#sponsorBrief").textContent(), /2 segments and the ring.*3 sponsors is a lot for one show: it will cost 1 fan trust/);
    const beforeSponsors = await page.evaluate(() => RingmasterState.getCampaignState());
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.equal(await page.locator("#segments [data-tv-card]").count(), 2, "each match has a broadcast card");
    const mainCard = page.locator("#segments [data-tv-card]").nth(1);
    assert.equal(await mainCard.locator(".tv-wrestler").count(), 2);
    assert.match(await mainCard.textContent(), /Cage Match[\s\S]*VS[\s\S]*Presented by Ironjaw Energy Bite down\. Power up\./);
    for (const actor of await mainCard.locator(".tv-wrestler").all()) {
      const id = await actor.getAttribute("data-talent");
      assert.match(id, /^RM00[1-8]$/);
      assert.ok((await actor.locator(".tv-photo").getAttribute("style")).includes("/portraits/talent/" + id + ".webp"));
    }
    assert.equal(await page.locator("[data-sponsor-paid]").count(), 3);
    assert.equal(await page.locator("[data-ring-sponsor='copperline']").count(), 1);
    // The redesigned report: a verdict that matches the rating and a ledger that adds up to the net.
    const readLedger = () =>
      page.evaluate(() => ({
        rows: [...document.querySelectorAll("#ledger [data-ledger]")].map((r) => ({ id: r.dataset.ledger, amount: Number(r.dataset.amount) })),
        total: Number(document.querySelector("#ledger [data-ledger-total]").dataset.ledgerTotal),
        net: document.getElementById("net").textContent,
        band: document.getElementById("band").textContent,
        overall: Number(document.getElementById("overall").textContent),
      }));
    const liveLedger = await readLedger();
    assert.equal(liveLedger.rows.reduce((sum, r) => sum + r.amount, 0), liveLedger.total, "the ledger adds up to the net");
    assert.ok(!liveLedger.rows.some((r) => r.id === "other"), `every dollar is itemised: ${JSON.stringify(liveLedger.rows)}`);
    assert.ok(["gate", "merchandise", "sponsors", "hire", "payroll", "running"].every((id) => liveLedger.rows.some((r) => r.id === id)));
    assert.equal(liveLedger.band, liveLedger.overall >= 75 ? "Strong show" : liveLedger.overall >= 65 ? "Solid show" : liveLedger.overall >= 55 ? "Steady show" : "Weak show");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const sponsored = await page.evaluate(() => ({ show: RingmasterState.getShowHistory()[0], state: RingmasterState.getCampaignState() }));
    const paid = sponsored.show.sponsors;
    assert.equal(paid.lines.length, 3);
    assert.equal(paid.total, paid.lines.reduce((sum, line) => sum + line.amount, 0));
    assert.equal(paid.fanTrust, -1);
    assert.ok(paid.total >= quotedSponsors * 0.5 && paid.total <= quotedSponsors * 1.25, `paid ${paid.total} against a quote of ${quotedSponsors}`);
    for (const line of paid.lines) assert.ok(sponsored.show.fallout.notes.includes(line.note), line.note);
    assert.equal(sponsored.state.cash, beforeSponsors.cash + sponsored.show.fallout.cash, "the sponsor money is inside the one settled cash change");
    await go("sponsors.html");
    assert.equal(
      await page.evaluate(() => { try { RingmasterSponsors.setRing(1, "northgate"); return "changed"; } catch (error) { return error.message; } }),
      "That date has already been run.",
    );
    await go("post_show_report_v2.html?view=last");
    assert.ok((await page.locator("#consequences").textContent()).includes(paid.lines[2].note), "the archive itemises the ring deal");
    assert.deepEqual(sponsored.show.ledger.map((r) => ({ id: r.id, amount: r.amount })), liveLedger.rows, "the saved ledger is what the report showed");
    assert.equal(sponsored.show.scores.length, sponsored.show.card.length);
    const archivedLedger = await readLedger();
    assert.deepEqual(archivedLedger.rows, liveLedger.rows);
    assert.equal(archivedLedger.total, sponsored.show.fallout.cash);
    assert.equal(archivedLedger.net, liveLedger.net);
    // A report saved before the ledger existed still adds up: what it did not record shows as "other".
    await page.evaluate(() => { const r = RingmasterState.getLastShowReport(); delete r.ledger; delete r.scores; RingmasterState.setLastShowReport(r); });
    await page.reload();
    const olderLedger = await readLedger();
    assert.equal(olderLedger.rows.reduce((sum, r) => sum + r.amount, 0), sponsored.show.fallout.cash);
    assert.ok(olderLedger.rows.some((r) => r.id === "other"), "title and story bonuses were not itemised in older reports");
    assert.equal(await page.locator("#segments .score").count(), 0, "an older report has no segment scores to show");
    console.log(`  sponsors: quoted $${quotedSponsors}, paid $${paid.total} (${paid.lines.map((l) => `${l.sponsor} $${l.amount}`).join(", ")})`);
    // Each deal's outcome is saved, and the sponsors remember it on the finances page and in the next quote.
    assert.ok(paid.lines.every((l) => ["delivered", "honoured", "flat", "halved"].includes(l.outcome)), "every paid deal records how it went");
    await go("finances.html");
    for (const l of paid.lines) {
      const rel = await page.evaluate((id) => RingmasterSponsors.relationship(id), l.sponsorId);
      assert.equal(rel.deals, 1);
      assert.equal(await page.locator(`[data-sponsor-id="${l.sponsorId}"]`).getAttribute("data-relation"), rel.status);
      const nextQuote = await page.evaluate(([id, crowd]) => RingmasterSponsors.quote(RingmasterSponsors.byId(id), crowd), [l.sponsorId, 1200]),
        freshQuote = await page.evaluate(([id, crowd]) => RingmasterSponsors.quote(RingmasterSponsors.byId(id), crowd, "segment", []), [l.sponsorId, 1200]);
      const fee = await page.evaluate((id) => RingmasterSponsors.byId(id).fee, l.sponsorId);
      // A full home arena (1,200) is a reach of 1, so the quote is the fee times the relationship, to the nearest $50.
      assert.equal(freshQuote, Math.round(fee / 50) * 50);
      assert.equal(nextQuote, Math.round((fee * rel.factor) / 50) * 50, `${l.sponsor}'s next quote carries the relationship (×${rel.factor})`);
    }
    console.log(`  sponsor relationships: ${paid.lines.map((l) => `${l.sponsor} ${l.outcome}`).join(", ")}`);
    // Form: who is booked changes the score, the board says so before the show and the report agrees.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Form Test Wrestling", mode: "booker", starting_cash: 100000 }));
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    const formBefore = await page.evaluate(() => {
      const roster = RingmasterRoster.load(), card = RingmasterState.getBookingCard();
      const index = card.findIndex((s) => s.type === "Match");
      const name = RingmasterSim.splitParticipants(card[index].participants).find((n) => roster.some((w) => w.name === n));
      const score = RingmasterSim.scoreCard(card, { roster })[index].performerEffect.score;
      RingmasterState.setRoster(RingmasterState.getRoster().map((w) => (w.name === name ? { ...w, fatigue: 70 } : w)));
      return { index, name, score };
    });
    await page.reload();
    const boardForm = page.locator(".card [data-form]").nth(await page.evaluate((i) => RingmasterState.getBookingCard().slice(0, i).filter((s) => RingmasterSim.performerEffect(s, RingmasterRoster.load()).score || RingmasterSim.performerEffect(s, RingmasterRoster.load()).notes.length).length, formBefore.index));
    const formAfter = Number(await boardForm.getAttribute("data-form"));
    assert.ok(formAfter <= formBefore.score - 3, `form fell from ${formBefore.score} to ${formAfter}`);
    assert.ok((await page.locator("#cardList, body").first().textContent()).includes(`${formBefore.name} is worn down and will drag the match`), "the board names who is worn down");
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    const reportForm = await page.evaluate((i) => {
      const seg = document.querySelectorAll("#segments > .seg")[i];
      return { form: Number(seg.querySelector("[data-form]").dataset.form), text: seg.textContent };
    }, formBefore.index);
    assert.equal(reportForm.form, formAfter, "the report charges what the board quoted");
    assert.ok(reportForm.text.includes(`${formBefore.name} worked worn down`));
    console.log(`  form: ${formBefore.name} worn down took the match from form ${formBefore.score} to ${formAfter}, on the board and in the report`);
    // Money: running costs and merchandise are quoted, debt is real, and the bank can end a career.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Money Test Wrestling", mode: "booker", starting_cash: 50000 }));
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.match(await page.locator("#dateBrief").textContent(), /Merchandiseat a steady show, \$3 a head\+\$[\d,]+[\s\S]*Running costscrew, production, insurance, office−\$12,000/);
    assert.equal(await page.locator("#dateBrief [data-finance]").count(), 0);
    await page.evaluate(() => RingmasterState.setCampaignState({ ...RingmasterState.getCampaignState(), cash: -30000 }));
    await page.reload();
    assert.match(await page.locator("#dateBrief").textContent(), /Overdraft interest5% of -\$30,000−\$1,500/);
    assert.match(await page.locator('#dateBrief [data-finance="overdrawn"]').textContent(), /Overdrawn by \$30,000[\s\S]*End 4 more shows in the red/);
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const broke = await page.evaluate(() => ({ show: RingmasterState.getShowHistory()[0], cash: RingmasterState.getCampaignState().cash, finance: RingmasterFinance.read(), status: RingmasterFinance.status() }));
    assert.equal(broke.show.calendar.finance.interest, 1500);
    assert.equal(broke.show.calendar.finance.runningCosts, 12000);
    assert.equal(broke.show.calendar.finance.merchandise, broke.show.calendar.attendance * broke.show.calendar.finance.perHead);
    for (const note of broke.show.calendar.finance.notes) assert.ok(broke.show.fallout.notes.includes(note), note);
    assert.equal(broke.cash, -30000 + broke.show.fallout.cash, "the night's cash is applied once, below zero included");
    assert.ok(broke.cash < 0);
    assert.equal(broke.finance.weeksInRed, 1);
    assert.ok((await page.locator("body").textContent()).includes("End 3 more shows in the red"), "the dashboard warns about the overdraft");
    await go("scouting.html");
    await page.evaluate(() => RingmasterState.writeJson(RingmasterState.STORAGE_KEYS.finance, { weeksInRed: 4 }));
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.equal(await page.locator("#runShow").isDisabled(), true, "an insolvent promotion cannot run another show");
    assert.ok((await page.locator("body").textContent()).includes("This career is over"));
    console.log(`  money: a show run $30,000 overdrawn paid $1,500 interest and ended at $${broke.cash}; four shows in the red closed the career`);
    // Rescue and the end: a loan is quoted and repaid once; a fourth red show ends on the final screen.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Rescue Test Wrestling", mode: "booker", starting_cash: 100000 }));
    await page.evaluate(() => RingmasterState.setCampaignState({ ...RingmasterState.getCampaignState(), cash: -20000 }));
    await go("finances.html");
    assert.match(await page.locator('[data-finance="overdrawn"]').textContent(), /Overdrawn by \$20,000/);
    assert.equal(await page.locator("[data-release]").count(), 8);
    if(await page.locator("#financeTabs").isVisible())await page.locator("[data-finance-tab=loan]").click();
    await page.locator("#takeLoan").click();
    assert.match(await page.locator("#financeMessage").textContent(), /lent you \$50,000/);
    assert.equal(await page.locator("#takeLoan").isDisabled(), true);
    assert.equal(await page.evaluate(() => RingmasterState.getCampaignState().cash), 30000);
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.match(await page.locator("#dateBrief").textContent(), /Loan repayment\$60,000 still owed−\$4,000/);
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const repaid = await page.evaluate(() => ({ loan: RingmasterFinance.read().loan, show: RingmasterState.getShowHistory()[0] }));
    assert.equal(repaid.loan.balance, 56000, "one repayment for one show");
    assert.equal(repaid.show.calendar.finance.loanPayment, 4000);
    await page.evaluate(() => {
      RingmasterState.setCampaignState({ ...RingmasterState.getCampaignState(), cash: -200000 });
      RingmasterState.writeJson(RingmasterState.STORAGE_KEYS.finance, { ...RingmasterFinance.read(), weeksInRed: 3 });
    });
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/career_over.html");
    assert.equal(await page.locator("#promoName").textContent(), "Rescue Test Wrestling");
    assert.match(await page.locator('[data-final="Shows run"]').textContent(), /Shows run2/);
    assert.match(await page.locator("#lead").textContent(), /closed it after 4 shows in a row ended in the red/);
    await go("campaign_dashboard.html");
    await page.waitForURL("**/career_over.html");
    console.log("  rescue: a $50,000 loan was repaid $4,000 once per show; the fourth red show ended on the final screen, and the dashboard sends you back to it");
    // An old save (no contracts, IDs, rivals, sponsors or finance) plays a full show; an old sponsor package pays nothing.
    await page.evaluate(() => RingmasterState.importPrototypeSave({
      version: 1,
      exportedAt: "2025-01-01T00:00:00.000Z",
      keys: {
        ringmaster_brand_profile: { brand_name: "Old Save Wrestling", show_name: "Old Save Live", mode: "booker", starting_cash: 500000 },
        ringmaster_campaign_state: { cash: 480000, week: 3, popularity: 66, fanTrust: 70, morale: 71, storyClarity: 64 },
        ringmaster_week: 3,
        ringmaster_production_setup: { crew: { name: "Old Crew", camera: 60, timing: 60, director: 60, cost: 0 }, sponsor: { name: "Beaconwire Media", money: 42000, pressure: 75, mentions: 5, fine: 15000 }, equipment: { name: "Old Kit", safety: 60, visuals: 60, reliability: 60, cost: 0 }, timing: { name: "Flexible", fineRisk: 10, overtimeFine: 0 } },
      },
    }));
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.doesNotMatch(await page.locator("body").textContent(), /Beaconwire Media contributed/);
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const oldSave = await page.evaluate(() => ({ week: RingmasterState.getWeek(), history: RingmasterState.getShowHistory().length, roster: RingmasterRoster.load(), show: RingmasterState.getShowHistory()[0] }));
    assert.equal(oldSave.week, 4);
    assert.equal(oldSave.history, 1);
    assert.ok(oldSave.roster.every((w) => w.id && w.contract), "IDs and contracts were filled in");
    assert.ok(!oldSave.show.fallout.notes.some((n) => /sponsor revenue/.test(n)), "the retired package paid nothing");
    console.log(`  old save: a save without contracts, IDs, rivals, sponsors or finance ran Week 3 and settled; the old $42,000 sponsor package paid nothing`);
    // Harder goals: the board warns that a squash will not build anyone, the report agrees, and the stake lands once.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Goal Test Wrestling", mode: "booker", starting_cash: 100000 }));
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    const squash = await page.evaluate(() => {
      const roster = RingmasterState.getRoster();
      const star = roster[0], weak = roster[1];
      RingmasterState.setRoster(roster.map((w) => (w.name === star.name ? { ...w, popularity: 85 } : w.name === weak.name ? { ...w, popularity: 40 } : w)));
      const card = RingmasterState.getBookingCard();
      const i = card.findIndex((x) => x.type === "Match");
      card[i] = { ...card[i], participants: `${star.name} vs. ${weak.name}`, winner: star.name, goal: "build", goalTarget: star.name, titleMatch: false, storylineId: "", storylineName: "" };
      RingmasterState.setBookingCard(card);
      return { star: star.name, weak: weak.name, index: i };
    });
    await page.reload();
    const outlook = page.locator('[data-goal-outlook="at-risk"]');
    assert.equal(await outlook.count(), 1);
    assert.match(await outlook.textContent(), /Beating an opponent at popularity 40 will not build/);
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.match(await page.locator("#segments [data-goal]").textContent(), /Goal missed: Build a challenger/);
    const momentumBefore = await page.evaluate((n) => RingmasterState.getRoster().find((w) => w.name === n).momentum, squash.star);
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const goalSaved = await page.evaluate((n) => ({ report: RingmasterState.getLastShowReport(), star: RingmasterState.getRoster().find((w) => w.name === n) }), squash.star);
    const judged = goalSaved.report.goalResults[0];
    assert.equal(judged.met, false);
    assert.match(judged.note, /popularity 40/);
    assert.equal(judged.stakes.momentum, -3);
    assert.ok(goalSaved.report.fallout.notes.some((n) => n.includes(`${squash.star}: -3 momentum.`)), "the stake is itemised");
    const change = goalSaved.report.rosterChanges?.find((c) => c.name === squash.star);
    if (change) assert.equal(goalSaved.star.momentum, Math.max(0, Math.min(100, change.wAfter - 3)), "the stake is applied once, after the match result");
    console.log(`  goals: ${squash.star} (85) beating ${squash.weak} (40) was flagged on the board, missed in the report, and cost 3 momentum once (${momentumBefore} → ${goalSaved.star.momentum})`);
    // Seasons: Week 11 settles to HQ; the Week 12 finale files one review, lifts the award winners once and opens the review.
    await page.evaluate(() => {
      RingmasterState.startCampaign({ brand_name: "Season Test Wrestling", mode: "booker", starting_cash: 400000 });
    });
    await go("campaign_dashboard.html");
    assert.match(await page.locator("#weekBadge").textContent(), /SEASON 1 · WEEK 1 OF 12/);
    await page.evaluate(() => RingmasterState.setWeek(11));
    await go("campaign_dashboard.html");
    assert.match(await page.locator("#nextChecklist").textContent(), /Season 1 finale in Week 12/);
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    assert.equal(await page.evaluate(() => RingmasterSeasons.reviews().length), 0, "Week 11 files no review");
    assert.match(await page.locator("#nextChecklist").textContent(), /Season 1 finale tonight/);
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.equal(await page.locator('#dateBrief [data-finale="1"]').count(), 1);
    const finaleDraw = await page.evaluate(() => ({ finale: RingmasterCalendar.dateFor(12).market, weekly: RingmasterCalendar.dateFor(11).market, special11: RingmasterCalendar.dateFor(11).special, special12: RingmasterCalendar.dateFor(12).special }));
    if (!finaleDraw.special11 && !finaleDraw.special12) assert.equal(finaleDraw.finale, Math.round(finaleDraw.weekly * 1.25));
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.equal(await page.evaluate(() => RingmasterSeasons.reviews().length), 0, "opening the finale report files nothing");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/season_review.html?season=1&new=1");
    const filed = await page.evaluate(() => ({ reviews: RingmasterSeasons.reviews(), roster: RingmasterState.getRoster(), week: RingmasterState.getWeek(), started: RingmasterState.readJson("ringmaster_seasons").started }));
    assert.equal(filed.reviews.length, 1);
    assert.equal(filed.week, 13);
    assert.equal(filed.started.season, 2);
    const review = filed.reviews[0];
    assert.equal(review.shows, 2);
    assert.equal(review.late, false, "HQ took the season's starting picture in Week 1");
    assert.deepEqual(review.weeks, [1, 12]);
    assert.equal(await page.locator("#gradeLetter").textContent(), review.grade);
    assert.match(await page.locator("#nextSeason").textContent(), /Start season 2/);
    assert.equal(await page.locator("#awards [data-award]").count(), review.awards.length);
    assert.equal(await page.locator("#parts [data-part]").count(), 4);
    for (const award of review.awards.filter((a) => a.morale)) {
      const after = filed.roster.find((w) => w.name === award.name);
      // The report's own roster changes land first; the award adds 5 on top, so the note is the proof.
      assert.ok(after.notes.some((n) => n === `Season 1: ${award.title}.`), `${award.name} has the award note`);
    }
    await page.reload();
    await go("post_show_report_v2.html?view=last");
    await go("season_review.html?season=1");
    const again = await page.evaluate(() => ({ reviews: RingmasterSeasons.reviews().length, notes: RingmasterState.getRoster().flatMap((w) => w.notes || []).filter((n) => /^Season 1:/.test(n)).length }));
    assert.equal(again.reviews, 1, "reloading and the archive file nothing more");
    assert.equal(again.notes, review.awards.filter((a) => a.morale).length, "the awards were given once");
    assert.match(await page.locator("#nextSeason").textContent(), /Back to HQ/);
    await go("campaign_dashboard.html");
    assert.match(await page.locator("#weekBadge").textContent(), /SEASON 2 · WEEK 1 OF 12/);
    assert.match(await page.locator("#nextChecklist").textContent(), new RegExp(`Season 1 graded ${review.grade}`));
    console.log(`  seasons: the Week 12 finale filed one review (grade ${review.grade}, score ${review.score}, ${review.awards.length} awards), opened it, and reloads gave nothing twice`);
    // Stories, chemistry and injuries across three weeks of the same card.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Story Test Wrestling", mode: "booker", starting_cash: 400000 }));
    const runCard = async (edit) => {
      await go("booking_board_v2.html");
      await page.locator("#resetDefault").click();
      if (edit) {
        await page.evaluate(edit);
        await page.reload();
      }
      const quoted = await page.evaluate(() => ({
        card: RingmasterState.getBookingCard(),
        week: RingmasterState.getWeek(),
        stories: JSON.parse(localStorage.getItem("ringmaster_storylines") || "null"),
      }));
      const chemistryOnBoard = await page.locator("[data-chemistry]").evaluateAll((els) => els.map((x) => Number(x.dataset.chemistry)));
      await page.locator("#runShow").click();
      await page.waitForURL("**/post_show_report_v2.html");
      const live = {
        idle: await page.locator("#storyOutcomes [data-story-idle]").count(),
        chemistry: await page.locator("#segments [data-chemistry]").evaluateAll((els) => els.map((x) => Number(x.dataset.chemistry))),
        injured: await page.locator("#segments [data-injury]").evaluateAll((els) => els.map((x) => x.dataset.injury)),
        expected: await page.evaluate((q) => RingmasterRoster.injuriesFor(q.card, q.week).map((x) => x.name), quoted),
      };
      await page.reload();
      assert.deepEqual(await page.locator("#segments [data-injury]").evaluateAll((els) => els.map((x) => x.dataset.injury)), live.injured, "a reload rolls the same injuries");
      await page.locator("#advanceWeek").click();
      await page.waitForURL("**/campaign_dashboard.html");
      return { quoted, chemistryOnBoard, live, after: await page.evaluate(() => ({ stories: JSON.parse(localStorage.getItem("ringmaster_storylines")), roster: RingmasterRoster.load(), show: RingmasterState.getShowHistory()[0] })) };
    };
    // Week 1: the main event is not linked to its story, so the hot feud sits idle and cools once.
    const w1 = await runCard(() => {
      const card = RingmasterState.getBookingCard();
      const main = card.find((s) => s.name === "Main Event");
      Object.assign(main, { storylineId: "", storylineName: "" });
      RingmasterState.setBookingCard(card);
    });
    assert.equal(w1.live.idle, 1, "the unbooked story is listed as left off the card");
    const crownAfter1 = w1.after.stories.find((x) => x.id === "crown");
    assert.equal(crownAfter1.heat, 72 - 3, "a Hot story left off the card loses 3 heat once");
    assert.equal(w1.after.show.storyIdle[0].heatAfter, crownAfter1.heat);
    await go("post_show_report_v2.html?view=last");
    assert.equal(await page.locator("#storyOutcomes [data-story-idle]").count(), 1, "the archive shows the idle story");
    assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem("ringmaster_storylines")))).find((x) => x.id === "crown").heat, crownAfter1.heat, "the archive changes nothing");
    assert.deepEqual(w1.chemistryOnBoard, [], "nobody has met before in Week 1");
    // Week 2 and Week 3: the same singles match again. By Week 3 the crowd has seen it two weeks running.
    const w2 = await runCard();
    assert.equal(w2.live.idle, 0);
    assert.deepEqual(w2.live.injured, w2.live.expected);
    const w3 = await runCard();
    const singlesBoard = w3.chemistryOnBoard;
    assert.ok(singlesBoard.length >= 1, "the board quotes chemistry for a repeated match-up");
    assert.deepEqual(w3.live.chemistry, singlesBoard, "the report applies what the board quoted");
    const singlesResult = w3.after.show;
    assert.ok(singlesResult.card.length > 0);
    assert.deepEqual(w3.live.injured, w3.live.expected, "the report shows the injuries the roll gives");
    assert.ok(w3.live.injured.length >= 1, "the Week 3 cage match is known to injure someone (seeded)");
    const hurtName = w3.live.injured[0], hurt = w3.after.roster.find((w) => w.name === hurtName);
    assert.ok(hurt.injury && hurt.injury.weeksOut >= 1, `${hurtName} is out after settlement`);
    assert.deepEqual(w3.after.show.injuries.map((x) => x.name), w3.live.injured);
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.match(await page.locator("[data-substitute]").first().textContent(), new RegExp(`replaces ${hurtName} \\(injured`));
    await go("roster_momentum.html");
    assert.match(await (await findRoster(page, `tr[data-talent] [data-status="injured"]`)).textContent(), /Injured/);
    console.log(`  stories: an idle Hot feud cooled 72 → ${crownAfter1.heat} once; chemistry by Week 3 ${singlesBoard.join(", ")} on the board and in the report; ${hurtName} hurt in Week 3, out ${hurt.injury.weeksOut} show(s), and the house card swapped them out`);
    // TV deal: offered on the finances page, quoted on the board, paid once in the report's ledger.
    await page.evaluate(() => {
      RingmasterState.startCampaign({ brand_name: "TV Test Wrestling", mode: "booker", starting_cash: 300000 });
      RingmasterState.setCampaignState({ ...RingmasterState.getCampaignState(), popularity: 78 });
      for (let w = 1; w <= 4; w++) RingmasterState.addShowHistoryEntry({ id: `tv-${w}`, week: w, overall: 70, card: [], fallout: { cash: 0 } });
      RingmasterState.setWeek(5);
    });
    await go("campaign_dashboard.html");
    assert.match(await page.locator("#nextChecklist").textContent(), /Northline Sports Network wants to carry your show/);
    await go("finances.html");
    const tvFee = Number(await page.locator("[data-tv-offer]").getAttribute("data-tv-offer"));
    assert.equal(tvFee, 5000, "$3,000 + 8 points over 70 at $250");
    if(await page.locator("#financeTabs").isVisible())await page.locator("[data-finance-tab=tv]").click();
    await page.locator("#acceptTv").click();
    assert.match(await page.locator("#financeMessage").textContent(), /will carry your next 12 shows at \$5,000/);
    assert.equal(Number(await page.locator("[data-tv-deal]").getAttribute("data-tv-deal")), tvFee);
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    assert.match(await page.locator("#dateBrief [data-tv-fee]").textContent(), /TV rights.*\+\$5,000/);
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.equal(Number(await page.locator('[data-ledger="tv"]').getAttribute("data-amount")), tvFee);
    const tvAlert = await page.locator("#nightAlerts [data-tv]").getAttribute("data-tv");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const aired = await page.evaluate(() => ({ tv: RingmasterTv.read().deal, show: RingmasterState.getShowHistory()[0] }));
    assert.deepEqual(aired.tv.paid, [5]);
    assert.equal(aired.tv.shows, 1);
    assert.equal(aired.tv.strikes, tvAlert === "strike" ? 1 : 0);
    assert.equal(aired.show.tv.fee, tvFee);
    assert.ok(aired.show.ledger.some((r) => r.id === "tv" && r.amount === tvFee));
    await go("post_show_report_v2.html?view=last");
    assert.equal(Number(await page.locator('[data-ledger="tv"]').getAttribute("data-amount")), tvFee);
    assert.deepEqual(await page.evaluate(() => RingmasterTv.read().deal.paid), [5], "the archive pays nothing more");
    console.log(`  tv: signed at $${tvFee.toLocaleString()} a show, quoted on the board, paid once in Week 5 (${tvAlert})`);
    // Living rivals: an unhappy wrestler at the end of their deal is courted and signs for the strongest rival;
    // a special event is answered with a rival's own big show.
    await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Rival Test Wrestling", mode: "booker", starting_cash: 300000 }));
    await go("campaign_dashboard.html");
    const courtedOne = await page.evaluate(() => {
      const roster = RingmasterRoster.load();
      const w = roster.find((x) => x.name === "Brick Atlas") || roster[roster.length - 1];
      w.morale = 45;
      w.contract = { ...w.contract, weeksLeft: 1 };
      RingmasterState.setRoster(roster);
      return { name: w.name, id: w.id, rival: RingmasterTerritory.strongest().name };
    });
    await go("campaign_dashboard.html");
    assert.match(await page.locator("#nextChecklist").textContent(), new RegExp(`${courtedOne.rival} is courting ${courtedOne.name}`));
    await go("roster_momentum.html");
    assert.equal(await countRoster(page, "[data-courted]"), 1);
    await go("booking_board_v2.html");
    await page.locator("#resetDefault").click();
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.match(await page.locator("#consequences").textContent(), new RegExp(`${courtedOne.name} leaves for ${courtedOne.rival}`));
    assert.ok(await page.evaluate((n) => RingmasterState.getRoster().some((w) => w.name === n), courtedOne.name), "the report alone changes nothing");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/campaign_dashboard.html");
    const afterPoach = await page.evaluate((t) => ({ onRoster: RingmasterState.getRoster().some((w) => w.name === t.name), employer: RingmasterTerritory.employer(t.id)?.name, saved: RingmasterState.getShowHistory()[0].poached }), courtedOne);
    assert.equal(afterPoach.onRoster, false);
    assert.equal(afterPoach.employer, courtedOne.rival);
    assert.equal(afterPoach.saved[0].name, courtedOne.name);
    await go("post_show_report_v2.html?view=last");
    assert.equal(await page.evaluate((t) => RingmasterTerritory.employer(t.id)?.name, courtedOne), courtedOne.rival, "the archive changes nothing");
    // Counter-programming: confirm a special event with the strongest rival close behind.
    await page.evaluate(() => RingmasterState.setCampaignState({ ...RingmasterState.getCampaignState(), popularity: RingmasterTerritory.strongest().popularity }));
    await go("campaign_dashboard.html");
    const counterName = await page.evaluate(() => RingmasterCalendar.counterRival());
    assert.ok(counterName);
    let dialogText = "";
    page.once("dialog", (d) => { dialogText = d.message(); });
    await page.locator("#calendarRows [data-special]").first().click();
    await page.waitForLoadState("load");
    assert.match(dialogText, new RegExp(`${counterName} will put its own big show against this date`));
    const special = await page.evaluate(() => { const m = RingmasterCalendar.monthView().find((d) => d.special); return m && RingmasterCalendar.dateFor(m.week); });
    assert.equal(special.counter, true);
    assert.equal(special.rival, counterName);
    console.log(`  rivals: ${courtedOne.rival} signed ${courtedOne.name} when the deal ran out; ${counterName} counter-programmed the Week ${special.week} special`);
    // The owner: a Promoter has none; a General Manager on a final warning is judged at the finale and let go.
    await go("campaign_dashboard.html");
    assert.equal(await page.locator("#ownerPanel").isHidden(), true, "a Promoter has no owner");
    await page.evaluate(() => {
      RingmasterState.startCampaign({ brand_name: "Owner Test Wrestling", mode: "gm", starting_cash: 300000 });
      RingmasterState.setWeek(12);
    });
    await go("campaign_dashboard.html");
    assert.equal(await page.locator("#ownerPanel").isVisible(), true);
    assert.equal(await page.locator("#ownerRows [data-objective]").count(), 3);
    assert.match(await page.locator("#ownerStatus").textContent(), /Satisfied · confidence 60/);
    // A hard owner: the money and fan targets are out of reach, so the verdict is a dismissal whatever the grade.
    await page.evaluate(() => {
      const o = RingmasterOwner.read(), plan = o.plans[1];
      plan.objectives = plan.objectives.map((x) => (x.id === "money" ? { ...x, target: 10000000, label: "Make at least $10,000,000 across the season" } : x.id === "fans" ? { ...x, target: 100, label: "Raise popularity to 100" } : x));
      RingmasterState.writeJson(RingmasterState.STORAGE_KEYS.owner, { ...o, confidence: 22, plans: { ...o.plans, 1: plan } });
    });
    await go("campaign_dashboard.html");
    assert.equal(await page.locator("#ownerPanel").getAttribute("data-owner-status"), "final");
    assert.match(await page.locator("#nextChecklist").textContent(), /The owner: final warning/);
    await go("booking_board_v2.html");
    assert.equal(await page.locator('#dateBrief [data-owner="final"]').count(), 1);
    await page.locator("#resetDefault").click();
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    assert.equal(await page.evaluate(() => RingmasterOwner.read().confidence), 22, "the report alone changes nothing");
    await page.locator("#advanceWeek").click();
    await page.waitForURL("**/season_review.html?season=1&new=1");
    const ownerVerdict = await page.evaluate(() => ({ owner: RingmasterOwner.read(), saved: RingmasterState.getShowHistory()[0].owner }));
    assert.equal(ownerVerdict.saved.before, 22);
    assert.equal(ownerVerdict.owner.verdicts.length, 1);
    assert.equal(ownerVerdict.owner.dismissed.reason, "review");
    assert.equal(await page.locator("#ownerVerdict").getAttribute("data-owner-status"), "dismissed");
    assert.equal(await page.locator("#verdictRows [data-verdict]").count(), 3);
    assert.equal(await page.locator("#nextSeason").getAttribute("href"), "career_over.html");
    await page.reload();
    assert.equal(await page.evaluate(() => RingmasterOwner.read().verdicts.length), 1, "reloading the review files nothing more");
    await page.locator("#nextSeason").click();
    await page.waitForURL("**/career_over.html");
    assert.match(await page.locator("#endReason").textContent(), /owner has let you go/);
    assert.match(await page.locator("#lead").textContent(), /end of season 1 the owner's confidence stood at/);
    await go("campaign_dashboard.html");
    await page.waitForURL("**/career_over.html");
    await go("booking_board_v2.html");
    assert.equal(await page.locator("#runShow").isDisabled(), true, "a dismissed GM cannot run another show");
    await go("post_show_report_v2.html?view=last");
    assert.equal(await page.evaluate(() => RingmasterOwner.read().verdicts.length), 1, "the archive changes nothing");
    console.log(`  owner: a GM on 22 confidence ran the finale (${ownerVerdict.saved.delta >= 0 ? "+" : ""}${ownerVerdict.saved.delta}), met ${ownerVerdict.owner.verdicts[0].met} of 3 objectives, ended at ${ownerVerdict.owner.verdicts[0].after} and was dismissed once; a Promoter showed no owner`);
    // Motion: the report plays back what is already on the page, can be skipped, and can be switched off.
    const moving = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "no-preference" });
    moving.on("pageerror", (e) => errors.push("motion: " + e.message));
    const goMoving = (file) => moving.goto(base + file);
    await goMoving("campaign_dashboard.html");
    await moving.evaluate(() => {
      localStorage.clear();
      RingmasterState.startCampaign({ brand_name: "Motion Test Wrestling", mode: "booker", starting_cash: 100000 });
    });
    await goMoving("booking_board_v2.html");
    await moving.locator("#resetDefault").click();
    await moving.locator("#runShow").click();
    await moving.waitForURL("**/post_show_report_v2.html");
    const readReport = () =>
      moving.evaluate(() => ({
        state: document.getElementById("segments").dataset.reveal,
        waiting: document.querySelectorAll(".rm-waiting").length,
        skip: !!document.getElementById("skipReveal"),
        overall: document.getElementById("overall").textContent,
        net: document.getElementById("net").textContent,
        crowd: document.getElementById("crowd").textContent,
        scores: [...document.querySelectorAll("#segments .score")].map((n) => n.textContent).join(),
        winners: document.querySelectorAll("#segments [data-winner] .talent-face").length,
      }));
    const opening = await readReport();
    assert.equal(opening.state, "playing");
    assert.equal(opening.skip, true);
    assert.ok(opening.waiting > 0, "segments wait their turn");
    assert.equal(opening.overall, "…");
    await moving.locator("#tvStage [data-tv-card]").waitFor({ timeout: 8000 });
    assert.equal(await moving.locator("#tvStage .tv-wrestler").count(), 2, "the match is announced full screen before its result");
    // The main event opens with each of its wrestlers' entrances, each with their own theme.
    const mainEvent = await moving.evaluate(() => {
      const card = RingmasterState.getBookingCard(),
        main = card.filter((s) => s.type === "Match" && RingmasterBroadcast.sides(s.participants).length >= 2).pop();
      return RingmasterBroadcast.sides(main.participants).flat().slice(0, 4);
    });
    await moving.locator("#entranceStage .entrance-name").waitFor({ timeout: 20000 });
    assert.ok(mainEvent.includes(await moving.locator("#entranceStage .entrance-name").textContent()), "an entrance belongs to the main event");
    await moving.waitForFunction(() => document.getElementById("segments").dataset.reveal === "done", null, { timeout: 30000 });
    const cues = await moving.evaluate(() => RingmasterSound.log.map((c) => ({ ...c })));
    assert.equal(await moving.locator("#entranceStage").count(), 0);
    assert.equal(cues.filter((c) => c.cue === "stinger").length, mainEvent.length, "one entrance theme for each main-event wrestler");
    assert.equal(new Set(cues.filter((c) => c.cue === "stinger").map((c) => c.seed)).size, mainEvent.length);
    assert.ok(cues.some((c) => c.cue === "bell" && c.times === 3) && cues.some((c) => c.cue === "crowd") && cues.some((c) => c.cue === "thud"));
    assert.ok(cues.every((c) => !c.muted), "sound is on unless switched off");
    const spoken = await moving.evaluate(() => RingmasterVoice.log.map((l) => ({ ...l })));
    assert.equal(spoken.filter((l) => l.id === "announcer.main-event").length, 1);
    assert.deepEqual(spoken.filter((l) => l.id.startsWith("announcer.entrance")).map((l) => mainEvent.some((n) => l.text.includes(n))), mainEvent.map(() => true), "the announcer names each main-event wrestler");
    const matchCalls = spoken.filter((l) => l.id.startsWith("call."));
    assert.equal(matchCalls.length, await moving.evaluate(() => RingmasterState.getBookingCard().filter((s) => s.type === "Match" && RingmasterBroadcast.sides(s.participants).length >= 2).length), "one call for each match");
    assert.equal(spoken.filter((l) => l.id.startsWith("close.")).length, 1);
    const played = await readReport();
    assert.equal(played.waiting, 0);
    assert.equal(played.skip, false);
    assert.ok(Number(played.overall) > 0 && /^[+−-]?\$[\d,]+$/.test(played.net), JSON.stringify(played));
    assert.ok(played.scores.split(",").every((score) => Number(score) > 0));
    assert.ok(played.winners >= 1, "a match shows its winner's portrait");
    await moving.reload();
    await moving.locator("#skipReveal").click();
    assert.deepEqual(await readReport(), played, "skipping shows exactly what playing it through shows");
    assert.equal(await moving.locator("#entranceStage, #tvStage").count(), 0);
    await moving.evaluate(() => localStorage.setItem("ringmaster_settings", JSON.stringify({ sound: false })));
    await moving.reload();
    await moving.locator("#tvStage [data-tv-card]").waitFor({ timeout: 8000 });
    const mutedCues = await moving.evaluate(() => RingmasterSound.log.map((c) => ({ ...c })));
    assert.ok(mutedCues.length >= 1 && mutedCues.every((c) => c.muted), "with sound off every cue is muted");
    assert.ok(await moving.evaluate(() => RingmasterVoice.log.every((l) => l.muted)), "with sound off the commentary is silent too");
    await moving.locator("#skipReveal").click();
    assert.deepEqual(await readReport(), played, "sound off changes nothing on the page");
    await moving.evaluate(() => localStorage.setItem("ringmaster_settings", JSON.stringify({ reduceMotion: true })));
    await moving.reload();
    await moving.locator("#segments .seg").first().waitFor();
    assert.deepEqual(await readReport(), played, "with motion off the finished report is simply there");
    await moving.evaluate(() => localStorage.setItem("ringmaster_settings", "{}"));
    await moving.reload();
    await moving.locator("#advanceWeek").click();
    await moving.waitForURL("**/campaign_dashboard.html");
    assert.ok((await moving.locator("#metrics [data-moved]").count()) >= 1, "figures that changed are marked as moving");
    await moving.waitForFunction(() => !document.querySelector("#metrics [data-counting]"), null, { timeout: 5000 });
    const landed = await moving.evaluate(() => ({
      shown: document.querySelector("#metrics .metric-value").textContent,
      cash: RingmasterState.getCampaignState().cash,
      weeks: RingmasterState.getShowHistory().length,
    }));
    assert.equal(landed.shown, "$" + landed.cash.toLocaleString("en-US"));
    assert.equal(landed.weeks, 1, "playing, skipping and reloading the report settled the show once");
    await moving.close();
    console.log(`  motion: report played back to overall ${played.overall}, net ${played.net}, with ${mainEvent.length} main-event entrances, ${cues.length} sound cues and ${spoken.length} commentary lines ("${matchCalls[0]?.text}"); skip, sound off and reduced motion matched`);
    // Console: a simulated standard gamepad moves focus, turns pages, changes a dropdown only when A keeps it, and backs out.
    const padContext = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
    await padContext.addInitScript(() => {
      const pad = { id: "Test pad", index: 0, connected: true, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      window.__pad = pad;
      pad.polls = 0;
      navigator.getGamepads = () => {
        pad.polls++;
        // Let exactly one gamepad poll observe a press, even during slow GPU frames.
        const button = pad.buttons.find((b) => b.pressed);
        if (button) queueMicrotask(() => { button.pressed = false; button.value = 0; });
        return [pad];
      };
    });
    const console_ = await padContext.newPage();
    console_.on("pageerror", (error) => errors.push(error.message));
    console_.on("dialog", (dialog) => dialog.accept());
    const BUTTON = { a: 0, b: 1, lb: 4, rb: 5, menu: 9, up: 12, down: 13, left: 14, right: 15 };
    const press = async (name) => {
      // Wait for controller priming, then one pressed poll and one released poll.
      await console_.waitForFunction(() => __pad.polls >= 2);
      await console_.evaluate((i) => {
        __pad.polls = 0;
        __pad.buttons[i].pressed = true;
        __pad.buttons[i].value = 1;
      }, BUTTON[name]);
      await console_.waitForFunction(() => __pad.polls >= 2);
    };
    const focused = () => console_.evaluate(() => { const el = document.activeElement; return el === document.body ? null : { id: el.id, text: el.textContent.trim().slice(0, 40), header: !!el.closest(".rm-header"), y: el.getBoundingClientRect().top + scrollY }; });
    await console_.goto(base + "campaign_dashboard.html");
    await console_.evaluate(() => RingmasterState.startCampaign({ brand_name: "Console Test Wrestling", mode: "booker", starting_cash: 150000 }));
    await console_.reload();
    await console_.waitForTimeout(200);
    await press("down");
    const landedOn = await focused();
    assert.ok(landedOn && !landedOn.header, `the first press lands on the page, not the header: ${JSON.stringify(landedOn)}`);
    assert.ok(await console_.evaluate(() => document.body.classList.contains("input-pad")));
    assert.ok(await console_.locator(".pad-hints").isVisible(), "the hint bar appears once the controller is used");
    await press("down");
    const lower = await focused();
    assert.ok(lower.y > landedOn.y, "down moves to a control lower on the page");
    await press("up");
    assert.ok((await focused()).y < lower.y, "up moves to a control higher on the page");
    await press("rb");
    await console_.waitForURL("**/booking_board_v2.html");
    await console_.waitForTimeout(250);
    await press("menu");
    assert.equal((await focused()).id, "runShow", "Menu jumps to the page's main action");
    await console_.evaluate(() => document.getElementById("priceChoice").focus());
    const planned = () => console_.evaluate(() => RingmasterCalendar.dateFor(RingmasterState.getWeek()).priceId);
    const priceBefore = await planned();
    await press("a");
    await press("down");
    assert.ok(await console_.evaluate(() => document.activeElement.classList.contains("pad-editing")));
    assert.equal(await planned(), priceBefore, "a dropdown being changed is not saved until A keeps it");
    await press("b");
    assert.equal(await console_.evaluate(() => document.getElementById("priceChoice").value), priceBefore, "B cancels the change");
    await press("a");
    await press("down");
    await press("a");
    await console_.waitForTimeout(150);
    const priceAfter = await planned();
    assert.notEqual(priceAfter, priceBefore, "A keeps the change and the board saves it");
    assert.equal((await focused()).id, "priceChoice", "focus returns to the redrawn dropdown");
    await press("b");
    await console_.waitForURL("**/campaign_dashboard.html");
    // TV mode: the PC layout scaled for a TV, no sideways scrolling, and a remote's arrow keys move focus.
    await console_.evaluate(() => localStorage.setItem("ringmaster_settings", JSON.stringify({ tvMode: true })));
    for (const [file, width] of [["campaign_dashboard.html", 1920], ["booking_board_v2.html", 1920], ["post_show_report_v2.html?view=last", 1920], ["finances.html", 1280], ["main_menu.html", 1280]]) {
      await console_.setViewportSize({ width, height: 1080 });
      await console_.goto(base + file);
      const tv = await console_.evaluate(() => ({ on: document.body.classList.contains("tv-mode"), bounded: document.body.classList.contains("finance-bounded"), zoom: Number(getComputedStyle(document.body).zoom), overflow: document.documentElement.scrollWidth - innerWidth, vertical: document.documentElement.scrollHeight - innerHeight }));
      assert.ok(tv.on, `${file} is in TV mode: ${JSON.stringify(tv)}`);
      // Finance deliberately opts into a fixed-size TV layout, rather than
      // zooming controls beyond the display. Legacy routes still scale.
      if (file === "finances.html") {
        assert.ok(tv.bounded && Math.abs(tv.zoom - 1.01) < 0.001 && tv.vertical <= 1, `bounded finance layout: ${JSON.stringify(tv)}`);
      } else assert.ok(tv.zoom > 1, `${file} scales for TV: ${JSON.stringify(tv)}`);
      assert.ok(tv.overflow <= 1, `${file} scrolls sideways in TV mode at ${width}: ${JSON.stringify(tv)}`);
    }
    await console_.locator("#options").click();
    await console_.keyboard.press("ArrowDown");
    assert.ok(await console_.evaluate(() => !!document.activeElement.closest("dialog[open]")), "focus stays inside an open dialog");
    await press("b");
    assert.equal(await console_.locator("dialog[open]").count(), 0, "B closes the dialog first");
    await padContext.close();
    console.log(`  console: gamepad moved focus, turned to the booking board, kept a price change only on A (${priceBefore} → ${priceAfter}) and backed out; TV mode scaled five pages without sideways scrolling`);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: campaign creation, empty-card persistence, validation, full show, archived report, title retention, cumulative stories, 21 responsive layouts, a locked GM career mode, and a booking goal reported live and in the archive, and a month calendar with one special event charged once, roster contracts, payroll and availability, a backstage inbox whose promise was judged on a later show, four rival promotions with one head-to-head night settled once, a chosen venue and ticket price charged as quoted, a wrestler bought out of a rival on their main-event record, sponsors quoted on the board and paid once, a worn-down wrestler costing a match the points the board quoted, running costs, merchandise and an overdraft that charges interest and can end the career, a bank loan repaid once per show and a final screen when the bank closes you, an old save that plays a full show, a squash booked to build a star flagged and charged once, and a night report with broadcast match cards and a ledger that adds up, which plays back, skips and switches off to the same result, a Week 12 finale that files one season review with awards, idle stories that cool once, chemistry quoted and applied alike, an injury rolled the same on reload and swapped out of the house card, a TV deal signed and paid once, a rival signing an unhappy wrestler at the end of their deal and counter-programming a special event, a GM owner who judged the season's objectives and dismissed the GM once, and a gamepad and TV mode that work the pages.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
