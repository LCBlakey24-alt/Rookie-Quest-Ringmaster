// Hair grown lock by lock: curls, coils, waves, locs and braids. Each lock is a
// thin tube that starts on the scalp of the packed head, is combed one way,
// falls by its own weight and is kept out of the head, the neck and the back.
// The same style always grows the same hair, so one mesh serves everybody who
// wears it on the same frame.

const TAU = 2 * Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((n) => n / l);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The middle of the skull from front to back, on each packed body.
const middle = { male: 0.07, female: 0.038 };
// The hairline: how high above the eyes it runs, by the angle round the head
// from the forehead to the nape. It dips to the sideburn, then over the ear.
const line = [
  [0, 0.068],
  [0.42, 0.071],
  [0.8, 0.055],
  [1.08, 0.03],
  [1.25, -0.012],
  [1.42, 0.0],
  [1.6, 0.03],
  [1.95, 0.012],
  [2.25, -0.045],
  [Math.PI, -0.072],
];
// How far inside the hairline a point of the scalp is, in metres.
export function scalp(x, y, z, model, eyeLine) {
  const angle = Math.atan2(Math.abs(x), z - middle[model]);
  let i = 1;
  while (i < line.length - 1 && angle > line[i][0]) i++;
  const [[a, from], [b, to]] = [line[i - 1], line[i]];
  return y - eyeLine - (from + (to - from) * smooth(angle, a, b));
}

// `count` locks, `long` metres each give or take `vary`. A tube is `thick` wide. A
// `ribbon` is that wide and flat, and carries a picture of many fine hairs. Each
// winds `turns` times at a radius of `curl`, and `lift` holds it off the skin.
// `comb` says which way it lies where it grows.
const back = ([x, y, z]) => [0.3 * Math.sign(x), y > 0.08 ? 0.05 : -0.25, -1 - 2 * z];
const parted = ([x, y, z]) => {
  // Outwards from the parting in front, straight down behind.
  const behind = smooth(-z, 0.015, 0.075);
  return [
    Math.sign(x || 1) * 0.75 * (1 - behind) - 1.5 * x * behind,
    (y > 0.07 ? 0.1 : -0.6) - 0.6 * behind,
    (-0.75 - 3 * z) * (1 - 0.8 * behind),
  ];
};
const brushed = ([x, , z]) =>
  z > -0.02 ? [0.95 - 5 * Math.max(0, -x - 0.05), -0.25, 0.7] : [0.5 * x, -1, 0.1];
const swept = ([x, , z]) => [1.3, 0.1, 0.25 - z];
export const styles = {
  // Loose curls a few centimetres long.
  curls: {
    ...{ count: 820, long: 0.06, vary: 0.4, ribbon: 0.0095, curl: 0.0062, turns: 1.5, lift: 0.017 },
    ...{ comb: ([x, y, z]) => [1.5 * x, 0.35 - 3 * Math.max(0, z), 0.4 * z], sag: 0.45, steps: 14 },
  },
  // Tight coils, short all over.
  coils: {
    ...{ count: 1500, long: 0.026, vary: 0.35, thick: 0.0034, curl: 0.0044, turns: 1.3, lift: 0.011 },
    ...{ comb: (p) => p, sag: 0, steps: 8, sides: 3 },
  },
  // Long curls, parted and pushed back behind the shoulders.
  ringlets: {
    ...{ count: 500, long: 0.33, vary: 0.25, ribbon: 0.0135, curl: 0.0095, turns: 5.5, lift: 0.03 },
    ...{ comb: parted, sag: 1, steps: 36 },
  },
  // Long loose waves.
  waves: {
    ...{ count: 620, long: 0.36, vary: 0.15, ribbon: 0.021, curl: 0.0055, turns: 2.3, lift: 0.014 },
    ...{ comb: parted, sag: 1, steps: 26 },
  },
  // To the jaw, wavy.
  shag: {
    ...{ count: 560, long: 0.21, vary: 0.25, ribbon: 0.02, curl: 0.005, turns: 1.5, lift: 0.013 },
    ...{ comb: parted, sag: 0.9, steps: 18 },
  },
  // Wet and combed straight back.
  slick: {
    ...{ count: 620, long: 0.15, vary: 0.2, ribbon: 0.018, curl: 0.0012, turns: 0.8, lift: 0.0045 },
    ...{ comb: back, sag: 0.3, steps: 16 },
  },
  // Short, thick and standing up in tufts.
  tousled: {
    ...{ count: 760, long: 0.05, vary: 0.4, ribbon: 0.013, curl: 0.0035, turns: 0.6, lift: 0.02 },
    ...{ comb: ([x, , z]) => [0.6 * Math.sign(x), 0.75, 0.25 + 2 * z], sag: 0.2, steps: 8 },
  },
  // Short, sleek and brushed over the forehead to one side.
  pixie: {
    ...{ count: 720, long: 0.082, vary: 0.22, ribbon: 0.0165, curl: 0.0015, turns: 0.5, lift: 0.007 },
    ...{ comb: brushed, sag: 0.15, steps: 12, brow: 0.03 },
  },
  // Rows plaited back over the head that hang from the nape.
  braids: {
    ...{ rows: 15, hang: 0.19, thick: 0.0096, plait: 0.0125, sag: 0.9, steps: 58, curl: 0, turns: 0 },
    ...{ long: 0.44, vary: 0.05, lift: 0.004, comb: back },
  },
  // Locs thrown over to one side of a shaved head.
  locs: {
    ...{
      count: 130,
      long: 0.2,
      vary: 0.25,
      thick: 0.0075,
      plait: 0.009,
      curl: 0.002,
      turns: 1.5,
      lift: 0.012,
    },
    ...{ comb: swept, sag: 0.8, steps: 24, only: (x) => x > -0.035 },
  },
};

// Look up the nearest point of the body, with its normal.
function surface(position, normal, eyeLine) {
  const cell = 0.025,
    grid = new Map();
  const box = (v) => Math.floor(v / cell);
  const key = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;
  for (let i = 0; i < position.length; i += 3) {
    if (position[i + 1] < eyeLine - 0.62 || Math.abs(position[i]) > 0.3) continue;
    const id = key(...[0, 1, 2].map((j) => box(position[i + j])));
    if (!grid.has(id)) grid.set(id, []);
    grid.get(id).push(i);
  }
  return (p) => {
    const home = p.map(box);
    let best = -1,
      least = 0.05 ** 2;
    for (let x = -2; x <= 2; x++)
      for (let y = -2; y <= 2; y++)
        for (let z = -2; z <= 2; z++)
          for (const i of grid.get(key(home[0] + x, home[1] + y, home[2] + z)) || []) {
            const d =
              (position[i] - p[0]) ** 2 + (position[i + 1] - p[1]) ** 2 + (position[i + 2] - p[2]) ** 2;
            if (d < least) [least, best] = [d, i];
          }
    if (best < 0) return null;
    const n = [normal[best], normal[best + 1], normal[best + 2]];
    const height =
      n[0] * (p[0] - position[best]) +
      n[1] * (p[1] - position[best + 1]) +
      n[2] * (p[2] - position[best + 2]);
    return { n, height };
  };
}

// Points spread evenly over the scalp, each with the way out of the skin.
function roots({ position, normal, index }, model, eyeLine, count, only, pick) {
  const faces = [];
  let area = 0;
  for (let k = 0; k < index.length; k += 3) {
    const at = [0, 1, 2].map((j) => 3 * index[k + j]);
    const mid = [0, 1, 2].map((j) => (position[at[0] + j] + position[at[1] + j] + position[at[2] + j]) / 3);
    if (mid[1] < eyeLine - 0.09 || scalp(...mid, model, eyeLine) < 0 || !only(...mid)) continue;
    // The ears stand out in front of the scalp.
    const [a, b, c] = at.map((i) => [position[i], position[i + 1], position[i + 2]]);
    const u = b.map((v, j) => v - a[j]),
      v = c.map((w, j) => w - a[j]);
    area += Math.hypot(...cross(u, v)) / 2;
    faces.push({ at, a, u, v, upTo: area });
  }
  // Throw many, then keep those furthest from their neighbours.
  const near = 0.72 * Math.sqrt(area / count);
  const kept = [];
  for (let tries = 0; tries < 30 * count && kept.length < count; tries++) {
    const want = pick() * area;
    let lo = 0,
      hi = faces.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (faces[m].upTo < want) lo = m + 1;
      else hi = m;
    }
    const { at, a, u, v } = faces[lo];
    let r = pick(),
      s = pick();
    if (r + s > 1) [r, s] = [1 - r, 1 - s];
    const p = a.map((n, j) => n + r * u[j] + s * v[j]);
    if (
      kept.some(
        (q) =>
          Math.abs(q.p[0] - p[0]) < near && Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]) < near,
      )
    )
      continue;
    const w = [1 - r - s, r, s];
    kept.push({ p, n: unit([0, 1, 2].map((j) => at.reduce((t, i, m) => t + w[m] * normal[i + j], 0))) });
  }
  return kept;
}

// One lock for each root. `body` holds the packed arrays and its index. Returns
// plain arrays: uv is how far down the lock, then which lock and how far round.
export function grow(name, body, model, eyeLine) {
  const style = styles[name];
  const {
    long,
    vary,
    thick,
    ribbon = 0,
    plait = 0,
    curl,
    turns,
    lift,
    comb,
    sag,
    steps,
    sides = 5,
    brow,
  } = style;
  const only = style.only ?? (() => true);
  let seed = 0x51ab37;
  const pick = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const near = surface(body.position, body.normal, eyeLine);
  const mid = middle[model];
  let starts;
  if (style.rows) {
    // Rows run side by side over the skull from the hairline to the nape, like the
    // seams of a ball. `over` is the way across the scalp.
    starts = Array.from({ length: style.rows }, (_, i) => {
      const tilt = 1.08 * ((2 * i) / (style.rows - 1) - 1);
      const over = [];
      for (let k = 0; k <= 120; k++) {
        const a = (Math.PI * 1.12 * k) / 120;
        const d = [Math.sin(a) * Math.sin(tilt), Math.sin(a) * Math.cos(tilt), Math.cos(a)];
        let p = [0.135 * d[0], eyeLine + 0.135 * d[1], mid + 0.135 * d[2]];
        let hit;
        for (let again = 0; again < 7; again++) {
          if (!(hit = near(p))) break;
          const shift = (hit.height - 0.0028) / Math.max(0.35, dot(hit.n, d));
          p = p.map((v, j) => v - shift * d[j]);
        }
        if (hit && scalp(...p, model, eyeLine) > (a < 1.6 ? 0 : 0.004)) over.push(p);
      }
      return { p: over[0], n: near(over[0]).n, over };
    });
  } else starts = roots(body, model, eyeLine, style.count, only, pick);
  const position = [],
    normal = [],
    uv = [],
    index = [];
  starts.forEach(({ p: root, n, over }, lock) => {
    // Short cuts are shorter still towards the nape.
    const nape = long < 0.18 ? 0.3 + 0.7 * smooth(root[1] - eyeLine, -0.07, 0.05) : 1;
    const length = long * nape * (1 + vary * (2 * pick() - 1)),
      phase = TAU * pick(),
      hand = pick() < 0.5 ? -1 : 1,
      stray = [pick() - 0.5, pick() - 0.5, pick() - 0.5];
    let p = root.map((v, j) => v - 0.002 * n[j]);
    let way = n,
      step = length / steps;
    const path = [];
    const across = over ? Math.floor(0.52 * steps) : 0;
    for (let k = 0; k < across; k++) path.push(over[Math.round((k / across) * (over.length - 1))]);
    if (over) [p, way, step] = [over.at(-1), [0, -0.8, -0.6], style.hang / (steps - across)];
    for (let k = across; k <= steps; k++) {
      path.push(p);
      const t = k / steps;
      const at = near(p);
      const out = at ? at.n : [0, 0, 0],
        height = at ? at.height : 1;
      // Lie along the comb near the scalp, then more and more down.
      const local = [p[0], p[1] - eyeLine, p[2] - mid];
      let want = unit(comb(local).map((v, j) => v + 0.35 * stray[j]));
      const along = dot(want, out);
      const rise = clamp((lift * (0.4 + 1.2 * ((lock * 0.618) % 1)) - height) / 0.012, -0.8, 1);
      want = unit(want.map((v, j) => v - along * out[j] * (at ? 1 : 0) + rise * out[j] * (at ? 1 : 0)));
      const fall = over ? sag : sag * smooth(k * step, 0.02, 0.11);
      want = unit(want.map((v, j) => v * (1 - fall) + (j === 1 ? -1.6 * fall : 0)));
      way = unit(way.map((v, j) => v * 0.62 + want[j] * (0.38 + 0.4 * t)));
      p = p.map((v, j) => v + step * way[j]);
      // Out of the skin, off the face, and behind the shoulders.
      for (let again = 0; again < 2; again++) {
        const hit = near(p);
        const clear = 0.003 + 0.5 * lift * smooth(k, 0, 4);
        if (hit && hit.height < clear) p = p.map((v, j) => v + (clear - hit.height) * hit.n[j]);
      }
      const low = eyeLine + 0.05 - p[1];
      // A fringe stops short of the brows.
      if (brow && p[2] > mid + 0.03)
        p = [p[0], Math.max(p[1], eyeLine + brow + 0.01 * ((lock * 0.29) % 1)), p[2]];
      if (long > 0.1 && low > 0) {
        const front = mid + 0.012 - 0.35 * smooth(low, 0.1, 0.3) * 0.3;
        if (p[2] > front) p = [p[0], p[1], p[2] + (front - p[2]) * smooth(low, 0, 0.05)];
      }
    }
    // Round the middle of the lock, turning no more than the lock does.
    let u = unit(
      cross(
        path[1].map((v, j) => v - path[0][j]),
        Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
      ),
    );
    const first = position.length / 3;
    const middleOf = path.map((c, k) => {
      const t = k / steps;
      const T = unit(path[Math.min(k + 1, steps)].map((v, j) => v - path[Math.max(k - 1, 0)][j]));
      u = unit(u.map((v, j) => v - dot(u, T) * T[j]));
      const w = cross(T, u);
      const angle = phase + hand * TAU * turns * t,
        r = curl * smooth(t, 0, 0.2) * (0.8 + 0.4 * ((lock * 0.377) % 1));
      return {
        m: c,
        c: c.map((v, j) => v + r * (Math.cos(angle) * u[j] + Math.sin(angle) * w[j])),
        u: u.slice(),
        t,
      };
    });
    middleOf.forEach(({ c, t }, k) => {
      const T = unit(middleOf[Math.min(k + 1, steps)].c.map((v, j) => v - middleOf[Math.max(k - 1, 0)].c[j]));
      let { u: a } = middleOf[k];
      a = unit(a.map((v, j) => v - dot(a, T) * T[j]));
      const b = cross(T, a);
      if (ribbon) {
        // Flat to whatever is under it, or facing out of its own curl.
        const hit = near(c);
        let face = hit ? hit.n : unit([c[0], 0.2 * (c[1] - eyeLine), c[2] - mid]);
        if (curl > 0.005) {
          const { m } = middleOf[k];
          const lean = 0.55 * (1 - smooth(t, 0, 0.5));
          face = unit(c.map((v, j) => (v - m[j]) / curl + lean * face[j] + 1e-4 * a[j]));
        }
        const turn = dot(face, T);
        face = unit(face.map((v, j) => v - turn * T[j]));
        const across = cross(T, face);
        const wide = 0.7 + 0.6 * ((lock * 0.733) % 1);
        const half = (ribbon / 2) * wide * smooth(t, -0.25, 0.12) * (1 - 0.45 * t * t);
        for (const side of [-1, 0, 1]) {
          // Bowed a little, so a lock catches the light along its middle.
          const bow = 0.22 * (1 - side * side);
          position.push(...c.map((v, j) => v + half * (side * across[j] + bow * face[j])));
          normal.push(...unit(face.map((v, j) => v + 0.55 * side * across[j])));
          uv.push(t, lock + 0.5 + 0.49 * side);
        }
        if (k)
          for (const i of [0, 1]) {
            const q = first + (k - 1) * 3 + i;
            index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3);
          }
        return;
      }
      // A plait swells and narrows. Everything thins out to its tip.
      const swell = plait ? 0.84 + 0.22 * Math.abs(Math.sin((Math.PI * t * length) / plait)) : 1;
      const size = (thick / 2) * swell * Math.min(1, plait ? (1 - t) * 14 : 0.12 + Math.sqrt(1 - t) * 1.15);
      for (let i = 0; i < sides; i++) {
        const angle = (TAU * i) / sides;
        const spoke = [0, 1, 2].map((j) => Math.cos(angle) * a[j] + Math.sin(angle) * b[j]);
        for (let j = 0; j < 3; j++) position.push(c[j] + size * spoke[j]);
        normal.push(...spoke);
        uv.push(t * (plait ? length / plait : 1), lock + (0.96 * i) / sides);
      }
      if (k)
        for (let i = 0; i < sides; i++) {
          const q = first + (k - 1) * sides + i,
            r = first + (k - 1) * sides + ((i + 1) % sides);
          index.push(q, r, q + sides, r, r + sides, q + sides);
        }
    });
  });
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    uv: new Float32Array(uv),
    index: new Uint32Array(index),
  };
}

// How thickly hair stands on each point of the head, from 0 to 1, so the skin
// between the locks is not bare. `hair` is where the hair is, as positions.
export function cover(body, hair, eyeLine) {
  const cell = 0.016,
    grid = new Map();
  const key = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512;
  const box = (v) => Math.floor(v / cell);
  for (let i = 0; i < hair.length; i += 3) {
    const id = key(box(hair[i]), box(hair[i + 1]), box(hair[i + 2]));
    if (!grid.has(id)) grid.set(id, []);
    grid.get(id).push(i);
  }
  const out = new Float32Array(body.length / 3);
  for (let v = 0; v < out.length; v++) {
    const [px, py, pz] = [body[3 * v], body[3 * v + 1], body[3 * v + 2]];
    if (py < eyeLine - 0.1 || Math.abs(px) > 0.13) continue;
    let least = 1;
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++)
          for (const i of grid.get(key(box(px) + x, box(py) + y, box(pz) + z)) || [])
            least = Math.min(least, Math.hypot(hair[i] - px, hair[i + 1] - py, hair[i + 2] - pz));
    out[v] = 1 - smooth(least, 0.004, 0.0155);
  }
  return out;
}

// The picture on a ribbon: many separate hairs side by side, some shorter than
// others. How light each hair is in red, and how solid in alpha.
export function strandPicture(size = 256) {
  const data = new Uint8Array(4 * size * size);
  let seed = 0x2f6e2b;
  const pick = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const value = new Float32Array(size * size),
    alpha = new Float32Array(size * size);
  for (let hair = 0; hair < 54; hair++) {
    const at = 0.03 + 0.94 * pick(),
      wave = 0.02 * (pick() - 0.5),
      bend = TAU * pick(),
      ends = 0.72 + 0.28 * Math.sqrt(pick()),
      light = 0.45 + 0.55 * pick(),
      wide = (0.006 + 0.009 * pick()) * size;
    for (let y = 0; y < size; y++) {
      const t = y / (size - 1);
      if (t > ends) break;
      // Hairs gather towards the tip of the lock.
      const x = (0.5 + (at - 0.5) * (1 - 0.35 * t) + wave * Math.sin(bend + 5 * t)) * size;
      const half = wide * Math.min(1, (ends - t) * 7 + 0.15);
      for (let i = Math.max(0, Math.floor(x - half - 1)); i <= Math.min(size - 1, x + half + 1); i++) {
        const off = Math.abs(i + 0.5 - x),
          solid = clamp(half - off + 0.5),
          k = y * size + i;
        if (solid > 0) value[k] += (light * (1 - (0.35 * off) / half) - value[k]) * solid;
        alpha[k] = Math.max(alpha[k], solid);
      }
    }
  }
  for (let k = 0; k < size * size; k++) {
    // Along the lock is `x` of its place, across it `y`.
    const to = 4 * ((k % size) * size + Math.floor(k / size));
    data[to] = data[to + 1] = data[to + 2] = 255 * (value[k] || 0.6);
    data[to + 3] = 255 * alpha[k];
  }
  return { data, size };
}
