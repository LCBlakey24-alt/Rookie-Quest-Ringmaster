/*
  Draws the logos of the ready-made promotions and the underground leagues into
  assets/world/promotions:

    node tools/build_world_logos.cjs <folder of fonts> [country or league…]

  Each logo is the promotion's initials over a plain shape in its two colours.
  A league's looks sprayed on through a stencil. The shapes are drawn here. The lettering is set in open fonts (SIL Open Font
  License) from github.com/google/fonts. The project keeps only a cut-down copy of
  each (assets/fonts, for the game's screens), so put the full .ttf files named in
  FACES in one folder first. Needs Playwright's Chromium.
*/
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const { chromium } = require("playwright");
const root = path.join(__dirname, ".."),
  [fonts, ...only] = process.argv.slice(2);
const window = {},
  context = vm.createContext({ window });
for (const file of ["world-art", "world-shows", "underground"])
  vm.runInContext(fs.readFileSync(path.join(root, `ui/js/${file}.js`), "utf8"), context);
const world = vm.runInContext("RingmasterWorld", context);

const cream = "#f4ecd8",
  navy = "#040912",
  FACES = {
    US: "RussoOne-Regular",
    CA: "SquadaOne-Regular",
    MX: "Bangers-Regular",
    BR: "LilitaOne-Regular",
    AR: "Goldman-Bold",
    GB: "AlfaSlabOne-Regular",
    DE: "BlackOpsOne-Regular",
    FR: "Anton-Regular",
    ES: "BarlowCondensed-BlackItalic",
    IT: "PassionOne-Black",
    JP: "RacingSansOne-Regular",
    KR: "Audiowide-Regular",
    CN: "Sarpanch-Black",
    IN: "RubikMonoOne-Regular",
    AU: "SairaStencilOne-Regular",
    NZ: "Staatliches-Regular",
    ZA: "Kanit-BlackItalic",
    EG: "Notable-Regular",
    NG: "BowlbyOne-Regular",
    AE: "StalinistOne-Regular",
    OMW: "RubikSprayPaint-Regular",
    LGW: "BigShouldersStencil[opsz,wght]",
    DEW: "Knewave-Regular",
    RYW: "SedgwickAveDisplay-Regular",
    OBW: "HoltwoodOneSC-Regular",
    NSW: "Frijole-Regular",
  };
const n = (v) => Math.round(v * 10) / 10;
const range = (count) => Array.from({ length: count }, (_, i) => i);
const polar = (x, y, r, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return `${n(x + Math.sin(a) * r)} ${n(y - Math.cos(a) * r)}`;
};
const mix = (a, b, t) =>
  "#" +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
const dark = (colour, t = 0.5) => mix(colour, navy, t);
const path_ = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const shape = (points, fill, more) => path_(`M${points.join("L")}Z`, fill, more);
const line = (d, colour, width, cap = "butt") =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="${cap === "round" ? "round" : "miter"}"/>`;
const disc = (x, y, r, fill, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const ring = (x, y, r, colour, width) => disc(x, y, r, "none", `stroke="${colour}" stroke-width="${width}"`);
const star = (x, y, r, fill, points = 5, waist = 0.42, turned = 0) =>
  shape(
    range(points * 2).map((i) => polar(x, y, i % 2 ? r * waist : r, turned + (i * 180) / points)),
    fill,
  );
const regular = (x, y, r, sides, fill, more, turned = 0) =>
  shape(
    range(sides).map((i) => polar(x, y, r, turned + (i * 360) / sides)),
    fill,
    more,
  );
let made = 0;
// A face in two flat tones, split `at` of the way down.
const split = (top, bottom, at = 0.52) => {
  const id = "s" + ++made;
  return [
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="${at}" stop-color="${top}"/><stop offset="${at}" stop-color="${bottom}"/></linearGradient>`,
    `url(#${id})`,
  ];
};
const clip = (d, inner) => {
  const id = "c" + ++made;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
};
/*
  The initials, stretched to fill the box exactly. `rim` is the outline,
  `block` the colour of the block they stand out by, `deep` how far.
*/
const letters = (text, [x, y, w, h], { fill = cream, rim, block, deep = 14, lean = 0, edge = 13 } = {}) => {
  const word = (more) => `<text ${more}>${text}</text>`,
    sunk = range(deep),
    room = 8 + edge + (rim ? 7 : 0);
  // The outline stays inside the picture.
  const slant = (Math.tan((Math.abs(lean) * Math.PI) / 180) * h) / 2,
    left = Math.max(x, room + slant);
  [x, w] = [left, 512 - left * 2];
  return `<g data-box="${[x, y, w, h].join()}" data-lean="${lean}">
    ${rim ? sunk.map((i) => word(`class="t" fill="${rim}" stroke="${rim}" data-stroke="${edge * 2 + 14}" data-drop="${i}"`)).join("") : ""}
    ${sunk.map((i) => word(`class="t" fill="${navy}" stroke="${navy}" data-stroke="${edge * 2}" data-drop="${i}"`)).join("")}
    ${block ? sunk.map((i) => word(`class="t" fill="${block}" data-drop="${i}"`)).join("") : ""}
    ${word(`class="t" fill="${fill}" data-drop="0"`)}</g>`;
};
const small = (text, y, size, gap, fill = cream, more = "") =>
  `<text x="256" y="${y}" text-anchor="middle" font-family="Inter Display" font-weight="800" font-size="${size}" letter-spacing="${gap}" fill="${fill}" ${more}>${text}</text>`;

// Paint through a stencil on to a rough wall: a wandering edge and bare spots.
const sprayed = (art) =>
  `<filter id="rough" x="0" y="0" width="1" height="1">
    <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="4" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="9" result="worn"/>
    <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="4" seed="9"/>
    <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -15 0 0 10.6" result="bare"/>
    <feComposite in="worn" in2="bare" operator="in"/></filter><g filter="url(#rough)">${art}</g>`;

const wide = "M256 34 452 92V262C452 372 366 446 256 484 146 446 60 372 60 262V92Z";
const logos = {
  US: (a, b, t) => {
    const [def, face] = split(cream, "#d9cfb6");
    return (
      def +
      clip(
        wide,
        `<rect width="256" height="512" fill="${a}"/><rect x="256" width="256" height="512" fill="${b}"/>`,
      ) +
      line(wide, cream, 14) +
      line("M256 60 428 111V262C428 358 354 424 256 458 158 424 84 358 84 262V111Z", navy, 9) +
      star(256, 122, 42, cream) +
      star(172, 134, 22, cream) +
      star(340, 134, 22, cream) +
      letters(t, [18, 190, 476, 158], { fill: face, rim: navy, block: "#8c8571", lean: -9 }) +
      star(256, 412, 20, cream)
    );
  },
  CA: (a, b, t) =>
    regular(256, 256, 244, 6, a) +
    regular(256, 256, 218, 6, navy) +
    clip(
      `M${range(6)
        .map((i) => polar(256, 256, 206, i * 60))
        .join("L")}Z`,
      shape(["0 330", "130 150", "196 236", "256 96", "330 226", "390 160", "512 330"], dark(a, 0.45)) +
        shape(["130 150", "164 194", "134 206", "104 188"], cream) +
        shape(["256 96", "294 162", "262 178", "238 158", "222 176"], cream) +
        shape(["390 160", "424 202", "390 206", "362 190"], cream) +
        `<rect y="330" width="512" height="200" fill="${b}"/>`,
    ) +
    letters(t, [28, 204, 456, 170], { rim: a, block: dark(a, 0.35) }) +
    star(256, 420, 22, navy),
  MX: (a, b, t) =>
    path_(
      "M256 24C378 24 446 116 438 238 430 372 350 456 256 492 162 456 82 372 74 238 66 116 134 24 256 24Z",
      a,
    ) +
    clip(
      "M256 24C378 24 446 116 438 238 430 372 350 456 256 492 162 456 82 372 74 238 66 116 134 24 256 24Z",
      path_(
        "M0 0H200C150 90 120 150 40 170ZM512 0H312C362 90 392 150 472 170ZM0 320 160 350 210 512H0ZM512 320 352 350 302 512H512Z",
        b,
      ) + path_("M256 20 292 104 256 160 220 104Z", cream),
    ) +
    path_(
      "M112 226C160 180 222 200 240 262 200 288 138 282 112 226ZM400 226C352 180 290 200 272 262 312 288 374 282 400 226Z",
      navy,
    ) +
    path_("M200 402H312L296 442H216Z", navy, `stroke="${cream}" stroke-width="10" stroke-linejoin="round"`) +
    letters(t, [30, 176, 452, 196], { rim: navy, block: dark(b, 0.2), lean: 0 }),
  BR: (a, b, t) =>
    shape(["256 22", "498 256", "256 490", "14 256"], b) +
    shape(["256 54", "465 256", "256 458", "47 256"], navy) +
    disc(256, 256, 134, a) +
    clip("M122 256a134 134 0 1 0 268 0a134 134 0 1 0 -268 0Z", line("M90 330Q256 190 430 300", b, 30)) +
    letters(t, [20, 178, 472, 158], { rim: a, block: dark(b, 0.3), lean: -8 }),
  AR: (a, b, t) =>
    range(24)
      .map((i) =>
        shape(
          [
            polar(256, 256, 120, i * 15 - 5),
            polar(256, 256, i % 2 ? 214 : 246, i * 15),
            polar(256, 256, 120, i * 15 + 5),
          ],
          b,
        ),
      )
      .join("") +
    disc(256, 256, 164, navy) +
    clip(
      "M106 256a150 150 0 1 0 300 0a150 150 0 1 0 -300 0Z",
      `<rect width="512" height="512" fill="${a}"/><rect y="206" width="512" height="100" fill="${cream}"/>`,
    ) +
    letters(t, [16, 184, 480, 148], { rim: a, block: dark(a, 0.35) }),
  GB: (a, b, t) =>
    path_(
      "M256 92C318 116 376 118 436 108V272C436 380 356 446 256 490 156 446 76 380 76 272V108C136 118 194 116 256 92Z",
      a,
    ) +
    line(
      "M256 118C314 138 364 142 412 136V272C412 364 344 422 256 462 168 422 100 364 100 272V136C148 142 198 138 256 118Z",
      b,
      8,
    ) +
    path_("M178 92 158 22 212 56 256 10 300 56 354 22 334 92Z", b) +
    [158, 256, 354].map((x, i) => disc(x, i === 1 ? 12 : 22, 10, b)).join("") +
    line("M150 356Q256 420 362 356", b, 10, "round") +
    star(256, 420, 18, b) +
    letters(t, [24, 178, 464, 150], { rim: b, block: dark(b, 0.4) }),
  DE: (a, b, t) =>
    range(12)
      .map(
        (i) =>
          `<rect x="222" y="14" width="68" height="70" fill="${a}" transform="rotate(${i * 30} 256 256)"/>`,
      )
      .join("") +
    disc(256, 256, 208, a) +
    disc(256, 256, 170, navy) +
    disc(256, 256, 150, dark(a, 0.3)) +
    range(6)
      .map((i) => {
        const [x, y] = polar(256, 256, 189, 30 + i * 60).split(" ");
        return disc(x, y, 10, navy);
      })
      .join("") +
    letters(t, [16, 178, 480, 160], { fill: b, rim: navy, block: dark(b, 0.5), edge: 15 }),
  FR: (a, b, t) =>
    shape(["106 40", "236 40", "136 472", "6 472"], b) +
    shape(["250 40", "376 40", "276 472", "150 472"], cream) +
    shape(["390 40", "508 40", "408 472", "290 472"], a) +
    letters(t, [44, 116, 424, 282], { rim: navy, block: "#8c8571", lean: -7, edge: 15 }),
  ES: (a, b, t) =>
    path_(
      "M150 196C60 190 14 126 22 34 60 112 108 128 178 122 200 104 228 96 256 96S312 104 334 122C404 128 452 112 490 34 498 126 452 190 362 196Z",
      cream,
    ) +
    path_("M142 176 256 118 370 176 402 330 332 444 256 492 180 444 110 330Z", a) +
    path_("M256 118 370 176 402 330 332 444 256 492Z", dark(a, 0.22)) +
    path_("M206 424 256 404 306 424 290 456H222Z", navy) +
    disc(234, 436, 8, a) +
    disc(278, 436, 8, a) +
    letters(t, [30, 186, 452, 190], { rim: b, block: dark(b, 0.4) }),
  IT: (a, b, t) =>
    [-1, 1]
      .map((side) =>
        range(9)
          .map((i) => {
            const at = 200 - i * 21,
              [x, y] = polar(256, 256, 178, side * at).split(" ");
            return `<g transform="translate(${x} ${y}) rotate(${side * (at - 90)}) scale(${side * 0.86} 0.86)"><path d="M0 0C18-34 52-40 78-24 62 6 30 14 0 0ZM0 0C10 30 40 44 66 34 56 6 30-8 0 0Z" fill="${i % 2 ? b : mix(b, cream, 0.22)}"/></g>`;
          })
          .join(""),
      )
      .join("") +
    disc(256, 256, 164, navy) +
    disc(256, 256, 150, a) +
    disc(256, 256, 134, dark(a, 0.62)) +
    star(256, 150, 24, a) +
    star(256, 380, 24, a) +
    letters(t, [44, 184, 424, 158], { rim: a, block: dark(a, 0.35) }),
  JP: (a, b, t) =>
    disc(256, 236, 214, a) +
    clip(
      "M42 236a214 214 0 1 0 428 0a214 214 0 1 0 -428 0Z",
      range(4)
        .map((i) => `<rect y="${330 + i * 30}" width="512" height="${8 + i * 4}" fill="${navy}"/>`)
        .join(""),
    ) +
    letters(t, [14, 150, 484, 186], { fill: b, rim: navy, block: "#8f8a7c", lean: 0, edge: 15 }) +
    small("JAPAN RING WRESTLING", 484, 33, 1.4, b),
  KR: (a, b, t) =>
    shape(
      range(10).map((i) => polar(256, 262, i % 2 ? 126 : 250, i * 36)),
      a,
    ) +
    shape(
      range(10).map((i) => polar(256, 262, i % 2 ? 108 : 214, i * 36)),
      navy,
    ) +
    line(
      `M${range(10)
        .map((i) => polar(256, 262, i % 2 ? 92 : 182, i * 36))
        .join("L")}Z`,
      b,
      12,
    ) +
    letters(t, [12, 184, 488, 142], { rim: b, block: a }),
  CN: (a, b, t) =>
    regular(256, 256, 250, 8, b, "", 22.5) +
    regular(256, 256, 222, 8, navy, "", 22.5) +
    regular(256, 256, 206, 8, b, "", 22.5) +
    [0, 90, 180, 270]
      .map((r) => `<g transform="rotate(${r} 256 256)">${line("M196 96h120v34h-86v-14h60", cream, 9)}</g>`)
      .join("") +
    letters(t, [16, 180, 480, 152], { rim: a, block: dark(a, 0.35) }),
  IN: (a, b, t) =>
    [-1, 1]
      .map(
        (side) =>
          `<g transform="translate(256 262) scale(${side} 1) rotate(42)"><rect x="-13" y="-110" width="26" height="340" rx="8" fill="${cream}"/><rect x="-24" y="206" width="48" height="26" rx="8" fill="${b}"/><path d="M-22-96-60-128C-84-152-76-200-40-216L0-236 40-216C76-200 84-152 60-128L22-96Z" fill="${a}"/><path d="M0-236 40-216C76-200 84-152 60-128L22-96H0Z" fill="${dark(a, 0.28)}"/><rect x="-74" y="-178" width="148" height="16" fill="${cream}"/><rect x="-34" y="-106" width="68" height="18" rx="6" fill="${b}"/><path d="M-16-228 0-266 16-228Z" fill="${cream}"/></g>`,
      )
      .join("") + letters(t, [18, 196, 476, 142], { rim: b, block: dark(b, 0.35) }),
  AU: (a, b, t) =>
    `<rect x="98" y="98" width="316" height="316" rx="34" fill="${b}" transform="rotate(45 256 256)"/><rect x="114" y="114" width="284" height="284" rx="24" fill="none" stroke="${navy}" stroke-width="10" transform="rotate(45 256 256)"/>` +
    clip("M256 76 436 256 256 436 76 256Z", `<rect y="256" width="512" height="256" fill="${a}"/>`) +
    disc(256, 160, 34, a) +
    range(9)
      .map((i) => line(`M${polar(256, 160, 44, -100 + i * 25)}L${polar(256, 160, 58, -100 + i * 25)}`, a, 8))
      .join("") +
    letters(t, [16, 194, 480, 160], { rim: navy, block: "#8c8571", edge: 15 }),
  NZ: (a, b, t) =>
    regular(256, 250, 240, 3, a, `stroke="${a}" stroke-width="16" stroke-linejoin="round"`, 180) +
    regular(256, 250, 200, 3, navy, "", 180) +
    shape(["178 358", "256 444", "334 358", "300 358", "256 406", "212 358"], b) +
    letters(t, [32, 118, 448, 214], { fill: b, rim: a, block: "#7f8a92" }),
  ZA: (a, b, t) =>
    regular(256, 256, 244, 6, a, "", 30) +
    regular(256, 256, 214, 6, dark(a, 0.72), "", 30) +
    shape(
      ["330 -6", "150 262", "240 262", "176 518", "372 224", "276 224", "392 -6"],
      navy,
      `stroke="${navy}" stroke-width="22"`,
    ) +
    shape(["330 -6", "150 262", "240 262", "176 518", "372 224", "276 224", "392 -6"], b) +
    letters(t, [10, 190, 492, 134], { rim: a, block: dark(a, 0.35) }),
  EG: (a, b, t) =>
    disc(256, 132, 112, b) +
    shape(["256 58", "500 452", "12 452"], navy) +
    shape(["256 80", "256 440", "34 440"], a) +
    shape(["256 80", "478 440", "256 440"], dark(a, 0.35)) +
    range(5)
      .map((i) => line(`M0 ${150 + i * 62}H512`, navy, 6))
      .join("") +
    letters(t, [16, 238, 480, 150], { rim: b, block: "#8c8571" }),
  NG: (a, b, t) =>
    path_("M96 226 58 62 170 142 256 26 342 142 454 62 416 226Z", b) +
    [58, 256, 454].map((x, i) => disc(x, i === 1 ? 30 : 64, 20, cream)).join("") +
    clip(
      "M72 330H440L402 486H110Z",
      `<rect y="330" width="512" height="200" fill="${a}"/><rect x="196" y="330" width="120" height="200" fill="${cream}"/>`,
    ) +
    letters(t, [16, 178, 480, 182], { rim: a, block: dark(b, 0.4) }),
  AE: (a, b, t) =>
    [0, 45]
      .map(
        (r) => `<rect x="88" y="88" width="336" height="336" fill="${a}" transform="rotate(${r} 256 256)"/>`,
      )
      .join("") +
    [0, 45]
      .map(
        (r) =>
          `<rect x="106" y="106" width="300" height="300" fill="${navy}" transform="rotate(${r} 256 256)"/>`,
      )
      .join("") +
    disc(256, 256, 146, b) +
    clip(
      "M110 256a146 146 0 1 0 292 0a146 146 0 1 0 -292 0Z",
      range(9)
        .map(
          (i) =>
            `<rect x="${126 + i * 30}" y="${[214, 190, 168, 142, 112, 150, 176, 200, 222][i]}" width="22" height="300" fill="${dark(b, 0.55)}"/>`,
        )
        .join(""),
    ) +
    letters(t, [14, 206, 484, 124], { rim: a, block: dark(a, 0.4) }),
  // A platform with nothing round it, and somebody's way off it.
  OMW: (a, b, t) =>
    sprayed(
      shape(["256 26", "470 178", "256 330", "42 178"], a) +
        shape(["256 66", "414 178", "256 290", "98 178"], navy) +
        shape(["256 92", "376 178", "256 264", "136 178"], b) +
        range(4)
          .map(
            (i) =>
              `<rect x="${[120, 214, 300, 386][i]}" y="350" width="13" height="${[74, 126, 96, 52][i]}" fill="${a}"/>`,
          )
          .join(""),
    ) + letters(t, [20, 212, 472, 164], { fill: cream, deep: 5, edge: 17 }),
  LGW: (a, b, t) =>
    sprayed(
      regular(256, 256, 244, 8, a, "", 22.5) +
        regular(256, 256, 210, 8, navy, "", 22.5) +
        clip(
          `M${range(8)
            .map((i) => polar(256, 256, 200, 22.5 + i * 45))
            .join("L")}Z`,
          range(26)
            .map((i) =>
              line(`M${i * 40 - 512} 0L${i * 40} 512M${i * 40} 0L${i * 40 - 512} 512`, dark(b, 0.45), 6),
            )
            .join(""),
        ) +
        // A padlock on the gate.
        line("M218 116V88a38 38 0 0 1 76 0V116", a, 18) +
        `<rect x="196" y="108" width="120" height="82" rx="8" fill="${a}"/>` +
        disc(256, 142, 12, navy) +
        `<rect x="250" y="144" width="12" height="30" fill="${navy}"/>`,
    ) + letters(t, [30, 212, 452, 172], { fill: cream, deep: 5, edge: 17 }),
  // The tiles at the side of a pool, with the water long gone from under it.
  DEW: (a, b, t) =>
    sprayed(
      range(25)
        .map(
          (i) =>
            `<rect x="${34 + (i % 5) * 90}" y="${34 + Math.floor(i / 5) * 90}" width="82" height="82" fill="${(i + Math.floor(i / 5)) % 3 ? dark(a, 0.5) : a}"/>`,
        )
        .join("") +
        [404, 444].map((y) => line(`M34 ${y}q37 -34 74 0t74 0 74 0 74 0 74 0 74 0`, b, 15)).join(""),
    ) + letters(t, [22, 142, 468, 214], { fill: cream, deep: 6, edge: 18 }),
  // A cog with a tooth gone.
  RYW: (a, b, t) =>
    sprayed(
      range(11)
        .map(
          (i) =>
            `<rect x="222" y="16" width="68" height="100" fill="${a}" transform="rotate(${30 + i * 30} 256 256)"/>`,
        )
        .join("") +
        disc(256, 256, 192, a) +
        disc(256, 256, 150, navy) +
        disc(256, 256, 118, dark(b, 0.15)) +
        disc(256, 256, 84, navy),
    ) + letters(t, [18, 162, 476, 196], { fill: cream, deep: 6, edge: 18 }),
  OBW: (a, b, t) =>
    sprayed(
      shape(["256 22", "404 96", "474 214", "474 486", "38 486", "38 214", "108 96"], b) +
        shape(["256 66", "378 126", "434 224", "434 450", "78 450", "78 224", "134 126"], navy) +
        shape(["256 90", "362 142", "410 228", "102 228", "150 142"], dark(b, 0.3)) +
        `<rect x="212" y="126" width="88" height="66" fill="${a}"/>` +
        line("M132 396H380V450H132ZM132 396 380 450M380 396 132 450", a, 13),
    ) + letters(t, [20, 208, 472, 168], { fill: cream, deep: 6, edge: 17 }),
  // The gauge on a boiler, well into the red.
  NSW: (a, b, t) =>
    sprayed(
      disc(256, 256, 238, a) +
        disc(256, 256, 206, navy) +
        range(13)
          .map((i) =>
            line(
              `M${polar(256, 256, 152, i * 20 - 120)}L${polar(256, 256, 192, i * 20 - 120)}`,
              i > 8 ? b : a,
              i % 3 ? 8 : 15,
            ),
          )
          .join("") +
        line(`M256 256L${polar(256, 256, 176, 88)}`, b, 15) +
        disc(256, 256, 24, b),
    ) + letters(t, [18, 218, 476, 150], { fill: cream, deep: 6, edge: 17 }),
};

(async () => {
  if (!fonts || !fs.existsSync(fonts)) throw Error("Give the folder that holds the fonts.");
  const wanted = only.map((c) => c.toUpperCase()),
    browser = await chromium.launch(),
    page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 2 });
  const everyone = [
    ...world.promotions.map(({ country, short, logo }) => {
      return { code: country, short, logo, colours: window.RingmasterShows.promotions[country].colours };
    }),
    ...Object.values(window.RingmasterUnderground.leagues),
  ];
  for (const { code, short, logo, colours } of everyone) {
    if (wanted.length && !wanted.includes(code)) continue;
    const face = fs.readFileSync(path.join(fonts, FACES[code] + ".ttf")).toString("base64"),
      art = logos[code](...colours, short);
    await page.setContent(
      `<style>@font-face{font-family:Initials;src:url(data:font/ttf;base64,${face});font-weight:100 900}body{margin:0;background:transparent}.t{font:900 100px Initials;stroke-linejoin:round}</style><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${art}</svg>`,
    );
    await page.evaluate(async () => {
      await document.fonts.load("900 100px Initials");
      const ink = document.createElement("canvas").getContext("2d");
      ink.font = "900 100px Initials";
      for (const g of document.querySelectorAll("[data-box]")) {
        const [x, y, w, h] = g.dataset.box.split(",").map(Number),
          m = ink.measureText(g.querySelector("text").textContent),
          across = w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
          down = h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
        for (const t of g.querySelectorAll("text")) {
          t.setAttribute(
            "transform",
            `translate(${x + w / 2} ${y + h / 2 + Number(t.dataset.drop)}) skewX(${g.dataset.lean}) translate(${-w / 2} ${-h / 2}) scale(${across} ${down}) translate(${m.actualBoundingBoxLeft} ${m.actualBoundingBoxAscent})`,
          );
          if (t.dataset.stroke)
            t.setAttribute("stroke-width", Number(t.dataset.stroke) / Math.sqrt(across * down));
        }
      }
    });
    const png = (await page.screenshot({ type: "png", omitBackground: true })).toString("base64"),
      webp = await page.evaluate(async (data) => {
        const picture = new Image();
        picture.src = "data:image/png;base64," + data;
        await picture.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }),
          pen = canvas.getContext("2d");
        pen.imageSmoothingQuality = "high";
        pen.drawImage(picture, 0, 0, 512, 512);
        return canvas.toDataURL("image/webp", 0.9).split(",")[1];
      }, png);
    fs.writeFileSync(path.join(root, "assets/world", logo), Buffer.from(webp, "base64"));
  }
  await browser.close();
})();
