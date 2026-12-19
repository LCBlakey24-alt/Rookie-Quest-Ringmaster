// Rendered check of the key light's cast shadows. No career is opened or
// saved. Serve the browser build first, see README.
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
    page.setDefaultTimeout(60000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "main_menu.html");
    // Two wrestlers in guard. One is on camera. The other can be stood on
    // the line from the first to the lamp, 1.3 m away, or taken out.
    const level = await page.evaluate(async () => {
      const at = (file) => new URL(file, location.href).href;
      const T = await import(at("vendor/three/three.module.min.js"));
      const { wrestler } = await import(at("js/ringside-model.mjs"));
      const { keyShadows, key } = await import(at("js/ringside-keylight.mjs"));
      const { stance } = await import(at("js/ringside-pose.mjs"));
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const renderer = new T.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
      const scene = new T.Scene();
      const look = { frame: "male", hair: "Shaved", build: "Lean", skin: "#bd714a", gear: "#00afbf" };
      const cast = await Promise.all(["RM001", "RM002"].map((uid) => wrestler({ uid, look })));
      const [target, blocker] = cast;
      for (const actor of cast) {
        scene.add(actor.body);
        actor.update(stance(), 0);
      }
      const chest = target.body.position.clone().add(new T.Vector3(0, 0.35, 0));
      blocker.body.position.copy(target.body.position).addScaledVector(key, 1.3);
      scene.updateMatrixWorld(true);
      const camera = new T.PerspectiveCamera(30, 1, 0.1, 20);
      const side = new T.Vector3(key.x, 0.25, key.z).applyAxisAngle(new T.Vector3(0, 1, 0), 0.9);
      camera.position.copy(chest).add(side.setLength(3.2));
      camera.lookAt(chest);
      const shade = keyShadows(renderer, scene);
      const pixels = new Uint8Array(320 * 320 * 4);
      const picture = (blocked, centre) => {
        blocker.body.visible = blocked;
        const shadow = centre ? shade(cast, centre) : null;
        for (const actor of cast) actor.light(1, 0, shadow);
        // Only the first wrestler is on camera.
        blocker.body.visible = false;
        renderer.render(scene, camera);
        const gl = renderer.getContext();
        gl.readPixels(0, 0, 320, 320, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels.slice();
      };
      const here = target.body.position;
      const plain = picture(true, null);
      // Mean brightness over the pixels the wrestler covers.
      const mean = (data) => {
        let sum = 0,
          count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (plain[i] + plain[i + 1] + plain[i + 2] < 60) continue;
          sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          count++;
        }
        return [sum / count / 255, count];
      };
      const same = (a, b) => a.every((n, i) => n === b[i]);
      const covered = picture(true, here);
      return {
        plain: mean(plain),
        open: mean(picture(false, here)),
        covered: mean(covered),
        repeat: same(covered, picture(true, here)),
        // A map centred on the far side of the ring does not reach them.
        away: same(plain, picture(true, here.clone().add(new T.Vector3(9, 0, 0)))),
      };
    });
    const [plain, count] = level.plain;
    assert.ok(count > 6000, "the wrestler fills " + count + " pixels");
    // Alone, a wrestler only loses what their own arms and head shade.
    assert.ok(level.open[0] < plain && level.open[0] > 0.88 * plain, JSON.stringify(level));
    // Someone standing in the light takes most of the key away.
    assert.ok(level.covered[0] < 0.78 * level.open[0], JSON.stringify(level));
    assert.ok(level.covered[0] > 0.4 * level.open[0], "fill light remains in the shadow");
    assert.ok(level.repeat, "the same poses give the same pixels");
    assert.ok(level.away, "outside the map everything is lit as before");
    assert.deepEqual(errors, []);
    console.log("PASS: key light cast shadows alone, behind another wrestler, repeated and off the map.");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
