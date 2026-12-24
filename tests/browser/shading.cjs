// Rendered check of the 3D match picture: long fair hair stays fair below the
// nape, folds and gaps are shaded but never black, and a straight edge is
// not stepped. No career is opened or saved. Serve the browser build first, see
// README.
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
    page.on("console", (m) => /THREE.*error|shader|GL_INVALID/i.test(m.text()) && errors.push(m.text()));
    await page.goto(base + "main_menu.html");
    const seen = await page.evaluate(async () => {
      const at = (file) => new URL(file, location.href).href;
      const T = await import(at("vendor/three/three.module.min.js"));
      const { broadcastFocus } = await import(at("js/ringside-focus.mjs"));
      const { wrestler, likeness } = await import(at("js/ringside-model.mjs"));
      const { stance } = await import(at("js/ringside-pose.mjs"));
      const renderer = new T.WebGLRenderer({ preserveDrawingBuffer: true });
      renderer.setSize(1280, 720, false);
      const gl = renderer.getContext();
      const pixels = new Uint8Array(1280 * 720 * 4);
      function camera(from, aim) {
        const view = new T.PerspectiveCamera(36, 1280 / 720, 0.075, 66);
        view.position.set(...from);
        view.lookAt(...aim);
        view.updateMatrixWorld();
        return view;
      }
      // Average brightness of a small patch around a point in the room.
      function read(view, x, y, z) {
        const p = new T.Vector3(x, y, z).project(view);
        const u = Math.round((p.x * 0.5 + 0.5) * 1280),
          v = Math.round((p.y * 0.5 + 0.5) * 720);
        let sum = 0;
        for (let i = -4; i <= 4; i++)
          for (let j = -4; j <= 4; j++) {
            const k = 4 * ((v + j) * 1280 + u + i);
            sum += (0.2126 * pixels[k] + 0.7152 * pixels[k + 1] + 0.0722 * pixels[k + 2]) / 81;
          }
        return sum;
      }
      function draw(scene, view) {
        broadcastFocus(renderer, scene)(view, view.position.length(), 1280, 0, null, null);
        gl.readPixels(0, 0, 1280, 720, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      }

      // A bar in front of a wall, like a forearm held across a chest. Everything
      // is one flat grey, so whatever changes on the wall is contact shading.
      const room = new T.Scene();
      const grey = new T.MeshBasicMaterial({ color: 0xb4b4b4 });
      room.add(new T.Mesh(new T.PlaneGeometry(3, 3), grey));
      const bar = new T.Mesh(new T.BoxGeometry(0.16, 1.2, 0.1), grey);
      room.add(bar);
      const front = camera([0, 0, 3.4], [0, 0, 0]);
      const wall = {};
      for (const [name, gap] of Object.entries({ touching: 0, near: 0.08, clear: 0.6 })) {
        bar.position.z = gap + 0.05;
        draw(room, front);
        wall[name] = read(front, 0.16, 0, 0) / read(front, 1.2, 0, 0);
      }

      // The edge of a tilted slab. Add up the light in each column and it gives
      // the height of the edge there, which should follow one straight line.
      const slope = new T.Scene();
      const slab = new T.Mesh(new T.BoxGeometry(6, 1, 0.01), grey);
      slab.position.y = -0.5;
      const tilt = new T.Group();
      tilt.add(slab);
      tilt.rotation.z = 0.07;
      slope.add(tilt);
      draw(slope, camera([0, 0, 5], [0, 0, 0]));
      const full = pixels[4 * (320 * 1280 + 640) + 1];
      const heights = [];
      for (let x = 340; x < 940; x++) {
        let sum = 0;
        for (let y = 320; y < 400; y++) sum += pixels[4 * (y * 1280 + x) + 1] / full;
        heights.push(sum - Math.tan(0.07) * (x - 640));
      }
      const mean = heights.reduce((a, b) => a + b, 0) / heights.length;
      const rough = Math.sqrt(heights.reduce((a, b) => a + (b - mean) ** 2, 0) / heights.length);

      // The same fair hair at the back of the head and halfway down the back.
      const hair = {};
      for (const frame of ["male", "female"]) {
        const look = {
          gear: "#1f6f78",
          skin: "#c98f6b",
          build: "Lean",
          hair: "Long",
          hairColour: "#d6c9a8",
          frame,
        };
        // Two people whose long hair hangs down the back as one painted sheet.
        const uid = frame === "male" ? "TEST-19" : "TEST-14";
        if (likeness({ uid, look }).cut !== "long01") throw new Error(frame + " hair is not the long sheet");
        const actor = await wrestler({ uid, look });
        actor.update(stance(), 0, 0);
        actor.light(1, 0);
        const scene = new T.Scene();
        scene.add(actor.body);
        actor.body.updateMatrixWorld(true);
        const head = actor.joint(4).applyMatrix4(actor.body.matrixWorld);
        const away = new T.Vector3(0, 0, -1).applyQuaternion(actor.body.quaternion);
        const from = head.clone().addScaledVector(away, 3);
        const view = camera([from.x, 1.45, from.z], [head.x, 1.45, head.z]);
        draw(scene, view);
        // From the top of the head to the ends is about three quarters of a metre.
        let top = 719;
        while (top && !pixels[4 * (top * 1280 + 640) + 1]) top--;
        const metre = 720 / (2 * 3 * Math.tan(Math.PI / 10));
        const strip = (depth) => {
          let sum = 0;
          for (let v = -9; v <= 9; v++)
            for (let u = -24; u <= 24; u++) {
              const k = 4 * ((Math.round(top - depth * metre) + v) * 1280 + 640 + u);
              sum += (0.2126 * pixels[k] + 0.7152 * pixels[k + 1] + 0.0722 * pixels[k + 2]) / (19 * 49);
            }
          return sum;
        };
        hair[frame] = { head: strip(0.15), back: strip(0.42), ends: strip(0.6) };
        hair[frame].png = renderer.domElement.toDataURL("image/png");
      }
      return { wall, hair, rough };
    });
    assert.deepEqual(errors, []);
    if (process.env.SHOTS)
      for (const [frame, h] of Object.entries(seen.hair))
        require("node:fs").writeFileSync(
          `${process.env.SHOTS}/hair-${frame}.png`,
          Buffer.from(h.png.split(",")[1], "base64"),
        );
    const say = (list) =>
      Object.entries(list).map(([k, n]) => k + " " + (n > 2 ? n.toFixed(0) : n.toFixed(2)));
    console.log("wall behind a bar:", say(seen.wall).join(", "));
    for (const h of Object.values(seen.hair)) delete h.png;
    for (const [frame, h] of Object.entries(seen.hair)) console.log(frame, "hair:", say(h).join(", "));
    console.log("steps along a straight edge:", seen.rough.toFixed(2), "of a pixel");
    assert.ok(seen.rough < 0.12, `a straight edge is stepped: ${seen.rough}`);
    // A shadow you can see, never a black hole, and none across open space.
    for (const name of ["touching", "near"])
      assert.ok(seen.wall[name] > 0.7 && seen.wall[name] < 0.93, `${name}: ${seen.wall[name]}`);
    assert.ok(seen.wall.clear > 0.97, `nothing near: ${seen.wall.clear}`);
    for (const [frame, h] of Object.entries(seen.hair))
      for (const [part, least] of [
        ["back", 0.6],
        ["ends", 0.5],
      ])
        assert.ok(h[part] > least * h.head, `${frame} hair, ${part}: ${h[part]} of ${h.head}`);
    console.log("PASS shading: fair hair to its ends, folds that keep some light, and even edges");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
