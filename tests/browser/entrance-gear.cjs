// Rendered check of the entrances: clothes on for the walk and off for the
// bell, the wrestler's own light behind them, calm in every design, and still
// with reduced motion. No career is opened or saved. Serve the browser build
// first, see README.
const assert = require("node:assert/strict");
const { installFrameProbe, assertFrameRepeat } = require("./frame-repeat-helpers.cjs");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

async function open(browser, reducedMotion, errors) {
  const page = await browser.newPage({ reducedMotion });
  await installFrameProbe(page);
  page.setDefaultTimeout(110000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => /THREE.*error|shader|GL_INVALID/i.test(m.text()) && errors.push(m.text()));
  await page.goto(base + "main_menu.html");
  return page;
}

// The doorway alone, frame by frame.
async function doorway(browser, errors) {
  const page = await open(browser, "no-preference", errors);
  const seen = await page.evaluate(async () => {
    const at = (file) => new URL(file, location.href).href;
    const T = await import(at("vendor/three/three.module.min.js"));
    const { portal } = await import(at("js/ringside-portal.mjs"));
    const { looks } = await import(at("js/ringside-rooms.mjs"));
    const { cloths } = await import(at("js/ringside-stageset.mjs"));
    const { designs, stageCue } = await import(at("js/ringside-stagefx.mjs"));
    const [w, h] = [320, 240];
    const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true });
    renderer.setSize(w, h, false);
    const camera = new T.PerspectiveCamera(47, w / h, 0.1, 40);
    camera.position.set(0, 1.9, -12.9);
    camera.lookAt(0, 1.9, -17.6);
    const gl = renderer.getContext();
    const out = {};
    for (const tier of ["arena", "theatre"]) {
      const scene = new T.Scene();
      const light = portal(scene, looks[tier], cloths[looks[tier].cloth], "#d4af37");
      const shoot = (...cue) => {
        light(...cue);
        renderer.render(scene, camera);
        const pixels = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const level = new Float32Array(w * h);
        for (let i = 0; i < level.length; i++)
          level[i] = 0.2126 * pixels[4 * i] + 0.7152 * pixels[4 * i + 1] + 0.0722 * pixels[4 * i + 2];
        return level;
      };
      const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      const change = (a, b) => {
        const d = a.map((n, i) => Math.abs(n - b[i])).sort();
        return { mean: mean(d), most: d[Math.floor(d.length * 0.999)] };
      };
      const rest = shoot(0, null, 0, null);
      const list = tier === "arena" ? designs : ["curtain"];
      out[tier] = { rest: mean(rest), designs: {} };
      for (const design of list) {
        // Two seconds of drift at full strength.
        const drift = [];
        let last = shoot(0, [0.2, 0.9, 1], 1, design);
        const lit = last,
          still = shoot(0, [0.2, 0.9, 1], 1, design);
        for (let f = 1; f <= 60; f++) {
          const now = shoot(f / 30, [0.2, 0.9, 1], 1, design);
          drift.push(change(now, last));
          last = now;
        }
        // The colour arriving on the resting doorway, as the match drives it.
        const m = {
          winner: 0,
          teams: [[{ uid: "RM001", look: { gear: "#33e6ff" } }], [{ uid: "RM002", look: {} }]],
        };
        const rise = [mean(shoot(0, null, 0, null))];
        for (let f = 0; f <= 36; f++) {
          const cue = stageCue(m, { u: f / 30 / 7, beat: { walk: 0, length: 7 } }, 2, { motion: true });
          rise.push(mean(shoot(f / 30, cue.colour, cue.wash, design)));
        }
        out[tier].designs[design] = {
          lit: mean(lit),
          same: change(lit, still).most,
          drift: Math.max(...drift.map((d) => d.mean)),
          most: Math.max(...drift.map((d) => d.most)),
          step: Math.max(...rise.slice(1).map((n, i) => Math.abs(n - rise[i]))),
          against: list.map((other) => change(lit, shoot(0, [0.2, 0.9, 1], 1, other)).mean),
        };
      }
    }
    return out;
  });
  await page.close();
  for (const [tier, { rest, designs }] of Object.entries(seen)) {
    assert.ok(rest > 3, tier + " doorway is a black hole between entrances");
    for (const [name, d] of Object.entries(designs)) {
      assert.ok(d.lit > 1.5 * rest, `${name} barely lights: ${d.lit.toFixed(1)} against ${rest.toFixed(1)}`);
      assert.equal(d.same, 0, name + " is a function of the clock");
      assert.ok(d.drift < 0.6, `${name} moves ${d.drift.toFixed(2)} levels a frame`);
      assert.ok(d.most < 5, `${name} flickers by ${d.most.toFixed(1)} levels in a frame`);
      assert.ok(d.step < 5, `${name} comes on with a jump of ${d.step.toFixed(1)} levels`);
      assert.equal(d.against.filter((n) => n < 2).length, 1, name + " looks like another design");
    }
  }
  return seen;
}

// Whole entrances through the stage the game uses.
async function walkouts(browser, reducedMotion, errors) {
  const page = await open(browser, reducedMotion, errors);
  for (const file of ["motion", "talent-photos", "talent", "ringside-art", "ringside-context", "ringside-ai"])
    await page.addScriptTag({ url: base + "js/" + file + ".js" });
  for (const file of ["ringside-match", "ringside-cut", "ringside-stage"])
    await page.addScriptTag({ url: base + "js/" + file + ".js" });
  const seen = await page.evaluate(async (still) => {
    const { walkoutWear } = await import(new URL("js/ringside-jacket.mjs", location.href).href);
    const person = (uid, role) => ({
      uid,
      name: uid,
      role,
      fatigue: 20,
      look: RingsideArt.appearance(uid, role),
    });
    // One in a long robe or coat, one in nothing but ring gear.
    const roster = Array.from({ length: 40 }, (_, i) =>
      person("RM" + String(i + 1).padStart(3, "0"), "Showman"),
    );
    const cutOf = (p) => walkoutWear(p)?.cut ?? "";
    const long = roster.find((p) => ["robe", "coat", "hood"].includes(cutOf(p)));
    const plain = Array.from({ length: 40 }, (_, i) =>
      person("RM" + String(i + 1).padStart(3, "0"), "Powerhouse"),
    ).find((p) => p.uid !== long.uid && !cutOf(p));
    const before = JSON.stringify([long, plain]);
    const match = {
      ...{ index: 0, format: "Singles", teams: [[long], [plain]], tags: false, cage: false, minutes: 3 },
      ...{ move: "kick", winner: 0, finish: "Pin", label: "A vs B", result: "A wins", titleName: "x" },
      belt: { level: 1, champions: [0], awarded: true, news: "still champion" },
    };
    const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
    document.body.replaceChildren(canvas);
    const program = RingsideMatch.program(match, true);
    const show = { name: "Test Night", week: 7, colour: "#d4af37", venueTier: "arena" };
    const draw = RingsideStage(canvas, show, () => {});
    canvas.dataset.angle = "broadcast";
    canvas.dataset.quality = "full";
    const first = program.at(4);
    for (let i = 0; i < 600 && canvas.dataset.scene !== "3d"; i++) {
      draw(match, first.t, 0, 1, first, true);
      await new Promise((done) => setTimeout(done, 100));
      if (canvas.dataset.scene === "cards") throw Error("3D unavailable");
    }
    const shoot = (t, quality = "full", key) => {
      canvas.dataset.quality = quality;
      const sample = program.at(t);
      draw(match, sample.t, 0, 1, sample, true);
      const { data } = canvas.getContext("2d").getImageData(0, 0, 1280, 720);
      let hash = 2166136261, sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        hash = Math.imul(hash ^ data[i] ^ (data[i + 1] << 8) ^ (data[i + 2] << 16), 16777619);
        sum += data[i] + data[i + 1] + data[i + 2];
      }
      const { wear, belt, scene, action } = canvas.dataset;
      const meta = {wear, belt, scene, action, shot: canvas.dataset.shot, quality, sample};
      return { wear, belt, scene, action, hash, light: sum / (3 * 1280 * 720), repeat: key ? window.__frameProbe(key, data, meta, false, 1280, canvas) : null };
    };
    const out = { cut: cutOf(long) };
    out.pose = shoot(3.4, "full", "pose");
    out.walk = shoot(5.6);
    out.half = shoot(5.6, "half");
    out.other = shoot(12);
    out.bell = shoot(17);
    out.again = shoot(3.4, "full", "pose");
    out.same = JSON.stringify([long, plain]) === before;
    if (still) {
      // The camera, cloth and wall hold still while they pose.
      out.held = [3.2, 3.3].map((t) => shoot(t).light);
    }
    return out;
  }, reducedMotion === "reduce");
  await page.close();
  for (const f of [seen.pose, seen.walk, seen.half, seen.other, seen.bell]) assert.equal(f.scene, "3d");
  for (const f of [seen.pose, seen.walk, seen.half])
    assert.deepEqual([f.action, f.wear, f.belt], ["entrance", seen.cut, "worn"]);
  assert.deepEqual(
    [seen.other.action, seen.other.wear],
    ["entrance", ""],
    "nothing on whoever walks out bare",
  );
  assert.deepEqual([seen.bell.action, seen.bell.wear, seen.bell.belt], ["match", "", "table"]);
  assertFrameRepeat(seen.again.repeat, "seeking back draws the same picture");
  const {repeat: poseRepeat,...pose}=seen.pose, {repeat: againRepeat,...again}=seen.again;
  assert.deepEqual(again,pose,"seeking back draws the same picture");
  assert.ok(seen.pose.light > 14 && seen.half.light > 14, "the entrance can be seen");
  assert.ok(seen.same, "clothes are never written to the wrestler");
  if (seen.held) assert.ok(Math.abs(seen.held[0] - seen.held[1]) < 0.4, "reduced motion holds the picture");
  return seen;
}

(async () => {
  const errors = [];
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const [doors, moving, still] = await Promise.all([
      doorway(browser, errors),
      walkouts(browser, "no-preference", errors),
      walkouts(browser, "reduce", errors),
    ]);
    assert.deepEqual(errors, []);
    for (const { rest, designs } of Object.values(doors))
      for (const [name, d] of Object.entries(designs))
        console.log(
          `  ${name}: ${rest.toFixed(1)} at rest, ${d.lit.toFixed(1)} lit, largest frame change ` +
            `${d.drift.toFixed(2)} on average, ${d.most.toFixed(1)} at a point, ${d.step.toFixed(1)} coming on`,
        );
    console.log("PASS", moving.cut, "for the walk, off at the bell, with and without motion", still.held);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
