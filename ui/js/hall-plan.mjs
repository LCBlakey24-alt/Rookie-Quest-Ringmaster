// The floor plan of a hall: the shape of the barricade and how the rows of
// seats follow it. Plain numbers, free of the renderer, in the hall's own
// axes: the ring at the centre, the stage towards -Z, headings from +Z.
//
// A plan is a convex `core` drawn out to a distance. A single point gives
// circles, a square gives squares with rounded corners, and so on. Distances
// are measured from the centre of the ring to a flat side, so the same rows,
// walls and fascias fit any shape: `depth` is how much of it is the core.
import { ring, ringSize, sizes } from "./ring-plan.mjs";

export { apronEdge } from "./ring-plan.mjs";

const tau = 2 * Math.PI;

const square = (half) => [
  [half, half],
  [half, -half],
  [-half, -half],
  [-half, half],
];

// The inside face of the barricade stands this far from the middle of the
// smallest ring, straight out from every side, unless a show has booked another
// distance. A larger ring moves it out, so the way round is as wide as it was.
export const wall = 6.28;
const shapes = {
  square: (out) => ({ core: square(out - 2.2), depth: out - 2.2 }),
  circle: () => ({ core: [[0, 0]], depth: 0 }),
  // Flat sides facing the ramp and the far stand, with a corner left and right.
  hexagon: (out) => ({
    core: [
      [0.565, 1],
      [1.022, 0],
      [0.565, -1],
      [-0.565, -1],
      [-1.022, 0],
      [-0.565, 1],
    ].map((at) => at.map((n) => n * out)),
    depth: out,
  }),
};
export const barricadeShapes = Object.keys(shapes);
export const barricade = (kind, out = wall) => (shapes[kind] ?? shapes.square)(out);
export const barricadeNames = { square: "Rounded square", circle: "Circle", hexagon: "Hexagon" };

// The straight sides and the corners between them, in order of heading.
export function parts({ core }) {
  if (core.length === 1) return [{ at: core[0], from: 0, to: tau }];
  const heading = core.map(([x, z], i) => {
    const [u, w] = core[(i + 1) % core.length];
    return Math.atan2(z - w, u - x);
  });
  const out = [];
  core.forEach((at, i) => {
    const from = heading.at(i - 1);
    let to = heading[i];
    while (to < from) to += tau;
    out.push({ at, from, to });
    out.push({ at, end: core[(i + 1) % core.length], from: heading[i], to: heading[i] });
  });
  return out;
}

// Cut a plan into bays: straight ones up to `wide` metres, and wedges of up to
// `turn` round the corners. The gaps between bays run straight out from the
// ring, so they serve as aisles all the way up a stand.
export function bays(shape, { wide = 7, turn = tau / 24 } = {}) {
  return parts(shape).flatMap(({ at, end, from, to }) => {
    const run = end ? Math.hypot(end[0] - at[0], end[1] - at[1]) : 0;
    const count = Math.max(1, Math.ceil((end ? run / wide : (to - from) / turn) - 1e-6));
    return Array.from({ length: count }, (_, k) => {
      const a = k / count,
        b = (k + 1) / count;
      const along = (u) => [at[0] + (end[0] - at[0]) * u, at[1] + (end[1] - at[1]) * u];
      return end
        ? { at: along(a), end: along(b), from, to, run: run / count, depth: shape.depth }
        : { at, from: from + (to - from) * a, to: from + (to - from) * b, run: 0, depth: shape.depth };
    });
  });
}

// How long a bay is at a distance, and the point a share `u` of the way along
// it with the heading straight out from there.
export const bayLength = (bay, distance) => bay.run + (bay.to - bay.from) * (distance - bay.depth);
export function bayPoint(bay, distance, u) {
  const { at, end, from, to, depth } = bay;
  const angle = from + (to - from) * u,
    out = distance - depth;
  return {
    x: at[0] + (end ? (end[0] - at[0]) * u : 0) + Math.sin(angle) * out,
    z: at[1] + (end ? (end[1] - at[1]) * u : 0) + Math.cos(angle) * out,
    angle,
  };
}

// Straight pieces that cover a bay: its middle, heading and width. A corner is
// built from pieces no wider than `turn`.
export function chords(bay, distance, turn = tau / 48) {
  const count = Math.max(1, Math.ceil((bay.to - bay.from) / turn - 1e-6));
  const half = (bay.to - bay.from) / count / 2,
    out = distance - bay.depth;
  return Array.from({ length: count }, (_, k) => {
    const p = bayPoint(bay, distance, (k + 0.5) / count);
    return { ...p, width: bay.run / count + 2 * out * Math.tan(half), u: (k + 0.5) / count };
  });
}

// Where each panel of a ring sits along one message running round the inside of
// it, in metres. Read from the ring it goes the other way to the panels, which
// start opposite the ramp, so the break always falls in the gap for the ramp.
export function messageRuns(panels) {
  const whole = panels.reduce((sum, { width }) => sum + width, 0);
  let past = 0,
    beyond = false;
  return panels.map(({ x, z, width }, i) => {
    if (z < 0 && x <= 0 && panels[i - 1]?.x > 0) beyond = true;
    past += width;
    return (beyond ? whole : 0) - past;
  });
}

// The stretches of a bay where `open(x, z)` holds, as shares along it. The
// ends are found to a millimetre or so, so steps stop exactly at a gangway.
export function openings(bay, distance, open) {
  const holds = (u) => {
    const { x, z } = bayPoint(bay, distance, u);
    return open(x, z);
  };
  const steps = Math.max(8, Math.ceil(bayLength(bay, distance) / 0.4));
  const edge = (yes, no) => {
    for (let i = 0; i < 12; i++) {
      const mid = (yes + no) / 2;
      if (holds(mid)) yes = mid;
      else no = mid;
    }
    return yes;
  };
  const out = [];
  let from = holds(0) ? 0 : null;
  for (let k = 1; k <= steps; k++) {
    const u = k / steps,
      yes = holds(u);
    if (yes && from === null) from = edge(u, (k - 1) / steps);
    if (!yes && from !== null) {
      out.push([from, edge((k - 1) / steps, u)]);
      from = null;
    }
  }
  if (from !== null) out.push([from, 1]);
  return out;
}

// Part of a bay as a bay of its own.
export function slice(bay, a, b) {
  const at = (u) => (bay.end ? [0, 1].map((i) => bay.at[i] + (bay.end[i] - bay.at[i]) * u) : bay.at);
  const turn = (u) => bay.from + (bay.to - bay.from) * u;
  return { ...bay, at: at(a), end: bay.end && at(b), from: turn(a), to: turn(b), run: bay.run * (b - a) };
}

// Points all the way round, about `step` metres apart, starting half a step in.
export function around(shape, distance, step) {
  const list = parts(shape).map((part) => {
    const run = part.end ? Math.hypot(part.end[0] - part.at[0], part.end[1] - part.at[1]) : 0;
    const bay = { ...part, run, depth: shape.depth };
    return { bay, length: bayLength(bay, distance) };
  });
  const total = list.reduce((sum, { length }) => sum + length, 0),
    count = Math.max(3, Math.round(total / step));
  const out = [];
  let k = 0,
    from = 0;
  for (const { bay, length } of list) {
    for (; k < count && ((k + 0.5) * total) / count <= from + length + 1e-9; k++)
      out.push(bayPoint(bay, distance, length ? (((k + 0.5) * total) / count - from) / length : 0));
    from += length;
  }
  return out;
}

// How far a point lies outside a plan drawn at `distance`, or inside it when
// negative.
export function clearance({ core, depth }, distance, x, z) {
  if (core.length === 1) return Math.hypot(x - core[0][0], z - core[0][1]) - (distance - depth);
  let inside = -Infinity,
    nearest = Infinity;
  core.forEach(([ax, az], i) => {
    const [bx, bz] = core[(i + 1) % core.length];
    const dx = bx - ax,
      dz = bz - az,
      run = Math.hypot(dx, dz);
    inside = Math.max(inside, ((x - ax) * -dz + (z - az) * dx) / run);
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / run ** 2));
    nearest = Math.min(nearest, Math.hypot(x - ax - dx * u, z - az - dz * u));
  });
  return (inside > 0 ? nearest : inside) - (distance - depth);
}

// Straight out from the middle of the ring to a plan's edge.
export function reach(shape, distance, heading) {
  let near = 0,
    far = 4 * distance + 100;
  for (let i = 0; i < 48; i++) {
    const mid = (near + far) / 2;
    if (clearance(shape, distance, Math.sin(heading) * mid, Math.cos(heading) * mid) < 0) near = mid;
    else far = mid;
  }
  return near;
}

// The way a plan's edge faces where a heading from the ring meets it.
export function facing(shape, distance, heading) {
  const r = reach(shape, distance, heading),
    x = Math.sin(heading) * r,
    z = Math.cos(heading) * r;
  const at = (u, w) => clearance(shape, distance, x + u, z + w);
  return Math.atan2(at(1e-3, 0) - at(-1e-3, 0), at(0, 1e-3) - at(0, -1e-3));
}

// How far towards the stage a plan's edge passes `x` metres off the centre
// line, or nought where it never gets that wide.
export function crossing(shape, distance, x) {
  if (clearance(shape, distance, x, 0) > 0) return 0;
  let near = 0,
    far = 4 * distance + 100;
  for (let i = 0; i < 48; i++) {
    const mid = (near + far) / 2;
    if (clearance(shape, distance, x, -mid) < 0) near = mid;
    else far = mid;
  }
  return near;
}

// The barricade a show has booked. Until it books one it follows the ring.
export function barricadeFor(show) {
  const booked = show?.arena?.barricade;
  return barricadeShapes.includes(booked) ? booked : "square";
}

// The space at ringside, in metres from the apron to the barricade.
export const space = { least: 2.8, most: 5, usual: 3.6 };
export function wallFor(show) {
  const booked = show?.arena?.ringside,
    edge = wall - space.usual + sizes[ringSize(show)];
  return edge + (Number.isFinite(booked) ? Math.min(space.most, Math.max(space.least, booked)) : space.usual);
}

// The timekeeper sits in the middle of the side on the ramp's left, as you walk
// in. The table stands well clear of the ring, or as far out as leaves room for
// the chair behind it.
export const chair = 0.66;
export const timekeeper = { heading: tau / 4, length: 1.5, crew: 2 };
export function tableOut(shape, out, along, { length, crew }) {
  const wide = Math.abs(along) + ((crew - 1) / 2) * (length / crew) + 0.24;
  for (let at = 5; at >= 4.4 - 1e-9; at -= 0.02)
    if (clearance(shape, out, ring.grow + at + chair + 0.24, -wide) < 0) return ring.grow + at;
  return null;
}
// Where the timekeeper's own stands. Close in it goes against the walkway.
export const bellTable = (shape, out) => tableOut(shape, out, 0, timekeeper) ?? ring.grow + 4.4;

// The hall on screen. Whoever leaves the ring reads it, so that the script of a
// fight outside and the belts on the table fit the space the show has.
export const floorPlan = { shape: shapes.circle(), wall, table: 5 };
export function useFloorPlan({ shape, wall: out }) {
  Object.assign(floorPlan, { shape, wall: out, table: bellTable(shape, out) });
}
