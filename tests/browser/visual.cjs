/*
  Screenshot comparison for the main pages on PC and in TV mode.

  Each view is drawn from a disposable fictional save with motion reduced and
  compared with its saved picture in tests/browser/visual-baselines/. Pictures
  are kept at half size as WebP, encoded by the browser the same way each time,
  so an unchanged page matches exactly and the baselines stay small. A view
  fails when more than MAX_CHANGED of its pixels differ by more than TOLERANCE
  in any colour channel; the new picture and a difference map are written to
  tests/browser/visual-output/ (not committed) so the change can be inspected.

  Usage, with a static server on port 3000 serving the repository root:
    node tests/browser/visual.cjs            compare against the baselines
    UPDATE_BASELINES=1 node tests/browser/visual.cjs   accept the current pictures

  Baselines are only comparable on the machine and browser build that made them:
  fonts and image decoding differ between systems.
*/
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const BASELINES = path.join(__dirname, "visual-baselines");
const OUTPUT = path.join(__dirname, "visual-output");
const UPDATE = !!process.env.UPDATE_BASELINES;
const TOLERANCE = 40;
const MAX_CHANGED = 0.001;
const SCALE = 0.5,
  QUALITY = 0.9;
const LAUNCH = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
const PC = { width: 1440, height: 900 };
const TV = { width: 1920, height: 1080 };

// A fixed career: the same promotion, card and show every time.
async function career(page, { mode = "booker", tv = false, week = 1 } = {}) {
  await page.goto(BASE + "main_menu.html");
  await page.evaluate(
    ({ mode, tv, week }) => {
      localStorage.clear();
      localStorage.setItem("ringmaster_settings", JSON.stringify({ reduceMotion: true, tvMode: tv, sound: false }));
      RingmasterState.startCampaign({ brand_name: "Visual Test Wrestling", mode, starting_cash: 150000 });
      if (week > 1) RingmasterState.setWeek(week);
    },
    { mode, tv, week },
  );
}
async function runDefaultShow(page) {
  await page.goto(BASE + "booking_board_v2.html");
  await page.locator("#resetDefault").click();
  await page.locator("#runShow").click();
  await page.waitForURL("**/post_show_report_v2.html");
}

const VIEWS = [
  { name: "main-menu-pc", viewport: PC, prepare: async (p) => { await career(p); return "main_menu.html"; } },
  { name: "dashboard-pc", viewport: PC, prepare: async (p) => { await career(p); return "campaign_dashboard.html"; } },
  { name: "booking-board-pc", viewport: PC, prepare: async (p) => { await career(p); await p.goto(BASE + "booking_board_v2.html"); await p.locator("#resetDefault").click(); return null; } },
  { name: "night-report-pc", viewport: PC, prepare: async (p) => { await career(p); await runDefaultShow(p); return null; } },
  { name: "roster-pc", viewport: PC, prepare: async (p) => { await career(p); return "roster_momentum.html"; } },
  { name: "finances-pc", viewport: PC, prepare: async (p) => { await career(p); return "finances.html"; } },
  {
    name: "season-review-gm-pc",
    viewport: PC,
    prepare: async (p) => {
      await career(p, { mode: "gm", week: 12 });
      await p.goto(BASE + "campaign_dashboard.html");
      await runDefaultShow(p);
      await p.locator("#advanceWeek").click();
      await p.waitForURL("**/season_review.html**");
      return null;
    },
  },
  { name: "dashboard-tv", viewport: TV, prepare: async (p) => { await career(p, { tv: true }); return "campaign_dashboard.html"; } },
  { name: "booking-board-tv", viewport: TV, prepare: async (p) => { await career(p, { tv: true }); await p.goto(BASE + "booking_board_v2.html"); await p.locator("#resetDefault").click(); return null; } },
];

// Shrinks a screenshot and encodes it as WebP, inside the browser, which decodes and encodes images itself.
async function normalise(page, png) {
  const b64 = await page.evaluate(
    async ({ png, scale, quality }) => {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = "data:image/png;base64," + png;
      });
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/webp", quality).split(",")[1];
    },
    { png: png.toString("base64"), scale: SCALE, quality: QUALITY },
  );
  return Buffer.from(b64, "base64");
}

// Compares two pictures inside the browser.
async function compare(page, before, after) {
  return page.evaluate(
    async ({ before, after, tolerance }) => {
      const load = (b64) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = "data:image/webp;base64," + b64;
        });
      const [a, b] = await Promise.all([load(before), load(after)]);
      if (a.width !== b.width || a.height !== b.height) return { sizeChanged: `${a.width}x${a.height} → ${b.width}x${b.height}` };
      const draw = (img) => {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return { c, data: ctx.getImageData(0, 0, img.width, img.height) };
      };
      const A = draw(a), B = draw(b), diff = A.c.getContext("2d").createImageData(a.width, a.height);
      let changed = 0;
      for (let i = 0; i < A.data.data.length; i += 4) {
        const d = Math.max(Math.abs(A.data.data[i] - B.data.data[i]), Math.abs(A.data.data[i + 1] - B.data.data[i + 1]), Math.abs(A.data.data[i + 2] - B.data.data[i + 2]));
        const off = d > tolerance;
        if (off) changed++;
        diff.data[i] = off ? 255 : B.data.data[i] * 0.25;
        diff.data[i + 1] = off ? 40 : B.data.data[i + 1] * 0.25;
        diff.data[i + 2] = off ? 90 : B.data.data[i + 2] * 0.25;
        diff.data[i + 3] = 255;
      }
      const out = document.createElement("canvas");
      out.width = a.width;
      out.height = a.height;
      out.getContext("2d").putImageData(diff, 0, 0);
      return { changed, total: a.width * a.height, diff: out.toDataURL("image/png").split(",")[1] };
    },
    { before: before.toString("base64"), after: after.toString("base64"), tolerance: TOLERANCE },
  );
}

(async () => {
  fs.mkdirSync(BASELINES, { recursive: true });
  fs.mkdirSync(OUTPUT, { recursive: true });
  const browser = await chromium.launch(LAUNCH);
  const failures = [];
  let written = 0;
  try {
    const scratch = await browser.newPage();
    await scratch.goto(BASE + "main_menu.html");
    for (const view of VIEWS) {
      const context = await browser.newContext({ viewport: view.viewport, reducedMotion: "reduce", deviceScaleFactor: 1 });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("dialog", (d) => d.accept());
      const file = await view.prepare(page);
      if (file) await page.goto(BASE + file, { waitUntil: "networkidle" });
      else await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts && document.fonts.ready);
      const shot = await normalise(scratch, await page.screenshot({ fullPage: true, animations: "disabled", caret: "hide" }));
      await context.close();
      if (errors.length) failures.push(`${view.name}: page error ${errors[0]}`);
      const baseline = path.join(BASELINES, `${view.name}.webp`);
      if (UPDATE || !fs.existsSync(baseline)) {
        fs.writeFileSync(baseline, shot);
        written++;
        console.log(`  ${view.name}: baseline ${UPDATE ? "updated" : "written"}`);
        continue;
      }
      const result = await compare(scratch, fs.readFileSync(baseline), shot);
      if (result.sizeChanged) {
        fs.writeFileSync(path.join(OUTPUT, `${view.name}.webp`), shot);
        failures.push(`${view.name}: page size changed ${result.sizeChanged}`);
        console.log(`  ${view.name}: size changed ${result.sizeChanged}`);
        continue;
      }
      const share = result.changed / result.total;
      if (share > MAX_CHANGED) {
        fs.writeFileSync(path.join(OUTPUT, `${view.name}.webp`), shot);
        fs.writeFileSync(path.join(OUTPUT, `${view.name}.diff.png`), Buffer.from(result.diff, "base64"));
        failures.push(`${view.name}: ${(share * 100).toFixed(2)}% of pixels changed`);
      }
      console.log(`  ${view.name}: ${(share * 100).toFixed(3)}% changed`);
    }
  } finally {
    await browser.close();
  }
  if (failures.length) {
    console.error(`FAIL: ${failures.join("; ")}. New pictures and difference maps are in ${path.relative(process.cwd(), OUTPUT)}/.`);
    process.exitCode = 1;
  } else console.log(`PASS: ${VIEWS.length - written} views match their baselines${written ? `; ${written} baseline${written === 1 ? "" : "s"} recorded` : ""}.`);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
