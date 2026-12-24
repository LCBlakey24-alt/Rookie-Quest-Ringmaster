// A sponsor's artwork everywhere but the ring's apron: the middle and the corners
// of the mat, the pads and posts at the corners of the ring, and the barricade.
// Like ring-art.mjs, nothing here needs Three.js.
import { apronInks, contrast, luminance, mix, twoLines } from "./ring-art.mjs";
import { emblem, faces, settings } from "./sponsor-emblems.mjs";

const tau = 2 * Math.PI;
const night = "#05070d",
  cream = "#f7f8fb";

// The brand's name in its own face, on one line or two, whichever comes out
// larger in a box `most` wide and `tall` high with its middle at `x` and `y`.
function name(c, sponsor, x, y, most, tall, colour) {
  const font = faces[settings[sponsor.id][0]],
    words = sponsor.name.toUpperCase();
  const fit = (lines) => {
    const px = tall / (1.14 * lines.length - 0.14);
    c.font = font(px);
    const wide = Math.max(...lines.map((line) => c.measureText(line)?.width || 1));
    return { lines, px: Math.min(px, (px * most) / wide) };
  };
  const [one, two] = [[words], twoLines(words)].map(fit);
  const { lines, px } = two.px > one.px ? two : one;
  c.font = font(px);
  c.fillStyle = colour;
  c.textAlign = "center";
  lines.forEach((line, i) =>
    c.fillText(line, x, y + px * (0.36 + 1.14 * (i - (lines.length - 1) / 2)), most * 1.02),
  );
}

// Paint on the mat is the brand's own colour, taken darker on a pale cloth or
// lighter on a black one until it reads.
export function matInk(colour, cloth) {
  const towards = luminance(cloth) > 0.18 ? night : cream;
  let ink = colour;
  while (contrast(ink, cloth) < 3.4) ink = mix(ink, towards, 0.06);
  return ink;
}

// The brand's emblem over its name in the middle of the mat, `size` across,
// soaked in like the rest of the paint. There is nothing round it.
export function printMatSponsor(c, sponsor, size, cloth) {
  const spare = document.createElement("canvas");
  spare.width = spare.height = size;
  const s = spare.getContext("2d"),
    ink = matInk(sponsor.colour, cloth);
  emblem(s, sponsor.id, size / 2, size * 0.34, size * 0.46, ink, null);
  name(s, sponsor, size / 2, size * 0.74, size * 0.96, size * 0.24, ink);
  c.save();
  c.globalAlpha = 0.8;
  c.drawImage(spare, -size / 2, -size / 2);
  c.restore();
}

// Each corner of the mat painted in the brand's colour, with its emblem, and its
// name just inside the cut. `side` is half the mat's width, and `upright` how far the
// emblems are turned to stand straight in front of the main camera.
export function printMatCorners(c, sponsor, side, upright = tau / 4) {
  const { field, ink, trim } = apronInks(sponsor.colour);
  const legs = 430,
    at = side - 24;
  for (let i = 0; i < 4; i++) {
    c.save();
    c.rotate((i * tau) / 4);
    const cut = (from, to, colour) => {
      c.fillStyle = colour;
      c.beginPath();
      c.moveTo(at - from, at);
      c.lineTo(at - to, at);
      c.lineTo(at, at - to);
      c.lineTo(at, at - from);
      c.fill();
    };
    c.globalAlpha = 0.86;
    cut(0, legs, field);
    cut(legs + 14, legs + 30, trim);
    c.globalAlpha = 0.95;
    c.save();
    c.translate(at - legs / 2, at - legs / 2);
    c.rotate(-tau / 8);
    name(c, sponsor, 0, 44, 452, 50, ink);
    c.restore();
    c.translate(at - legs * 0.25, at - legs * 0.25);
    c.rotate(upright - (i * tau) / 4);
    emblem(c, sponsor.id, 0, 0, 150, ink, field);
    c.restore();
  }
}

function ground(c, w, h, { field, shade }) {
  const fill = c.createLinearGradient(0, 0, 0, h);
  for (const [at, colour] of [
    [0, shade],
    [0.32, field],
    [0.74, field],
    [1, shade],
  ])
    fill.addColorStop(at, colour);
  c.fillStyle = fill;
  c.fillRect(0, 0, w, h);
}

// The cover of one turnbuckle pad.
export function printPadSponsor(c, w, h, sponsor) {
  const inks = apronInks(sponsor.colour);
  c.fillStyle = inks.field;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = inks.trim;
  c.lineWidth = 7;
  c.strokeRect(12, 12, w - 24, h - 24);
  emblem(c, sponsor.id, w / 2, h / 2, h * 0.72, inks.ink, inks.field);
}

// The cover of a ring post, on its side with the foot at the left.
export function printPostSponsor(c, w, h, sponsor) {
  const inks = apronInks(sponsor.colour);
  ground(c, w, h, inks);
  const step = w / 3;
  for (let i = 0; i < 3; i++) {
    emblem(c, sponsor.id, step * (i + 0.16), h / 2, h * 0.78, inks.ink, inks.field);
    name(c, sponsor, step * (i + 0.62), h / 2, step * 0.64, h * 0.6, inks.ink);
  }
  c.fillStyle = inks.trim;
  for (const y of [0, h * 0.95]) c.fillRect(0, y, w, h * 0.05);
}

// One panel of the barricade, or a banner tied to its rails.
export function printBarrierSponsor(c, w, h, sponsor) {
  const inks = apronInks(sponsor.colour);
  ground(c, w, h, inks);
  emblem(c, sponsor.id, w * 0.2, h * 0.46, h * 0.6, inks.ink, inks.field);
  name(c, sponsor, w * 0.64, h * 0.46, w * 0.6, h * 0.5, inks.ink);
  c.fillStyle = inks.trim;
  c.fillRect(0, h * 0.9, w, h * 0.1);
  c.strokeStyle = inks.shade;
  c.lineWidth = 6;
  c.strokeRect(3, 3, w - 6, h - 6);
}
