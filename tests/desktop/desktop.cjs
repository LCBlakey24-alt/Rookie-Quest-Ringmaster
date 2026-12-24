// The desktop game, driven as a player would: a career from the menu, a week booked and run with its 3D
// match, quit, and come back to it. Needs `npm install` in desktop/ first. RINGMASTER_APP can point at a
// finished build instead. On a machine with no screen, run it under xvfb-run.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { _electron } = require("playwright");
const desktop = path.join(__dirname, "../../desktop"),
  shots = process.env.DESKTOP_SCREENSHOTS;

(async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ringmaster-desktop-")),
    file = path.join(home, "saves", "career.json"),
    values = () => JSON.parse(fs.readFileSync(file, "utf8")).values;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const faults = [];
  const open = async (...more) => {
    const flags = [`--saves-in=${home}`, "--windowed", ...more];
    // No graphics card: draw the 3D in software.
    if (process.platform === "linux" && !fs.existsSync("/dev/dri"))
      flags.push("--use-angle=swiftshader", "--enable-unsafe-swiftshader");
    if (process.getuid?.() === 0) flags.unshift("--no-sandbox");
    const app = await _electron.launch(
      process.env.RINGMASTER_APP
        ? { executablePath: process.env.RINGMASTER_APP, args: flags }
        : { executablePath: require(path.join(desktop, "node_modules/electron")), args: [desktop, ...flags] },
    );
    app.process().stderr.on("data", (text) => /^missing /m.test(text) && faults.push(String(text).trim()));
    const page = await app.firstWindow();
    page.on("pageerror", (error) => faults.push(error.message));
    page.on("dialog", (dialog) => dialog.accept());
    page.setDefaultTimeout(40000);
    await page.waitForLoadState();
    return { app, page };
  };
  const go = (page, name) => page.goto("game://ringmaster/ui/" + name);
  try {
    let { app, page } = await open();
    assert.equal(page.url(), "game://ringmaster/ui/main_menu.html");
    assert.equal(await page.isVisible("#quitGame"), true);
    if (shots) await page.screenshot({ path: `${shots}/menu.png` });

    // A page of the game has no way to the machine or to the network.
    assert.deepEqual(
      await page.evaluate(() => [typeof require, typeof process, Object.keys(RingmasterDesktop)]),
      ["undefined", "undefined", ["quit", "fullScreen", "showSaves"]],
    );
    assert.equal(
      await page.evaluate(() =>
        fetch("https://example.com").then(
          () => "reached",
          () => "blocked",
        ),
      ),
      "blocked",
    );
    assert.equal(await page.evaluate(() => fetch("/package.json").then((r) => r.status)), 404);
    faults.length = 0;

    // A new career is on the disk without being asked for.
    await page.evaluate(() =>
      RingmasterState.startCampaign({ brand_name: "Northstar", mode: "booker", starting_cash: 150000 }),
    );
    await page.waitForFunction(() => new Promise((done) => setTimeout(() => done(true), 600)));
    assert.equal(JSON.parse(values().ringmaster_brand_profile).brand_name, "Northstar");

    // A week: book a match, watch it in 3D, settle the show.
    await go(page, "booking_board_v2.html");
    await page.click('[data-edit="1"]');
    await page.click("#addSegment");
    await page.click("#runShow");
    await page.waitForSelector("#playMatches");
    await page.click("#playMatches");
    await page.selectOption("#length", "full");
    await page.click("#matchView");
    await page.click("#risk3D");
    await page.waitForSelector('#ringside canvas[data-scene="3d"]');
    if (shots) {
      await page.locator("#timecode").evaluate((el) => {
        el.value = 26;
        el.dispatchEvent(new Event("input"));
      });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${shots}/match.png` });
    }
    await page.click("#returnReport");
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    if (shots) await page.screenshot({ path: `${shots}/dashboard.png` });

    // Every page opens, with everything it asks for.
    for (const name of fs.readdirSync(path.join(desktop, "../ui")).filter((f) => f.endsWith(".html")))
      if (!/^(brand_assets|ragdoll_viewer)\./.test(name)) {
        await go(page, name);
        await page.waitForTimeout(120);
      }
    assert.deepEqual(faults, []);

    // Quit at once after a change: nothing is lost, even without the pause that groups writes.
    await go(page, "main_menu.html");
    const kept = await page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
    assert.equal(kept.ringmaster_show_history.length, 1);
    const closed = app.waitForEvent("close");
    await page.evaluate(() => {
      localStorage.setItem("ringmaster_settings", '{"tvMode":true}');
      document.getElementById("quitGame").click();
    });
    await closed;
    assert.equal(values().ringmaster_settings, '{"tvMode":true}');

    // The file is what counts: the browser's own copy is thrown away, as on another computer.
    for (const name of fs.readdirSync(home))
      if (name !== "saves") fs.rmSync(path.join(home, name), { recursive: true });
    ({ app, page } = await open());
    assert.deepEqual(await page.evaluate(() => RingmasterState.exportPrototypeSave().keys), kept);
    assert.match(await page.textContent("#continueCareer"), /Continue/);
    assert.equal(await page.evaluate(() => document.body.classList.contains("tv-mode")), true);
    await page.evaluate(() => localStorage.setItem("ringmaster_settings", "{}"));
    await page.waitForTimeout(500);
    // A crash, not a quit.
    app.process().kill("SIGKILL");
    await new Promise((done) => setTimeout(done, 500));
    assert.equal(values().ringmaster_settings, "{}");
    assert.deepEqual(faults, []);
    console.log(
      "ok desktop game: menu, no network, a week with a 3D match, every page, quit, save file, return, crash",
    );
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
