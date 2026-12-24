/*
  Takes the picture of every ready-made show's stage for the World shows page:

    python3 -m http.server 3000 --bind 127.0.0.1
    node tools/render_world_shows.cjs [us-weekly… omw-big… castle…]

  Each one is the show's own hall, drawn by the game's own 3D code, so run it
  again after changing a stage, a hall or a set-up in ui/js/world-shows.js. A
  big event's stage is built for it alone, so its picture in the booking page's
  list of stages is taken at the same time. The other stages in that list are
  taken in an arena, for a show of your own with nothing hired but the main
  screen. An underground league has no stage, so its pictures are of the ring and
  the crowd. The one of its regular night also goes behind its match cards. Give the ids of shows or stages to take only those.
  RINGMASTER_URL and CHROMIUM_PATH work as they do for the browser tests.
*/
const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/",
  folder = path.join(__dirname, "../assets/world/shows"),
  stages = path.join(__dirname, "../assets/stages"),
  places = path.join(__dirname, "../assets/world/arenas"),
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
  const all = await page.evaluate(async () => {
    const { stages } = await import("./js/stage-plan.mjs");
    return [
      ...[...RingmasterShows.all, ...RingmasterUnderground.all].map((show) => show.id),
      ...Object.keys(stages).filter((id) => !stages[id].crest),
    ];
  });
  fs.mkdirSync(folder, { recursive: true });
  for (const id of all.filter((show) => !only.length || only.includes(show))) {
    const picture = await page.evaluate(async (id) => {
      const { open } = await import("./js/ringside-arena.mjs"),
        { stageOfEvent } = await import("./js/event-stages.mjs");
      const league = RingmasterUnderground.find(id),
        event = league ?? RingmasterShows.find(id);
      const { show } = event
        ? (league ? RingmasterUnderground : RingmasterShows).night(event, await RingmasterTalent.load())
        : {
            show: {
              ...{ name: "Your Show", promotion: "Your Promotion", week: 1, venueTier: "arena" },
              ...{ colour: "#ee6a2c", second: "#2f7fd6", arena: { stage: id } },
              productionModules: {
                ...{ version: 1, week: 1, venueTier: "arena" },
                items: [{ id: "main-screen", mode: "hire" }],
              },
            },
          };
      const hall = await open(show),
        { rise, run } = hall.room;
      const large = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
      large.dataset.quality = "full";
      // From over the ring, looking up the ramp. In an arena the lights over the
      // ring would be in front of the screens, so from the ropes instead.
      const view = league
        ? show.special
          ? { from: [2.4, 3.3, 7.4], aim: [-0.2, 0.7, -5], lens: 58 }
          : { from: [5.5, 3.6, 10.8], aim: [-1.2, 0.6, -5], lens: 62 }
        : !event
          ? // Closer in for the list, where all there is to see is the stage, with
            // enough light on it for one made of bare frames.
            { from: [0, 5.2 + rise, -0.2 - run], aim: [0, 4.75 + rise, -15.9 - run], lens: 43.5, wash: 0.85 }
          : show.venueTier === "arena"
            ? { from: [0, 4.9 + rise, 0.4 - run], aim: [0, 4.7 + rise, -15.9 - run], lens: 52 }
            : { from: [1, 4.3 + rise, 5.4 - run], aim: [0, 3.55 + rise, -15.5 - run], lens: 45 };
      if (!hall.survey(large.getContext("2d"), view, 4)) throw Error("The hall could not be drawn.");
      hall.dispose();
      const picture = (width, height) => {
        const small = Object.assign(document.createElement("canvas"), { width, height }),
          pen = small.getContext("2d");
        pen.imageSmoothingQuality = "high";
        pen.drawImage(large, 0, 0, width, height);
        return small.toDataURL("image/webp", 0.8).split(",")[1];
      };
      // A big event's stage is its own, so this is its picture in the list too.
      const { stage } = show.arena;
      return {
        show: event && picture(640, 360),
        place: league && !show.special && show.arena.place,
        behind: league && picture(677, 378),
        stage,
        listed: !league && (!event || stageOfEvent[id] === stage) && picture(480, 270),
      };
    }, id);
    if (picture.show) fs.writeFileSync(path.join(folder, `${id}.webp`), Buffer.from(picture.show, "base64"));
    if (picture.place)
      fs.writeFileSync(path.join(places, `${picture.place}.webp`), Buffer.from(picture.behind, "base64"));
    if (picture.listed)
      fs.writeFileSync(path.join(stages, `${picture.stage}.webp`), Buffer.from(picture.listed, "base64"));
    console.log(id);
  }
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
