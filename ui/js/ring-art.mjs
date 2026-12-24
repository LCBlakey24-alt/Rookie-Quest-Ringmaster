// Artwork for the ring's apron: the promotion's own print, and one for each
// sponsor that can buy its name on the ring. Every brand is invented for the
// game; its emblem is in sponsor-emblems.mjs. The covers of the pads,
// the posts and the barricade are printed here too, so that everything round the
// ring is one set. Nothing in this file needs Three.js, so the match, the booking
// pages and the Arena Workshop all print the same panel.
import { brandOf, write } from "./show-brands.mjs";
import { fillPattern } from "./show-patterns.mjs";
import { emblem, emblems, faces, settings } from "./sponsor-emblems.mjs";

export { emblems };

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
export const mix = (a, b, share) => {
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

// Printing ------------------------------------------------------------------

function dot(c, x, y, radius, colour) {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fill();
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

// The promotion's own colours -------------------------------------------------

const night = "#05070d";
// What a company's cloth is dyed, and the inks printed on it: `one` and `two`
// for the pattern, `ink` for lettering and `trim` for borders.
export function brandInks(brand, accent, second = cream) {
  const main = mix(accent, night, 0.12),
    other = mix(second, night, 0.12);
  const [ground, one, two] = {
    main: [main, mix(accent, night, 0.42), second],
    second: [other, mix(second, night, 0.42), accent],
    dark: [mix(accent, night, 0.8), mix(accent, night, 0.22), second],
    darksecond: [mix(second, night, 0.78), mix(second, night, 0.22), accent],
    black: ["#0b0d12", mix(accent, night, 0.3), second],
    navy: [navy, "#2a3f63", accent],
  }[brand.ground];
  // Pale lettering unless the cloth is too bright for it.
  const ink = contrast(ground, cream) >= 2.7 ? cream : night;
  const trim = [two, accent, second, cream].find((colour) => contrast(colour, ground) >= 1.9) ?? ink;
  const deep = mix(ground, night, 0.45);
  return { ground, deep, one, two, ink, trim, rim: ink === cream ? deep : mix(ground, cream, 0.6) };
}

// The event's emblem, or else the company's logo, or its initials on a plate
// where there is no picture.
function badge(c, brand, inks, x, y, size) {
  if (brand.event) {
    c.save();
    c.shadowColor = "#01040cd0";
    c.shadowBlur = size * 0.07;
    brand.event.mark(c, x, y, size);
    c.restore();
    return;
  }
  if (brand.logo) {
    c.save();
    c.shadowColor = "#01040cb0";
    c.shadowBlur = size * 0.05;
    c.drawImage(brand.logo, x - size / 2, y - size / 2, size, size);
    c.restore();
    return;
  }
  dot(c, x, y, size * 0.46, inks.trim);
  dot(c, x, y, size * 0.42, inks.deep);
  write(c, brand, brand.short, x, y + size * 0.13, size * 0.26, { most: size * 0.68, fill: cream });
}

// The name of the show. An event's is in its own lettering, and in its own metal
// where that reads on the cloth behind it.
function billing(c, { brand, inks, name }, x, y, tall, { on = inks.ground, ...more }) {
  const { event } = brand;
  if (!event) return write(c, brand, name, x, y, tall, more);
  const fill = contrast(event.metal, on) >= readable ? event.metal : more.fill;
  return write(c, event.face, event.text, x, y, tall, { ...more, fill });
}

const pattern = (c, brand, inks, box, options) =>
  fillPattern(c, brand.pattern, box, [inks.one, inks.two], options);

// How the panel is set out. Lettering keeps to the clear part of each.
// The same stains every time.
const dice = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const layouts = {
  // No print at all: old cloth, washed out and stained, with the initials sprayed
  // on through a stencil.
  sprayed(c, w, h, { brand, inks }) {
    const random = dice(41);
    c.fillStyle = "#23252a";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) {
      const x = random() * w,
        y = random() * h,
        r = 14 + 90 * random();
      const stain = c.createRadialGradient(x, y, 0, x, y, r);
      const tone = random() < 0.4 ? "#56524b" : "#0d0e11";
      stain.addColorStop(0, tone + "30");
      stain.addColorStop(1, tone + "00");
      c.fillStyle = stain;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    c.globalAlpha = 0.86;
    write(c, brand, brand.short, w / 2, h - 46, h - 92, { most: w * 0.4, fill: mix(inks.trim, night, 0.1) });
    // Paint that missed, and cloth that shows through what did not.
    for (let i = 0; i < 620; i++) {
      c.globalAlpha = 0.2 + 0.5 * random();
      const near = i % 5 === 0;
      dot(
        c,
        w / 2 + (random() - 0.5) * w * (near ? 0.52 : 0.44),
        random() * h,
        0.6 + 2.6 * random() ** 3,
        near ? inks.trim : "#23252a",
      );
    }
    c.globalAlpha = 1;
  },
  // The name on clear cloth, with the pattern coming in from both ends.
  centre(c, w, h, look) {
    const { brand, inks, under } = look;
    pattern(c, brand, inks, [0, 22, w, h - 44], { u: 128, strength: 0.95 });
    const clear = c.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of [
      [0, "00"],
      [0.2, "00"],
      [0.29, "ff"],
      [0.71, "ff"],
      [0.8, "00"],
      [1, "00"],
    ])
      clear.addColorStop(at, inks.ground + alpha);
    c.fillStyle = clear;
    c.fillRect(0, 22, w, h - 44);
    for (const x of [150, w - 150]) badge(c, brand, inks, x, h / 2, 166);
    billing(c, look, w / 2, 134, 78, { most: 960, fill: inks.ink, rim: inks.rim });
    write(c, brand, under, w / 2, 180, 20, { most: 860, fill: inks.trim });
  },
  // The pattern from end to end, and the name on a plate laid over it.
  plate(c, w, h, look) {
    const { brand, inks, under } = look;
    pattern(c, brand, inks, [0, 22, w, h - 44], { u: 112, strength: 0.9 });
    c.fillStyle = inks.deep;
    c.fillRect(w / 2 - 500, 30, 1000, h - 60);
    hem(c, w / 2 - 490, 40, 980, h - 80, inks.trim, 4);
    for (const x of [148, w - 148]) badge(c, brand, inks, x, h / 2, 172);
    billing(c, look, w / 2, 134, 74, { on: inks.deep, most: 920, fill: cream });
    write(c, brand, under, w / 2, 170, 17, { most: 860, fill: inks.trim });
  },
  // A strip of the pattern along the foot, with the name standing on it.
  band(c, w, h, look) {
    const { brand, inks } = look;
    c.fillStyle = inks.deep;
    c.fillRect(0, 142, w, h - 164);
    pattern(c, brand, inks, [0, 142, w, h - 164], { u: 60 });
    c.fillStyle = inks.trim;
    c.fillRect(0, 136, w, 6);
    for (const x of [130, w - 130]) badge(c, brand, inks, x, h / 2, 176);
    billing(c, look, w / 2, 122, 74, { most: 1060, fill: inks.ink, rim: inks.rim });
  },
  // The logo and the name by turns, like the board behind an interview.
  repeat(c, w, h, { brand, inks, name }) {
    pattern(c, brand, inks, [0, 22, w, h - 44], { u: 120, strength: 0.4 });
    const step = w / 4;
    for (let i = 0; i < 4; i++) {
      badge(c, brand, inks, step * i + 74, h / 2, 128);
      write(c, brand, name, step * i + 258, h / 2 + 20, 40, {
        most: 220,
        fill: inks.ink,
        rim: inks.rim,
      });
    }
  },
  // The initials at both ends, larger than the cloth, and the name between them.
  giant(c, w, h, { brand, inks, name, under }) {
    pattern(c, brand, inks, [0, 22, w, h - 44], { u: 150, strength: 0.5 });
    for (const [x, align] of [
      [-14, 0],
      [w + 14, 1],
    ])
      write(c, brand, brand.short, x, h + 12, 206, {
        align,
        most: 430,
        fill: inks.trim,
        rim: inks.deep,
        edge: 0.05,
      });
    c.fillStyle = inks.deep;
    c.fillRect(w / 2 - 330, 46, 660, h - 92);
    write(c, brand, name, w / 2, 132, 62, { most: 610, fill: cream });
    write(c, brand, under, w / 2, 164, 15, { most: 600, fill: inks.trim });
  },
  // Two blocks of cloth sewn together: the pattern in one, the name on the other.
  split(c, w, h, look) {
    const { brand, inks, under } = look;
    const at = 470;
    c.fillStyle = mix(inks.ground, night, 0.68);
    c.fillRect(0, 22, at, h - 44);
    pattern(c, brand, inks, [0, 22, at, h - 44], { u: 116 });
    pattern(c, brand, inks, [w - 150, 22, 150, h - 44], { u: 116 });
    c.fillStyle = inks.trim;
    c.fillRect(at, 22, 8, h - 44);
    c.fillRect(w - 158, 22, 8, h - 44);
    badge(c, brand, inks, at / 2, h / 2, 176);
    const middle = (at + w - 158) / 2;
    billing(c, look, middle, 136, 78, { most: 820, fill: inks.ink, rim: inks.rim });
    write(c, brand, under, middle, 178, 18, { most: 800, fill: inks.ink });
  },
};

function hem(c, x, y, w, h, colour, width) {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.strokeRect(x, y, w, h);
}

const lookOf = ({ brand, accent, second, name }) => {
  const look = brand ?? brandOf({ name });
  return { brand: look, inks: brandInks(look, accent, second), name };
};

// `brand` is the company's look from show-brands.mjs. Without one the panel is
// printed in the plain lettering a promotion of your own starts with.
export function printPromotion(c, w, h, design) {
  const look = lookOf(design),
    { brand, inks, name } = look;
  const fill = c.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, inks.deep);
  fill.addColorStop(0.3, inks.ground);
  fill.addColorStop(0.78, inks.ground);
  fill.addColorStop(1, inks.deep);
  c.fillStyle = fill;
  c.fillRect(0, 0, w, h);
  const under = brand.id ? brand.name.toUpperCase() : "PRO WRESTLING";
  layouts[brand.apron](c, w, h, { ...look, under: under === name ? "PRO WRESTLING" : under });
  welts(c, w, h, inks.trim);
}

// The cover of one turnbuckle pad. The smallest companies have plain ones.
export function printPad(c, w, h, design, ink) {
  const { brand } = lookOf(design);
  if (brand.level === "local") return;
  if (brand.event) return brand.event.mark(c, w / 2, h / 2, Math.min(w, h) * 0.62);
  write(c, brand, brand.short, w / 2, h * 0.64, h * 0.29, { most: w * 0.62, fill: ink });
}

// The padded cover of a ring post, on its side with the foot of the post at the
// left: the initials over and over on the pattern.
export function printPost(c, w, h, design) {
  const { brand, inks } = lookOf(design);
  c.fillStyle = inks.ground;
  c.fillRect(0, 0, w, h);
  pattern(c, brand, inks, [0, 0, w, h], { u: h * 0.8, strength: 0.75 });
  const times = 4,
    step = w / times;
  for (let i = 0; i < times; i++) {
    c.fillStyle = inks.deep;
    c.fillRect(step * (i + 0.12), h * 0.13, step * 0.76, h * 0.74);
    // At an event the emblem comes between one set of initials and the next.
    if (brand.event && i % 2) badge(c, brand, inks, step * (i + 0.5), h / 2, h * 0.7);
    else write(c, brand, brand.short, step * (i + 0.5), h * 0.7, h * 0.4, { most: step * 0.66, fill: cream });
  }
  c.fillStyle = inks.trim;
  for (const y of [0, h * 0.95]) c.fillRect(0, y, w, h * 0.05);
}

// One padded panel of the barricade. Every other one has the logo on it, and
// those between have the initials. At an event they have its emblem and its name.
export function printBarrier(c, w, h, design, logo) {
  const look = lookOf(design),
    { brand, inks } = look;
  c.fillStyle = inks.ground;
  c.fillRect(0, 0, w, h);
  pattern(c, brand, inks, [0, 0, w, h], { u: h * 0.62, strength: logo ? 0.85 : 0.4 });
  if (logo) badge(c, brand, inks, w / 2, h / 2, h * 0.86);
  else if (brand.event)
    billing(c, look, w / 2, h * 0.63, h * 0.27, { most: w * 0.88, fill: inks.ink, rim: inks.rim });
  else
    write(c, brand, brand.short, w / 2, h * 0.68, h * 0.36, {
      most: w * 0.7,
      fill: inks.ink,
      rim: inks.rim,
    });
  c.fillStyle = inks.trim;
  c.fillRect(0, h * 0.93, w, h * 0.07);
  hem(c, 3, 3, w - 6, h - 6, inks.deep, 6);
}

// The logo laid into the middle of the mat, soaked in until it is part of it.
export function printMatLogo(c, x, y, size, design, ink) {
  const { brand, inks } = lookOf(design);
  c.save();
  c.globalAlpha = 0.55;
  // The company's, at an event too.
  if (brand.logo) badge(c, { ...brand, event: null }, inks, x, y, size);
  // Without a logo the initials are printed straight on the cloth.
  else {
    const tall = size * 0.42;
    write(c, brand, brand.short, x, y + tall / 2, tall, { most: size * 1.5, fill: ink });
  }
  c.restore();
}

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

// `sewn` is for cloth, which has welts and eyelets. A screen shows the same artwork without.
export function printSponsor(c, w, h, sponsor, sewn = true) {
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
  if (sewn) welts(c, w, h, inks.trim);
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
