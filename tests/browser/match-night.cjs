// Watch, settle and replay a one-night tag from the management UI.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const lineup = ["RM007", "RM003", "RM008", "RM004"];

async function book(p, mode) {
  await p.goto(base + "main_menu.html");
  await p.evaluate((mode) => {
    const S = RingmasterState;
    S.startCampaign({ brand_name: "Horizon Wrestling", mode });
    const roster = S.getRoster();
    const brick = roster.find((w) => w.name === "Brick Atlas");
    Object.assign(brick, { ringName: "Ace <b>Atlas</b>", fatigue: 42, technique: 81 });
    S.setRoster(roster);
  }, mode);
  await p.goto(base + "booking_board_v2.html");
  await p.click("#resetDefault");
  // Keep both a singles bout and non-match segments ahead of the tag.
  // Main event is segment 4 but only the second match in the player.
  await p.click('[data-edit="3"]');
  await p.selectOption("#titleMatch", "false");
  await p.selectOption("#storylineSelect", "");
  await p.selectOption("#matchType", "Tag Team Match");
  await p.click("#openLineup");
  await p.click("#clearLineup");
  for (const uid of lineup) await p.click('[data-talent="' + uid + '"]');
  await p.click("#useLineup");
  assert.equal(await p.isVisible("#winner"), mode === "booker");
  if (mode === "booker") {
    await p.fill("#winner", "Victor Kane");
    await p.selectOption("#finish", "Clean Pinfall");
    await p.selectOption("#protectLoser", "false");
  }
  await p.click("#addSegment");
  await p.waitForSelector("#formHome #segmentFields");
  assert.ok(await p.isEnabled("#watchShow"), await p.innerText("#warnings"));
  const card = await p.evaluate(() => RingmasterState.getBookingCard());
  assert.equal(card[3].participants, "Brick Atlas & L. Cross vs. Mara Voltage & Victor Kane");
  assert.equal(card[3].winner, mode === "booker" ? "Victor Kane" : "—");
  assert.equal(card[3].teamIds, undefined);
  const result = await p.evaluate(() => Promotion.resolve(RingmasterState.getBookingCard())[3]);
  await p.click("#watchShow");
  await p.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
  assert.deepEqual(await p.evaluate(() => RingmasterState.getBookingCard()), card);
  return result;
}

async function watchTag(p, expected) {
  assert.equal(await p.inputValue("#length"), "tv");
  await p.selectOption("#bout", "1");
  const tag = p.locator("#chapter option").filter({ hasText: "Tag exchange" });
  const short = await tag.getAttribute("value");
  await p.selectOption("#chapter", short);
  // Move one frame past the edit to verify actual source time, not only the chapter label.
  await p.press("#timecode", "ArrowRight");
  const caption = await p.getAttribute("#ringside canvas", "aria-label");
  await p.selectOption("#length", "full");
  const full = Number(await tag.getAttribute("value"));
  assert.ok(full > Number(short));
  assert.ok(Math.abs(Number(await p.inputValue("#timecode")) - (full + 1 / 30)) < 0.01);
  assert.equal(await p.getAttribute("#ringside canvas", "aria-label"), caption);
  await p.click("#finish");
  const winners = expected.winningTeam.replace("Brick Atlas", "Ace <b>Atlas</b>");
  assert.ok((await p.textContent(".rm-announcement")).endsWith(winners + " win · " + expected.finish));
  await p.click("#returnReport");
}

async function review(p) {
  assert.equal(await p.locator(".match-breakdown").count(), 2);
  assert.equal(await p.locator(".replay-moment").count(), 0);
  const details = p.locator("#segments > .seg").nth(3).locator(".match-breakdown");
  await details.locator("summary").click();
  const jump = details.locator(".replay-moment").first();
  await jump.waitFor();
  const text = await details.innerText();
  assert.match(text, /Ace <b>Atlas<\/b> & L\. Cross/);
  assert.match(text, /Mara Voltage & Victor Kane/);
  assert.match(text, /\d+ counters? · \d+ near falls?/);
  assert.equal(await details.locator("th b").count(), 0);
  const [minutes, seconds] = (await jump.locator("b").textContent()).split(":").map(Number);
  await jump.click();
  await p.waitForSelector("#ringside[open]");
  assert.equal(await p.inputValue("#bout"), "1");
  assert.equal(await p.inputValue("#length"), "full");
  assert.equal(await p.textContent("#togglePlay"), "Play");
  const time = Number(await p.inputValue("#timecode"));
  const opening = await p
    .locator("#chapter option")
    .filter({ hasText: "Opening bell" })
    .getAttribute("value");
  // Markers count from the bell. The replay starts just before the selected exchange.
  assert.ok(Math.abs(time - Number(opening) - (minutes * 60 + seconds)) < 1);
  const caption = await p.getAttribute("#ringside canvas", "aria-label");
  await p.click("#returnReport");
  return { text, time, caption };
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-webgl"],
  });
  try {
    for (const mode of ["booker", "gm"]) {
      const p = await browser.newPage({ reducedMotion: "reduce" });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const snapshot = () => p.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      const expected = await book(p, mode);
      const draft = await snapshot();
      await watchTag(p, expected);
      const live = await review(p);
      assert.deepEqual(await snapshot(), draft);
      await p.click("#advanceWeek");
      await p.waitForURL("**/campaign_dashboard.html");
      const { history, records } = await p.evaluate(() => ({
        history: RingmasterState.getShowHistory(),
        records: RingmasterState.readJson(RingmasterState.STORAGE_KEYS.locker).records,
      }));
      assert.equal(history.length, 1);
      const tag = history[0].card[3];
      assert.deepEqual(tag.participantIds, lineup);
      assert.equal(tag.winner, expected.winner);
      assert.deepEqual(tag.winnerIds, expected.winnerIds);
      assert.equal(tag.winnerIds.length, 2);
      for (const uid of lineup) {
        assert.equal(records[uid].wins, Number(tag.winnerIds.includes(uid)));
        assert.equal(records[uid].losses, Number(!tag.winnerIds.includes(uid)));
      }
      assert.equal(tag.matchContext.workers[0].fatigue, 42);
      assert.equal(tag.matchContext.workers[0].technique, 81);
      await p.evaluate(() => {
        const S = RingmasterState;
        S.setRoster(
          S.getRoster().map((w) => ({
            ...w,
            ringName: "New " + w.name,
            style: "Striker",
            technique: 0,
            fatigue: 85,
          })),
        );
      });
      const saved = await snapshot();
      await p.goto(base + "show_history.html");
      await p.click('a[href*="view=last"]');
      await p.click("#playMatches");
      await watchTag(p, expected);
      assert.deepEqual(await review(p), live);
      assert.deepEqual(await snapshot(), saved);
      assert.deepEqual(errors, []);
      console.log("PASS", mode, "one-night tag, TV to full, timed replays and archive");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
