// Ring gear as cloth. Each garment is cut out of the wearer's own body along
// its hem, stood off the skin, stretched across the hollows the way fabric
// spans them, and closed at the edge with the thickness of the cloth. It hangs
// on the same bones as the body under it, so it moves with every hold.
//
// Everything is worked out in the packed body's rest coordinates, metres from
// the hips, so one pattern fits every build.
import { BufferAttribute, BufferGeometry, MathUtils } from "../vendor/three/three.module.min.js";
import { wears } from "./ringside-wear.mjs";

const { clamp, smoothstep } = MathUtils;
// What the shader paints. The order is part of the mesh.
export const pieces = ["bottoms", "top", "knee", "elbow", "wrist", "boot", "mask", "shirt", "trousers"];

export const navel = (eyeLine) => (eyeLine > 0.8 ? 0.187 : 0.143);
export const waistline = (eyeLine) => navel(eyeLine) + (eyeLine > 0.8 ? 0.015 : 0.02);
// The hem of a cropped top.
export const cropline = (eyeLine) => navel(eyeLine) + 0.069;
const trunkHem = (x) => -0.142 + 0.4 * Math.max(x - 0.02, 0);
const legs = 0.36; // Nothing below the waist is further out than this but a hand.
const kneecap = -0.446;

// The front of the neckline scoops down. Both edges are in from the nearest seam.
function neckline([x, y, z], eyeLine) {
  const scoop = (1 - smoothstep(x, 0.025, 0.134)) * smoothstep(z, -0.043, 0.107);
  return (eyeLine - 0.156 - 0.107 * scoop - y) * (1 - 0.35 * scoop * smoothstep(x, 0.03, 0.06));
}
// Cut low under the arm, onto the ribs, so that a raised arm does not lift it.
const armhole = ([x, y]) => 0.288 - x - 0.16 * y - 0.028 * (1 - smoothstep(y, 0.42, 0.53));

// How far each garment reaches past a point, in metres: more than nothing where
// it covers the skin. `ease` is the room between skin and cloth, `taut` how much
// it spans a hollow, `open` a hem that hangs free, `band` a raised hem or belt,
// `firm` where the cloth holds its own even shape over what is under it.
export function garments({ wear = 0, kind = 0, pads = 0, official, mask, costume }, pivots, eyeLine) {
  const at = (i) => pivots[i].toArray();
  const [shoulder, elbow, wrist, ankle] = [5, 6, 7, 10].map(at);
  const along = (from, to) => {
    const axis = to.map((n, i) => n - from[i]),
      size = Math.hypot(...axis);
    return (p, start) => axis.reduce((sum, n, i) => sum + ((p[i] - start[i]) * n) / size, 0);
  };
  const forearm = along(elbow, wrist),
    sleeve = along(shoulder, wrist);
  const list = [];
  const add = (name, covers, more = {}) =>
    list.push({ name, covers, ease: () => 0.0035, taut: 0.92, ...more });
  const waist = waistline(eyeLine);
  const below = (p) => Math.min(waist - p[1], (legs - p[0]) * 2);

  if (official) {
    // Tucked in at the waist, with a round neck.
    const neck = ([x, y, z]) =>
      0.08 * (Math.hypot(x / 0.09, (y - eyeLine + 0.125) / 0.075, (z - 0.03) / 0.115) - 1);
    // Stay below the chin, which is as far from the neck as the shirt is.
    const chin = ([, y, z]) => eyeLine - (z > 0.1 ? 0.16 : 0.125) - y;
    add("shirt", (p) => Math.min(p[1] - waist + 0.022, neck(p), chin(p), (0.338 - p[0]) * 1.2), {
      ease: (p) =>
        0.003 + 0.006 * smoothstep(p[1], waist, waist + 0.08) + 0.008 * smoothstep(p[0], 0.24, 0.33),
      taut: 1,
      open: true,
    });
    add("trousers", (p) => Math.min(below(p), p[1] - ankle[1] - 0.035), {
      // Straight in the leg: clear of the calf, and over the top of the shoe.
      ease: (p) => 0.012 + 0.008 * smoothstep(-p[1], -0.03, 0.16) + 0.016 * smoothstep(-p[1], 0.2, 0.52),
      taut: 1,
      open: true,
      band: 0.036,
    });
  } else {
    const cut = wears[wear];
    // A singlet is either the mid-thigh kind or a bodysuit down to the boots.
    const long = kind > 0 || costume > 0;
    // Women's tops are firm across the chest, as sports tops are.
    const firm = ([x, y, z]) =>
      eyeLine > 0.8
        ? smoothstep(z, 0.02, 0.07) * smoothstep(y, 0.27, 0.33) * (1 - smoothstep(y, 0.56, 0.6))
        : 0;
    if (cut === "Singlet")
      add(
        "top",
        (p) => {
          const arm = p[1] > 0.045 || p[0] > legs ? armhole(p) : 1;
          const leg = long ? p[1] + 0.56 : p[1] + 0.262;
          return Math.min(neckline(p, eyeLine), arm, leg);
        },
        { firm },
      );
    if (cut === "Trunks")
      add("bottoms", (p) => Math.min(below(p), (p[1] - trunkHem(p[0])) * 0.93), { band: 0.044 });
    if (cut === "Tights" || cut === "Top and tights")
      add("bottoms", (p) => Math.min(below(p), p[1] + 0.56), { band: 0.044 });
    if (cut === "Shorts")
      add("bottoms", (p) => Math.min(below(p), p[1] + 0.258), {
        ease: (p) =>
          0.004 + 0.021 * clamp((0.05 - p[1]) / 0.31, 0, 1) * (0.45 + 0.55 * smoothstep(p[0], 0.03, 0.12)),
        taut: 1,
        open: true,
        band: 0.044,
      });
    if (cut === "Top and tights")
      add("top", (p) => Math.min(p[1] - cropline(eyeLine), neckline(p, eyeLine), armhole(p)), {
        band: 0,
        firm,
      });
    if (cut === "Trunks" || cut === "Shorts" || (cut === "Singlet" ? !long : kind === 1))
      add("knee", (p) => Math.min(0.074 - Math.abs(p[1] - kneecap), (legs - p[0]) * 2), {
        // A sleeve of neoprene with a shaped pad over the kneecap.
        ease: ([x, y, z]) => {
          const r = Math.hypot((x - 0.18) * 13, (y - kneecap) / 0.056);
          return 0.0065 + 0.011 * (1 - smoothstep(r, 0.55, 1.05)) * smoothstep(z, 0.04, 0.09);
        },
      });
    if (wear && pads)
      add("elbow", (p) => (p[0] < 0.3 || (pads > 1 && p[3] < 0) ? -1 : 0.056 - Math.abs(sleeve(p, elbow))), {
        ease: (p) =>
          0.005 + 0.007 * (1 - smoothstep(Math.hypot(...elbow.map((n, i) => p[i] - n)), 0.05, 0.075)),
      });
    add(
      "wrist",
      (p) => {
        if (p[0] < 0.44) return -1;
        const reach = forearm(p, wrist);
        return Math.min(reach + 0.093, 0.061 - reach);
      },
      { ease: () => 0.0024, taut: 0.5 },
    );
    // The shaft of the boot, over the leg and down inside the foot of it.
    add("boot", (p) => Math.min(-0.526 - p[1], p[1] - ankle[1] - 0.05, (legs - p[0]) * 2), {
      // It widens at the bottom to meet the foot.
      ease: (p) =>
        0.0055 +
        0.002 * smoothstep(p[1], -0.56, -0.53) +
        0.006 * (1 - smoothstep(p[1], ankle[1] + 0.05, ankle[1] + 0.115)),
      taut: 1,
      band: 0.026,
    });
  }
  if (mask)
    add(
      "mask",
      ([x, y, z]) => {
        const face = y - eyeLine;
        if (z < 0.1) return face + 0.121;
        const eye = (Math.hypot((x - 0.034) / 0.027, face / 0.013) - 1) * 0.013;
        const mouth = (Math.hypot(x / 0.037, (face + 0.061) / 0.023) - 1) * 0.023;
        return Math.min(face + 0.121, eye, mouth);
      },
      { ease: () => 0.0022, taut: 0.6 },
    );
  return list;
}

// Ease a stretch of cloth towards the average height of the cloth within reach.
// `share` is how far each point may go along: nothing at the edges, all the way in
// the middle. Points stand closer together in some places than others, so each
// counts for the cloth it stands for.
function round(points, share, reach = 0.05) {
  const about = points.filter((v) => v.rest[2] > 0),
    count = about.length;
  const at = new Float64Array(3 * count),
    size = new Float64Array(count);
  const nearness = (i, j) => {
    const x = at[3 * i] - at[3 * j],
      y = at[3 * i + 1] - at[3 * j + 1],
      z = at[3 * i + 2] - at[3 * j + 2];
    const d = 1 - (x * x + y * y + z * z) / (reach * reach);
    return d > 0 ? d * d : 0;
  };
  about.forEach((v, i) => at.set(v.at, 3 * i));
  for (let i = 0; i < count; i++) {
    let crowd = 0;
    for (let j = 0; j < count; j++) crowd += nearness(i, j);
    size[i] = 1 / crowd;
  }
  about.forEach((v, i) => {
    const part = share(v);
    if (part <= 0) return;
    const middle = [0, 0, 0],
      out = [0, 0, 0];
    let all = 0;
    for (let j = 0; j < count; j++) {
      const w = nearness(i, j) * size[j];
      if (!w) continue;
      all += w;
      for (let k = 0; k < 3; k++) {
        middle[k] += w * at[3 * j + k];
        out[k] += w * about[j].n[k];
      }
    }
    const long = Math.hypot(...out);
    const move = out.reduce((sum, n, k) => sum + (middle[k] / all - at[3 * i + k]) * (n / long), 0);
    v.at = v.at.map((x, k) => x + (part * move * out[k]) / long);
  });
}

// Cut one garment from the close body and fit it. `mesh` holds plain arrays.
function tailor(mesh, garment, id, out) {
  const { position, normal, rest, uv, joints, weights, index, point } = mesh;
  const { covers, ease, taut, open, firm, band = 0.012 } = garment;
  // Corners in use: a body vertex, or a new one on an edge crossed by a seam.
  const V = [];
  const known = new Map();
  const place = (p) => [Math.abs(p[0]), p[1], p[2], p[0]];
  function corner(i) {
    let k = known.get(i);
    if (k !== undefined) return k;
    const at = [rest[3 * i], rest[3 * i + 1], rest[3 * i + 2]];
    const bones = new Map();
    for (let j = 4 * i; j < 4 * i + 4; j++)
      if (weights[j]) bones.set(joints[j], (bones.get(joints[j]) || 0) + weights[j]);
    known.set(i, (k = V.length));
    V.push({
      group: point[i],
      d: depth[point[i]],
      rest: at,
      p: [position[3 * i], position[3 * i + 1], position[3 * i + 2]],
      n: [normal[3 * i], normal[3 * i + 1], normal[3 * i + 2]],
      uv: [uv[2 * i], uv[2 * i + 1]],
      bones,
    });
    return k;
  }
  // The distance in from the hem is asked once for each point of the body.
  const depth = (mesh.depths[id] ??= new Float32Array(mesh.points).fill(NaN));
  for (let i = 0; i < point.length; i++)
    if (Number.isNaN(depth[point[i]])) {
      const d = covers(place(rest.subarray(3 * i, 3 * i + 3)));
      depth[point[i]] = Math.abs(d) < 2e-4 ? 2e-4 : d;
    }
  let faces = [];
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [index[k], index[k + 1], index[k + 2]];
    if (Math.max(depth[point[a]], depth[point[b]], depth[point[c]]) > 0)
      faces.push([corner(a), corner(b), corner(c)]);
  }
  if (!faces.length) return;

  // Score the cloth along a line of equal depth, so an edge or a band is exact
  // whatever the body's triangles do there.
  let groups = mesh.points;
  const grouped = new Map();
  function score(level, keep) {
    const cuts = new Map();
    const mid = (a, b) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (cuts.has(key)) return cuts.get(key);
      const [A, B] = V[a].group < V[b].group ? [V[a], V[b]] : [V[b], V[a]];
      const u = (level - A.d) / (B.d - A.d);
      const mix = (p, q) => p.map((n, i) => n + (q[i] - n) * u);
      const name = A.group * 1e7 + B.group;
      if (!grouped.has(name)) grouped.set(name, groups++);
      const bones = new Map();
      for (const [end, share] of [
        [A, 1 - u],
        [B, u],
      ])
        for (const [j, w] of end.bones) bones.set(j, (bones.get(j) || 0) + w * share);
      const n = mix(A.n, B.n),
        size = Math.hypot(...n);
      cuts.set(key, V.length);
      V.push({
        group: grouped.get(name),
        d: level,
        rest: mix(A.rest, B.rest),
        p: mix(A.p, B.p),
        n: n.map((x) => x / size),
        uv: mix(A.uv, B.uv),
        bones,
      });
      return V.length - 1;
    };
    const next = [];
    for (const f of faces) {
      const over = f.filter((i) => V[i].d > level).length;
      if (over === 3 || (!over && keep)) next.push(f);
      if (over === 3 || !over) continue;
      // Turn the triangle until the odd one out comes first.
      const lone = over === 1;
      const s = f.findIndex((i) => V[i].d > level === lone);
      const [a, b, c] = [f[s], f[(s + 1) % 3], f[(s + 2) % 3]];
      const ab = V[b].d === level ? b : mid(a, b),
        ac = V[c].d === level ? c : mid(a, c);
      const tip = [[a, ab, ac]],
        base = [];
      if (ab !== b) base.push([ab, b, c]);
      if (ac !== c) base.push([ab, c, ac]);
      if (lone || keep) next.push(...tip);
      if (!lone || keep) next.push(...base);
    }
    faces = next.filter(([a, b, c]) => a !== b && b !== c && a !== c);
  }
  score(0, false);
  if (band) {
    score(band, true);
    score(band + 0.0025, true);
  }

  // One height for each point, shared by the copies on either side of a UV seam.
  const used = new Map();
  for (const f of faces)
    for (const i of f) if (!used.has(V[i].group)) used.set(V[i].group, { ...V[i], near: new Set() });
  for (const [a, b, c] of faces)
    for (const [i, j] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      used.get(V[i].group).near.add(V[j].group);
      used.get(V[j].group).near.add(V[i].group);
    }
  const points = [...used.values()];
  for (const v of points) {
    v.least = ease(place(v.rest));
    v.h = v.least;
    v.beside = [...v.near].map((g) => used.get(g));
  }
  const free = points.filter((v) => v.d > 0.004);
  points.forEach((v, i) => (v.place = i));
  // The sides of a pit such as the navel face each other. Cloth stands off the
  // body the way the whole neighbourhood faces.
  if (taut > 0.9)
    for (let pass = 0; pass < 12; pass++) {
      const turned = new Float64Array(3 * free.length);
      free.forEach((v, i) => {
        let [x, y, z] = v.n;
        for (const { n } of v.beside) {
          x += n[0];
          y += n[1];
          z += n[2];
        }
        turned.set([x, y, z], 3 * i);
      });
      free.forEach((v, i) => {
        const [x, y, z] = turned.subarray(3 * i, 3 * i + 3),
          size = Math.sqrt(x * x + y * y + z * z);
        v.n = [x / size, y / size, z / size];
      });
    }
  // Cloth is drawn towards its neighbours, but only along the way out of the
  // skin. Everything in that but the heights stays the same from pass to pass.
  const height = Float64Array.from(points, (v) => v.h),
    from = new Uint32Array(free.length + 1),
    beside = [],
    along = [],
    rise = new Float64Array(free.length);
  free.forEach((v, i) => {
    const [px, py, pz] = v.p,
      [nx, ny, nz] = v.n;
    for (const w of v.beside) {
      beside.push(w.place);
      along.push(w.n[0] * nx + w.n[1] * ny + w.n[2] * nz);
      rise[i] += (w.p[0] - px) * nx + (w.p[1] - py) * ny + (w.p[2] - pz) * nz;
    }
    from[i + 1] = beside.length;
  });
  const settle = (passes, share, low, high) => {
    for (let pass = 0; pass < passes; pass++)
      for (let i = 0; i < free.length; i++) {
        const v = free[i],
          h = height[v.place];
        let sum = rise[i];
        for (let k = from[i]; k < from[i + 1]; k++) sum += along[k] * height[beside[k]];
        const pull = sum / (from[i + 1] - from[i]) - h;
        height[v.place] = clamp(h + share * pull, low(v), high(v));
      }
  };
  // Cloth has no use for the smallest shapes under it. Smooth those away first,
  // even a little below the skin once far enough in that it is not drawn.
  if (taut > 0.9) {
    settle(
      30,
      0.8,
      (v) => (open ? 0.0025 : v.least - 0.009 * smoothstep(v.d, 0.01, 0.022)),
      (v) => v.least + 0.009,
    );
    for (const v of free) v.least = Math.min(v.least, height[v.place]);
  }
  settle(
    140,
    0.95,
    (v) => v.least,
    (v) => v.least + 0.045,
  );
  for (const v of points) v.h = height[v.place];
  for (const v of points) {
    v.h = v.least + taut * (v.h - v.least);
    // A belt or bound edge is a second layer.
    if (band) v.h += 0.0012 * (1 - smoothstep(v.d, band, band + 0.0025));
    v.at = v.p.map((n, k) => n + v.n[k] * v.h);
    v.facing = [0, 0, 0];
  }
  // Firm cloth rounds off what is under it. It moves in and out only: sliding it
  // along the body would bend the seams.
  if (firm) round(points, (v) => firm(place(v.rest)) * smoothstep(v.d, 0.004, 0.02));
  // The body has many more points around the navel than beside it, which leaves a
  // small step in the cloth. Span the whole spot from its edge, and lay the
  // weave across it evenly, so that a waistband runs straight over it.
  const pit = navel(mesh.eyeLine);
  const spot = free.filter((v) => v.rest[2] > 0.08 && Math.hypot(v.rest[0], v.rest[1] - pit) < 0.03);
  if (taut > 0.9)
    for (let pass = 0; pass < 200; pass++)
      for (const v of spot) {
        const middle = (of) => v.beside.reduce((sum, w) => sum + of(w), 0) / v.beside.length;
        v.at = v.at.map((_, k) => middle((w) => w.at[k]));
        v.rest = v.rest.map((_, k) => middle((w) => w.rest[k]));
        v.d = middle((w) => w.d);
      }

  // Write the corners, then turn the hem in: down to the skin, or a lip.
  const first = out.position.length / 3;
  const write = (v, at, d, height, weave = v.rest) => {
    out.position.push(...at);
    out.rest.push(...weave);
    out.uv.push(...v.uv);
    out.cloth.push(id, d, height);
    const bones = [...v.bones].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4);
    const total = bones.reduce((sum, [, w]) => sum + w, 0);
    for (let k = 0; k < 4; k++) {
      out.joints.push(bones[k]?.[0] ?? 0);
      out.weights.push((bones[k]?.[1] ?? 0) / total);
    }
  };
  const row = new Map();
  const slot = (i) => {
    if (!row.has(i)) {
      row.set(i, out.position.length / 3);
      const v = used.get(V[i].group);
      write(V[i], v.at, v.d, v.h, v.rest);
      out.owner.push(v);
    }
    return row.get(i);
  };
  const edges = new Map();
  for (const f of faces) {
    out.index.push(...f.map(slot));
    for (let k = 0; k < 3; k++) {
      const [a, b] = [f[k], f[(k + 1) % 3]];
      if (V[a].d === 0 && V[b].d === 0) edges.set(a * 1e6 + b, [a, b]);
    }
  }
  const lips = new Map(),
    sides = new Map();
  const lip = (i) => {
    if (!lips.has(i)) {
      const v = used.get(V[i].group);
      if (!sides.has(v)) {
        const h = open ? v.h - 0.0022 : 0.0004;
        sides.set(v, { at: v.p.map((n, k) => n + v.n[k] * h), facing: [0, 0, 0], h });
      }
      const low = sides.get(v);
      lips.set(i, out.position.length / 3);
      write(V[i], low.at, -v.h, low.h);
      out.owner.push(low);
    }
    return lips.get(i);
  };
  for (const [a, b] of edges.values()) {
    out.index.push(slot(b), slot(a), lip(a));
    out.index.push(slot(b), lip(a), lip(b));
  }
  return first;
}

// The wearer's whole outfit as one mesh, and how deep under it each vertex of
// the body lies. `close` is the finer body, whose first vertices are the body's.
export function dressUp(close, count, setup, pivots, eyeLine) {
  const { position, normal, rest, uv, joints, weights } = close.attributes;
  // Copies of one point on either side of a UV seam share a number.
  const point = new Uint32Array(position.count),
    seen = new Map();
  for (let i = 0; i < point.length; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => Math.round((rest.array[3 * i + k] + 1.5) * 1e5));
    const key = (x * 3e5 + y) * 1e5 + (z % 1e5);
    if (!seen.has(key)) seen.set(key, seen.size);
    point[i] = seen.get(key);
  }
  const mesh = {
    position: position.array,
    normal: normal.array,
    rest: rest.array,
    uv: uv.array,
    joints: joints.array,
    weights: weights.array,
    index: close.index.array,
    point,
    points: seen.size,
    depths: [],
    eyeLine,
  };
  const out = { position: [], rest: [], uv: [], cloth: [], joints: [], weights: [], index: [], owner: [] };
  const under = new Float32Array(count).fill(-0.05);
  for (const garment of garments(setup, pivots, eyeLine)) {
    const id = pieces.indexOf(garment.name);
    tailor(mesh, garment, id, out);
    // Skin shows some way up an open leg or sleeve, so keep more of it there.
    const loose = garment.open ? 0.045 : 0;
    for (let i = 0; i < count; i++)
      under[i] = Math.max(under[i], Math.min(0.05, mesh.depths[id][point[i]] - loose));
  }
  // The foot is inside the moulded part of the boot.
  for (let i = 0; i < count; i++) if (rest.array[3 * i + 1] < pivots[10].y + 0.06) under[i] = 0.05;
  // Smooth normals over the finished cloth, rounding the turned hem.
  const { owner, index } = out;
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [owner[index[k]], owner[index[k + 1]], owner[index[k + 2]]];
    const u = b.at.map((n, i) => n - a.at[i]),
      v = c.at.map((n, i) => n - a.at[i]);
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const corner of [a, b, c]) for (let i = 0; i < 3; i++) corner.facing[i] += face[i];
  }
  const normals = new Float32Array(out.position.length);
  owner.forEach(({ facing }, i) => {
    const size = Math.hypot(...facing) || 1;
    for (let k = 0; k < 3; k++) normals[3 * i + k] = facing[k] / size;
  });
  const g = new BufferGeometry();
  const set = (name, array, size) => g.setAttribute(name, new BufferAttribute(array, size));
  set("position", new Float32Array(out.position), 3);
  set("normal", normals, 3);
  set("rest", new Float32Array(out.rest), 3);
  set("uv", new Float32Array(out.uv), 2);
  set("cloth", new Float32Array(out.cloth), 3);
  set("joints", new Uint8Array(out.joints), 4);
  set("weights", new Float32Array(out.weights), 4);
  g.setIndex(new BufferAttribute(new Uint32Array(index), 1));
  return { geometry: g, under };
}
