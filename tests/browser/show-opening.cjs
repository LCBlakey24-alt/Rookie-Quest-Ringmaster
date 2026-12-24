// The opening of a show from the report page: what plays, the controls, sound,
// 3D and a visitor who asks for less motion. Disposable careers only. Serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/show-opening.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const shots = process.env.OPENING_SCREENSHOTS;

async function night(browser, { mode, motion }) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: motion });
  page.setDefaultTimeout(60000);
  const errors = [],
    meshes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => /GL_INVALID|shader error/i.test(e.text()) && errors.push(e.text()));
  page.on("request", (r) => /ringside-.*\.mjs|\/ringside\/.*\.bin/.test(r.url()) && meshes.push(r.url()));
  await page.goto(base + "main_menu.html");
  await page.evaluate(
    (mode) => RingmasterState.startCampaign({ brand_name: "Lantern Pro Wrestling", mode }),
    mode,
  );
  await page.goto(base + "booking_board_v2.html");
  await page.click("#clearCard");
  for (const [names, title] of [
    ["Brick Atlas vs. Raven Blade", false],
    ["J. Strike vs. L. Cross", true],
  ]) {
    await page.fill("#participants", names);
    await page.selectOption("#titleMatch", String(title));
    if (title) await page.selectOption("#titleSelect", "world");
    if (mode === "booker") await page.fill("#winner", names.split(" vs. ")[0]);
    await page.click("#addSegment");
  }
  if (await page.isDisabled("#watchShow")) throw Error(await page.innerText("#warnings"));
  return { page, errors, meshes };
}
const state = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector("#ringside canvas");
    const seen = (id) => !document.getElementById(id).hidden;
    return {
      part: canvas.dataset.opening ?? null,
      scene: canvas.dataset.scene,
      match: document.getElementById("bout").value,
      time: Number(document.getElementById("timecode").value),
      last: Number(document.getElementById("timecode").max),
      skip: seen("skipOpening"),
      finish: seen("finish"),
      playing: document.getElementById("togglePlay").textContent,
      caption: document.querySelector(".rm-announcement").textContent,
    };
  });
const seek = (page, time) =>
  page.locator("#timecode").evaluate((el, time) => {
    el.value = time;
    el.dispatchEvent(new Event("input"));
    const { data } = document
      .querySelector("#ringside canvas")
      .getContext("2d")
      .getImageData(0, 0, 1280, 720);
    const dots = [];
    for (let i = 0; i < data.length; i += 4 * 97) dots.push((data[i] + data[i + 1] + data[i + 2]) / 3);
    return dots;
  }, time);
// Pictures that load late change a frame, so wait until it has settled.
async function settled(page, time) {
  let before = await seek(page, time);
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(150);
    const now = await seek(page, time);
    if (now.every((v, k) => v === before[k])) return now;
    before = now;
  }
  throw Error("the picture never settles");
}
const spread = (dots) => Math.max(...dots) - Math.min(...dots);

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    for (const mode of ["booker", "gm"]) {
      const { page, errors, meshes } = await night(browser, { mode, motion: "no-preference" });
      const save = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      await page.click("#watchShow");
      await page.waitForSelector("#ringside[open] #skipOpening:not([hidden])");
      const before = await save();
      // It starts by itself with the titles, and the match controls step aside.
      const first = await state(page);
      assert.deepEqual([first.part, first.match, first.playing], ["titles", "opening", "Pause"]);
      assert.deepEqual([first.skip, first.finish], [true, false]);
      await page.waitForFunction(() => Number(document.getElementById("timecode").value) > 1);
      await page.click("#togglePlay");
      const { last } = await state(page);

      // Titles, the arena and the card, each a full picture and the same on every visit.
      const pictures = {};
      for (let t = 0.8; t < last; t += 1.1) {
        const dots = await settled(page, t);
        const { part, caption } = await state(page);
        assert.ok(spread(dots) > 60, `a picture at ${t.toFixed(1)} s`);
        (pictures[part] ??= []).push({ t, dots, caption });
        if (shots) await page.screenshot({ path: `${shots}/${mode}-${t.toFixed(1)}.png` });
      }
      assert.deepEqual(Object.keys(pictures), ["titles", "arena", "card"]);
      for (const [part, list] of Object.entries(pictures)) {
        const { t, dots } = list.at(-1);
        assert.deepEqual(await seek(page, t), dots, part + " does not depend on what came before");
      }
      // Read out as text: every match, and nothing about how it ends.
      const { caption } = pictures.card.at(-1);
      assert.match(
        caption,
        /Tonight's matches: .*Brick Atlas vs\. Raven Blade.*; .*J\. Strike vs\. L\. Cross, .*World/,
      );
      assert.doesNotMatch(caption, /wins|winner|pin|def\./i);
      assert.deepEqual(meshes, [], "the match cards never load the 3D files");

      // It runs on into the first match by itself.
      await seek(page, last - 0.3);
      await page.click("#togglePlay");
      await page.waitForFunction(() => document.getElementById("bout").value === "0");
      const match = await state(page);
      assert.deepEqual([match.part, match.skip, match.finish, match.playing], [null, false, true, "Pause"]);

      // From the list it plays again, and Skip goes to the first match.
      await page.selectOption("#bout", "opening");
      await page.waitForSelector("#skipOpening:not([hidden])");
      await page.click("#skipOpening");
      assert.deepEqual([(await state(page)).match, (await state(page)).skip], ["0", false]);
      // A choice of match made straight away is kept.
      await page.click("#returnReport");
      await page.click("#playMatches");
      await page.waitForSelector("#ringside[open]");
      assert.equal((await state(page)).match, "0", "it only opens by itself once");
      await page.click("#returnReport");
      await page.reload();
      if (!(await page.locator("#ringside[open]").count())) await page.click("#playMatches");
      await page.selectOption("#bout", "1");
      await page.waitForTimeout(600);
      assert.equal((await state(page)).match, "1");

      // The same opening in the 3D arena.
      if (mode === "booker") {
        await page.selectOption("#bout", "opening");
        await page.waitForSelector("#skipOpening:not([hidden])");
        if ((await state(page)).playing === "Pause") await page.click("#togglePlay");
        const { t } = pictures.arena[1];
        await seek(page, t);
        await page.click("#matchView");
        await page.click("#risk3D");
        await page.waitForSelector('#ringside canvas[data-scene="3d"]');
        if ((await state(page)).playing === "Pause") await page.click("#togglePlay");
        const live = await settled(page, t);
        const now = await state(page);
        assert.deepEqual([now.part, now.scene, now.match], ["arena", "3d", "opening"]);
        assert.equal(await page.getAttribute("#ringside canvas", "data-showing"), "title");
        assert.ok(spread(live) > 60);
        assert.notDeepEqual(live, pictures.arena[1].dots);
        if (shots) await page.screenshot({ path: `${shots}/3d-arena.png` });
        assert.deepEqual(
          await seek(page, pictures.titles[2].t),
          pictures.titles[2].dots,
          "the titles are the same",
        );
        await seek(page, t + 2);
        assert.deepEqual(await seek(page, t), live, "seeking back shows the same sparks");
        // The match after it is untouched by the fireworks.
        await page.click("#skipOpening");
        await seek(page, 3);
        assert.equal(await page.getAttribute("#ringside canvas", "data-action"), "entrance");
      }
      assert.deepEqual(await save(), before, "watching never writes to the save");
      assert.deepEqual(errors, []);
      console.log("PASS", mode, "titles, fireworks and card, then the first match");
      await page.close();
    }

    // Less motion: nothing plays by itself, and the opening is three still pictures.
    const { page, errors } = await night(browser, { mode: "booker", motion: "reduce" });
    await page.click("#watchShow");
    await page.waitForSelector("#ringside[open] canvas");
    await page.waitForTimeout(400);
    const quiet = await state(page);
    assert.deepEqual([quiet.match, quiet.skip, quiet.playing], ["0", false, "Play"]);
    await page.selectOption("#bout", "opening");
    await page.waitForSelector("#skipOpening:not([hidden])");
    const stills = [];
    for (const [a, b] of [
      [0.2, 2.8],
      [3.2, 5.8],
      [6.2, 11.8],
    ]) {
      const one = await settled(page, a);
      assert.deepEqual(await seek(page, b), one, "nothing moves");
      stills.push((await state(page)).part);
    }
    assert.deepEqual(stills, ["titles", "arena", "card"]);
    assert.deepEqual(errors, []);
    console.log("PASS less motion: three still pictures, only when asked for");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
