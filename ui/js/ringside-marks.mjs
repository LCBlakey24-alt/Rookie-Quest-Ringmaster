// The names, initials and logos printed on a wrestler's gear.
//
// Each is a mark: what it says, which side of the body it is on, where its
// middle is and how big it may be, all in metres on the resting body. The marks
// of one wrestler are painted on a sheet of their own, which the cloth of
// ringside-wear.mjs looks up in the same resting coordinates. So a mark is part
// of the cloth, and stretches and creases with it.
import * as T from "../vendor/three/three.module.min.js";
import { lettering, write } from "./show-brands.mjs";
import { badge, badgeRim, badges } from "./wrestler-badges.mjs";

// The sheet has the front and back of the body, then the outside of each leg.
// `across` is metres to the right as somebody looking at that side sees it.
export const sides = {
  front: { from: 0, wide: 0.6, low: -0.6 },
  back: { from: 0.6, wide: 0.6, low: -0.6 },
  left: { from: 1.2, wide: 0.34, low: -1 },
  right: { from: 1.54, wide: 0.34, low: -1 },
};
const length = 1.88,
  height = 1.16;
const shin = 0.02; // The outside of a leg is centred this far forward.
const fine = 1000; // Pixels to the metre.

const n = (v) => (Number.isInteger(v) ? v + "." : String(v));
export const marksFragment = `
uniform sampler2D marks;
uniform float marked;
vec3 clothBindDx,clothBindDy;
// The print over this point of the resting body, and how solid it is.
vec4 markAt(vec3 p){
  float side=abs(p.x)-.1+.18*min(p.y,0.)-.045;
  vec2 at,runDx,runDy;
  if(side>0.&&p.y<.06){
    at=vec2((p.x>0.?${n(sides.left.from)}:${n(sides.right.from)})+${n(sides.left.wide / 2)}+(p.x>0.?-1.:1.)*(p.z-${n(shin)}),p.y+1.);
    if(abs(p.z-${n(shin)})>${n(sides.left.wide / 2 - 0.01)})return vec4(0.);
    runDx=clothBindDx.zy;runDy=clothBindDy.zy;
  }else{
    at=vec2(p.z>.015?p.x+.3:.9-p.x,p.y+.6);
    if(abs(p.x)>.29||p.y<-.59)return vec4(0.);
    runDx=clothBindDx.xy;runDy=clothBindDy.xy;
  }
  vec2 size=vec2(${n(1 / length)},${n(1 / height)});
  // Take sharpness from the body, not the atlas seam. The gradients were
  // measured coherently before the piece/side selection or these early exits.
  return textureGrad(marks,at*size,runDx*size,runDy*size);
}
`;

const light = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a, b) {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const night = "#15131b",
  chalk = "#f2efe8";

// Lettering that can be read on both colours of the gear, in one of the
// wearer's own if any will do, and the edge that sets it off.
export function inks({ gear, second = night, accent = chalk }) {
  const clear = (hex) => Math.min(contrast(hex, gear), contrast(hex, second));
  const own = [accent, second, gear, chalk, night];
  const fill =
    [accent, chalk, night].find((hex) => clear(hex) > 2.6) ?? own.sort((a, b) => clear(b) - clear(a))[0];
  const rim = [night, second, gear, chalk].sort((a, b) => contrast(b, fill) - contrast(a, fill))[0];
  return { fill, rim };
}

// "Raven Blade" goes by BLADE on the gear, and RB.
export function called(name) {
  const words = String(name ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9'& -]/g, "")
    .split(/[ -]+/)
    .filter(Boolean);
  return {
    name: words.at(-1) ?? "",
    initials: words
      .map((word) => word[0])
      .join("")
      .slice(0, 3),
  };
}

/*
  Where a wrestler's marks go. `look` says what they are (`lettering`, `badge`)
  and which of the layouts they have (`layout`), `wear` is what they wrestle in.
  A list of these is all there is to it, so one that somebody has put together by
  hand could take its place.
*/
export function gearMarks(look, wear, female = false, long = true) {
  if (!look.lettering || look.lettering === "Plain") return [];
  const main = { Name: "name", Initials: "initials", Logo: "logo" }[look.lettering];
  const logo = badges[look.badge] ? "logo" : main;
  const other = main === "logo" ? "initials" : logo;
  const layout = look.layout ?? 0;
  const mark = (what, on, x, y, tall, wide, turn = 0) => ({ what, on, x, y, tall, wide, turn });
  const word = (on, x, y, tall, wide) =>
    main === "name" ? mark("name", on, x, y, tall, wide) : mark(main, on, x, y, tall * 1.9, wide);
  const marks = [];
  const up = female ? 0.03 : 0;
  if (wear === "Trunks") {
    marks.push(word("back", 0, 0.03, 0.05, 0.25));
    marks.push(mark(other, "front", layout === 1 ? -0.085 : 0.085, 0.045, 0.062, 0.075));
  } else if (wear === "Shorts") {
    marks.push(word("back", 0, 0.03, 0.055, 0.26));
    marks.push(mark(other, "front", layout === 1 ? -0.145 : 0.145, -0.14, 0.09, 0.1));
  } else {
    // Down the outside of one leg, and a logo on the other.
    const [one, two] = layout === 1 ? ["right", "left"] : ["left", "right"];
    if (long) {
      if (main === "name") marks.push(mark("name", one, 0, -0.3, 0.075, 0.36, one === "left" ? 90 : -90));
      else marks.push(mark(main, one, 0, -0.24, 0.12, 0.12));
      marks.push(mark(other, two, 0, -0.24, 0.12, 0.12));
    }
    // A top carries it higher up, so its tights stay plain behind.
    if (wear === "Tights") marks.push(word("back", 0, 0.03 + up, 0.045, 0.24));
  }
  if (wear === "Singlet") {
    if (layout === 2 && main === "name") marks.push(mark("name", "front", 0, 0.3 + up, 0.055, 0.24));
    else marks.push(mark(logo, "front", 0, 0.3 + up, 0.12, 0.13));
    marks.push(word("back", 0, 0.26 + up, 0.055, 0.26));
  }
  if (wear === "Top and tights") {
    marks.push(
      mark(
        layout === 2 ? main : logo,
        "front",
        0,
        0.37,
        layout === 2 && main === "name" ? 0.042 : 0.085,
        0.17,
      ),
    );
    marks.push(word("back", 0, 0.37, 0.042, 0.2));
  }
  // A small one on each knee pad and on the outside of each boot.
  for (const x of [-0.18, 0.18]) marks.push(mark(other, "front", x, -0.444, 0.05, 0.06));
  for (const on of ["left", "right"]) marks.push(mark(logo, on, 0, -0.7, 0.07, 0.075));
  return marks;
}

// Paint them. `face` is the lettering, from lettering().
export function drawMarks(c, marks, look, name, face, fine) {
  const words = called(name),
    { fill, rim } = inks(look);
  for (const { what, on, x, y, tall, wide, turn, colour } of marks) {
    const side = sides[on],
      ink = colour ?? fill;
    c.save();
    c.beginPath();
    c.rect(side.from * fine, 0, side.wide * fine, height * fine);
    c.clip();
    c.translate((side.from + side.wide / 2 + x) * fine, (side.low + height - y) * fine);
    c.rotate((turn * Math.PI) / 180);
    const high = tall * fine,
      room = wide * fine;
    if (what === "logo" && badges[look.badge]) {
      const size = Math.min(high, room);
      badgeRim(c, look.badge, 0, 0, size, rim, size * 0.045);
      badge(
        c,
        look.badge,
        0,
        0,
        size,
        ink,
        look.second && contrast(look.second, ink) > 1.7 ? look.second : rim,
      );
    } else {
      const text = words[what] ?? words.initials;
      write(c, face, text, 0, high / 2, high, { most: room, fill: ink, rim, edge: 0.1 });
    }
    c.restore();
  }
}

const bare = new T.DataTexture(new Uint8Array(4), 1, 1);
bare.needsUpdate = true;

function sheetOf(wide, high, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  draw(canvas.getContext("2d"));
  const map = new T.CanvasTexture(canvas);
  map.premultiplyAlpha = true;
  map.anisotropy = 4;
  return map;
}

// The sheet for one wrestler, as a texture. They have their own, to be let go of
// with the rest of them.
export async function markSheet(look, name, wear, female, long) {
  const marks = gearMarks(look, wear, female, long);
  if (!marks.length || typeof document === "undefined") return { map: bare, marks: [], dispose() {} };
  const face = await lettering(look.letters);
  const map = sheetOf(Math.round(length * fine), Math.round(height * fine), (c) =>
    drawMarks(c, marks, look, name, face, fine),
  );
  return { map, marks, look, name, face, dispose: () => map.dispose() };
}

// What is on the back of the coat they come out in: the name across the shoulders
// with the logo under it, or only the logo. `printed` is from markSheet().
export function coatBack(printed, colour) {
  if (!printed?.face) return null;
  const { look, name, face } = printed,
    { fill, rim } = inks({ gear: colour, second: colour, accent: look.accent }),
    other = look.second && contrast(look.second, fill) > 1.7 ? look.second : rim,
    size = 640;
  return sheetOf(size, size, (c) => {
    const words = called(name),
      text = look.lettering === "Initials" ? words.initials : look.lettering === "Logo" ? "" : words.name;
    const logo = badges[look.badge],
      top = text ? size * 0.3 : 0;
    if (text)
      write(c, face, text, size / 2, logo ? top * 0.72 : size * 0.4, logo ? top * 0.56 : size * 0.24, {
        most: size * 0.9,
        fill,
        rim,
        edge: 0.08,
      });
    if (logo) {
      const big = (size - top) * 0.86;
      badgeRim(c, look.badge, size / 2, top + (size - top) / 2, big, rim, big * 0.03);
      badge(c, look.badge, size / 2, top + (size - top) / 2, big, fill, other);
    }
  });
}
