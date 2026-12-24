// Pack the pictures of the first haircuts and the eyes. The skin, brows, lashes
// and other hair have tools of their own: see docs/RINGSIDE.md.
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
    async function bake(name, src, size) {
      const sourceImage = fs.readFileSync(path.join(source, src)).toString("base64");
      const image = await page.evaluate(
        async ({ sourceImage, size }) => {
          const tex = new Image();
          tex.src = "data:image/png;base64," + sourceImage;
          await tex.decode();
          const c = document.createElement("canvas");
          c.width = c.height = size;
          const g = c.getContext("2d");
          g.drawImage(tex, 0, 0, size, size);
          return c.toDataURL("image/webp", 0.92).split(",")[1];
        },
        { sourceImage, size },
      );
      fs.writeFileSync(path.join(out, name + ".webp"), Buffer.from(image, "base64"));
    }
    for (const name of ["short04", "short01", "long01"])
      await bake(name, "hair/" + name + "/" + name + "_diffuse.png", 512);
    await bake("low-poly", "eyes/materials/brown_eye.png", 256);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
