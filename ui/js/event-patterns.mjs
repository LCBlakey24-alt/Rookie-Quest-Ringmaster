// The patterns behind the pay-per-views, one for each kind of theme: cogs for a
// clock, chain links for a padlock, rain for a storm. They work as the companies'
// own do (show-patterns.mjs): each fills a box with one repeating shape in two
// inks, and drifts a little as the time `s` goes on. `u` is the size of a repeat.
const { sin, cos, PI, ceil, floor, max, min } = Math;
const tau = 2 * PI;

const vary = (i, k = 1) => {
  const n = sin(i * 12.9898 * k + k * 78.233) * 43758.5453;
  return n - floor(n);
};
const wrap = (i, n) => ((i % n) + n) % n;
const mixed = (a, b, share) => a + (b - a) * share;
// Every cell of a grid that covers the box. Every other row starts half a cell
// along, unless `straight`.
function cells(w, h, across, down, draw, { x = 0, y = 0, straight = false } = {}) {
  const dx = wrap(x, across),
    rows = floor(y / down),
    dy = wrap(y, down);
  for (let j = -2; j <= ceil(h / down) + 1; j++) {
    const row = j - rows,
      odd = !straight && wrap(row, 2) ? across / 2 : 0;
    for (let i = -2; i <= ceil(w / across) + 1; i++) draw(i * across + dx + odd, j * down + dy, i, row);
  }
}
const shape = (c, points) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
};
const fill = (c, ink, points) => {
  c.fillStyle = ink;
  shape(c, points);
  c.fill();
};
const disc = (c, ink, x, y, r) => {
  c.fillStyle = ink;
  c.beginPath();
  c.arc(x, y, max(0.1, r), 0, tau);
  c.fill();
};
const hoop = (c, ink, x, y, r, wide, from = 0, to = tau) => {
  c.strokeStyle = ink;
  c.lineWidth = wide;
  c.beginPath();
  c.arc(x, y, max(0.1, r), from, to);
  c.stroke();
};
const line = (c, ink, wide, points) => {
  c.strokeStyle = ink;
  c.lineWidth = wide;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
};
const box = (c, ink, x, y, w, h) => {
  c.fillStyle = ink;
  c.fillRect(x, y, w, h);
};
const round = (c, x, y, w, h, r) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};

export const eventPatterns = {
  // Rings spreading from the middle, as from a blow or a stone in water.
  rings(c, w, h, { one, two, u, s }) {
    const gap = u * 0.46,
      far = Math.hypot(w, h) / 2 + gap;
    for (let k = 0; k * gap < far + gap; k++) {
      const r = k * gap + wrap(s * u * 0.06, gap);
      hoop(c, k % 3 === 1 ? two : one, w / 2, h / 2, r, gap * (k % 3 === 1 ? 0.12 : 0.36));
    }
  },
  // Long splinters, all pointing out from the middle.
  shards(c, w, h, { one, two, u, s }) {
    const many = max(18, min(60, floor((w + h) / (u * 0.3)))),
      far = Math.hypot(w, h) * 0.56;
    for (let k = 0; k < many; k++) {
      const a = ((k + 0.7 * vary(k)) / many) * tau,
        half = (0.4 * tau * (0.35 + vary(k, 2))) / many;
      const near = far * (0.28 + 0.34 * vary(k, 3)) + u * 0.05 * sin(0.4 * s + k);
      const at = (turn, r) => [w / 2 + cos(a + turn) * r, h / 2 + sin(a + turn) * r * 0.8];
      fill(c, vary(k, 5) > 0.76 ? two : one, [at(0, near), at(half, far), at(-half * 0.6, far * 1.1)]);
    }
  },
  // Snowflakes of two sizes.
  flakes(c, w, h, { one, two, u, s }) {
    cells(
      w,
      h,
      u * 0.95,
      u * 0.55,
      (x, y, i, j) => {
        const large = wrap(j, 2) === 0,
          r = u * (large ? 0.27 : 0.14),
          ink = large ? one : two;
        for (let k = 0; k < 6; k++) {
          const a = (k * PI) / 3 + 0.05 * s * (large ? 1 : -1),
            at = (d, side = 0) => [x + cos(a) * d - sin(a) * side, y + sin(a) * d + cos(a) * side];
          line(c, ink, r * 0.13, [at(0), at(r)]);
          line(c, ink, r * 0.1, [at(r * 0.86, r * 0.27), at(r * 0.56), at(r * 0.86, -r * 0.27)]);
        }
      },
      { y: s * u * 0.03 },
    );
  },
  // Tongues of fire along the foot, one row behind another.
  flames(c, w, h, { one, two, u, s }) {
    for (const [ink, tall, wide, seed] of [
      [one, 0.95, 0.62, 1],
      [two, 0.52, 0.44, 2],
    ])
      for (let i = -1; i * u * wide * 0.8 < w + u; i++) {
        const x = i * u * wide * 0.8,
          half = u * wide * 0.5,
          top = h * (1 - tall * (0.55 + 0.45 * vary(i, seed) + 0.06 * sin(0.8 * s + i * 2.3)));
        const sway = half * (0.5 * sin(0.6 * s + i * 1.7) + (vary(i, 4) - 0.5));
        c.fillStyle = ink;
        c.beginPath();
        c.moveTo(x - half, h + 2);
        c.bezierCurveTo(
          x - half * 1.5,
          mixed(h, top, 0.45),
          x + sway - half * 0.2,
          mixed(h, top, 0.6),
          x + sway,
          top,
        );
        c.bezierCurveTo(
          x + sway + half * 0.5,
          mixed(h, top, 0.6),
          x + half * 1.6,
          mixed(h, top, 0.4),
          x + half,
          h + 2,
        );
        c.fill();
      }
  },
  // Chains, hanging side by side.
  links(c, w, h, { one, two, u, s }) {
    const wide = u * 0.2,
      tall = u * 0.4,
      step = tall * 0.72;
    for (let i = -1; i * u * 0.5 < w + u; i++) {
      const x = i * u * 0.5,
        off = wrap((i % 2 ? 1 : -1) * s * u * 0.03, 2 * step);
      for (let j = -3; j * step < h + tall; j++) {
        const y = j * step + off;
        if (wrap(j, 2)) box(c, two, x - wide * 0.13, y, wide * 0.26, tall);
        else {
          c.strokeStyle = one;
          c.lineWidth = wide * 0.28;
          round(c, x - wide / 2, y, wide, tall, wide * 0.5);
          c.stroke();
        }
      }
    }
  },
  // Cogwheels that mesh and turn.
  cogs(c, w, h, { one, two, u, s }) {
    cells(
      w,
      h,
      u * 0.93,
      u * 0.93,
      (x, y, i, j) => {
        const way = wrap(i + j, 2) ? 1 : -1,
          r = u * 0.42,
          teeth = 12,
          ink = way > 0 ? one : two;
        const turn = way * 0.12 * s + (way > 0 ? 0 : PI / teeth);
        const rim = [];
        for (let k = 0; k < teeth; k++)
          for (const [d, far] of [
            [-0.3, 1],
            [-0.17, 1.2],
            [0.17, 1.2],
            [0.3, 1],
          ]) {
            const a = turn + ((k + d) * tau) / teeth;
            rim.push([x + cos(a) * r * far, y + sin(a) * r * far]);
          }
        c.fillStyle = ink;
        shape(c, rim);
        c.moveTo(x + r * 0.62, y);
        c.arc(x, y, r * 0.62, 0, tau);
        c.fill("evenodd");
        for (let k = 0; k < 4; k++) {
          const a = turn + (k * PI) / 2;
          line(c, ink, r * 0.16, [
            [x, y],
            [x + cos(a) * r * 0.66, y + sin(a) * r * 0.66],
          ]);
        }
        disc(c, ink, x, y, r * 0.22);
      },
      { straight: true },
    );
  },
  // A theatre curtain: deep folds, with a fringe along the foot.
  drape(c, w, h, { one, two, u, s }) {
    const fold = u * 0.34;
    for (let x = -fold, i = 0; x < w + fold; x += fold, i++) {
      const wave = fold * 0.12 * sin(0.4 * s + i * 0.8);
      c.fillStyle = one;
      c.beginPath();
      c.moveTo(x + fold * 0.18, 0);
      c.quadraticCurveTo(x + fold * 0.3 + wave, h / 2, x + fold * 0.12, h);
      c.lineTo(x + fold * 0.66, h);
      c.quadraticCurveTo(x + fold * 0.6 + wave, h / 2, x + fold * 0.62, 0);
      c.fill();
    }
    box(c, two, 0, h * 0.86, w, h * 0.035);
    for (let x = 0; x < w; x += fold * 0.3) box(c, two, x, h * 0.9, fold * 0.13, h * 0.1);
  },
  // Strips of film running past.
  film(c, w, h, { one, two, u, s }) {
    const tall = u * 0.62;
    for (let j = 0; j * tall * 1.2 < h + tall; j++) {
      const y = j * tall * 1.2 + tall * 0.1,
        off = wrap((j % 2 ? -1 : 1) * s * u * 0.08, u * 0.6);
      for (const edge of [0, tall * 0.86]) box(c, one, 0, y + edge, w, tall * 0.14);
      for (let x = -u + off; x < w + u; x += u * 0.6) box(c, one, x, y, tall * 0.08, tall);
      for (let x = -u + off; x < w + u; x += u * 0.15)
        for (const edge of [0.045, 0.905]) box(c, two, x, y + tall * edge, u * 0.06, tall * 0.05);
    }
  },
  // The four suits of a pack of cards.
  cards(c, w, h, { one, two, u, s }) {
    const suits = [
      (x, y, r) => {
        disc(c, two, x, y - r * 0.42, r * 0.4);
        for (const d of [-1, 1]) disc(c, two, x + d * r * 0.42, y + r * 0.2, r * 0.4);
        fill(c, two, [
          [x, y - r * 0.1],
          [x + r * 0.26, y + r],
          [x - r * 0.26, y + r],
        ]);
      },
      (x, y, r) =>
        fill(c, one, [
          [x, y - r],
          [x + r * 0.7, y],
          [x, y + r],
          [x - r * 0.7, y],
        ]),
      (x, y, r) => {
        for (const d of [-1, 1]) disc(c, two, x + d * r * 0.4, y + r * 0.12, r * 0.44);
        fill(c, two, [
          [x, y - r],
          [x + r * 0.8, y + r * 0.02],
          [x - r * 0.8, y + r * 0.02],
        ]);
        fill(c, two, [
          [x, y],
          [x + r * 0.26, y + r],
          [x - r * 0.26, y + r],
        ]);
      },
      (x, y, r) => {
        for (const d of [-1, 1]) disc(c, one, x + d * r * 0.4, y - r * 0.34, r * 0.46);
        fill(c, one, [
          [x - r * 0.83, y - r * 0.16],
          [x + r * 0.83, y - r * 0.16],
          [x, y + r],
        ]);
      },
    ];
    cells(w, h, u * 0.62, u * 0.56, (x, y, i, j) => suits[wrap(i + 2 * wrap(j, 2), 4)](x, y, u * 0.18), {
      x: s * u * 0.03,
    });
  },
  // Rows of crowns.
  crowns(c, w, h, { one, two, u, s }) {
    cells(
      w,
      h,
      u,
      u * 0.62,
      (x, y, i, j) => {
        const r = u * (wrap(j, 2) ? 0.15 : 0.26),
          ink = wrap(j, 2) ? two : one;
        fill(
          c,
          ink,
          [
            [-1, 0.4],
            [-1.12, -0.5],
            [-0.52, 0],
            [0, -0.86],
            [0.52, 0],
            [1.12, -0.5],
            [1, 0.4],
          ].map(([a, b]) => [x + a * r, y + b * r]),
        );
        box(c, ink, x - r, y + r * 0.5, 2 * r, r * 0.2);
        for (const [a, b] of [
          [-1.12, -0.62],
          [0, -1],
          [1.12, -0.62],
        ])
          disc(c, ink, x + a * r, y + b * r, r * 0.13);
      },
      { x: s * u * 0.03 },
    );
  },
  // Bolts of lightning.
  bolts(c, w, h, { one, two, u, s }) {
    cells(
      w,
      h,
      u * 0.7,
      u * 0.84,
      (x, y, i, j) => {
        const small = wrap(i + j, 3) === 1,
          r = u * (small ? 0.24 : 0.4);
        fill(
          c,
          small ? two : one,
          [
            [0.24, -1],
            [-0.5, 0.12],
            [-0.06, 0.12],
            [-0.24, 1],
            [0.5, -0.2],
            [0.06, -0.2],
          ].map(([a, b]) => [x + a * r, y + b * r]),
        );
      },
      { x: -s * u * 0.03 },
    );
  },
  // Spirals winding slowly inwards.
  swirls(c, w, h, { one, two, u, s }) {
    c.lineCap = "round";
    cells(w, h, u * 1.02, u * 0.9, (x, y, i, j) => {
      const way = wrap(i + j, 2) ? 1 : -1,
        turn = way * (0.1 * s + vary(i * 7 + j * 3));
      for (const [ink, start] of [
        [one, 0],
        [two, PI],
      ])
        line(
          c,
          ink,
          u * (ink === one ? 0.075 : 0.035),
          Array.from({ length: 30 }, (_, k) => {
            const a = start + turn + way * k * 0.32,
              r = u * 0.48 * (k / 29);
            return [x + cos(a) * r, y + sin(a) * r];
          }),
        );
    });
  },
  // A tiger's stripes, coming in from the top and the bottom.
  stripes(c, w, h, { one, two, u, s }) {
    const gap = u * 0.3;
    for (let i = -1; i * gap < w + 2 * gap; i++)
      for (const up of [0, 1]) {
        const x = i * gap + (up ? gap / 2 : 0) + gap * 0.3 * (vary(i, 2 + up) - 0.5),
          long = h * (0.34 + 0.34 * vary(i, 4 + up)),
          half = gap * 0.3,
          bend = gap * (0.5 + 0.12 * sin(0.4 * s + i));
        const y = (v) => (up ? h - v : v);
        c.fillStyle = wrap(i, 5) === 2 ? two : one;
        c.beginPath();
        c.moveTo(x - half, y(0));
        c.quadraticCurveTo(x - half + bend, y(long * 0.5), x, y(long));
        c.quadraticCurveTo(x + half + bend, y(long * 0.45), x + half, y(0));
        c.fill();
      }
  },
  // Bubbles, large and small.
  bubbles(c, w, h, { one, two, u, s }) {
    cells(
      w,
      h,
      u * 0.42,
      u * 0.42,
      (x, y, i, j) => {
        const n = vary(i * 13 + j * 29),
          r = u * (0.05 + 0.15 * n);
        const mx = x + u * 0.14 * (vary(i + j * 5, 2) - 0.5),
          my = y + u * 0.14 * (vary(i * 3 + j, 3) - 0.5);
        if (n > 0.55) hoop(c, one, mx, my, r, r * 0.26);
        else disc(c, n > 0.25 ? one : two, mx, my, r);
        if (n > 0.55) disc(c, two, mx - r * 0.35, my - r * 0.35, r * 0.2);
      },
      { y: -s * u * 0.04 },
    );
  },
  // Scales, each overlapping the row below.
  scales(c, w, h, { one, two, u, s }) {
    const r = u * 0.25,
      down = r * 0.92;
    for (let j = ceil(h / down) + 1; j >= -1; j--)
      for (let i = -1; i * 2 * r < w + 2 * r; i++) {
        const x = i * 2 * r + (wrap(j, 2) ? r : 0),
          y = j * down;
        const lit = 0.5 + 0.5 * sin(0.35 * s + x / u + y / u);
        hoop(c, one, x, y, r * 0.9, r * (0.12 + 0.16 * lit), 0, PI);
        hoop(c, two, x, y, r * 0.5, r * 0.09, 0.15 * PI, 0.85 * PI);
      }
  },
  // Paper lanterns on strings.
  lanterns(c, w, h, { one, two, u, s }) {
    const step = u * 0.62;
    for (let i = -1; i * step < w + step; i++) {
      const long = h * (0.22 + 0.5 * vary(i, 3)),
        x = i * step + u * 0.03 * sin(0.5 * s + i),
        r = u * 0.2;
      box(c, two, x - u * 0.008, 0, u * 0.016, long);
      c.fillStyle = one;
      c.beginPath();
      c.ellipse(x, long + r * 0.85, r, r * 0.8, 0, 0, tau);
      c.fill();
      for (const [y, tall] of [
        [long - r * 0.02, 0.14],
        [long + r * 1.58, 0.14],
      ])
        box(c, two, x - r * 0.42, y, r * 0.84, r * tall);
      for (const d of [-0.5, 0, 0.5]) box(c, two, x + d * r - r * 0.02, long + r * 0.2, r * 0.045, r * 1.3);
      box(c, two, x - r * 0.05, long + r * 1.7, r * 0.1, r * 0.55);
    }
  },
  // Rain, driven to one side.
  rain(c, w, h, { one, two, u, s }) {
    cells(
      w,
      h,
      u * 0.17,
      u * 0.72,
      (x, y, i, j) => {
        const n = vary(i * 17 + j * 41),
          long = u * (0.22 + 0.36 * n),
          my = y + u * 0.6 * vary(i + 7 * j, 2),
          thick = u * (0.014 + 0.02 * n);
        fill(c, n > 0.72 ? two : one, [
          [x - thick, my],
          [x + thick, my],
          [x - long * 0.26 + thick, my + long],
          [x - long * 0.26 - thick, my + long],
        ]);
      },
      { y: s * u * 0.12, x: -s * u * 0.031 },
    );
  },
  // Dry ground that has split into plates.
  cracks(c, w, h, { one, two, u, s }) {
    const size = u * 0.62;
    const at = (i, j) => [
      (i + (wrap(j, 2) ? 0.5 : 0) + 0.62 * (vary(i * 7 + j * 131) - 0.5)) * size,
      (j + 0.62 * (vary(i * 17 + j * 37, 2) - 0.5)) * size * 0.86,
    ];
    c.lineCap = "round";
    const lit = u * (0.045 + 0.006 * sin(0.6 * s));
    for (let j = -1; j <= ceil(h / (size * 0.86)) + 1; j++)
      for (let i = -2; i <= ceil(w / size) + 1; i++) {
        const odd = wrap(j, 2),
          n = vary(i * 31 + j * 57, 3);
        if (n > 0.2) line(c, one, lit * (0.6 + n), [at(i, j), at(i + 1, j)]);
        if (n < 0.86) line(c, one, lit * (0.5 + n), [at(i, j), at(i + odd, j + 1)]);
        if (n > 0.6) line(c, two, lit * 0.6, [at(i, j), at(i + odd - 1, j + 1)]);
      }
  },
  // The lines and numbers of a playing field.
  yards(c, w, h, { one, two, u, s }) {
    const gap = u * 0.9,
      off = wrap(s * u * 0.03, 2 * gap);
    for (let i = -2; i * gap < w + gap; i++) {
      const x = i * gap + off;
      if (wrap(i, 2)) box(c, one, x - gap / 2, 0, gap, h);
      box(c, two, x - gap / 2 - u * 0.02, 0, u * 0.04, h);
      for (let k = 1; k < 5; k++)
        for (const y of [h * 0.04, h * 0.9])
          box(c, two, x - gap / 2 + (k * gap) / 5 - u * 0.008, y, u * 0.016, h * 0.06);
    }
  },
  // Strings of beads, large and small by turns.
  beads(c, w, h, { one, two, u, s }) {
    const gap = u * 0.29;
    for (let j = 0; j * gap < h + gap; j++) {
      const y = j * gap + gap * 0.4,
        off = wrap((j % 2 ? 1 : -1) * s * u * 0.03, gap * 2);
      for (let i = -2; i * gap < w + 2 * gap; i++) {
        const x = i * gap + off,
          large = wrap(i + j, 2) === 0;
        disc(c, large ? one : two, x, y, gap * (large ? 0.4 : 0.22));
      }
    }
  },
  // Feathers, laid like the inside of a wing.
  feathers(c, w, h, { one, two, u, s }) {
    const wide = u * 0.3,
      tall = u * 0.62;
    for (let j = ceil(h / (tall * 0.55)) + 1; j >= -1; j--)
      for (let i = -2; i * wide < w + 2 * wide; i++) {
        const x = i * wide + (wrap(j, 2) ? wide / 2 : 0) + u * 0.012 * sin(0.4 * s + i + j),
          y = j * tall * 0.55 - tall * 0.3;
        c.fillStyle = wrap(j, 3) === 1 ? two : one;
        c.beginPath();
        c.moveTo(x - wide * 0.4, y);
        c.bezierCurveTo(x - wide * 0.44, y + tall * 0.7, x - wide * 0.2, y + tall * 0.94, x, y + tall);
        c.bezierCurveTo(x + wide * 0.2, y + tall * 0.94, x + wide * 0.44, y + tall * 0.7, x + wide * 0.4, y);
        c.fill();
      }
  },
};
