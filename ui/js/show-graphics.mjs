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
import { cuts, pictureAt, smooth, stutter } from "./show-reel.mjs";
import { emblem } from "./sponsor-emblems.mjs";

const tau = 2 * Math.PI;
export const cream = "#fff4dc";
const ink = "#050a14";
const navy = [0.07, 0.13, 0.25];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, u) => a + (b - a) * u;
const hex = /^#[0-9a-f]{6}$/i;
export const rgbOf = (c, fallback = "#d4af37") =>
  [1, 3, 5].map((i) => parseInt((hex.test(c ?? "") ? c : fallback).slice(i, i + 2), 16) / 255);
export const css = (rgb, level = 1, alpha = 1) =>
  `rgba(${rgb.map((v) => Math.round(255 * clamp(v * level))).join(", ")}, ${alpha})`;
export const pale = (rgb, by) => rgb.map((v) => mix(v, 1, by));

export function sheet(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  draw?.(canvas.getContext("2d"), canvas.width, canvas.height);
  return canvas;
}

// "Brick Hollow" is a small first line over a large second one. A single
// name, or one with no space, takes the large line alone.
export function nameLines(name) {
  const words = String(name ?? "")
    .trim()
    .split(/\s+/);
  if (words.length < 2) return ["", words[0].toUpperCase()];
  return [words.slice(0, -1).join(" ").toUpperCase(), words.at(-1).toUpperCase()];
}

// A show that carries its company's initials has those on the small line and
// all of its own name on the large one: "LNM" over "EN LLAMAS".
export function showLines(name) {
  const [, initials, own] = /^\s*(\p{Lu}{2,4})\s+(\S.*?)\s*$/u.exec(String(name ?? "")) ?? [];
  // A name written all in capitals has no initials to pick out.
  if (!initials || own === own.toUpperCase()) return nameLines(name);
  return [initials, own.toUpperCase()];
}

// Words ---------------------------------------------------------------------

// Lettering is drawn once and kept, then moved about as a picture. It is set in
// the company's own face. `look` is solid, line (an outline alone) or metal.
export function letterer(brand = brandOf()) {
  const kept = new Map();
  return (text, look = "solid", colour = cream) => {
    const key = [text, look, colour].join("|");
    if (kept.has(key)) return kept.get(key);
    const { stretch, lean } = brand;
    const rule = sheet(8, 8).getContext("2d");
    // Faces differ in how tall their capitals are, so go by those.
    const cap = 111;
    rule.font = brand.font(100);
    const px = (100 * cap) / (rule.measureText("H")?.actualBoundingBoxAscent || 72),
      font = brand.font(px);
    rule.font = font;
    const run = Math.ceil((rule.measureText(text)?.width || text.length * 99) * stretch + lean * cap);
    const pad = 26,
      top = pad + 18;
    const picture = sheet(run + 2 * pad, 150 + 2 * pad, (c) => {
      c.font = font;
      c.textBaseline = "alphabetic";
      const base = top + cap;
      c.lineJoin = "round";
      // Upright faces that the company slants are slanted here.
      c.transform(stretch, 0, -lean, 1, pad, base);
      if (look === "line") {
        c.strokeStyle = colour;
        c.lineWidth = 4;
        c.strokeText(text, 0, 0);
        return;
      }
      c.shadowColor = "rgba(2, 5, 14, 0.85)";
      c.shadowBlur = 14;
      c.shadowOffsetY = 6;
      c.strokeStyle = ink;
      c.lineWidth = 9;
      c.strokeText(text, 0, 0);
      c.shadowColor = "transparent";
      c.shadowBlur = c.shadowOffsetY = 0;
      if (look === "metal") {
        const g = c.createLinearGradient(0, -cap - 18, 0, 0);
        const rgb = rgbOf(colour);
        g.addColorStop(0, css(pale(rgb, 0.75)));
        g.addColorStop(0.46, css(pale(rgb, 0.18)));
        g.addColorStop(0.5, css(rgb, 0.62));
        g.addColorStop(0.72, css(pale(rgb, 0.3)));
        g.addColorStop(1, css(rgb, 0.8));
        c.fillStyle = g;
      } else c.fillStyle = colour;
      c.fillText(text, 0, 0);
    });
    // Capitals fill this part of the picture.
    const words = { picture, pad, run, cap, top };
    kept.set(key, words);
    return words;
  };
}

// Set words with their capitals `size` tall and their top at `y`. They are
// squeezed to `most` when longer, by no more than a third before they shrink.
export function set(c, words, x, y, size, { align = 0.5, most = Infinity, alpha = 1 } = {}) {
  let tall = size / words.cap,
    wide = tall;
  if (words.run * wide > most) {
    wide = most / words.run;
    if (wide < tall * 0.67) {
      const was = tall;
      tall = wide / 0.67;
      y += (was - tall) * words.cap * 0.5;
    }
  }
  const { picture, pad, run, top } = words;
  c.globalAlpha = clamp(alpha);
  c.drawImage(
    picture,
    x - (pad + run * align) * wide,
    y - top * tall,
    picture.width * wide,
    picture.height * tall,
  );
  c.globalAlpha = 1;
  return run * wide;
}

// Backgrounds ---------------------------------------------------------------

export function path(c, points) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

// The same six designs as the wall of light in the doorway, so a wrestler's
// screens and stage belong together. All of them drift slowly.
const worlds = {
  arches(c, w, h, rgb, s) {
    const r = Math.hypot(w, h) * 0.62;
    for (let k = 0; k < 7; k++) {
      const u = (k + ((s * 0.16) % 1)) / 7;
      c.strokeStyle = css(rgb, 1, 0.62 * Math.sin(Math.PI * u));
      c.lineWidth = h * (0.025 + 0.06 * u);
      c.beginPath();
      c.arc(w / 2, h * 0.92, Math.max(1, r * u), Math.PI, 0);
      c.stroke();
    }
  },
  shafts(c, w, h, rgb, s) {
    const far = w + h;
    for (let k = 0; k < 11; k++) {
      const a = -Math.PI / 2 + (k - 5) * 0.27 + 0.1 * Math.sin(0.4 * s + k * 1.7);
      const half = 0.045 + 0.03 * ((k * 7) % 3);
      c.fillStyle = css(rgb, 1, 0.24 + 0.12 * Math.sin(0.5 * s + k * 2.1));
      path(c, [
        [w / 2, h * 1.12],
        [w / 2 + Math.cos(a - half) * far, h * 1.12 + Math.sin(a - half) * far],
        [w / 2 + Math.cos(a + half) * far, h * 1.12 + Math.sin(a + half) * far],
      ]);
      c.fill();
    }
  },
  columns(c, w, h, rgb, s) {
    const n = Math.max(5, Math.round((w / h) * 9)),
      step = w / n;
    for (let k = 0; k < n; k++) {
      const top = h * (0.42 + 0.2 * Math.sin(k * 1.9) + 0.13 * Math.sin(0.8 * s + k * 0.83));
      c.fillStyle = css(rgb, 1, 0.24 + 0.13 * ((k * 5) % 3));
      c.fillRect(k * step + step * 0.09, top, step * 0.82, h - top);
      c.fillStyle = css(pale(rgb, 0.45), 1, 0.7);
      c.fillRect(k * step + step * 0.09, top, step * 0.82, Math.max(2, h * 0.012));
    }
  },
  frames(c, w, h, rgb, s) {
    const far = Math.max(w, h) * 0.62;
    for (let k = 0; k < 7; k++) {
      const u = (k + ((s * 0.13) % 1)) / 7;
      c.strokeStyle = css(rgb, 1, 0.55 * Math.sin(Math.PI * u));
      c.lineWidth = h * (0.02 + 0.055 * u);
      c.strokeRect(w / 2 - far * u, h / 2 - far * u, 2 * far * u, 2 * far * u);
    }
  },
  smoke(c, w, h, rgb, s) {
    for (let k = 0; k < 8; k++) {
      const x = w * (0.5 + 0.55 * Math.sin(k * 2.4 + 0.13 * s)),
        y = h * (0.62 + 0.4 * Math.sin(k * 1.7 - 0.17 * s)),
        r = h * (0.42 + 0.16 * Math.sin(k + 0.2 * s));
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, css(pale(rgb, 0.12), 1, 0.42));
      g.addColorStop(1, css(rgb, 1, 0));
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  },
  lattice(c, w, h, rgb, s) {
    const gap = h * 0.24,
      off = (s * h * 0.05) % gap;
    c.strokeStyle = css(rgb, 1, 0.5);
    c.lineWidth = Math.max(2, h * 0.016);
    c.beginPath();
    for (let x = -h - gap; x < w + h + gap; x += gap) {
      c.moveTo(x + off, h);
      c.lineTo(x + off + h, 0);
      c.moveTo(x - off, 0);
      c.lineTo(x - off + h, h);
    }
    c.stroke();
  },
};
export const designs = Object.keys(worlds);

// `house` keeps the show's own cards on navy, with its colour as the light.
export function backdrop(c, w, h, rgb, design, s, house = false, second = null) {
  const base = c.createLinearGradient(0, 0, w, h);
  // A show with two colours has the first as its ground and the second as light.
  const tone = house ? navy.map((v, i) => mix(v, rgb[i], second ? 0.4 : 0.12)) : rgb;
  base.addColorStop(0, css(tone, house ? 0.8 : 0.2));
  base.addColorStop(0.5, css(tone, house ? 1.7 : 0.46));
  base.addColorStop(1, css(tone, house ? 0.7 : 0.16));
  c.fillStyle = ink;
  c.fillRect(0, 0, w, h);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  (worlds[design] ?? worlds.shafts)(c, w, h, second ?? rgb, s);
}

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

// Darken the foot of a picture, where the words go.
export function foot(c, w, h, from = 0.5, depth = 0.86) {
  const g = c.createLinearGradient(0, h * from, 0, h);
  g.addColorStop(0, "rgba(4, 8, 18, 0)");
  g.addColorStop(1, `rgba(4, 8, 18, ${depth})`);
  c.fillStyle = g;
  c.fillRect(0, h * from, w, h * (1 - from) + 1);
}

// One soft band of light passing over a picture that has settled.
export function sheen(c, w, h, s, length = 2.6) {
  const u = (s % length) / length,
    x = mix(-0.4, 1.4, u) * w;
  const g = c.createLinearGradient(x - h * 0.4, 0, x + h * 0.4, h * 0.25);
  g.addColorStop(0, "rgba(255, 255, 255, 0)");
  g.addColorStop(0.5, `rgba(255, 255, 255, ${0.13 * Math.sin(Math.PI * u)})`);
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

// A plate behind a line of words, slanted if the lettering is.
export function plate(c, x, y, w, h, colour, slant = 0.32) {
  const lean = h * slant;
  c.fillStyle = colour;
  path(c, [
    [x + lean, y],
    [x + w + lean, y],
    [x + w - lean, y + h],
    [x - lean, y + h],
  ]);
  c.fill();
}

// Pictures ------------------------------------------------------------------

// A cut-out of a wrestler is as tall as `height` with its middle at `x` and
// its foot at `y`.
export function figure(c, picture, x, y, height, { flip = false, alpha = 1 } = {}) {
  if (!picture || alpha <= 0) return;
  const width = (height * picture.width) / picture.height;
  c.globalAlpha = clamp(alpha);
  if (flip) {
    c.save();
    c.translate(x, 0);
    c.scale(-1, 1);
    c.drawImage(picture, -width / 2, y - height, width, height);
    c.restore();
  } else c.drawImage(picture, x - width / 2, y - height, width, height);
  c.globalAlpha = 1;
}

// Fill a box with a picture, cropped rather than stretched. The top of the
// frame is kept, where the head is.
export function cover(c, { img, x = 0, y = 0, width, height }, left, top, w, h, zoom = 1) {
  const scale = Math.max(w / width, h / height) * zoom;
  const sw = w / scale,
    sh = h / scale;
  c.drawImage(img, x + (width - sw) / 2, y + (height - sh) * 0.2, sw, sh, left, top, w, h);
}

// A cut-out in two tones of one colour, or as a dark shape. When the picture
// cannot be read back it is used as it is.
export function toned(picture, rgb, dark = false) {
  try {
    return sheet(picture.width, picture.height, (c, w, h) => {
      c.drawImage(picture, 0, 0);
      const view = c.getImageData(0, 0, w, h),
        { data } = view;
      const deep = rgb.map((v) => 255 * v * 0.13 + 5),
        light = pale(rgb, 0.3).map((v) => 255 * v);
      const grey = (i) => (0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255;
      // Set the exposure from the picture itself, so a face reads as clearly
      // whatever the skin: its middle tone always lands at the same place.
      const tones = [];
      for (let i = 0; i < data.length; i += 388) if (data[i + 3] > 200) tones.push(grey(i));
      tones.sort((a, b) => a - b);
      const at = (share) => tones[Math.floor(share * (tones.length - 1))] ?? 0.5;
      const low = at(0.04),
        middle = Math.max(at(0.6), low + 0.05);
      for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) continue;
        const u = dark ? 0.16 * grey(i) : clamp(0.56 * Math.max(0, (grey(i) - low) / (middle - low)) ** 1.2);
        for (let k = 0; k < 3; k++) data[i + k] = mix(deep[k], light[k], u);
      }
      c.putImageData(view, 0, 0);
    });
  } catch {
    return picture;
  }
}

// The pictures of one side. `photos` are cut-outs of each member in a few
// poses and `portraits` their directory pictures; either can be missing.
function cast(team, rgb, photos = [], portraits = []) {
  return team.map((member, i) => {
    const shots = photos[i] ?? {};
    const kept = {};
    const tone = (name, kind) =>
      shots[name] && (kept[name + kind] ??= toned(shots[name], rgb, kind === "dark"));
    const [first, last] = nameLines(member.name);
    return {
      first,
      last,
      full: [first, last].filter(Boolean).join(" "),
      shots,
      two: (name) => tone(name, "two"),
      dark: (name) => tone(name, "dark"),
      // A drawn portrait only stands in where there are no photographs.
      portrait: portraits[i]?.drawn && shots.close ? null : (portraits[i] ?? null),
    };
  });
}

// A framed portrait, turned a little, as if dropped on the table.
function photograph(c, member, x, y, size, turn, rgb, zoom) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.fillStyle = css(pale(rgb, 0.7));
  c.fillRect(-size * 0.53, -size * 0.53, size * 1.06, size * 1.06);
  c.fillStyle = css(rgb, 0.3);
  c.fillRect(-size / 2, -size / 2, size, size);
  if (member.portrait) cover(c, member.portrait, -size / 2, -size / 2, size, size, zoom);
  else if (member.shots.close) {
    c.beginPath();
    c.rect(-size / 2, -size / 2, size, size);
    c.clip();
    figure(c, member.shots.close, 0, size / 2, size * 1.25 * zoom);
  }
  c.restore();
}

// Where nobody has a picture their initial stands in, as large as the screen.
function standIn(kit, c, member, x, y, size) {
  set(c, kit.words(member.last.slice(0, 1), "line", css(pale(kit.tint, 0.4))), x, y - size, size);
}

// Entrance packages ---------------------------------------------------------

// Names along the foot of a wide screen: the first name over the last, on a
// plate in the wrestler's colour.
function billing(c, w, h, kit, side, s, large = false) {
  const { rgb, folk } = side;
  const slide = 1 - smooth(s, 0.05, 0.4);
  if (folk.length > 1) {
    const share = w / folk.length;
    folk.forEach((member, i) =>
      set(c, kit.words(member.last), share * (i + 0.5) + slide * w * 0.12, h * 0.74, h * 0.15, {
        most: share * 0.86,
        alpha: 1 - slide,
      }),
    );
    return;
  }
  const [member] = folk,
    size = h * (large ? 0.24 : 0.17),
    y = h * 0.93 - size;
  const x = w * 0.045 - slide * w * 0.12;
  if (member.first)
    set(c, kit.words(member.first), x, y - h * 0.115, h * 0.075, {
      align: 0,
      most: w * 0.5,
      alpha: 1 - slide,
    });
  set(
    c,
    kit.words(member.last, large ? "metal" : "solid", large ? css6(pale(rgb, 0.35)) : cream),
    x,
    y,
    size,
    {
      align: 0,
      most: w * (large ? 0.66 : 0.56),
      alpha: 1 - slide,
    },
  );
}
export const css6 = (rgb) =>
  "#" +
  rgb
    .map((v) =>
      Math.round(255 * clamp(v))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

// Rows of one word running opposite ways behind the wrestler.
export function runners(c, w, h, kit, text, colour, s, rows, alpha = 0.55) {
  const size = (h / rows) * 0.62;
  for (let r = 0; r < rows; r++) {
    const words = kit.words(text, r % 2 ? "solid" : "line", colour);
    const step = (words.run * size) / words.cap + size * 0.8;
    const run = (((r % 2 ? -1 : 1) * s * h * 0.42 + r * step * 0.4) % step) - step;
    for (let x = run; x < w + step; x += step)
      set(c, words, x, (r + 0.19) * (h / rows), size, { align: 0, alpha });
  }
}

// The seven pictures of a package on a screen that is wider than it is tall.
const wide = [
  // The shape of them against the light, coming up into full colour.
  (c, w, h, kit, side, s) => {
    const { rgb, folk } = side,
      push = 1 + 0.05 * s;
    runners(c, w, h, kit, folk.map((m) => m.last).join("  "), css(pale(rgb, 0.3)), s, 2, 0.4);
    folk.forEach((member, i) => {
      const x = folk.length > 1 ? w * (0.3 + 0.4 * i) : w * 0.68;
      const lit = smooth(s, 0.3, 0.8);
      figure(c, member.dark("hero") ?? null, x, h * 1.02, h * 1.02 * push);
      figure(c, member.shots.hero, x, h * 1.02, h * 1.02 * push, { alpha: lit });
      if (!member.shots.hero) photograph(c, member, x, h * 0.46, h * 0.72, 0.05, rgb, push);
    });
  },
  // Close on the face, in two tones.
  (c, w, h, kit, side, s) => {
    const member = side.folk[0];
    const x = w * (0.7 - 0.05 * s);
    if (member.shots.close) figure(c, member.two("close"), x, h * 1.1, h * 1.24);
    else photograph(c, member, x, h * 0.5, h * 0.84, -0.04, side.rgb, 1.1 + 0.1 * s);
  },
  // Their name, in rows of words, with the pose in front.
  (c, w, h, kit, side, s) => {
    const member = side.folk.at(-1);
    runners(c, w, h, kit, member.full, css(pale(side.rgb, 0.55)), s + 1, 3, 0.8);
    if (member.shots.flex) figure(c, member.shots.flex, w * 0.5, h * 1.02, h * (1.04 + 0.05 * stutter(s)));
    else photograph(c, member, w * 0.5, h * 0.46, h * 0.74, 0.06, side.rgb, 1 + 0.08 * stutter(s));
  },
  // Their pictures dropped one on another.
  (c, w, h, kit, side, s) => {
    const { folk, rgb } = side;
    const one = folk[0],
      two = folk.at(-1);
    const fall = (k) => 1 + 0.35 * (1 - smooth(s, k * 0.14, k * 0.14 + 0.16));
    if (two.shots.side) figure(c, two.two("side"), w * 0.24, h * 1.04, h * 1.08);
    photograph(c, two, w * 0.48, h * 0.42, h * 0.56 * fall(1), -0.09, rgb, 1.25);
    photograph(c, one, w * 0.76, h * 0.47, h * 0.7 * fall(0), 0.06, rgb, 1);
  },
  // Three tall slices sliding past each other.
  (c, w, h, kit, side, s) => {
    const { folk, rgb } = side;
    const shots = ["close", "flex", "side"];
    const share = w / 3;
    shots.forEach((name, i) => {
      const member = folk[i % folk.length];
      c.save();
      c.beginPath();
      c.rect(share * i + 3, 0, share - 6, h);
      c.clip();
      c.fillStyle = css(rgb, i === 1 ? 0.62 : 0.34);
      c.fillRect(share * i, 0, share, h);
      const move = (i % 2 ? -1 : 1) * h * (0.1 - 0.16 * s);
      const picture = i === 1 ? member.shots[name] : member.two(name);
      if (picture) figure(c, picture, share * (i + 0.5), h * 1.13 + move, h * 1.26);
      else photograph(c, member, share * (i + 0.5), h * 0.5 + move, share * 1.1, 0, rgb, 1 + 0.2 * i);
      c.restore();
    });
  },
  // Punch in on the pose, step by step.
  (c, w, h, kit, side, s) => {
    const member = side.folk.at(-1);
    const near = 1.15 + 0.2 * stutter(s);
    // The head stays in the frame however close it goes.
    if (member.shots.flex)
      figure(c, member.shots.flex, w * 0.62, h * Math.max(1.02, 0.05 + 0.75 * near), h * near);
    else photograph(c, member, w * 0.62, h * 0.48, h * 0.86, 0, side.rgb, near);
  },
  // All of it: in full colour with the whole name, held to the end.
  (c, w, h, kit, side, s) => {
    const { folk } = side,
      push = 1 + 0.016 * Math.min(s, 6);
    folk.forEach((member, i) => {
      const x = folk.length > 1 ? w * (0.29 + 0.42 * i) : w * 0.72;
      if (folk.length < 2) figure(c, member.two("side"), w * 0.3, h * 1.1, h * 1.3 * push, { alpha: 0.32 });
      if (member.shots.hero) figure(c, member.shots.hero, x, h * 1.03, h * 1.06 * push, { flip: i > 0 });
      else photograph(c, member, x, h * 0.44, h * 0.76, 0, side.rgb, push);
    });
  },
];

function packageWide(c, w, h, kit, side, shot, s) {
  backdrop(c, w, h, side.rgb, side.design, s + shot * 1.7);
  wide[shot](c, w, h, kit, side, s);
  const last = shot === wide.length - 1;
  foot(c, w, h, 0.5, 0.82);
  // The name is there from the first picture and grows for the last.
  billing(c, w, h, kit, side, shot === 0 || last ? s : 1, last);
  c.fillStyle = css(pale(side.rgb, 0.2));
  c.fillRect(0, h * 0.972, w, h * 0.014);
  if (last) sheen(c, w, h, s);
}

// The same package for a screen that is taller than it is wide.
function packageTall(c, w, h, kit, side, shot, s) {
  const { rgb, folk } = side;
  const member = folk[shot % folk.length];
  backdrop(c, w, h, rgb, side.design, s + shot * 1.7);
  const step = 1 + 0.06 * stutter(s);
  const pose = ["hero", "close", "flex", "portrait", "side", "flex", "hero"][shot];
  const picture = member.shots[pose];
  // Hung from the top, so a punch in keeps the head in the frame.
  const hang = (one, x, tall, more) => figure(c, one, x, h * 0.06 + tall, tall, more);
  if (!picture) photograph(c, member, w / 2, h * 0.4, w * 0.84, shot % 2 ? 0.05 : -0.04, rgb, step);
  else if (shot === 0) {
    hang(member.dark(pose), w / 2, w * 1.56);
    hang(picture, w / 2, w * 1.56, { alpha: smooth(s, 0.3, 0.8) });
  } else if (shot === 1 || shot === 4) hang(member.two(pose), w / 2, w * 1.62 * step);
  else if (shot === 6 && folk.length > 1)
    folk.forEach((one, i) => hang(one.shots.hero, w * (0.3 + 0.4 * i), w * 1.36, { flip: i > 0 }));
  else hang(picture, w / 2, w * 1.56 * step);
  foot(c, w, h, 0.6, 0.94);
  folk.forEach((one, i) =>
    set(c, kit.words(one.last), w / 2, h * (folk.length > 1 ? 0.79 + 0.09 * i : 0.84), h * 0.075, {
      most: w * 0.9,
    }),
  );
  c.fillStyle = css(pale(rgb, 0.2));
  c.fillRect(w * 0.04, h * 0.016, w * 0.92, h * 0.014);
  c.fillRect(w * 0.04, h * 0.968, w * 0.92, h * 0.014);
}

// Wipe one picture over another along a slanted edge.
export function over(c, w, h, shown, draw) {
  if (shown <= 0) return;
  c.save();
  if (shown < 1) {
    const lean = h * 0.3,
      x = mix(-lean, w + lean, shown);
    path(c, [
      [-lean - 1, 0],
      [x + lean, 0],
      [x - lean, h],
      [-lean - 1, h],
    ]);
    c.clip();
  }
  draw();
  c.restore();
}

function entrancePackage(c, w, h, kit, { team, s }) {
  const side = kit.sides[team];
  const draw = w > h ? packageWide : packageTall;
  const { shot, since, shown } = pictureAt(s, kit.motion);
  if (shown < 1) draw(c, w, h, kit, side, shot - 1, cuts[shot] - cuts[shot - 1] + since);
  over(c, w, h, shown, () => draw(c, w, h, kit, side, shot, kit.motion ? since : 1));
}

// Cards ---------------------------------------------------------------------

// One picture over the whole stage, for scenery built of screens. An emblem over
// the door is the middle of it, so that is where they stand. Where there is a
// screen over the door they stand on both sides of it instead, with their heads
// at `beside` of the height. The rest of the scenery is cut into odd shapes, so
// it gets their name in rows as tall as a person and nothing that has to be read
// whole.
function scene(c, w, h, kit, { card, team, s, beside }) {
  const side = kit.sides[team],
    { rgb, folk } = side,
    won = card === "winner";
  const { shot, since, shown } = won
    ? { shot: cuts.length - 1, since: s, shown: 1 }
    : pictureAt(s, kit.motion);
  const run = kit.motion ? s : 1;
  backdrop(c, w, h, rgb, side.design, run);
  // Their own light behind them, brightest in the middle.
  const light = c.createRadialGradient(w / 2, h * 0.36, h * 0.05, w / 2, h * 0.4, w * 0.56);
  light.addColorStop(0, css(pale(rgb, 0.3), 1, 0.7));
  light.addColorStop(0.45, css(rgb, 0.8, 0.4));
  light.addColorStop(1, css(rgb, 0.5, 0));
  c.fillStyle = light;
  c.fillRect(0, 0, w, h);
  const news = won ? kit.news || (folk.length > 1 ? "WINNERS" : "WINNER") : "";
  runners(
    c,
    w,
    h,
    kit,
    [...folk.map((m) => m.last), ...(news ? [news] : [])].join("  "),
    css(pale(won ? kit.show.rgb : rgb, 0.62)),
    run * 0.7,
    4,
    0.6,
  );
  const pose = (k) => ["hero", "close", "flex", "hero", "side", "flex", "hero"][k];
  // One picture of them fades into the next.
  const cast = beside != null && folk.length === 1 ? [folk[0], folk[0]] : folk;
  const draw = (k, since, alpha) =>
    cast.forEach((member, i) => {
      const x = w * (beside != null ? 0.155 + 0.69 * i : folk.length > 1 ? 0.4 + 0.2 * i : 0.5),
        name = won ? "flex" : pose(k),
        near = name === "close";
      const picture = member.shots[name],
        push = 1 + 0.02 * Math.min(since, 6),
        size = h * (beside != null ? 0.76 : folk.length > 1 ? 0.62 : near ? 0.94 : 0.76) * push,
        // Raised hands go up past the head, which stays where it is.
        top = h * (beside ?? 0.03) - (beside != null && name === "flex" ? 0.14 * size : 0);
      // Hung by the head, which keeps clear of the top of the shape.
      if (picture) {
        const lit = !won && k === 0 ? smooth(since, 0.3, 0.9) : 1;
        if (lit < 1) figure(c, member.dark(name), x, top + size, size, { alpha, flip: i > 0 });
        figure(c, picture, x, top + size, size, { alpha: alpha * lit, flip: i > 0 });
      } else if (alpha > 0.5)
        photograph(c, member, x, top + h * 0.33, h * (beside != null ? 0.4 : 0.46), 0, rgb, push);
    });
  if (shown < 1) draw(shot - 1, cuts[shot] - cuts[shot - 1] + since, 1 - shown);
  draw(shot, kit.motion ? since : 1, shown);
  // From the belt down their colour closes over them, and their name goes by on
  // both sides of the doorway.
  const belt = h * Math.max(0.5, (beside ?? 0) + 0.31);
  const floor = c.createLinearGradient(0, belt, 0, belt + h * 0.13);
  floor.addColorStop(0, css(rgb, 0.24, 0));
  floor.addColorStop(1, css(rgb, 0.24, 1));
  c.fillStyle = floor;
  c.fillRect(0, belt, w, h - belt);
  c.save();
  c.translate(0, h * 0.67);
  const names = [news, ...folk.map((m) => m.last)].filter(Boolean).join("  ");
  runners(c, w, h * 0.33, kit, names, css6(pale(won ? kit.show.rgb : rgb, 0.55)), run * 0.7, 3, 0.95);
  c.restore();
}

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
    backdrop(c, w, h, side.rgb, side.design, 0.6 * s + 3 * k);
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
  const names = kit.sides.map(({ folk }) => folk.map((m) => m.last).join(" & "));
  if (tall) {
    names.forEach((name, k) =>
      set(c, kit.words(name), w / 2, h * (k ? 0.9 : 0.4), h * 0.06, { most: w * 0.92 }),
    );
    set(c, kit.words("VS", "metal", css6(pale(kit.show.rgb, 0.3))), w / 2, h * 0.46, h * 0.08);
    return;
  }
  foot(c, w, h, 0.52, 0.9);
  names.forEach((name, k) =>
    set(c, kit.words(name), w * (k ? 0.76 : 0.24), h * 0.72, h * 0.12, { most: w * 0.42 }),
  );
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
  backdrop(c, w, h, rgb, "smoke", s, true);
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
  backdrop(c, w, h, side.rgb, side.design, s);
  const news = kit.news || (side.folk.length > 1 ? "WINNERS" : "WINNER");
  const tall = h > w;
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
      set(c, kit.words(m.last), w / 2, h * (0.84 + 0.07 * i), h * 0.06, { most: w * 0.9 }),
    );
    return;
  }
  const many = side.folk.length > 1;
  const at = many ? w / 2 : w * 0.045,
    align = many ? 0.5 : 0;
  set(c, kit.words(news, "metal", gold), at, h * 0.56, h * 0.1, { align, most: w * 0.6 });
  set(c, kit.words(side.folk.map((m) => m.last).join(" & ")), at, h * 0.71, h * 0.2, {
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
      backdrop(c, wide, h, rgb, side.design, s);
      c.restore();
    }
  } else cloth(c, w, h, kit, s, { u: h * 0.62, strength: 0.7, hue: house ? null : rgb });
  return { rgb, house, s };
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
  const { rgb, s } = ground(c, w, h, kit, card);
  const size = h * 0.52;
  // Faces ride along between the words where there are photographs of them.
  const list = messages[card.card](kit, card).filter((one) => (one?.shots ? one.shots.close : one));
  let line = 0;
  const words = list.map((one) =>
    one.shots
      ? { face: one.two("close"), run: 1.3 * h, cap: size }
      : say(kit, one, "solid", line++ % 2 ? css6(pale(rgb, 0.55)) : cream),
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
      // The company's mark stands between one message and the next.
      const at = x + long + (space * fit + spare) / 2;
      if (card.credit) sign(c, card.credit, at, h * 0.5, h * 0.78, css(pale(rgb, 0.45)), css(rgb, 0.4));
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
  const { rgb, house } = ground(c, w, h, kit, card);
  const list = lines(kit, card);
  const s = kit.motion ? card.s : 0;
  const k = Math.floor(s / turn),
    lift = smooth(s - k * turn, turn - 1, turn);
  [k, k + 1].forEach((n, i) => {
    if (i > lift * 4) return;
    const tone = (n % list.length) % 2 ? css6(pale(rgb, 0.55)) : cream;
    set(c, say(kit, list[n % list.length], "solid", tone), w / 2, h * (0.21 + i - lift), h * 0.58, {
      most: w * 0.88,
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
      backdrop(c, w, h, one.rgb, one.design, 0.6 * s + 3 * k);
      one.folk.forEach((member, i) => {
        const x = h * (0.62 + 0.8 * i);
        if (member.shots.close) portrait(c, member.shots.close, k ? w - x : x, h, 1 + drift, k === 0);
      });
      const room = one.folk.length * 0.8 + 0.45;
      const middle = (h * room + w / 2 - h * 0.45) / 2;
      const name = one.folk.map((m) => m.last).join(" & ");
      set(c, kit.words(name), k ? w - middle : middle, h * 0.33, h * 0.34, {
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
      if (picture) portrait(c, picture, k ? w - h * 0.72 : h * 0.72, h, near, k === 0);
    }
    const [one, two] = lines(kit, card);
    if (card.card === "winner") {
      set(c, kit.words(one, "metal", gold), w / 2, h * 0.15, h * 0.2, { most: w * 0.5 });
      set(c, kit.words(two), w / 2, h * 0.45, h * 0.36, { most: w * 0.52 });
    } else if (folk.length > 1)
      set(c, kit.words(folk.map((m) => m.last).join(" & ")), w / 2, h * 0.28, h * 0.44, { most: w * 0.56 });
    else {
      set(c, kit.words(one), w / 2, h * 0.17, h * 0.4, { most: w * 0.56 });
      set(c, kit.words(two, "solid", css6(pale(rgb, 0.55))), w / 2, h * 0.68, h * 0.15, { most: w * 0.4 });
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
  { photos = [], portraits = [], colours, design = () => "shafts", motion = true } = {},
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
    sides: (match?.teams ?? []).map((team, i) => ({
      rgb: colours?.[i] ?? rgbOf(team[0]?.look?.gear, show.colour),
      design: design(team[0]),
      folk: cast(team, colours?.[i] ?? rgbOf(team[0]?.look?.gear, show.colour), photos[i], portraits[i]),
    })),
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
