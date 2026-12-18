// Run against the local browser build, with disposable careers in a fresh context.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const office = "locker_room.html",
  board = "booking_board_v2.html",
  report = "post_show_report_v2.html";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const errors = [];
  const p = await browser.newPage({ reducedMotion: "reduce" });
  p.setDefaultTimeout(8500);
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("dialog", (d) => {
    errors.push(d.message());
    return d.dismiss();
  });
  const go = (path) => p.goto(base + path);
  const start = async (mode) => {
    await go("main_menu.html");
    await p.evaluate(
      (mode) =>
        RingmasterState.startCampaign({
          brand_name: "Northstar Wrestling",
          mode,
          country: "US",
          show_name: "Friday Night Reckoning",
        }),
      mode,
    );
    await go(office);
  };
  const snapshot = () => p.evaluate(() => RingmasterState.exportPrototypeSave().keys);
  const book = async () => {
    assert.equal(await p.isEnabled("#book"), true, await p.innerText("#forecast"));
    await p.click("#book");
    await p.waitForURL("**/" + board);
    assert.equal(
      await p.isEnabled("#runShow"),
      true,
      await p.evaluate(() => Promotion.bookingProblems(RingmasterState.getBookingCard()).join()),
    );
    await p.click("#runShow");
    await p.waitForURL("**/" + report);
  };
  const advance = async () => {
    await p.click("#advanceWeek");
    await p.waitForURL("**/campaign_dashboard.html");
    await go(office);
    const status = await p.evaluate(() => {
      const S = RingmasterState,
        L = RingmasterLocker;
      S.validateSave(S.exportPrototypeSave());
      return {
        week: S.getWeek(),
        d: L.read(),
        titles: S.getTitles(),
        show: S.getShowHistory()[0],
        lock: S.liveShow(),
      };
    });
    assert.ok(!status.lock);
    assert.equal(status.week - 1, status.d.lastWeek);
    return status;
  };
  try {
    await start("gm");
    for (const width of [390, 768, 1440]) {
      await p.setViewportSize({ width, height: 920 });
      for (const hash of ["#history", "#backstage/RM004", "#rankings"]) {
        await go(office + hash);
        await p.waitForSelector(
          hash === "#history" ? ".muted-title" : hash === "#rankings" ? "#kind" : "#people",
        );
        assert.ok(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          hash + " overflows at " + width,
        );
      }
    }
    await p.evaluate(() => {
      const roster = RingmasterRoster.load();
      for (let i = 10; i < 15; i++) roster.push({ ...roster[0], name: "Local " + i, id: "RM0" + i });
      RingmasterState.setRoster(roster);
    });
    await p.reload();
    assert.equal(await p.locator("tbody tr").count(), 10);
    await start("gm");
    assert.equal(await p.locator("#win0").count(), 0);
    await p.selectOption("#one", "RM006");
    assert.match(await p.innerText("#forecast"), /Victor Kane.*#1.*#7 Nova Vale/);
    await book();
    const live = await snapshot(),
      outcome = await p.innerText("#titleOutcomes");
    assert.equal(live.ringmaster_broadcast_lock.week, 1);
    await assert.rejects(
      p.evaluate(() => RingmasterState.setBookingCard([])),
      /live GM/,
    );
    await p.reload();
    assert.equal(await p.innerText("#titleOutcomes"), outcome);
    await go(board);
    await p.waitForURL("**/" + report);
    assert.deepEqual(await snapshot(), live);
    await go("main_menu.html");
    await p.evaluate(() => RingmasterState.importPrototypeSave(RingmasterState.exportPrototypeSave()));
    await go(office);
    await p.waitForURL("**/" + report);
    assert.equal(await p.innerText("#titleOutcomes"), outcome);
    const first = await advance();
    assert.equal(first.show.backlash[0].uid, "RM004");
    assert.equal(first.d.history.length, 1);
    await go(office + "#backstage/RM004");
    await p.click("#goal");
    await p.waitForSelector("#one");
    assert.equal(await p.inputValue("#division"), "world");
    await go("inbox.html");
    await p.click('[data-thread*="title-RM004"]');
    await p.click('[data-id*="title-RM004"] [data-reply="promise"]');
    await p.waitForSelector('[data-commitment="pending"]');
    await go(office);
    await p.selectOption("#one", "RM004");
    await book();
    const second = await advance();
    assert.equal(second.d.history.length, 2);
    await go("inbox.html");
    await p.click('[data-thread*="title-RM004"]');
    await p.waitForSelector('[data-commitment="kept"]');
    const settled = await snapshot();
    await go(report + "?view=last");
    assert.deepEqual(await snapshot(), settled);
    console.log(
      "GM broadcast resumed unchanged after reload, navigation and save import. Exact title promise kept.",
    );

    await start("booker");
    await p.selectOption("#division", "tag");
    await p.selectOption("#one", "team:weather");
    await p.selectOption("#win0", "b");
    await book();
    assert.match(await p.innerText("#titleOutcomes"), /Heavy Weather/);
    const tags = await advance();
    assert.equal(tags.titles.find((t) => t.id === "tag").champion, "Heavy Weather");
    for (const id of ["RM005", "RM007", "team:weather"]) assert.equal(tags.d.records[id].wins, 1);
    for (const id of ["RM004", "RM008", "team:wolves"]) assert.equal(tags.d.records[id].losses, 1);
    assert.equal(tags.d.rights["belt:tag"].uid, "team:wolves");
    await p.selectOption("#division", "tag");
    await p.click('a[href="#history"]');
    await p.getByText(/Heavy Weather dethroned Iron Wolves/).waitFor();
    console.log("Both tag partners, belt, history and rematch clause credited.");

    await start("booker");
    await p.selectOption("#kind", "semi");
    await book();
    const semis = await advance();
    const finalists = semis.d.brackets["belt:world"];
    assert.equal(finalists.length, 2);
    assert.equal(await p.inputValue("#kind"), "final");
    await book();
    const final = await advance();
    assert.equal(final.d.rights["belt:world"].uid, finalists[0]);
    assert.equal(await p.inputValue("#one"), finalists[0]);
    assert.ok(await p.isDisabled("#one"));
    await p.selectOption("#win0", "b");
    await book();
    const defence = await advance();
    assert.equal(defence.d.rights["belt:world"].uid, "RM003");
    assert.equal(defence.d.records[finalists[0]].streak, 3);
    await go(office + "#backstage/" + finalists[0]);
    await p.getByText("Double champion").waitFor();
    console.log("Two seeded semi-finals, final, mandatory defence, double champion and rematch verified.");

    await start("booker");
    await p.evaluate(() =>
      RingmasterState.setRoster(
        RingmasterRoster.load().map((w) => (w.id === "RM003" ? { ...w, injury: { weeksOut: 1 } } : w)),
      ),
    );
    await p.reload();
    assert.equal(await p.inputValue("#kind"), "interim");
    await book();
    const intermediate = await advance();
    assert.equal(intermediate.titles[0].interim, "Victor Kane");
    assert.equal(intermediate.titles[0].champion, "L. Cross");
    assert.match(await p.innerText("#kind"), /Unification/);
    await p.selectOption("#win0", "b");
    await book();
    const unified = await advance();
    assert.equal(unified.titles[0].interim, undefined);
    assert.equal(unified.titles[0].champion, "Victor Kane");
    assert.equal(unified.d.history[0].unified, true);
    await go(office + "#backstage/RM006");
    await p.selectOption("#partner", "RM003");
    await p.click('[data-action="mentor"]');
    await p.reload();
    await p.getByText("Mentored by L. Cross").waitFor();
    assert.ok(await p.isDisabled('[data-action="listen"]'));
    assert.deepEqual(errors, []);
    console.log(
      "PASS: Rankings and locker room at three widths, both modes, tag, tournament, interim, unification and meetings.",
    );
  } catch (e) {
    console.error(
      p.url(),
      errors,
      (
        await p
          .locator("body")
          .innerText()
          .catch(() => "")
      ).slice(-750),
    );
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
