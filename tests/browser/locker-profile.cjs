// Serve the browser build as in README. All changes stay in a disposable context.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1920, height: 1080 } });
    const faults = [];
    page.on("pageerror", (e) => faults.push(e.message));
    const saved = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
    await page.goto(base + "main_menu.html");
    await page.evaluate(() => {
      localStorage.setItem("ringmaster_settings", JSON.stringify({ tvMode: true }));
      RingmasterState.startCampaign({ brand_name: "Lake Shore", mode: "booker" });
    });
    await page.goto(base + "locker_room.html#backstage");
    await page.evaluate(() => {
      const S = RingmasterState,
        L = RingmasterLocker,
        d = L.read(),
        roster = RingmasterRoster.load();
      const kane = L.byId(roster, "RM004");
      kane.incident = { week: 1, with: "RM006" };
      kane.faction = L.byId(roster, "RM003").faction = "Northern Lights";
      d.relations[L.pair("RM004", "RM006")] = -50;
      d.relations[L.pair("RM004", "RM003")] = 35;
      S.setWeek(2);
      S.setRoster(roster);
      S.writeJson(S.STORAGE_KEYS.locker, d);
      S.writeJson(S.STORAGE_KEYS.inbox, {
        messages: [
          {
            id: "rest-rm006",
            week: 1,
            type: "rest",
            about: "Nova Vale",
            uid: "RM006",
            status: "answered",
            commitment: { kind: "rest", byWeek: 2, status: "pending" },
          },
          {
            id: "old",
            week: 1,
            type: "dates",
            about: "Nova Vale",
            uid: "RM999",
            subject: "Former wrestler",
            status: "open",
          },
          {
            id: "dates-rm007",
            week: 1,
            type: "dates",
            about: "Brick Atlas",
            subject: "Guaranteed dates",
            status: "open",
          },
        ],
      });
      S.validateSave(S.exportPrototypeSave());
    });
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains("tv-mode") && !!window.RingmasterPad);
    const before = await saved();
    assert.equal(await page.innerText("#profileName"), "Victor Kane");
    // What he is known for in the ring: the same two names a show would call.
    const own = await page.evaluate(() => RingsideAI.repertoire("RM004", "Powerhouse"));
    assert.equal(own.signature.plain, "powerbomb");
    assert.equal(
      (await page.innerText("#ownMoves")).replace(/\s+/g, " "),
      `Signature ${own.signature.name} Finisher ${own.finisher.name}`,
    );
    assert.equal(await page.getAttribute("#ownMoves span", "title"), "powerbomb");
    assert.match(await page.innerText("#profile"), /Ally · Friend \+35/);
    assert.match(await page.innerText("#profile"), /Grudge -50/);
    await page.click("#attention");
    assert.equal(await page.locator("#people .person").count(), 3);
    await page.fill("#filter", "promise");
    await page.press("#filter", "ArrowDown");
    assert.equal(await page.getAttribute(":focus", "data-uid"), "RM006");
    await page.evaluate(() => RingmasterPad.activate());
    await page.waitForURL("**/locker_room.html#backstage/RM006");
    await page.waitForFunction(() => document.querySelector("#profileName").textContent === "Nova Vale");
    assert.equal(await page.inputValue("#filter"), "promise");
    assert.equal(await page.getAttribute("#attention", "aria-pressed"), "true");
    assert.equal(await page.getAttribute(":focus", "data-uid"), "RM006");
    await page.evaluate(() => RingmasterPad.mainAction());
    assert.equal(await page.getAttribute(":focus", "data-action"), "listen");
    assert.match(await page.innerText("#profile"), /needs Week 2 off/);
    assert.equal(await page.locator("#profile .request").count(), 1);
    assert.equal(await page.getAttribute("#profile .request a", "href"), "inbox.html#rest-rm006");
    await page.fill("#filter", "dates");
    await page.click('[data-uid="RM007"]');
    await page.waitForSelector('#profile a[href="inbox.html#dates-rm007"]');
    assert.deepEqual(await saved(), before);
    await page.evaluate(() => localStorage.removeItem("ringmaster_settings"));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + "locker_room.html#backstage");
    await page.reload();
    await page.click("#jumpToMeeting");
    assert.equal(await page.evaluate(() => document.activeElement.id), "meetingTitle");
    await page.click('[data-action="discipline"]');
    assert.equal(await page.innerText("#profileName"), "Victor Kane", "keep the meeting subject in view");
    assert.match(await page.innerText("#profile"), /Rival -5/);
    assert.ok(await page.isDisabled('[data-action="listen"]'));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(faults, []);
    console.log("PASS: locker room TV navigation, alerts, links, identities, mediation and narrow layout");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
