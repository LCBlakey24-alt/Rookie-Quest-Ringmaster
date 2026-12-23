// A stage as a list of separate pieces: what each one is, where it goes, which
// way it is turned and how big it is. The ready-made wacky stages are lists
// like this and so is anything put together in the Arena Workshop. Plain
// numbers and names, free of the renderer; ringside-build.mjs draws them.
//
// Metres in the stage's own axes: the ring is towards +Z, the deck is 0.27 high
// and its front is at z -14.7. A piece is
//   { kind, at: [x, y, z], turn: [yaw, pitch, roll], ...its own sizes }
// with `at` its middle (or the clamp of a lamp) and `turn` in degrees. `spin`
// makes it go slowly round like a wheel, `about` a hub or its own middle.
//
// A piece that is `over` the ring is measured from the middle of the ring
// instead, with the canvas at height 0 and the stage towards -Z. Nothing can
// stand there, so all of it hangs from the roof.
import { looks } from "./lamp-plan.mjs";

const { PI, sin, cos, abs, min, max, round, hypot, floor, ceil } = Math;

export const deck = 0.27;
export const front = -14.7;
export const mostPieces = 160;
// Turns in a minute, for a piece that goes slowly round like a wheel.
export const mostSpin = 1.5;

export const groups = [
  ["lighting", "Lights"],
  ["screens", "Screens"],
  ["scaffolding", "Frames"],
  ["stages", "Decks and steps"],
  ["audio", "Speakers"],
  ["broadcast", "Broadcast"],
  ["scenery", "Shapes and scenery"],
];

// Whole models: how big they are, and where their middle is from their origin.
const model = (group, name, size, middle, more = {}) => ({ group, name, model: true, size, middle, ...more });
const lamp = (name, note) => ({
  group: "lighting",
  name,
  note,
  lamp: true,
  scale: [0.5, 3, 1],
  tinted: true,
});
// How the light in a glass tube behaves. Every one is a slow change, seconds long.
export const glows = ["still", "breathe", "run", "wave"];
const metres = (least, most, usual, step = 0.1) => [least, most, usual, step];
export const kinds = {
  mover: lamp("Moving light", "Small, turns and tilts"),
  spot: lamp("Large moving spot", "The widest beam"),
  beam: lamp("Moving beam light", "A thin, long beam"),
  can: lamp("Stage can", "A steady coloured wash"),
  barn: lamp("Lamp with shutters", "A steady lamp with four flaps"),
  bank: lamp("Bank of lamps", "Broad and bright, like eyes"),
  tube: {
    group: "lighting",
    name: "Light tube",
    note: "Clips on to a frame at any angle",
    tinted: true,
    glows,
    sizes: { long: metres(0.3, 12, 2), thick: metres(0.03, 0.4, 0.07, 0.01) },
  },
  orb: {
    group: "lighting",
    name: "Glowing ball",
    tinted: true,
    glows,
    sizes: { r: metres(0.08, 1.6, 0.4, 0.02) },
  },
  screen: {
    group: "screens",
    name: "Wall of screens",
    note: "Any size, in half-metre cabinets",
    tinted: true,
    sizes: { w: metres(0.5, 10, 2, 0.5), h: metres(0.5, 8, 1.5, 0.5) },
    shows: ["pattern", "video"],
  },
  truss: {
    group: "scaffolding",
    name: "Frame section",
    sizes: { long: metres(0.5, 18, 3, 0.25), thick: metres(0.16, 0.7, 0.34, 0.02) },
  },
  hoop: {
    group: "scaffolding",
    name: "Round frame",
    note: "A whole ring or part of one",
    sizes: {
      r: metres(0.6, 6, 1.8),
      thick: metres(0.14, 0.6, 0.28, 0.02),
      from: metres(-360, 360, 0, 5),
      to: metres(-360, 360, 360, 5),
    },
  },
  ring: {
    group: "lighting",
    name: "Ring of light",
    tinted: true,
    glows,
    sizes: { r: metres(0.15, 4, 1, 0.05), thick: metres(0.03, 0.3, 0.06, 0.01) },
  },
  block: { group: "scaffolding", name: "Corner block", sizes: { w: metres(0.16, 1.4, 0.4, 0.02) } },
  deck: {
    group: "stages",
    name: "Deck with a lit edge",
    tinted: true,
    sizes: { w: metres(0.4, 8, 2), h: metres(0.08, 2, 0.4, 0.02), d: metres(0.4, 4, 1.4) },
  },
  steps: model("stages", "Steps", [1.22, 1.3, 1.5], [0, 0.65, 0.75]),
  "speaker-tall": model("audio", "Tall speaker", [0.86, 2.16, 0.74], [0, 1.08, 0]),
  "speaker-wide": model("audio", "Wide speaker", [1.16, 1.38, 0.86], [0, 0.69, 0]),
  "speaker-top": model("audio", "Small speaker", [0.5, 0.92, 0.5], [0, 0.46, 0]),
  "speaker-line": model("audio", "Hanging speaker", [1.06, 0.43, 0.46], [0, 0.21, 0]),
  "camera-crane": model("broadcast", "Camera crane", [1.36, 3.34, 5.52], [0, 1.67, 1.69]),
  microphone: model("broadcast", "Microphone", [0.5, 1.6, 0.5], [0, 0.8, 0]),
  barrier: model("scenery", "Barrier", [2.34, 1.09, 0.6], [0, 0.55, 0]),
  sheet: {
    group: "scenery",
    name: "Solid block",
    sizes: { w: metres(0.05, 8, 1), h: metres(0.05, 8, 1), d: metres(0.03, 3, 0.3, 0.01) },
    finish: ["steel", "rust", "stone", "planks", "crystal", "cloth", "windows", "plain"],
  },
  spike: {
    group: "scenery",
    name: "Spike",
    sizes: { r: metres(0.03, 1.2, 0.25, 0.01), long: metres(0.1, 6, 1) },
    finish: ["steel", "crystal", "stone", "plain"],
  },
};
export { looks } from "./lamp-plan.mjs";

// Turned about its own middle: tipped sideways, then up or down, then about.
export function turned([x, y, z], [yaw = 0, pitch = 0, roll = 0] = []) {
  const [a, b, c] = [yaw, pitch, roll].map((v) => (v * PI) / 180);
  [x, y] = [x * cos(c) - y * sin(c), x * sin(c) + y * cos(c)];
  [y, z] = [y * cos(b) - z * sin(b), y * sin(b) + z * cos(b)];
  return [x * cos(a) + z * sin(a), y, -x * sin(a) + z * cos(a)];
}
export const plus = (a, b) => a.map((v, i) => v + b[i]);
const times = (a, n) => a.map((v) => v * n);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// A piece along the line from one point to another. Its length runs along X.
export function between(a, b, piece = {}) {
  const [x, y, z] = b.map((v, i) => v - a[i]),
    long = hypot(x, y, z);
  const degrees = (v) => (v * 180) / PI;
  return {
    ...piece,
    at: a.map((v, i) => (v + b[i]) / 2),
    turn: [degrees(Math.atan2(-z, x)), 0, degrees(Math.asin(y / (long || 1)))],
    long,
  };
}

// The boxes a piece fills: the middle, three axes and half the size along each.
export function boxes(piece) {
  const kind = kinds[piece.kind],
    { at, turn = [], size = 1 } = piece;
  const one = (middle, half, extra = [0, 0, 0]) => {
    const spin = (v) => turned(turned(v, extra), turn);
    return {
      middle: plus(at, turned(middle, turn)),
      axes: [spin([1, 0, 0]), spin([0, 1, 0]), spin([0, 0, 1])],
      half,
    };
  };
  if (kind.lamp) {
    const deep = (piece.kind === "spot" ? 0.4 : 0.28) * size;
    return [one([0, (piece.hang === false ? 1 : -1) * deep, 0], [deep * 0.8, deep, deep * 0.8])];
  }
  if (kind.model) return [one([0, 0, 0], times(kind.size, size / 2))];
  const { w = 1, h = w, d = w, r = 0.4, long = 1, thick = 0.3 } = piece;
  switch (piece.kind) {
    case "ring":
    case "hoop": {
      const { from = 0, to = 360 } = piece,
        count = max(4, ceil((abs(to - from) / 360) * 16)),
        step = (to - from) / count;
      return Array.from({ length: count }, (_, i) => {
        const a = ((from + (i + 0.5) * step) * PI) / 180;
        return one(
          [cos(a) * r, sin(a) * r, 0],
          [thick / 2, (r * abs(step) * PI) / 360 + 0.02, thick / 2],
          [0, 0, from + (i + 0.5) * step],
        );
      });
    }
    case "truss":
    case "tube":
      return [one([0, 0, 0], [long / 2, thick / 2, thick / 2])];
    case "spike":
      return [one([0, 0, 0], [long / 2, r, r])];
    case "orb":
      return [one([0, 0, 0], [r, r, r])];
    case "screen":
      return [one([0, 0, -0.05], [w / 2, h / 2, 0.08])];
    default:
      return [one([0, 0, 0], [w / 2, h / 2, d / 2])];
  }
}
// Points all over a box, close enough together that nothing fits between them.
function* points({ middle, axes, half }, gap = 0.3) {
  const count = half.map((v) => max(1, ceil((2 * v) / gap)));
  for (let i = 0; i <= count[0]; i++)
    for (let j = 0; j <= count[1]; j++)
      for (let k = 0; k <= count[2]; k++) {
        const inside = [i, j, k].every((n, a) => n > 0 && n < count[a]);
        if (inside) continue;
        const u = [i, j, k].map((n, a) => ((2 * n) / count[a] - 1) * half[a]);
        yield plus(
          middle,
          axes.reduce((sum, axis, a) => plus(sum, times(axis, u[a])), [0, 0, 0]),
        );
      }
}

// The spaces a stage has to leave clear. `place` is the building:
//   wide, portal, screen  half the width of the deck, the door's wall and the screen
//   top, high, ground     the screen's top edge, the ceiling and the hall floor
export const spaces = {
  door: {
    note: "It's in the doorway, where the wrestlers come out.",
    holds: ([x, y, z]) => z > -17.6 && y > deck + 0.03 && y < 3.05 && abs(x) < 1.8,
  },
  walk: {
    note: "It's in the way of the walk to the ring.",
    holds: ([x, y, z]) => z > front && abs(x) < 2.05 && y < 3.5,
  },
  screen: {
    note: "It covers the main screen.",
    holds: ([x, y, z], { screen, top }) => z > -16.62 && y > 3.98 && y < top - 0.05 && abs(x) < screen - 0.4,
  },
  fans: {
    note: "It's in among the fans.",
    holds: ([x, y, z]) => z > -13.9 && y < 1.65,
  },
  ring: { note: "It's too far out over the walk.", holds: ([, , z]) => z > -11.5 },
  roof: { note: "It's above the ceiling.", holds: ([, y], { high }) => y > high },
  ground: { note: "It's under the floor.", holds: ([, y], { ground }) => y < ground - 0.03 },
  under: {
    note: "It's inside the deck.",
    holds: ([x, y, z], { wide }) => y < deck - 0.04 && z < front - 0.02 && abs(x) < wide,
  },
  sides: { note: "It's too far out to the side.", holds: ([x], { wide }) => abs(x) > wide + 0.95 },
  back: { note: "It's behind the back wall.", holds: ([, , z]) => z < -19.8 },
};
// The same over the ring: above every camera, with a hole in the middle for the
// one that looks straight down. `reach` is how far out it may go.
export const overhead = { low: 7.95, hole: 3.9, lens: 12.2 };
export const ringSpaces = {
  low: {
    note: "It hangs too low. The cameras have to see under it.",
    holds: ([, y]) => y < overhead.low,
  },
  lens: {
    note: "It's in front of the camera that looks straight down on the ring. Keep the middle open.",
    holds: ([x, y, z]) => y < overhead.lens && hypot(x, z) < overhead.hole,
  },
  roof: { note: "It's above the ceiling.", holds: ([, y], { high }) => y > high },
  far: {
    note: "It's too far out from the ring.",
    holds: ([x, , z], { reach }) => max(abs(x), abs(z)) > reach,
  },
};
const spacesOf = (place) => (place.ring ? ringSpaces : spaces);
// The first space a piece is in, or null.
export function inTheWay(piece, place) {
  const list = Object.entries(spacesOf(place));
  for (const box of boxes(piece))
    for (const point of points(box))
      for (const [name, { holds }] of list) if (holds(point, place)) return name;
  return null;
}
// Everything that is wrong with a stage, piece by piece: what it is in the way
// of, or that nothing holds it. `places` has the room for each of the two lots.
export function faults(pieces, places) {
  const list = [];
  for (const ring of [false, true]) {
    const place = ring ? places.ring : places.stage;
    const mine = pieces.flatMap((piece, i) => (Boolean(piece.over) === ring ? [i] : []));
    if (!mine.length) continue;
    if (!place) {
      for (const i of mine) list.push({ piece: i, note: "There's no room over the ring in this building." });
      continue;
    }
    const wrong = new Set();
    const { loose, cables } = support(
      mine.map((i) => pieces[i]),
      place,
    );
    const frames = cables.length && place.grid === null ? [...pieces, ...openRoof(place).legs] : pieces;
    for (const i of mine) {
      const why = inTheWay(pieces[i], place);
      if (!why && piercedBy(pieces[i], frames) < 0) continue;
      wrong.add(i);
      list.push({ piece: i, note: why ? spacesOf(place)[why].note : rules.pierced });
    }
    for (const { piece, note } of loose) if (!wrong.has(mine[piece])) list.push({ piece: mine[piece], note });
  }
  return list.sort((a, b) => a.piece - b.piece);
}

// Whether two boxes meet, with a little to spare.
function meet(a, b, spare = 0.05) {
  const apart = b.middle.map((v, i) => v - a.middle[i]);
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const reach = ({ axes, half }, line) => half.reduce((sum, h, i) => sum + h * abs(dot(axes[i], line)), 0);
  const lines = [...a.axes, ...b.axes];
  for (const u of a.axes) for (const v of b.axes) lines.push(cross(u, v));
  return lines.every((line) => {
    const long = hypot(...line);
    return long < 1e-6 || abs(dot(apart, line)) <= reach(a, line) + reach(b, line) + spare * long;
  });
}
const top = (box) => box.middle[1] + box.half.reduce((sum, h, i) => sum + h * abs(box.axes[i][1]), 0);
const bottom = (box) => 2 * box.middle[1] - top(box);

// How a piece has to be held up:
//   frame  stands on the floor or on something that does, joins another frame,
//          or hangs from the roof on cables
//   fixed  only ever on a frame: a screen, or a lamp that hangs
//   any    stands on the floor, or touches anything that is held up, or is
//          fixed to a frame
export const reach = { screen: 1.6, lamp: 0.5, any: 1.2 };
export const isFrame = ({ kind }) => kind === "truss" || kind === "hoop" || kind === "block";
export const isFixed = ({ kind, hang }) => kind === "screen" || (Boolean(kinds[kind].lamp) && hang !== false);
// What the stage builder clips on to a frame and slides along it. A tube may
// also stand or be held off a frame by an arm, so it isn't one of the above.
export const isClipped = (piece) => isFixed(piece) || piece.kind === "tube";
export const rules = {
  screen: "A screen has to be fixed to a frame. Put a frame within a metre and a half of it.",
  lamp: "A hanging light has to be clamped to a frame. Put it on one, or stand it on the floor.",
  any: "Nothing is holding this up. Stand it on the floor or fix it to a frame.",
  pierced: "A frame goes through this screen. It has to sit flat against the frame.",
  cables: "Its cables would hang in front of the main screen. Move it to the side, or behind the screen.",
};
// Small things hold nothing else up.
const slight = new Set(["tube", "ring", "orb", "screen", "microphone"]);

// The nearest point of a box to another point.
function nearest({ middle, axes, half }, point) {
  const apart = point.map((v, i) => v - middle[i]);
  return axes.reduce(
    (sum, axis, i) => plus(sum, times(axis, min(half[i], max(-half[i], dot(apart, axis))))),
    middle,
  );
}
// Where a piece is held from: the back of a screen, the clamp of a lamp, and
// the middle of anything else.
const grip = (piece) =>
  piece.kind === "screen" ? plus(piece.at, turned([0, 0, -0.1], piece.turn)) : piece.at;

// The frame that goes through a screen, or -1. A screen lies flat against its
// frame and never has one through it.
export function piercedBy(screen, pieces) {
  if (screen.kind !== "screen") return -1;
  const [wall] = boxes(screen);
  return pieces.findIndex(
    (piece) =>
      isFrame(piece) &&
      Boolean(piece.over) === Boolean(screen.over) &&
      hypot(...piece.at.map((v, i) => v - screen.at[i])) <
        hypot(...wall.half) + (piece.long ?? 0) / 2 + (piece.r ?? 0) + (piece.thick ?? piece.w ?? 0) + 0.2 &&
      boxes(piece).some((box) => meet(wall, box, 0.03)),
  );
}

// How far a screen's middle is from its back, with a hair's breadth to spare.
const backing = 0.17;
// A screen laid flat on the side of a frame, at a point of the frame's own line.
// `facing` is roughly which way it looks and `spin` turns it on the frame like a
// picture on a wall.
export function flatOn(screen, frame, point, { facing = [0, 0, 1], spin = 0, gap = backing } = {}) {
  const [{ axes }] = boxes(frame.kind === "hoop" ? { ...frame, kind: "block", w: frame.thick } : frame);
  // A round frame lies in one plane, so a screen lies along that.
  const line = frame.kind === "hoop" ? null : axes[0];
  let normal = line ? plus(facing, times(line, -dot(facing, line))) : axes[2];
  if (!line && dot(normal, facing) < 0) normal = times(normal, -1);
  const long = hypot(...normal);
  normal = long < 0.05 ? axes[2] : times(normal, 1 / long);
  const half = (frame.kind === "block" ? frame.w : frame.thick) / 2;
  const deep =
    half * axes.slice(frame.kind === "block" ? 0 : 1).reduce((sum, v) => sum + abs(dot(v, normal)), 0);
  const degrees = (v) => (v * 180) / PI;
  return {
    ...screen,
    at: plus(point, times(normal, deep + gap)),
    turn: [degrees(Math.atan2(normal[0], normal[2])), degrees(-Math.asin(normal[1])), spin],
  };
}
// A screen moved straight out from its frame, on longer brackets, until no other
// frame goes through it. Null if there is no such place within reach.
export function clearOf(screen, pieces, most = 1.1) {
  const out = turned([0, 0, 1], screen.turn);
  for (let far = 0; far <= most; far += 0.05) {
    // To the millimetre, which is how a design is kept.
    const at = plus(screen.at, times(out, far)).map((v) => Math.round(v * 1000) / 1000);
    const next = { ...screen, at };
    if (piercedBy(next, pieces) < 0) return next;
  }
  return null;
}

// An open-air stage has no roof to hang anything from, so whatever hangs brings
// a frame of its own on four legs.
export function openRoof({ wide, high, ground }) {
  const top = high + 0.75,
    out = wide + 0.36,
    ends = [front - 0.35, -19.2];
  const bar = (a, b) => between(a, b, { kind: "truss", thick: 0.44 });
  return {
    top,
    legs: [-out, out].flatMap((x) => ends.map((z) => bar([x, ground, z], [x, top + 0.35, z]))),
    bars: [
      ...[-out, out].map((x) => bar([x, top, ends[1] + 0.25], [x, top, ends[0] - 0.25])),
      ...[...ends, (ends[0] + ends[1]) / 2].map((z) => bar([-out + 0.25, top, z], [out - 0.25, top, z])),
    ],
  };
}

// What holds a stage up. Gives back the steel to draw, and the pieces that
// nothing holds:
//   cables  [x, y, z] of each hook, for frames that hang from the roof
//   arms    { from, to, piece } for what is fixed to a frame it doesn't touch
//   loose   { piece, note } for what breaks the rules
export function support(pieces, place) {
  const all = pieces.map(boxes);
  const span = all.map((list) => ({
    low: min(...list.map(bottom)),
    middle: list[0].middle,
    size: max(
      ...list.map((box) => hypot(...box.half) + hypot(...box.middle.map((v, k) => v - list[0].middle[k]))),
    ),
  }));
  const near = (i, j, spare) => {
    const far = hypot(...span[i].middle.map((v, k) => v - span[j].middle[k]));
    return far <= span[i].size + span[j].size + spare;
  };
  const touching = pieces.map(() => []);
  for (let i = 0; i < pieces.length; i++)
    for (let j = 0; j < i; j++)
      if (near(i, j, 0.1) && all[i].some((a) => all[j].some((b) => meet(a, b)))) {
        touching[i].push(j);
        touching[j].push(i);
      }
  const held = pieces.map(() => false);
  // Everything that rests on what is held, and so on.
  const spread = (from) => {
    const queue = [...from];
    queue.forEach((i) => (held[i] = true));
    while (queue.length) {
      const i = queue.pop();
      if (slight.has(pieces[i].kind) || kinds[pieces[i].kind].lamp) continue;
      for (const j of touching[i])
        if (!held[j] && (isFrame(pieces[i]) || !isFixed(pieces[j]))) {
          held[j] = true;
          queue.push(j);
        }
    }
  };
  spread(
    pieces.flatMap((piece, i) => {
      const [x, , z] = span[i].middle;
      const under = z < front && abs(x) < place.wide ? deck : place.ground;
      return !place.ring && !isFixed(piece) && span[i].low < under + 0.09 ? [i] : [];
    }),
  );
  // A frame that isn't standing hangs, with everything it is joined to.
  const cables = [],
    crossed = new Set();
  for (let i = 0; i < pieces.length; i++) {
    if (held[i] || !isFrame(pieces[i])) continue;
    const lot = [i];
    for (const k of lot)
      for (const j of touching[k]) if (!held[j] && isFrame(pieces[j]) && !lot.includes(j)) lot.push(j);
    // From two high places well apart, or from both ends of one frame, with
    // no cable in front of the main screen.
    const spots = lot
      .flatMap((k) => all[k])
      .flatMap((box) => {
        const longest = box.half.indexOf(max(...box.half));
        return [0.72, -0.72, 0.9, -0.9, 0.4, -0.4, 0].map((share) =>
          plus(box.middle, times(box.axes[longest], box.half[longest] * share)),
        );
      })
      .filter(([x, y, z]) => place.ring || !(z > -16.62 && y < place.top && abs(x) < place.screen - 0.3))
      .sort((a, b) => b[1] - a[1]);
    if (!spots.length) {
      lot.forEach((k) => crossed.add(k));
      continue;
    }
    const first = spots[0];
    const away = (p) => hypot(p[0] - first[0], p[2] - first[2]);
    const second = spots.filter((p) => p[1] > first[1] - 1.6).sort((a, b) => away(b) - away(a))[0];
    cables.push(first);
    if (second && away(second) > 0.25) cables.push(second);
    spread(lot);
  }
  // Then a steel arm from the nearest frame to whatever is close enough.
  const arms = [];
  const frames = pieces.flatMap((piece, i) => (isFrame(piece) ? [i] : []));
  let more = true;
  while (more) {
    more = false;
    pieces.forEach((piece, i) => {
      if (held[i]) return;
      const far = reach[piece.kind === "screen" ? "screen" : isFixed(piece) ? "lamp" : "any"],
        from = grip(piece);
      let best = null;
      for (const j of frames) {
        if (hypot(...span[j].middle.map((v, k) => v - from[k])) > span[j].size + far) continue;
        for (const box of all[j]) {
          const to = nearest(box, from),
            gap = hypot(...to.map((v, k) => v - from[k]));
          if (gap <= far && (!best || gap < best.gap)) best = { to, gap };
        }
      }
      if (!best) return;
      if (best.gap > 0.06) arms.push({ from, to: best.to, piece: i });
      spread([i]);
      more = true;
    });
  }
  const loose = pieces.flatMap((piece, i) => {
    if (held[i]) return [];
    const rule = crossed.has(i)
      ? "cables"
      : piece.kind === "screen"
        ? "screen"
        : isFixed(piece)
          ? "lamp"
          : "any";
    return [{ piece: i, note: rules[rule] }];
  });
  return { cables, arms, loose };
}

// The places on a piece that others join on to: the ends of a frame, the
// corners of a wall of screens, the top and bottom of a speaker.
export function snaps(piece) {
  const { kind, at, turn = [] } = piece;
  if (kinds[kind].lamp) return [at];
  if (kind === "hoop" || kind === "ring") {
    const { r = 1, from = 0, to = 360 } = piece;
    const ends = abs(to - from) >= 360 ? [0, 90, 180, 270] : [from, (from + to) / 2, to];
    return ends.map((a) => plus(at, turned([cos((a * PI) / 180) * r, sin((a * PI) / 180) * r, 0], turn)));
  }
  const [{ middle, axes, half }] = boxes(piece);
  const face = (i, way) => plus(middle, times(axes[i], way * half[i]));
  if (["truss", "tube", "spike"].includes(kind)) return [face(0, -1), face(0, 1), middle];
  if (kind === "screen") {
    const corner = (i, j) => plus(face(0, i), times(axes[1], j * half[1]));
    return [
      face(0, -1),
      face(0, 1),
      face(1, -1),
      face(1, 1),
      corner(-1, -1),
      corner(1, -1),
      corner(-1, 1),
      corner(1, 1),
    ];
  }
  return [face(1, -1), face(1, 1), face(0, -1), face(0, 1), face(2, -1), face(2, 1)];
}
// Where a moved piece should go so that one of its joining places meets one of
// another piece's, if any is within reach. Otherwise on a tenth of a metre.
export function snapped(piece, others, reach = 0.35) {
  let best = null;
  const mine = snaps(piece);
  for (const other of others)
    for (const there of snaps(other))
      for (const here of mine) {
        const away = there.map((v, i) => v - here[i]),
          far = hypot(...away);
        if (far <= reach && (!best || far < best.far - 1e-9)) best = { far, away };
      }
  const at = best ? plus(piece.at, best.away) : piece.at.map((v) => round(v * 10) / 10);
  return {
    ...piece,
    at: at.map((v) => round(v * 1000) / 1000),
    joined: undefined,
    ...(best ? { joined: true } : {}),
  };
}

// A piece with everything in range. Anything unknown is left out: null.
const number = (v, low, high, usual) => (Number.isFinite(v) ? min(high, max(low, v)) : usual);
const near = (v, digits = 2) => Number(v.toFixed(digits));
// As far as a piece can be put, on the stage and over the ring.
export const bounds = {
  stage: [
    [-13, -2, -20],
    [13, 16, -10],
  ],
  ring: [
    [-10, 6, -10],
    [10, 16, 10],
  ],
};
export function cleanPiece(raw) {
  if (!raw || typeof raw !== "object" || !Object.hasOwn(kinds, raw.kind) || !Array.isArray(raw.at))
    return null;
  const kind = kinds[raw.kind],
    [least, most] = bounds[raw.over === true ? "ring" : "stage"];
  if (raw.at.length !== 3 || !raw.at.every(Number.isFinite)) return null;
  const out = {
    kind: raw.kind,
    at: raw.at.map((v, i) => near(number(v, least[i], most[i]), 3)),
    ...(raw.over === true ? { over: true } : {}),
  };
  const turn = [0, 1, 2].map((i) => {
    const v = Number.isFinite(raw.turn?.[i]) ? raw.turn[i] : 0;
    return near(v - 360 * floor((v + 180) / 360), 1);
  });
  if (turn.some(Boolean)) out.turn = turn;
  for (const [name, [low, high, usual]] of Object.entries(kind.sizes ?? {}))
    out[name] = near(number(raw[name], low, high, usual));
  if (raw.kind === "screen") for (const side of ["w", "h"]) out[side] = max(0.5, round(out[side] * 2) / 2);
  if (kind.lamp || kind.model) {
    const size = near(number(raw.size, 0.4, 3, 1));
    if (size !== 1) out.size = size;
  }
  if (Number.isInteger(raw.colour) && raw.colour >= 0 && raw.colour <= 0xffffff) out.colour = raw.colour;
  if (Number.isFinite(raw.spin) && raw.spin && !kind.lamp) {
    out.spin = near(number(raw.spin, -mostSpin, mostSpin, 0), 1);
    if (Array.isArray(raw.about) && raw.about.length === 3 && raw.about.every(Number.isFinite))
      out.about = raw.about.map((v, i) => near(number(v, least[i], most[i])));
  }
  if (kind.finish) out.finish = kind.finish.includes(raw.finish) ? raw.finish : kind.finish[0];
  if (kind.shows && raw.shows === "video") out.shows = "video";
  if ((raw.kind === "screen" || raw.kind === "tube") && raw.angled === true) out.angled = true;
  if (kind.glows?.includes(raw.glow) && raw.glow !== "still") out.glow = raw.glow;
  if (kind.lamp) {
    if (raw.hang === false) out.hang = false;
    out.pan = near(number(raw.pan, -180, 180, 0), 1);
    out.tilt = near(number(raw.tilt, 0, 135, 25), 1);
    const level = near(number(raw.level, 0, 1, 1));
    if (level !== 1) out.level = level;
    out.look = looks.includes(raw.look) ? raw.look : "still";
  }
  return out;
}
// A saved stage of somebody's own, with the size of the building it was made in:
// half the width of its deck and of its screen, the screen's top and the ceiling.
// Null if there is nothing in it to draw.
export function cleanBuild(raw) {
  if (!raw || typeof raw !== "object" || raw.version !== 1 || !Array.isArray(raw.pieces)) return null;
  const pieces = raw.pieces.slice(0, mostPieces).map(cleanPiece).filter(Boolean);
  if (!pieces.length) return null;
  const name = typeof raw.name === "string" ? raw.name.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  return {
    version: 1,
    name: name || "My stage",
    wide: near(number(raw.wide, 3, 12, 9)),
    high: near(number(raw.high, 4, 14, 10.9)),
    screen: near(number(raw.screen, 2, 6, 4.7)),
    top: near(number(raw.top, 5, 11, 7.81)),
    // The ramp that goes with it. stage-plan.mjs knows what each one can be.
    ...Object.fromEntries(
      ["ramp", "floor", "beams", "moves"].flatMap((part) =>
        typeof raw[part] === "string" && /^[a-z]{1,12}$/.test(raw[part]) ? [[part, raw[part]]] : [],
      ),
    ),
    pieces,
  };
}
// Set down so that its lowest point is on the deck, or whatever height is given.
export function standing(piece, on = deck) {
  const low = min(...boxes(piece).map(bottom));
  return { ...piece, at: [piece.at[0], piece.at[1] + on - low + 0.01, piece.at[2]] };
}
