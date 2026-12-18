// Bake just the exposed surface UV islands used by the two rigs. Run after build_ringside.py.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const source = process.argv[2];
const out = path.join(__dirname, "../assets/ringside");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    async function bake(name, src, surface, size) {
      const sourceImage = fs.readFileSync(path.join(source, src)).toString("base64");
      const image = await page.evaluate(
        async ({ sourceImage, surface, size }) => {
          const tex = new Image();
          tex.src = "data:image/png;base64," + sourceImage;
          await tex.decode();
          const c = document.createElement("canvas");
          c.width = c.height = size;
          const g = c.getContext("2d");
          if (surface) {
            const mask = new Path2D();
            for (let i = 0; i < surface.length; i += 6) {
              mask.moveTo(surface[i] * size, (1 - surface[i + 1]) * size);
              for (const j of [i + 2, i + 4]) mask.lineTo(surface[j] * size, (1 - surface[j + 1]) * size);
              mask.closePath();
            }
            g.lineJoin = "round";
            g.lineWidth = 9;
            g.stroke(mask);
            g.fill(mask);
            g.globalCompositeOperation = "source-in";
          }
          g.drawImage(tex, 0, 0, size, size);
          return c.toDataURL("image/webp", 0.92).split(",")[1];
        },
        { sourceImage, surface, size },
      );
      fs.writeFileSync(path.join(out, name + ".webp"), Buffer.from(image, "base64"));
    }
    for (const model of ["male", "female"]) {
      const buf = fs.readFileSync(path.join(source, model + ".uv"));
      const uv = Array.from(new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4));
      for (const [group, key] of [
        ["african", "dark"],
        ["caucasian", "light"],
      ])
        await bake(
          model + "-" + key,
          "skins/young_" + group + "_" + model + "/young_" + key + "skinned_" + model + "_diffuse.png",
          uv,
          1536,
        );
    }
    for (const name of ["short04", "short01", "afro01", "long01"])
      await bake(
        name,
        "hair/" + name + "/" + (name === "afro01" ? "afro" : name) + "_diffuse.png",
        null,
        512,
      );
    await bake("eyebrow005", "eyebrows/eyebrow005/eyebrow005.png", null, 256);
    await bake("low-poly", "eyes/materials/brown_eye.png", null, 256);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
