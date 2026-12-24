// The world shows page: 20 companies with four shows each, six underground leagues with two nights each,
// and watching one in 3D without touching a save.
// Serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/world-shows-page.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const shots = process.env.WORLD_SCREENSHOTS;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1360, height: 900 } });
    page.setDefaultTimeout(60000);
    const errors = [],
      asked = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => asked.push(request.url()));
    page.on("response", (response) => response.status() >= 400 && errors.push(response.url()));
    const three = () => asked.filter((url) => /ringside-.*\.mjs|\/ringside\/.*\.bin/.test(url));
    const saved = () => page.evaluate(() => JSON.stringify({ ...localStorage }));

    // A career to leave alone.
    await page.goto(base + "main_menu.html");
    await page.evaluate(() =>
      RingmasterState.startCampaign({ brand_name: "Fictional Foundry", mode: "gm", starting_cash: 300000 }),
    );
    const career = await saved();
    await page.click('a[href="world_shows.html"]');
    await page.waitForSelector("#grid li");
    assert.equal(await page.locator("#grid li").count(), 20);
    if (shots) await page.screenshot({ path: `${shots}/companies.png` });
    await page.click('#regions button:text-is("Africa")');
    assert.deepEqual(await page.locator("#grid a span:nth-of-type(1)").allTextContents(), [
      "South Africa",
      "Egypt",
      "Nigeria",
    ]);
    await page.click('#regions button:text-is("Everywhere")');

    // Every company opens with its logo, its four shows and their pictures.
    const codes = await page.evaluate(() => RingmasterWorld.countries.map((c) => c.code));
    for (const code of codes) {
      await page.goto(`${base}world_shows.html?company=${code}`);
      await page.waitForSelector(".world-show");
      const seen = await page.evaluate(async () => {
        const pictures = [...document.querySelectorAll("#company img")];
        for (const img of pictures) img.loading = "eager";
        await Promise.all(pictures.map((img) => img.decode()));
        return {
          pictures: pictures.length,
          shows: [...document.querySelectorAll(".world-show h3")].map((h) => h.textContent),
          rings: [...document.querySelectorAll(".world-show .place")].map((p) =>
            p.textContent.split(" · ").pop(),
          ),
          faces: document.querySelectorAll(".world-roster li").length,
          loose: /undefined|RM\d{3}/.test(document.getElementById("company").innerText),
        };
      });
      assert.deepEqual([seen.pictures, seen.faces, seen.loose], [5, 10, false], code);
      const shows = await page.evaluate((c) => RingmasterShows.promotions[c].shows.map((s) => s.name), code);
      assert.deepEqual(seen.shows, shows, code);
      const { size } = await page.evaluate((c) => ({ size: RingmasterShows.promotions[c].size }), code);
      const feet = { national: 20, touring: 18, local: 16 }[size];
      assert.deepEqual(seen.rings, Array(4).fill(`${feet}-foot ring`), code);
    }
    // The underground leagues stand on their own, and each opens with its two nights.
    await page.goto(base + "world_shows.html");
    await page.waitForSelector("#leagues li");
    assert.equal(await page.locator("#leagues li").count(), 6);
    await page.click('#regions button:text-is("Asia")');
    assert.equal(await page.isVisible("#underground"), false);
    await page.click('#regions button:text-is("Underground")');
    assert.deepEqual(
      [await page.isVisible("#underground"), await page.locator("#grid li").count()],
      [true, 0],
    );
    if (shots) await page.screenshot({ path: `${shots}/underground.png` });
    for (const code of await page.evaluate(() => Object.keys(RingmasterUnderground.leagues))) {
      await page.goto(`${base}world_shows.html?company=${code}`);
      await page.waitForSelector(".world-show");
      const seen = await page.evaluate(async () => {
        const pictures = [...document.querySelectorAll("#company img")];
        for (const img of pictures) img.loading = "eager";
        await Promise.all(pictures.map((img) => img.decode()));
        return {
          pictures: pictures.length,
          shows: [...document.querySelectorAll(".world-show h3")].map((h) => h.textContent),
          faces: document.querySelectorAll(".world-roster li").length,
          loose: /undefined|RM\d{3}/.test(document.getElementById("company").innerText),
        };
      });
      assert.deepEqual([seen.pictures, seen.faces, seen.loose], [3, 8, false], code);
      const shows = await page.evaluate(
        (c) => RingmasterUnderground.leagues[c].shows.map((s) => s.name),
        code,
      );
      assert.deepEqual(seen.shows, shows, code);
    }
    assert.deepEqual(three(), [], "nothing 3D loads for browsing");

    // Watch one: match cards behind the usual question, then the hall of that show.
    const watch = async (id) => {
      await page.click(`[data-watch="${id}"]`);
      await page.waitForSelector("#viewWarning[open]");
      assert.deepEqual(three(), [], "3D waits for a yes");
      await page.click("#risk3D");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      if ((await page.textContent("#togglePlay")) === "Pause") await page.click("#togglePlay");
      await page.selectOption("#bout", "2");
      await page.selectOption("#length", "full");
      await page.selectOption("#angle", "arena");
      await page.locator("#timecode").evaluate((el) => {
        el.value = 15.8;
        el.dispatchEvent(new Event("input"));
      });
      if (shots) await page.screenshot({ path: `${shots}/${id}.png` });
      const canvas = page.locator("#ringside canvas");
      return {
        hall: await canvas.getAttribute("data-hall"),
        stage: await canvas.getAttribute("data-stage"),
        ring: await canvas.getAttribute("data-ring-size"),
        frame: await canvas.getAttribute("data-ring-frame"),
        bout: await page.locator("#bout option:checked").textContent(),
      };
    };
    await page.goto(base + "world_shows.html?company=NG");
    await page.waitForSelector(".world-show");
    const finale = await watch("ng-finale");
    assert.deepEqual([finale.hall, finale.stage, finale.ring], ["ballroom", "beads", "16"]);
    assert.match(finale.bout, /Perry Vale vs\. Cleo Keel/);
    assert.equal(await page.textContent("#returnReport"), "Back to the shows");
    await page.click("#returnReport");
    await page.waitForSelector("#ringside:not([open])", { state: "attached" });
    assert.equal(await page.isVisible('[data-watch="ng-finale"]'), true);

    // A second show opens on a page of its own, and saying no keeps the match cards.
    asked.length = 0;
    await Promise.all([page.waitForNavigation(), page.click('[data-watch="ng-weekly"]')]);
    await page.waitForSelector("#viewWarning[open]");
    assert.match(page.url(), /\?company=NG$/, "a refresh shows the page, not the match again");
    await page.click('#viewWarning button[value="cards"]');
    await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
    assert.deepEqual(three(), []);
    await page.click("#returnReport");

    // Two nights underground: a bare platform, and a cage. Each in its own place, with no stage at all.
    for (const [code, id, hall, frame] of [
      ["RYW", "ryw-big", "yard", "open"],
      ["LGW", "lgw-big", "carpark", "cage"],
    ]) {
      asked.length = 0;
      await page.goto(`${base}world_shows.html?company=${code}`);
      await page.waitForSelector(".world-show");
      const night = await watch(id);
      assert.deepEqual([night.hall, night.stage, night.ring, night.frame], [hall, "none", "16", frame], id);
      // Through a fight to the end of it, wherever the ropes would have been.
      for (const second of [60, 300, 700]) {
        await page.locator("#timecode").evaluate((el, at) => {
          el.value = at;
          el.dispatchEvent(new Event("input"));
        }, second);
        await page.waitForTimeout(300);
      }
      if (shots) await page.screenshot({ path: `${shots}/${id}-fight.png` });
      await page.click("#returnReport");
    }

    // On match cards, a league has its own place behind the wrestlers and a company the usual arena.
    for (const [code, id, behind] of [
      ["RYW", "ryw-regular", "world/arenas/yard.webp"],
      ["NG", "ng-weekly", "ringside/arena.webp"],
    ]) {
      await page.goto(`${base}world_shows.html?company=${code}`);
      asked.length = 0;
      await page.click(`[data-watch="${id}"]`);
      await page.click('#viewWarning[open] button[value="cards"]');
      await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
      await page.selectOption("#bout", "2");
      assert.ok(await page.locator("#angle").isDisabled(), "no cameras on the cards");
      const usual = asked.some((url) => url.endsWith("ringside/arena.webp"));
      assert.deepEqual([asked.some((url) => url.endsWith(behind)), usual], [true, code === "NG"], id);
    }

    assert.equal(await saved(), career, "browsing and watching change nothing in the career");
    assert.deepEqual(errors, []);
    console.log("ok world shows page");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
