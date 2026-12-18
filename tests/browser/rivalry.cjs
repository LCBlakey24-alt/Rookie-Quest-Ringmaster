// Manage a four-show rivalry in a disposable career. All booking, faction
// and story decisions go through the same controls a player uses.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const cast = ["RM002", "RM008"];
const title = "The Last Handshake";
const plan = [
  ["challenge", "The open invitation"],
  ["betrayal", "Lights out"],
  ["split", "Torn colours"],
  ["payoff", "Last call"],
];

async function play(browser, mode) {
  const gm = mode === "gm";
  const p = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const go = (page) => p.goto(base + page);
  const save = () => p.evaluate(() => RingmasterState.exportPrototypeSave().keys);
  const story = (keys) => keys.ringmaster_storylines.find((s) => s.name === title);
  const trust = (keys) => keys.ringmaster_locker.relations[cast.join("|")];
  const restore = async (saved) => {
    await p.evaluate(() => {
      const S = RingmasterState;
      const data = S.exportPrototypeSave();
      S.startCampaign({ brand_name: "Temporary" });
      S.importPrototypeSave(data);
    });
    assert.deepEqual(await save(), saved);
  };

  await go("main_menu.html");
  await p.evaluate((mode) => {
    RingmasterState.startCampaign({ brand_name: "Northstar", mode, starting_cash: 150000 });
    localStorage.setItem("ringmaster_settings", JSON.stringify({ reduceMotion: true, tvMode: mode === "gm" }));
  }, mode);
  await go("campaign_dashboard.html");
  p.once("dialog", (d) => d.accept());
  await p.click('[data-special="4"]');
  await p.waitForSelector("#calendarRows [data-special]", { state: "detached" });
  await go("locker_room.html#backstage/" + cast[0]);
  await p.selectOption("#partner", cast[1]);
  await p.fill("#group", "After Hours");
  await p.click('[data-action="faction"]');
  assert.equal(trust(await save()), 35);

  await go("storyline_management.html");
  await p.click("#newForm");
  await p.fill("#name", title);
  await p.selectOption("#rivalA", cast[0]);
  await p.selectOption("#rivalB", cast[1]);
  await p.fill("#payoffWeek", "4");
  await p.click("#addUpdate");
  await p.waitForSelector("dialog[open]", { state: "detached" });
  const created = story(await save());
  assert.deepEqual(created.participantIds, cast);
  assert.equal(created.payoffWeek, 4);
  const planner = "storyline_management.html#" + created.id;
  const previews = [];

  for (const [index, [kind, name]] of plan.entries()) {
    const week = index + 1;
    if (week === 3) {
      // A ring-name change must follow the same rivalry and keep earlier credits.
      await go("performance.html");
      await p.selectOption("#talent", "Kayla Stone");
      await p.fill("#alias", "Kayla Midnight");
      await p.click("#change");
    }
    await go(planner);
    await p.click("#bookStory");
    await p.waitForSelector("#chapterPlan:not([hidden])");
    assert.equal(await p.inputValue("#storylineSelect"), created.id);
    assert.equal(await p.inputValue("#storyBeat"), "");
    assert.equal(await p.inputValue("#type"), "Angle");
    await p.fill("#name", name);
    await p.fill("#mins", kind === "payoff" ? "21" : "10");
    if (kind === "payoff") {
      await p.selectOption("#type", "Match");
      await p.selectOption("#effort", "push");
      await p.selectOption("#goal", "end");
      assert.equal(await p.isVisible("#winner"), !gm);
      assert.equal(await p.isVisible("#finish"), !gm);
      if (!gm) await p.fill("#winner", "Mara Voltage");
    }
    await p.selectOption("#storyBeat", kind);
    if (week === 1) {
      await p.fill("#participants", "J. Strike");
      assert.ok(await p.isDisabled("#addSegment"));
    }
    await p.click("#useStoryCast");
    assert.ok(await p.isEnabled("#addSegment"), await p.innerText("#chapterProblem"));
    await p.click("#addSegment");
    assert.equal(await p.locator('[data-story-beat="' + kind + '"]').count(), 1);
    if (week === 1) {
      assert.ok(await p.isDisabled("#addSegment"), "one chapter per rivalry per show");
      await go(planner);
      await p.click("#bookStory");
      await p.waitForSelector("#editSlot[open]");
      assert.equal(await p.inputValue("#storyBeat"), kind);
      await p.click("#cancelEdit");
    }
    await p.reload();
    const booked = await save();
    const pinned = booked.ringmaster_booking_card.filter((s) => s.storylineId === created.id);
    assert.equal(pinned.length, 1);
    assert.equal(pinned[0].storyBeat, kind);
    if (kind === "payoff") assert.equal(pinned[0].winner, gm ? "—" : "Mara Voltage");
    assert.ok(await p.isEnabled("#runShow"), await p.innerText("#warnings"));
    await p.click("#runShow");
    await p.waitForURL("**/post_show_report_v2.html");
    const report = await p.innerText("#storyOutcomes");
    const projectedCash = Number((await p.innerText("#cashAfter")).replace(/[^0-9-]/g, ""));
    assert.ok(report.includes(title), report);
    previews.push(report);
    await p.reload();
    assert.equal(await p.innerText("#storyOutcomes"), report);
    const preview = await save();
    assert.deepEqual(story(preview), story(booked));
    assert.equal(trust(preview), trust(booked));
    assert.equal(preview.ringmaster_campaign_state.cash, booked.ringmaster_campaign_state.cash);
    assert.equal(!!preview.ringmaster_broadcast_lock, gm);

    await p.click("#advanceWeek");
    await p.waitForURL("**/campaign_dashboard.html");
    const after = await save();
    const current = story(after);
    assert.equal(after.ringmaster_campaign_state.cash, projectedCash);
    assert.equal(after.ringmaster_week, week + 1);
    assert.equal(after.ringmaster_show_history.length, week);
    assert.deepEqual(current.participantIds, cast);
    assert.deepEqual(current.chapters.map((c) => [c.week, c.kind]),
      plan.slice(0, week).map(([beat], i) => [i + 1, beat]));
    const chapter = current.chapters.at(-1);
    assert.ok(chapter.label && chapter.text);
    assert.equal(current.heat, story(booked).heat + chapter.heatDelta);
    const show = after.ringmaster_show_history[0];
    const segment = show.card.find((s) => s.storylineId === created.id);
    assert.deepEqual(segment.participantIds, cast);
    assert.equal(segment.aliases[0], week >= 3 ? "Kayla Midnight" : "Kayla Stone");
    if (kind === "betrayal") {
      assert.equal(trust(after), trust(booked) - 20);
      await restore(after);
    }
    if (kind === "split") {
      assert.equal(trust(after), trust(booked) - 30);
      const rival = (id) => after.ringmaster_roster_state.find((w) => w.id === id);
      assert.ok(!rival(cast[0]).faction);
      assert.equal(rival(cast[1]).faction, "After Hours");
    }
    if (kind === "payoff") {
      assert.equal(segment.eventFormat, "Pay-per-view");
      assert.ok(cast.includes(segment.winnerId));
      if (!gm) assert.equal(segment.winnerId, cast[1]);
      assert.equal(current.status, "Finished");
      assert.equal(current.finishedWeek, week);
      const goal = show.goalResults.find((g) => g.storylineId === created.id);
      assert.ok(goal.met, goal.note);
      assert.ok(goal.stakes.cash > 0);
      assert.deepEqual(show.ledger.filter((r) => r.id === "goals").map((r) => r.amount), [goal.stakes.cash]);
      await restore(after);
    }
  }

  const done = await save();
  await go(planner);
  const history = await p.innerText("#storyHistory");
  for (const c of story(done).chapters) assert.ok(history.includes(c.label), history);
  for (const week of [1, 4]) {
    await go("post_show_report_v2.html?view=last&week=" + week);
    assert.equal(await p.innerText("#storyOutcomes"), previews[week - 1]);
    assert.ok(await p.isHidden("#advanceWeek"));
    assert.deepEqual(await save(), done, "reviewing chapters cannot pay out or apply relationships again");
  }
  assert.deepEqual(errors, []);
  await p.close();
  console.log("PASS", mode, "faction, rivalry, four shows, alias, payoff, import and archive");
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-webgl"],
  });
  try {
    for (const mode of ["booker", "gm"]) await play(browser, mode);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
