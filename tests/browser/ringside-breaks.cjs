// Watch a ready-made show whose matches wreck the electronic boards: the picture has
// to show it from the moment it happens to the end of the card, in every coverage, and
// nothing may be saved.
// Serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/ringside-breaks.cjs
const assert = require("node:assert/strict");
const { installFrameProbe, assertFrameRepeat } = require("./frame-repeat-helpers.cjs");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const shots = process.env.BREAK_SCREENSHOTS;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    for (const motion of ["no-preference", "reduce"]) {
      const page = await browser.newPage({ reducedMotion: motion, viewport: { width: 1280, height: 900 } });
      await installFrameProbe(page);
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (e) => /GL_INVALID|shader error/i.test(e.text()) && errors.push(e.text()));
      await page.goto(base + "world_shows.html?company=IN");
      await page.waitForSelector(".world-show");
      const saved = () => page.evaluate(() => JSON.stringify({ ...localStorage }));
      const before = await saved();
      // What ought to break, worked out apart from the player.
      const plan = await page.evaluate(async () => {
        const event = RingmasterShows.find("in-first");
        const { card, show, roster } = RingmasterShows.night(event, await RingmasterTalent.load());
        const list = RingsideMatch.bouts(card, roster),
          runs = [];
        const boards = RingsideBreaks.night(
          list,
          show,
          (i) => (runs[i] ??= RingsideMatch.program(list[i], true)),
        );
        const told = (i, t) => boards.at(i, t).map(({ id, stage }) => id + "/" + stage);
        return list.map((_, i) => ({
          start: told(i, 0),
          hits: boards.hits(i).filter((h) => h.new),
          end: told(i, 1e6),
        }));
      });
      const first = plan.findIndex(({ hits }) => hits.some((h) => h.kind === "barricade"));
      const after = first + 1;
      assert.ok(first >= 0 && plan[after], "a barricade that breaks before the last match");

      await page.click('[data-watch="in-first"]');
      await page.waitForSelector("#viewWarning[open]");
      await page.click("#risk3D");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
      const look = (time, key) =>
        page.locator("#timecode").evaluate((el, {time,key}) => {
          el.value = time;
          el.dispatchEvent(new Event("input"));
          const canvas = document.querySelector("#ringside canvas");
          const { data } = canvas.getContext("2d").getImageData(0, 100, 1280, 440);
          let mix = 2166136261;
          for (let i=0;i<data.length;i+=4*31) mix = Math.imul(mix ^ data[i],16777619) >>> 0;
          const meta = {
            time: el.value, action: canvas.dataset.action, shot: canvas.dataset.shot, camera: canvas.dataset.camera,
            scene: canvas.dataset.scene,
            broken: canvas.dataset.broken.split(" ").filter(Boolean).sort(),
            caption: document.querySelector(".rm-announcement").textContent,
          };
          return { mix, ...meta, repeat: key ? window.__frameProbe(key, data, meta, false, 1280, canvas) : null };
        }, {time,key});

      const { at } = plan[first].hits.find((h) => h.kind === "barricade");
      await page.selectOption("#bout", String(first));
      await page.selectOption("#length", "full");
      const whole = await look(at - 0.1, "whole"),
        hit = await look(at + 0.6, "hit");
      assert.ok(!whole.broken.some((id) => id.startsWith("barricade")), whole.broken.join());
      assert.ok(
        hit.broken.some((id) => id.startsWith("barricade")),
        hit.broken.join(),
      );
      assert.match(hit.caption, /barricade (cracks|is wrecked)/);
      if (shots) await page.locator("#ringside canvas").screenshot({ path: `${shots}/${motion}-hit.png` });
      // Seeking back mends it, and forward again is the same picture.
      const wholeAgain=await look(at-.1,"whole"), hitAgain=await look(at+.6,"hit");
      assertFrameRepeat(wholeAgain.repeat,"intact frame");
      assertFrameRepeat(hitAgain.repeat,"broken frame");
      assert.equal(wholeAgain.mix,whole.mix);
      assert.equal(hitAgain.mix,hit.mix);

      // The next match opens with it still broken, however much of it is watched.
      await page.selectOption("#bout", String(after));
      for (const length of ["full", "tv", "short"]) {
        await page.selectOption("#length", length);
        const now = await look(3);
        assert.deepEqual(now.broken, [...plan[after].start].sort(), length);
        assert.ok(now.broken.some((id) => id.startsWith("barricade")));
      }
      await page.selectOption("#length", "tv");
      // The last seconds are the result card. Before it, all of the match is behind us.
      const last = Number(await page.getAttribute("#timecode", "max"));
      const end = await look(last - 8);
      assert.equal(end.scene, "3d");
      assert.deepEqual(end.broken, [...plan[after].end].sort());
      await page.selectOption("#angle", "arena");
      await look(20);
      if (shots) await page.locator("#ringside canvas").screenshot({ path: `${shots}/${motion}-later.png` });

      assert.equal(await saved(), before, "watching changes nothing");
      assert.deepEqual(errors, []);
      console.log("PASS", motion, "·", plan.map(({ end }) => end.join(" ") || "nothing").join(" → "));
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
