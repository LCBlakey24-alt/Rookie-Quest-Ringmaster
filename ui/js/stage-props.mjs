// What the pay-per-view stages are dressed with: fire, chains, drums, stone,
// lanterns and the like, and an event's emblem cut out of thick sheet. All of it
// is drawn with the solid kit of ringside-solids.mjs, in the stage's own axes:
// the ring is towards +Z and the deck is at 0.27.
import { emblems, inks } from "./event-emblems.mjs";
import { bolt, cog, curve, flame, move, pts, star, stroke } from "./emblem-shapes.mjs";

const { PI, sin, cos, max, min, round, hypot, atan2 } = Math;
export const deck = 0.27;
export const mix = (a, b, t) => a + (b - a) * t;
// A fixed spread of numbers from nought to one.
export const vary = (i, k = 1) => {
  const n = sin(i * 12.9898 * k + k * 78.233) * 43758.5453;
  return n - Math.floor(n);
};
export const spread = (from, to, count) =>
  Array.from({ length: count }, (_, i) => (count < 2 ? (from + to) / 2 : mix(from, to, i / (count - 1))));

const channels = (c) => [16, 8, 0].map((n) => (c >> n) & 255);
const whole = (rgb) => rgb.reduce((n, v) => (n << 8) | round(max(0, min(255, v))), 0);
// Darker below one, paler above it.
export const tone = (c, by) => whole(channels(c).map((v) => (by <= 1 ? v * by : mix(v, 255, by - 1))));
export const blend = (a, b, t) => {
  const to = channels(b);
  return whole(channels(a).map((v, i) => mix(v, to[i], t)));
};
const number = (css) => parseInt(css.slice(1), 16);

export const steel = 0x5a6677,
  iron = 0x2c3542,
  black = 0x0f141d,
  stone = 0x8a8780,
  sand = 0xc9a56a,
  wood = 0x7d5733,
  bark = 0x3a2a20,
  gold = 0xd9a53a,
  bone = 0xf1e8d3,
  ember = 0xff7a1f;

// The emblem of an event as a sign, `r` from its middle to its edge. Whatever
// lies on another part is only skin deep, so the back of the sign stays clean.
// `lit` is how much of its colour it keeps when the lights change.
export function sign(kit, id, { x = 0, y = 0, z = 0, r, a, b, depth = 0.26, lit = 0.55, flip = false }) {
  const parts = emblems[id].filter(([ink]) => ink !== "hand"),
    step = min(0.022, 0.42 / parts.length),
    // The widest reach a little further than the rest, so keep clear of what is
    // beside them.
    size = r / max(1.02, ...parts.flatMap(([, shape]) => shape.map(([px]) => Math.abs(px))));
  const solid = [];
  const inside = ([px, py], ring) => {
    let within = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i],
        [bx, by] = ring[j];
      if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) within = !within;
    }
    return within;
  };
  parts.forEach(([ink, shape, ...holes], i) => {
    // Black is a dark slate up here, so a hull or a hillside shows against the
    // curtain behind it.
    const dark = ink === "k",
      light = ink.endsWith("*"),
      name = ink.replace("*", "");
    const colour = dark ? 0x25324a : ({ a, b }[name] ?? number(inks[name] ?? name));
    const skin = solid.some((ring) => shape.every((p) => inside(p, ring)));
    if (!holes.length) solid.push(shape);
    const fit = (ring) => ring.map(([px, py]) => [(flip ? -px : px) * size, py * size]);
    const front = depth + step * i,
      deep = skin ? step + 0.02 : front;
    kit.plate(fit(shape), z + front - deep / 2, deep, colour, {
      x,
      y,
      holes: holes.map(fit),
      glow: light ? 0.96 : lit,
      bare: skin,
    });
  });
}

// Fire cut from sheet, one tongue inside another, with its foot at `y`.
export function fire(kit, x, z, size, a = ember, b = 0xffc04a, y = deck) {
  const at = (s) => ({ x, y: y + 0.62 * s });
  kit.plate(flame(0, 0, size), z, 0.08, a, { ...at(size), glow: 0.95 });
  kit.plate(flame(0, 0, size * 0.62), z + 0.06, 0.06, b, { ...at(size * 0.62), glow: 0.95 });
  kit.plate(flame(0, 0, size * 0.3), z + 0.1, 0.05, 0xfff0c0, { ...at(size * 0.3), glow: 0.95 });
}
// A long splinter of ice or glass standing out of the floor.
export function spike(kit, x, z, tall, r, colour, { roll = 0, pitch = 0, y = deck, glow = 0 } = {}) {
  kit.column(x + (sin(-roll) * tall) / 2, y + (cos(roll) * tall) / 2 - 0.05, z, r, tall, colour, {
    top: 0.015,
    seg: 5,
    finish: "crystal",
    roll,
    pitch,
    glow,
    caps: false,
  });
}
// The same, hanging.
export const icicle = (kit, x, y, z, long, r, colour) =>
  kit.column(x, y - long / 2, z, 0.012, long, colour, { top: r, seg: 5, finish: "crystal" });
export const rock = (kit, x, y, z, r, colour = stone, o = {}) =>
  kit.ball(x, y, z, r, colour, {
    seg: 6,
    rows: 4,
    finish: "stone",
    tall: 0.72,
    yaw: vary(x * 7 + z) * 3,
    ...o,
  });
export function pillar(kit, x, z, tall, r, colour = stone, o = {}) {
  const from = o.y ?? deck,
    more = { finish: "stone", ...o };
  kit.box(x, from + r * 0.35, z, r * 2.7, r * 0.7, r * 2.7, colour, more);
  kit.column(x, from + tall / 2, z, r, tall - r * 1.2, colour, { top: r * 0.86, seg: 14, ...more });
  kit.box(x, from + tall - r * 0.3, z, r * 2.6, r * 0.6, r * 2.6, colour, more);
}
// A drum with its skin to the ring, or upright.
export function drum(kit, x, y, z, r, long, shell, rim, { upright = false, skin = bone } = {}) {
  const way = upright ? {} : { pitch: PI / 2 };
  kit.column(x, y, z, r, long, shell, { ...way, seg: 20, finish: "planks" });
  for (const e of [-0.44, 0.44])
    kit.column(x, y + (upright ? e * long : 0), z + (upright ? 0 : e * long), r * 1.05, long * 0.1, rim, {
      ...way,
      seg: 20,
    });
  const face = long * 0.5 + 0.012;
  kit.column(x, y + (upright ? face : 0), z + (upright ? 0 : face), r * 0.92, 0.02, skin, {
    ...way,
    seg: 20,
    glow: 0.35,
  });
}
export function barrel(kit, x, y, z, r, tall, colour = wood) {
  kit.column(x, y + tall * 0.25, z, r * 0.84, tall / 2, colour, { top: r, seg: 14, finish: "planks" });
  kit.column(x, y + tall * 0.75, z, r, tall / 2, colour, { top: r * 0.84, seg: 14, finish: "planks" });
  for (const v of [0.12, 0.5, 0.88])
    kit.column(x, y + tall * v, z, r * (v === 0.5 ? 1.02 : 0.93), tall * 0.05, iron, {
      seg: 14,
      finish: "steel",
    });
}
// Loudspeakers, `rows` high, each with a large cone and a small one.
export function speakers(kit, x, z, wide, rows, cone, y = deck) {
  const tall = wide * 1.12;
  for (let i = 0; i < rows; i++) {
    const mid = y + tall * (i + 0.5);
    kit.box(x, mid, z, wide, tall - 0.03, 0.6, 0x171d28);
    for (const [dy, r] of [
      [-0.16, 0.34],
      [0.31, 0.15],
    ]) {
      kit.column(x, mid + dy * tall, z + 0.3, wide * r, 0.05, iron, { pitch: PI / 2, seg: 18 });
      kit.column(x, mid + dy * tall, z + 0.33, wide * r * 0.82, 0.04, cone, {
        pitch: PI / 2,
        seg: 18,
        top: wide * r * 0.3,
        glow: 0.4,
      });
    }
  }
}
// A bare tree in one plane.
export function tree(kit, x, z, tall, colour = bark, seed = 1, most = tall) {
  let n = seed * 17;
  // `most` is how far its branches may reach to either side.
  const slim = min(1, most / (tall * 0.78));
  const grow = (from, angle, long, thick, left) => {
    const to = [
      from[0] + sin(angle) * long * slim,
      from[1] + cos(angle) * long,
      z + (vary(++n) - 0.5) * 0.12 * left,
    ];
    kit.beam(from, to, thick, colour, { seg: 6 });
    if (!left) return;
    for (const d of left > 2 ? [-1, 1, 0.2] : [-1, 1])
      grow(
        to,
        angle + d * (0.34 + 0.4 * vary(++n)),
        long * (0.62 + 0.18 * vary(++n)),
        thick * 0.62,
        left - 1,
      );
  };
  grow([x, deck - 0.05, z], 0.12 * (vary(seed, 3) - 0.5), tall * 0.4, tall * 0.075, 3);
}
// A steel girder from one point to another, seen from the side.
export function girder(kit, [ax, ay], [bx, by], z, size, colour, o = {}) {
  const long = hypot(bx - ax, by - ay) || 1,
    [nx, ny] = [(-(by - ay) / long) * size * 0.5, ((bx - ax) / long) * size * 0.5];
  const more = { finish: "steel", ...o };
  for (const d of [-1, 1])
    kit.beam([ax + d * nx, ay + d * ny, z], [bx + d * nx, by + d * ny, z], size * 0.24, colour, more);
  kit.plate(
    [
      [ax + nx, ay + ny],
      [bx + nx, by + ny],
      [bx - nx, by - ny],
      [ax - nx, ay - ny],
    ],
    z,
    size * 0.14,
    tone(colour, 0.7),
    more,
  );
}
// A chain that sags between two points.
export function chain(kit, from, to, sag, size, colour = 0x8d99a8) {
  const at = (t) => [
    mix(from[0], to[0], t),
    mix(from[1], to[1], t) - 4 * sag * t * (1 - t),
    mix(from[2], to[2], t),
  ];
  const long = hypot(to[0] - from[0], to[1] - from[1]) + 1.6 * sag,
    count = max(2, round(long / (size * 1.25)));
  for (let i = 0; i < count; i++) {
    const a = at(i / count),
      b = at((i + 1) / count),
      way = atan2(b[1] - a[1], b[0] - a[0]);
    kit.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2], size * 0.4, size * 0.2, colour, {
      roll: way - PI / 2,
      tall: 1.9,
      yaw: i % 2 ? 1.1 : 0,
      seg: 12,
      sides: 5,
      finish: "steel",
      glow: 0.12,
    });
  }
}
// A toothed wheel about the origin, for turning.
export function gear(kit, r, teeth, colour, z = 0, depth = 0.22) {
  const holes = Array.from({ length: 5 }, (_, k) => {
    const a = (72 * k * PI) / 180;
    return Array.from({ length: 12 }, (_, i) => [
      cos(a) * r * 0.52 + cos((i * PI) / 6) * r * 0.17,
      sin(a) * r * 0.52 + sin((i * PI) / 6) * r * 0.17,
    ]);
  });
  kit.plate(cog(0, 0, r, teeth, 0.16), z, depth, colour, { finish: "steel", holes, glow: 0.12 });
  kit.column(0, 0, z + depth * 0.6, r * 0.2, depth * 0.7, tone(colour, 1.3), { pitch: PI / 2, seg: 14 });
}
// A row of waves cut from sheet across one side of the stage.
export function sea(
  kit,
  from,
  to,
  y,
  z,
  colour,
  { tall = 0.32, long = 1.1, shift = 0, foot = deck, glow = 0.35 } = {},
) {
  const [low, high] = [min(from, to), max(from, to)],
    count = max(4, round((high - low) / 0.14));
  const top = Array.from({ length: count + 1 }, (_, i) => {
    const x = mix(low, high, i / count),
      s = (((x / long + shift) % 1) + 1) % 1;
    // Each wave climbs slowly and falls away sharply.
    return [
      x,
      y + tall * (s < 0.7 ? sin((s / 0.7) * PI * 0.5) ** 2 : cos(((s - 0.7) / 0.3) * PI * 0.5) ** 2),
    ];
  });
  kit.plate([[low, foot], ...top, [high, foot]], z, 0.07, colour, { glow });
}
// A paper lantern on a cord from `roof`.
export function lantern(kit, x, y, z, r, colour, trim = gold, roof = 0) {
  if (roof) kit.beam([x, y + r, z], [x, roof, z], 0.02, 0x2a2018);
  kit.ball(x, y, z, r, colour, { seg: 14, rows: 8, tall: 0.86, glow: 0.8 });
  for (const e of [-1, 1])
    kit.column(x, y + e * r * 0.84, z, r * 0.42, r * 0.16, trim, { seg: 12, glow: 0.3 });
  kit.beam([x, y - r * 0.9, z], [x, y - r * 1.7, z], r * 0.14, trim, { glow: 0.3 });
}
export function palm(kit, x, z, tall, lean = 0.1) {
  const at = (t) => [x + lean * tall * t * t, deck + tall * t, z];
  for (let k = 0; k < 6; k++)
    kit.beam(at(k / 6), at((k + 1) / 6), mix(0.24, 0.15, k / 6), wood, { seg: 8, finish: "planks" });
  const [tx, ty] = at(1);
  for (let k = 0; k < 9; k++) {
    const a = mix(-0.35, PI + 0.35, k / 8),
      long = tall * 0.34;
    kit.plate(
      curve(pts("0 .05, .4 .22, .8 .12, 1 -.2, .78 -.02, .4 .04, 0 -.05")).map(([px, py]) => {
        const flip = cos(a) < 0 ? -1 : 1,
          lift = sin(a);
        return [flip * px * long * (0.45 + 0.6 * Math.abs(cos(a))), (py + px * (lift - 0.25) * 0.7) * long];
      }),
      z + (k % 2 ? 0.08 : -0.05),
      0.05,
      k % 2 ? 0x2f8a4a : 0x24703c,
      { x: tx, y: ty, glow: 0.2 },
    );
  }
}
// A flag flying from a pole.
export function flag(
  kit,
  x,
  z,
  tall,
  colour,
  { wide = 1, high = 0.6, d = 1, y = deck, pole = 0xb8c2ce } = {},
) {
  kit.beam([x, y, z], [x, y + tall, z], 0.06, pole, { seg: 8, finish: "steel" });
  const n = 10,
    edge = (up) =>
      Array.from({ length: n + 1 }, (_, i) => [d * wide * (i / n), up + 0.09 * sin((i / n) * 6) * (i / n)]);
  kit.plate([...edge(0), ...edge(-high).reverse()], z, 0.03, colour, { x, y: y + tall - 0.04, glow: 0.35 });
}
export function cloud(kit, x, y, z, size, colour, o = {}) {
  const shape = curve(
    pts("-1 -.18, -1.02 .1, -.72 .26, -.52 .55, -.1 .56, .14 .4, .44 .48, .7 .22, 1 .16, 1.02 -.16"),
  ).map(([u, v]) => [u * size, v * size]);
  kit.plate(shape, z, 0.14, colour, { x, y, glow: 0.3, ...o });
}
export const zap = (kit, x, y, z, size, colour, { roll = 0, depth = 0.1, glow = 0.95 } = {}) =>
  kit.plate(bolt(0, 0, size, (roll * 180) / PI), z, depth, colour, { x, y, glow });
export const spark = (kit, x, y, z, r, colour, points = 5, o = {}) =>
  kit.plate(star(0, 0, r, r * 0.42, points), z, 0.06, colour, { x, y, glow: 0.95, ...o });
// A round building top with a spire.
export function dome(kit, x, y, z, r, colour, o = {}) {
  kit.ball(x, y + r * 0.5, z, r, colour, { seg: 18, rows: 10, tall: 1.12, glow: 0.3, ...o });
  kit.column(x, y + r * 1.9, z, r * 0.1, r * 0.75, tone(colour, 1.3), { top: 0.01, seg: 8, glow: 0.4 });
}
// A length of glowing tube. Every fifth of the ways it can change is slow.
export const tube = (kit, from, to, thick, colour, glow = 1) =>
  kit.beam(from, to, thick, colour, { finish: "tube", seg: 7, glow, tinted: 0 });
export const hoop = (kit, x, y, z, r, thick, colour, o = {}) =>
  kit.arc(x, y, z, r, thick, colour, {
    finish: "tube",
    tinted: 0,
    glow: 1,
    seg: max(20, round(r * 18)),
    ...o,
  });
// Letters are never used on a stage: a painted line of bulbs does the same.
export const bulbs = (kit, x, y, z, w, h, colour = 0xffd27a) =>
  kit.box(x, y, z, w, h, 0.09, colour, { finish: "bulbs" });
export { bolt, curve, flame, move, pts, star, stroke };
