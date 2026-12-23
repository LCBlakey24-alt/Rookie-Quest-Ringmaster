// Rendered check of the hired video wall and the entrance haze in the real arena. No career is
// opened or saved. Serve the browser build first, see README.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.setDefaultTimeout(90000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => /THREE.*error|shader/i.test(m.text()) && errors.push(m.text()));
    await page.goto(base + "main_menu.html");
    const seen = await page.evaluate(async () => {
      const at = (file) => new URL(file, location.href).href;
      const T = await import(at("vendor/three/three.module.min.js"));
      const { venue } = await import(at("js/ringside-venue.mjs"));
      const { broadcastFocus } = await import(at("js/ringside-focus.mjs"));
      const { openingEntrance, wideEntrance } = await import(at("js/ringside-stagefx.mjs"));
      const canvas = document.createElement("canvas");
      const renderer = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
      renderer.setSize(1280, 720, false);
      const scene = new T.Scene();
      const items = ["main-screen", "side-banners", "over-ring"].map((id) => ({ id, mode: "hire" }));
      const house = venue(
        scene,
        {
          name: "Test Night",
          week: 7,
          colour: "#d4af37",
          venueTier: "arena",
          productionModules: { version: 1, venueTier: "arena", week: 7, items },
        },
        true,
      );
      const member = (name, gear) => ({ name, look: { gear, style: "Striker" } });
      const match = { teams: [[member("Ada Red", "#d01818")], [member("Ben Teal", "#10b0a0")]], winner: 0 };
      (await house.load(match))();
      const camera = new T.PerspectiveCamera(36, 1280 / 720, 0.075, 66);
      const { from, aim } = openingEntrance(1, 0, false, house.screenTop);
      camera.position.set(...from);
      camera.lookAt(...aim);
      camera.updateMatrixWorld();
      const wall = scene.getObjectByName("Main screen");
      const rig = scene.getObjectByName("Over-ring lighting frame");
      const shoot = broadcastFocus(renderer, scene);
      const gl = renderer.getContext();
      // A grid over the wall, as [red, green, blue] at each point.
      const { width, height } = wall.geometry.parameters;
      const spots = [];
      for (let row = 0; row < 14; row++)
        for (let col = 0; col < 24; col++) {
          const p = new T.Vector3(
            ((col + 0.5) / 24 - 0.5) * width * 0.96,
            wall.position.y + ((row + 0.5) / 14 - 0.5) * height * 0.94,
            wall.position.z,
          ).project(camera);
          spots.push([Math.round((p.x * 0.5 + 0.5) * 1280), Math.round((p.y * 0.5 + 0.5) * 720)]);
        }
      const pixels = new Uint8Array(1280 * 720 * 4);
      const picture = (screens, beams = true) => {
        house.animate(3, 0.5, {}, { colour: null, wash: 0, haze: 0, pyro: null, aim: null }, screens);
        rig.visible = beams;
        shoot(camera, camera.position.distanceTo(wall.position), 1280, 0, null);
        gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return spots.map(([x, y]) => Array.from(pixels.slice((y * 1280 + x) * 4, (y * 1280 + x) * 4 + 3)));
      };
      const cue = (team, weight, sweep = 0) => ({ team, weight, sweep });
      // The light the haze alone adds down the ramp, along three lines.
      const { ramp, rampHeight } = await import(at("js/ringside-footwork.mjs"));
      const hazeOnRamp = () => {
        const shot = wideEntrance(-10.5, rampHeight(-10.5));
        camera.position.set(...shot.from);
        camera.lookAt(...shot.aim);
        camera.updateMatrixWorld();
        const lines = [-1, 0, 1].map((x) => {
          const rows = new Map();
          for (let z = ramp.edge + 0.2; z < ramp.end - 1; z += 0.005) {
            const p = new T.Vector3(x, rampHeight(z), z).project(camera);
            if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
            const y = Math.round((p.y * 0.5 + 0.5) * 720);
            rows.set(y, (y * 1280 + Math.round((p.x * 0.5 + 0.5) * 1280)) * 4);
          }
          return [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, i]) => i);
        });
        const read = (haze) => {
          house.animate(3, 0.5, {}, { colour: [1, 0.2, 0.3], wash: 1, haze, pyro: null, aim: null }, null);
          for (const o of scene.children) if (o.name === "Haze") o.visible = haze > 0;
          shoot(camera, 15, 1280, 0, new T.Vector4(0, -10.5, 1.3, 1));
          gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          return lines.map((line) => line.map((i) => pixels[i]));
        };
        const clear = read(0),
          hazy = read(1);
        return hazy.map((line, k) => line.map((n, i) => n - clear[k][i]));
      };
      return {
        event: picture(null),
        plain: picture(null, false),
        red: picture(cue(0, 1)),
        redPlain: picture(cue(0, 1), false),
        teal: picture(cue(1, 1)),
        wipe: picture(cue(0, 0.5, 0.05), false),
        fade: picture(cue(0, 0.5), false),
        again: picture(null),
        haze: hazeOnRamp(),
      };
    });
    const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mean = (list, of) => list.reduce((sum, p) => sum + of(p), 0) / list.length;
    // Beams cross in front of the wall. They may only ever add light: a dark
    // patch means the wall lost its self-lit mark and dimmed with the house.
    for (const [lit, plain, name] of [
      [seen.event, seen.plain, "event art"],
      [seen.red, seen.redPlain, "entrance art"],
    ]) {
      const crossed = lit.filter((p, i) => light(p) > light(plain[i]) + 4).length;
      assert.ok(crossed > 20, `beams cross the ${name} at ${crossed} points`);
      lit.forEach((p, i) => assert.ok(light(p) > light(plain[i]) - 3, `${name} darkened at point ${i}`));
    }
    assert.ok(mean(seen.plain, light) > 40, "the wall is lit in the dark hall");
    // Each wrestler's colour, and never the other's.
    assert.ok(mean(seen.redPlain, ([r, g]) => r - g) > 25, "red entrance");
    assert.ok(mean(seen.teal, ([r, g]) => g - r) > 25, "teal entrance");
    // Halfway through a wipe the left is the wrestler's and the right is still
    // the event's. A fade, used after the bell and with reduced motion, is the
    // same mix across the whole wall.
    const near = (a, b) => Math.max(...a.map((n, k) => Math.abs(n - b[k]))) <= 3;
    const column = (i) => i % 24;
    seen.wipe.forEach((p, i) => {
      if (column(i) < 4)
        assert.ok(near(p, seen.redPlain[i]) || light(p) > light(seen.redPlain[i]), "wiped in");
      if (column(i) > 20) assert.ok(near(p, seen.plain[i]), "not reached yet");
    });
    for (const pick of [0, 11, 23]) {
      const part = (list) =>
        mean(
          list.filter((_, i) => column(i) === pick),
          light,
        );
      const [low, high] = [part(seen.plain), part(seen.redPlain)].sort((a, b) => a - b);
      assert.ok(part(seen.fade) > low - 4 && part(seen.fade) < high + 4, "an even fade at column " + pick);
    }
    assert.ok(!seen.fade.every((p, i) => near(p, seen.plain[i])), "the fade has begun everywhere");
    assert.deepEqual(seen.again, seen.event, "a seek back gives the same pixels");
    // Haze lies over the ramp without a hard line where a puff meets the slope.
    for (const line of seen.haze) {
      assert.ok(line.length > 150, `${line.length} rows of ramp`);
      assert.ok(Math.max(...line) > 8, "haze is lit over the ramp");
      const jumps = line.slice(2).map((n, i) => Math.abs(n - line[i]));
      assert.ok(Math.max(...jumps) <= 4, `the haze steps by ${Math.max(...jumps)} levels across the ramp`);
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS: video wall stays lit behind crossing beams, shows each wrestler, wipes, fades and seeks. Haze meets the ramp softly.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
