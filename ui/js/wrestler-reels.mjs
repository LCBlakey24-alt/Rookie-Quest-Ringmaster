// Each wrestler's own video package: seven pictures cut together from the ones
// below in their two colours, with their logo and their name in their own
// lettering. Which pictures they have is worked out from who they are, so it is
// always the same package for the same wrestler and nothing about it is saved.
import {
  clamp,
  cover,
  cream,
  css,
  css6,
  figure,
  foot,
  letterer,
  mix,
  nameLines,
  over,
  pale,
  path,
  runners,
  set,
  sheen,
  sheet,
  toned,
} from "./show-draw.mjs";
import { cuts, pictureAt, smooth, stutter } from "./show-reel.mjs";
import { backdrop, pairOf } from "./show-worlds.mjs";
import { badge, badges } from "./wrestler-badges.mjs";

// The same number for the same wrestler on every machine.
const seedOf = (member) => {
  let n = 2166136261;
  for (const ch of String(member?.uid || member?.name || "")) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return n >>> 0;
};

// One side of a match, ready to be drawn. `photos` are cut-outs of each member in
// a few poses, `portraits` their directory pictures and `letters` their own
// lettering; any of them can be missing. `words` is the show's lettering, for
// whoever has none.
export function sideOf(team, { rgb, design, photos = [], portraits = [], letters = [], words }) {
  const folk = team.map((member, i) => {
    const shots = photos[i] ?? {};
    const kept = {};
    const tone = (name, kind) =>
      shots[name] && (kept[name + kind] ??= toned(shots[name], rgb, kind === "dark"));
    const [first, last] = nameLines(member.name);
    const own = letters[i] ? letterer(letters[i]) : words;
    return {
      first,
      last,
      full: [first, last].filter(Boolean).join(" "),
      words: own,
      shots,
      two: (name) => tone(name, "two"),
      dark: (name) => tone(name, "dark"),
      logo: logoOf(member.look?.badge),
      // A drawn portrait only stands in where there are no photographs.
      portrait: portraits[i]?.drawn && shots.close ? null : (portraits[i] ?? null),
    };
  });
  const [lead] = team;
  const pair = pairOf(lead?.look, rgb);
  return {
    rgb,
    ...pair,
    design,
    folk,
    // A team's names are written the way its first member has theirs.
    words: folk[0]?.words ?? words,
    logo: folk[0]?.logo ?? null,
    reel: reelFor(seedOf(lead), Boolean(folk[0]?.logo)),
  };
}

// A logo in one colour, drawn once and moved about as a picture. Where it is cut
// out whatever is behind it shows through.
function logoOf(id) {
  if (!badges[id] || typeof Path2D === "undefined") return null;
  const kept = {};
  return (colour) => (kept[colour] ??= sheet(384, 384, (c) => badge(c, id, 192, 192, 372, colour)));
}
export function stamp(c, picture, x, y, size, alpha = 1) {
  if (!picture || alpha <= 0) return;
  c.globalAlpha = clamp(alpha);
  c.drawImage(picture, x - size / 2, y - size / 2, size, size);
  c.globalAlpha = 1;
}
// A panel in the other of their two colours: black for somebody in black, and a
// paler shade for a design with only one. White is held back, because half a screen
// of it between two dark pictures is hard on the eyes.
const facing = ({ rgb, second, dark }, k) =>
  second
    ? css(second, k * (1 - 0.22 * Math.min(...second)))
    : dark
      ? css(rgb, 0.085)
      : css(pale(rgb, 0.25), 0.84 * k);
export const ground = (c, w, h, side, s) =>
  backdrop(c, w, h, side.rgb, side.design, s, { second: side.second, dark: side.dark });

// A framed portrait, turned a little, as if dropped on the table.
export function photograph(c, member, x, y, size, turn, rgb, zoom) {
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
    // However near it is, the eyes stay where they are.
    figure(c, member.shots.close, 0, size * (0.634 * zoom - 0.134), size * 1.04 * zoom);
  }
  c.restore();
}

// Where nobody has a picture their initial stands in, as large as the screen.
export function standIn(kit, c, member, x, y, size) {
  set(c, member.words(member.last.slice(0, 1), "line", css(pale(kit.tint, 0.4))), x, y - size, size);
}

// Entrance packages ---------------------------------------------------------

// Names along the foot of a wide screen: the first name over the last, at the
// left or in the middle.
function billing(c, w, h, side, s, { large = false, middle = false } = {}) {
  const { light, folk } = side;
  const slide = 1 - smooth(s, 0.05, 0.4);
  if (folk.length > 1) {
    const share = w / folk.length;
    folk.forEach((member, i) =>
      set(c, member.words(member.last), share * (i + 0.5) + slide * w * 0.12, h * 0.74, h * 0.15, {
        most: share * 0.86,
        alpha: 1 - slide,
      }),
    );
    return;
  }
  const [member] = folk,
    colour = large ? css6(pale(light, 0.2)) : cream,
    look = large ? "metal" : "solid";
  // Across the front of somebody in the middle it is one line, clear of their chest.
  if (middle) {
    const size = h * 0.15;
    set(
      c,
      member.words([member.first, member.last].join(" ").trim(), look, colour),
      w / 2,
      h * 0.93 - size,
      size,
      {
        most: w * 0.74,
        alpha: 1 - slide,
      },
    );
    return;
  }
  const size = h * (large ? 0.24 : 0.17),
    y = h * 0.93 - size,
    x = w * 0.045 - slide * w * 0.12;
  if (member.first)
    set(c, member.words(member.first), x, y - h * 0.115, h * 0.075, {
      align: 0,
      most: w * 0.5,
      alpha: 1 - slide,
    });
  set(c, member.words(member.last, look, colour), x, y, size, {
    align: 0,
    most: w * (large ? 0.66 : 0.56),
    alpha: 1 - slide,
  });
}

// The shape of them against the light, coming up into full colour.
function arriving(c, w, h, side, s, at = 0.68) {
  const { rgb, folk } = side,
    push = 1 + 0.05 * s;
  folk.forEach((member, i) => {
    const x = folk.length > 1 ? w * (0.3 + 0.4 * i) : w * at;
    const lit = smooth(s, 0.3, 0.8);
    figure(c, member.dark("hero") ?? null, x, h * 1.02, h * 1.02 * push);
    figure(c, member.shots.hero, x, h * 1.02, h * 1.02 * push, { alpha: lit });
    if (!member.shots.hero) photograph(c, member, x, h * 0.46, h * 0.72, 0.05, rgb, push);
  });
}
const slant = (c, w, h, from, to) => {
  const lean = h * 0.14;
  path(c, [
    [from + lean, 0],
    [to + lean, 0],
    [to - lean, h],
    [from - lean, h],
  ]);
  c.fill();
};

// The pictures of a package on a screen that is wider than it is tall. `named`
// ones have the name in the picture itself.
const wide = {
  arrive(c, w, h, kit, side, s) {
    const names = side.folk.map((m) => m.last).join("  ");
    runners(c, w, h, side, names, css(side.light), s, 2, 0.4);
    arriving(c, w, h, side, s);
  },
  // Their logo as tall as the screen, and they come into the light beside it.
  crest(c, w, h, kit, side, s) {
    const size = h * (0.94 + 0.16 * (1 - smooth(s, 0, 0.5)));
    stamp(c, side.logo(css6(side.light)), w * (side.folk.length > 1 ? 0.5 : 0.29), h * 0.43, size, 0.92);
    arriving(c, w, h, side, s, 0.72);
  },
  // Two walls of colour slide apart, and there they are.
  curtain(c, w, h, kit, side, s) {
    const open = smooth(s, 0.08, 0.7);
    arriving(c, w, h, side, s + 0.5, 0.52);
    for (const k of [0, 1]) {
      const edge = mix(0.5, 0.17, open);
      c.fillStyle = k ? facing(side, 0.8) : css(side.rgb, 0.8);
      if (k) slant(c, w, h, w * (1 - edge), w * 1.4);
      else slant(c, w, h, -w * 0.4, w * edge);
      const other = css6(k ? side.rgb : side.light);
      stamp(c, side.logo?.(other), w * (k ? 1 - edge / 2 : edge / 2), h * 0.36, h * mix(0.6, 0.38, open));
    }
  },
  // Close on the face, in two tones.
  face(c, w, h, kit, side, s) {
    const member = side.folk[0];
    const x = w * (0.7 - 0.05 * s);
    if (member.shots.close) figure(c, member.two("close"), x, h * 1.1, h * 1.24);
    else photograph(c, member, x, h * 0.5, h * 0.84, -0.04, side.rgb, 1.1 + 0.1 * s);
  },
  // Their name, in rows of words, with the pose in front.
  rows(c, w, h, kit, side, s) {
    const member = side.folk.at(-1);
    runners(c, w, h, member, member.full, css(pale(side.light, 0.35)), s + 1, 3, 0.8);
    if (member.shots.flex) figure(c, member.shots.flex, w * 0.5, h * 1.02, h * (1.04 + 0.05 * stutter(s)));
    else photograph(c, member, w * 0.5, h * 0.46, h * 0.74, 0.06, side.rgb, 1 + 0.08 * stutter(s));
  },
  // Their pictures dropped one on another.
  photos(c, w, h, kit, side, s) {
    const { folk, rgb } = side;
    const one = folk[0],
      two = folk.at(-1);
    const fall = (k) => 1 + 0.35 * (1 - smooth(s, k * 0.14, k * 0.14 + 0.16));
    if (two.shots.side) figure(c, two.two("side"), w * 0.24, h * 1.04, h * 1.08);
    photograph(c, two, w * 0.48, h * 0.42, h * 0.56 * fall(1), -0.09, rgb, 1.25);
    photograph(c, one, w * 0.76, h * 0.47, h * 0.7 * fall(0), 0.06, rgb, 1);
  },
  // Three tall slices sliding past each other.
  slices(c, w, h, kit, side, s) {
    const { folk, rgb } = side;
    const shots = ["close", "flex", "side"];
    const share = w / 3;
    shots.forEach((name, i) => {
      const member = folk[i % folk.length];
      c.save();
      c.beginPath();
      c.rect(share * i + 3, 0, share - 6, h);
      c.clip();
      c.fillStyle = i === 1 ? facing(side, 0.74) : css(rgb, side.dark ? 0.6 : 0.34);
      c.fillRect(share * i, 0, share, h);
      const move = (i % 2 ? -1 : 1) * h * (0.1 - 0.16 * s);
      const picture = i === 1 ? member.shots[name] : member.two(name);
      if (picture) figure(c, picture, share * (i + 0.5), h * 1.13 + move, h * 1.26);
      else photograph(c, member, share * (i + 0.5), h * 0.5 + move, share * 1.1, 0, rgb, 1 + 0.2 * i);
      c.restore();
    });
  },
  // Punch in on the pose, step by step.
  punch(c, w, h, kit, side, s) {
    const member = side.folk.at(-1);
    const near = 1.32 + 0.1 * stutter(s);
    // The head stays in the frame however close it goes.
    if (member.shots.flex)
      figure(c, member.shots.flex, w * 0.62, h * Math.max(1.02, 0.05 + 0.75 * near), h * near);
    else photograph(c, member, w * 0.62, h * 0.48, h * 0.86, 0, side.rgb, near);
  },
  // Half in one of their colours with the logo, half in the other with the face.
  halves(c, w, h, kit, side, s) {
    const member = side.folk.at(-1);
    c.fillStyle = facing(side, 0.8);
    slant(c, w, h, w * (0.52 - 0.02 * s), w * 1.4);
    stamp(c, side.logo(css6(side.light)), w * 0.25, h * 0.37, h * (0.6 + 0.04 * s));
    if (member.shots.close) figure(c, member.two("close"), w * 0.76, h * 1.1, h * 1.22);
    else photograph(c, member, w * 0.75, h * 0.46, h * 0.7, 0.04, side.rgb, 1.05);
  },
  // The pose, and four shadows of it spreading out behind.
  echo(c, w, h, kit, side, s) {
    const member = side.folk[0];
    const spread = w * (0.03 + 0.085 * smooth(s, 0, 0.55));
    const x = w * 0.72;
    if (!member.shots.flex) return photograph(c, member, x, h * 0.46, h * 0.74, 0.03, side.rgb, 1.05);
    for (let k = 4; k > 0; k--)
      figure(c, member.two("flex"), x - k * spread, h * 1.03, h * (1.06 - 0.05 * k), {
        alpha: 0.66 - 0.12 * k,
      });
    figure(c, member.shots.flex, x, h * 1.03, h * 1.07);
  },
  // Their name from one side of the screen to the other, in front of the face.
  sign(c, w, h, kit, side, s) {
    const member = side.folk.at(-1);
    if (member.shots.close) figure(c, member.two("close"), w * 0.5, h * 1.16, h * 1.34, { alpha: 0.75 });
    else photograph(c, member, w * 0.5, h * 0.4, h * 0.7, 0, side.rgb, 1.1);
    foot(c, w, h, 0.35, 0.7);
    // All of it is there at the cut and comes to rest. Letters that big, let in one
    // after another, would lighten the screen a second time.
    const { words, first, last } = member,
      late = w * 0.03 * (1 - Math.min(1, s / 0.5)) ** 2;
    if (first) set(c, words(first), w * 0.05 - late, h * 0.3, h * 0.1, { align: 0, most: w * 0.6 });
    set(c, words(last, "metal", css6(pale(side.light, 0.2))), w * 0.5 + late, h * 0.46, h * 0.4, {
      most: w * 0.92,
    });
  },
  // A wall of their logos going by, with the pose in front.
  wall(c, w, h, kit, side, s) {
    const member = side.folk.at(-1);
    const gap = h * 0.36,
      one = side.logo(css6(side.light)),
      two = side.logo(css6(pale(side.rgb, 0.12)));
    const off = (s * h * 0.09) % (2 * gap);
    for (let row = -2; row < 5; row++)
      for (let k = -2; k < w / gap + 2; k++)
        stamp(
          c,
          (k + row) & 1 ? one : two,
          (k + 0.5) * gap + off,
          (row + 0.5) * gap + off / 2,
          gap * 0.72,
          0.6,
        );
    if (member.shots.flex) figure(c, member.shots.flex, w * 0.62, h * 1.02, h * (1.04 + 0.04 * stutter(s)));
    else photograph(c, member, w * 0.62, h * 0.45, h * 0.72, -0.05, side.rgb, 1);
  },
  // Three bands across: the eyes, the name and the pose.
  stack(c, w, h, kit, side, s) {
    const { folk, rgb } = side,
      member = folk.at(-1);
    [0, 1].forEach((k) => {
      const top = k ? h * 0.64 : 0,
        tall = h * 0.36;
      c.save();
      c.beginPath();
      c.rect(0, top, w, tall);
      c.clip();
      c.fillStyle = css(rgb, k ? 0.5 : 0.3);
      c.fillRect(0, top, w, tall);
      const x = w * (k ? 0.36 - 0.05 * s : 0.62 + 0.05 * s),
        picture = k ? folk[0].shots.flex : member.two("close");
      // The eyes, and then the head and the raised arms, are in the middle of their band.
      if (picture) figure(c, picture, x, top + tall * (k ? 2.75 : 3.2), tall * (k ? 3.2 : 4.4));
      else photograph(c, member, x, top + tall / 2, w * 0.4, 0, rgb, 1.3);
      c.restore();
    });
    c.fillStyle = facing(side, 0.62);
    c.fillRect(0, h * 0.35, w, h * 0.3);
    const { words, last } = member;
    set(c, words(last), w * (0.5 - 0.02 * s), h * 0.41, h * 0.19, { most: w * 0.78 });
    for (const x of [0.07, 0.93]) stamp(c, member.logo?.(cream), w * x, h * 0.5, h * 0.21);
  },
  // Like a collector's card: the picture in its frame, and the name beside it.
  card(c, w, h, kit, side, s) {
    const member = side.folk[0],
      { words, first, last } = member;
    const size = h * 0.78,
      x = w * 0.27,
      y = h * 0.49;
    c.fillStyle = css(side.light);
    c.fillRect(x - size * 0.45, y - size * 0.55, size * 0.9, size * 1.1);
    c.save();
    c.beginPath();
    c.rect(x - size * 0.41, y - size * 0.51, size * 0.82, size * 1.02);
    c.clip();
    c.fillStyle = css(side.rgb, 0.42);
    c.fillRect(0, 0, w, h);
    const near = 1 + 0.05 * s;
    if (member.shots.close) figure(c, member.shots.close, x, y + size * 0.62, size * 1.2 * near);
    else if (member.portrait)
      cover(c, member.portrait, x - size * 0.41, y - size * 0.51, size * 0.82, size * 1.02, near);
    c.restore();
    const at = w * 0.72,
      most = w * 0.46;
    if (first) set(c, words(first), at, h * 0.13, h * 0.09, { most });
    set(c, words(last, "metal", css6(pale(side.light, 0.2))), at, h * 0.28, h * 0.2, { most });
    stamp(c, member.logo?.(css6(side.light)), at, h * 0.73, h * 0.36);
  },
  // All of it: in full colour with the whole name, held to the end.
  stand(c, w, h, kit, side, s) {
    const { folk } = side,
      push = 1 + 0.016 * Math.min(s, 6);
    folk.forEach((member, i) => {
      const x = folk.length > 1 ? w * (0.29 + 0.42 * i) : w * 0.72;
      if (folk.length < 2) {
        stamp(c, side.logo?.(css6(side.light)), w * 0.28, h * 0.33, h * 0.56, 0.9);
        if (!side.logo) figure(c, member.two("side"), w * 0.3, h * 1.1, h * 1.3 * push, { alpha: 0.32 });
      }
      if (member.shots.hero) figure(c, member.shots.hero, x, h * 1.03, h * 1.06 * push, { flip: i > 0 });
      else photograph(c, member, x, h * 0.44, h * 0.76, 0, side.rgb, push);
    });
  },
  // The same, with the logo behind them like a rising sun.
  halo(c, w, h, kit, side, s) {
    const { folk } = side,
      push = 1 + 0.016 * Math.min(s, 6);
    const light = c.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, h * 0.75);
    light.addColorStop(0, css(side.rgb, 0.9, 0.75));
    light.addColorStop(1, css(side.rgb, 0.5, 0));
    c.fillStyle = light;
    c.fillRect(0, 0, w, h);
    stamp(c, side.logo(css6(side.light)), w / 2, h * 0.42, h * 0.98 * push, 0.9);
    folk.forEach((member, i) => {
      const x = folk.length > 1 ? w * (0.27 + 0.46 * i) : w / 2;
      if (member.shots.flex) figure(c, member.shots.flex, x, h * 1.03, h * 1.02 * push, { flip: i > 0 });
      else photograph(c, member, x, h * 0.4, h * 0.62, 0, side.rgb, push);
    });
  },
  // The same, in front of their name as large as it will go.
  poster(c, w, h, kit, side, s) {
    const { folk } = side,
      push = 1 + 0.016 * Math.min(s, 6);
    folk.forEach((member, i) => {
      const n = folk.length,
        x = n > 1 ? w * (0.27 + 0.46 * i) : w / 2;
      set(c, member.words(member.last, "solid", css6(side.light)), x, h * 0.1, h * (n > 1 ? 0.3 : 0.5), {
        most: (w * 0.94) / n,
      });
      if (member.shots.hero) figure(c, member.shots.hero, x, h * 1.03, h * 0.98 * push, { flip: i > 0 });
      else photograph(c, member, x, h * 0.44, h * 0.6, 0, side.rgb, push);
    });
  },
};
const named = new Set(["sign", "stack", "card"]),
  middle = new Set(["halo", "poster"]);
// The first picture carries the name, the last holds it to the end and the five
// between are different ones. A design from before there were logos keeps its own.
const openers = ["arrive", "crest", "curtain"],
  between = ["face", "rows", "photos", "slices", "punch", "halves", "echo", "sign", "wall", "stack", "card"],
  closers = ["stand", "halo", "poster"];
export const pictures = Object.keys(wide);
export function reelFor(seed, logo = true) {
  if (!logo) return ["arrive", "face", "rows", "photos", "slices", "punch", "stand"];
  const left = [...between],
    five = [];
  let n = seed;
  while (five.length < 5) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    five.push(...left.splice((n >>> 8) % left.length, 1));
  }
  return [openers[seed % 3], ...five, closers[(seed >>> 4) % 3]];
}

function packageWide(c, w, h, kit, side, shot, s) {
  const name = side.reel[shot];
  ground(c, w, h, side, s + shot * 1.7);
  wide[name](c, w, h, kit, side, s);
  const last = shot === side.reel.length - 1;
  if (!named.has(name)) {
    foot(c, w, h, 0.5, 0.82);
    // The name comes in with the first picture and is larger on the last.
    billing(c, w, h, side, shot === 0 ? s : 1, { large: last, middle: middle.has(name) });
  }
  c.fillStyle = css(side.light);
  c.fillRect(0, h * 0.972, w, h * 0.014);
  if (last) sheen(c, w, h, s);
}

// Which pose of theirs each of those has on a screen that is taller than it is
// wide, and whether it is in two tones.
const poses = {
  arrive: "hero",
  crest: "hero",
  curtain: "hero",
  face: ["close"],
  rows: "flex",
  photos: "portrait",
  slices: ["side"],
  punch: "flex",
  halves: ["close"],
  echo: "flex",
  sign: ["close"],
  wall: "flex",
  stack: "close",
  card: "close",
  stand: "hero",
  halo: "flex",
  poster: "hero",
};
function packageTall(c, w, h, kit, side, shot, s) {
  const { folk } = side,
    name = side.reel[shot];
  const member = folk[shot % folk.length];
  ground(c, w, h, side, s + shot * 1.7);
  const step = 1 + 0.06 * stutter(s);
  const pose = String(poses[name]),
    toneless = typeof poses[name] === "string";
  const picture = member.shots[pose];
  // Hung from the top, so a punch in keeps the head in the frame.
  const hang = (one, x, tall, more) => figure(c, one, x, h * 0.06 + tall, tall, more);
  const mark = side.logo?.(css6(side.light));
  if (name === "wall")
    for (let k = 0; k < 27; k++) {
      const row = Math.floor(k / 3);
      const y = (row - 1) * w * 0.34 + ((s * w * 0.09) % (w * 0.68));
      stamp(c, mark, w * (0.17 + 0.33 * (k % 3)), y, w * 0.25, (k + row) & 1 ? 0.7 : 0.35);
    }
  if (name === "halves") {
    c.fillStyle = facing(side, 0.8);
    path(c, [
      [0, h * 0.42],
      [w, h * 0.3],
      [w, h],
      [0, h],
    ]);
    c.fill();
  }
  if (["crest", "halo", "stand"].includes(name)) stamp(c, mark, w / 2, h * 0.27, w * 1.02, 0.9);
  if (!picture) photograph(c, member, w / 2, h * 0.4, w * 0.84, shot % 2 ? 0.05 : -0.04, side.rgb, step);
  else if (shot === 0) {
    hang(member.dark(pose), w / 2, w * 1.56);
    hang(picture, w / 2, w * 1.56, { alpha: smooth(s, 0.3, 0.8) });
  } else if (shot === 6 && folk.length > 1)
    folk.forEach((one, i) => hang(one.shots[pose], w * (0.3 + 0.4 * i), w * 1.36, { flip: i > 0 }));
  else if (name === "halves") {
    const tall = Math.min(w * 0.72, h * 0.28);
    stamp(c, mark, w / 2, h * 0.05 + tall / 2, tall);
    figure(c, member.two(pose), w / 2, h * 0.36 + w * 1.4, w * 1.4 * step);
  } else if (name === "echo") {
    for (let k = 3; k > 0; k--)
      figure(c, member.two(pose), w / 2, h * (0.06 + 0.055 * k) + w * 1.56, w * 1.56, {
        alpha: 0.6 - 0.12 * k,
      });
    hang(picture, w / 2, w * 1.56);
  } else hang(toneless ? picture : member.two(pose), w / 2, w * (toneless ? 1.56 : 1.62) * step);
  foot(c, w, h, 0.6, 0.94);
  // Their name runs up the whole height of some of them.
  if (["rows", "sign", "poster"].includes(name)) {
    c.save();
    c.translate(w * 0.17, h * 0.47);
    c.rotate(-Math.PI / 2);
    set(c, member.words(member.last, "solid", css6(side.light)), 0, -w * 0.12, w * 0.24, { most: h * 0.8 });
    c.restore();
  }
  folk.forEach((one, i) =>
    set(c, one.words(one.last), w / 2, h * (folk.length > 1 ? 0.79 + 0.09 * i : 0.84), h * 0.075, {
      most: w * 0.9,
    }),
  );
  c.fillStyle = css(side.light);
  c.fillRect(w * 0.04, h * 0.016, w * 0.92, h * 0.014);
  c.fillRect(w * 0.04, h * 0.968, w * 0.92, h * 0.014);
}

export function entrancePackage(c, w, h, kit, { team, s }) {
  const side = kit.sides[team];
  const draw = w > h ? packageWide : packageTall;
  const { shot, since, shown } = pictureAt(s, kit.motion);
  if (shown < 1) draw(c, w, h, kit, side, shot - 1, cuts[shot] - cuts[shot - 1] + since);
  over(c, w, h, shown, () => draw(c, w, h, kit, side, shot, kit.motion ? since : 1));
}

// One picture over the whole stage, for scenery built of screens. An emblem over
// the door is the middle of it, so that is where they stand. Where there is a
// screen over the door they stand on both sides of it instead, with their heads
// at `beside` of the height. The rest of the scenery is cut into odd shapes, so
// it gets their name in rows as tall as a person and nothing that has to be read
// whole.
export function scene(c, w, h, kit, { card, team, s, beside }) {
  const side = kit.sides[team],
    { rgb, folk } = side,
    won = card === "winner";
  const { shot, since, shown } = won
    ? { shot: cuts.length - 1, since: s, shown: 1 }
    : pictureAt(s, kit.motion);
  const run = kit.motion ? s : 1;
  ground(c, w, h, side, run);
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
    side,
    [...folk.map((m) => m.last), ...(news ? [news] : [])].join("  "),
    css(pale(won ? kit.show.rgb : side.light, 0.5)),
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
  const ink = css6(pale(won ? kit.show.rgb : side.light, 0.45));
  runners(c, w, h * 0.33, side, names, ink, run * 0.7, 3, 0.95, side.logo?.(ink));
  c.restore();
}
