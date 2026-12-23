// Draws a stage from its list of pieces, see stage-build.mjs. Repeated pieces
// share one draw each, and whatever isn't standing on something is hung from
// the roof, or from a frame of its own where there is no roof.
import { kinds, openRoof, plus, support, turned } from "./stage-build.mjs";

const { PI, sin, cos, max, min } = Math;
const iron = 0x2c3542,
  black = 0x0c1018,
  slate = 0x2a3444;
const tube = { finish: "tube", tinted: 1, seg: 6 };
// How a tube glows, as ringside-solids.mjs has them. A ring runs the other way of
// its own drawing.
const glowOf = ({ kind, glow }) =>
  ({ breathe: { glow: 2 }, run: { glow: kind === "ring" ? 4 : 3 }, wave: { glow: 5 } })[glow];
// The usual colour of each finish.
const usual = {
  steel: 0x5a6677,
  rust: 0x8a6a4c,
  stone: 0x77787a,
  planks: 0x8a6239,
  crystal: 0x9fd0ff,
  cloth: 0xa8232e,
  windows: 0x1b2433,
  plain: 0x222a36,
};

const radians = (v) => (v * PI) / 180;

export function assemble(set, place, pieces) {
  const { arms, cables } = support(pieces, place);
  // Whatever goes round is drawn about its own hub, one lot for each.
  const wheels = new Map();
  const lot = (piece) => {
    if (!piece.spin) return null;
    const hub = piece.about ?? piece.at,
      key = [...hub, piece.spin].join();
    if (!wheels.has(key)) wheels.set(key, { hub, spin: piece.spin, pieces: [], arms: [] });
    return wheels.get(key);
  };
  const still = [];
  pieces.forEach((piece, order) => {
    const wheel = lot(piece);
    if (wheel) wheel.pieces.push([piece, order]);
    else still.push([piece, order]);
  });
  const moved = ({ from, to }, hub) => ({
    from: from.map((v, i) => v - hub[i]),
    to: to.map((v, i) => v - hub[i]),
  });
  const fixed = [];
  for (const arm of arms) {
    const wheel = lot(pieces[arm.piece]);
    if (wheel) wheel.arms.push(moved(arm, wheel.hub));
    else fixed.push(arm);
  }
  for (const [piece, order] of still) draw(set, place, piece, order);
  fixed.forEach((arm) => bracket(set, arm));
  for (const { hub, spin, pieces: list, arms: held } of wheels.values())
    place.wheel(hub, (spin * 2 * PI) / 60, (part, kit) => {
      const about = { ...place, kit, picture: null };
      for (const [piece, order] of list)
        draw(part, about, { ...piece, at: piece.at.map((v, i) => v - hub[i]) }, order);
      held.forEach((arm) => bracket(part, arm));
    });
  hang(set, place, cables);
}
// A steel arm with a plate at each end.
function bracket(set, { from, to }) {
  set.beam(from, to, 0.06, iron, { finish: "steel", seg: 6 });
  for (const at of [from, to]) set.box(...at, 0.13, 0.13, 0.13, iron, { finish: "steel" });
}

function draw(set, place, piece, order) {
  const { kit, lamps, picture, trim } = place;
  const { kind, at, turn = [0, 0, 0], size = 1 } = piece,
    [yaw, pitch, roll] = turn.map(radians),
    way = { yaw, pitch, roll },
    colour = piece.colour ?? trim,
    about = kinds[kind];
  // A point given in the piece's own axes.
  const to = (...v) => plus(at, turned(v, turn));
  if (about.lamp) {
    const broad = kind === "bank" || kind === "can" || kind === "barn";
    lamps.add({
      kind,
      at,
      turn: turn.some(Boolean) ? [yaw, pitch, roll] : undefined,
      hang: piece.hang !== false,
      size,
      beam: piece.beam ?? (broad ? 3.4 : 6.4),
      spread: broad ? 0.13 : 0.085,
      look: piece.look ?? "still",
      share: max(-1, min(1, at[0] / (place.wide ?? place.reach))),
      order,
      pan: radians(piece.pan ?? 0),
      tilt: radians(piece.tilt ?? 25),
      swing: piece.swing ?? 0.24,
      own: piece.colour === undefined ? undefined : [16, 8, 0].map((n) => ((piece.colour >> n) & 255) / 255),
      power: piece.level,
    });
    return;
  }
  if (about.model) {
    const middle = about.middle.map((v) => -v * size);
    kit.put(kind, to(...middle), { ...way, size, lens: kind === "steps" ? colour : undefined });
    return;
  }
  const { w = 1, h = w, d = w, r = 0.4, long = 1, thick = 0.3 } = piece;
  switch (kind) {
    case "truss":
      kit.frame(to(-long / 2, 0, 0), to(long / 2, 0, 0), { size: thick, side: turned([0, 1, 0], turn) });
      break;
    case "hoop": {
      const { from = 0, to: end = 360 } = piece,
        count = max(6, Math.round((r * Math.abs(radians(end - from))) / 0.5));
      const rim = Array.from({ length: count + 1 }, (_, i) => {
        const a = radians(from + ((end - from) * i) / count);
        return to(cos(a) * r, sin(a) * r, 0);
      });
      kit.bend(rim, { size: thick });
      break;
    }
    case "block":
      kit.put("truss-block", at, { ...way, size: w / 0.48 });
      break;
    case "ring":
      set.arc(...at, r, thick, colour, {
        ...way,
        ...tube,
        ...glowOf(piece),
        seg: max(16, Math.round(r * 24)),
      });
      break;
    case "tube":
      set.beam(to(-long / 2, 0, 0), to(long / 2, 0, 0), thick, colour, { ...tube, ...glowOf(piece) });
      break;
    case "orb":
      set.ball(...at, r, colour, { ...tube, ...glowOf(piece), seg: 14, rows: 10 });
      break;
    case "screen": {
      const { across, up } = kit.cabinets(...at, w, h, way);
      const video = piece.shows === "video" && picture;
      if (!video) {
        set.box(...to(0, 0, 0.008), w - 0.012, h - 0.012, 0.012, colour, { finish: "screen", ...way });
        break;
      }
      // The largest whole picture that fits, wide or upright. Never cropped.
      const [shape, ratio] = piece.board
        ? ["strip", 1 / 0.436]
        : w >= h
          ? ["wall", 16 / 9]
          : ["banner", 9 / 16];
      const wide = min(w, h * ratio);
      picture(shape, ...to(0, 0, 0.012), wide, wide / ratio, [across, up], way);
      break;
    }
    case "deck": {
      set.box(...at, w, h, d, slate, { finish: "steel", ...way });
      set.box(...to(0, h / 2 + 0.012, 0), w + 0.03, 0.03, d + 0.03, black, way);
      const [x, y, z] = [w / 2 + 0.02, h / 2 - 0.03, d / 2 + 0.02];
      const line = [to(-x, y, -z), to(-x, y, z), to(x, y, z), to(x, y, -z)];
      for (let i = 1; i < 4; i++) set.beam(line[i - 1], line[i], 0.045, colour, tube);
      break;
    }
    case "sheet":
    case "spike": {
      const finish = piece.finish ?? about.finish[0],
        tone = piece.colour ?? usual[finish];
      const look = { finish, tinted: finish === "crystal" ? 0.7 : 0, seed: (order * 0.37) % 1 };
      if (kind === "sheet") set.box(...at, w, h, d, tone, { ...look, ...way });
      // Its length runs along X, with the point at the far end.
      else {
        const [a, b] = [to(-long / 2, 0, 0), to(long / 2, 0, 0)];
        set.beam(a, b, 2 * r, tone, { ...look, seg: 10, top: 0.004, caps: true });
      }
    }
  }
}

// Cables up to the roof. Out of doors, up to a frame that stands on four legs.
function hang(set, place, spots) {
  const { kit, grid } = place;
  if (!spots.length) return;
  let top = grid;
  if (grid === null || grid === undefined) {
    const roof = openRoof(place);
    top = roof.top;
    const ends = ({ at, long, turn }) => [-long / 2, long / 2].map((v) => plus(at, turned([v, 0, 0], turn)));
    for (const leg of roof.legs) {
      const [[x, low, z], [, high]] = ends(leg);
      kit.tower(x, z, low, high, { size: leg.thick });
    }
    for (const bar of roof.bars) kit.frame(...ends(bar), { size: bar.thick });
  }
  for (const [x, y, z] of spots) {
    set.beam([x, y, z], [x, top, z], 0.022, iron);
    set.box(x, y + 0.05, z, 0.09, 0.1, 0.09, iron);
  }
}
