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
    await page.addScriptTag({ url: base + "js/motion.js" });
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
      const items = ["main-screen", "side-banners", "over-ring", "led-barricade"].map((id) => ({
        id,
        mode: "hire",
      }));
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
      const event = { under: { card: "title", s: 3 }, over: null, weight: 0 };
      const picture = (reel, beams = true) => {
        house.animate(3, 0.5, {}, { colour: null, wash: 0, haze: 0, pyro: null, aim: null }, reel ?? event);
        rig.visible = beams;
        shoot(camera, camera.position.distanceTo(wall.position), 1280, 0, null);
        gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return spots.map(([x, y]) => Array.from(pixels.slice((y * 1280 + x) * 4, (y * 1280 + x) * 4 + 3)));
      };
      const cue = (team, weight, card = "package") => ({
        under: event.under,
        over: { card, team, s: 5 },
        weight,
      });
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
      // The barricade from inside the ring, by the colour of its brightest part.
      const barricade = (reel) => {
        house.animate(3, 0.5, {}, { colour: null, wash: 0, haze: 0, pyro: null, aim: null }, reel);
        camera.position.set(0, 1.6, 0);
        camera.lookAt(3.6, -0.5, 3.6);
        camera.updateMatrixWorld();
        shoot(camera, 5, 1280, 0, null);
        gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const sum = [0, 0, 0];
        let lit = 0;
        for (let i = 0; i < pixels.length; i += 16) {
          if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 120) continue;
          lit++;
          for (let k = 0; k < 3; k++) sum[k] += pixels[i + k];
        }
        return { lit, colour: sum.map((n) => n / Math.max(1, lit)) };
      };
      const round = [event, cue(0, 1), cue(1, 1)].map(barricade);
      camera.position.set(...from);
      camera.lookAt(...aim);
      camera.updateMatrixWorld();
      return {
        round,
        event: picture(null),
        plain: picture(null, false),
        red: picture(cue(0, 1)),
        redPlain: picture(cue(0, 1), false),
        teal: picture(cue(1, 1)),
        wipe: picture(cue(0, 0.5), false),
        won: picture(cue(0, 1, "winner"), false),
        fade: picture(cue(0, 0.5, "winner"), false),
        again: picture(null),
        haze: hazeOnRamp(),
      };
    });
    // Everything the screens ever play, painted at the feed's own rate and
    // measured a quarter of the picture at a time. Public guidance on flashing
    // light counts a swing of a tenth of full brightness and back as a flash,
    // and allows three in a second. Nothing here may pass half of that.
    const steady = await page.evaluate(async () => {
      const at = (file) => new URL(file, location.href).href;
      const { graphics, designs } = await import(at("js/show-graphics.mjs"));
      const { pictures } = await import(at("js/wrestler-reels.mjs"));
      const { programme } = await import(at("js/show-reel.mjs"));
      const { shapes, rate } = await import(at("js/ringside-video.mjs"));
      const linear = Array.from({ length: 256 }, (_, i) =>
        i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4,
      );
      const member = (name, gear, accent) => ({ name, uid: name, look: { gear, accent, style: "Striker" } });
      const cast = [
        member("Ada Redgrave", "#d01818", "#ffffff"),
        member("Ben Teal", "#f2f2f2", "#111111"),
        member("Cy Gold", "#101010", "#d4af37"),
      ];
      const night = {
        name: "Friday Night Collision",
        colour: "#d4af37",
        ringSponsor: { name: "Ironjaw Tools", colour: "#b3261e" },
      };
      const swings = {},
        moved = {};
      // Every picture and every background, for wrestlers in the two colours furthest
      // apart, with a pale figure on it. Nobody's own reel is as hard on the eyes.
      const opens = pictures.filter((name) => /^(arrive|crest|curtain)$/.test(name)),
        ends = pictures.filter((name) => /^(stand|halo|poster)$/.test(name)),
        rest = pictures.filter((name) => !opens.includes(name) && !ends.includes(name));
      const pale = document.createElement("canvas");
      pale.width = 400;
      pale.height = 512;
      const p = pale.getContext("2d");
      p.fillStyle = "#f3d2b8";
      p.fillRect(150, 30, 100, 130);
      p.fillRect(40, 160, 320, 352);
      const shots = { hero: pale, flex: pale, side: pale, close: pale };
      const schemes = [
        ["#101014", "#f4f1ea"],
        ["#c8102e", "#f4f1ea"],
        ["#d9ae4f", "#101014"],
        ["#14306e", "#f4f1ea"],
      ];
      const shown = new Set();
      const hard = designs.map((design, i) => {
        const [gear, second] = schemes[i % schemes.length];
        const m = {
          teams: [[{ name: "Ada Redgrave", uid: "x" + i, look: { gear, second, badge: "star" } }]],
          winner: 0,
        };
        const reel = [
          opens[i % 3],
          ...[0, 1, 2, 3, 4].map((k) => rest[(i * 5 + k) % rest.length]),
          ends[i % 3],
        ];
        reel.forEach((name) => shown.add(name));
        return { m, design, reel };
      });
      // The most turns up or down in any one second, in any quarter of the picture.
      const worst = (shape, seen) => {
        for (let q = 0; q < 4; q++) {
          const turns = [];
          let low = seen[0][q],
            top = low,
            way = 0;
          seen.forEach((now, k) => {
            low = Math.min(low, now[q]);
            top = Math.max(top, now[q]);
            if (way <= 0 && now[q] - low >= 0.1) {
              turns.push(k);
              way = 1;
              top = now[q];
            } else if (way >= 0 && top - now[q] >= 0.1) {
              turns.push(k);
              way = -1;
              low = now[q];
            }
          });
          for (const k of turns)
            swings[shape] = Math.max(swings[shape], turns.filter((n) => n >= k && n < k + rate).length);
        }
      };
      for (const [shape, [wide, high]] of Object.entries(shapes)) {
        const w = wide / 4,
          h = high / 4;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const c = canvas.getContext("2d", { willReadFrequently: true });
        const quarters = () => {
          const { data } = c.getImageData(0, 0, w, h);
          const sum = [0, 0, 0, 0],
            count = [0, 0, 0, 0];
          for (let y = 0; y < h; y += 2)
            for (let x = 0; x < w; x += 2) {
              const q = (x < w / 2 ? 0 : 1) + (y < h / 2 ? 0 : 2),
                i = (y * w + x) * 4;
              sum[q] +=
                0.2126 * linear[data[i]] + 0.7152 * linear[data[i + 1]] + 0.0722 * linear[data[i + 2]];
              count[q]++;
            }
          return sum.map((n, q) => n / count[q]);
        };
        swings[shape] = moved[shape] = 0;
        for (let i = 0; i < cast.length; i++) {
          const m = { teams: [[cast[i]], [cast[(i + 1) % 3]]], winner: 0, label: "Singles" };
          const parts = [
            [0, 7, (s) => ({ beat: { walk: 0, length: 7 }, u: s / 7, time: 1.5 + s })],
            [15.5, 62, (s) => ({ beat: { key: "suplex" }, u: 0.5, time: s })],
          ];
          const art = graphics(night, m, { motion: true });
          for (const [from, to, sample] of parts) {
            const seen = [];
            for (let s = from; s < to; s += 1 / rate) {
              art.draw(c, w, h, programme(m, sample(s), s, { bell: 23, sponsor: true }));
              seen.push(quarters());
            }
            worst(shape, seen);
          }
          // With reduced motion the one picture stands still between its fades.
          const still = graphics(night, m, { motion: false });
          const frame = (s) => {
            still.draw(c, w, h, programme(m, parts[0][2](s), s, { bell: 23 }));
            return c.getImageData(0, 0, w, h).data;
          };
          const first = frame(1);
          for (let s = 1.2; s < 6; s += 0.4)
            moved[shape] += frame(s).reduce((n, v, k) => n + (v !== first[k]), 0);
        }
        // The shapes with a layout of their own.
        if (!["wall", "banner", "ribbon", "strip"].includes(shape)) continue;
        for (const { m, design, reel } of hard) {
          const art = graphics(night, m, { motion: true, design: () => design, photos: [[shots]] });
          art.kit.sides[0].reel = reel;
          const seen = [];
          for (let s = 0.5; s < 6.6; s += 1 / rate) {
            art.paint(c, w, h, { card: "package", team: 0, s }, shape);
            seen.push(quarters());
          }
          worst(shape, seen);
          const calm = graphics(night, m, { motion: false, design: () => design, photos: [[shots]] });
          calm.kit.sides[0].reel = reel;
          const held = [1, 3.3, 5].map((s) => {
            calm.paint(c, w, h, { card: "package", team: 0, s }, shape);
            return c.getImageData(0, 0, w, h).data;
          });
          for (const next of held.slice(1))
            moved[shape] += next.reduce((n, v, k) => n + (v !== held[0][k]), 0);
        }
      }
      return { swings, moved, unseen: pictures.filter((name) => !shown.has(name)) };
    });
    for (const [shape, n] of Object.entries(steady.swings))
      assert.ok(n <= 3, `${shape} brightens or darkens ${n} times in a second`);
    assert.deepEqual(steady.unseen, [], "every picture was tried");
    for (const [shape, n] of Object.entries(steady.moved))
      assert.equal(n, 0, shape + " moves with reduced motion");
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
    // The electronic barricade is lit, and turns to each wrestler's colour too.
    for (const { lit } of seen.round) assert.ok(lit > 4000, `barricade lit at ${lit} points`);
    const [, red, teal] = seen.round.map(({ colour: [r, g] }) => r - g);
    assert.ok(red > 25 && teal < -10, `barricade colours ${red} and ${teal}`);
    // Halfway through a wipe one side is the wrestler's and the other is still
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
      const [low, high] = [part(seen.plain), part(seen.won)].sort((a, b) => a - b);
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
      "PASS: video wall and electronic barricade light up in each wrestler's colour. The wall stays lit behind crossing beams, wipes, fades and seeks. No screen flickers, and reduced motion holds one picture. Haze meets the ramp softly.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
