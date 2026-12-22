// Regenerate the draft swatches in ui/js/ringside-art.js. Run from the repo
// root with Node and ImageMagick. This reads artwork and prints JS to stdout.
// RM001–044 have dedicated photos. The rest use 10 × 10 illustrated sheets.
const { execFileSync } = require("node:child_process");
const directory = require("../assets/scouting/directory.json");
const samples = [
  // x, y, width, height, expected palette in 160 px cells
  [56, 75, 12, 12, ["#754c3e", "#8c5c45", "#ac7350", "#cb956d", "#e7af87", "#efc7a1"]],
  [72, 133, 15, 12, ["#354c66", "#43486d", "#774465", "#8b483f", "#2c6660"]],
  [47, 144, 5, 6, ["#e6bd6a", "#88b8b8", "#eddbcb", "#e9855c"]],
];
const swatch = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((n) => parseInt(n, 16));
// Hair is drawn in one of six flat colours, over a part of the cell that depends
// on the haircut. Count matching pixels instead of reading one spot. A beard is
// the same colour, 85 percent opaque, over the jaw, the collar and the backdrop.
const hairTones = ["#201b22", "#402c2b", "#7a3b2e", "#ba8a58", "#dcd3b3", "#443a46"];
const backdrop = [43, 56, 71];
let page, pixels;
let codes = "";
let hair = "";
for (const { id } of directory.slice(44)) {
  const n = Number(id.slice(2)) - 1;
  if (n !== 44 + codes.length / 3) throw Error("Missing or out-of-order ID " + id);
  if (page !== Math.floor(n / 100)) {
    page = Math.floor(n / 100);
    pixels = execFileSync("convert", ["assets/scouting/page-" + page + ".webp", "-depth", "8", "rgb:-"], {
      maxBuffer: 1e7,
    });
    if (pixels.length !== 1600 * 1600 * 3) throw Error("Unexpected sheet size");
  }
  const origin = ((Math.floor(n / 10) % 10) * 160 * 1600 + (n % 10) * 160) * 3;
  for (const [x0, y0, width, height, palette] of samples) {
    // Median per channel to ignore isolated WebP artefacts on a contour.
    const rgb = [0, 1, 2].map((channel) => {
      const values = [];
      for (let y = y0; y < y0 + height; y++)
        for (let x = x0; x < x0 + width; x++) values.push(pixels[origin + (y * 1600 + x) * 3 + channel]);
      return values.sort((a, b) => a - b)[values.length >> 1];
    });
    const distances = palette.map((hex) => Math.hypot(...swatch(hex).map((v, i) => v - rgb[i])));
    const nearest = Math.min(...distances);
    if (nearest > 20) throw Error("Unrecognised swatch on " + id + " " + rgb);
    codes += distances.indexOf(nearest);
  }
  // Only count the middle of a solid patch, so the dark outlines are left out.
  const count = (x0, y0, x1, y1, colours, near) => {
    const like = (x, y) => {
      const at = origin + (y * 1600 + x) * 3;
      return colours.some((c) => Math.hypot(...c.map((v, i) => v - pixels[at + i])) < near);
    };
    let n = 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++)
        if (like(x, y) && like(x - 2, y) && like(x + 2, y) && like(x, y - 2) && like(x, y + 2)) n++;
    return n;
  };
  const amounts = hairTones.map((hex) => count(24, 2, 136, 54, [swatch(hex)], 9));
  const most = Math.max(...amounts);
  const tone = amounts.indexOf(most);
  if (most < 90) throw Error("Unrecognised hair on " + id + " " + amounts);
  const skin = swatch(samples[0][4][codes.at(-3)]);
  const shirt = swatch(samples[1][4][codes.at(-2)]);
  const blends = [skin, shirt, backdrop]
    .map((under) => swatch(hairTones[tone]).map((v, i) => v * 0.85 + under[i] * 0.15))
    .filter((c) => [skin, shirt].every((other) => Math.hypot(...c.map((v, i) => v - other[i])) > 15));
  const beard = count(40, 84, 112, 124, blends, 10);
  if (beard > 4 && beard < 60) throw Error("Unclear beard on " + id + " " + beard);
  hair += (tone + (beard >= 60 ? 6 : 0)).toString(12);
}
console.log("  const draftPalette = [");
for (const sample of samples) console.log("    " + JSON.stringify(sample[4]).replaceAll(",", ", ") + ",");
console.log("  ];\n  const draftCodes = [");
for (const chunk of codes.match(/.{1,90}/g)) console.log('    "' + chunk + '",');
console.log('  ].join("");');
console.log("  const hairTones = " + JSON.stringify(hairTones).replaceAll(",", ", ") + ";");
console.log("  const draftHair = [");
for (const chunk of hair.match(/.{1,90}/g)) console.log('    "' + chunk + '",');
console.log('  ].join("");');
