// The show's own graphics: the title, the match graphic, each wrestler's
// entrance package, the winner and the cards in between. Everything is painted
// on a plain 2D canvas from shapes, the show's words and pictures of the
// wrestlers, at any size and shape. Nothing here needs the 3D renderer.
//
// Every painter takes the time since its card came up, so the same moment is
// always the same picture. The light on a card stays level: pictures change and
// move, but a whole screen never jumps from dark to bright.
import { hasArt } from "./ring-art.mjs";
import { partBrands } from "./ring-parts.mjs";
import { brandOf } from "./show-brands.mjs";
import { fillPattern } from "./show-patterns.mjs";
import {
  clamp,
  cream,
  css,
  css6,
  figure,
  foot,
  letterer,
  mix,
  navy,
  over,
  pale,
  path,
  plate,
  rgbOf,
  set,
  sheen,
  sheet,
  showLines,
} from "./show-draw.mjs";
import { pictureAt, smooth, stutter } from "./show-reel.mjs";
import { backdrop } from "./show-worlds.mjs";
import { emblem } from "./sponsor-emblems.mjs";
import {
  entrancePackage,
  ground as own,
  photograph,
  scene,
  sideOf,
  stamp,
  standIn,
} from "./wrestler-reels.mjs";
export * from "./show-draw.mjs";
export { backdrop, designs, worldFor } from "./show-worlds.mjs";

// The company's pattern, drifting, on a deep shade of its colour. `hue` is for a
// board that goes out in somebody else's colour, such as a sponsor's.
function cloth(c, w, h, kit, s, { u, strength = 1, hue = null, clear = 0 }) {
  const { rgb, second } = kit.show;
  const one = hue ?? rgb,
    two = hue ? pale(hue, 0.45) : (second ?? pale(rgb, 0.4));
  const base = navy.map((v, i) => mix(v * 0.55, one[i] * 0.42, hue || second ? 0.72 : 0.3));
  c.fillStyle = css(base);
  c.fillRect(0, 0, w, h);
  const inks = [css(one, 0.62), css(two, 0.8)];
  fillPattern(c, kit.brand.pattern, [0, 0, w, h], inks, { u, s, strength });
  if (!clear) return;
  // Lettering needs a calm middle.
  const g = c.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, css(base, 0.8, 0));
  g.addColorStop(0.5 - clear / 2, css(base, 0.8, 0.9));
  g.addColorStop(0.5 + clear / 2, css(base, 0.8, 0.9));
  g.addColorStop(1, css(base, 0.8, 0));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

// The company's logo, with its middle at `x` and `y`. A promotion without one
// has its initials.
function logo(c, kit, x, y, size) {
  const { brand, words } = kit;
  if (brand.logo) c.drawImage(brand.logo, x - size / 2, y - size / 2, size, size);
  else {
    const tall = size * 0.44;
    set(c, words(brand.short, "metal", css6(pale(kit.show.rgb, 0.4))), x, y - tall / 2, tall, { most: size });
  }
}

// The mark that stands at the ends of a board and between its messages: the
// event's emblem, or else the company's logo.
function mark(c, kit, x, y, size) {
  if (kit.brand.event) kit.brand.event.mark(c, x, y, size);
  else logo(c, kit, x, y, size);
}
// The name of an event is in its own lettering and everything else is in the
// company's.
const say = (kit, text, look, colour) =>
  kit.titles && text === kit.show.name
    ? kit.titles(
        kit.brand.event.text,
        look,
        look === "metal" || colour === cream ? kit.brand.event.metal : colour,
      )
    : kit.words(text, look, colour);

// An event's title set in rows to fill a box, as on a poster.
export function lockup(c, kit, [x, y, w, h], { one = false, alpha = 1 } = {}) {
  const { event } = kit.brand;
  const rows = (one ? [{ text: event.text }] : event.rows).map(({ text, small }) => ({
    small,
    words: kit.titles(text, "metal", event.metal),
  }));
  const large = rows.filter(({ small }) => !small),
    reach = ({ words }) => (w * words.cap) / words.run;
  // Every large row is as wide as the box, up to half as tall again as the least.
  const least = Math.min(...large.map(reach));
  const tall = rows.map((row) => (row.small ? least * 0.36 : Math.min(reach(row), least * 1.5)));
  const gap = least * 0.24;
  const whole = tall.reduce((n, v) => n + v, 0) + gap * (rows.length - 1);
  const scale = Math.min(1, h / whole);
  let top = y + (h - whole * scale) / 2;
  rows.forEach(({ words }, i) => {
    set(c, words, x + w / 2, top, tall[i] * scale, { most: w, alpha });
    top += (tall[i] + gap) * scale;
  });
}

// The title card of an event, in one of four layouts. It keeps its emblem large.
function eventTitle(c, w, h, kit, { s }) {
  const { brand, show } = kit,
    { event } = brand;
  const sway = kit.motion ? Math.sin(0.45 * s) : 0;
  cloth(c, w, h, kit, s, { u: Math.min(w, h) * 0.46, strength: 0.62 });
  // The light is behind the emblem, and the edges fall away.
  const glow = (x, y, r) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(show.rgb, 0.9, 0.6));
    g.addColorStop(1, css(show.rgb, 0.5, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  };
  const shade = (x, y, wide, tall, depth) => {
    c.save();
    c.translate(x, y);
    c.scale(wide, tall);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(3, 6, 14, ${depth})`);
    g.addColorStop(0.6, `rgba(3, 6, 14, ${depth * 0.82})`);
    g.addColorStop(1, "rgba(3, 6, 14, 0)");
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  const small = css6(pale(show.rgb, 0.6));
  if (h > w) {
    glow(w / 2, h * 0.28, w * 0.8);
    shade(w / 2, h * 0.66, w * 0.75, h * 0.24, 0.9);
    event.mark(c, w / 2, h * (0.28 + 0.004 * sway), Math.min(w * 0.86, h * 0.46));
    lockup(c, kit, [w * 0.08, h * 0.52, w * 0.84, h * 0.28]);
    set(c, kit.words(kit.company), w / 2, h * 0.035, h * 0.028, { most: w * 0.9 });
    set(c, kit.words("LIVE TONIGHT", "solid", small), w / 2, h * 0.88, h * 0.042, { most: w * 0.8 });
    return;
  }
  const rule = () => {
    set(c, kit.words(kit.company), w / 2, h * 0.06, h * 0.055, { most: w * 0.8 });
    set(c, kit.words("LIVE TONIGHT", "solid", small), w / 2, h * 0.885, h * 0.06, { most: w * 0.6 });
  };
  const y = h * (0.5 + 0.006 * sway);
  if (event.card === "behind") {
    glow(w / 2, h / 2, h * 0.9);
    event.mark(c, w / 2, y, h * (1.18 + 0.01 * sway));
    shade(w / 2, h / 2, w * 0.62, h * 0.42, 0.8);
    lockup(c, kit, [w * 0.12, h * 0.2, w * 0.76, h * 0.6]);
  } else if (event.card === "twin") {
    for (const x of [0.15, 0.85]) glow(w * x, h / 2, h * 0.5);
    shade(w / 2, h / 2, w * 0.34, h * 0.52, 0.85);
    for (const x of [0.15, 0.85]) event.mark(c, w * x, y, Math.min(h * 0.6, w * 0.27), { flip: x > 0.5 });
    lockup(c, kit, [w * 0.3, h * 0.2, w * 0.4, h * 0.6]);
  } else if (event.card === "crest") {
    glow(w / 2, h * 0.36, h * 0.7);
    shade(w / 2, h * 0.75, w * 0.6, h * 0.2, 0.9);
    event.mark(c, w / 2, h * (0.385 + 0.005 * sway), h * 0.5);
    lockup(c, kit, [w * 0.1, h * 0.665, w * 0.8, h * 0.17], { one: true });
  } else {
    glow(w * 0.27, h / 2, h * 0.75);
    shade(w * 0.71, h / 2, w * 0.36, h * 0.5, 0.88);
    event.mark(c, w * 0.27, y, Math.min(h * 0.76, w * 0.42));
    lockup(c, kit, [w * 0.49, h * 0.19, w * 0.44, h * 0.62]);
  }
  rule();
  sheen(c, w, h, s, 5);
}

// Cards ---------------------------------------------------------------------

function title(c, w, h, kit, { s }) {
  if (kit.brand.event) return eventTitle(c, w, h, kit, { s });
  const { rgb, second, name, lines, special } = kit.show;
  cloth(c, w, h, kit, s, { u: Math.min(w, h) * 0.34, strength: 0.75 });
  const metal = special ? "#e8c25a" : css6(pale(rgb, 0.4));
  if (w > h) {
    // The last word is the mark, with the rest of the name riding on it.
    const [small, large] = lines;
    const push = 1 + (kit.motion ? 0.01 * Math.sin(0.5 * s) : 0);
    // An accent on a capital reaches up into the line above.
    const tall = small && /[\u0300-\u030c]/.test(large.normalize("NFD"));
    const size = h * (tall ? 0.24 : 0.29) * push,
      y = h * (tall ? 0.57 : small ? 0.545 : 0.5) - size / 2;
    c.fillStyle = "rgba(3, 7, 17, 0.7)";
    c.fillRect(0, h * 0.23, w, h * 0.55);
    c.fillStyle = css(second ?? pale(rgb, 0.15));
    for (const line of [0.222, 0.778]) c.fillRect(0, h * line, w, h * 0.012);
    if (kit.brand.logo)
      for (const x of [0.1, 0.9]) logo(c, kit, w * x, h * 0.5, Math.min(h * 0.42, w * 0.165));
    const most = w * (kit.brand.logo ? 0.62 : 0.86);
    if (small) set(c, kit.words(small), w / 2, h * 0.262, h * 0.1 * push, { most });
    set(c, kit.words(large, "metal", metal), w / 2, y, size, { most });
    set(c, kit.words(kit.company), w / 2, h * 0.105, h * 0.065, { most: w * 0.8 });
    set(c, kit.words("LIVE TONIGHT", "solid", css6(pale(rgb, 0.45))), w / 2, h * 0.84, h * 0.07, {
      most: w * 0.6,
    });
  } else {
    foot(c, w, h, 0.1, 0.8);
    logo(c, kit, w / 2, h * 0.2, w * 0.62);
    const rows = splitName(name);
    rows.forEach((line, i) =>
      set(
        c,
        kit.words(line, "metal", metal),
        w / 2,
        h * (0.44 + 0.1 * (i - (rows.length - 1) / 2)),
        h * 0.075,
        {
          most: w * 0.88,
        },
      ),
    );
    set(c, kit.words("LIVE"), w / 2, h * 0.72, h * 0.055, { most: w * 0.8 });
    set(c, kit.words("TONIGHT"), w / 2, h * 0.8, h * 0.055, { most: w * 0.8 });
  }
  sheen(c, w, h, s, 5);
}

// Break a name into lines of about ten letters for a narrow screen.
function splitName(name) {
  const lines = [];
  for (const word of name.split(" ")) {
    if (lines.length && (lines.at(-1) + " " + word).length <= 10) lines[lines.length - 1] += " " + word;
    else lines.push(word);
  }
  return lines.slice(0, 4);
}

// Who against whom, half the screen each in their own colours.
function versus(c, w, h, kit, { s }) {
  const drift = kit.motion ? 0.012 * Math.sin(0.5 * s) : 0;
  const tall = h > w;
  kit.sides.forEach((side, k) => {
    c.save();
    const lean = h * 0.13;
    if (tall)
      path(
        c,
        k
          ? [
              [0, h / 2 + w * 0.12],
              [w, h / 2 - w * 0.12],
              [w, h],
              [0, h],
            ]
          : [
              [0, 0],
              [w, 0],
              [w, h / 2 - w * 0.12],
              [0, h / 2 + w * 0.12],
            ],
      );
    else
      path(
        c,
        k
          ? [
              [w / 2 + lean, 0],
              [w, 0],
              [w, h],
              [w / 2 - lean, h],
            ]
          : [
              [0, 0],
              [w / 2 + lean, 0],
              [w / 2 - lean, h],
              [0, h],
            ],
      );
    c.clip();
    own(c, w, h, side, 0.6 * s + 3 * k);
    // Their logo is behind them, level with their shoulders.
    if (tall) stamp(c, side.logo?.(css6(side.light)), w / 2, h * (k ? 0.68 : 0.19), w * 0.86, 0.5);
    else stamp(c, side.logo?.(css6(side.light)), w * (k ? 0.76 : 0.24), h * 0.38, h * 0.74, 0.55);
    side.folk.forEach((member, i) => {
      const n = side.folk.length;
      const x = tall
        ? w * (n > 1 ? 0.3 + 0.4 * i : 0.5)
        : w * (k ? 0.76 : 0.24) + (i - (n - 1) / 2) * w * 0.19;
      const y = tall ? h * (k ? 1.02 : 0.52) : h * 1.03;
      const size = tall ? h * 0.52 : h * (n > 1 ? 0.92 : 1.02);
      if (member.shots.hero) figure(c, member.shots.hero, x, y, size * (1 + drift), { flip: k === 1 });
      else photograph(c, member, x, y - size * 0.55, size * (tall ? 0.6 : 0.62), 0, side.rgb, 1 + drift);
      if (!member.portrait && !member.shots.hero) standIn(kit, c, member, x, y - size * 0.3, size * 0.4);
    });
    c.restore();
  });
  const names = kit.sides.map(({ folk, words }) => words(folk.map((m) => m.last).join(" & ")));
  if (tall) {
    names.forEach((name, k) => set(c, name, w / 2, h * (k ? 0.9 : 0.4), h * 0.06, { most: w * 0.92 }));
    set(c, kit.words("VS", "metal", css6(pale(kit.show.rgb, 0.3))), w / 2, h * 0.46, h * 0.08);
    return;
  }
  foot(c, w, h, 0.52, 0.9);
  names.forEach((name, k) => set(c, name, w * (k ? 0.76 : 0.24), h * 0.72, h * 0.12, { most: w * 0.42 }));
  set(c, kit.words("VS", "metal", css6(pale(kit.show.rgb, 0.3))), w / 2, h * 0.36, h * 0.2);
  const wide = kit.presenter ? 0.84 : 0.52;
  plate(c, (w * (1 - wide)) / 2, h * 0.875, w * wide, h * 0.085, css(kit.show.rgb, 0.9));
  set(c, kit.words([kit.label, kit.presenter].filter(Boolean).join("  -  ")), w / 2, h * 0.888, h * 0.058, {
    most: w * (wide - 0.04),
  });
}

// How a sponsor is thanked: on a big screen, on a narrow banner and along the
// side of the ring.
const thanks = {
  match: ["THIS MATCH IS PRESENTED BY", "MATCH BY", "PRESENTS THIS MATCH"],
  ring: ["TONIGHT'S RING IS BROUGHT TO YOU BY", "RING BY", "RING SPONSOR"],
  show: ["TONIGHT'S SHOW IS BROUGHT TO YOU BY", "SHOW BY", "OFFICIAL SPONSOR"],
};
// The sponsor's emblem in one ink, on whatever is behind it.
function sign(c, { brand }, x, y, size, ink, plate) {
  if (hasArt(brand)) emblem(c, brand.id, x, y, size, ink, plate);
}

function sponsor(c, w, h, kit, { s, credit }) {
  const { brand, why } = credit,
    [long, short] = thanks[why];
  const rgb = rgbOf(brand.colour),
    light = css6(pale(rgb, 0.45)),
    deep = css(rgb, 0.3);
  backdrop(c, w, h, rgb, "smoke", s);
  const tall = h > w;
  set(c, kit.words(tall ? short : long), w / 2, h * (tall ? 0.16 : 0.07), h * (tall ? 0.04 : 0.055), {
    most: w * 0.84,
  });
  const size = tall ? w * 0.6 : h * 0.34;
  sign(c, credit, w / 2, h * (tall ? 0.4 : 0.34), size, light, deep);
  const lines = tall ? splitName(brand.name.toUpperCase()) : [brand.name.toUpperCase()];
  const cap = tall ? h * 0.06 : h * 0.19;
  lines.forEach((line, i) =>
    set(c, kit.words(line, "metal", light), w / 2, h * (tall ? 0.62 : 0.57) + i * cap * 1.35, cap, {
      most: w * 0.86,
    }),
  );
  if (!tall && brand.tagline)
    set(
      c,
      kit.words(brand.tagline.toUpperCase(), "solid", css6(pale(rgb, 0.6))),
      w / 2,
      h * 0.83,
      h * 0.055,
      {
        most: w * 0.8,
      },
    );
  sheen(c, w, h, s, 4);
}

// A call to the crowd, over a level meter that rises and falls like a cheer.
function noise(c, w, h, kit, { s }) {
  const { rgb } = kit.show;
  backdrop(c, w, h, rgb, "smoke", s, { house: true });
  const n = Math.round(Math.max(9, (w / h) * 16)),
    step = w / n;
  for (let k = 0; k < n; k++) {
    const loud = 0.34 + 0.16 * Math.sin(1.9 * s + k * 0.7) + 0.12 * Math.sin(1.3 * s - k * 1.3);
    c.fillStyle = css(pale(rgb, 0.15), 1, 0.5);
    c.fillRect(k * step + 2, h * (1 - loud), step - 4, h * loud);
  }
  const lines = w > h ? ["MAKE SOME NOISE"] : ["MAKE", "SOME", "NOISE"];
  const size = w > h ? h * 0.26 : h * 0.1;
  lines.forEach((line, i) =>
    set(c, kit.words(line), w / 2, h * (w > h ? 0.36 : 0.3) + i * size * 1.4, size, { most: w * 0.9 }),
  );
}

function winner(c, w, h, kit, { team, s }) {
  const side = kit.sides[team];
  const push = 1 + (kit.motion ? 0.012 * Math.min(s, 6) : 0);
  own(c, w, h, side, s);
  const news = kit.news || (side.folk.length > 1 ? "WINNERS" : "WINNER");
  const tall = h > w,
    mark = side.logo?.(css6(side.light));
  if (tall) stamp(c, mark, w / 2, h * 0.27, w, 0.8);
  else stamp(c, mark, w * (side.folk.length > 1 ? 0.5 : 0.26), h * 0.29, h * 0.5, 0.9);
  side.folk.forEach((member, i) => {
    const n = side.folk.length;
    const x = tall ? w * (n > 1 ? 0.3 + 0.4 * i : 0.5) : n > 1 ? w * (0.32 + 0.36 * i) : w * 0.7;
    const picture = member.shots.flex;
    if (picture) figure(c, picture, x, tall ? h * 0.86 : h * 1.02, (tall ? w * 1.75 : h * 1.06) * push);
    else photograph(c, member, x, h * (tall ? 0.4 : 0.44), tall ? w * 0.84 : h * 0.74, 0, side.rgb, push);
  });
  foot(c, w, h, 0.5, 0.9);
  const gold = css6(pale(kit.show.rgb, 0.35));
  if (tall) {
    set(c, kit.words(news, "metal", gold), w / 2, h * 0.76, h * 0.055, { most: w * 0.92 });
    side.folk.forEach((m, i) =>
      set(c, m.words(m.last), w / 2, h * (0.84 + 0.07 * i), h * 0.06, { most: w * 0.9 }),
    );
    return;
  }
  const many = side.folk.length > 1;
  const at = many ? w / 2 : w * 0.045,
    align = many ? 0.5 : 0;
  set(c, kit.words(news, "metal", gold), at, h * 0.56, h * 0.1, { align, most: w * 0.6 });
  set(c, side.words(side.folk.map((m) => m.last).join(" & ")), at, h * 0.71, h * 0.2, {
    align,
    most: w * (many ? 0.9 : 0.6),
  });
  sheen(c, w, h, s, 3.4);
}

export const cards = { title, versus, sponsor, noise, winner, package: entrancePackage };

// Ribbons -------------------------------------------------------------------

// The long thin screens: the barricade, the ring's apron and posts, the bell
// table and the fronts of a stadium's stands. One loop of words runs along
// them. A whole number of repeats fits the length, so the end meets the start.
const messages = {
  title: (kit) => [kit.show.name, "LIVE TONIGHT"],
  versus: (kit) => [
    kit.sides[0].folk[0],
    kit.sides.map(({ folk }) => folk.map((m) => m.last).join(" & ")).join("  VS  "),
    kit.sides.at(-1).folk[0],
    kit.label,
    kit.presenter,
  ],
  sponsor: (kit, { credit: { brand, why } }) => [
    brand.name.toUpperCase(),
    why === "match" && "PRESENTS THIS MATCH",
    brand.tagline?.toUpperCase(),
  ],
  noise: () => ["MAKE SOME NOISE"],
  winner: (kit, { team }) => [
    kit.news || (kit.sides[team].folk.length > 1 ? "WINNERS" : "WINNER"),
    kit.sides[team].folk.map((m) => m.last).join(" & "),
  ],
  package: (kit, { team }) => {
    const { folk } = kit.sides[team];
    return folk.length > 1 ? folk.flatMap((m) => [m, m.last]) : [folk[0], folk[0].full, folk[0].last];
  },
};
// What moves behind the words of a long board: the company's own pattern, or for
// a wrestler the design of their entrance.
function ground(c, w, h, kit, card) {
  const side = kit.sides[card.team];
  const rgb = side?.rgb ?? (card.credit ? rgbOf(card.credit.brand.colour) : kit.show.rgb);
  const house = rgb === kit.show.rgb;
  const s = kit.motion ? card.s : 0;
  if (side) {
    // The design is drawn for a screen of ordinary shape, side by side.
    const cells = Math.max(1, Math.round(w / h / 2.4));
    for (let k = 0; k < cells; k++) {
      // Whole pixels: a soft edge would let the last frame show through.
      const from = Math.round((k * w) / cells),
        wide = Math.round(((k + 1) * w) / cells) - from;
      c.save();
      c.translate(from, 0);
      c.beginPath();
      c.rect(0, 0, wide, h);
      c.clip();
      own(c, wide, h, side, s);
      c.restore();
    }
  } else cloth(c, w, h, kit, s, { u: h * 0.62, strength: 0.7, hue: house ? null : rgb });
  // Every second line is in the wrestler's other colour, and their names are in
  // their own lettering wherever they stand alone.
  const tint = css6(side ? pale(side.light, 0.35) : pale(rgb, 0.55));
  const speak = (text, look, colour) =>
    side?.folk.some(({ last }) => text.includes(last))
      ? side.words(text, look, colour)
      : say(kit, text, look, colour);
  return { rgb, house, s, side, tint, speak };
}

function edges(c, w, h, rgb) {
  c.fillStyle = css(rgb);
  c.fillRect(0, 0, w, h * 0.05);
  c.fillRect(0, h * 0.95, w, h * 0.05);
}

// A face filling the height of a long board, with the shoulders cut by its edge.
const portrait = (c, picture, x, h, zoom = 1, flip = false) =>
  figure(c, picture, x, h * (0.04 + 1.32 * zoom), 1.5 * h * zoom, { flip });

export function ribbon(c, w, h, kit, card) {
  const { rgb, s, side, tint, speak } = ground(c, w, h, kit, card);
  const size = h * 0.52,
    logo = side?.logo?.(css6(side.light));
  // Faces ride along between the words where there are photographs of them.
  const list = messages[card.card](kit, card).filter((one) => (one?.shots ? one.shots.close : one));
  let line = 0;
  const words = list.map((one) =>
    one.shots
      ? { face: one.two("close"), run: 1.3 * h, cap: size }
      : speak(one, "solid", line++ % 2 ? tint : cream),
  );
  const space = h * 1.25;
  const natural = words.reduce((n, one) => n + (one.run * size) / one.cap + space, 0);
  const times = Math.max(1, Math.round(w / natural)),
    fit = Math.min(1, w / times / natural),
    period = w / times;
  // The words keep still for a moment under reduced motion, and otherwise run.
  const run = (s * h * 0.55) % period;
  for (let k = -1; k <= times; k++) {
    let x = k * period - run + period;
    const spare = (period - natural * fit) / words.length;
    for (const one of words) {
      const long = ((one.run * size) / one.cap) * fit;
      if (one.face) portrait(c, one.face, x + long / 2, h);
      else set(c, one, x, h * 0.24, size, { align: 0, most: long + 0.01 });
      // A logo stands between one message and the next: the wrestler's, the
      // sponsor's or the company's.
      const at = x + long + (space * fit + spare) / 2;
      if (card.credit) sign(c, card.credit, at, h * 0.5, h * 0.78, css(pale(rgb, 0.45)), css(rgb, 0.4));
      else if (logo) stamp(c, logo, at, h * 0.5, h * 0.76);
      else if (kit.brand.logo || kit.brand.event) mark(c, kit, at, h * 0.5, h * 0.82);
      else {
        c.fillStyle = css(pale(rgb, 0.35));
        c.fillRect(at - h * 0.03, h * 0.26, h * 0.06, h * 0.5);
      }
      x += long + space * fit + spare;
    }
  }
  edges(c, w, h, pale(rgb, 0.3));
}

// Boards too long for a picture and too short for a ribbon: the fronts of the
// desks and the strips across the stage. One line at a time, each pushed up by
// the next.
const turn = 3.2;
const lines = (kit, card) => messages[card.card](kit, card).filter((one) => typeof one === "string" && one);
export function board(c, w, h, kit, card) {
  const { rgb, house, side, tint, speak } = ground(c, w, h, kit, card);
  const list = lines(kit, card);
  // Their logo is at both ends.
  for (const x of side?.logo ? [h * 0.5, w - h * 0.5] : [])
    stamp(c, side.logo(css6(side.light)), x, h * 0.5, h * 0.72);
  const s = kit.motion ? card.s : 0;
  const k = Math.floor(s / turn),
    lift = smooth(s - k * turn, turn - 1, turn);
  [k, k + 1].forEach((n, i) => {
    if (i > lift * 4) return;
    const tone = (n % list.length) % 2 ? tint : cream;
    set(c, speak(list[n % list.length], "solid", tone), w / 2, h * (0.21 + i - lift), h * 0.58, {
      most: side?.logo ? w - 2.2 * h : w * 0.88,
    });
  });
  edges(c, w, h, house ? pale(rgb, 0.3) : pale(rgb, 0.4));
}

// One side of the ring: six times as long as it is high, and close enough to
// the camera for faces at both ends and the name between them.
export function side(c, w, h, kit, card) {
  if (card.card === "noise") return board(c, w, h, kit, card);
  const s = kit.motion ? card.s : 0;
  if (card.card === "versus") {
    const drift = 0.02 * Math.sin(0.5 * s);
    kit.sides.forEach((one, k) => {
      c.save();
      path(c, [
        [k ? w / 2 + h * 0.2 : 0, 0],
        [k ? w : w / 2 + h * 0.2, 0],
        [k ? w : w / 2 - h * 0.2, h],
        [k ? w / 2 - h * 0.2 : 0, h],
      ]);
      c.clip();
      own(c, w, h, one, 0.6 * s + 3 * k);
      one.folk.forEach((member, i) => {
        const x = h * (0.62 + 0.8 * i);
        if (member.shots.close) portrait(c, member.shots.close, k ? w - x : x, h, 1 + drift, k === 0);
      });
      const room = one.folk.length * 0.8 + 0.45;
      const middle = (h * room + w / 2 - h * 0.45) / 2;
      const name = one.folk.map((m) => m.last).join(" & ");
      set(c, one.words(name), k ? w - middle : middle, h * 0.33, h * 0.34, {
        most: w / 2 - h * (room + 0.5),
      });
      c.restore();
    });
    set(c, kit.words("VS", "metal", css6(pale(kit.show.rgb, 0.3))), w / 2, h * 0.3, h * 0.4);
    return edges(c, w, h, pale(kit.show.rgb, 0.3));
  }
  const team = kit.sides[card.team];
  const { rgb, house } = ground(c, w, h, kit, card);
  const gold = css6(pale(house ? rgb : kit.show.rgb, 0.35));
  if (team) {
    const folk = team.folk,
      near = card.card === "package" ? 1 + 0.03 * stutter(pictureAt(s).since) : 1;
    // Each new picture of the package turns the faces from two tones to full
    // colour and back.
    const plain = card.card === "package" && pictureAt(s).shot % 2 === 0;
    for (const k of [0, 1]) {
      const member = folk[k % folk.length];
      const picture = plain ? member.two("close") : member.shots.close;
      const x = k ? w - h * 0.72 : h * 0.72;
      if (picture) portrait(c, picture, x, h, near, k === 0);
      else stamp(c, member.logo?.(css6(team.light)), x, h * 0.5, h * 0.78);
    }
    const [one, two] = lines(kit, card);
    if (card.card === "winner") {
      set(c, kit.words(one, "metal", gold), w / 2, h * 0.15, h * 0.2, { most: w * 0.5 });
      set(c, team.words(two), w / 2, h * 0.45, h * 0.36, { most: w * 0.52 });
    } else if (folk.length > 1)
      set(c, team.words(folk.map((m) => m.last).join(" & ")), w / 2, h * 0.28, h * 0.44, { most: w * 0.56 });
    else {
      set(c, team.words(one), w / 2, h * 0.17, h * 0.4, { most: w * 0.56 });
      set(c, team.words(two, "solid", css6(pale(team.light, 0.35))), w / 2, h * 0.68, h * 0.15, {
        most: w * 0.4,
      });
    }
  } else {
    const [name] = lines(kit, card);
    const metal = card.card === "sponsor" ? css6(pale(rgb, 0.45)) : gold;
    set(c, say(kit, name, "metal", metal), w / 2, h * 0.17, h * 0.42, { most: w * 0.66 });
    const under = card.credit ? thanks[card.credit.why][2] : "LIVE TONIGHT";
    set(c, kit.words(under), w / 2, h * 0.7, h * 0.12, { most: w * 0.4 });
    for (const x of [h * 0.72, w - h * 0.72])
      if (card.credit) sign(c, card.credit, x, h * 0.5, h * 0.78, css(pale(rgb, 0.45)), css(rgb, 0.4));
      else mark(c, kit, x, h * 0.5, h * 0.86);
  }
  edges(c, w, h, pale(rgb, 0.3));
}

// Everything a match's screens need, drawn from one programme.
export function graphics(
  show,
  match,
  { photos = [], portraits = [], letters = [], colours, design = () => "shafts", motion = true } = {},
) {
  const brand = brandOf(show),
    words = letterer(brand);
  const rgb = rgbOf(show.colour);
  const kit = {
    words,
    brand,
    titles: brand.event ? letterer(brand.event.face) : null,
    // Over the title: whose show it is, or what it is when that is all there is.
    company: (show.promotion && show.promotion !== show.name
      ? brand.name
      : show.special
        ? "Special event"
        : "Pro wrestling"
    ).toUpperCase(),
    motion,
    tint: rgb,
    show: {
      rgb,
      second: show.second ? rgbOf(show.second) : null,
      name: String(show.name || "Ringmaster").toUpperCase(),
      lines: showLines(show.name || "Ringmaster"),
      special: Boolean(show.special),
    },
    presenter: match?.presenter ? `PRESENTED BY ${match.presenter.name.toUpperCase()}` : "",
    label: String(match?.label || match?.format || "Match").toUpperCase(),
    news: match?.belt?.awarded ? String(match.belt.news).toUpperCase() : "",
    sides: (match?.teams ?? []).map((team, i) =>
      sideOf(team, {
        rgb: colours?.[i] ?? rgbOf(team[0]?.look?.gear, show.colour),
        design: design(team[0]),
        photos: photos[i],
        portraits: portraits[i],
        letters: letters[i],
        words,
      }),
    ),
  };
  // Who each board thanks. The one along the barricade, the sides of the ring and
  // the posts keep to whoever bought that place and whoever presents the match. A
  // big screen goes through everybody.
  const { mat, corners, barricade, posts, pads, replay } = show.sponsors ?? {},
    // Whoever has a side of the ring or a post of their own is on it all night, so the
    // ones that are left are the show's.
    rings = (show.apron ? partBrands(show.apron, "ring") : [show.ringSponsor])
      .filter((brand) => brand?.name)
      .map((brand) => ({ brand, why: "ring" })),
    onPosts = show.posts ? partBrands(show.posts, "posts") : [posts],
    [ring] = rings,
    host = match?.presenter && { brand: match.presenter, why: "match" };
  const thanks = (one) => one && { brand: one, why: "show" };
  const credits = {
    all: [host, ...rings, ...[mat, barricade, corners, ...onPosts, pads, replay].map(thanks)].filter(
      (one, i, list) =>
        one && (one.why !== "show" || list.findIndex((other) => other?.brand.id === one.brand.id) === i),
    ),
    ribbon: [host, thanks(barricade) || ring].filter(Boolean),
    apron: [host, !show.apron && ring].filter(Boolean),
    post: [host, !show.posts && (thanks(posts) || ring)].filter(Boolean),
  };
  // Without a match, or a sponsor for this board, there is only the show itself.
  function ready(card, shape) {
    if (card.card === "sponsor") {
      const list = credits[shape] ?? credits.all;
      if (list.length) return { ...card, credit: list[(card.turn ?? 0) % list.length] };
    } else if (card.card === "title" || card.card === "noise" || kit.sides.length) return card;
    return { ...card, card: "title" };
  }
  function paint(c, w, h, card, shape) {
    const one = ready(card, shape);
    if (one.whole) kit.sides[one.team] ? scene(c, w, h, kit, one) : home(c, w, h);
    else if (w > 9 * h) ribbon(c, w, h, kit, one);
    else if (w > 5.8 * h) side(c, w, h, kit, one);
    else if (w > 2.6 * h) board(c, w, h, kit, one);
    else cards[one.card](c, w, h, kit, one);
  }
  // `reel` comes from the programme: a card, and another coming in over it.
  // `shape` is which of the building's boards it is for.
  function draw(c, w, h, { under, over: next, weight }, shape) {
    if (!next || weight < 1) paint(c, w, h, under, shape);
    if (!next || weight <= 0) return;
    // A package wipes on. Everything else fades.
    if (next.card === "package" && kit.motion && w <= 2.6 * h)
      return over(c, w, h, weight, () => paint(c, w, h, next, shape));
    if (weight >= 1) return paint(c, w, h, next, shape);
    kit.spare ??= sheet(w, h);
    if (kit.spare.width !== w || kit.spare.height !== h) Object.assign(kit.spare, { width: w, height: h });
    paint(kit.spare.getContext("2d"), w, h, next, shape);
    c.globalAlpha = weight;
    c.drawImage(kit.spare, 0, 0);
    c.globalAlpha = 1;
  }
  // The show's own artwork, with nothing written on it.
  const home = (c, w, h) => cloth(c, w, h, kit, 0, { u: h * 0.2, strength: 1 });
  return { kit, draw, paint, home };
}
