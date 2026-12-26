// Renderer comparison only: compare EVERY RGBA channel in the existing
// frame region. Permit narrowly bounded 8-bit raster rounding; no averaging
// that could cancel a shifted pose, and alpha/match readouts stay exact.
const assert = require("node:assert/strict");
function comparePixels(a, b) {
  if (a.length !== b.length || !a.length || a.length % 4) throw Error("Frame dimensions differ");
  let max = 0, changed = 0, totalDelta = 0, alpha = 0;
  for (let i = 0; i < a.length; i += 4) {
    let pixel = 0;
    for (let c = 0; c < 4; c++) {
      const delta = Math.abs(a[i + c] - b[i + c]);
      if (c === 3) alpha += delta;
      max = Math.max(max, delta);
      pixel += delta;
    }
    totalDelta += pixel;
    changed += Number(pixel !== 0);
  }
  return { max, changed, totalDelta, alpha, pixels: a.length / 4 };
}
function assertRasterRepeat(diff, label) {
  // At most three of 255 intensity levels per individual channel; no
  // alpha changes; <= 0.1% pixels changed, <= 0.003 channel levels/pixel
  // summed across RGBA. All four independent caps must hold.
  assert.ok(diff && diff.pixels > 0 && diff.alpha === 0 &&
    diff.max <= 3 && diff.changed / diff.pixels <= .001 &&
    diff.totalDelta / diff.pixels <= .003, `${label}: ${JSON.stringify(diff)}`);
}
async function installFrameProbe(page) {
  await page.addInitScript({content: `
    (() => {
      const comparePixels = ${comparePixels.toString()};
      const frames = new Map();
      window.__frameProbe = (key, data, meta, fresh = false) => {
        if (fresh || !frames.has(key)) {
          frames.set(key, {data: new Uint8ClampedArray(data), meta});
          return null;
        }
        const before = frames.get(key);
        return {diff: comparePixels(before.data, data), before: before.meta, after: meta};
      };
    })();
  `});
}
function assertFrameRepeat(report, label) {
  assert.ok(report, label + " reference missing");
  assert.deepEqual(report.after, report.before, label + " exact scene/action/pose/readout");
  assertRasterRepeat(report.diff, label);
  console.log("RASTER REPEAT", label, JSON.stringify(report.diff));
}
function assertMaterialChange(report, label) {
  assert.ok(report, label + " reference missing");
  // This is intentionally the pixel-only comparator to prove a visibly
  // changed frame fails even if its metadata is unchanged.
  assert.throws(() => assertRasterRepeat(report.diff, label));
  console.log("MATERIAL FRAME REJECTED", label, JSON.stringify(report.diff));
}
module.exports = { comparePixels, assertRasterRepeat, installFrameProbe, assertFrameRepeat, assertMaterialChange };
