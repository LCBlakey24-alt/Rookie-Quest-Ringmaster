// Rendered check of the opt-in standing pop-up viewer. No career is opened
// or saved. Serve the browser build first, see README.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const errors = [];
    page.setDefaultTimeout(120000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "ringside_viewer.html");
    await page.waitForFunction(() => window.ringsideViewer);
    const result = await page.evaluate(() => {
      const { span, render } = window.ringsideViewer;
      const view = document.getElementById("view");
      const gl = view.getContext("webgl2") || view.getContext("webgl");
      const half = view.width / 2;
      // The two panes, compared pixel for pixel.
      const panes = () => {
        const data = new Uint8Array(view.width * view.height * 4);
        gl.readPixels(0, 0, view.width, view.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
        let differ = 0,
          lit = 0;
        for (let y = 0; y < view.height; y += 2)
          for (let x = 0; x < half; x += 2) {
            const a = 4 * (y * view.width + x),
              b = a + 4 * half;
            if (Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) > 24) differ++;
            if (data[a] + data[a + 1] + data[a + 2] > 90) lit++;
          }
        return { differ, lit };
      };
      const toCue = (dt) => {
        render(span.cue + dt);
        return panes();
      };
      const clock = (time) => render(time);
      // Times are clamped to the span: the end of the previous exchange,
      // the beat, and the start of the next one.
      return {
        span,
        before: toCue(-1.5),
        cue: toCue(0),
        after: toCue(1.2),
        clamped: [clock(span.from - 5), clock(span.to + 5)],
        cueText: document.getElementById("cue").textContent,
        marks: [...document.querySelectorAll(".mark")].map((m) => m.textContent),
      };
    });
    assert.deepEqual(errors, []);
    const { span } = result;
    // The landing cue is the programme's own: 62% of the beat.
    assert.ok(Math.abs(span.cue - (span.start + 0.62 * span.length)) < 1e-6, "cue at the landing marker");
    assert.ok(span.from < span.start && span.to > span.start + span.length, "span covers the handover");
    assert.deepEqual(result.clamped, [span.from, span.to]);
    assert.deepEqual(result.marks, ["beat starts", "landing cue", "next exchange"]);
    assert.ok(result.cue.lit > 1000, "the panes render");
    // Before the cue the two forms differ on screen. From the cue on they
    // match, since both share the drop and the settle.
    assert.ok(result.before.differ > 400, `forms differ before the cue (${result.before.differ})`);
    assert.ok(result.cue.differ < 60, `forms match at the cue (${result.cue.differ})`);
    assert.ok(result.after.differ < 120, `forms match after the cue (${result.after.differ})`);
    console.log(
      `Standing viewer: ${result.before.differ} differing samples before the cue, ` +
        `${result.cue.differ} at it, ${result.after.differ} after (${result.cueText} at the end).`,
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
