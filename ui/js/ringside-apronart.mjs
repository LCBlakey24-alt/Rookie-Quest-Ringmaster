// Artwork for the ring's apron: the promotion's own print, and one for each
// sponsor that can buy its name on the ring. Every brand is invented for the
// game and every emblem is drawn here from plain shapes. Nothing in this file
// needs Three.js, so the match, the booking pages and the Arena Workshop all
// print the same panel.
const tau = 2 * Math.PI;
const navy = "#0b1324";
const cream = "#f7f8fb";

// The printed panel in pixels. It covers a skirt 5.39 m long.
export const panel = { width: 1536, height: 224 };

// Which print hangs on each side of the ring. The sponsor takes every other
// side from `first`, the one that faces the main camera, so any two
// neighbouring sides show both names. A ring with an odd number of sides has
// one pair of neighbours alike.
export function apronPlan(sides, sponsor, first = 0) {
  return Array.from({ length: sides }, (_, i) =>
    sponsor && (i + first) % 2 === 0 ? "sponsor" : "promotion",
  );
}

// Colours -------------------------------------------------------------------

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (a, b, share) => {
  const to = channels(b);
  return hex(channels(a).map((v, i) => v + (to[i] - v) * share));
};
export function luminance(colour) {
  const [r, g, b] = channels(colour).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

// A sponsor's inks: `trim` for the welts, `small` for its slogan. A deep or mid colour fills the cloth under pale
// lettering, darkened until the lettering reads. A bright one would glare
// beside the canvas, so it becomes the lettering on a dark cloth instead.
export const readable = 5;
export function apronInks(colour) {
  if (luminance(colour) > 0.36) {
    const field = mix("#0a0e18", colour, 0.1);
    const trim = mix(colour, cream, 0.45);
    return { field, shade: mix(field, "#000000", 0.5), ink: colour, trim, small: trim };
  }
  let field = colour;
  while (contrast(field, cream) < readable) field = mix(field, "#000000", 0.05);
  return {
    field,
    shade: mix(field, "#000000", 0.45),
    ink: cream,
    trim: mix(colour, cream, 0.5),
    small: cream,
  };
}

// Emblems -------------------------------------------------------------------
// Each is a list of shapes in a 100 by 100 box, painted in order in one flat
// ink. A shape that starts with "~" is painted in the plate's colour, which
// cuts it out of the ones before it.

const f = (v) => +v.toFixed(2);
const poly = (...points) => "M" + points.map(([x, y]) => f(x) + " " + f(y)).join("L") + "Z";
const box = (x, y, w, h) => poly([x, y], [x + w, y], [x + w, y + h], [x, y + h]);
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const pill = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}` +
  `H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
function bar(x1, y1, x2, y2, width) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const u = ((y1 - y2) / length) * (width / 2),
    v = ((x2 - x1) / length) * (width / 2);
  return poly([x1 + u, y1 + v], [x2 + u, y2 + v], [x2 - u, y2 - v], [x1 - u, y1 - v]);
}
const around = (n, draw) => Array.from({ length: n }, (_, i) => draw((i / n) * tau, i));
const polar = (angle, r, x = 50, y = 50) => [x + Math.sin(angle) * r, y - Math.cos(angle) * r];
const star = (x, y, outer, inner, points) =>
  poly(...around(points * 2, (angle, i) => polar(angle, i % 2 ? inner : outer, x, y)));
// A wheel with square teeth, or with raked ones like a saw's.
const cog = (outer, inner, teeth, raked) =>
  poly(
    ...around(teeth, (angle) => {
      const step = tau / teeth;
      return raked
        ? [polar(angle, outer), polar(angle + step * 0.16, inner)]
        : [
            polar(angle, outer),
            polar(angle + step * 0.5, outer),
            polar(angle + step * 0.55, inner),
            polar(angle + step * 0.95, inner),
          ];
    }).flat(),
  );
const bolt = "M54 34L33 55H47L42 68L64 46H50Z";
export const emblems = {
  // A steel trap.
  ironjaw: [
    "M10 16H90V40L80 57L70 42L60 57L50 42L40 57L30 42L20 57L10 40Z",
    "M20 86H80V74L70 60L60 74L50 60L40 74L30 60L20 74Z",
  ],
  // A stacked burger.
  "big-ottos": [
    "M12 44C12 22 30 14 50 14S88 22 88 44Z",
    "~" + disc(36, 30, 3) + disc(52, 25, 3) + disc(66, 32, 3),
    pill(8, 49, 84, 12, 6),
    pill(13, 65, 74, 6, 3),
    "M12 75H88C88 84 82 88 74 88H26C18 88 12 84 12 75Z",
  ],
  // A ring spanner.
  copperline: [
    bar(28, 72, 66, 34, 15),
    disc(70, 30, 21),
    "~" + bar(70, 30, 90, 10, 15),
    disc(27, 73, 16),
    "~" + disc(27, 73, 7),
  ],
  // A tyre.
  northgate: [cog(44, 38, 20), "~" + disc(50, 50, 25), disc(50, 50, 19), "~" + disc(50, 50, 6)],
  // An umbrella.
  halcyon: [
    "M8 52C8 28 27 13 50 13S92 28 92 52C85 45 77 45 71 52C64 45 57 45 50 52C43 45 36 45 29 52C23 45 15 45 8 52Z",
    box(48, 7, 4, 9),
    "M53 48V78A12 12 0 0 1 29 78H35A6 6 0 0 0 47 78V48Z",
  ],
  // A tooth.
  brightwell: [
    "M50 22C39 11 16 12 16 38C16 56 25 60 27 76C29 92 40 92 42 76C44 60 56 60 58 76C60 92 71 92 73 76C75 60 84 56 84 38C84 12 61 11 50 22Z",
  ],
  // A horseshoe.
  thunderhoof: [
    "M16 12H36V46C36 58 42 65 50 65S64 58 64 46V12H84V50C84 74 69 90 50 90S16 74 16 50Z",
    "~" +
      disc(26, 24, 3) +
      disc(26, 40, 3) +
      disc(30, 58, 3) +
      disc(74, 24, 3) +
      disc(74, 40, 3) +
      disc(70, 58, 3),
  ],
  // An aircraft from above.
  kestrel: [
    "M50 6C55 6 57 15 57 25V37L93 58V68L57 57V76L69 85V92L50 87L31 92V85L43 76V57L7 68V58L43 37V25C43 15 45 6 50 6Z",
  ],
  // A maple leaf.
  "maple-rye": [
    "M50 7L58 23L70 17L66 40L80 30L84 40L95 42L77 60L81 69L54 65L53 93H47L46 65L19 69L23 60L5 42L16 40L20 30L34 40L30 17L42 23Z",
  ],
  // A battery.
  "volt-harbor": [pill(8, 26, 76, 48, 7), "~" + pill(15, 33, 62, 34, 3), box(86, 41, 8, 18), bolt],
  // A rev counter.
  redline: [
    disc(50, 54, 42) + disc(50, 54, 32),
    "~" + poly([50, 54], [8, 100], [92, 100]),
    ...[-1.9, -1.2, -0.5, 0.2].map((a) => bar(...polar(a, 28, 50, 54), ...polar(a, 21, 50, 54), 4)),
    bar(50, 54, 70, 32, 6),
    disc(50, 54, 8),
  ],
  // Soap bubbles.
  sudsworth: [
    disc(38, 58, 30) + disc(38, 58, 23),
    disc(73, 32, 20) + disc(73, 32, 14),
    disc(80, 74, 11) + disc(80, 74, 6),
    disc(30, 50, 5),
    disc(68, 27, 3.5),
  ],
  // A bear's paw.
  grizzlygrip: [
    "M50 48C67 48 79 64 75 78C71 90 60 84 50 84S29 90 25 78C21 64 33 48 50 48Z",
    disc(18, 48, 10),
    disc(37, 30, 11),
    disc(63, 30, 11),
    disc(82, 48, 10),
    poly([13, 36], [15, 24], [22, 36]),
    poly([32, 17], [36, 5], [41, 17]),
    poly([59, 17], [64, 5], [68, 17]),
    poly([78, 36], [85, 24], [87, 36]),
  ],
  // A lantern.
  lanternline: [
    "M32 24A18 18 0 0 1 68 24H61A11 11 0 0 0 39 24Z",
    "M34 25H66L73 36H27Z",
    pill(27, 39, 46, 40, 4),
    "~" + pill(34, 44, 32, 30, 2),
    "M50 46C59 57 58 68 50 71C42 68 41 57 50 46Z",
    box(22, 82, 56, 9),
  ],
  // A chilli.
  pepperjack: [
    "M65 24C82 28 88 46 77 62C65 80 40 92 10 88C34 81 45 67 47 50C49 34 53 24 65 24Z",
    "M61 22C60 13 65 7 74 7L77 14C71 14 69 17 70 23Z",
  ],
  // Two peaks with snow on the taller.
  "summit-peak": ["M4 84L38 18L56 52L66 36L96 84Z", "~M38 27L49 48L42 46L37 53L32 46L27 49Z"],
  // An anchor.
  "old-anchor": [
    disc(50, 18, 11) + disc(50, 18, 5),
    box(46, 27, 8, 58),
    pill(28, 35, 44, 8, 3),
    "M8 74L12 54L30 60L23 66C28 77 38 83 50 83S72 77 77 66L70 60L88 54L92 74L84 70C77 85 65 93 50 93S23 85 16 70Z",
  ],
  // A loaded barbell.
  crankhouse: [
    box(6, 46, 88, 8),
    pill(24, 20, 12, 60, 3),
    pill(64, 20, 12, 60, 3),
    pill(11, 31, 10, 38, 3),
    pill(79, 31, 10, 38, 3),
  ],
  // A hammer in pixels.
  "pixel-forge": ["M8 12H68V22H92V42H68V52H48V72H58V92H18V72H28V52H8Z"],
  // Two rivers, one above the other.
  "two-rivers": [18, 42, 66].map(
    (y, i) =>
      `M${8 + i * 3} ${y + 8}C22 ${y - 6} 36 ${y - 6} 50 ${y + 6}S78 ${y + 18} ${92 - i * 3} ${y + 4}V${y + 16}` +
      `C78 ${y + 30} 64 ${y + 30} 50 ${y + 18}S22 ${y + 6} ${8 + i * 3} ${y + 20}Z`,
  ),
  // A moustache.
  "dapper-dans": [
    "M50 44C42 31 25 31 19 46C15 56 9 57 3 52C7 71 28 76 42 64C46 61 49 57 50 53C51 57 54 61 58 64C72 76 93 71 97 52C91 57 85 56 81 46C75 31 58 31 50 44Z",
  ],
  // An arched bridge.
  stonebridge: [
    "M4 40H96V54H90V82H76C76 66 65 55 50 55S24 66 24 82H10V54H4Z",
    ...[8, 26, 44, 62, 80].map((x) => box(x, 28, 12, 9)),
  ],
  // An apple.
  haymaker: [
    "M50 34C60 23 86 25 86 51C86 73 69 92 58 90C53 89 47 89 42 90C31 92 14 73 14 51C14 25 40 23 50 34Z",
    "M47 31C46 21 50 13 57 8L62 13C56 17 53 23 53 31Z",
    "M61 25C64 14 76 11 86 13C82 24 71 29 61 25Z",
  ],
  // A snowflake.
  "glacier-mint": around(6, (a) => [
    bar(50, 50, ...polar(a, 43), 6),
    bar(...polar(a, 25), ...polar(a + 0.42, 38), 5),
    bar(...polar(a, 25), ...polar(a - 0.42, 38), 5),
  ]).flat(),
  // A lorry.
  roadhog: [
    pill(4, 24, 56, 42, 3),
    "M63 38H79L95 53V66H63Z",
    "~M68 43H77L86 53H68Z",
    ...[20, 42, 80].flatMap((x) => ["~" + disc(x, 70, 12), disc(x, 70, 9), "~" + disc(x, 70, 3.5)]),
  ],
  // An owl.
  nightowl: [
    "M18 14L34 25C44 21 56 21 66 25L82 14C87 33 87 50 82 64C76 82 63 91 50 91S24 82 18 64C13 50 13 33 18 14Z",
    "~" + disc(36, 46, 14),
    "~" + disc(64, 46, 14),
    disc(36, 46, 7),
    disc(64, 46, 7),
    "~" + poly([50, 55], [57, 64], [50, 76], [43, 64]),
  ],
  // A peak inside a peak.
  "apex-loans": ["M50 8L94 86H6Z", "~M50 38L68 72H32Z"],
  // A roll of tape.
  "turnbuckle-tape": [
    disc(44, 46, 36),
    "~" + disc(44, 46, 22),
    disc(44, 46, 17),
    "~" + disc(44, 46, 12),
    poly([44, 68], [90, 68], [94, 74], [90, 82], [44, 82]),
  ],
  // A comet and its tail.
  comet: [
    star(66, 34, 28, 12, 5),
    poly([40, 34], [6, 60], [46, 46]),
    poly([48, 50], [8, 92], [58, 56]),
    poly([60, 60], [36, 94], [70, 60]),
  ],
  // A globe.
  meridian: [
    disc(50, 50, 43) + disc(50, 50, 36),
    "M50 10C76 30 76 70 50 90C24 70 24 30 50 10ZM50 19C68 36 68 64 50 81C32 64 32 36 50 19Z",
    box(10, 47, 80, 6),
    box(47, 10, 6, 80),
  ],
  // A circular saw.
  sawtooth: [cog(46, 34, 14, true), "~" + disc(50, 50, 20), disc(50, 50, 15), "~" + disc(50, 50, 6)],
  // A slice with a seven in it.
  "lucky-seven": [
    "M8 22C32 8 68 8 92 22L88 30C66 18 34 18 12 30Z",
    "M15 34C36 24 64 24 85 34L50 94Z",
    "~M37 36H64V43C56 51 52 60 51 70H42C43 60 47 51 53 45H37Z",
  ],
  // A bird in flight.
  bluebird: [
    "M6 26C24 24 40 32 48 44C54 26 68 13 90 10C86 20 84 27 84 34L95 38L84 43C82 63 66 76 48 76L30 92V74C17 67 8 50 6 26Z",
    "~" + disc(75, 34, 3.5),
  ],
  // A volcano.
  vulcan: [
    "M36 44H64L94 90H6Z",
    "~M42 44H58L56 60L51 54L46 66Z",
    "M50 6C63 19 64 32 50 38C36 32 38 20 45 17C46 21 48 22 49 21C52 17 52 11 50 6Z",
  ],
  // A lighthouse.
  "harbor-light": [
    "M41 36H59L67 90H33Z",
    "~M39 48H61L62.500 59H37.500Z",
    "~M36 70H64L65.500 81H34.500Z",
    box(42, 20, 16, 13),
    poly([50, 6], [64, 18], [36, 18]),
    poly([64, 24], [95, 12], [95, 38]),
    poly([36, 24], [5, 12], [5, 38]),
  ],
  // A bursting shell.
  "screamin-eagle": around(12, (a, i) => [
    bar(...polar(a, 13), ...polar(a, i % 2 ? 29 : 37), 5),
    disc(...polar(a, i % 2 ? 36 : 44), 4),
  ])
    .flat()
    .concat(disc(50, 50, 7)),
  // A crown.
  "crown-anvil": [
    "M14 72L8 32L30 50L50 18L70 50L92 32L86 72Z",
    disc(8, 29, 5),
    disc(50, 14, 6),
    disc(92, 29, 5),
    box(14, 77, 72, 10),
    "~" + poly([50, 48], [57, 57], [50, 66], [43, 57]),
  ],
  // A video cassette.
  backlot: [
    pill(5, 24, 90, 54, 5),
    "~" + pill(14, 34, 72, 28, 3),
    disc(32, 48, 12),
    disc(68, 48, 12),
    "~" + disc(32, 48, 5),
    "~" + disc(68, 48, 5),
    box(44, 45, 12, 6),
    "~" + box(26, 69, 48, 3),
  ],
  // A paling fence.
  steelbrook: [
    ...[8, 26, 44, 62, 80].map((x) => poly([x, 24], [x + 6, 12], [x + 12, 24], [x + 12, 90], [x, 90])),
    box(4, 34, 92, 8),
    box(4, 68, 92, 8),
  ],
  // A drop with a wave in it.
  tidal: [
    "M50 6C67 31 82 46 82 62C82 81 67 93 50 93S18 81 18 62C18 46 33 31 50 6Z",
    "~M25 62C33 53 42 53 50 61S67 69 75 60V69C67 78 58 78 50 70S33 62 25 71Z",
  ],
};

function emblem(c, id, x, y, size, ink, plate) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 100, size / 100);
  for (const shape of emblems[id]) {
    const cut = shape[0] === "~";
    c.fillStyle = cut ? plate : ink;
    c.fill(new Path2D(cut ? shape.slice(1) : shape), "evenodd");
  }
  c.restore();
}

// Printing ------------------------------------------------------------------

function dot(c, x, y, radius, colour) {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fill();
}

export function chevrons(c, x, y, h, accent) {
  for (const colour of [accent, "#ebf4fc", accent]) {
    c.strokeStyle = colour;
    c.lineWidth = h * 0.17;
    c.beginPath();
    c.moveTo(x, y - h / 2);
    c.lineTo(x + h * 0.39, y);
    c.lineTo(x, y + h / 2);
    c.stroke();
    x += h * 0.31;
  }
}

// The welts and eyelets are part of the cloth, so every print has them.
function welts(c, w, h, accent) {
  c.fillStyle = accent;
  for (const y of [16, h - 22]) c.fillRect(0, y, w, 6);
  for (let x = 24; x < w; x += 62) {
    dot(c, x, 9, 5, "#879ab3");
    dot(c, x, 9, 3, "#071123");
  }
}

// `second` is the promotion's other colour. The cloth is then a dark shade of
// the first, instead of navy, and the trim is in the second.
export function printPromotion(c, w, h, { name, accent, second }) {
  const cloth = second
    ? [0.12, 0.4, 0.22].map((v) => mix("#04070f", accent, v))
    : ["#050c18", "#1d3051", navy];
  const fill = c.createLinearGradient(0, 0, 0, h);
  [0, 0.35, 1].forEach((at, i) => fill.addColorStop(at, cloth[i]));
  accent = second ?? accent;
  c.fillStyle = fill;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    c.fillStyle = "#42587966";
    for (let x = -60; x < 420; x += 36) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 19, 0);
      c.lineTo(x - 90, h);
      c.lineTo(x - 109, h);
      c.fill();
    }
    chevrons(c, 53, h / 2, 160, accent);
    c.restore();
  }
  welts(c, w, h, accent);
  c.textAlign = "center";
  c.fillStyle = "#f5f7ff";
  c.font = "italic 900 100px Arial";
  c.shadowColor = "#010614";
  c.shadowOffsetY = 5;
  c.fillText(name, w / 2, 132, 1040);
  c.font = "bold 25px Arial";
  c.fillStyle = accent;
  c.fillText("P R O   W R E S T L I N G", w / 2, 174);
}

// How each brand sets its name, and what fills the ends of its panel.
const faces = {
  drive: (px) => `italic 900 ${px}px Arial`,
  block: (px) => `900 ${px}px Arial`,
  serif: (px) => `bold ${px}px Georgia, serif`,
};
const settings = {
  ironjaw: ["drive", "slash"],
  "big-ottos": ["block", "badge"],
  copperline: ["block", "slash"],
  northgate: ["drive", "slash"],
  halcyon: ["serif", "badge"],
  brightwell: ["block", "badge"],
  thunderhoof: ["block", "pair"],
  kestrel: ["drive", "slash"],
  "maple-rye": ["serif", "badge"],
  "volt-harbor": ["drive", "slash"],
  redline: ["drive", "slash"],
  sudsworth: ["block", "badge"],
  grizzlygrip: ["block", "pair"],
  lanternline: ["block", "badge"],
  pepperjack: ["drive", "pair"],
  "summit-peak": ["block", "badge"],
  "old-anchor": ["serif", "badge"],
  crankhouse: ["block", "pair"],
  "pixel-forge": ["block", "pair"],
  "two-rivers": ["serif", "badge"],
  "dapper-dans": ["serif", "badge"],
  stonebridge: ["serif", "badge"],
  haymaker: ["drive", "badge"],
  "glacier-mint": ["block", "pair"],
  roadhog: ["drive", "slash"],
  nightowl: ["block", "badge"],
  "apex-loans": ["drive", "slash"],
  "turnbuckle-tape": ["block", "slash"],
  comet: ["drive", "slash"],
  meridian: ["serif", "badge"],
  sawtooth: ["block", "slash"],
  "lucky-seven": ["drive", "badge"],
  bluebird: ["block", "badge"],
  vulcan: ["block", "slash"],
  "harbor-light": ["serif", "badge"],
  "screamin-eagle": ["drive", "pair"],
  "crown-anvil": ["serif", "badge"],
  backlot: ["drive", "slash"],
  steelbrook: ["block", "slash"],
  tidal: ["drive", "badge"],
};
// Lettering stays inside this width, clear of the artwork at both ends.
export const lettering = 930;

// Break a long name into the two most even lines.
export function twoLines(name) {
  const words = name.split(" ");
  let best = [name];
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (best.length < 2 || Math.max(...pair.map((s) => s.length)) <= Math.max(...best.map((s) => s.length)))
      best = pair;
  }
  return best;
}

function ends(c, w, h, id, style, { field, shade, ink, trim }) {
  const middle = h / 2 - 1;
  for (const side of [0, 1]) {
    // Mirror the panels, never the emblem: some of them have a front.
    const at = (x) => (side ? w - x : x);
    if (style === "slash") {
      const slant = (from, to, colour) => {
        c.fillStyle = colour;
        c.beginPath();
        c.moveTo(at(from + 34), 22);
        c.lineTo(at(to + 34), 22);
        c.lineTo(at(to - 34), h - 22);
        c.lineTo(at(from - 34), h - 22);
        c.fill();
      };
      slant(-60, 196, ink);
      slant(212, 226, trim);
      slant(240, 247, trim);
      emblem(c, id, at(98), middle, 142, field, ink);
    } else if (style === "pair") {
      dot(c, at(98), middle, 74, shade);
      dot(c, at(232), middle, 50, shade);
      emblem(c, id, at(98), middle, 112, ink, shade);
      emblem(c, id, at(232), middle, 74, trim, shade);
    } else {
      dot(c, at(136), middle, 86, trim);
      dot(c, at(136), middle, 80, field);
      dot(c, at(136), middle, 74, ink);
      emblem(c, id, at(136), middle, 104, field, ink);
    }
  }
}

export function printSponsor(c, w, h, sponsor) {
  const inks = apronInks(sponsor.colour);
  const [face, style] = settings[sponsor.id];
  const font = faces[face];
  const fill = c.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, inks.shade);
  fill.addColorStop(0.35, inks.field);
  fill.addColorStop(0.72, inks.field);
  fill.addColorStop(1, inks.shade);
  c.fillStyle = fill;
  c.fillRect(0, 0, w, h);
  ends(c, w, h, sponsor.id, style, inks);
  welts(c, w, h, inks.trim);
  c.textAlign = "center";
  const name = sponsor.name.toUpperCase();
  // The largest size that fits, squeezing the letters by a tenth at most.
  const size = (text, most) => {
    c.font = font(most);
    const wide = c.measureText(text)?.width || 0;
    return Math.min(most, Math.floor((most * lettering * 1.1) / Math.max(wide, 1)));
  };
  const whole = size(name, 118);
  const lines = whole < 84 ? twoLines(name) : [name];
  const px = lines.length > 1 ? Math.min(...lines.map((line) => size(line, 75))) : whole;
  c.font = font(px);
  c.fillStyle = inks.ink;
  c.shadowColor = inks.shade;
  c.shadowOffsetY = 4;
  if (lines.length > 1) lines.forEach((line, i) => c.fillText(line, w / 2, 85 + i * 65, lettering));
  else c.fillText(name, w / 2, 101 + px * 0.33, lettering);
  c.shadowColor = "transparent";
  c.shadowOffsetY = 0;
  c.font = lines.length > 1 ? "bold 23px Arial" : "bold 30px Arial";
  c.fillStyle = inks.small;
  c.fillText(sponsor.tagline.toUpperCase(), w / 2, lines.length > 1 ? 185 : 182, lettering);
}

// Whether there is artwork for this sponsor. Saves can name one that is not
// on the list any more; the promotion's own print hangs there instead.
export const hasArt = (sponsor) =>
  !!sponsor && Object.hasOwn(emblems, sponsor.id) && Object.hasOwn(settings, sponsor.id);

// Print one whole panel on a canvas of any size, for the booking pages.
export function printPanel(canvas, design) {
  const c = canvas.getContext("2d");
  c.save();
  c.scale(canvas.width / panel.width, canvas.height / panel.height);
  if (design.sponsor) printSponsor(c, panel.width, panel.height, design.sponsor);
  else printPromotion(c, panel.width, panel.height, design);
  c.restore();
}
