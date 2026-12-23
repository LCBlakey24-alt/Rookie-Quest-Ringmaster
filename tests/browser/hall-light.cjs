// Rendered check of the light on the stands in every room: a crowd that can be
// seen, the entrance and winner's colours, and no jump in brightness. No career
// is opened or saved. Serve the browser build first, see README.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const tiers = ["school", "hall", "fieldhouse", "theatre", "arena", "stadium"];

async function survey(browser, rooms, reducedMotion) {
  const page = await browser.newPage({ reducedMotion });
  const errors = [];
  page.setDefaultTimeout(90000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => /THREE.*error|shader|GL_INVALID/i.test(m.text()) && errors.push(m.text()));
  await page.goto(base + "main_menu.html");
  await page.addScriptTag({ url: base + "js/motion.js" });
  const seen = await page.evaluate(async (rooms) => {
    const at = (file) => new URL(file, location.href).href;
    const T = await import(at("vendor/three/three.module.min.js"));
    const { venue } = await import(at("js/ringside-venue.mjs"));
    const { broadcastFocus } = await import(at("js/ringside-focus.mjs"));
    const { standsLight } = await import(at("js/ringside-show.mjs"));
    const { baySeats } = await import(at("js/ringside-crowd.mjs"));
    const { finishTiming, stageCue } = await import(at("js/ringside-stagefx.mjs"));
    const motion = window.RingmasterMotion.enabled();
    const out = { motion, rooms: {} };
    for (const tier of rooms) {
      const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true });
      renderer.setSize(1280, 720, false);
      const scene = new T.Scene();
      const house = venue(scene, { name: "Test Night", week: 7, colour: "#d4af37", venueTier: tier });
      const shoot = broadcastFocus(renderer, scene, house.room);
      const camera = new T.PerspectiveCamera(47, 1280 / 720, 0.075, 66);
      camera.position.set(2.2, 5.4, 9.2);
      camera.lookAt(0, 1.4, -6);
      camera.updateMatrixWorld();
      // The chest of every fan in the picture, below the caption bar.
      const spots = [];
      const { stands, open } = house.room;
      const taken = stands.flatMap(({ bays, rows }) =>
        rows.flatMap((row) => bays.flatMap((bay) => baySeats(bay, row, open))),
      );
      for (const { x, y, z } of taken) {
        const p = new T.Vector3(x, y + 1.25, z).project(camera);
        if (Math.abs(p.x) > 0.96 || Math.abs(p.y) > 0.7 || p.z > 1) continue;
        spots.push(Math.round((p.y * 0.5 + 0.5) * 720) * 1280 + Math.round((p.x * 0.5 + 0.5) * 1280));
      }
      const gl = renderer.getContext();
      const pixels = new Uint8Array(1280 * 720 * 4);
      const quiet = { colour: null, wash: 0, haze: 0, pyro: null, aim: null };
      const picture = (cue, clock = 3) => {
        house.animate(clock, 0.5, {}, { ...quiet, ...cue }, null);
        shoot(camera, 9, 1280, 0, null, standsLight(house.look.beam, cue, motion ? clock : 0));
        gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const sum = [0, 0, 0],
          levels = [];
        for (const i of spots) {
          const rgb = [0, 1, 2].map((k) => pixels[4 * i + k]);
          rgb.forEach((n, k) => (sum[k] += n / spots.length));
          levels.push(0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]);
        }
        levels.sort((a, b) => a - b);
        const mean = levels.reduce((a, b) => a + b, 0) / levels.length;
        const share = (q) => levels[Math.floor(q * levels.length)];
        let hash = 2166136261;
        for (let i = 0; i < pixels.length; i += 4)
          hash = Math.imul(hash ^ pixels[i] ^ (pixels[i + 1] << 8), 16777619);
        return { rgb: sum, mean, low: share(0.1), high: share(0.9), hash };
      };
      const room = { fans: spots.length, rest: picture({}) };
      room.red = picture({ colour: [1, 0.12, 0.15], wash: 1 });
      room.blue = picture({ colour: [0.1, 0.3, 1], wash: 1 });
      room.again = picture({});
      room.later = picture({}, 11);
      if (tier === rooms[0]) {
        // The winner's colour coming up after the bell, frame by frame.
        const match = {
          winner: 0,
          teams: [[{ look: { gear: "#8d1d2c", style: "Powerhouse" } }], [{ look: {} }]],
        };
        room.bell = [];
        for (let f = -1; f <= 28; f += 1) {
          const t = finishTiming.bell + f / 30;
          room.bell.push(picture(stageCue(match, {}, t, { motion }), 3).mean);
        }
      }
      out.rooms[tier] = room;
      renderer.dispose();
      renderer.forceContextLoss();
    }
    return out;
  }, rooms);
  await page.close();
  assert.deepEqual(errors, []);
  return seen;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const [small, large, still] = await Promise.all([
      survey(browser, ["school", "hall", "fieldhouse"], "no-preference"),
      survey(browser, ["arena", "theatre", "stadium"], "no-preference"),
      survey(browser, ["fieldhouse"], "reduce"),
    ]);
    const rooms = { ...small.rooms, ...large.rooms };
    assert.deepEqual(Object.keys(rooms).sort(), [...tiers].sort());
    const say = (p) => [p.mean, p.low, p.high].map((n) => n.toFixed(0)).join("/");
    for (const [tier, room] of Object.entries(rooms)) {
      console.log(
        tier,
        room.fans,
        "fans; rest",
        say(room.rest),
        "red",
        say(room.red),
        "blue",
        say(room.blue),
      );
      assert.ok(room.fans > 60, tier + " has a crowd in the picture");
      // Dimmed, but people and not a dark mass: some stand out from the rest.
      // The stadium's stands are under floodlights, and still far below the ring.
      const most = tier === "stadium" ? 85 : 60;
      assert.ok(room.rest.mean > 17 && room.rest.mean < most, `${tier} stands at ${room.rest.mean}`);
      assert.ok(room.rest.high - room.rest.low > 18, tier + " fans stand apart");
      // The hall takes the colour on stage, and never gets brighter for it.
      const [r, , b] = room.red.rgb;
      assert.ok(r > 1.8 * b, `${tier} red ${room.red.rgb}`);
      assert.ok(room.blue.rgb[2] > 1.8 * room.blue.rgb[0], `${tier} blue ${room.blue.rgb}`);
      for (const lit of [room.red, room.blue])
        assert.ok(lit.mean < room.rest.mean * 1.02, tier + " flares up");
      assert.equal(room.again.hash, room.rest.hash, tier + " looks the same on a seek");
      assert.notEqual(room.later.hash, room.rest.hash, tier + " lights drift");
      assert.ok(Math.abs(room.later.mean - room.rest.mean) < 0.2 * room.rest.mean, tier + " drift is gentle");
    }
    for (const { rooms: list } of [small, large]) {
      const { bell } = Object.values(list)[0];
      const steps = bell.slice(1).map((n, i) => n - bell[i]);
      console.log(
        "after the bell",
        bell[0].toFixed(1),
        "to",
        bell.at(-1).toFixed(1),
        "largest step",
        Math.max(...steps.map(Math.abs)).toFixed(2),
      );
      assert.ok(Math.max(...steps) < 0.25, "never a step up");
      assert.ok(Math.min(...steps) > -1.5, "never a sudden drop");
    }
    // Reduced motion keeps the colours and holds the lights and the crowd still.
    assert.equal(still.motion, false);
    const held = still.rooms.fieldhouse;
    assert.equal(held.later.hash, held.rest.hash);
    assert.ok(held.red.rgb[0] > 1.8 * held.red.rgb[2]);
    console.log("PASS stands in six rooms");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
