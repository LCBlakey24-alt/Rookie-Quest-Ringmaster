// Watch a show with sound on and read what is playing at each moment, then
// choose a wrestler's music in the locker room. Disposable careers only.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

async function book(page, mode, sound = true) {
  await page.goto(base + "main_menu.html");
  await page.evaluate(
    ([mode, sound]) => {
      localStorage.setItem("ringmaster_settings", JSON.stringify({ sound }));
      RingmasterState.startCampaign({ brand_name: "Entrance Music Test", mode });
    },
    [mode, sound],
  );
  await page.goto(base + "booking_board_v2.html");
  await page.click("#clearCard");
  await page.fill("#participants", "Brick Atlas vs. Raven Blade");
  if (mode === "booker") await page.fill("#winner", "Brick Atlas");
  await page.click("#addSegment");
  await page.click("#watchShow");
  await page.waitForSelector("#ringside[open] canvas");
}
const hears = (page) =>
  page.evaluate(() => ({
    time: Number(document.getElementById("timecode").value),
    ...RingmasterSoundtrack.now(),
  }));
const seek = (page, time) =>
  page.locator("#timecode").evaluate((el, time) => {
    el.value = time;
    el.dispatchEvent(new Event("input"));
  }, time);
const playing = async (page, on) => {
  if (((await page.textContent("#togglePlay")) === "Pause") !== on) await page.click("#togglePlay");
  // A busy computer can answer the next question before it has handled the click.
  await page.waitForFunction(
    (on) => (document.getElementById("togglePlay").textContent === "Pause") === on,
    on,
  );
};
// The clock runs, so wait for the music rather than guess how long it takes.
const until = (page, music) =>
  page.waitForFunction((music) => RingmasterSoundtrack.now().music === music, music, { timeout: 15000 });

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const mode of ["booker", "gm"]) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await book(page, mode);
      const save = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
      const before = await save();

      // The opening has the show's own music.
      await page.waitForSelector("#skipOpening:not([hidden])");
      await page.waitForFunction(() => RingmasterSoundtrack.now().music);
      await page.click("#skipOpening");
      await until(page, null);

      // Each entrance on the TV cut: Atlas, then Blade, then the opening bell.
      const cues = await page.evaluate(() => {
        const S = RingmasterState;
        const [bout] = RingsideMatch.bouts(S.getBookingCard(), S.getRoster());
        return RingsideCut.program(bout, RingsideMatch.program(bout, true)).sounds.filter((c) =>
          ["stinger", "bell"].includes(c.sound),
        );
      });
      const [first, second, bell] = cues;
      assert.deepEqual([first.sound, second.sound, bell.sound], ["stinger", "stinger", "bell"]);
      const [one, two] = [first.options.theme, second.options.theme];
      assert.ok(one && two && one !== two, "two different themes");
      await page.waitForFunction(
        (themes) => themes.every((id) => RingmasterSoundtrack.now().loaded.includes(id)),
        [one, two],
      );
      await seek(page, first.at + 0.2);
      await playing(page, true);
      await until(page, one);
      assert.ok((await hears(page)).time < second.at);
      // Left alone, the second entrance takes over, and the bell ends it.
      await until(page, two);
      const change = (await hears(page)).time;
      assert.ok(change >= second.at && change < bell.at, `changed at ${change}`);
      await until(page, null);
      assert.ok((await hears(page)).time >= bell.at);
      assert.equal((await hears(page)).murmur, true, "the crowd is heard in the match");

      // A pause silences it, and it picks up again.
      await seek(page, first.at + 0.4);
      await playing(page, true);
      await until(page, one);
      await playing(page, false);
      assert.deepEqual([(await hears(page)).music, (await hears(page)).murmur], [null, false]);
      await seek(page, second.at + 0.3);
      assert.equal((await hears(page)).music, null, "moving while paused stays silent");
      await playing(page, true);
      await until(page, two);

      // The winner's music follows the finish, until the player closes. The GM
      // learns who won here, so read it from the result.
      await page.click("#finish");
      await playing(page, true);
      await page.waitForFunction(() => RingmasterSoundtrack.now().music);
      const after = await hears(page);
      const result = await page.textContent(".rm-announcement");
      if (mode === "booker") assert.match(result, /Brick Atlas wins/);
      assert.match(result, /(Brick Atlas|Raven Blade) wins/);
      assert.equal(after.music, /Brick Atlas wins/.test(result) ? one : two, "the winner's own theme");
      await page.click("#returnReport");
      // The browser says it has closed just after the click.
      await until(page, null);
      const closed = await hears(page);
      assert.deepEqual([closed.music, closed.murmur], [null, false]);
      assert.deepEqual(await save(), before, "music never changes the save");
      assert.deepEqual(errors, []);
      console.log("PASS", mode, one, "→", two, "· changed at", change.toFixed(2));
      await page.close();
    }

    // With sound off nothing is fetched and the show plays as usual.
    {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      const asked = [];
      page.on("request", (r) => r.url().includes("/assets/audio/") && asked.push(r.url()));
      await book(page, "booker", false);
      await page.waitForSelector("#skipOpening:not([hidden])");
      await page.click("#skipOpening");
      await page.waitForFunction(() => Number(document.getElementById("timecode").value) > 2.5);
      assert.deepEqual(asked, []);
      assert.equal((await hears(page)).music, null);
      console.log("PASS sound off");
      await page.close();
    }

    // A choice made in the locker room is saved and used.
    {
      const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base + "main_menu.html");
      await page.evaluate(() =>
        RingmasterState.startCampaign({ brand_name: "Entrance Music Test", mode: "gm" }),
      );
      await page.goto(base + "locker_room.html#backstage/RM004");
      const themes = () => page.evaluate(() => RingmasterState.studio().themes ?? {});
      const listen = page.locator("#playTheme");
      assert.match(await page.locator("#theme option").first().textContent(), /^Suits their style · /);
      assert.deepEqual(await themes(), {});
      await page.selectOption("#theme", "march-toy");
      assert.deepEqual(await themes(), { RM004: "march-toy" });
      assert.match(await page.textContent("#notice"), /entrance music is saved/);
      await listen.click();
      assert.equal(await listen.textContent(), "Stop");
      await page.waitForFunction(() => RingmasterSoundtrack.now().loaded.includes("march-toy"));
      await listen.click();
      assert.equal(await listen.textContent(), "Listen");
      // A different wrestler has their own, and the save carries both ways.
      await page.evaluate(() => (location.hash = "#backstage/RM001"));
      await page.waitForFunction(() => document.getElementById("theme").value === "");
      await page.evaluate(() => RingmasterState.importPrototypeSave(RingmasterState.exportPrototypeSave()));
      await page.goto(base + "locker_room.html?again#backstage/RM004");
      assert.equal(await page.inputValue("#theme"), "march-toy");
      const heard = await page.evaluate(() => RingmasterSoundtrack.themeFor({ uid: "RM004" }));
      assert.equal(heard, "march-toy");
      // Damaged choices do not import.
      for (const bad of [[], "loud", { RM004: 7 }, { RM004: "../../x" }, { RM004: "<b>-x" }]) {
        const kept = await page.evaluate((bad) => {
          const save = RingmasterState.exportPrototypeSave();
          save.keys[RingmasterState.STORAGE_KEYS.studio].themes = bad;
          try {
            RingmasterState.importPrototypeSave(save);
            return "imported";
          } catch {
            return RingmasterState.studio().themes;
          }
        }, bad);
        assert.deepEqual(kept, { RM004: "march-toy" }, JSON.stringify(bad) + " is refused");
      }
      await page.selectOption("#theme", "");
      assert.deepEqual(await themes(), {});
      assert.deepEqual(errors, []);
      console.log("PASS locker room choice");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
