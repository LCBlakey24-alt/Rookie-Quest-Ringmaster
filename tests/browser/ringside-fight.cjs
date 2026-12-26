// Book matches that spill out of the ring and watch them from the management
// screens: every camera has to follow the fight out and back, the captions have
// to count, and nothing may be saved. Disposable careers only.
const assert = require("node:assert/strict");
const { installFrameProbe, assertFrameRepeat, assertMaterialChange } = require("./frame-repeat-helpers.cjs");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

async function look(page, time, angle, key) {
  if (angle) await page.selectOption("#angle", angle);
  return page.locator("#timecode").evaluate((el, {time, key}) => {
    el.value = time;
    el.dispatchEvent(new Event("input"));
    const canvas = document.querySelector("#ringside canvas");
    const { data } = canvas.getContext("2d").getImageData(0, 100, 1280, 440);
    const dots = [];
    for (let i = 0; i < data.length; i += 4 * 97) dots.push((data[i] + data[i + 1] + data[i + 2]) / 3);
    const meta = { scene: canvas.dataset.scene, shot: canvas.dataset.shot, time: el.value, camera: canvas.dataset.camera, caption: document.querySelector(".rm-announcement").textContent };
    return { picture: dots, ...meta, repeat: key ? window.__frameProbe(key, data, meta, false, 1280, canvas) : null };
  }, {time, key});
}
const paused = async (page) => {
  if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
};
const apart = (a, b) => a.picture.reduce((n, x, i) => n + Math.abs(x - b.picture[i]), 0) / a.picture.length;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    for (const { type, motion, counted } of [
      { type: "Singles Match", motion: "no-preference", counted: true },
      { type: "Hardcore Match", motion: "reduce", counted: false },
    ]) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: motion });
      await installFrameProbe(page);
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (e) => /GL_INVALID|shader error/i.test(e.text()) && errors.push(e.text()));
      await page.goto(base + "main_menu.html");
      await page.evaluate(() => RingmasterState.startCampaign({ brand_name: "Floor Test", mode: "booker" }));
      await page.goto(base + "booking_board_v2.html");
      await page.click("#clearCard");
      await page.fill("#participants", "Brick Atlas vs. L. Cross");
      await page.selectOption("#matchType", type);
      await page.fill("#winner", "Brick Atlas");
      await page.click("#addSegment");
      await page.click("#watchShow");
      await page.waitForSelector("#ringside[open] canvas");
      await paused(page);
      const save = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      const before = await save();
      await page.selectOption("#bout", "0"); // past the show opening
      await page.selectOption("#length", "full");
      await page.click("#matchView");
      const moment = () =>
        page.locator("#chapter optgroup option").filter({ hasText: "Fight at ringside" }).first();
      const start = Number(await moment().getAttribute("value"));

      // The still cards tell the same story.
      const cards = await look(page, start + 9);
      assert.notEqual(cards.scene, "3d");
      await page.click("#risk3D");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      await paused(page);
      const seen = [];
      for (let s = 0.4; s < 17; s += 1.1) seen.push(await look(page, start + s, "broadcast"));
      for (const f of seen) assert.ok(Math.max(...f.picture) - Math.min(...f.picture) > 60, "blank frame");
      const out = seen.filter((f) => f.shot === "ringside").length;
      assert.ok(out > 9, `only ${out} of ${seen.length} frames from ringside`);
      const captions = seen.map((f) => f.caption).join("\n");
      assert.match(captions, /over the top rope/);
      assert.match(captions, /into the barricade/);
      assert.equal(/Referee’s count: \d/.test(captions), counted, captions);
      assert.equal((await look(page, start + 9, "broadcast")).caption, cards.caption);

      // No camera is left looking at an empty ring.
      for (const angle of ["impact", "hard", "mat", "arena", "overhead", "orbit"]) {
        const inside = await look(page, start + 0.2, angle),
          away = await look(page, start + 8.9, angle, angle);
        assert.ok(apart(inside, away) > 4, `${angle} does not follow them: ${apart(inside, away)}`);
        // Any order of seeking draws the same picture.
        const materiallyDifferent = await look(page, start + 3, undefined, angle);
        assertMaterialChange(materiallyDifferent.repeat, angle + " different timestamp");
        const back = await look(page, start + 8.9, undefined, angle);
        assertFrameRepeat(back.repeat, angle);
        assert.deepEqual(back.picture, away.picture, angle);
      }
      assert.deepEqual(await save(), before, "watching never writes to the save");
      assert.deepEqual(errors, []);
      console.log("PASS", type, motion, "·", out, "of", seen.length, "frames at ringside");
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
