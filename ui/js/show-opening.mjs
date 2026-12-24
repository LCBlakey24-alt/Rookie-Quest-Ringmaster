// How a show opens: a title sequence with its stars, a cut to the arena for the
// fireworks, and the night's matches. What is in it follows the show. A special
// event gets longer titles and a bigger display, and a training school has no
// fireworks at all.
//
// Everything is drawn from the time since the opening began, so a pause or a
// seek shows the same picture as playback. It is never saved, and it never says
// who wins.
import {
  glows,
  pyroGlow,
  pyroPlan,
  displaySize,
  pyroSize,
  pyroSounds,
  shotStarts,
  sparkAt,
  sparkGlow,
  sparks,
} from "./show-pyro.mjs";
import {
  cover,
  cream,
  css,
  css6,
  backdrop,
  figure,
  foot,
  letterer,
  lockup,
  over,
  pale,
  path,
  plate,
  rgbOf,
  runners,
  set,
  sheen,
  worldFor,
} from "./show-graphics.mjs";
import { designFor, entranceColour } from "./entrance-colours.mjs";
import { brandOf, lettering } from "./show-brands.mjs";
import { smooth, wipe } from "./show-reel.mjs";
import { ground, sideOf, stamp } from "./wrestler-reels.mjs";
export { loadBrand } from "./show-brands.mjs";

const mix = (a, b, u) => a + (b - a) * u;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// Who the titles show, building to the main event: each side's first name from
// the matches at the top of the card.
export function starsOf(matches, most) {
  const seen = new Set(),
    stars = [];
  for (const { sides } of [...matches].reverse())
    for (const [star] of [...sides].reverse()) {
      const id = star?.uid || star?.name;
      if (!id || seen.has(id) || stars.length >= most) continue;
      seen.add(id);
      stars.push(star);
    }
  return stars.reverse();
}

// The running order in seconds.
export function openingTimes({ size, special, stars, matches, motion = true }) {
  // Without motion there are only three still pictures.
  if (!motion) return { night: 0, each: 0, name: 0, arena: 3, card: 6, row: 0, main: 6, duration: 12 };
  const night = 1.6,
    each = special ? 1 : 0.9;
  const name = night + stars * each,
    arena = name + (special ? 3 : 2.4);
  const card = arena + shotStarts(size).at(-1),
    row = Math.min(0.42, 3.4 / Math.max(1, matches - 1));
  // The main event comes in last, and the whole card stays up to be read.
  const main = card + 0.7 + row * Math.max(0, matches - 1) + 0.3;
  return { night, each, name, arena, card, row, main, duration: main + 4.2 };
}

export const partAt = (times, t) => (t < times.arena ? "titles" : t < times.card ? "arena" : "card");

// Which picture of the arena is up, and how long it has been.
export function shotAt(size, t) {
  const starts = shotStarts(size);
  const shot = clamp(
    starts.findLastIndex((at) => t >= at),
    0,
    starts.length - 2,
  );
  return { shot, since: Math.max(0, t - starts[shot]), length: starts[shot + 1] - starts[shot] };
}

// The arena of the match cards: a photograph with the stage along the back.
// Fireworks are placed for it as if it were a hall of the same size, whatever
// display the show has paid for.
const flatStage = (size) => ({
  deck: 0,
  front: -7,
  half: [0, 3.2, 4.6, 6.4, 8][size],
  back: -9,
  top: [0, 3.4, 5, 6.6, 8][size],
  roof: [4, 5.4, 9, 14, 60][size],
  ramp: () => 0,
  end: 0,
  posts: [],
  // The open sky starts lower in the photograph, and nothing hangs in it.
  sky: -3,
  falls: size < 4,
});

export function opening(
  show,
  matches,
  { image, fullBody, portrait, artwork, poster = artwork, theme, motion = true } = {},
) {
  const size = displaySize(show),
    stage = flatStage(pyroSize[show.venueTier] ?? 1);
  const special = Boolean(show.special);
  const rgb = rgbOf(show.colour),
    second = show.second ? rgbOf(show.second) : null;
  const stars = starsOf(matches, special ? 5 : 3);
  const times = openingTimes({ size, special, stars: stars.length, matches: matches.length, motion });
  const brand = brandOf(show);
  const kit = { words: letterer(brand), titles: brand.event && letterer(brand.event.face), brand, motion };
  const name = String(show.name || "Ringmaster").toUpperCase();
  const words = name.split(/\s+/);
  const lines = words.length < 2 ? ["", name] : [words.slice(0, -1).join(" "), words.at(-1)];
  const metal = special ? "#e8c25a" : css6(pale(rgb, 0.4));
  const live = show.archive ? "FROM THE ARCHIVE" : "LIVE TONIGHT";
  const plan = motion ? pyroPlan(size, stage, rgb) : [];
  const flat = sparks(plan, 0.35),
    soft = glows(plan);
  const colourOf = (star) => entranceColour([star], show.colour);
  // The colours, the logo and the lettering of whoever leads a side, as on the
  // screens in the arena. The lettering may still be on its way.
  const dressed = new Map();
  function sideFor(star) {
    const id = star.uid || star.name;
    if (dressed.has(id)) return dressed.get(id);
    const as = (face) =>
      sideOf([star], {
        rgb: colourOf(star),
        design: worldFor(star.look, designFor(star)),
        letters: [face],
        words: kit.words,
      });
    dressed.set(id, as(null));
    if (star.look?.letters) lettering(star.look.letters).then((face) => dressed.set(id, as(face)));
    return dressed.get(id);
  }
  for (const star of [...stars, ...(matches.at(-1)?.sides ?? []).map(([star]) => star)])
    if (star) sideFor(star);

  // Pictures ----------------------------------------------------------------

  // A full-length cut-out where there is one, and otherwise the portrait. Either
  // may still be on its way.
  function pictureOf(star) {
    const full = image(fullBody(star.uid));
    if (full) return { full };
    const spot = portrait(star.uid);
    const img = spot && image(spot.sheet);
    if (!img) return {};
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!spot.cell) return { face: { img, width: w, height: h } };
    const [x, y] = spot.cell;
    return { face: { img, x: (x * w) / 10, y: (y * h) / 10, width: w / 10, height: h / 10 } };
  }

  function face(c, star, x, y, w, h, zoom = 1) {
    const { full, face: one } = pictureOf(star);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.fillStyle = css(colourOf(star), 0.42);
    c.fillRect(x, y, w, h);
    // The head and shoulders are the top fifth of a cut-out.
    if (full) figure(c, full, x + w / 2, y + h * 0.06 + h * 4.1 * zoom, h * 4.1 * zoom);
    else if (one) cover(c, one, x, y, w, h, zoom);
    else set(c, kit.words(star.name.slice(0, 1).toUpperCase(), "solid"), x + w / 2, y + h * 0.26, h * 0.5);
    c.restore();
  }

  // A photograph of the hall, drawn in slowly.
  function hall(c, w, h, push, dark, picture = artwork) {
    c.fillStyle = "#050a14";
    c.fillRect(0, 0, w, h);
    const img = image(picture);
    if (img)
      cover(c, { img, width: img.naturalWidth, height: img.naturalHeight }, 0, 0, w, h, 1.02 + 0.09 * push);
    if (!dark) return;
    c.fillStyle = `rgba(5, 10, 22, ${dark})`;
    c.fillRect(0, 0, w, h);
  }

  function beams(c, w, h, t, level) {
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 6; i++) {
      const x = w * (0.08 + 0.168 * i),
        lean = 0.34 * Math.sin(0.55 * t + i * 1.9) + (0.5 - i / 5) * 0.5;
      const g = c.createLinearGradient(x, 0, x + lean * h, h);
      g.addColorStop(0, css(pale(rgb, 0.5), 1, 0.3 * level));
      g.addColorStop(1, css(rgb, 1, 0));
      c.fillStyle = g;
      path(c, [
        [x - 6, -4],
        [x + 6, -4],
        [x + lean * h + w * 0.07, h],
        [x + lean * h - w * 0.07, h],
      ]);
      c.fill();
    }
    c.restore();
  }

  // The titles ----------------------------------------------------------------

  function nightPicture(c, w, h, s) {
    hall(c, w, h, s / 2, 0.5, poster);
    beams(c, w, h, s, 0.9);
    foot(c, w, h, 0.45, 0.9);
    const wide = smooth(s, 0.15, 0.7);
    c.fillStyle = css(pale(rgb, 0.2));
    c.fillRect(w * (0.5 - 0.17 * wide), h * 0.6, w * 0.34 * wide, h * 0.006);
    set(
      c,
      kit.words(special ? "SPECIAL EVENT" : "PRO WRESTLING", "metal", metal),
      w / 2,
      h * 0.47,
      h * 0.085,
      {
        most: w * 0.8,
        alpha: smooth(s, 0.1, 0.5),
      },
    );
    set(c, kit.words(live), w / 2, h * 0.65, h * 0.05, { alpha: smooth(s, 0.35, 0.8) });
  }

  function starPicture(c, w, h, star, i, s) {
    const side = sideFor(star),
      { rgb: tint, light } = side,
      left = i % 2 === 0,
      { full, face: one } = pictureOf(star);
    ground(c, w, h, side, s + i * 1.7);
    const [first, last] = [star.name.split(/\s+/).slice(0, -1).join(" "), star.name.split(/\s+/).at(-1)].map(
      (v) => v.toUpperCase(),
    );
    runners(c, w, h, side, last, css(light), s + i, 3, 0.3);
    const land = 1.12 - 0.12 * smooth(s, 0, 0.35);
    stamp(
      c,
      side.logo?.(css6(light)),
      w * (left ? 0.74 : 0.26),
      h * 0.33,
      h * 0.52 * land,
      smooth(s, 0, 0.25),
    );
    // They come in fast from their own side, then keep creeping.
    const enter = 1 - (1 - clamp(s / 0.4)) ** 3;
    const x = w * (left ? mix(0.02, 0.29 + 0.012 * s, enter) : mix(0.98, 0.71 - 0.012 * s, enter));
    if (full) figure(c, full, x, h * 1.98, h * (1.92 + 0.04 * s));
    else {
      // A portrait stands in a tall slanted window.
      const half = w * 0.2,
        lean = h * 0.11;
      const edge = [
        [x - half + lean, -4],
        [x + half + lean, -4],
        [x + half - lean, h + 4],
        [x - half - lean, h + 4],
      ];
      c.save();
      path(c, edge);
      c.clip();
      c.fillStyle = css(tint, 0.3);
      c.fillRect(0, 0, w, h);
      if (one) cover(c, one, x - half - lean, 0, 2 * (half + lean), h, 1.02 + 0.05 * s);
      else set(c, kit.words(last.slice(0, 1), "line", css(pale(tint, 0.5))), x, h * 0.2, h * 0.6);
      c.restore();
      c.strokeStyle = css(pale(tint, 0.35));
      c.lineWidth = h * 0.012;
      path(c, edge);
      c.stroke();
    }
    foot(c, w, h, 0.55, 0.8);
    const at = left ? 0.955 : 0.045,
      align = left ? 1 : 0,
      slide = (1 - smooth(s, 0.1, 0.45)) * w * (left ? 0.2 : -0.2);
    const seen = smooth(s, 0.1, 0.4);
    if (first)
      set(c, side.words(first), w * at + slide, h * 0.63, h * 0.055, { align, most: w * 0.45, alpha: seen });
    set(c, side.words(last, "metal", css6(pale(light, 0.2))), w * at + slide, h * 0.715, h * 0.145, {
      align,
      most: w * 0.54,
      alpha: seen,
    });
  }

  // The name of the show arrives with a burst of sparks behind it.
  function namePicture(c, w, h, s) {
    backdrop(c, w, h, rgb, special ? "shafts" : "arches", s, { house: true, second });
    const land = 0.34;
    if (motion && s > land) {
      c.save();
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      const age = s - land;
      for (let i = 0; i < 150; i++) {
        const a = i * 2.39996,
          far = (0.35 + 0.65 * ((i * 0.618) % 1)) * w * 0.62,
          life = 0.7 + 1.1 * ((i * 0.382) % 1);
        const glow = sparkGlow(age / life);
        if (!glow) continue;
        const reach = (u) => far * (1 - Math.exp(-2.6 * u)),
          drop = (u) => h * 0.09 * u * u;
        const [p, q] = [reach(Math.max(0, age - 0.06)), reach(age)];
        c.strokeStyle = css(i % 3 ? pale(rgb, 0.35) : [1, 0.86, 0.55], 1, 0.75 * glow);
        c.lineWidth = h * (0.0022 + 0.002 * (i % 3));
        c.beginPath();
        c.moveTo(w / 2 + p * Math.cos(a), h * 0.5 + 0.6 * p * Math.sin(a) + drop(Math.max(0, age - 0.06)));
        c.lineTo(w / 2 + q * Math.cos(a), h * 0.5 + 0.6 * q * Math.sin(a) + drop(age));
        c.stroke();
      }
      c.restore();
    }
    title(c, w, h, s, land);
  }

  function title(c, w, h, s, land) {
    const down = clamp(s / land) ** 2,
      zoom = mix(1.7, 1, down) * (1 + 0.008 * Math.max(0, s - land));
    const seen = smooth(s, 0, land * 0.7);
    const rest = smooth(s, land, land + 0.4);
    plate(c, w * 0.09, h * 0.31, w * 0.82, h * 0.4, `rgba(3, 7, 17, ${0.6 * seen})`);
    c.fillStyle = css(pale(rgb, 0.15), 1, rest);
    for (const y of [0.293, 0.716]) c.fillRect(w * (0.5 - 0.37 * rest), h * y, w * 0.74 * rest, h * 0.008);
    // An event has its emblem over a title of its own.
    if (brand.event) {
      brand.event.mark(c, w / 2, h * 0.36, h * 0.5 * mix(0.9, 1, down), { alpha: seen });
      lockup(c, kit, [w * (0.5 - 0.34 * zoom), h * (0.63 - 0.07 * zoom), w * 0.68 * zoom, h * 0.14 * zoom], {
        one: true,
        alpha: seen,
      });
      set(c, kit.words(brand.name.toUpperCase()), w / 2, h * 0.062, h * 0.038, { alpha: rest });
      set(c, kit.words(live, "solid", css6(pale(rgb, 0.45))), w / 2, h * 0.755, h * 0.045, { alpha: rest });
      if (s > land + 0.3) sheen(c, w, h, s - land - 0.3, 2.6);
      return;
    }
    const size = h * (lines[0] ? 0.2 : 0.23) * zoom,
      middle = h * (lines[0] ? 0.565 : 0.51);
    if (lines[0])
      set(c, kit.words(lines[0]), w / 2, h * 0.35 - (zoom - 1) * h * 0.2, h * 0.08 * zoom, {
        most: w * 0.66,
        alpha: seen,
      });
    set(c, kit.words(lines[1], "metal", metal), w / 2, middle - size / 2, size, {
      most: w * 0.74 * zoom,
      alpha: seen,
    });
    set(c, kit.words(special ? "SPECIAL EVENT" : "PRO WRESTLING"), w / 2, h * 0.215, h * 0.042, {
      alpha: rest,
    });
    set(c, kit.words(live, "solid", css6(pale(rgb, 0.45))), w / 2, h * 0.755, h * 0.045, { alpha: rest });
    if (s > land + 0.3) sheen(c, w, h, s - land - 0.3, 2.6);
  }

  function titles(c, w, h, t) {
    // Without motion the name of the show stands for the whole sequence.
    if (!motion) {
      backdrop(c, w, h, rgb, special ? "shafts" : "arches", 1, { house: true, second });
      return title(c, w, h, 0.6, 0.34);
    }
    const { night, each, name: from } = times;
    const pictures = [
      [0, (s) => nightPicture(c, w, h, s)],
      ...stars.map((star, i) => [night + i * each, (s) => starPicture(c, w, h, star, i, s)]),
      [from, (s) => namePicture(c, w, h, s)],
    ];
    const at = pictures.findLastIndex(([start]) => t >= start);
    const shown = at > 0 ? smooth(t - pictures[at][0], 0, wipe) : 1;
    if (shown < 1) pictures[at - 1][1](t - pictures[at - 1][0]);
    over(c, w, h, shown, () => pictures[at][1](t - pictures[at][0]));
    if (shown < 1) {
      // The wipe has a bright edge in the show's colour.
      const lean = h * 0.3,
        x = mix(-lean, w + lean, shown);
      c.strokeStyle = css(pale(rgb, 0.3));
      c.lineWidth = h * 0.02;
      c.beginPath();
      c.moveTo(x + lean, 0);
      c.lineTo(x - lean, h);
      c.stroke();
    }
  }

  // The arena -------------------------------------------------------------------

  function glowing(c, { shape, at, stay, x, y, z, w, h, tone }, s, flatten) {
    const age = s - at,
      lit = smooth(age, 0, 0.5) * (1 - smooth(age, stay + 0.1, stay + 1.3));
    if (lit <= 0) return;
    const [middle, low] = flatten([x, y, z]) ?? [],
      [, high] = flatten([x, y + (shape === 1 ? -h : h), z]) ?? [],
      [side] = flatten([x + w / 2, y, z]) ?? [];
    if (middle === undefined || high === undefined) return;
    const half = side - middle;
    let g;
    if (shape === 2) {
      g = c.createRadialGradient(middle, low, 0, middle, low, half);
      g.addColorStop(0, css(tone, 1, 0.34 * lit));
    } else {
      g = c.createLinearGradient(0, low, 0, low + (high - low) * smooth(age, -0.1, 0.7));
      g.addColorStop(0, css(tone, 1, (shape ? 0.34 : 0.62) * lit));
    }
    g.addColorStop(1, css(tone, 1, 0));
    c.fillStyle = g;
    if (shape === 2) c.fillRect(middle - half, low - half, 2 * half, 2 * half);
    else if (shape) {
      // It thins out towards both ends.
      const strips = 24;
      for (let i = 0; i < strips; i++) {
        c.globalAlpha = Math.sin((Math.PI * (i + 0.5)) / strips) ** 0.7;
        c.fillRect(middle - half + (2 * half * i) / strips, low, (2 * half) / strips, high - low);
      }
      c.globalAlpha = 1;
    } else {
      path(c, [
        [middle - half * 0.3, low],
        [middle + half * 0.3, low],
        [middle + half, high],
        [middle - half, high],
      ]);
      c.fill();
    }
  }

  // The same fireworks as the 3D arena, over its photograph.
  function photographed(c, w, h, s) {
    const { shot, since } = shotAt(size, s);
    hall(c, w, h, motion ? since / 6 + 0.35 * shot : 0.5, 0.34 - 0.2 * pyroGlow(plan, s));
    if (!size || !motion) return beams(c, w, h, motion ? s : 0, 0.8);
    const near = 11 - 1.2 * (shot % 2),
      eye = 1.9;
    const scale = h * 1.15;
    const flatten = ([x, y, z]) => {
      const depth = near - z;
      return depth > 1 ? [w / 2 + (x / depth) * scale, h * 0.66 - ((y - eye) / depth) * scale, depth] : null;
    };
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    for (const one of soft) glowing(c, one, s, flatten);
    for (const one of flat) {
      if (one.at > s) break;
      const age = s - one.at;
      const glow = sparkGlow(age / one.life);
      if (!glow) continue;
      const a = flatten(sparkAt(one, age)),
        b = flatten(sparkAt(one, Math.max(0, age - 0.05)));
      if (!a || !b) continue;
      c.strokeStyle = css(one.tone, 1, 0.9 * glow);
      c.lineWidth = Math.max(1.8, (one.wide * scale * 1.5) / a[2]);
      c.beginPath();
      c.moveTo(b[0], b[1]);
      c.lineTo(a[0], a[1]);
      c.stroke();
    }
    c.restore();
  }

  function strap(c, w, h, s, length) {
    // The name of the show along the foot, once the first of it has gone up.
    const up = motion
      ? smooth(s, 0.9, 1.4) * (1 - smooth(s, Math.min(5.6, length - 0.7), Math.min(6.1, length - 0.2)))
      : 1;
    if (up <= 0) return;
    foot(c, w, h, 0.68, 0.72 * up);
    const x = w * 0.045 - (1 - up) * w * 0.1;
    c.fillStyle = css(rgb, 1, up);
    c.fillRect(x, h * 0.81, h * 0.012, h * 0.115);
    set(c, kit.words(name), x + w * 0.02, h * 0.815, h * 0.055, { align: 0, most: w * 0.6, alpha: up });
    const line = (special ? "SPECIAL EVENT  ·  " : "") + live;
    set(c, kit.words(line, "solid", metal), x + w * 0.02, h * 0.893, h * 0.028, {
      align: 0,
      most: w * 0.5,
      alpha: up,
    });
  }

  // The card --------------------------------------------------------------------

  const sideName = (side) =>
    side
      .map((star) => star.name)
      .join(" & ")
      .toUpperCase();
  function row(c, match, x, y, w, h, seen) {
    if (seen <= 0) return;
    c.save();
    c.globalAlpha = 1;
    c.translate((1 - seen) * -w * 0.35, 0);
    const first = match.sides[0],
      last = match.sides.at(-1),
      gap = h * 0.08;
    c.fillStyle = `rgba(7, 15, 32, ${0.9 * seen})`;
    c.fillRect(x, y, w, h - gap);
    const tall = h - gap;
    if (seen > 0.35) {
      for (const [side, left] of [
        [first, true],
        [last, false],
      ]) {
        c.fillStyle = css(colourOf(side[0]));
        c.fillRect(left ? x : x + w - 5, y, 5, tall);
        face(c, side[0], left ? x + 5 : x + w - 5 - tall, y, tall, tall);
      }
      const middle = x + w / 2,
        most = w - 2 * tall - w * 0.06;
      const cap = Math.min(tall * 0.25, 19);
      const text = match.sides.map(sideName).join("  VS  ");
      set(
        c,
        kit.words(billed(match), "solid", match.title ? "#e8c25a" : "#b8c6da"),
        middle,
        y + tall * 0.2,
        cap * 0.66,
        {
          most,
          alpha: seen,
        },
      );
      set(c, kit.words(text), middle, y + tall * 0.5, cap, { most, alpha: seen });
    }
    c.restore();
  }

  // What the match is, and who presents it.
  const billed = ({ label, presenter }) =>
    [label, presenter && `Presented by ${presenter.name}`].filter(Boolean).join("  -  ").toUpperCase();

  function mainEvent(c, match, x, y, w, h, s) {
    const seen = motion ? smooth(s, 0, 0.35) : 1;
    if (seen <= 0) return;
    const grow = 1 + (motion ? 0.012 * Math.min(4, Math.max(0, s)) : 0);
    c.save();
    c.beginPath();
    c.rect(x, y, w * seen, h);
    c.clip();
    const ends = [match.sides[0], match.sides.at(-1)];
    ends.forEach((side, k) => {
      const lean = w * 0.05;
      c.save();
      path(
        c,
        k
          ? [
              [x + w / 2 + lean, y],
              [x + w, y],
              [x + w, y + h],
              [x + w / 2 - lean, y + h],
            ]
          : [
              [x, y],
              [x + w / 2 + lean, y],
              [x + w / 2 - lean, y + h],
              [x, y + h],
            ],
      );
      c.clip();
      c.translate(x, y);
      const own = sideFor(side[0]);
      ground(c, w, h, own, motion ? 0.6 * s + 3 * k : k);
      stamp(c, own.logo?.(css6(own.light)), w * (k ? 0.75 : 0.25), h * 0.36, h * 0.66, 0.5);
      c.translate(-x, -y);
      side.slice(0, 2).forEach((star, i) => {
        const pair = Math.min(2, side.length),
          middle = x + w * (k ? 0.75 : 0.25) + (i - (pair - 1) / 2) * w * 0.22;
        const { full, face: one } = pictureOf(star);
        if (full) figure(c, full, middle, y + h * 1.72, h * 1.66 * grow, { flip: k === 1 });
        else if (one)
          cover(c, one, middle - w * (pair > 1 ? 0.13 : 0.29), y, w * (pair > 1 ? 0.26 : 0.58), h, grow);
      });
      c.restore();
    });
    c.save();
    c.translate(x, y);
    foot(c, w, h, 0.42, 0.95);
    c.restore();
    c.fillStyle = css(rgb);
    c.fillRect(x, y, w, 4);
    if (matches.length > 1) {
      plate(c, x + w * 0.31, y, w * 0.38, h * 0.066, css(rgb));
      set(c, kit.words("MAIN EVENT"), x + w / 2, y + h * 0.016, h * 0.033, { most: w * 0.3 });
    }
    set(c, kit.words("VS", "metal", metal), x + w / 2, y + h * 0.4, h * 0.13);
    ends.forEach((side, k) =>
      set(c, sideFor(side[0]).words(sideName(side)), x + w * (k ? 0.75 : 0.25), y + h * 0.73, h * 0.055, {
        most: w * 0.45,
      }),
    );
    if (match.sides.length > 2)
      set(c, kit.words(`${match.sides.length} WAY`), x + w / 2, y + h * 0.645, h * 0.03, { most: w * 0.3 });
    set(
      c,
      kit.words(billed(match), "solid", match.title ? "#e8c25a" : cream),
      x + w / 2,
      y + h * 0.88,
      h * 0.042,
      {
        most: w * 0.9,
      },
    );
    c.restore();
  }

  function matchCard(c, w, h, s) {
    c.fillStyle = `rgba(4, 9, 20, ${motion ? 0.78 * smooth(s, 0, 0.5) : 0.78})`;
    c.fillRect(0, 0, w, h);
    const seen = motion ? smooth(s, 0.15, 0.6) : 1;
    set(c, kit.words(name, "metal", metal), w * 0.045, h * 0.055, h * 0.058, {
      align: 0,
      most: w * 0.6,
      alpha: seen,
    });
    set(
      c,
      kit.words(matches.length > 1 ? "TONIGHT'S MATCHES" : "TONIGHT'S MATCH"),
      w * 0.955,
      h * 0.068,
      h * 0.036,
      {
        align: 1,
        most: w * 0.32,
        alpha: seen,
      },
    );
    c.fillStyle = css(rgb, 1, seen);
    c.fillRect(w * 0.045, h * 0.142, w * 0.91 * seen, h * 0.007);
    const under = matches.slice(0, -1),
      top = h * 0.185,
      deep = h * 0.76;
    const each = Math.min(h * 0.19, deep / Math.max(1, under.length));
    const wide = w * 0.47;
    const from = top + (deep - each * under.length) / 2;
    under.forEach((match, i) =>
      row(
        c,
        match,
        w * 0.045,
        from + i * each,
        wide,
        each,
        motion ? smooth(s, 0.7 + i * times.row, 1.05 + i * times.row) : 1,
      ),
    );
    const since = motion ? s - (times.main - times.card) : 9;
    if (under.length) mainEvent(c, matches.at(-1), w * 0.54, top, w * 0.415, deep - h * 0.01, since);
    else if (matches.length) mainEvent(c, matches[0], w * 0.17, top, w * 0.66, deep - h * 0.01, since);
  }

  // Send for the pictures now, so they are there when their turn comes.
  for (const star of [...stars, ...matches.flatMap(({ sides }) => sides.flat())]) pictureOf(star);
  for (const picture of [artwork, poster]) image(picture);

  // The sounds that go with it.
  const sounds = [
    { at: 0.12, sound: "stinger", options: { seed: name, theme } },
    ...stars.map((_, i) => ({ at: times.night + i * times.each, sound: "whoosh" })),
    { at: times.name, sound: "whoosh" },
    { at: times.name + 0.34, sound: "slam" },
    { at: times.name + 0.5, sound: "crowd", options: { heat: 0.7 } },
    { at: times.arena + 0.05, sound: "crowd", options: { heat: 1 } },
    ...pyroSounds(pyroPlan(size, stage, rgb)).map(({ at, gain }) => ({
      at: times.arena + at,
      sound: "firework",
      options: { gain },
    })),
    { at: times.card - 1.4, sound: "crowd", options: { heat: 1 } },
    { at: times.main, sound: "slam" },
    { at: times.main + 0.15, sound: "crowd", options: { heat: 0.8 } },
  ].sort((a, b) => a.at - b.at);

  return {
    size,
    times,
    stars,
    matches,
    duration: times.duration,
    sounds: motion ? sounds : [],
    // `arena` draws the 3D hall `s` seconds into the display and says whether it
    // could. Without it the hall is a photograph.
    draw(c, w, h, t, arena) {
      const part = partAt(times, t);
      if (part === "titles") {
        titles(c, w, h, t);
        return part;
      }
      const s = t - times.arena,
        length = times.card - times.arena;
      if (!arena?.(s)) photographed(c, w, h, s);
      if (part === "arena") strap(c, w, h, s, length);
      else matchCard(c, w, h, t - times.card);
      // Out of the titles with a wipe, like every other change of picture.
      const shown = motion ? smooth(s, 0, 0.3) : 1;
      if (shown < 1) {
        c.save();
        const lean = h * 0.3,
          x = mix(-lean, w + lean, shown);
        path(c, [
          [x + lean, 0],
          [w + lean, 0],
          [w + lean, h],
          [x - lean, h],
        ]);
        c.clip();
        namePicture(c, w, h, t - times.name);
        c.restore();
      }
      return part;
    },
  };
}
