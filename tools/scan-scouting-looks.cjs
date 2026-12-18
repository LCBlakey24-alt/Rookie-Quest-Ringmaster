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
let page, pixels;
let codes = "";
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
}
console.log("  const draftPalette = [");
for (const sample of samples) console.log("    " + JSON.stringify(sample[4]).replaceAll(",", ", ") + ",");
console.log("  ];\n  const draftCodes = [");
for (const chunk of codes.match(/.{1,90}/g)) console.log('    "' + chunk + '",');
console.log('  ].join("");');
