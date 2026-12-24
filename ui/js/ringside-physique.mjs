// The body each wrestler has. The packed figure is one physique, and a build used
// to be a stretch of the whole of it sideways, head and hands included. Here six
// real shapes, from spare to full muscle and to a big belly, are blended until
// the body weighs what its wearer does (docs/RINGSIDE.md, "Bodies").
//
// The skeleton is untouched, so no move, hold or landing changes. Only the flesh
// round each bone does. Paint, trim and faces stay registered to the packed
// positions, kept as `rest`.

import { Vector3 } from "../vendor/three/three.module.min.js";
import { restJoints } from "./ringside-flesh.mjs";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const mix = (a, b, u) => a + (b - a) * u;

// The width of the rig, across the hips. Contacts and floor marks are worked out
// from it, so it stays as it always was. Nothing drawn is as wide as this says:
// the skin is made narrower or wider by as much beforehand.
export const girth = { Lean: 0.92, Athletic: 1.01, Heavy: 1.14 };
// And its height. The packed bodies are equally tall.
export const stature = (female) => (female ? 0.93 : 1);

// Height in centimetres, weight in kilograms, strength from 0 to 1 and how much
// of the weight sits on the stomach. Nobody in the game has any of these, so they
// are worked out from what never changes about a wrestler: who they are, their
// style and their build. They are for drawing only. Nothing saves them and the
// match never reads them.
const kinds = {
  male: {
    flyer: { height: [173, 185], weight: [67, 82], strength: [0.6, 0.9], belly: [0, 0] },
    rounder: { height: [179, 192], weight: [90, 110], strength: [0.7, 1], belly: [0, 0.2] },
    power: { height: [184, 196], weight: [116, 136], strength: [0.9, 1], belly: [0, 0.25] },
    brawler: { height: [180, 193], weight: [126, 160], strength: [0.6, 0.8], belly: [0.75, 1] },
    giant: { height: [201, 213], weight: [152, 196], strength: [0.7, 1], belly: [0.1, 0.8] },
  },
  female: {
    flyer: { height: [159, 171], weight: [47, 57], strength: [0.5, 0.8], belly: [0, 0] },
    rounder: { height: [163, 176], weight: [60, 72], strength: [0.6, 0.95], belly: [0, 0.1] },
    power: { height: [168, 180], weight: [78, 93], strength: [0.9, 1], belly: [0, 0.2] },
    brawler: { height: [165, 178], weight: [86, 112], strength: [0.5, 0.75], belly: [0.6, 1] },
    giant: { height: [183, 192], weight: [98, 124], strength: [0.65, 0.95], belly: [0.1, 0.7] },
  },
};
const kindFor = (build, style, roll) => {
  if (build === "Lean") return "flyer";
  if (build !== "Heavy") return "rounder";
  if (/monster|giant/i.test(style)) return "giant";
  if (/power/i.test(style)) return roll < 0.62 ? "power" : roll < 0.84 ? "giant" : "brawler";
  if (/brawl/i.test(style)) return roll < 0.68 ? "brawler" : roll < 0.86 ? "giant" : "power";
  return roll < 0.45 ? "power" : roll < 0.88 ? "brawler" : "giant";
};
export function measured(who, { build, style = "" }, female) {
  let seed = 2166136261;
  for (const ch of "body" + who) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  const pick = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 5; i++) pick();
  const kind = kindFor(build, style, pick());
  const { height, weight, strength, belly } = kinds[female ? "female" : "male"][kind];
  const [tall, heavy, strong, round] = [pick(), pick(), pick(), pick()];
  // Steps this small cannot be seen, and wrestlers who come out alike can then
  // share one body and one set of clothes.
  const step = (x, size) => Math.round(x / size) * size;
  return {
    kind,
    height: step(mix(...height, tall), 2),
    // Taller people weigh more.
    weight: step(mix(...weight, 0.55 * tall + 0.45 * heavy), 3),
    strength: step(mix(...strength, strong), 0.1),
    belly: step(mix(...belly, round), 0.25),
  };
}
// A body with nobody in particular in it: the middle of the range of its build, or
// of one kind from the lightest, 0, to the heaviest, 1.
export function typical(
  build,
  female,
  kind = { Lean: "flyer", Heavy: "power" }[build] ?? "rounder",
  at = 0.5,
) {
  const range = Object.entries(kinds[female ? "female" : "male"][kind]);
  return { kind, ...Object.fromEntries(range.map(([k, [a, b]]) => [k, mix(a, b, at)])) };
}
export const bodyKey = (build, { height, weight, strength, belly }) =>
  [build, height, weight, Math.round(10 * strength), Math.round(4 * belly)].join("-");

// Bodies are drawn equally tall, in metres. One of 2.08 m is a little slimmer for
// its weight here than it is in life, and its head a little smaller.
const figure = { male: 1.872, female: 1.816 };
const density = 1.04;
const kilos = ({ height, weight }, sex) => weight * ((100 * figure[sex]) / height) ** 3;
// Heads hardly grow with height: 23.6 cm from chin to crown on a man of 1.80 m,
// 21.9 on a woman of 1.67, and half a millimetre more for each centimetre. The
// packed heads are as tall as that, but they were stretched with their bodies, by
// an eighth from front to back. `back` stays where it is, on the canvas when they
// lie. Gives a scale, as seen, and what to add.
const heads = {
  male: { long: 23.6, at: 180, packed: 24.5, back: -0.04, up: 0.7153 },
  female: { long: 21.9, at: 167, packed: 23.6, back: -0.08, up: 0.7816 },
};
function headed({ height }, sex) {
  const { long, at, packed, back, up } = heads[sex];
  const k = (((long + 0.045 * (height - at)) / height) * 100 * figure[sex]) / packed;
  const tall = stature(sex === "female");
  const scale = [(k * tall) / 1.06, k, (k * tall) / 1.12];
  return { scale, add: [0, up * (1 - k), back * (1 - scale[2])] };
}

// Six whole bodies, as differences from the packed one: `slim`, `plain`, `cut`,
// `fit`, `mass` and `soft`, in that order. Both halves are alike and share points.
export function unpackShapes(bytes) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const [n, points, count] = [0, 2, 4].map((at) => data.getUint16(at, true));
  const slot = Uint16Array.from({ length: n }, (_, i) => data.getUint16(6 + 2 * i, true));
  const from = 6 + 2 * n;
  return Array.from({ length: count }, (_, s) => (i, k) => {
    return data.getInt16(from + 6 * (s * points + slot[i]) + 2 * k, true) / 12000;
  });
}
// How much of each shape, for a share of muscle and a load from -1 to 1.
function mixture(muscle, load) {
  const spare = Math.max(0, -load),
    over = Math.max(0, load),
    middle = 1 - spare - over;
  return [
    spare * (1 - muscle),
    middle * (1 - muscle),
    spare * muscle,
    middle * muscle,
    over * muscle,
    over * (1 - muscle),
  ];
}
function litres(at, index) {
  let sum = 0;
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [3 * index[k], 3 * index[k + 1], 3 * index[k + 2]];
    sum +=
      at[a] * (at[b + 1] * at[c + 2] - at[b + 2] * at[c + 1]) +
      at[a + 1] * (at[b + 2] * at[c] - at[b] * at[c + 2]) +
      at[a + 2] * (at[b] * at[c + 1] - at[b + 1] * at[c]);
  }
  return (1000 * sum) / 6;
}

// How much further the chest and the outside of the knee stand out than on the
// packed body, for whoever is laid across them. A rig of nobody in particular is
// known by its scale: the width of its build and the height of its frame.
const between = ({ x, y, z }, table) => {
  const [lean, athletic, heavy] = table[y < 0.96 ? 1 : 0];
  return x < girth.Athletic
    ? mix(lean, athletic, clamp((x - girth.Lean) / (girth.Athletic - girth.Lean)))
    : mix(athletic, heavy, clamp((x - girth.Athletic) / (girth.Heavy - girth.Athletic)));
};
export const chestDepth = (scale) =>
  scale.chest ??
  between(scale, [
    [-0.034, -0.004, 0.023],
    [-0.062, -0.047, -0.02],
  ]);
export const kneeDepth = (scale) =>
  scale.knee ??
  between(scale, [
    [-0.003, -0.001, 0],
    [-0.013, -0.012, -0.01],
  ]);

// The same, measured on one body. A hand that hooks a knee sinks into it a little.
function depths(out, rest, pivots, wide, female) {
  let [chest, was, knee] = [-1, -1, -1];
  for (let i = 0; i < rest.length; i += 3) {
    const y = rest[i + 1];
    if (y > 0.3 && y < 0.5 && Math.abs(rest[i]) < 0.2) {
      chest = Math.max(chest, out[i + 2]);
      was = Math.max(was, rest[i + 2]);
    } else if (y > 0.05 && y <= 0.3 && Math.abs(rest[i]) < 0.2)
      // A stomach that stands out further takes the weight, and gives a little.
      chest = Math.max(chest, out[i + 2] - 0.025);
    else if (rest[i] > 0 && Math.abs(y - pivots[9][1]) < 0.05)
      knee = Math.max(knee, (out[i] - pivots[9][0]) * wide);
  }
  return {
    chest: chest - was,
    knee: 0.55 * (knee - 0.074) - (female ? 0.0035 : 0),
  };
}

// Copies of a vertex along a UV cut are one point of skin.
function weld(position) {
  const ids = new Map(),
    point = new Uint16Array(position.length / 3);
  for (let i = 0; i < point.length; i++) {
    const key = position[3 * i] + "/" + position[3 * i + 1] + "/" + position[3 * i + 2];
    if (!ids.has(key)) ids.set(key, ids.size);
    point[i] = ids.get(key);
  }
  return { point, count: ids.size };
}
// The plain arrays of a packed body, for tools and tests that work on the skin
// without a canvas.
export function unpack(bytes) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = data.getUint32(0, true),
    end = 4 + 24 * n;
  const three = (from) =>
    Float32Array.from({ length: 3 * n }, (_, k) => {
      const at = 4 + 24 * Math.floor(k / 3) + from + 2 * (k % 3);
      return data.getInt16(at, true) / 12000;
    });
  const four = (from) =>
    Uint8Array.from({ length: 4 * n }, (_, k) => bytes[4 + 24 * (k >> 2) + from + (k & 3)]);
  return {
    position: three(0),
    normal: three(6),
    joints: four(16),
    weights: four(20),
    index: Uint16Array.from({ length: (bytes.byteLength - end) / 2 }, (_, k) =>
      data.getUint16(end + 2 * k, true),
    ),
  };
}
// Area-weighted normals of the welded surface.
function facing(position, index, { point, count }) {
  const sum = new Float32Array(3 * count);
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [3 * index[k], 3 * index[k + 1], 3 * index[k + 2]];
    const [ux, uy, uz] = [0, 1, 2].map((j) => position[b + j] - position[a + j]);
    const [vx, vy, vz] = [0, 1, 2].map((j) => position[c + j] - position[a + j]);
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let e = k; e < k + 3; e++) for (let j = 0; j < 3; j++) sum[3 * point[index[e]] + j] += n[j];
  }
  for (let p = 0; p < count; p++) {
    const l = Math.hypot(sum[3 * p], sum[3 * p + 1], sum[3 * p + 2]) || 1;
    for (let j = 0; j < 3; j++) sum[3 * p + j] /= l;
  }
  return sum;
}

// Turn a surface's own normals by as much as moving its points has turned it.
export function reshade(before, after, normal, index) {
  const skin = weld(before);
  const was = facing(before, index, skin),
    now = facing(after, index, skin);
  const turned = new Float32Array(normal.length);
  for (let i = 0; i < normal.length; i += 3) {
    const p = 3 * skin.point[i / 3];
    const v = [0, 1, 2].map((j) => normal[i + j] - was[p + j] + now[p + j]);
    const l = Math.hypot(...v) || 1;
    for (let j = 0; j < 3; j++) turned[i + j] = v[j] / l;
  }
  return turned;
}

// The shaped positions and normals of one packed body. `mesh` holds its plain
// arrays, weights in bytes, and `pivots` are the joints as [x, y, z]. `form` is
// the sculpted depth of the muscles at each vertex, in tenths of a millimetre,
// and `shapes` the bodies to blend. `size` is what `measured` gives.
export function physique(
  { position, normal, joints, weights, index, form, shapes },
  pivots,
  female,
  build,
  size = typical(build, female),
) {
  const sex = female ? "female" : "male";
  const n = position.length / 3;
  const skin = weld(position);
  const was = facing(position, index, skin);
  const tall = stature(female);
  const scale = new Vector3(girth[build] ?? girth.Athletic, tall, 1);
  // The shapes are laid on the joints an athletic body has. Limbs move from there
  // to this one's, as they are seen: on the figure at its full width.
  const seen = (joints, { x }) => joints.map((p) => [p.x * x, p.y, p.z]);
  const laid = new Vector3(girth.Athletic, tall, 1);
  const home = seen(restJoints(pivots, female, "Athletic", laid), laid),
    own = seen(restJoints(pivots, female, build, scale), scale);
  const shift = home.map((p, j) => own[j][0] - p[0]);
  // Hands and feet are as wide as they are deep, on every figure.
  const crown = headed(size, sex);

  // What each point does whatever the body weighs, as seen from the front, in
  // metres but for the height of a woman's figure.
  const base = new Float32Array(3 * n),
    share = new Float32Array(17);
  const part = new Float32Array(3 * n),
    necks = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) {
    // The middle line stays in the middle.
    const side = Math.sign(position[3 * i]);
    const [x, y, z] = [Math.abs(position[3 * i]), position[3 * i + 1], position[3 * i + 2]];
    share.fill(0);
    let move = 0,
      rise = 0,
      out = 0;
    for (let k = 4 * i; k < 4 * i + 4; k++) {
      const j = joints[k],
        w = weights[k] / 255;
      if (!w) continue;
      // Fingers follow the hand. Skin between the legs belongs to both.
      const mine = j > 16 ? 7 : j > 10 ? j - 6 : j;
      const other = j > 4 && j < 17 && j > 10 === side > 0 ? -1 : 1;
      share[mine] += w;
      if (mine === 5 || mine === 6) move += w * other * shift[mine];
      else if (mine === 8 || mine === 9) {
        const [from, to] = [home[mine], home[mine + 1]];
        const u = clamp((from[1] - y) / (from[1] - to[1]));
        move += w * other * mix(shift[mine], shift[mine + 1], u);
      } else if (mine === 4) {
        const { scale, add } = crown;
        move += w * (scale[0] * x - x);
        rise += w * (scale[1] * y + add[1] - y);
        out += w * (scale[2] * z + add[2] - z);
      } else if (mine === 7 || mine === 10) {
        // From the packed joint to where this body has it.
        const [from, to] = [pivots[mine], own[mine]];
        move += w * (to[0] + tall * (x - from[0]) - x);
        rise += w * (to[1] - from[1]);
        out += w * (to[2] + tall * (z - from[2]) - z);
      } else {
        // The girdle goes with the arms that hang from it, and below the waist
        // the hips with the legs.
        const girdle = smooth(x, 0.05, pivots[5][0]) * smooth(y, 0.1, 0.34);
        const seat = (1 - smooth(y, 0.02, 0.15)) * smooth(x, 0.02, pivots[8][0]);
        move += w * (shift[5] * girdle + shift[8] * seat);
      }
    }
    base[3 * i] = side * (x + move);
    base[3 * i + 1] = y + rise;
    base[3 * i + 2] = z + out;
    necks.set([share[4], share[5]], 2 * i);
    // Fat goes to the stomach and the hips first.
    const trunk = share[0] + share[1] + share[2] + share[3];
    part.set([trunk * (1 - smooth(y, 0.24, 0.44)), trunk, side], 3 * i);
  }
  const out = new Float32Array(3 * n);
  function blend(shares, round) {
    const used = shares.map((w, s) => [w, round[s] - w, shapes[s]]).filter(([w, more]) => w || more);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) {
        let by = 0;
        for (const [w, more, shape] of used) by += (w + more * part[3 * i]) * shape(i, k);
        out[3 * i + k] = base[3 * i + k] + (k ? by : part[3 * i + 2] * by);
      }
    return litres(out, index) * tall * density;
  }
  // Muscle follows strength. Then the load is changed until the scales agree,
  // and only a body that is still too light at the end of the range gets more
  // of both.
  const target = kilos(size, sex);
  let shares = null,
    weighed = 0;
  if (shapes) {
    let [low, high] = [-1, 1.25];
    for (let pass = 0; pass < 11; pass++) {
      const load = (low + high) / 2;
      shares = mixture(size.strength, load);
      weighed = blend(shares, mixture(size.strength * (1 - size.belly), load));
      if (weighed < target) low = load;
      else high = load;
    }
  } else out.set(base);

  // Wrestlers have the necks of people who train them, a good deal thicker than
  // the library's. Round its own middle, fading out under the jaw and little by
  // little into the shoulders, or it would stand over the slope in a fold.
  const [low, high] = [pivots[3], pivots[4]];
  const thick = female ? 0.17 : 0.13;
  for (let i = 0; i < n; i++) {
    const [head, arm] = necks.subarray(2 * i, 2 * i + 2);
    const [x, y] = [Math.abs(position[3 * i]), position[3 * i + 1]];
    const up = (y - low[1]) / (high[1] - low[1]);
    const throat =
      smooth(up, -0.55, 0.1) * (1 - head) ** 2 * (1 - smooth(x, 0.055, 0.135)) * (1 - smooth(arm, 0, 0.15));
    if (!throat) continue;
    const middle = low[2] + (high[2] - low[2]) * clamp(up, -0.4, 1) - 0.004;
    out[3 * i] *= 1 + throat * thick;
    // Behind and beside the windpipe. The jaw comes down close in front of it.
    out[3 * i + 2] += throat * thick * Math.min(out[3 * i + 2] - middle, 0.02);
  }

  // The sculpt adds the edges of the muscles. Fat covers them, and a woman's top
  // holds what is under it to its own shape.
  const cut = shares ? clamp(0.25 + 0.85 * size.strength - 0.9 * shares[5] - 0.25 * shares[4]) : 1;
  for (let i = 0; form && i < n; i++) {
    const [, trunk, side] = part.subarray(3 * i, 3 * i + 3);
    const [y, z] = [position[3 * i + 1], position[3 * i + 2]];
    const covered = female ? trunk * smooth(y, 0.2, 0.28) * smooth(z, -0.02, 0.06) : 0;
    const muscle = (form[i] / 10000) * cut * (female ? 0.45 : 1) * (1 - covered);
    const p = 3 * skin.point[i];
    for (let k = 0; k < 3; k++) out[3 * i + k] += was[p + k] * muscle;
  }
  // Back to the figure that is stretched when it is drawn.
  for (let i = 0; i < n; i++) out[3 * i] /= scale.x;
  const held = female ? flatten(out, position, index, skin) : null;
  // Turn the packed normals by as much as the welded surface has turned.
  const now = facing(out, index, skin);
  const turned = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    const p = 3 * skin.point[i];
    // Under the top the packed shading belongs to a shape that is gone.
    const fresh = held?.[skin.point[i]] ?? 0;
    const v = [0, 1, 2].map((j) => (normal[3 * i + j] - was[p + j]) * (1 - fresh) + now[p + j]);
    const l = Math.hypot(...v) || 1;
    for (let j = 0; j < 3; j++) turned[3 * i + j] = v[j] / l;
  }
  return {
    position: out,
    normal: turned,
    weighed,
    shares,
    cut,
    ...depths(out, position, pivots, scale.x, female),
    // What a head's own points are multiplied by, and what is added to them.
    skull: [crown.scale[0] / scale.x, crown.scale[1], crown.scale[2]],
    skullAt: crown.add,
  };
}

// Ring gear holds the chest flat and firm. Relax that part of the surface into
// one even shape under the top. Only its depth: the trim painted on it keeps
// its line. Returns how firmly each point was held.
function flatten(out, rest, index, { point, count }) {
  const links = Array.from({ length: count }, () => new Set());
  for (let k = 0; k < index.length; k += 3)
    for (let j = 0; j < 3; j++) {
      const a = point[index[k + j]],
        b = point[index[k + ((j + 1) % 3)]];
      if (a !== b) (links[a].add(b), links[b].add(a));
    }
  const spot = new Float32Array(3 * count),
    hold = new Float32Array(count);
  for (let i = 0; i < point.length; i++) {
    const p = point[i];
    for (let j = 0; j < 3; j++) spot[3 * p + j] = out[3 * i + j];
    const x = Math.abs(rest[3 * i]),
      y = rest[3 * i + 1],
      z = rest[3 * i + 2];
    hold[p] =
      (1 - smooth(x, 0.18, 0.23)) *
      smooth(y, 0.29, 0.37) *
      (1 - smooth(y, 0.51, 0.57)) *
      smooth(z, 0.04, 0.1);
  }
  const near = [...hold.keys()].filter((p) => hold[p]);
  const depth = Float32Array.from(hold, (_, p) => spot[3 * p + 2]);
  for (let pass = 0; pass < 420; pass++) {
    const from = depth.slice();
    for (const p of near) {
      let mean = 0;
      for (const q of links[p]) mean += from[q];
      depth[p] += 0.8 * hold[p] * (mean / links[p].size - from[p]);
    }
  }
  // Then one broad, even swell across it.
  for (const p of near) {
    const x = Math.abs(spot[3 * p]),
      y = spot[3 * p + 1];
    depth[p] += 0.066 * hold[p] * Math.exp(-(((x - 0.055) / 0.13) ** 2) - ((y - 0.425) / 0.105) ** 2);
  }
  for (let i = 0; i < point.length; i++) out[3 * i + 2] = depth[point[i]];
  return hold;
}
