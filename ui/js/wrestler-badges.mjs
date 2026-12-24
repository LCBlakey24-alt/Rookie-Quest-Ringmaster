// Logos for the wrestlers themselves, for their gear and their screens. All of
// them were drawn for the game from plain shapes. A wrestler wears one with
// their initials or name, in their own colours.
const tau = 2 * Math.PI;

// Each is a list of shapes in a 100 by 100 box, painted in order in one flat
// colour. A shape that starts with "~" is cut out of the ones before it. One
// that starts with "+" is in the wearer's other colour.
const f = (v) => +v.toFixed(2);
const poly = (...points) => "M" + points.map(([x, y]) => f(x) + " " + f(y)).join("L") + "Z";
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const polar = (angle, r, x = 50, y = 50) => [x + Math.sin(angle) * r, y - Math.cos(angle) * r];
const around = (n, draw) => Array.from({ length: n }, (_, i) => draw((i / n) * tau, i));
const star = (x, y, outer, inner, points, turn = 0) =>
  poly(...around(points * 2, (angle, i) => polar(angle + turn, i % 2 ? inner : outer, x, y)));
// The same shape on both sides of the middle.
const pair = (points) => [poly(...points), poly(...points.map(([x, y]) => [100 - x, y]))];
const turned = (points, angle, x = 50, y = 50) =>
  poly(
    ...points.map(([px, py]) => {
      const [dx, dy] = [px - x, py - y];
      return [
        x + dx * Math.cos(angle) - dy * Math.sin(angle),
        y + dx * Math.sin(angle) + dy * Math.cos(angle),
      ];
    }),
  );

// A bar with round ends, and a link of chain made from two of them.
const stadium = (x, y, half, r) =>
  around(28, (angle) => {
    const [px, py] = polar(angle, r, x, y);
    return [px + Math.sign(px - x || 1) * half, py];
  });
const link = (x, y) =>
  turned(stadium(x, y, 10, 17), -Math.PI / 4, x, y) +
  turned(stadium(x, y, 9, 8.5).reverse(), -Math.PI / 4, x, y);
// A body of changing width along a line.
function ribbon(line, half, n = 60) {
  const edge = (side) => (_, i) => {
    const t = i / n,
      [x, y] = line(t),
      [ax, ay] = line(t - 0.004),
      [bx, by] = line(t + 0.004),
      far = (side * half(t)) / Math.hypot(bx - ax, by - ay);
    return [x - (by - ay) * far, y + (bx - ax) * far];
  };
  const one = Array.from({ length: n + 1 }, edge(1)),
    two = Array.from({ length: n + 1 }, edge(-1));
  return poly(...one, ...two.reverse());
}

const shield = "M50 6L88 16V48C88 70 72 86 50 95C28 86 12 70 12 48V16Z";
const blade = [
  [47, 4],
  [53, 4],
  [55, 62],
  [66, 62],
  [66, 69],
  [54, 69],
  [54, 90],
  [50, 96],
  [46, 90],
  [46, 69],
  [34, 69],
  [34, 62],
  [45, 62],
];

export const badges = {
  bolt: ["M60 3L20 56H45L34 97L82 38H55Z"],
  crown: ["M10 30L30 52L50 16L70 52L90 30L82 78H18Z", "M18 83H82V92H18Z", "+" + disc(50, 66, 6)],
  wings: [
    ...pair([
      [47, 40],
      [36, 26],
      [4, 18],
      [12, 34],
      [8, 35],
      [18, 48],
      [15, 50],
      [27, 60],
      [25, 63],
      [42, 72],
      [47, 66],
    ]),
    "+M50 26L58 50L50 84L42 50Z",
  ],
  claws: [
    "M24 6C34 34 34 62 14 96C22 62 22 36 24 6Z",
    "M46 4C56 34 54 66 36 98C42 64 42 36 46 4Z",
    "M68 4C80 34 76 68 58 98C64 66 64 36 68 4Z",
    "M88 10C98 36 94 62 80 86C84 60 86 36 88 10Z",
  ],
  flame: [
    "M52 3C58 22 82 34 82 64C82 84 68 97 50 97C32 97 18 84 18 64C18 48 28 40 32 24C40 30 42 38 42 44C50 34 54 20 52 3Z",
    "+M51 48C54 58 66 62 66 76C66 86 59 92 50 92C41 92 34 86 34 76C34 66 44 62 51 48Z",
  ],
  skull: [
    "M50 6C74 6 88 22 88 44C88 58 82 66 74 71V86H60V94H40V86H26V71C18 66 12 58 12 44C12 22 26 6 50 6Z",
    "~M22 44C22 34 44 34 44 46C44 58 26 60 22 44Z",
    "~M78 44C78 34 56 34 56 46C56 58 74 60 78 44Z",
    "~M50 56L56 68H44Z",
    "~M46 78H48V94H46Z",
    "~M52 78H54V94H52Z",
  ],
  wolf: [
    "M8 6L34 24H66L92 6L88 52L66 78L50 96L34 78L12 52Z",
    "~M24 44L44 52L40 58L27 54Z",
    "~M76 44L56 52L60 58L73 54Z",
    "~M43 78H57L50 87Z",
  ],
  eagle: [
    "M4 28C24 20 34 26 42 36C44 22 58 16 70 24L80 34L66 34C62 40 62 44 66 50C80 46 90 36 97 22C98 54 82 70 64 72L74 92L54 80L50 96L44 78L26 88L36 70C16 66 6 50 4 28Z",
    "~" + disc(61, 28, 3),
  ],
  spade: ["M50 4C62 26 90 38 90 62C90 78 70 84 56 72L64 96H36L44 72C30 84 10 78 10 62C10 38 38 26 50 4Z"],
  heart: [
    "M50 92C20 70 6 54 6 34C6 10 38 4 50 26C62 4 94 10 94 34C94 54 80 70 50 92Z",
    "~M50 36A9 9 0 0 1 56 52L60 70H40L44 52A9 9 0 0 1 50 36Z",
  ],
  anchor: [
    "M44 26H56V34H70V44H56V82C68 80 78 72 80 60L72 62L84 42L96 60H88C86 82 70 96 50 96C30 96 14 82 12 60H4L16 42L28 62L20 60C22 72 32 80 44 82V44H30V34H44Z",
    disc(50, 16, 12),
    "~" + disc(50, 16, 5.5),
  ],
  blades: [turned(blade, 0.72), turned(blade, -0.72)],
  sun: [star(50, 50, 48, 29, 14), "~" + disc(50, 50, 24), disc(50, 50, 19)],
  moon: [
    "M64 5A46 46 0 1 0 95 66A38 38 0 1 1 64 5Z",
    star(71, 30, 14, 3.6, 4),
    star(86, 51, 8, 2.2, 4),
    star(60, 52, 6, 1.8, 4),
  ],
  star: [star(50, 53, 48, 19, 5), "+" + star(50, 53, 24, 9.6, 5)],
  stars: [star(50, 30, 27, 11, 5), star(24, 74, 20, 8, 5), star(76, 74, 20, 8, 5)],
  target: [
    disc(50, 50, 46),
    "~" + disc(50, 50, 36),
    disc(50, 50, 25),
    "~" + disc(50, 50, 13),
    disc(50, 50, 7),
  ],
  mountain: ["M3 86L36 20L52 50L64 32L97 86Z", "~M36 20L45 37L37 45L30 38L26 41Z"],
  wave: [
    "M4 74C10 30 40 10 70 16C92 21 98 42 86 56C86 40 70 34 60 42C50 50 56 68 74 70C82 71 90 70 97 66V94H4Z",
  ],
  serpent: [
    ribbon(
      (t) => [50 + (13 + 17 * (1 - t)) * Math.sin(4.1 * Math.PI * t + 0.25), 93 - 68 * t],
      (t) => 7.2 * Math.min(1, 0.12 + 1.9 * t) * (1 - 0.18 * t),
    ),
    "M58 32C46 32 43 22 47 14C50 8 55 5 62 5C74 5 86 12 92 20C86 28 72 33 58 32Z",
    "~M66 12L76 15L68 18Z",
    "+M88 19L97 14L95 20L99 25L88 22Z",
  ],
  spider: [
    disc(50, 62, 17),
    disc(50, 38, 10),
    ...[
      [40, 40, 20, 24, 24, 4],
      [38, 46, 10, 42, 4, 24],
      [36, 58, 12, 62, 4, 82],
      [38, 68, 22, 80, 24, 97],
    ].flatMap(([a, b, c, d, e, g]) =>
      pair([
        [a, b - 3],
        [c, d - 3],
        [e, g],
        [c + 5, d + 3],
        [a, b + 4],
      ]),
    ),
  ],
  hammer: ["M18 10H72L84 24L72 40H18Z", "M42 40H56V96H42Z", "~M26 18H32V32H26Z"],
  fist: [
    "M20 34C20 26 32 26 32 34V26C32 17 46 17 46 26V24C46 15 60 15 60 24V28C60 20 74 20 74 30V36C82 32 88 38 86 46L80 72C78 78 72 80 72 80V96H32V80C24 76 20 68 20 60Z",
    "~M32 34H34.500V48H32Z",
    "~M46 26H48.500V46H46Z",
    "~M60 28H62.500V46H60Z",
    "~M42 56H72V60H42Z",
  ],
  diamond: ["M26 12H74L97 38L50 95L3 38Z", "~M30 38L50 78L70 38Z", "+M37 42L50 68L63 42Z"],
  rose: [
    disc(50, 34, 28),
    "~M50 14C62 14 68 26 62 34C58 42 44 42 42 34C40 28 48 24 52 30L48 32C54 40 62 28 52 22C40 16 30 28 36 40L32 42C24 28 36 14 50 14Z",
    "M47 60H53V97H47Z",
    "M53 80C60 64 78 62 88 66C82 80 68 86 53 84Z",
    "M47 90C40 76 24 72 12 76C20 90 34 95 47 94Z",
  ],
  phoenix: [
    "M50 4C56 14 56 22 52 28C62 28 74 18 96 14C94 26 90 32 84 36L92 38C86 46 78 50 70 52L78 56C70 62 62 62 58 62C60 76 66 86 78 96C62 94 54 86 50 78C46 86 38 94 22 96C34 86 40 76 42 62C38 62 30 62 22 56L30 52C22 50 14 46 8 38L16 36C10 32 6 26 4 14C26 18 38 28 48 28C42 20 46 12 50 4Z",
  ],
  mask: [
    "M50 6C76 6 88 24 88 46C88 72 70 96 50 96C30 96 12 72 12 46C12 24 24 6 50 6Z",
    "~M20 46C28 34 42 40 46 52C36 60 24 58 20 46Z",
    "~M80 46C72 34 58 40 54 52C64 60 76 58 80 46Z",
    "~M36 74C44 70 56 70 64 74C58 84 42 84 36 74Z",
    "+M50 10L58 34L50 44L42 34Z",
  ],
  eye: [
    "M2 50C20 20 80 20 98 50C80 80 20 80 2 50Z",
    "~" + disc(50, 50, 21),
    disc(50, 50, 16),
    "~M50 36L54 50L50 64L46 50Z",
  ],
  tower: [
    "M20 6H32V18H44V6H56V18H68V6H80V32L70 42V78L82 88V96H18V88L30 78V42L20 32Z",
    "~M42 96V74A8 8 0 0 1 58 74V96Z",
  ],
  hourglass: [
    "M16 4H84V14H76C76 34 62 42 56 50C62 58 76 66 76 86H84V96H16V86H24C24 66 38 58 44 50C38 42 24 34 24 14H16Z",
    "~M34 20H66C64 30 56 36 50 42C44 36 36 30 34 20Z",
  ],
  chain: [
    link(24, 74),
    link(76, 26),
    "~" + turned(stadium(50, 50, 13, 12), -Math.PI / 4),
    "+" + turned(stadium(50, 50, 14, 7.5), -Math.PI / 4),
  ],
  raven: [
    "M96 28L76 24C70 12 52 10 44 24C36 38 24 48 4 56L18 60L8 72L26 72L20 88L46 78L54 96L62 78C76 68 78 48 78 38Z",
    "~" + disc(65, 26, 3.6),
  ],
  shark: [
    "M3 66C26 60 34 32 58 6C58 30 64 52 97 66C70 70 30 70 3 66Z",
    "M12 78C36 84 64 84 88 78C70 94 30 94 12 78Z",
  ],
  gem: [star(50, 50, 48, 15, 4), "+" + star(50, 50, 23, 9, 4, Math.PI / 4)],
  horseshoe: [
    "M50 5C80 5 92 30 88 54C86 70 78 84 74 95H56C62 80 72 66 72 48C72 32 64 22 50 22C36 22 28 32 28 48C28 66 38 80 44 95H26C22 84 14 70 12 54C8 30 20 5 50 5Z",
    ...[
      [21, 40],
      [27, 22],
      [73, 22],
      [79, 40],
      [23, 60],
      [77, 60],
    ].map(([x, y]) => "~" + disc(x, y, 3)),
  ],
  crest: [
    shield,
    "~M50 14L80 22V48C80 65 68 78 50 86C32 78 20 65 20 48V22Z",
    "+M50 24L58 44H76L61 56L67 74L50 63L33 74L39 56L24 44H42Z",
  ],
};
export const badgeNames = Object.keys(badges);

// `other` is for the parts in the second colour. Without it they are cut out.
export function badge(c, id, x, y, size, ink, other) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 100, size / 100);
  for (const shape of badges[id] ?? []) {
    const cut = shape[0] === "~" || (shape[0] === "+" && !other);
    c.fillStyle = shape[0] === "+" && other ? other : ink;
    c.globalCompositeOperation = cut ? "destination-out" : "source-over";
    c.fill(new Path2D(/^[~+]/.test(shape) ? shape.slice(1) : shape), "evenodd");
  }
  c.restore();
}

// An outline round the whole of it, drawn first, so that it reads on any cloth.
export function badgeRim(c, id, x, y, size, colour, wide) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 100, size / 100);
  c.strokeStyle = c.fillStyle = colour;
  c.lineJoin = "round";
  c.lineWidth = (200 * wide) / size;
  for (const shape of badges[id] ?? [])
    if (!/^[~+]/.test(shape)) {
      const p = new Path2D(shape);
      c.stroke(p);
      c.fill(p);
    }
  c.restore();
}
