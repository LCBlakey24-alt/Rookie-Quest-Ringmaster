// The patterns that tell one company's shows from another's. Each fills a box on
// a 2D canvas with one repeating shape, in up to two inks, at any size. They are
// all drawn from plain shapes, and drift a little as the time `s` goes on, so the
// same moment is always the same picture.
//
// `u` is the size of one repeat in pixels.
import { eventPatterns } from "./event-patterns.mjs";

const tau = 2 * Math.PI;
const { sin, cos, PI, ceil, floor } = Math;

const shape = (c, points) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
};
const disc = (c, x, y, r) => {
  c.beginPath();
  c.arc(x, y, Math.max(0.1, r), 0, tau);
};
// The same scatter every time.
const vary = (i, k = 1) => {
  const n = sin(i * 12.9898 * k + k * 78.233) * 43758.5453;
  return n - floor(n);
};
// Every cell of a grid that covers the box, a little beyond its edges.
function cells(w, h, across, down, draw, shift = 0) {
  const move = ((shift % across) + across) % across;
  for (let j = -1; j <= ceil(h / down); j++)
    for (let i = -2; i <= ceil(w / across) + 1; i++) draw(i * across + move, j * down, i, j);
}
const wrap = (i, n) => ((i % n) + n) % n;

export const patterns = {
  // Fine upright stripes, in pairs. For a company with no pattern of its own.
  pinstripe(c, w, h, { one, two, u, s }) {
    const gap = u * 0.42;
    for (let x = -gap + ((s * u * 0.04) % gap); x < w + gap; x += gap) {
      c.fillStyle = one;
      c.fillRect(x, 0, gap * 0.16, h);
      c.fillStyle = two;
      c.fillRect(x + gap * 0.28, 0, gap * 0.05, h);
    }
  },
  // Rows of five-pointed stars.
  stars(c, w, h, { one, two, u, s }) {
    cells(
      w,
      h,
      u,
      u * 0.62,
      (x, y, i, j) => {
        const odd = wrap(j, 2),
          r = u * (odd ? 0.17 : 0.27);
        shape(
          c,
          Array.from({ length: 10 }, (_, k) => {
            const a = (k * PI) / 5,
              d = k % 2 ? r * 0.42 : r;
            return [x + u * (odd ? 0.5 : 0) + sin(a) * d, y + u * 0.3 - cos(a) * d];
          }),
        );
        c.fillStyle = odd ? two : one;
        c.fill();
      },
      s * u * 0.05,
    );
  },
  // Broken ice: facets that catch the light differently.
  ice(c, w, h, { one, two, u, s }) {
    const at = (i, j) => [
      (i + 0.7 * (vary(i * 7 + j * 131) - 0.5)) * u + (j % 2 ? u / 2 : 0),
      (j + 0.6 * (vary(i * 17 + j * 37, 2) - 0.5)) * u * 0.8,
    ];
    const was = c.globalAlpha;
    for (let j = -1; j <= ceil(h / (u * 0.8)) + 1; j++)
      for (let i = -2; i <= ceil(w / u) + 1; i++)
        for (const half of [0, 1]) {
          const odd = wrap(j, 2);
          const three = half
            ? [at(i, j), at(i + 1, j), at(i + odd, j + 1)]
            : [at(i, j), at(i + odd, j + 1), at(i + odd - 1, j + 1)];
          const n = vary(i * 31 + j * 57 + half * 11, 3);
          c.globalAlpha = was * (0.25 + 0.75 * n * (0.85 + 0.15 * sin(0.5 * s + n * 20)));
          c.fillStyle = n > 0.82 ? two : one;
          shape(c, three);
          c.fill();
        }
    c.globalAlpha = was;
  },
  // Zigzag bands, like a woven blanket.
  zigzag(c, w, h, { one, two, u, s }) {
    const step = u * 0.5,
      off = (s * u * 0.05) % u;
    c.lineJoin = "miter";
    for (let row = -1, y = -step; y < h + u; y += step * 0.62, row++) {
      const thin = wrap(row, 3) === 1;
      c.strokeStyle = wrap(row, 3) === 2 ? two : one;
      c.lineWidth = u * (thin ? 0.05 : 0.15);
      c.beginPath();
      for (let k = -2; k * step < w + 2 * u; k++) c.lineTo(k * step + off, y + (k % 2 ? step * 0.45 : 0));
      c.stroke();
    }
  },
  // Broad rolling waves, one colour laid over the other.
  waves(c, w, h, { one, two, u, s }) {
    const band = u * 0.52;
    for (let row = -1; row * band < h + band; row++) {
      c.fillStyle = row % 2 ? two : one;
      const y = (x, lift) =>
        row * band + lift + u * 0.17 * sin((x / u) * tau * 0.62 + (row % 2 ? 1.6 : 0) + 0.25 * s);
      c.beginPath();
      for (let x = -4; x <= w + 8; x += u * 0.06) c.lineTo(x, y(x, 0));
      for (let x = w + 8; x >= -4; x -= u * 0.06) c.lineTo(x, y(x, band * 0.46));
      c.closePath();
      c.fill();
    }
  },
  // A row of suns with short and long rays.
  suns(c, w, h, { one, two, u, s }) {
    cells(w, h, u * 1.15, u * 1.02, (x, y, i, j) => {
      const mx = x + (wrap(j, 2) ? u * 0.575 : 0),
        my = y + u * 0.5;
      c.fillStyle = two;
      disc(c, mx, my, u * 0.15);
      c.fill();
      c.fillStyle = one;
      for (let k = 0; k < 16; k++) {
        const a = (k * tau) / 16 + 0.05 * s,
          far = k % 2 ? 0.33 : 0.46;
        shape(c, [
          [mx + cos(a - 0.1) * u * 0.2, my + sin(a - 0.1) * u * 0.2],
          [mx + cos(a) * u * far, my + sin(a) * u * far],
          [mx + cos(a + 0.1) * u * 0.2, my + sin(a + 0.1) * u * 0.2],
        ]);
        c.fill();
      }
    });
  },
  // Tall diamonds in two tones with a fine line crossing them.
  harlequin(c, w, h, { one, two, u, s }) {
    const a = u * 0.5,
      b = u * 0.86,
      off = (s * u * 0.03) % (2 * a);
    cells(w, h, 2 * a, b, (x, y, i, j) => {
      for (const half of [0, 1]) {
        const mx = x + off + a * half,
          my = y + (b / 2) * half + b / 2;
        c.fillStyle = half ? two : one;
        if (half && wrap(i + j, 2)) continue;
        shape(c, [
          [mx, my - b / 2],
          [mx + a / 2 + a * 0.02, my],
          [mx, my + b / 2],
          [mx - a / 2 - a * 0.02, my],
        ]);
        c.fill();
      }
    });
    c.strokeStyle = two;
    c.lineWidth = Math.max(1, u * 0.012);
    c.beginPath();
    for (let x = -2 * a - h; x < w + 2 * a + h; x += 2 * a) {
      c.moveTo(x + off + a / 2, 0);
      c.lineTo(x + off + a / 2 + (h * a) / b, h);
      c.moveTo(x + off + a / 2, 0);
      c.lineTo(x + off + a / 2 - (h * a) / b, h);
    }
    c.stroke();
  },
  // Riveted steel plates with a warning band along the bottom.
  hazard(c, w, h, { one, two, u, s }) {
    const plate = u * 1.6,
      band = Math.min(h * 0.3, u * 0.42);
    c.fillStyle = two;
    for (let x = plate * 0.5; x < w + plate; x += plate) {
      c.fillRect(x, 0, u * 0.025, h - band);
      for (let y = u * 0.12; y < h - band; y += u * 0.3)
        for (const d of [-0.09, 0.115]) (disc(c, x + u * d, y, u * 0.024), c.fill());
    }
    c.fillStyle = one;
    const step = u * 0.5,
      off = (s * u * 0.08) % step;
    c.save();
    c.beginPath();
    c.rect(0, h - band, w, band);
    c.clip();
    for (let x = -band - step; x < w + step; x += step) {
      shape(c, [
        [x + off + band, h - band],
        [x + off + band + step * 0.5, h - band],
        [x + off + step * 0.5, h],
        [x + off, h],
      ]);
      c.fill();
    }
    c.restore();
  },
  // Fans one behind another, as on a cinema front of the 1920s.
  fans(c, w, h, { one, two, u, s }) {
    const r = u * 0.5;
    for (let j = ceil(h / (r * 0.75)) + 1; j >= -1; j--)
      for (let i = -2; i <= ceil(w / (2 * r)) + 1; i++) {
        const x = i * 2 * r + (wrap(j, 2) ? r : 0) + ((s * u * 0.03) % (2 * r)),
          y = j * r * 0.75;
        [1, 0.74, 0.48, 0.22].forEach((k, n) => {
          c.strokeStyle = n % 2 ? two : one;
          c.lineWidth = u * (n ? 0.035 : 0.055);
          c.beginPath();
          c.arc(x, y, r * k * 0.96, PI, tau);
          c.stroke();
        });
      }
  },
  // Glazed tiles: quarter circles that join up into petals.
  tiles(c, w, h, { one, two, u, s }) {
    const t = u * 0.5;
    cells(w, h, t, t, (x, y, i, j) => {
      const turn = wrap(i, 2) + 2 * wrap(j, 2);
      const [cx, cy] = [
        [x, y],
        [x + t, y],
        [x, y + t],
        [x + t, y + t],
      ][turn];
      const [ox, oy] = [x + x + t - cx, y + y + t - cy];
      c.save();
      c.beginPath();
      c.rect(x, y, t + 0.5, t + 0.5);
      c.clip();
      c.fillStyle = one;
      disc(c, cx, cy, t * 0.98);
      c.fill();
      c.fillStyle = two;
      disc(c, ox, oy, t * (0.36 + 0.05 * sin(0.4 * s)));
      c.fill();
      c.strokeStyle = two;
      c.lineWidth = t * 0.05;
      disc(c, cx, cy, t * 0.62);
      c.stroke();
      c.restore();
    });
  },
  // Sprigs of laurel, leaf by leaf.
  laurel(c, w, h, { one, two, u, s }) {
    cells(w, h, u * 0.62, u, (x, y, i) => {
      const mx = x + ((s * u * 0.02) % (u * 0.62));
      c.strokeStyle = two;
      c.lineWidth = u * 0.02;
      c.beginPath();
      c.moveTo(mx, y);
      c.lineTo(mx, y + u);
      c.stroke();
      for (let k = 0; k < 4; k++)
        for (const d of [-1, 1]) {
          const ly = y + u * (0.24 + k * 0.25),
            tip = [mx + d * u * 0.24, ly - u * 0.21];
          c.fillStyle = (k + i) % 2 ? one : two;
          c.beginPath();
          c.moveTo(mx, ly);
          c.quadraticCurveTo(mx + d * u * 0.02, ly - u * 0.21, ...tip);
          c.quadraticCurveTo(mx + d * u * 0.24, ly - u * 0.02, mx, ly);
          c.fill();
        }
    });
  },
  // Six-pointed stars made of fine lines, from carved screens and cloth.
  hemp(c, w, h, { one, two, u, s }) {
    const a = u * 0.5,
      tall = a * Math.sqrt(3);
    c.lineJoin = "round";
    cells(
      w,
      h,
      a * 2,
      tall,
      (x, y, i, j) => {
        const mx = x + (wrap(j, 2) ? a : 0),
          my = y + tall / 2;
        for (let k = 0; k < 6; k++) {
          const p = (n, r) => [mx + sin((n * tau) / 12) * r, my - cos((n * tau) / 12) * r];
          const tip = p(k * 2 + 1, a / cos(PI / 6)),
            heart = p(k * 2 + 1, (a / cos(PI / 6)) * 0.5);
          c.strokeStyle = k % 2 ? one : two;
          c.lineWidth = u * 0.026;
          c.beginPath();
          c.moveTo(mx, my);
          c.lineTo(...tip);
          for (const n of [k * 2, k * 2 + 2]) {
            c.moveTo(...heart);
            c.lineTo(...p(n, a));
            c.moveTo(mx, my);
          }
          c.stroke();
        }
      },
      s * u * 0.02,
    );
  },
  // Glowing tracks that turn square corners and end in dots.
  circuit(c, w, h, { one, two, u, s }) {
    const t = u * 0.25;
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let i = -3; i * t * 1.5 < w + u; i++) {
      const x = i * t * 1.5,
        n = vary(i, 1),
        up = i % 2 === 0;
      const y0 = up ? -2 : h + 2,
        d = up ? 1 : -1;
      const first = (0.22 + 0.3 * n) * h,
        side = (vary(i, 2) > 0.5 ? 1 : -1) * t * (1 + floor(2 * vary(i, 3)));
      const end = first + (0.12 + 0.24 * vary(i, 4)) * h;
      c.strokeStyle = i % 3 ? one : two;
      c.lineWidth = u * 0.035;
      c.beginPath();
      c.moveTo(x, y0);
      c.lineTo(x, y0 + d * first);
      c.lineTo(x + side, y0 + d * (first + Math.abs(side)));
      c.lineTo(x + side, y0 + d * (end + Math.abs(side)));
      c.stroke();
      c.fillStyle = i % 3 ? two : one;
      disc(c, x + side, y0 + d * (end + Math.abs(side)), u * (0.05 + 0.012 * sin(0.8 * s + i)));
      c.fill();
    }
  },
  // Square spirals, one hooked to the next, between two rails.
  fret(c, w, h, { one, two, u, s }) {
    const t = u * 0.1,
      off = (s * u * 0.04) % (u * 0.9);
    c.lineJoin = "miter";
    for (let row = 0, y = u * 0.12; y < h; y += u * 0.94, row++) {
      c.strokeStyle = row % 2 ? two : one;
      c.lineWidth = t * 0.62;
      for (let x = -u * 2 + off; x < w + u; x += u * 0.9) {
        c.beginPath();
        for (const [px, py] of [
          [0, 7],
          [0, 0],
          [7, 0],
          [7, 5.4],
          [2.4, 5.4],
          [2.4, 2.4],
          [4.8, 2.4],
        ])
          c.lineTo(x + px * t, y + py * t);
        c.moveTo(x, y + 7 * t);
        c.lineTo(x + 9 * t, y + 7 * t);
        c.stroke();
      }
    }
  },
  // Round flowers of petals and beads.
  mandala(c, w, h, { one, two, u, s }) {
    cells(w, h, u * 1.1, u * 1.1, (x, y, i, j) => {
      const mx = x + (wrap(j, 2) ? u * 0.55 : 0),
        my = y + u * 0.5,
        turn = 0.06 * s * (wrap(i + j, 2) ? 1 : -1);
      for (const [count, from, to, fat, ink] of [
        [12, 0.27, 0.5, 0.075, one],
        [8, 0.1, 0.27, 0.06, two],
      ])
        for (let k = 0; k < count; k++) {
          const a = (k * tau) / count + turn;
          c.save();
          c.translate(mx, my);
          c.rotate(a);
          c.fillStyle = ink;
          c.beginPath();
          c.moveTo(u * from, 0);
          c.quadraticCurveTo(u * (from + to) * 0.5, -u * fat * 1.5, u * to, 0);
          c.quadraticCurveTo(u * (from + to) * 0.5, u * fat * 1.5, u * from, 0);
          c.fill();
          c.restore();
        }
      c.fillStyle = one;
      disc(c, mx, my, u * 0.07);
      c.fill();
    });
  },
  // Corrugated iron, sheet by sheet, with its nails.
  iron(c, w, h, { one, two, u, s }) {
    const rib = u * 0.17,
      sheet = 9;
    for (let i = -1; i * rib < w + rib; i++) {
      const x = i * rib,
        lap = wrap(i, sheet) === 0;
      c.fillStyle = one;
      c.fillRect(x, 0, rib * 0.46, h);
      c.fillStyle = two;
      if (lap) c.fillRect(x + rib * 0.46, 0, rib * 0.16, h);
      if (wrap(i, 3) === 1)
        for (const y of [0.16, 0.84]) (disc(c, x + rib * 0.23, h * y, rib * 0.2), c.fill());
    }
  },
  // The lines on a map of the hills.
  contours(c, w, h, { one, two, u, s }) {
    const height = (x, y) =>
      sin(x * 0.9 + 1.3) * 0.9 + sin(x * 0.37 + y * 1.1 + 2) + 0.6 * sin(x * 1.7 - y * 0.8);
    for (let k = -7; k <= 14; k++) {
      c.strokeStyle = wrap(k, 4) ? one : two;
      c.lineWidth = u * (wrap(k, 4) ? 0.022 : 0.045);
      c.beginPath();
      for (let x = -4; x <= w + 8; x += u * 0.07) {
        const px = x / u,
          y = k * 0.17 * u + u * 0.15 * height(px + 0.02 * s, k * 0.16);
        c.lineTo(x, y);
      }
      c.stroke();
    }
  },
  // Stepped blocks that fit into one another.
  steps(c, w, h, { one, two, u, s }) {
    const t = u * 0.14,
      off = (s * u * 0.03) % (8 * t);
    for (let row = -1, y = -4 * t; y < h + 8 * t; y += 4 * t, row++)
      for (let x = -16 * t + off; x < w + 8 * t; x += 8 * t) {
        const odd = wrap(row, 2) ? 4 * t : 0;
        c.fillStyle = wrap(row, 2) ? two : one;
        for (let k = 0; k < 4; k++) c.fillRect(x + odd + k * t, y + k * t, (8 - 2 * k) * t - t, t + 0.5);
      }
  },
  // Courses of cut stone.
  masonry(c, w, h, { one, two, u, s }) {
    const tall = u * 0.34,
      long = u * 0.86,
      gap = u * 0.022,
      was = c.globalAlpha;
    cells(w, h, long, tall, (x, y, i, j) => {
      const n = vary(i * 3 + j * 71, 2);
      c.globalAlpha = was * (0.35 + 0.65 * n);
      c.fillStyle = n > 0.86 ? two : one;
      const from = x + (wrap(j, 2) ? long / 2 : 0);
      c.fillRect(from + gap, y + gap, long - 2 * gap, tall - 2 * gap);
      c.globalAlpha = was * 0.5;
      c.fillStyle = two;
      c.fillRect(from + gap, y + gap, long - 2 * gap, gap * 0.8);
    });
    c.globalAlpha = was;
  },
  // Bars that rise and fall like sound.
  sound(c, w, h, { one, two, u, s }) {
    const bar = u * 0.13;
    for (let i = -1; i * bar * 1.45 < w + bar; i++) {
      const x = i * bar * 1.45,
        n = 0.5 + 0.3 * sin(i * 0.63 + 0.5 * s) + 0.2 * sin(i * 1.91 - 0.35 * s);
      const tall = h * (0.12 + 0.76 * n);
      c.fillStyle = one;
      c.fillRect(x, (h - tall) / 2, bar, tall);
      c.fillStyle = two;
      for (const d of [-1, 1])
        c.fillRect(x, h / 2 + d * (tall / 2 + bar * 0.35) - bar * 0.13, bar, bar * 0.26);
    }
  },
  // Eight-pointed stars held in a net of lines.
  lattice(c, w, h, { one, two, u, s }) {
    const r = u * 0.3;
    c.lineJoin = "miter";
    cells(
      w,
      h,
      u,
      u,
      (x, y) => {
        for (const [mx, my, size, ink] of [
          [x + u / 2, y + u / 2, r, one],
          [x, y, r * 0.42, two],
        ]) {
          c.strokeStyle = ink;
          c.lineWidth = u * 0.034;
          for (const turn of [0, PI / 4]) {
            shape(
              c,
              [0, 1, 2, 3].map((k) => [
                mx + cos(turn + (k * PI) / 2) * size * 1.25,
                my + sin(turn + (k * PI) / 2) * size * 1.25,
              ]),
            );
            c.stroke();
          }
        }
        c.strokeStyle = two;
        c.lineWidth = u * 0.02;
        c.beginPath();
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
        ])
          for (const d of [-1, 1]) {
            const near = r * 1.25,
              far = u / 2;
            c.moveTo(x + u / 2 + dx * d * near, y + u / 2 + dy * d * near);
            c.lineTo(x + u / 2 + dx * d * far, y + u / 2 + dy * d * far);
          }
        c.stroke();
      },
      s * u * 0.02,
    );
  },
  ...eventPatterns,
};

// Fill a box. `strength` is how much of the ground the inks cover.
export function fillPattern(c, id, [x, y, w, h], inks, { u = h * 0.5, s = 0, strength = 1 } = {}) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.translate(x, y);
  c.globalAlpha *= strength;
  (Object.hasOwn(patterns, id) ? patterns[id] : patterns.pinstripe)(c, w, h, {
    one: inks[0],
    two: inks[1],
    u,
    s,
  });
  c.restore();
}
