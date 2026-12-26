// Disposable careers. Serve the browser build first, see README.
const assert = require("node:assert/strict");
const { findRoster } = require("./paged-roster-helpers.cjs");
const { installFrameProbe, assertFrameRepeat, assertMaterialChange, isRasterRepeat } = require("./frame-repeat-helpers.cjs");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    await installFrameProbe(page);
    const errors = [];
    page.setDefaultTimeout(30000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => {
      errors.push(d.message());
      return d.dismiss();
    });
    const go = (path) => page.goto(base + path);
    const fetchSave = () => page.evaluate(() => RingmasterState.exportPrototypeSave().keys);
    const start = async (mode) => {
      await go("main_menu.html");
      await page.evaluate(
        (mode) =>
          RingmasterState.startCampaign({ brand_name: "Aurora Wrestling", mode, starting_cash: 150000 }),
        mode,
      );
      await go("creation_studio.html");
    };
    await start("booker");
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 960 });
      for (const tab of ["shows", "wrestler"]) {
        await page.click('a[href="#' + tab + '"]');
        await page.waitForSelector("#" + tab);
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          tab + " overflow at " + width,
        );
      }
    }
    await page.click('#photoSets button[value="rush"]');
    assert.equal(await page.inputValue("#style"), "Technician");
    await page.locator("#pressPhoto").evaluate((el) => el.decode());
    assert.match(await page.getAttribute("#pressPhoto", "src"), /figures\/rush.webp$/);
    await page.click("#swapView");
    assert.equal(await page.isVisible("#model"), true);
    assert.equal(await page.inputValue("#frame"), "female");
    await page.waitForSelector('#model[data-scene="3d"]', { timeout: 20000 });
    await page.click("#swapView");
    assert.equal(await page.isVisible("#pressPhoto"), true);
    // Ring wear, hair colour and facial hair show on the ring model. Compare the
    // middle of the chest, the scalp and the jaw on the real render.
    assert.ok(await page.isDisabled("#beard"));
    assert.deepEqual(await page.$$eval("#wear option", (all) => all.map((o) => o.value)), [
      "Singlet",
      "Top and tights",
    ]);
    // Chest: plain cloth above the stripe, and bare skin without it.
    const spots = { chest: [372, 205], hair: [366, 84], jaw: [382, 148] };
    const shown = () => page.waitForSelector('#model[data-scene="3d"]', { timeout: 20000 });
    const hue = (x, y) =>
      page.locator("#model").evaluate(
        (c, [x, y]) => {
          const { data } = c.getContext("2d").getImageData(x - 4, y - 4, 9, 9);
          return [0, 1, 2].map((j) => data.filter((_, i) => i % 4 === j).reduce((a, b) => a + b) / 81);
        },
        [x, y],
      );
    const tint = (id, value) =>
      page.locator(id).evaluate((el, value) => {
        el.value = value;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, value);
    await page.click('#photoSets button[value=""]');
    await page.selectOption("#frame", "male");
    await page.selectOption("#hair", "Crop");
    await tint("#gear", "#2040d0");
    await tint("#hairColour", "#1c1717");
    await shown();
    const [singlet, dark, shaven] = [
      await hue(...spots.chest),
      await hue(...spots.hair),
      await hue(...spots.jaw),
    ];
    assert.ok(singlet[2] > 1.5 * singlet[0], "blue singlet over the chest: " + singlet);
    await page.selectOption("#wear", "Trunks");
    await tint("#hairColour", "#dcd3b3");
    await page.selectOption("#beard", "Full");
    await shown();
    const [bare, fair, beard] = [
      await hue(...spots.chest),
      await hue(...spots.hair),
      await hue(...spots.jaw),
    ];
    assert.ok(bare[0] > 1.3 * bare[2] && bare[0] > 60, "bare chest in trunks: " + bare);
    assert.ok(fair[1] > 1.8 * dark[1], "fair hair: " + dark + " to " + fair);
    assert.ok(Math.abs(beard[1] - shaven[1]) > 12, "beard on the jaw: " + shaven + " to " + beard);
    // A second colour in a print, and the name across the back of the trunks.
    await page.fill("#ringName", "Lux Warden");
    assert.equal(await page.inputValue("#lettering"), "Name");
    await tint("#second", "#f0e020");
    await page.selectOption("#print", "halves");
    await page.selectOption("#lettering", "Plain");
    assert.equal(await page.locator("#badge").isDisabled(), true);
    assert.equal(await page.locator("#letters").isDisabled(), true);
    await page.click("#turnModel");
    await page.getByText("See the front").waitFor();
    await shown();
    const shot = () =>
      page.locator("#model").evaluate((c) => {
        const { data } = c.getContext("2d").getImageData(290, 330, 140, 90);
        return Array.from(data).filter((_, i) => i % 4 < 3);
      });
    const changed = (a, b) => a.filter((v, i) => Math.abs(v - b[i]) > 60).length / a.length;
    const plain = await shot();
    await page.selectOption("#lettering", "Name");
    await shown();
    const named = await shot();
    assert.ok(changed(plain, named) > 0.01, "a name on the back: " + changed(plain, named));
    await page.selectOption("#print", "");
    await shown();
    assert.ok(changed(named, await shot()) > 0.05, "a print in the second colour");
    await page.click("#turnModel");
    await page.selectOption("#frame", "female");
    assert.equal(await page.inputValue("#wear"), "Singlet");
    assert.equal(await page.inputValue("#beard"), "None");
    await page.selectOption("#wear", "Top and tights");
    await page.selectOption("#attire", "Fringe");
    assert.equal(await page.isVisible("#model"), true);
    const before = await fetchSave();
    await page.setInputFiles("#portrait", {
      name: "fake.png",
      mimeType: "image/png",
      buffer: Buffer.from("not image data"),
    });
    await page.getByText(/could not be decoded/).waitFor();
    await page.fill("#ringName", "Lux Warden");
    await page.click("#sign");
    await page.getByText(/belongs to a wrestler/).waitFor();
    assert.deepEqual(await fetchSave(), before);
    await page.fill("#ringName", "Aurora vs. Atlas");
    await page.click("#sign");
    await page.getByText(/match separators/).waitFor();
    assert.deepEqual(await fetchSave(), before);
    await page.fill("#ringName", "Ember Atlas");
    await page.selectOption("#style", "Striker");
    await page.selectOption("#rating", "50");
    await page.setInputFiles("#portrait", "assets/marketing/ringmaster-square-1080.png");
    await page.waitForSelector("#resetPortrait");
    // The performer's immutable ID seeds the move list. Use a repeatable
    // fixture with a standing dropkick and a vertical suplex in this test.
    await page.evaluate(() => {
      const original = crypto.getRandomValues;
      crypto.getRandomValues = function (bytes) {
        if (bytes.length !== 12) return original.call(this, bytes);
        crypto.getRandomValues = original;
        return bytes.fill(0x42);
      };
    });
    await page.click("#sign");
    await page.waitForSelector("#status a");
    const keys = await fetchSave();
    const actor = keys.ringmaster_studio.wrestlers[0];
    assert.equal(actor.frame, "female");
    assert.equal(actor.attire, "Fringe");
    assert.deepEqual([actor.wear, actor.beard, actor.hairColour], ["Top and tights", "None", "#dcd3b3"]);
    assert.equal(actor.photo, undefined, "local upload supersedes the selected set");
    assert.equal(actor.id, "CAW-" + "42".repeat(12));
    assert.match(actor.image, /^data:image\/webp;base64,/);
    assert.equal(keys.ringmaster_roster_state.at(-1).id, actor.id);
    assert.equal(keys.ringmaster_campaign_state.cash, 125000);
    await page.click("#sign");
    await page.getByText(/already in use/).waitFor();
    assert.deepEqual(await fetchSave(), keys);
    await page.click('a[href="#shows"]');
    await page.fill("#showName", "Frost Line");
    await page.selectOption("#slot", "weekly");
    await page.click("#saveShow");
    await page.fill("#showName", "Fire & Ice");
    await page.selectOption("#slot", "week-1");
    await page.setInputFiles("#banner", "assets/world/arenas/stadium.webp");
    await page.waitForSelector("#resetBanner");
    await page.click("#saveShow");
    const saved = await fetchSave();
    assert.match(saved.ringmaster_studio.shows[1].image, /^data:image\/webp;base64,/);
    assert.equal(saved.ringmaster_calendar, before.ringmaster_calendar);
    await assert.rejects(
      page.evaluate(() => {
        const S = RingmasterState,
          save = S.exportPrototypeSave();
        save.keys[S.STORAGE_KEYS.studio].wrestlers[0].image = "data:image/svg+xml,<svg/>";
        S.importPrototypeSave(save);
      }),
      /Invalid Creation Studio/,
    );
    assert.deepEqual(await fetchSave(), saved);
    await page.evaluate(() => {
      const S = RingmasterState,
        payload = S.exportPrototypeSave();
      S.startCampaign({ brand_name: "Fresh", mode: "gm" });
      if (S.studio().shows.length || S.studio().wrestlers.length) throw Error("Studio data leaked");
      S.importPrototypeSave(payload);
    });
    assert.deepEqual(await fetchSave(), saved);
    await go("campaign_dashboard.html");
    assert.equal(await page.innerText("#nextShowName"), "Fire & Ice");
    await go("roster_momentum.html");
    await page.evaluate(async () => {
      const T = RingmasterTalent;
      const imgs = [
        ...RingmasterTalentPhotos.flatMap((id) => [T.portrait(id).sheet, T.fullBody(id)]),
        ...RingmasterState.studioPhotos.flatMap((key) =>
          ["studio", "figures"].map((dir) => "../assets/portraits/" + dir + "/" + key + ".webp"),
        ),
      ];
      await Promise.all(
        imgs.filter(Boolean).map(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          if (img.naturalWidth < 300 || img.naturalHeight < 300) throw Error("Undersized photo " + src);
        }),
      );
    });
    assert.ok(
      await (await findRoster(page, '[data-talent="' + actor.id + '"] .talent-face'))
        .evaluate((el) => el.style.backgroundImage.includes("data:image/webp")),
    );
    await go("booking_board_v2.html");
    await page.click("#clearCard");
    await page.fill("#participants", "Ember Atlas vs. Nova Vale");
    await page.fill("#winner", "Ember Atlas");
    await page.click("#addSegment");
    await page.getByText("Venue and event artwork", { exact: true }).click();
    assert.ok(await page.isDisabled("#venueTier"), "the booked financial venue owns its 3D tier");
    assert.equal(await page.inputValue("#venueTier"), "fieldhouse");
    await page.click("#watchShow");
    await page.waitForSelector("#ringside[open]");
    assert.equal(await page.textContent("#togglePlay"), "Play");
    assert.equal(await page.inputValue("#length"), "tv");
    // The short reel retains its original fixed timestamps and animations.
    await page.selectOption("#length", "short");
    const seek = (t) =>
      page.locator("#timecode").evaluate((el, t) => {
        el.value = t;
        el.dispatchEvent(new Event("input"));
      }, t);
    const picture = () => page.locator("#ringside canvas").evaluate((c) => c.toDataURL().slice(-1100));
    const waitScene = (scene) =>
      page.waitForFunction(
        (scene) => document.querySelector("#ringside canvas")?.dataset.scene === scene,
        scene,
        { timeout: 20000 },
      );
    const requestedArena = () =>
      page.evaluate(() =>
        performance.getEntriesByType("resource").some((e) => e.name.endsWith("/ringside-arena.mjs")),
      );
    const optIn = async () => {
      await page.click("#matchView");
      await page.click("#risk3D");
    };
    await waitScene("cards");
    const decidingPin = page.locator("#chapter option").filter({ hasText: "Deciding pin" });
    const coverStyle = () => page.getAttribute("#ringside canvas", "data-cover-style");
    assert.equal(await decidingPin.count(), 0);
    assert.ok(await page.isHidden("#coverStyle"));
    await seek(5.1);
    assert.equal(await requestedArena(), false);
    assert.equal(await page.isVisible("#angle"), false);
    const beforeChoice = await fetchSave();
    await page.click("#matchView");
    assert.match(await page.innerText("#viewWarning"), /at your own risk/);
    await page.keyboard.press("Escape");
    await page.waitForSelector("#viewWarning", { state: "hidden" });
    assert.equal(await requestedArena(), false);
    assert.equal(await page.inputValue("#timecode"), "5.1");
    await optIn();
    await waitScene("3d");
    assert.ok(await page.isVisible("#coverStyle"));
    assert.equal(await page.inputValue("#coverStyle"), "auto");
    for (const [width, height] of [
      [390, 844],
      [640, 360],
      [1280, 720],
      [1440, 960],
    ]) {
      await page.setViewportSize({ width, height });
      assert.ok(
        await page
          .locator("#ringside")
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1),
        "3D controls overflow at " + width,
      );
    }
    await page.selectOption("#coverStyle", "press");
    await page.click("#matchView");
    await waitScene("cards");
    assert.ok(await page.isHidden("#coverStyle"));
    assert.equal(await coverStyle(), null);
    assert.equal(await page.inputValue("#coverStyle"), "auto");
    assert.equal(await decidingPin.count(), 0);
    assert.equal(await page.inputValue("#timecode"), "5.1");
    await page.click("#matchView");
    await page.click('#viewWarning button[value="cards"]');
    assert.equal(await page.textContent("#matchView"), "Try 3D");
    assert.deepEqual(await fetchSave(), beforeChoice);
    await seek(0);
    await optIn();
    await waitScene("3d");
    const first = await picture();
    await page.click("#togglePlay");
    await page.waitForFunction(() => Number(document.querySelector("#timecode").value) > 0.15);
    await page.click("#togglePlay");
    await seek(5.1);
    assert.notEqual(await picture(), first);
    const camera = () => page.getAttribute("#ringside canvas", "data-camera");
    assert.equal(await camera(), "ring");
    // Compare only the centre of the ring, excluding portraits and the score strip.
    const action = () =>
      page.locator("#ringside canvas").evaluate((c) => {
        const pixels = c.getContext("2d").getImageData(400, 160, 480, 360).data;
        let light = 0;
        for (let i = 0; i < pixels.length; i += 64) light += pixels[i];
        return light;
      });
    const compareAction = (key, fresh = false) =>
      page.locator("#ringside canvas").evaluate((c, {key, fresh}) => {
        const data = c.getContext("2d").getImageData(400, 160, 480, 360).data;
        const { scene, action, shot, camera, belt, wear } = c.dataset;
        const meta = {scene, action, shot, camera, belt, wear, time: document.querySelector("#timecode").value,
          caption: document.querySelector(".rm-announcement").textContent};
        return window.__frameProbe(key, data, meta, fresh, 480, c);
      }, {key, fresh});
    const strike = await action();
    await compareAction("strike", true);
    await seek(7.2);
    assert.equal(await camera(), "ring");
    assert.notEqual(await action(), strike);
    await seek(5.1);
    assertFrameRepeat(await compareAction("strike"), "same strike frame");
    assert.equal(await action(), strike);
    assert.equal(await page.getAttribute("#ringside canvas", "data-venue-tier"), "fieldhouse");
    assert.equal(await page.getAttribute("#ringside canvas", "data-crowd"), "724");
    assert.ok(Number(await page.getAttribute("#ringside canvas", "data-detailed")) >= 2);
    assert.ok(await page.isDisabled('#chapter option[value="replay"]'));
    assert.equal(await page.getAttribute("#ringside canvas", "data-shot"), "lock");
    const beforeDrill = await fetchSave();
    await page.selectOption("#chapter", "practice");
    await page.waitForSelector('#ringside canvas[data-action="practice"]');
    const solo = await page.locator("#ringside canvas").evaluate((c) => ({ ...c.dataset }));
    assert.equal(solo.detailed, solo.quality === "half" ? "0" : "1");
    assert.ok(await page.isHidden("#timecode"));
    assert.ok(await page.isHidden("#chapter"));
    const actorName = async () => (await page.getAttribute("#ringside canvas", "aria-label")).split(" · ")[0];
    const firstName = await actorName();
    await page.click("#switchActor");
    await page.click("#practiceFatigue");
    await page.click("#drill");
    await page.waitForSelector('#ringside canvas[data-gait="Tired walk"]', { timeout: 60000 });
    assert.notEqual(await actorName(), firstName);
    await page.keyboard.down("KeyQ");
    await page.waitForSelector('#ringside canvas[data-gait="Turning"]');
    await page.keyboard.up("KeyQ");
    assert.equal(await page.textContent("#drill"), "Run drill");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#chapter");
    assert.equal(await page.inputValue("#timecode"), "5.1");
    assertFrameRepeat(await compareAction("strike"), "same strike frame");
    assert.equal(await action(), strike);
    // A simulated standard controller owns navigation only during practice.
    await page.evaluate(() => {
      const pad = (window.testPad = { axes: [0, 0, 0, 0], buttons: [], connected: true });
      Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [pad] });
      dispatchEvent(new Event("gamepadconnected"));
    });
    await page.selectOption("#chapter", "practice");
    await page.waitForSelector('#ringside canvas[data-action="practice"]');
    await page.evaluate(() => {
      window.testPad.axes[1] = 1;
      window.testPad.buttons[7] = { pressed: true, value: 1 };
    });
    await page.waitForSelector('#ringside canvas[data-gait="Running"]', { timeout: 60000 });
    await page.evaluate(() => {
      window.testPad.axes[1] = 0;
      window.testPad.buttons[7] = null;
      window.testPad.buttons[1] = { pressed: true };
    });
    await page.waitForSelector("#chapter");
    await page.evaluate(() => {
      delete navigator.getGamepads;
      delete window.testPad;
    });
    assert.equal(await page.inputValue("#timecode"), "5.1");
    assert.deepEqual(await fetchSave(), beforeDrill);
    await page.selectOption("#angle", "arena");
    assert.equal(await page.getAttribute("#ringside canvas", "data-detailed"), "0");
    assert.notEqual(await action(), strike);
    // House lights down. From the fixed wide camera the ring and the video
    // wall carry the picture. The stands on both sides sit well below them,
    // but not so far that the crowd is lost.
    const level = (...box) =>
      page.locator("#ringside canvas").evaluate((c, box) => {
        const { data } = c.getContext("2d").getImageData(...box);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4)
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        return sum / (data.length / 4) / 255;
      }, box);
    const mat = await level(500, 572, 230, 24),
      wall = await level(650, 220, 200, 80);
    assert.ok(mat > 0.3, "ring canvas " + mat);
    for (const box of [
      [60, 340, 300, 180],
      [960, 340, 280, 180],
    ]) {
      const seats = await level(...box);
      assert.ok(mat > 3.8 * seats && mat < 7 * seats, "ring " + mat + " against stands " + seats);
      assert.ok(wall > 3 * seats, "video wall " + wall + " against stands " + seats);
    }
    await page.selectOption("#angle", "overhead");
    const above = await action();
    await page.selectOption("#angle", "orbit");
    assert.notEqual(await action(), above);
    const rotated = await action();
    await page.press("#ringside canvas", "ArrowLeft");
    assert.notEqual(await action(), rotated);
    assert.equal(await page.inputValue("#timecode"), "5.1");
    await page.selectOption("#angle", "mat");
    await page.selectOption("#chapter", "10.05");
    assert.equal(await page.inputValue("#timecode"), "10.05");
    await page.press("#timecode", "ArrowRight");
    assert.equal(await page.inputValue("#timecode"), "10.08");
    await page.selectOption("#angle", "hard");
    await page.selectOption("#speed", ".25");
    assert.equal(await decidingPin.count(), 1);
    await page.selectOption("#chapter", await decidingPin.getAttribute("value"));
    assert.equal(await page.inputValue("#timecode"), "19.95");
    await page.selectOption("#chapter", "20.62");
    assert.equal(await page.inputValue("#timecode"), "20.62");
    await seek(22.04);
    assert.match(await page.textContent(".rm-announcement"), /TWO/);
    const auto = await coverStyle();
    assert.ok(["press", "hook"].includes(auto));
    const automaticCover = await action();
    await compareAction("automatic-cover", true);
    // Inspect the first frame and leave in the same task, before autoplay
    // can advance the half-speed clock even on a fast GPU.
    const replay = await page.evaluate(() => {
      const select = document.querySelector("#chapter");
      select.value = "replay";
      select.dispatchEvent(new Event("change"));
      const state = [
        document.querySelector("#angle").value,
        document.querySelector("#speed").value,
        document.querySelector("#togglePlay").textContent,
        document.querySelector("#timecode").disabled,
        document.querySelector("#ringside canvas").dataset.shot,
      ];
      document.querySelector("#togglePlay").click();
      return state;
    });
    assert.deepEqual(replay, ["impact", ".5", "Back", true, "landing"]);
    assert.equal(await page.inputValue("#timecode"), "22.04");
    assert.equal(await page.inputValue("#angle"), "hard");
    assert.equal(await page.inputValue("#speed"), ".25");
    assert.equal(await page.textContent("#togglePlay"), "Play");
    assertFrameRepeat(await compareAction("automatic-cover"), "same automatic cover");
    assert.equal(await action(), automaticCover);
    assert.deepEqual(await fetchSave(), beforeChoice);
    const alternate = auto === "press" ? "hook" : "press";
    await page.selectOption("#coverStyle", alternate);
    assert.equal(await coverStyle(), alternate);
    assert.notEqual(await action(), automaticCover);
    assertMaterialChange(await compareAction("automatic-cover"), "alternate cover pose");
    assert.equal(await page.inputValue("#timecode"), "22.04");
    assert.match(await page.textContent(".rm-announcement"), /TWO/);
    await page.selectOption("#coverStyle", "auto");
    assertFrameRepeat(await compareAction("automatic-cover"), "same automatic cover");
    assert.equal(await action(), automaticCover);
    assert.deepEqual(await fetchSave(), beforeChoice);
    await page.selectOption("#angle", "broadcast");
    const beforeFull = await fetchSave();
    await page.selectOption("#length", "full");
    assert.ok(Number(await page.getAttribute("#timecode", "max")) > 60);
    await seek(3);
    assert.equal(await page.getAttribute("#ringside canvas", "data-action"), "entrance");
    const moments = page.locator('#chapter optgroup[label="Key moments"] option');
    assert.equal(await decidingPin.count(), 1);
    const pin = await moments.filter({ hasText: "Deciding pin" }).getAttribute("value");
    await page.selectOption("#chapter", pin);
    assert.ok(Math.abs(Number(await page.inputValue("#timecode")) - Number(pin)) < 0.01);
    await seek(Number(pin) + 2.09);
    assert.match(await page.textContent(".rm-announcement"), /TWO/);
    const drop = await moments.filter({ hasText: "Standing dropkick" }).first().getAttribute("value");
    await page.selectOption("#chapter", drop);
    await seek(Number(drop) + 3.5);
    assert.equal(await page.getAttribute("#ringside canvas", "data-action"), "dropkick");
    const attempt = await moments.filter({ hasText: "Pin attempt" }).getAttribute("value");
    await page.selectOption("#chapter", attempt);
    await seek(Number(attempt) + 4.81);
    assert.equal(await page.getAttribute("#ringside canvas", "data-action"), "cover");
    assert.match(await page.textContent(".rm-announcement"), /Two/);
    await page.selectOption("#coverStyle", "press");
    assert.equal(await coverStyle(), "press");
    await seek(Number(attempt) + 5.86);
    assert.match(await page.textContent(".rm-announcement"), /Kickout/);
    const chapter = await page
      .locator("#chapter option")
      .filter({ hasText: "Vertical suplex" })
      .first()
      .getAttribute("value");
    await page.selectOption("#chapter", chapter);
    await seek(Number(chapter) + 2);
    assert.equal(await page.getAttribute("#ringside canvas", "data-action"), "suplex");
    const lift = await action();
    await compareAction("lift", true);
    await seek(Number(chapter) + 4);
    assert.notEqual(await action(), lift);
    await seek(Number(chapter) + 2);
    assertFrameRepeat(await compareAction("lift"), "same lift frame");
    assert.equal(await action(), lift);
    // The landing switch redraws a fall and nothing else: same moment, same
    // caption, same save. During the lift both versions are one picture.
    const landings = () => page.getAttribute("#ringside canvas", "data-landings");
    const caption = () => page.textContent(".rm-announcement");
    const redrawn = [];
    for (const offset of [2, 4.1, 4.5, 4.9]) {
      await seek(Number(chapter) + offset);
      assert.equal(await landings(), "physics");
      await compareAction("physics", true);
      const physics = await action(), words = await caption(),
        clock = await page.inputValue("#timecode");
      await page.selectOption("#chapter", "landings");
      assert.equal(await landings(), "scripted");
      assert.equal(await page.inputValue("#chapter"), "");
      const scripted = await compareAction("physics");
      if (offset === 2) {
        assertFrameRepeat(scripted, "lift unchanged when landing mode changes");
        assert.equal(await action(),physics);
        redrawn.push(false);
      } else {
        // Different landing motion must produce a meaningful change to the frame.
        const changed = !isRasterRepeat(scripted.diff);
        if (changed) assertMaterialChange(scripted, "scripted vs physics landing");
        redrawn.push(changed);
      }
      assert.equal(await caption(), words);
      assert.equal(await page.inputValue("#timecode"), clock);
      await page.selectOption("#chapter", "landings");
      assert.equal(await landings(), "physics");
      assertFrameRepeat(await compareAction("physics"), "physics landing restore");
      assert.equal(await action(),physics);
    }
    assert.equal(redrawn[0], false, "the lift belongs to the script");
    assert.ok(redrawn.includes(true), "the landing switch does nothing");
    await page.click("#finish");
    assert.match(await page.textContent(".rm-announcement"), /Ember Atlas wins/);
    assert.deepEqual(await fetchSave(), beforeFull);
    await page.selectOption("#length", "short");
    assert.equal(await decidingPin.count(), 1);
    assert.equal(await page.getAttribute("#timecode", "max"), "27");
    await page.click("#finish");
    assert.match(await page.textContent(".rm-announcement"), /Ember Atlas wins/);
    await page.click("#returnReport");
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    assert.equal(await page.innerText("#nextShowName"), "Frost Line");
    const after = await fetchSave(),
      record = after.ringmaster_show_history[0];
    assert.equal(record.showDesign, saved.ringmaster_studio.shows[1].id);
    assert.equal(record.card[0].winnerId, actor.id);
    assert.equal(record.card[0].startFatigue.length, 2);
    assert.equal(after.ringmaster_locker.records[actor.id].wins, 1);
    assert.ok(!JSON.stringify(record).includes("data:image"));
    await go("show_history.html");
    await page.click("a[href*='view=last']");
    await page.click("#playMatches");
    await waitScene("cards");
    assert.equal(await requestedArena(), false);
    await page.click("#finish");
    assert.match(await page.textContent(".rm-announcement"), /Ember Atlas wins/);
    assert.match(await page.locator("#ringside").getAttribute("aria-label"), /Fire & Ice/);
    assert.deepEqual(await fetchSave(), after);
    await page.click("#returnReport");
    await start("gm");
    await page.fill("#ringName", "Sol Tormenta");
    assert.equal(await page.getAttribute('button[value="tempest"]', "aria-pressed"), "true");
    await page.click("#sign");
    await page.waitForSelector("#status a");
    await go("booking_board_v2.html");
    await page.click("#clearCard");
    await page.fill("#participants", "Sol Tormenta vs. L. Cross");
    await page.click("#addSegment");
    await page.click("#watchShow");
    await page.waitForSelector("#ringside[open]");
    const frozen = await fetchSave();
    assert.equal(frozen.ringmaster_studio.wrestlers[0].photo, "tempest");
    await page.waitForFunction(() =>
      performance.getEntriesByType("resource").some((e) => e.name.endsWith("/figures/tempest.webp")),
    );
    assert.equal(frozen.ringmaster_broadcast_lock.week, 1);
    assert.equal(frozen.ringmaster_booking_card[0].winner, "—");
    await page.click("#finish");
    const outcome = await page.textContent(".rm-announcement");
    // On a machine with no WebGL2 the same GM broadcast must still be watchable.
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
        return kind === "webgl2" ? null : original.call(this, kind, ...options);
      };
    });
    await page.reload();
    await waitScene("cards");
    assert.equal(await requestedArena(), false);
    await optIn();
    await page.waitForSelector("#viewStatus:not([hidden])");
    await waitScene("cards");
    assert.equal(await page.isDisabled("#angle"), true);
    assert.equal(await page.isDisabled("#coverStyle"), true);
    assert.equal(await decidingPin.count(), 0);
    await page.selectOption("#length", "full");
    await seek(9.2);
    assert.equal(await camera(), "cards");
    await seek(6.2);
    assert.equal(await camera(), "cards");
    await page.click("#finish");
    assert.equal(await page.textContent(".rm-announcement"), outcome);
    assert.deepEqual(await fetchSave(), frozen);
    await page.click("#returnReport");
    await page.click("#advanceWeek");
    await page.waitForURL("**/campaign_dashboard.html");
    const history = (await fetchSave()).ringmaster_show_history;
    assert.equal(history.length, 1);
    assert.ok(outcome.includes(history[0].card[0].winner + " wins"));
    await go("creation_studio.html");
    assert.equal(await page.isDisabled('button[value="tempest"]'), true);
    await go("locker_room.html#backstage/" + frozen.ringmaster_studio.wrestlers[0].id);
    await page.locator(".profile-head img").evaluate((el) => el.decode());
    assert.match(await page.getAttribute(".profile-head img", "src"), /figures\/tempest.webp$/);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: both studio tabs at three widths, upload handling, signings, show slots, save isolation, camera, orbit, motion chapters, 3D, fallback, replay and locked GM results.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
