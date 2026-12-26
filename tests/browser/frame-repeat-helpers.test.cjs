const { test } = require("node:test");
const assert = require("node:assert/strict");
const { comparePixels, assertRasterRepeat, assertFrameRepeat } = require("./frame-repeat-helpers.cjs");
test("strict full-region pixel repeat guard accepts isolated 8-bit rounding only", () => {
  const original = new Uint8ClampedArray(10000 * 4).fill(100);
  const tiny = original.slice(); tiny[4] += 3; tiny[9] -= 1;
  assert.doesNotThrow(() => assertRasterRepeat(comparePixels(original, tiny), "tiny"));
  const singleVisible = original.slice(); singleVisible[4] += 4;
  assert.throws(() => assertRasterRepeat(comparePixels(original, singleVisible), "single changed channel"));
  const global = original.slice(); for(let i = 0; i < global.length; i += 4) global[i]++;
  assert.throws(() => assertRasterRepeat(comparePixels(original, global), "region shift"));
  const equalSum = original.slice(); equalSum[4] += 80; equalSum[8] -= 80;
  assert.throws(() => assertRasterRepeat(comparePixels(original, equalSum), "same aggregate but different pixels"));
  const alpha = original.slice(); alpha[7]++;
  assert.throws(() => assertRasterRepeat(comparePixels(original, alpha), "alpha"));
  assert.throws(() => comparePixels(original, original.slice(4)));
  assert.throws(() => assertFrameRepeat({diff:comparePixels(original, original),before:{scene:"3d",shot:"pose"},after:{scene:"3d",shot:"different"}}, "metadata changed"));
});
