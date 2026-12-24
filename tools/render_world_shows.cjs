/*
  Takes the picture of every ready-made show's stage for the World shows page:

    python3 -m http.server 3000 --bind 127.0.0.1
    node tools/render_world_shows.cjs [us-weekly…]

  Each one is the show's own hall, drawn by the game's own 3D code, so run it
  again after changing a stage, a hall or a set-up in ui/js/world-shows.js.
  RINGMASTER_URL and CHROMIUM_PATH work as they do for the browser tests.
*/
const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/",
  folder = path.join(__dirname, "../assets/world/shows"),
  only = process.argv.slice(2);

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(120000);
  await page.goto(base + "world_shows.html");
  await page.waitForSelector("#grid li");
  const all = await page.evaluate(() => RingmasterShows.all.map((show) => show.id));
  fs.mkdirSync(folder, { recursive: true });
  for (const id of all.filter((show) => !only.length || only.includes(show))) {
    const picture = await page.evaluate(async (id) => {
      const { open } = await import("./js/ringside-arena.mjs");
      const night = RingmasterShows.night(RingmasterShows.find(id), await RingmasterTalent.load());
      const hall = await open(night.show),
        { rise, run } = hall.room;
      const large = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
      large.dataset.quality = "full";
      // From over the ring, looking up the ramp.
      const view = { from: [1, 4.3 + rise, 5.4 - run], aim: [0, 3.55 + rise, -15.5 - run], lens: 45 };
      if (!hall.survey(large.getContext("2d"), view, 4)) throw Error("The hall could not be drawn.");
      hall.dispose();
      const small = Object.assign(document.createElement("canvas"), { width: 640, height: 360 }),
        pen = small.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(large, 0, 0, 640, 360);
      return small.toDataURL("image/webp", 0.8).split(",")[1];
    }, id);
    fs.writeFileSync(path.join(folder, `${id}.webp`), Buffer.from(picture, "base64"));
    console.log(id);
  }
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
