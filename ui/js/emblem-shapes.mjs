// Shapes for the emblems of the pay-per-views, in event-emblems.mjs. A shape is
// a list of [x, y] corners in order, with y upwards and everything about one
// unit from the middle, so the same one is painted on a screen and cut out of a
// sheet for the stage.
const { PI, sin, cos, max, round, hypot } = Math;
const radians = (degrees) => (degrees * PI) / 180;

// Corners written out: "0 1, .5 -1, -.5 -1".
export const pts = (list) => list.split(",").map((corner) => corner.trim().split(" ").map(Number));
export const at = (x, y, r, degrees) => [x + r * cos(radians(degrees)), y + r * sin(radians(degrees))];
// Turned about the middle, then resized, then moved.
export const move = (shape, x, y, { size = 1, turn = 0, flip = false } = {}) => {
  const a = radians(turn);
  return shape.map(([px, py]) => {
    const u = (flip ? -px : px) * size,
      v = py * size;
    return [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)];
  });
};
export const mirror = (shape) => shape.map(([x, y]) => [-x, y]).reverse();

export const oval = (x, y, rx, ry = rx, turn = 0, count = 36) =>
  move(
    Array.from({ length: count }, (_, i) => [rx * cos((2 * PI * i) / count), ry * sin((2 * PI * i) / count)]),
    x,
    y,
    { turn },
  );
export const box = (x, y, w, h, turn = 0) =>
  move(
    [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ],
    x,
    y,
    { turn },
  );
// A box with its corners rounded off.
export const slab = (x, y, w, h, r, turn = 0) =>
  move(
    [
      [w / 2 - r, h / 2 - r, 0],
      [r - w / 2, h / 2 - r, 90],
      [r - w / 2, r - h / 2, 180],
      [w / 2 - r, r - h / 2, 270],
    ].flatMap(([cx, cy, from]) => [0, 30, 60, 90].map((a) => at(cx, cy, r, from + a))),
    x,
    y,
    { turn },
  );
// Points and dips in turn. `turn` is where the first point is.
export const star = (x, y, out, dip, points, turn = 90) =>
  Array.from({ length: 2 * points }, (_, i) => at(x, y, i % 2 ? dip : out, turn + (180 * i) / points));
// Part of a ring from one bearing to another, anticlockwise.
export const band = (x, y, out, into, from, to) => {
  const count = max(2, round((to - from) / 9));
  const edge = (r) =>
    Array.from({ length: count + 1 }, (_, i) => at(x, y, r, from + ((to - from) * i) / count));
  return into > 0 ? [...edge(out), ...edge(into).reverse()] : [[x, y], ...edge(out)];
};
export const cog = (x, y, r, teeth, deep = 0.2) =>
  Array.from({ length: teeth }, (_, i) => {
    const a = (360 * i) / teeth,
      w = 360 / teeth;
    const low = r * (1 - deep);
    return [
      at(x, y, low, a - 0.32 * w),
      at(x, y, r, a - 0.2 * w),
      at(x, y, r, a + 0.2 * w),
      at(x, y, low, a + 0.32 * w),
    ];
  }).flat();

// A soft curve through every point.
export function curve(points, { closed = true, fine = 5 } = {}) {
  const n = points.length,
    out = [];
  const point = (i) => (closed ? points[(i + n) % n] : points[Math.min(n - 1, max(0, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
    for (let k = 0; k < fine; k++) {
      const t = k / fine;
      out.push(
        [0, 1].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}
// The same on both sides, from the right half given from top to bottom.
export const twin = (half) => [
  ...half,
  ...half
    .filter(([x]) => x > 1e-6)
    .map(([x, y]) => [-x, y])
    .reverse(),
];
export const face = (half, fine) => curve(twin(half), { fine });

// A line with thickness. `to` is the thickness at the far end.
export function stroke(points, from, to = from) {
  const left = [],
    right = [];
  points.forEach(([x, y], i) => {
    const [ax, ay] = points[max(0, i - 1)],
      [bx, by] = points[Math.min(points.length - 1, i + 1)];
    const long = hypot(bx - ax, by - ay) || 1,
      thick = (from + ((to - from) * i) / (points.length - 1)) / 2;
    left.push([x - ((by - ay) / long) * thick, y + ((bx - ax) / long) * thick]);
    right.push([x + ((by - ay) / long) * thick, y - ((bx - ax) / long) * thick]);
  });
  return [...left, ...right.reverse()];
}
export const line = (points, from, to) => stroke(curve(points, { closed: false }), from, to);
// A spiral from the middle outwards, `turns` times round.
export const spiral = (x, y, out, turns, from, to, start = 0, into = 0.06) => {
  const count = round(turns * 30);
  return stroke(
    Array.from({ length: count + 1 }, (_, i) =>
      at(x, y, into + (out - into) * (i / count), start + (360 * turns * i) / count),
    ),
    from,
    to,
  );
};
export const flame = (x, y, size, turn = 0) =>
  move(
    curve([
      [0.02, 1.05],
      [0.16, 0.62],
      [0.42, 0.36],
      [0.5, 0.52],
      [0.62, 0.02],
      [0.5, -0.42],
      [0, -0.62],
      [-0.5, -0.42],
      [-0.6, 0.02],
      [-0.42, 0.42],
      [-0.32, 0.16],
      [-0.16, 0.5],
    ]),
    x,
    y,
    { size, turn },
  );
export const bolt = (x, y, size, turn = 0) =>
  move(
    [
      [0.18, 1],
      [-0.42, -0.08],
      [-0.06, -0.08],
      [-0.26, -1],
      [0.44, 0.2],
      [0.08, 0.2],
      [0.5, 1],
    ],
    x,
    y,
    { size, turn },
  );
// A long crystal lying along `turn`, as its light half and its dark half.
export const crystal = (x, y, long, wide, turn) => {
  const tip = 0.62;
  const half = (d) =>
    move(
      [
        [0, 0],
        [long * 0.1, (d * wide) / 2],
        [long * tip, (d * wide) / 2.2],
        [long, 0],
      ],
      x,
      y,
      { turn },
    );
  return [half(1), half(-1)];
};
