// What the stage builder has on its shelves, and where a new piece goes when it
// is taken off one. Plain names and numbers, free of the page and the renderer.
import {
  between,
  boxes,
  deck,
  faults,
  isClipped,
  isFrame,
  kinds,
  overhead,
  standing,
} from "./stage-build.mjs";
import { added, mount } from "./stage-tools.mjs";

const { abs, max, min, hypot } = Math;

// `over` is whether it can also hang over the ring, where nothing can stand.
const item = (id, group, name, piece, more = {}) => ({ id, group, name, piece, over: true, ...more });
const floor = { over: false };
export const shelf = [
  item(
    "upright",
    "scaffolding",
    "Upright frame",
    { kind: "truss", long: 5, thick: 0.4, turn: [0, 0, 90] },
    floor,
  ),
  item("bar", "scaffolding", "Bar across", { kind: "truss", long: 4, thick: 0.4 }),
  item("bar-deep", "scaffolding", "Bar front to back", {
    kind: "truss",
    long: 4,
    thick: 0.4,
    turn: [90, 0, 0],
  }),
  item(
    "leaning",
    "scaffolding",
    "Leaning frame",
    { kind: "truss", long: 5, thick: 0.4, turn: [0, 0, 62] },
    floor,
  ),
  item("hoop", "scaffolding", "Round frame", { kind: "hoop", r: 1.6, thick: 0.28, from: 0, to: 360 }),
  item("arch", "scaffolding", "Half-round frame", { kind: "hoop", r: 1.8, thick: 0.28, from: 0, to: 180 }),
  item("block", "scaffolding", "Corner block", { kind: "block", w: 0.44 }),

  item("screen", "screens", "Screen", { kind: "screen", w: 2, h: 1.5, shows: "video" }),
  item("screen-tall", "screens", "Tall screen", { kind: "screen", w: 1, h: 3 }),
  item("screen-square", "screens", "Square screen", { kind: "screen", w: 1, h: 1 }),
  item("screen-strip", "screens", "Long strip", { kind: "screen", w: 4, h: 0.5 }),

  item("mover", "lighting", "Moving light", { kind: "mover", look: "sweep" }),
  item("spot", "lighting", "Large moving spot", { kind: "spot", look: "nod" }),
  item("beam", "lighting", "Moving beam light", { kind: "beam", look: "fan" }),
  item("can", "lighting", "Stage can", { kind: "can" }),
  item("barn", "lighting", "Lamp with shutters", { kind: "barn" }),
  item("bank", "lighting", "Bank of lamps", { kind: "bank" }),
  item(
    "floor-light",
    "lighting",
    "Light on the floor",
    { kind: "mover", hang: false, tilt: 20, look: "wave" },
    floor,
  ),
  item("tube", "lighting", "Light tube", { kind: "tube", long: 2, thick: 0.07 }),
  item("ring", "lighting", "Ring of light", { kind: "ring", r: 1, thick: 0.06 }),
  item("orb", "lighting", "Glowing ball", { kind: "orb", r: 0.4 }),

  item("deck", "stages", "Deck with a lit edge", { kind: "deck", w: 2, h: 0.4, d: 1.4 }, floor),
  item("steps", "stages", "Steps", { kind: "steps" }, floor),

  item("speaker-line", "audio", "Hanging speaker", { kind: "speaker-line" }),
  item("speaker-tall", "audio", "Tall speaker", { kind: "speaker-tall" }, floor),
  item("speaker-wide", "audio", "Wide speaker", { kind: "speaker-wide" }, floor),
  item("speaker-top", "audio", "Small speaker", { kind: "speaker-top" }, floor),

  item("camera-crane", "broadcast", "Camera crane", { kind: "camera-crane", size: 0.8 }, floor),
  item("microphone", "broadcast", "Microphone", { kind: "microphone" }, floor),

  item("sheet", "scenery", "Solid block", { kind: "sheet", w: 1.4, h: 1.4, d: 0.4, finish: "steel" }),
  item("spike", "scenery", "Spike", { kind: "spike", r: 0.3, long: 2, turn: [0, 0, 90], finish: "crystal" }),
  item("barrier", "scenery", "Barrier", { kind: "barrier" }, floor),
];

export const lookNames = {
  still: "Stays still",
  sweep: "Side to side",
  nod: "Up and down",
  circle: "Round and round",
  fan: "Opens and closes with the others",
  cross: "Crosses with the next one",
  wave: "Runs along the row",
  follow: "Follows the wrestler",
};
export const glowNames = {
  still: "Stays lit",
  breathe: "Slowly glows and fades",
  run: "Light runs along it",
  wave: "Passes from one to the next",
};
// Which side of its frame a screen is on, as the way it faces.
export const sides = [
  ["front", "Front", [0, 0]],
  ["left", "Left side", [-90, 0]],
  ["right", "Right side", [90, 0]],
  ["back", "Back", [180, 0]],
  ["under", "Underneath, facing down", [0, 90]],
];
export function sideOf({ turn = [] }) {
  const [yaw = 0, pitch = 0] = turn;
  if (pitch > 60) return "under";
  const a = (((yaw % 360) + 540) % 360) - 180;
  return abs(a) <= 45 ? "front" : abs(a) >= 135 ? "back" : a < 0 ? "left" : "right";
}

// "Upright frame 2": what the list calls a piece.
export function titles(pieces) {
  const name = (piece) => {
    if (piece.kind === "screen")
      return piece.w > 2.6 * piece.h ? "Long screen" : piece.h > 1.2 * piece.w ? "Tall screen" : "Screen";
    if (piece.kind !== "truss") return kinds[piece.kind].name;
    const up = abs(boxes(piece)[0].axes[0][1]);
    return up > 0.94 ? "Upright frame" : up > 0.2 ? "Leaning frame" : "Bar";
  };
  const count = {};
  return pieces.map((piece) => {
    const title = name(piece);
    count[title] = (count[title] ?? 0) + 1;
    return `${title} ${count[title]}`;
  });
}

const spots = function* ({ ring, wide, portal, screen, high, reach }) {
  if (ring) {
    // Round the outside of the hole the overhead camera looks through.
    const y = min(10, (overhead.low + high) / 2);
    for (const lift of [0, 1, -1])
      for (const [x, z] of [
        [0, -5],
        [0, 5],
        [-5, 0],
        [5, 0],
        [-4.6, -4.6],
        [4.6, -4.6],
        [-4.6, 4.6],
        [4.6, 4.6],
      ])
        if (max(abs(x), abs(z)) < reach) yield [x, y + lift, z];
    return;
  }
  const clear = max(portal, screen, 2.6);
  for (const z of [-15.9, -16.6, -15.3, -17.4])
    for (const share of [0.45, 0.8, 0.15])
      for (const side of [-1, 1]) yield [side * (clear + (wide - clear) * share), deck + 3.2, z];
};

// A new piece off the shelf, somewhere it can go: the first clear place, or the
// one with the most room round it. A light or a screen goes on frame `on`, or on
// whichever frame has room. Gives back { pieces, index }, or { pieces, refused }
// and why.
export function placed(entry, pieces, places, { over = false, on = -1 } = {}) {
  const place = over ? places.ring : places.stage;
  const fresh = { ...entry.piece, ...(over ? { over: true } : {}) };
  const frames = pieces.flatMap((piece, i) => (isFrame(piece) && Boolean(piece.over) === over ? [i] : []));
  const others = pieces.filter((piece) => Boolean(piece.over) === over);
  let best = null;
  // Whether a place will do. Keeps the roomiest of those that are a bit tight.
  const tryOut = (piece, near) => {
    piece.at = piece.at.map((v) => Math.round(v * 1000) / 1000);
    const room = min(1, ...near.map((other) => space(piece, other)));
    if (best && room <= best.room) return false;
    const { pieces: list, refused } = added(pieces, piece);
    const index = list.length - 1;
    if (refused || faults(list, places).some((fault) => fault.piece === index)) return false;
    best = { pieces: list, index, room };
    return room > 0;
  };
  const found = () => ({ pieces: best.pieces, index: best.index });

  if (isClipped(fresh)) {
    if (!frames.length) return { pieces, refused: "Put a frame down first. Then fix this to it." };
    const order = frames.includes(on) ? [on, ...frames.filter((i) => i !== on)] : [...frames].reverse();
    const fixed = others.filter(isClipped);
    for (const i of order)
      for (const share of [0.5, 0.3, 0.7, 0.15, 0.85, 0.05, 0.95])
        if (tryOut(mount(laid(fresh, pieces[i]), pieces[i], share), fixed)) return found();
    return best
      ? found()
      : { pieces, refused: "There's no room for it on any frame. Add another frame, or move something." };
  }
  // Something small that needs a frame near it goes beside the one picked out.
  const alone = !over && standsAlone(fresh);
  const beside = isFrame(fresh) || alone ? [] : frames.includes(on) ? [on] : frames;
  const near = beside.flatMap((i) => {
    const [x, y, z] = pieces[i].at;
    return [
      [x, y, z + 0.5],
      [x + 0.9, y, z],
      [x - 0.9, y, z],
      [x, y - 0.9, z],
      [x, y + 0.9, z],
    ];
  });
  // A frame is cut shorter where a whole one won't go.
  for (const scale of isFrame(fresh) && fresh.kind !== "block" ? [1, 0.6, 0.4] : [1]) {
    const cut = { ...fresh };
    if (cut.long) cut.long *= scale;
    if (cut.r) cut.r = max(0.6, cut.r * scale);
    for (const at of [...near, ...spots(place)]) {
      const piece = { ...cut, at };
      if (tryOut(alone ? standing(piece) : piece, others)) return found();
    }
  }
  return best
    ? found()
    : { pieces, refused: "There's no clear space left for it. Move or delete something first." };
}
// A new tube runs along the frame it goes on, on the side the fans see.
function laid(piece, frame) {
  if (piece.kind !== "tube" || frame.kind !== "truss") return piece;
  const [[x, y, z]] = boxes(frame)[0].axes.slice(0, 1);
  const away = abs(z) > 0.7;
  return {
    ...piece,
    long: min(piece.long, max(0.3, frame.long * 0.8)),
    turn: [away ? (frame.at[0] < 0 ? 90 : -90) : 0, 0, (Math.atan2(y, away ? 0 : x) * 180) / Math.PI],
  };
}
// Pieces that go down on the deck by themselves.
const standsAlone = ({ kind, hang, turn }) =>
  hang === false ||
  Boolean(kinds[kind].model && kind !== "speaker-line") ||
  ["deck", "sheet", "spike", "block"].includes(kind) ||
  (kind === "truss" && Boolean(turn?.[2])) ||
  kind === "hoop";
// How far apart two pieces are, roughly. Less than nothing if they overlap.
const space = (a, b) => {
  const size = (piece) => {
    const [{ half }] = boxes(piece);
    return isFrame(piece) ? 0.3 : max(0.15, hypot(...half) * 0.55);
  };
  return hypot(...a.at.map((v, i) => v - b.at[i])) - size(a) - size(b);
};
export const emptyNote = (over) =>
  over
    ? "Start with a bar or a round frame. It hangs from the roof on cables. Then fix lights and screens to it."
    : "Start with a frame. Then fix lights and screens to it.";
