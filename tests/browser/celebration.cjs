// Book, watch and settle title matches from the management screens, and check
// what the 3D view shows after the bell. Disposable careers only.
const assert = require("node:assert/strict");
const { installFrameProbe, assertFrameRepeat } = require("./frame-repeat-helpers.cjs");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

async function book(page, { mode, finish }) {
  await page.goto(base + "main_menu.html");
  await page.evaluate((mode) => RingmasterState.startCampaign({ brand_name: "Belt Test", mode }), mode);
  await page.goto(base + "booking_board_v2.html");
  await page.click("#clearCard");
  await page.fill("#participants", "Brick Atlas vs. L. Cross");
  await page.selectOption("#titleMatch", "true");
  await page.selectOption("#titleSelect", "world");
  if (mode === "booker") {
    await page.fill("#winner", "Brick Atlas");
    await page.selectOption("#finish", finish);
  } else assert.equal(await page.isVisible("#winner"), false);
  await page.click("#addSegment");
  await page.click("#watchShow");
  await page.waitForSelector("#ringside[open] canvas");
  await page.selectOption("#bout", "0");
  const champion = () =>
    page.evaluate(() => RingmasterState.getTitles().find((t) => t.id === "world").champion);
  assert.equal(await champion(), "L. Cross");
  return champion;
}

const paused = async (page) => {
  if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
};
async function look(page, time, key) {
  return page.locator("#timecode").evaluate((el, {time, key}) => {
    el.value = time;
    el.dispatchEvent(new Event("input"));
    const canvas = document.querySelector("#ringside canvas");
    const { data } = canvas.getContext("2d").getImageData(0, 0, 1280, 720);
    const dots = [];
    for (let i = 0; i < data.length; i += 4 * 97) dots.push((data[i] + data[i + 1] + data[i + 2]) / 3);
    const { scene, action, shot, belt, camera } = canvas.dataset;
    const meta = { scene, action, shot, belt, camera, time: el.value, caption: document.querySelector(".rm-announcement").textContent };
    return { picture: dots, ...meta, repeat: key ? window.__frameProbe(key, data, meta, false, 1280, canvas) : null };
  }, {time, key});
}
const chapter = async (page, name) =>
  Number(await page.locator("#chapter option").filter({ hasText: name }).getAttribute("value"));

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    for (const { mode, finish, motion, moves } of [
      { mode: "booker", finish: "Clean Pinfall", motion: "no-preference", moves: true },
      { mode: "booker", finish: "DQ", motion: "reduce", moves: false },
      { mode: "gm", motion: "reduce" },
    ]) {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 900 },
        reducedMotion: motion,
      });
      await installFrameProbe(page);
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      // A draw the graphics driver refuses is only reported on the console.
      page.on("console", (e) => /GL_INVALID|shader error/i.test(e.text()) && errors.push(e.text()));
      const champion = await book(page, { mode, finish });
      const save = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      await paused(page);
      const before = await save();

      // The still cards show the winner and the same caption.
      const start = await chapter(page, "After the bell");
      const card = await look(page, start + 3);
      assert.equal(card.camera, "cards");
      const result = card.caption;

      await page.click("#matchView");
      await page.click("#risk3D");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      await paused(page);
      const last = Number(await page.getAttribute("#timecode", "max"));
      const length = last - start - 1.45;
      const awarded = length > 10;
      if (moves != null) assert.equal(awarded, moves);
      // The champion brings the belt. The challenger has nothing to wear.
      assert.equal((await look(page, 3)).belt, "");
      const entrance = await look(page, (await chapter(page, "L. Cross · entrance")) + 1.5);
      assert.deepEqual([entrance.action, entrance.belt], ["entrance", "worn"]);
      const bell = await look(page, start - 0.5);
      assert.deepEqual([bell.action, bell.belt], ["match", "table"]);
      assert.equal(bell.caption, result);

      const frames = [];
      for (let s = 0.2; s < length; s += 0.9) frames.push(await look(page, start + s, frames.length === 4 ? "celebration" : undefined));
      for (const f of frames) {
        assert.equal(f.scene, "3d");
        assert.equal(f.action, "celebration");
        assert.ok(Math.max(...f.picture) - Math.min(...f.picture) > 60, "nonblank frame");
      }
      const shots = [...new Set(frames.map((f) => f.shot))];
      assert.deepEqual(shots, awarded ? ["winner", "belt", "handover", "champion"] : ["winner", "hero"]);
      const belts = [...new Set(frames.map((f) => f.belt))];
      assert.deepEqual(belts, awarded ? ["table", "held"] : ["table"]);
      if (awarded) assert.match(frames.at(-1).caption, / · (new|still) champion$/);
      else assert.equal(frames.at(-1).caption, result);
      // Any order of seeking draws the same picture.
      const again = await look(page, start + 0.2 + 0.9 * 4, "celebration");
      assertFrameRepeat(again.repeat, "celebration");
      assert.deepEqual(again.picture, frames[4].picture);
      // The result card still closes the match, and "View finish" still shows the finish.
      assert.equal((await look(page, last)).camera, "billing");
      await page.click("#finish");
      const finale = Number(await page.inputValue("#timecode"));
      assert.ok(Math.abs(finale - (start - 0.58)) < 0.02);
      assert.equal(await page.textContent(".rm-announcement"), result);
      assert.deepEqual(await save(), before, "watching never writes to the save");

      // Settlement alone moves the title, by its own rules.
      await page.click("#returnReport");
      await page.click("#advanceWeek");
      await page.waitForURL("**/campaign_dashboard.html");
      const owner = await champion();
      if (moves != null) assert.equal(owner, moves ? "Brick Atlas" : "L. Cross");
      const saved = await save();
      // The archive keeps the title as it stood that night.
      await page.goto(base + "show_history.html");
      await page.click('a[href*="view=last"]');
      await page.click("#playMatches");
      await page.waitForSelector("#ringside[open] canvas");
      await page.selectOption("#bout", "0");
      await paused(page);
      assert.equal((await look(page, start + 3)).caption, result);
      assert.equal(Number(await page.getAttribute("#timecode", "max")), last);
      assert.deepEqual(await save(), saved);
      assert.deepEqual(errors, []);
      console.log(
        "PASS",
        mode,
        finish || "decided by the simulation",
        motion,
        "·",
        frames.at(-1).caption,
        "· title:",
        owner,
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
