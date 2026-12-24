// What moves behind the pictures on the screens. Every one of them drifts slowly,
// in one colour over a deep shade of another, and never gets much brighter or
// darker. Which one a wrestler has goes with what they wear.
import { cream, css, ink, mix, navy, pale, path } from "./show-draw.mjs";

const tau = 2 * Math.PI;
const wave = Math.sin;
// The same number between 0 and 1 for the same one of a row, whatever it is for.
const some = (k, turn = 0.618034) => (((k * turn + 0.137) % 1) + 1) % 1;

// The first six are also the designs of the wall of light in the doorway.
const worlds = {
  arches(c, w, h, rgb, s) {
    const r = Math.hypot(w, h) * 0.62;
    for (let k = 0; k < 7; k++) {
      const u = (k + ((s * 0.16) % 1)) / 7;
      c.strokeStyle = css(rgb, 1, 0.62 * Math.sin(Math.PI * u));
      c.lineWidth = h * (0.025 + 0.06 * u);
      c.beginPath();
      c.arc(w / 2, h * 0.92, Math.max(1, r * u), Math.PI, 0);
      c.stroke();
    }
  },
  shafts(c, w, h, rgb, s) {
    const far = w + h;
    for (let k = 0; k < 11; k++) {
      const a = -Math.PI / 2 + (k - 5) * 0.27 + 0.1 * Math.sin(0.4 * s + k * 1.7);
      const half = 0.045 + 0.03 * ((k * 7) % 3);
      c.fillStyle = css(rgb, 1, 0.24 + 0.12 * Math.sin(0.5 * s + k * 2.1));
      path(c, [
        [w / 2, h * 1.12],
        [w / 2 + Math.cos(a - half) * far, h * 1.12 + Math.sin(a - half) * far],
        [w / 2 + Math.cos(a + half) * far, h * 1.12 + Math.sin(a + half) * far],
      ]);
      c.fill();
    }
  },
  columns(c, w, h, rgb, s) {
    const n = Math.max(5, Math.round((w / h) * 9)),
      step = w / n;
    for (let k = 0; k < n; k++) {
      const top = h * (0.42 + 0.2 * Math.sin(k * 1.9) + 0.13 * Math.sin(0.8 * s + k * 0.83));
      c.fillStyle = css(rgb, 1, 0.24 + 0.13 * ((k * 5) % 3));
      c.fillRect(k * step + step * 0.09, top, step * 0.82, h - top);
      c.fillStyle = css(pale(rgb, 0.45), 1, 0.7);
      c.fillRect(k * step + step * 0.09, top, step * 0.82, Math.max(2, h * 0.012));
    }
  },
  frames(c, w, h, rgb, s) {
    const far = Math.max(w, h) * 0.62;
    for (let k = 0; k < 7; k++) {
      const u = (k + ((s * 0.13) % 1)) / 7;
      c.strokeStyle = css(rgb, 1, 0.55 * Math.sin(Math.PI * u));
      c.lineWidth = h * (0.02 + 0.055 * u);
      c.strokeRect(w / 2 - far * u, h / 2 - far * u, 2 * far * u, 2 * far * u);
    }
  },
  smoke(c, w, h, rgb, s) {
    for (let k = 0; k < 8; k++) {
      const x = w * (0.5 + 0.55 * Math.sin(k * 2.4 + 0.13 * s)),
        y = h * (0.62 + 0.4 * Math.sin(k * 1.7 - 0.17 * s)),
        r = h * (0.42 + 0.16 * Math.sin(k + 0.2 * s));
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, css(pale(rgb, 0.12), 1, 0.42));
      g.addColorStop(1, css(rgb, 1, 0));
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  },
  lattice(c, w, h, rgb, s) {
    const gap = h * 0.24,
      off = (s * h * 0.05) % gap;
    c.strokeStyle = css(rgb, 1, 0.5);
    c.lineWidth = Math.max(2, h * 0.016);
    c.beginPath();
    for (let x = -h - gap; x < w + h + gap; x += gap) {
      c.moveTo(x + off, h);
      c.lineTo(x + off + h, 0);
      c.moveTo(x - off, 0);
      c.lineTo(x - off + h, h);
    }
    c.stroke();
  },
  // Tongues of fire along the foot, in three rows.
  flames(c, w, h, rgb, s) {
    for (let k = 0; k < 3; k++) {
      const n = Math.max(3, Math.round((w / h) * (2.3 + 1.2 * k))),
        step = w / n,
        foot = h * (0.86 + 0.06 * k);
      c.fillStyle = css(k > 1 ? pale(rgb, 0.3) : rgb, 1, 0.34 + 0.08 * k);
      c.beginPath();
      c.moveTo(-step, h * 1.02);
      c.lineTo(-step, foot);
      for (let i = -1; i <= n; i++) {
        const x = i * step,
          tall = h * (0.66 - 0.17 * k) * (0.78 + 0.3 * wave(i * 2.3 + k * 1.7 + 0.9 * s)),
          tip = x + step * (0.5 + 0.4 * wave(1.1 * s + i * 1.9 + k));
        c.quadraticCurveTo(x + step * 0.04, foot - tall * 0.5, tip, foot - tall);
        c.quadraticCurveTo(x + step * 0.66, foot - tall * 0.42, x + step, foot);
      }
      c.lineTo(w + step, h * 1.02);
      c.fill();
    }
  },
  // A tiger's stripes, in from both sides.
  stripes(c, w, h, rgb, s) {
    const gap = h * 0.17,
      shift = s * 0.16,
      from = Math.floor(shift);
    for (const side of [0, 1])
      for (let k = -2; k < 8; k++) {
        const id = k - from + 60 * side,
          y = (k + (shift - from) + 0.5 * side) * gap,
          long = Math.min(w * 0.46, h * (0.62 + 0.5 * some(id))),
          thick = gap * (0.22 + 0.16 * some(id, 0.382));
        const x = (v) => (side ? w - v : v);
        c.fillStyle = css(rgb, 1, 0.42 + 0.2 * some(id, 0.27));
        c.beginPath();
        c.moveTo(x(-4), y - thick);
        c.quadraticCurveTo(x(long * 0.5), y - thick * 0.2, x(long), y + gap * 0.62);
        c.quadraticCurveTo(x(long * 0.42), y + thick * 1.5, x(-4), y + thick);
        c.fill();
      }
  },
  // Paint thrown at a wall: a pool of it, and streaks with a drop at the end of each.
  splatter(c, w, h, rgb, s) {
    const n = Math.round(6 + 7 * (w / h));
    for (let k = 0; k < n; k++) {
      const x = w * some(k),
        y = h * some(k, 0.754878),
        r = h * (0.03 + 0.12 * some(k, 0.31) ** 2) * (1 + 0.03 * wave(0.7 * s + k));
      c.fillStyle = css(k % 4 ? rgb : pale(rgb, 0.35), 1, 0.4 + 0.2 * some(k, 0.47));
      c.beginPath();
      const arms = 13;
      for (let i = 0; i < arms; i++) {
        const id = arms * k + i,
          a = (tau * (i + 0.6 * some(id))) / arms,
          far = r * (1.15 + 1.5 * some(id, 0.29) ** 2),
          drop = r * (0.05 + 0.1 * some(id, 0.53)),
          [cos, sin] = [Math.cos(a), Math.sin(a)],
          root = r * 0.24;
        c.moveTo(x - sin * root, y + cos * root);
        c.quadraticCurveTo(x + cos * r, y + sin * r, x + cos * far, y + sin * far);
        c.quadraticCurveTo(x + cos * r, y + sin * r, x + sin * root, y - cos * root);
        c.moveTo(x + cos * far + drop, y + sin * far);
        c.arc(x + cos * far, y + sin * far, drop, 0, tau);
      }
      c.moveTo(x + r * 0.8, y);
      c.arc(x, y, r * 0.8, 0, tau);
      c.fill();
    }
  },
  // Broken glass, turning.
  shards(c, w, h, rgb, s) {
    const far = w + h,
      n = 15,
      spin = 0.05 * s;
    const at = (k) => spin + (tau * (k + 0.7 * some(k % n))) / n;
    for (let k = 0; k < n; k++) {
      const [a, b] = [at(k), at(k + 1) + (k === n - 1 ? tau - tau * (n / n) : 0)],
        near = h * (0.16 + 0.34 * some(k, 0.47)),
        [x, y] = [w / 2, h * 0.46];
      const point = (angle, r) => [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
      c.fillStyle = css(rgb, 1, 0.1 + 0.4 * some(k, 0.31));
      path(c, [[x, y], point(a, near), point(b, near * 1.2)]);
      c.fill();
      c.fillStyle = css(k % 5 ? rgb : pale(rgb, 0.4), 1, 0.12 + 0.44 * some(k, 0.71));
      path(c, [point(a, near), point(a, far), point(b, far), point(b, near * 1.2)]);
      c.fill();
    }
  },
  // Four long tears, again and again across the screen.
  claws(c, w, h, rgb, s) {
    const n = Math.max(1, Math.round((w / h) * 0.95)),
      step = w / n;
    for (let k = 0; k < n; k++)
      for (let i = 0; i < 4; i++) {
        const x = (k + 0.5) * step + (i - 1.5) * h * 0.2 + h * 0.03 * wave(0.4 * s + k),
          top = h * (0.02 + 0.09 * Math.abs(i - 1.4)),
          foot = h * (0.99 - 0.08 * Math.abs(i - 1.8)),
          fat = h * (0.06 + 0.02 * ((i * 5 + k) % 3)),
          lean = h * 0.17;
        c.fillStyle = css(i % 2 ? pale(rgb, 0.18) : rgb, 1, 0.62);
        c.beginPath();
        c.moveTo(x + lean, top);
        c.quadraticCurveTo(x + fat + lean * 0.24, mix(top, foot, 0.42), x - lean, foot);
        c.quadraticCurveTo(x - fat + lean * 0.24, mix(top, foot, 0.58), x + lean, top);
        c.fill();
      }
  },
  waves(c, w, h, rgb, s) {
    const n = 22;
    for (let k = 0; k < 5; k++) {
      const line = (x) => h * (0.16 + 0.2 * k) + h * 0.075 * wave((4.4 * x) / h + 0.55 * s + k * 1.3),
        thick = h * (0.05 + 0.028 * (k % 3));
      const edge = Array.from({ length: n + 1 }, (_, i) => (i * w) / n);
      c.fillStyle = css(k % 2 ? pale(rgb, 0.22) : rgb, 1, 0.5);
      path(c, [
        ...edge.map((x) => [x, line(x) - thick]),
        ...edge.reverse().map((x) => [x, line(x + h * 0.18) + thick]),
      ]);
      c.fill();
    }
  },
  stars(c, w, h, rgb, s) {
    const gap = h * 0.3,
      off = (s * h * 0.035) % (2 * gap);
    for (let row = -2; row < h / gap + 1; row++)
      for (let k = -2; k < w / gap + 2; k++) {
        const x = (k + (row & 1 ? 0.5 : 0)) * gap + off / 2,
          y = (row + 0.5) * gap + off,
          r = gap * ((k + 2 * row) % 3 ? 0.17 : 0.34);
        c.fillStyle = css((k + row) % 4 ? rgb : pale(rgb, 0.35), 1, 0.6);
        path(
          c,
          Array.from({ length: 10 }, (_, i) => {
            const a = -tau / 4 + (tau * i) / 10,
              long = i % 2 ? r * 0.42 : r;
            return [x + Math.cos(a) * long, y + Math.sin(a) * long];
          }),
        );
        c.fill();
      }
  },
  diamonds(c, w, h, rgb, s) {
    const [x1, y1] = [h * 0.15, h * 0.25],
      off = (s * h * 0.04) % (2 * y1);
    for (let row = -2; row * y1 < h + y1; row++)
      for (let k = row & 1 ? 0 : -1; k * x1 < w + x1; k += 2) {
        const x = k * x1,
          y = row * y1 + off;
        c.fillStyle = css(rgb, 1, (row & 1 ? 0.62 : 0.24) + 0.04 * wave(0.6 * s + k));
        path(c, [
          [x, y - y1],
          [x + x1, y],
          [x, y + y1],
          [x - x1, y],
        ]);
        c.fill();
      }
  },
  // Hoops, thick and thin, going slowly down.
  bars(c, w, h, rgb, s) {
    const lap = h * 0.44,
      off = (s * h * 0.05) % lap;
    for (let y = off - lap; y < h; y += lap) {
      c.fillStyle = css(rgb, 1, 0.52);
      c.fillRect(0, y, w, lap * 0.42);
      c.fillStyle = css(pale(rgb, 0.3), 1, 0.52);
      c.fillRect(0, y + lap * 0.52, w, lap * 0.09);
    }
  },
  // The rays of a rising sun, all the way round.
  rays(c, w, h, rgb, s) {
    const far = w + h,
      n = 22;
    for (let k = 0; k < n; k += 2) {
      const a = 0.06 * s + (tau * k) / n,
        b = a + tau / n;
      c.fillStyle = css(rgb, 1, 0.36 + 0.12 * (k % 4 ? 1 : 0));
      path(c, [
        [w / 2, h * 0.5],
        [w / 2 + Math.cos(a) * far, h * 0.5 + Math.sin(a) * far],
        [w / 2 + Math.cos(b) * far, h * 0.5 + Math.sin(b) * far],
      ]);
      c.fill();
    }
  },
  // Large squares, each getting a little lighter and darker in its own time.
  tiles(c, w, h, rgb, s) {
    const rows = 4,
      n = Math.max(3, Math.round((rows * w) / h)),
      [x, y] = [w / n, h / rows];
    for (let row = 0; row < rows; row++)
      for (let k = 0; k < n; k++) {
        const own = some(k + 9 * row);
        c.fillStyle = css(rgb, 1, ((k + row) & 1 ? 0.34 : 0.1) + 0.1 * wave(0.7 * s + tau * own));
        c.fillRect(k * x + 1, row * y + 1, x - 2, y - 2);
      }
  },
  // Dots like those of a printed photograph, larger towards the foot.
  dots(c, w, h, rgb, s) {
    const gap = h * 0.085;
    c.fillStyle = css(rgb, 1, 0.62);
    c.beginPath();
    for (let row = 0; row * gap < h + gap; row++)
      for (let k = 0; k * gap < w + gap; k++) {
        const x = (k + (row & 1 ? 0.5 : 0)) * gap,
          y = row * gap,
          r = gap * (0.05 + 0.5 * (y / h) ** 1.3 + 0.07 * wave((5 * x) / h + 0.8 * s));
        if (r < 0.4) continue;
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, tau);
      }
    c.fill();
  },
  // Broad sashes with a narrow one beside each.
  bands(c, w, h, rgb, s) {
    const lap = h * 0.62,
      off = (s * h * 0.05) % lap,
      lean = h * 0.5;
    const band = (x, wide) => {
      path(c, [
        [x + lean, 0],
        [x + lean + wide, 0],
        [x + wide - lean, h],
        [x - lean, h],
      ]);
      c.fill();
    };
    for (let x = off - 2 * lap; x < w + lap; x += lap) {
      c.fillStyle = css(rgb, 1, 0.46);
      band(x, lap * 0.42);
      c.fillStyle = css(pale(rgb, 0.3), 1, 0.46);
      band(x + lap * 0.52, lap * 0.08);
    }
  },
};
export const designs = Object.keys(worlds);

// Whoever has a print on their gear has it on the screens too.
const prints = {
  halves: "rays",
  split: "tiles",
  fade: "dots",
  flames: "flames",
  tiger: "stripes",
  splatter: "splatter",
  sash: "bands",
  hoops: "bars",
  diamonds: "diamonds",
  shards: "shards",
  tears: "claws",
  waves: "waves",
  stars: "stars",
};
export const worldFor = (look, otherwise) =>
  Object.hasOwn(prints, look?.print ?? "") ? prints[look.print] : otherwise;

const bright = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = /^#[0-9a-f]{6}$/i;
// The colours of somebody's screens. `rgb` is the one their entrance is lit in. The
// rest of their gear is `second` where that is a colour, and `dark` where it is
// black, so that red on black stays red on black. Lines and lettering are `light`:
// the second colour, or the trim, or the first, whichever is bright enough to read.
// A design from before gear had two colours has the first alone.
export function pairOf(look, rgb) {
  if (!hex.test(look?.gear ?? "") || !hex.test(look?.second ?? ""))
    return { second: null, dark: false, light: pale(rgb, 0.3) };
  const read = (v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
  const worn = [look.gear, look.second].map(read);
  // Which of the two the light was taken from, going by the shade of it and not how dark it is.
  const full = (v) => v.map((x) => x / Math.max(...v, 0.05));
  const off = worn.map(
    (v) => Math.hypot(...full(v).map((x, i) => x - full(rgb)[i])) + (bright(v) < 0.02 ? 1 : 0),
  );
  const other = worn[off[0] <= off[1] ? 1 : 0],
    dark = Math.max(...other) < 0.24;
  // A screen is a light, so a dull cloth is lifted.
  const lifted = (v) => v.map((x) => x * Math.max(1, 0.82 / Math.max(...v)));
  const second = dark ? null : lifted(other);
  const trim = hex.test(look.accent ?? "") ? read(look.accent) : [0, 0, 0];
  const light = [second, trim, rgb].find((v) => v && bright(v) > 0.42);
  // Red on black has nothing pale of its own, so its lettering and lines are off-white.
  return { second, dark, light: light ? pale(light, 0.12) : read(cream) };
}

// `house` keeps the show's own cards on navy, with its colour as the light. With a
// `second` colour the first is the ground and the second the light.
export function backdrop(c, w, h, rgb, design, s, { house = false, second = null, dark = false } = {}) {
  const base = c.createLinearGradient(0, 0, w, h);
  const tone = house ? navy.map((v, i) => mix(v, rgb[i], second ? 0.4 : 0.12)) : rgb;
  const levels = house
    ? [0.8, 1.7, 0.7]
    : dark
      ? [0.06, 0.17, 0.05]
      : second
        ? [0.26, 0.54, 0.2]
        : [0.2, 0.46, 0.16];
  levels.forEach((level, i) => base.addColorStop(i / 2, css(tone, level)));
  c.fillStyle = ink;
  c.fillRect(0, 0, w, h);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  const light = second ?? rgb;
  c.save();
  // White and yellow are far brighter than red and blue, so there is less of them.
  c.globalAlpha = house ? 1 : mix(1, 0.55, bright(light) ** 1.5);
  (worlds[design] ?? worlds.shafts)(c, w, h, light, s);
  c.restore();
}
