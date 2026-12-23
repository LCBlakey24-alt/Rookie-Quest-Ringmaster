// What the stage builder does with a list of pieces: picks one out under the
// pointer, clamps lights and screens to a frame, slides them along it, and
// keeps what is fixed to a frame with it when the frame moves. Plain numbers,
// free of the page and the renderer.
import {
  between,
  bounds,
  boxes,
  clearOf,
  deck,
  faults,
  flatOn,
  front,
  isClipped,
  isFixed,
  isFrame,
  kinds,
  piercedBy,
  plus,
  rules,
  snapped,
  standing,
  turned,
} from "./stage-build.mjs";

const { PI, sin, cos, tan, abs, min, max, hypot, atan2, round } = Math;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const less = (a, b) => a.map((v, i) => v - b[i]);
const times = (a, n) => a.map((v) => v * n);
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const unit = (v) => times(v, 1 / (hypot(...v) || 1));
const tidy = (v) => round(v * 1000) / 1000;

// The line of sight through a point of the picture, given from -1 to 1 across
// and up. A view is { from, aim, lens }, the lens in degrees up and down.
export function sight({ from, aim, lens }, x, y, shape = 16 / 9) {
  const ahead = unit(less(aim, from)),
    right = unit(cross(ahead, [0, 1, 0])),
    up = cross(right, ahead),
    half = tan((lens * PI) / 360);
  return { from, way: unit(plus(ahead, plus(times(right, x * half * shape), times(up, y * half)))) };
}
// Where a point is in the picture, from -1 to 1 across and up. Null behind it.
export function seen({ from, aim, lens }, point, shape = 16 / 9) {
  const ahead = unit(less(aim, from)),
    right = unit(cross(ahead, [0, 1, 0])),
    off = less(point, from),
    deep = dot(off, ahead) * tan((lens * PI) / 360);
  return deep > 0.05 ? [dot(off, right) / (deep * shape), dot(off, cross(right, ahead)) / deep] : null;
}
// Where a line of sight goes into a box, or Infinity.
function enters({ from, way }, { middle, axes, half }, spare) {
  const apart = less(middle, from);
  let near = 0,
    far = Infinity;
  for (let i = 0; i < 3; i++) {
    const along = dot(axes[i], way),
      off = dot(axes[i], apart),
      h = half[i] + spare;
    if (abs(along) < 1e-9) {
      if (abs(off) > h) return Infinity;
      continue;
    }
    const a = (off - h) / along,
      b = (off + h) / along;
    near = max(near, min(a, b));
    far = min(far, max(a, b));
  }
  return near <= far ? near : Infinity;
}
// The piece under the pointer, or -1. `shift` is where the pieces' own axes
// start. Thin things are a little easier to hit than they look.
export function struck(line, pieces, shift = [0, 0, 0]) {
  const own = { ...line, from: less(line.from, shift) };
  let best = { far: Infinity, piece: -1 };
  pieces.forEach((piece, i) => {
    for (const box of boxes(piece)) {
      const far = enters(own, box, 0.06);
      if (far < best.far) best = { far, piece: i };
    }
  });
  return best.piece;
}
// Where a line of sight meets the flat plane through a point, square to the
// axis the view looks along the most. Null if it never does.
export function onPlane({ from, way }, point, ahead) {
  const sizes = ahead.map(abs),
    axis = sizes.indexOf(max(...sizes));
  const t = (point[axis] - from[axis]) / way[axis];
  return t > 0 && Number.isFinite(t) ? plus(from, times(way, t)) : null;
}

// A frame's own line, from 0 at one end to 1 at the other.
export function framePoint(frame, share) {
  const { kind, at, turn } = frame;
  if (kind === "hoop") {
    const { r = 1, from = 0, to = 360 } = frame,
      a = ((from + (to - from) * share) * PI) / 180;
    return plus(at, turned([cos(a) * r, sin(a) * r, 0], turn));
  }
  const long = kind === "truss" ? frame.long : 0;
  return plus(at, turned([(share - 0.5) * long, 0, 0], turn));
}
// The place on it nearest to a point.
export function frameShare(frame, point) {
  const apart = less(point, frame.at);
  if (frame.kind === "hoop") {
    const { from = 0, to = 360 } = frame;
    const [x, y] = [
      [1, 0, 0],
      [0, 1, 0],
    ].map((axis) => dot(apart, turned(axis, frame.turn)));
    const span = to - from || 360;
    let a = (atan2(y, x) * 180) / PI - from;
    a -= 360 * Math.floor(a / 360);
    if (span < 0) a -= 360;
    const share = a / span;
    // Past the end of part of a ring: whichever end is nearer.
    return share <= 1 ? max(0, share) : (share - 1) * abs(span) < (360 - abs(span)) / 2 ? 1 : 0;
  }
  if (frame.kind !== "truss") return 0.5;
  return min(1, max(0, dot(apart, turned([1, 0, 0], frame.turn)) / frame.long + 0.5));
}
const thickness = (frame) => (frame.kind === "block" ? frame.w : frame.thick);

// A light or a screen fixed to a frame. Lights hang under it, or off the front
// of an upright. A screen lies flat on whichever side it faces, and keeps the way
// it was spun. One that has been `angled` away from the frame stands off it on
// brackets instead.
export function mount(piece, frame, share) {
  const point = framePoint(frame, share),
    half = thickness(frame) / 2;
  let next;
  if (piece.kind === "screen" || piece.kind === "tube") {
    const gap = piece.kind === "tube" ? (piece.thick ?? 0.08) / 2 + 0.02 : undefined;
    const facing = turned([0, 0, 1], piece.turn);
    next = piece.angled
      ? { ...piece, at: plus(point, times(facing, half + (gap ?? 0.14))) }
      : flatOn(piece, frame, point, { facing, spin: piece.turn?.[2] ?? 0, gap });
  } else {
    const along = frame.kind === "truss" ? turned([1, 0, 0], frame.turn) : [1, 0, 0];
    next = { ...piece, at: plus(point, abs(along[1]) > 0.75 ? [0, 0, half + 0.12] : [0, -half - 0.02, 0]) };
  }
  next.at = next.at.map(tidy);
  if (next.turn) next.turn = next.turn.map((v) => round(v * 10) / 10);
  return { ...next, ...(frame.over ? { over: true } : {}) };
}
// The frame a piece is on: the nearest one, and how far along it. Null if there
// is no frame at all in the same place, on the stage or over the ring.
export function holder(piece, pieces, point = piece.at) {
  let best = null;
  pieces.forEach((frame, i) => {
    if (frame === piece || !isFrame(frame) || Boolean(frame.over) !== Boolean(piece.over)) return;
    const share = frameShare(frame, point),
      far = hypot(...less(framePoint(frame, share), point)) - thickness(frame) / 2;
    if (!best || far < best.far) best = { frame: i, share, far };
  });
  return best;
}
// Everything that goes with a frame when it moves.
export const fixedTo = (pieces, frame) =>
  pieces.flatMap((piece, i) =>
    i !== frame && isClipped(piece) && holder(piece, pieces)?.frame === frame ? [i] : [],
  );

const within = (piece) => {
  const [least, most] = bounds[piece.over ? "ring" : "stage"];
  return { ...piece, at: piece.at.map((v, i) => tidy(min(most[i], max(least[i], v)))) };
};
// Every change to a stage ends here. No frame may go through a screen: a screen
// in the way of one moves out from its own frame, on brackets, and if there is
// no room for that the change is refused. Gives back { pieces } with the change
// made, or { pieces, refused } as they were, and why.
function agreed(before, after) {
  const list = [...after];
  for (const [i, piece] of list.entries()) {
    if (piercedBy(piece, list) < 0) continue;
    // One that was wrong all along can still be moved about.
    const old = before[i];
    if (old && old.kind === "screen" && piercedBy(old, before) >= 0) continue;
    const next = clearOf(piece, list);
    if (!next) return { pieces: before, refused: rules.pierced };
    list[i] = next;
  }
  return { pieces: list };
}
export const added = (pieces, piece) => agreed(pieces, [...pieces, piece]);

// A piece moved to a place. Lights and screens stay on whichever frame is
// nearest to it; anything else joins on to what it comes close to, and takes
// what is fixed to it along.
export function moved(pieces, index, to, { snap = true } = {}) {
  const piece = pieces[index],
    list = [...pieces];
  if (isClipped(piece)) {
    const on = holder(piece, pieces, to);
    list[index] = on ? mount(piece, pieces[on.frame], on.share) : within({ ...piece, at: to });
    return agreed(pieces, list);
  }
  const along = isFrame(piece) ? fixedTo(pieces, index) : [];
  let next = { ...piece, at: to };
  if (snap) {
    const others = pieces.filter(
      (other, i) =>
        i !== index &&
        !along.includes(i) &&
        !kinds[other.kind].lamp &&
        Boolean(other.over) === Boolean(piece.over),
    );
    next.at = snapped(next, others).at;
  }
  next = within(next);
  const by = less(next.at, piece.at);
  list[index] = next.about ? { ...next, about: plus(next.about, by).map(tidy) } : next;
  for (const i of along) list[i] = { ...pieces[i], at: plus(pieces[i].at, by).map(tidy) };
  return agreed(pieces, list);
}
// A light or a screen slid along the frame it is on, from 0 to 1.
export function slid(pieces, index, share) {
  const on = holder(pieces[index], pieces);
  if (!on) return { pieces };
  const list = [...pieces];
  list[index] = mount(pieces[index], pieces[on.frame], share);
  return agreed(pieces, list);
}
// A piece changed in some other way: turned, resized or coloured. What is fixed
// to a frame keeps its place along it.
export function changed(pieces, index, change) {
  const piece = pieces[index],
    list = [...pieces];
  const next = { ...piece, ...change };
  list[index] = next;
  const shape = ["turn", "angled", "long", "thick", "r", "from", "to", "w", "h"].some(
    (name) => name in change,
  );
  if (isFrame(piece) && shape)
    for (const i of fixedTo(pieces, index)) list[i] = mount(pieces[i], next, frameShare(piece, pieces[i].at));
  if (isClipped(piece) && shape) {
    const on = holder(piece, pieces);
    if (on) list[index] = mount(next, pieces[on.frame], on.share);
  }
  return agreed(pieces, list);
}
// The same piece on the other side of the stage, facing the other way.
export function mirrored(piece) {
  const [yaw = 0, pitch = 0, roll = 0] = piece.turn ?? [];
  const flip = ([x, y, z]) => [-x, y, z];
  const out = { ...piece, at: flip(piece.at), turn: [-yaw, pitch, -roll] };
  if (piece.about) out.about = flip(piece.about);
  if (piece.spin) out.spin = -piece.spin;
  if (piece.pan) out.pan = -piece.pan;
  if (piece.kind === "hoop")
    Object.assign(out, { from: 180 - (piece.to ?? 360), to: 180 - (piece.from ?? 0) });
  return out;
}

// Somebody's own stage in another building, or beside a larger screen. Frames
// are drawn in by their ends, so they still meet; what was fixed to one keeps
// its place along it; and anything that would then be in the way, or that
// nothing would hold, is left out.
export function fitted(build, places) {
  const { stage, ring } = places;
  // Along a line through three places in one building, to the same in another.
  const along = (stops, to) => (v) => {
    let i = 1;
    while (i < stops.length - 1 && v > stops[i]) i++;
    const share = (v - stops[i - 1]) / (stops[i] - stops[i - 1] || 1);
    return to[i - 1] + (to[i] - to[i - 1]) * share;
  };
  const wide = 0.5;
  const out = along([0, build.screen, build.wide + wide], [0, stage.screen, stage.wide + wide]),
    up = along([deck, build.top, build.high], [deck, stage.top, stage.high]);
  const place = ([x, y, z]) => [Math.sign(x) * out(abs(x)), y > deck ? up(y) : y, z];
  const all = min(
    1,
    (stage.wide + wide - stage.screen) / (build.wide + wide - build.screen),
    (stage.high - deck) / (build.high - deck),
  );
  const same = ["wide", "high", "screen", "top"].every((name) => abs(build[name] - stage[name]) < 0.02);
  const { pieces } = build;
  // A tube that is on a frame goes with it. One that isn't stands by itself.
  const clipped = (piece) =>
    isFixed(piece) || (isClipped(piece) && !piece.spin && (holder(piece, pieces)?.far ?? 9) < 0.2);
  const sized = (piece) => {
    if (all > 0.98) return { ...piece };
    const next = { ...piece };
    const { lamp, model } = kinds[piece.kind];
    if (lamp || model) next.size = (piece.size ?? 1) * max(lamp ? 0.6 : 0.4, all);
    for (const name of ["w", "h", "d", "r", "long"]) if (piece[name]) next[name] = piece[name] * all;
    return next;
  };
  let list = pieces;
  if (!same) {
    list = pieces.map((piece) => {
      if (piece.over || clipped(piece)) return piece;
      const about = piece.about ? { about: place(piece.about) } : {};
      if (piece.kind === "truss" && !piece.spin) {
        const [a, b] = [0, 1].map((share) => place(framePoint(piece, share)));
        const { thick } = piece;
        return { ...between(a, b, piece), thick: max(0.16, thick * max(0.6, all)) };
      }
      const next = { ...sized(piece), at: place(piece.at), ...about };
      // What goes round keeps its distance from its hub.
      if (piece.spin && piece.about) next.at = plus(next.about, times(less(piece.at, piece.about), all));
      const low = min(
        ...boxes(piece).map(
          ({ middle, axes, half }) => middle[1] - half.reduce((sum, h, i) => sum + h * abs(axes[i][1]), 0),
        ),
      );
      return low < deck + 0.09 && next.at[2] < front ? standing(next) : next;
    });
    pieces.forEach((piece, i) => {
      if (piece.over || !clipped(piece)) return;
      const next = sized(piece),
        on = piece.spin ? null : holder(piece, pieces);
      if (piece.spin && piece.about) {
        const hub = place(piece.about);
        list[i] = { ...next, about: hub, at: plus(hub, times(less(piece.at, piece.about), all)) };
      } else if (on) {
        const off = less(piece.at, framePoint(pieces[on.frame], on.share));
        list[i] = { ...next, at: plus(framePoint(list[on.frame], on.share), times(off, all)) };
      } else list[i] = { ...next, at: place(piece.at) };
    });
  }
  // Taking one piece out may leave another with nothing to hold it.
  for (let round = 0; round < 6; round++) {
    const wrong = new Set(faults(list, { stage, ring }).map(({ piece }) => piece));
    if (!wrong.size) break;
    list = list.filter((_, i) => !wrong.has(i));
  }
  return list;
}
