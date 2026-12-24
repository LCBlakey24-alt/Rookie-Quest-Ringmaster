// A sponsor's artwork everywhere but the ring's apron: the mat of a ring of any
// shape, the pads and posts at the corners of the ring, and the barricade.
// Like ring-art.mjs, nothing here needs Three.js.
import { apronInks, contrast, luminance, mix, twoLines } from "./ring-art.mjs";
import { spotsOn, turned } from "./ring-spots.mjs";
import { emblem, faces, settings } from "./sponsor-emblems.mjs";

const tau = 2 * Math.PI;
const night = "#05070d",
  cream = "#f7f8fb";

// The brand's name in its own face, on one line or two, whichever comes out
// larger in a box `most` wide and `tall` high.
function lettered(c, sponsor, most, tall) {
  const font = faces[settings[sponsor.id][0]],
    words = sponsor.name.toUpperCase();
  const fit = (lines) => {
    const px = tall / (1.14 * lines.length - 0.14);
    c.font = font(px);
    const wide = Math.max(...lines.map((line) => c.measureText(line)?.width || 1)),
      scale = Math.min(1, most / wide);
    return { lines, px: px * scale, wide: wide * scale, font };
  };
  const [one, two] = [[words], twoLines(words)].map(fit);
  return two.px > one.px ? two : one;
}
// That name with its middle at `x` and `y`.
function name(c, sponsor, x, y, most, tall, colour) {
  const { lines, px, font } = lettered(c, sponsor, most, tall);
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

// Paint that has soaked into the cloth: drawn whole on a spare canvas, so that the
// emblem and the name fade as one.
function soaked(c, w, h, draw) {
  const spare = document.createElement("canvas");
  spare.width = Math.ceil(w);
  spare.height = Math.ceil(h);
  const s = spare.getContext("2d");
  s.translate(w / 2, h / 2);
  draw(s);
  c.save();
  c.globalAlpha = 0.8;
  c.drawImage(spare, -w / 2, -h / 2);
  c.restore();
}

// The brand's emblem over its name in the middle of the mat, `size` across. There
// is nothing round it.
function middle(c, sponsor, size, ink) {
  soaked(c, size, size, (s) => {
    emblem(s, sponsor.id, 0, -size * 0.16, size * 0.46, ink, null);
    name(s, sponsor, 0, size * 0.24, size * 0.96, size * 0.24, ink);
  });
}

/*
  How big everything on a mat is, for a ring of this shape, in the units it is
  drawn in. A square ring has long sides and sharp corners. With more sides each
  side is shorter and each corner flatter, so a corner's patch is cut deeper into
  the ring instead, and shrinks if there are names along the sides as well.
*/
export const inset = 24 / 768;
export function matSizes(shape, spots) {
  const unit = shape.apothem / 768,
    edge = shape.apothem * (1 - inset),
    long = 2 * edge * Math.tan(shape.step / 2),
    half = shape.step / 2,
    along = spots.some((id) => id.startsWith("side"));
  // A corner's patch: `leg` along each side, `wide` across the cut, `high` from the
  // cut to the corner. `drop` is how far a flat corner's patch runs on past that.
  const leg = Math.min(430 * unit, long * (along ? 0.3 : 0.4)),
    wide = 2 * leg * Math.cos(half),
    high = leg * Math.sin(half),
    deep = Math.max(high, Math.min(304 * unit, 0.475 * wide));
  const foot = edge / Math.cos(half) - deep;
  // A name along a side starts this far in, clear of whatever lines the mat's edge.
  // It is no longer than the ring is there, and stops short of any corner patches.
  const top = 172 * unit,
    tall = 120 * unit,
    out = shape.apothem - top;
  const room = [760 * unit, 2 * (out - tall) * Math.tan(half) - 24 * unit];
  if (spots.some((id) => id.startsWith("corner")))
    room.push((2 * (foot - 30 * unit - out * Math.cos(half))) / Math.sin(half));
  return {
    unit,
    middle: (shape.sides === 4 ? 820 : 770) * unit,
    corner: { leg, wide, high, deep, drop: deep - high, foot },
    side: { tall, long: Math.min(...room), from: out - tall / 2 },
  };
}

// One corner painted in the brand's colour, with its emblem, and its name just
// inside the cut. Drawn with the foot of the patch at the origin and the corner
// of the ring straight down the page. The emblem stands up for the main camera.
function corner(c, sponsor, { wide, deep, drop }, half, heading) {
  const { field, ink, trim } = apronInks(sponsor.colour),
    scale = deep / 304;
  // The patch, or its outline `more` further out into the mat.
  const patch = (more) => {
    c.moveTo(0, deep);
    for (const side of [1, -1]) {
      const x = side * (wide / 2 + more),
        points = [
          [x, drop - more * Math.tan(half)],
          [x, -more],
        ];
      for (const [px, py] of side > 0 ? points : points.reverse()) c.lineTo(px, py);
    }
    c.closePath();
  };
  c.save();
  c.globalAlpha = 0.86;
  c.fillStyle = field;
  c.beginPath();
  patch(0);
  c.fill();
  c.fillStyle = trim;
  c.beginPath();
  patch(21 * scale);
  patch(10 * scale);
  c.fill("evenodd");
  c.globalAlpha = 0.95;
  c.save();
  c.translate(0, 44 * scale);
  if (turned(heading)) c.rotate(tau / 2);
  name(c, sponsor, 0, 0, Math.min(452 * scale * (drop > 1 ? 1.12 : 1), wide * 0.86), 50 * scale, ink);
  c.restore();
  c.translate(0, deep * (drop > 1 ? 0.6 : 0.5));
  c.rotate(-heading - tau / 2);
  emblem(c, sponsor.id, 0, 0, 150 * scale, ink, field);
  c.restore();
}

// The emblem and the name in a row along one side.
function along(c, sponsor, { long, tall }, ink) {
  soaked(c, long, tall, (s) => {
    const gap = tall * 0.18,
      word = lettered(s, sponsor, long - tall - gap, tall * 0.78),
      from = -(tall + gap + word.wide) / 2;
    emblem(s, sponsor.id, from + tall / 2, 0, tall * 0.96, ink, null);
    name(s, sponsor, from + tall + gap + word.wide / 2, 0, word.wide, tall * 0.78, ink);
  });
}

// Every sponsor on a mat of this shape, as { spot: brand }, on a cloth of this
// colour. The middle of the ring is at the origin and the stage at the top.
export function printMat(c, shape, brands, cloth) {
  const spots = spotsOn(shape).filter(({ id }) => brands[id]),
    sizes = matSizes(
      shape,
      spots.map(({ id }) => id),
    );
  for (const { id, kind, heading } of spots) {
    const sponsor = brands[id],
      ink = matInk(sponsor.colour, cloth);
    c.save();
    if (kind === "middle") middle(c, sponsor, sizes.middle, ink);
    else {
      c.rotate(heading + tau / 2);
      c.translate(0, kind === "side" ? sizes.side.from : sizes.corner.foot);
      if (kind === "corner") corner(c, sponsor, sizes.corner, shape.step / 2, heading);
      else {
        if (turned(heading)) c.rotate(tau / 2);
        along(c, sponsor, sizes.side, ink);
      }
    }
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

// The name of a sponsor running along a screen, as one length of it. Its end meets its
// start, so a screen can go round it for ever: the emblem, the name, the slogan and a
// few strokes before it comes round again. `canvas` is made as long as it needs to be.
export function printLoop(canvas, h, sponsor) {
  const inks = apronInks(sponsor.colour),
    [face] = settings[sponsor.id],
    font = faces[face],
    gap = h * 0.42;
  let c = canvas.getContext("2d");
  const line = (text, px, y, fill) => {
    c.font = font(px);
    return {
      long: c.measureText(text)?.width || px * text.length * 0.6,
      draw(x) {
        c.font = font(px);
        c.fillStyle = fill;
        c.fillText(text, x, y);
      },
    };
  };
  const badge = {
    long: h * 0.72,
    draw(x) {
      c.fillStyle = inks.ink;
      c.beginPath();
      c.arc(x + h * 0.36, h / 2, h * 0.36, 0, 2 * Math.PI);
      c.fill();
      emblem(c, sponsor.id, x + h * 0.36, h / 2, h * 0.52, inks.field, inks.ink);
    },
  };
  const strokes = {
    long: h * 0.86,
    draw(x) {
      [0, 0.3, 0.6].forEach((at, i) => {
        c.fillStyle = i === 1 ? inks.ink : inks.trim;
        c.beginPath();
        c.moveTo(x + h * (at + 0.16), h * 0.16);
        c.lineTo(x + h * (at + 0.3), h * 0.16);
        c.lineTo(x + h * (at + 0.14), h * 0.84);
        c.lineTo(x + h * at, h * 0.84);
        c.fill();
      });
    },
  };
  const parts = [
    badge,
    line(sponsor.name.toUpperCase(), h * 0.6, h * 0.715, inks.ink),
    strokes,
    line(sponsor.tagline.toUpperCase(), h * 0.34, h * 0.622, inks.small),
    strokes,
  ];
  canvas.width = Math.ceil(parts.reduce((sum, { long }) => sum + long + gap, 0));
  canvas.height = h;
  c = canvas.getContext("2d");
  const fill = c.createLinearGradient(0, 0, 0, h);
  [inks.shade, inks.field, inks.field, inks.shade].forEach((tone, i) =>
    fill.addColorStop([0, 0.3, 0.75, 1][i], tone),
  );
  c.fillStyle = fill;
  c.fillRect(0, 0, canvas.width, h);
  c.textAlign = "left";
  let x = gap / 2;
  for (const part of parts) {
    part.draw(x);
    x += part.long + gap;
  }
  c.fillStyle = inks.trim;
  for (const y of [0, h * 0.955]) c.fillRect(0, y, canvas.width, h * 0.045);
}
