// What a wrestler wears to the ring: a vest, a biker jacket, a track top, a
// long coat, a boxing robe with a hood or a satin robe. It comes off before
// the opening bell.
//
// The upper part is cut from the wearer's own body and eased away from it, so
// the sleeves bend with the arms and no pattern has to be fitted by hand. From
// the hips down it is loose cloth, hung again from the pose on every frame.
import * as T from "../vendor/three/three.module.min.js";
import { castLayer, gelLight, keyLight } from "./ringside-keylight.mjs";
import { fleshUniforms, rigJoint } from "./ringside-flesh.mjs";
import { coatBack } from "./ringside-marks.mjs";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const mix = (a, b, u) => a + (b - a) * u;

// How each garment is cut. Lengths are in metres. `gap` is half the opening at
// the hips and at the chest, `ease` the room under the cloth on the body, in
// the sleeve and at the cuff, `skirt` how far it hangs below the hips, `flare`
// how much wider it gets on the way down, `sleeve` how far down the forearm.
export const cuts = {
  vest: { crumple: 0.5, gap: [0.075, 0.07], ease: [0.015], skirt: 0.075, flare: 0.05, collar: "stand" },
  biker: {
    crumple: 0.8,
    gap: [0.085, 0.07],
    ease: [0.018, 0.021, 0.014],
    skirt: 0.09,
    flare: 0.05,
    collar: "fold",
    sleeve: 0.93,
  },
  track: {
    crumple: 1,
    gap: [0.06, 0.055],
    ease: [0.02, 0.025, 0.012],
    skirt: 0.11,
    flare: 0,
    collar: "stand",
    sleeve: 0.95,
  },
  coat: {
    crumple: 0.9,
    gap: [0.1, 0.075],
    ease: [0.02, 0.024, 0.024],
    skirt: 0.72,
    flare: 0.13,
    collar: "fold",
    sleeve: 0.95,
  },
  hood: {
    crumple: 1.25,
    gap: [0.085, 0.065],
    ease: [0.022, 0.026, 0.036],
    skirt: 0.5,
    flare: 0.11,
    collar: "hood",
    sleeve: 0.86,
  },
  robe: {
    crumple: 1.25,
    gap: [0.095, 0.07],
    ease: [0.02, 0.028, 0.05],
    skirt: 0.78,
    flare: 0.13,
    collar: "shawl",
    sleeve: 0.84,
  },
};
export const fabrics = ["leather", "satin", "wool", "sequin"];

// Outward and upward from the neckline, in metres.
const collars = {
  stand: [
    [0, 0],
    [0.002, 0.016],
    [0.006, 0.032],
    [0.012, 0.046],
  ],
  fold: [
    [0, 0],
    [0.001, 0.022],
    [0.006, 0.037],
    [0.018, 0.037],
    [0.031, 0.014],
    [0.04, -0.016],
  ],
  shawl: [
    [0, 0],
    [0.003, 0.016],
    [0.014, 0.027],
    [0.029, 0.018],
    [0.037, -0.008],
    [0.038, -0.034],
  ],
  hood: [
    [0, 0],
    [0.004, 0.02],
    [0.02, 0.036],
    [0.048, 0.026],
    [0.066, -0.012],
    [0.06, -0.062],
    [0.034, -0.105],
  ],
};

// ----------------------------------------------------------------------------
// Who wears what
// ----------------------------------------------------------------------------

const hex = /^#[0-9a-f]{6}$/i;
const shadeOf = (c) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  return 0.3 * r + 0.59 * g + 0.11 * b;
};
const blend = (a, b, u) =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), u))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

// Out of ten, by how somebody works. Some always come out as they are.
const wardrobes = [
  [
    /power|monster|heavy/i,
    ["coat", "vest", "vest", "biker", "hood", "coat", "none", "none", "biker", "vest"],
  ],
  [/brawl/i, ["biker", "vest", "biker", "vest", "coat", "hood", "none", "biker", "vest", "none"]],
  [/fly|lucha|aerial/i, ["robe", "hood", "track", "robe", "vest", "track", "robe", "hood", "none", "track"]],
  [/strik|kick/i, ["hood", "hood", "track", "vest", "hood", "robe", "biker", "track", "none", "hood"]],
  [/show|charis/i, ["robe", "robe", "coat", "robe", "biker", "robe", "coat", "robe", "robe", "vest"]],
];
const everyone = ["track", "robe", "track", "hood", "coat", "vest", "biker", "robe", "none", "track"];

// The same wrestler always walks out in the same thing. It is worked out from
// who they are and never saved.
export function walkoutWear(actor) {
  const look = actor?.look;
  if (!look || look.official) return null;
  let h = 2166136261;
  for (const ch of "walkout " + (actor.uid || actor.name || look.photo || ""))
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x45d9f3b) >>> 0;
  const list = wardrobes.find(([style]) => style.test(look.style || ""))?.[1] ?? everyone;
  const cut = list[(h >>> 4) % 10];
  if (cut === "none") return null;
  const gear = hex.test(look.gear || "") ? look.gear : "#394156";
  const accent = hex.test(look.accent || "") ? look.accent : "#f2eee2";
  const dark = blend(gear, "#0d0e13", 0.86);
  const alternate = (h >>> 11) % 3;
  const satin = cut === "robe" || cut === "hood" || (cut === "track" && alternate === 0);
  const fabric = satin
    ? cut === "robe" && (h >>> 14) % 4 === 0
      ? "sequin"
      : "satin"
    : cut === "track" || (cut === "coat" && alternate === 0)
      ? "wool"
      : "leather";
  // Leather and wool stay near black with a hint of the gear. Satin takes it whole.
  let colour = satin ? blend(gear, "#0d0e13", shadeOf(gear) > 0.6 ? 0.28 : 0.08) : dark;
  if (fabric === "leather" && alternate === 1) colour = blend("#3a2216", "#0d0e13", 0.25);
  if (cut === "track") colour = alternate === 1 ? dark : blend(gear, "#0d0e13", 0.3);
  let trim = satin && shadeOf(accent) - shadeOf(colour) < 0.18 ? "#e9d9a6" : accent;
  if (!satin && cut !== "track") trim = blend(gear, "#ffffff", 0.12);
  // A boxing robe is edged in black, unless it is dark itself.
  if (cut === "hood" && shadeOf(colour) > 0.2) trim = "#17161b";
  return {
    cut,
    fabric,
    colour,
    trim,
    lining: satin ? blend(accent, gear, 0.6) : blend(gear, "#14151b", 0.45),
  };
}

// ----------------------------------------------------------------------------
// Cutting the cloth
// ----------------------------------------------------------------------------

const limb = (from, to) => (joint) => {
  const j = rigJoint(joint);
  return j > 16 ? from === 5 : (j >= from && j <= to) || (j >= from + 6 && j <= to + 6);
};
const armJoints = limb(5, 7),
  legJoints = limb(8, 10);
const marks = { neck: 1, front: 2, hem: 4, cuff: 8 };

const spotOf = (attribute, i) =>
  [attribute.getX(i), attribute.getY(i), attribute.getZ(i)].map((x) => Math.round(x * 24000)).join();

// Where the ring gear lies over each point of the skin.
function layer(clothes) {
  const spots = new Map();
  if (!clothes) return spots;
  const { position, rest, cloth } = clothes.attributes;
  for (let i = 0; i < position.count; i++) {
    if (cloth.getY(i) < 0) continue; // Turned in at the hem.
    const key = spotOf(rest, i);
    if (!spots.has(key)) spots.set(key, []);
    spots.get(key).push([position.getX(i), position.getY(i), position.getZ(i)]);
  }
  return spots;
}

// Join the body's vertices across its texture seams.
function weld({ attributes: { position, normal, joints, weights, rest }, index }, clothes) {
  const spots = layer(rest && clothes);
  const seen = new Map(),
    ids = new Uint32Array(position.count),
    points = [];
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = at.map((x) => Math.round(x * 24000)).join();
    let id = seen.get(key);
    if (id === undefined) {
      seen.set(key, (id = points.length));
      const bones = new Map();
      for (let k = 0; k < 4; k++) {
        const w = weights.getComponent(i, k),
          j = joints.getComponent(i, k);
        if (w) bones.set(j, (bones.get(j) || 0) + w);
      }
      points.push({
        at,
        n: [0, 0, 0],
        bones,
        mark: 0,
        worn: 0,
        over: spots.size && spots.get(spotOf(rest, i)),
      });
    }
    ids[i] = id;
    const n = points[id].n;
    n[0] += normal.getX(i);
    n[1] += normal.getY(i);
    n[2] += normal.getZ(i);
  }
  const faces = [];
  for (let k = 0; k < index.count; k += 3) {
    const face = [0, 1, 2].map((c) => ids[index.getX(k + c)]);
    if (new Set(face).size === 3) faces.push(face);
  }
  for (const p of points) {
    const l = Math.hypot(...p.n) || 1;
    p.n = p.n.map((x) => x / l);
    for (const spot of p.over || [])
      p.worn = Math.max(
        p.worn,
        spot.reduce((sum, x, k) => sum + (x - p.at[k]) * p.n[k], 0),
      );
    p.arm = 0;
    for (const [j, w] of p.bones) if (armJoints(j)) p.arm += w;
  }
  return { points, faces };
}

// Keep the side of the cloth where `inside` is positive, with a clean edge.
function trim({ points, faces }, inside, mark) {
  const value = points.map(inside);
  const edges = new Map(),
    kept = [];
  const between = (a, b) => {
    const key = a < b ? a + "," + b : b + "," + a;
    let id = edges.get(key);
    if (id === undefined) {
      const [p, q] = [points[a], points[b]];
      const u = value[a] / (value[a] - value[b]);
      const lerp = (x, y) => x.map((v, i) => mix(v, y[i], u));
      const bones = new Map();
      for (const [j, w] of p.bones) bones.set(j, w * (1 - u));
      for (const [j, w] of q.bones) bones.set(j, (bones.get(j) || 0) + w * u);
      const n = lerp(p.n, q.n),
        l = Math.hypot(...n) || 1;
      id = points.length;
      points.push({
        at: lerp(p.at, q.at),
        n: n.map((x) => x / l),
        bones,
        arm: mix(p.arm, q.arm, u),
        worn: mix(p.worn, q.worn, u),
        mark: (p.mark & q.mark) | mark,
      });
      edges.set(key, id);
    }
    return id;
  };
  for (const face of faces) {
    const shape = [];
    for (let k = 0; k < 3; k++) {
      const a = face[k],
        b = face[(k + 1) % 3];
      if (value[a] > 0) shape.push(a);
      if (value[a] > 0 !== value[b] > 0) shape.push(between(a, b));
    }
    for (let k = 2; k < shape.length; k++) kept.push([shape[0], shape[k - 1], shape[k]]);
  }
  return { points, faces: kept };
}

// Split every face in four, for folds finer than the body underneath.
function refine({ points, faces }) {
  const middle = new Map();
  const half = (a, b) => {
    const key = a < b ? a + "," + b : b + "," + a;
    if (!middle.has(key)) {
      const [p, q] = [points[a], points[b]];
      const bones = new Map([...p.bones].map(([j, w]) => [j, w / 2]));
      for (const [j, w] of q.bones) bones.set(j, (bones.get(j) || 0) + w / 2);
      const n = p.n.map((x, k) => x + q.n[k]),
        l = Math.hypot(...n) || 1;
      middle.set(key, points.length);
      points.push({
        at: p.at.map((x, k) => (x + q.at[k]) / 2),
        n: n.map((x) => x / l),
        bones,
        arm: (p.arm + q.arm) / 2,
        worn: (p.worn + q.worn) / 2,
        mark: p.mark & q.mark,
      });
    }
    return middle.get(key);
  };
  const split = faces.flatMap(([a, b, c]) => {
    const [d, e, f] = [half(a, b), half(b, c), half(c, a)];
    return [
      [a, d, f],
      [d, b, e],
      [f, e, c],
      [d, e, f],
    ];
  });
  return { points, faces: split };
}

function compact({ points, faces }) {
  const ids = new Map(),
    list = [];
  const use = (i) => {
    if (!ids.has(i)) {
      ids.set(i, list.length);
      list.push(points[i]);
    }
    return ids.get(i);
  };
  return { faces: faces.map((f) => f.map(use)), points: list };
}

// Edges with cloth on one side only, in the direction of their face.
function borders(faces) {
  const once = new Map();
  for (const f of faces)
    for (let k = 0; k < 3; k++) {
      const a = f[k],
        b = f[(k + 1) % 3];
      const back = b + "," + a;
      if (once.has(back)) once.delete(back);
      else once.set(a + "," + b, [a, b]);
    }
  return [...once.values()];
}
// The longest run of border edges with a mark at both ends, in order.
function chain(edges, points, mark) {
  const next = new Map(edges.filter(([a, b]) => points[a].mark & points[b].mark & mark));
  const ends = new Set(next.values());
  let best = [];
  for (const start of next.keys()) {
    if (ends.has(start)) continue;
    const run = [start];
    while (next.has(run.at(-1)) && run.length < 999) run.push(next.get(run.at(-1)));
    if (run.length > best.length) best = run;
  }
  return best;
}

// How far the cloth stands off at each height and angle round the body. It
// falls straight from the widest part above instead of following the waist.
function hang(points, centre, top, bottom, ease, taper) {
  const sectors = 48,
    step = 0.02;
  const rows = Math.ceil((top - bottom) / step) + 1;
  const table = Array.from({ length: rows }, () => new Float32Array(sectors));
  const turn = (x, z) => ((Math.atan2(x, z - centre) / (2 * Math.PI) + 1) % 1) * sectors;
  for (const { at, arm, worn } of points) {
    if (arm > 0.35) continue;
    const row = (top - at[1]) / step;
    if (row < -1.2 || row > rows) continue;
    const s = turn(at[0], at[2]),
      r = Math.hypot(at[0], at[2] - centre) + ease + worn;
    for (let i = Math.max(0, Math.floor(row - 0.2)); i <= Math.min(rows - 1, Math.ceil(row + 0.2)); i++)
      for (const j of [Math.floor(s), Math.floor(s) + 1])
        table[i][j % sectors] = Math.max(table[i][j % sectors], r);
  }
  table.forEach((row, i) => {
    // No point fell in some narrow sectors. Bridge them from either side.
    for (let j = 0; j < sectors; j++) {
      if (row[j]) continue;
      const near = (d) => {
        for (let k = 1; k < sectors; k++)
          if (row[(j + d * k + sectors * 9) % sectors]) return row[(j + d * k + sectors * 9) % sectors];
        return 0.17;
      };
      row[j] = (near(1) + near(-1)) / 2;
    }
    for (let pass = 0; pass < 2; pass++) {
      const from = Float32Array.from(row);
      for (let j = 0; j < sectors; j++)
        row[j] = Math.max(from[j], (from[(j + 1) % sectors] + from[(j + sectors - 1) % sectors]) / 2);
    }
    if (i) for (let j = 0; j < sectors; j++) row[j] = Math.max(row[j], table[i - 1][j] - taper * step);
  });
  return (x, y, z) => {
    const s = turn(x, z),
      row = clamp((top - y) / step, 0, rows - 1.001);
    const [i, j] = [Math.floor(row), Math.floor(s)];
    const at = (k) => mix(table[k][j % sectors], table[k][(j + 1) % sectors], s - j);
    return mix(at(i), at(i + 1), row - i);
  };
}

const made = new Map();
// The pattern for one body and one cut, shared by everybody who wears it. It
// goes on over the ring gear: `under` is that mesh, whose `fit` says who it fits.
export function pattern(geometry, pivots, name, female = false, belted = false, under = null) {
  const key = name + (female ? "-f" : "-m") + (belted ? "-belt" : "") + (under?.userData.fit ?? "");
  if (made.has(key)) return made.get(key);
  const cut = cuts[name];
  const neck = pivots[3],
    [shoulder, elbow, wrist] = [5, 6, 7].map((i) => pivots[i]);
  const waist = 0.03;
  const chest = shoulder.y - 0.09;
  const gapAt = (y) =>
    mix(cut.gap[0], cut.gap[1], smooth(y, waist, chest)) + 0.03 * smooth(y, chest, neck.y - 0.03);
  // Distances down the arm: nought at the shoulder, one at the elbow, two at the wrist.
  const upper = elbow.clone().sub(shoulder),
    lower = wrist.clone().sub(elbow);
  const spot = new T.Vector3();
  const down = ([x, y, z]) => {
    spot.set(Math.abs(x), y, z).sub(shoulder);
    const a = spot.dot(upper) / upper.lengthSq();
    spot.set(Math.abs(x), y, z).sub(elbow);
    const b = spot.dot(lower) / lower.lengthSq();
    return Math.min(a, 1) + Math.max(b, 0);
  };
  let cloth = weld(geometry, under?.geometry);
  cloth = trim(cloth, ({ at }) => at[1] - waist, marks.hem);
  cloth = trim(
    cloth,
    ({ at }) =>
      neck.y - 0.012 - 0.4 * (at[2] - neck.z + 0.06) - at[1] + 0.2 * smooth(Math.abs(at[0]), 0.13, 0.2),
    marks.neck,
  );
  cloth = cut.sleeve
    ? trim(cloth, ({ at, arm }) => (arm < 0.5 ? 1 : 1 + cut.sleeve - down(at)), marks.cuff)
    : trim(cloth, ({ at }) => shoulder.x - 0.022 - 0.2 * (at[1] - shoulder.y) - Math.abs(at[0]), marks.cuff);
  cloth = trim(cloth, ({ at }) => Math.abs(at[0]) + (at[2] > neck.z ? 0 : 1) - gapAt(at[1]), marks.front);
  cloth = refine(compact(cloth));
  const { points, faces } = cloth;

  // Ease it off the body.
  const centre = female ? 0.018 : 0.045;
  const [body, sleeve = body, cuff = sleeve] = cut.ease;
  const fall = hang(points, centre, chest, waist, body, cut.skirt > 0.3 ? 0.05 : 0.22);
  const room = points.map(({ at, arm }) => {
    const d = down(at);
    const limb = d < 1 ? mix(body, sleeve, smooth(d, 0, 0.7)) : mix(sleeve, cuff, smooth(d, 1.1, 1.9));
    return mix(body, limb, smooth(arm, 0.2, 0.8));
  });
  const target = points.map(({ at: [x, y, z], n, arm, worn }, i) => {
    const out = [x, y, z].map((p, k) => p + n[k] * (room[i] + worn));
    const share = (1 - smooth(arm, 0.05, 0.4)) * (1 - smooth(y, chest - 0.05, chest + 0.05));
    if (!share) return out;
    const r = Math.hypot(x, z - centre) || 1;
    // A title belt goes on underneath.
    const belt = belted ? 0.03 * (1 - smooth(y, 0.2, 0.34)) : 0;
    const scale = (Math.max(r + body + worn, fall(x, y, z)) + belt) / r;
    return [
      mix(out[0], x * scale, share),
      mix(out[1], y, share),
      mix(out[2], centre + (z - centre) * scale, share),
    ];
  });
  const edges = borders(faces);
  const rim = new Set(edges.flat());
  const near = points.map(() => new Set());
  for (const f of faces)
    for (let k = 0; k < 3; k++) {
      const a = f[k],
        b = f[(k + 1) % 3];
      // An edge only slides along itself.
      const line = rim.has(a) && rim.has(b) && points[a].mark & points[b].mark;
      if (!rim.has(a) || line) near[a].add(b);
      if (!rim.has(b) || line) near[b].add(a);
    }
  // Cloth does not show every muscle under it.
  for (let pass = 0; pass < 24; pass++) {
    const from = target.map((p) => [...p]);
    points.forEach(({ at, n, mark, worn }, i) => {
      if (!near[i].size || (mark & (mark - 1)) !== 0 || (pass > 13 && !mark)) return;
      const mean = [0, 0, 0];
      for (const j of near[i]) for (let k = 0; k < 3; k++) mean[k] += from[j][k] / near[i].size;
      const p = target[i];
      for (let k = 0; k < 3; k++) if (!(mark & marks.hem && k === 1)) p[k] = mix(from[i][k], mean[k], 0.55);
      const off = (p[0] - at[0]) * n[0] + (p[1] - at[1]) * n[1] + (p[2] - at[2]) * n[2];
      const least = room[i] * 0.72 + worn;
      if (off < least) for (let k = 0; k < 3; k++) p[k] += (least - off) * n[k];
    });
  }

  // It gives at the joints more gradually than skin. The hem rides on the
  // hips and does not split between the legs.
  let pull = points.map(({ bones }) => {
    const w = new Map();
    let total = 0;
    for (const [j, share] of bones) {
      const to = legJoints(j) || !rigJoint(j) ? 0 : j;
      w.set(to, (w.get(to) || 0) + share);
      total += share;
    }
    for (const [j, share] of w) w.set(j, share / total);
    return w;
  });
  for (let pass = 0; pass < 5; pass++)
    pull = pull.map((own, i) => {
      if (!near[i].size) return own;
      const w = new Map([...own].map(([j, share]) => [j, share * 0.45]));
      const part = 0.55 / near[i].size;
      for (const j of near[i])
        for (const [bone, share] of pull[j]) w.set(bone, (w.get(bone) || 0) + share * part);
      return w;
    });
  // Folds: rings where a sleeve bunches, long soft lines where the body hangs.
  points.forEach(({ at: [x, y, z], n, arm }, i) => {
    const d = Math.max(0, down([x, y, z])),
      wave = Math.sin(23 * z + 5 * d) + 0.7 * Math.sin(31 * y - 17 * x);
    const bunch = 0.35 + Math.exp(-(((d - 1.05) / 0.2) ** 2)) + 0.8 * smooth(d, 1.45, 1.85);
    const ring = Math.sin(d * 27 + 1.3 * wave) * bunch * smooth(arm, 0.4, 0.9);
    const body = smooth(y, chest + 0.02, waist + 0.08) * (1 - smooth(arm, 0.05, 0.3));
    const h = cut.crumple * (0.0032 * ring + 0.0026 * body * Math.sin(46 * x + 0.9 * wave));
    for (let k = 0; k < 3; k++) target[i][k] += h * n[k];
  });
  // Distance from the front edges, measured over the finished cloth.
  const fronts = edges
    .filter(([a, b]) => points[a].mark & points[b].mark & marks.front)
    .map((e) => e.map((i) => target[i]));
  const toEdge = (p) => {
    let least = 1;
    for (const [a, b] of fronts) {
      const [ex, ey, ez] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        [x, y, z] = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
      const u = clamp((x * ex + y * ey + z * ez) / (ex * ex + ey * ey + ez * ez || 1));
      least = Math.min(least, Math.hypot(x - u * ex, y - u * ey, z - u * ez));
    }
    return least;
  };

  const vertices = points.map(({ at, arm, mark }, i) => {
    const onArm = smooth(arm, 0.3, 0.7);
    const open = Math.abs(at[0]) < 0.24 && at[2] > 0 ? toEdge(target[i]) : 1;
    // Distance from the front edge, then sleeve, how far down it and what part.
    const tag = [mix(open, 1, onArm), onArm, Math.max(0, down(at)), 0];
    return { at: target[i], bones: pull[i], mark, tag, bind: at };
  });

  // The collar stands on the neckline.
  const line = chain(edges, points, marks.neck);
  const axis = pivots[4].clone().sub(neck).normalize();
  const profile = collars[cut.collar];
  let last = line;
  profile.slice(1).forEach(([out, up], r) => {
    const row = line.map((i, k) => {
      const { at, bones, bind } = vertices[i];
      const side = [at[0], at[2] - (neck.z + 0.02)];
      const l = Math.hypot(...side) || 1;
      // Full at the back, and dying away into the front edges.
      const back = 0.5 - (0.5 * side[1]) / l;
      const end = smooth(Math.min(k, line.length - 1 - k) / line.length, -0.02, 0.12);
      const size = cut.collar === "hood" ? mix(0.42, 1.2, smooth(back, 0.35, 0.95)) : mix(0.8, 1.05, back);
      const [o, u] = [out * size * mix(0.75, 1, end), up * size * mix(0.5, 1, end)];
      const w = new Map(bones);
      const nod = 0.3 * clamp((up + 0.02) / 0.06);
      for (const [j, share] of w) w.set(j, share * (1 - nod));
      w.set(3, (w.get(3) || 0) + nod);
      vertices.push({
        at: [
          at[0] + (side[0] / l) * o + axis.x * u,
          at[1] + axis.y * u,
          at[2] + (side[1] / l) * o + axis.z * u,
        ],
        bones: w,
        mark: 0,
        tag: [Math.min(k, line.length - 1 - k) * 0.012, 0, (r + 1) / (profile.length - 1), 1],
        bind,
      });
      return vertices.length - 1;
    });
    for (let k = 1; k < row.length; k++)
      faces.push([last[k - 1], row[k - 1], last[k]], [row[k - 1], row[k], last[k]]);
    last = row;
  });

  // Turn the edges in, so the cloth has a thickness.
  const normals = shade(vertices, faces);
  const inner = new Map();
  const turned = edges.filter(([a, b]) => points[a].mark & points[b].mark & (marks.front | marks.cuff));
  for (let k = 1; k < last.length; k++) turned.push([last[k], last[k - 1]]);
  const lay = (i) => {
    if (!inner.has(i)) {
      const v = vertices[i];
      inner.set(i, vertices.length);
      vertices.push({
        ...v,
        at: v.at.map((x, k) => x - normals[i][k] * 0.006),
        tag: [v.tag[0], v.tag[1], v.tag[2], 2],
      });
      normals.push(normals[i].map((x) => -x));
    }
    return inner.get(i);
  };
  for (const [a, b] of turned) {
    const [c, d] = [lay(a), lay(b)];
    faces.push([b, a, c], [b, c, d]);
  }
  // Both sides of the waist seam face straight out, so it does not show.
  const hem = chain(edges, points, marks.hem);
  for (const i of hem) {
    const [x, , z] = normals[i],
      l = Math.hypot(x, z) || 1;
    normals[i] = [x / l, 0, z / l];
  }
  const result = { cut, hem, geometry: pack(vertices, faces, normals), legs: legSizes(geometry, pivots) };
  made.set(key, result);
  return result;
}

// Slices through each leg from the hip to the ankle: the middle of the slice,
// how wide and deep it is, and how much of it the shin carries.
function legSizes({ attributes: { position, joints, weights } }, pivots) {
  const levels = 15;
  return [8, 14].map((hip) => {
    const side = Math.sign(pivots[hip].x);
    return Array.from({ length: levels }, (_, k) => {
      const y = mix(0.02, pivots[hip + 2].y + 0.03, k / (levels - 1));
      const box = [9, -9, 9, -9];
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getY(i) - y) > 0.028) continue;
        let share = 0;
        for (let j = 0; j < 4; j++) {
          const bone = rigJoint(joints.getComponent(i, j));
          if (bone >= hip && bone <= hip + 2) share += weights.getComponent(i, j);
        }
        const x = position.getX(i) * side,
          z = position.getZ(i);
        if (share < 0.2 && !(k < 4 && x > 0.03 && x < 0.3)) continue;
        box[0] = Math.min(box[0], x);
        box[1] = Math.max(box[1], x);
        box[2] = Math.min(box[2], z);
        box[3] = Math.max(box[3], z);
      }
      return {
        middle: new T.Vector3((side * (box[0] + box[1])) / 2, y, (box[2] + box[3]) / 2),
        wide: (box[1] - box[0]) / 2,
        deep: (box[3] - box[2]) / 2,
        knee: smooth(-y, 0.05 - 0.1 - pivots[hip + 1].y, 0.05 - pivots[hip + 1].y),
        hip,
      };
    });
  });
}

function shade(vertices, faces) {
  const list = vertices.map(() => [0, 0, 0]);
  const [e, f] = [new T.Vector3(), new T.Vector3()];
  for (const [a, b, c] of faces) {
    const [p, q, r] = [a, b, c].map((i) => vertices[i].at);
    e.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    f.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
    e.cross(f);
    for (const i of [a, b, c]) {
      list[i][0] += e.x;
      list[i][1] += e.y;
      list[i][2] += e.z;
    }
  }
  return list.map((n) => {
    const l = Math.hypot(...n) || 1;
    return n.map((x) => x / l);
  });
}

function pack(vertices, faces, normals) {
  const n = vertices.length;
  const g = new T.BufferGeometry();
  const joints = new Uint8Array(4 * n),
    weights = new Float32Array(4 * n);
  vertices.forEach(({ bones }, i) => {
    const four = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = four.reduce((sum, [, w]) => sum + w, 0) || 1;
    four.forEach(([j, w], k) => {
      joints[4 * i + k] = j;
      weights[4 * i + k] = w / total;
    });
  });
  const flat = (of, size) => new T.BufferAttribute(Float32Array.from(vertices.flatMap(of)), size);
  g.setAttribute(
    "position",
    flat((v) => v.at, 3),
  );
  g.setAttribute("normal", new T.BufferAttribute(Float32Array.from(normals.flat()), 3));
  g.setAttribute(
    "tag",
    flat((v) => v.tag, 4),
  );
  g.setAttribute(
    "bind",
    flat((v) => v.bind, 3),
  );
  g.setAttribute("joints", new T.BufferAttribute(joints, 4));
  g.setAttribute("weights", new T.BufferAttribute(weights, 4));
  g.setIndex(faces.flat());
  return g;
}

// ----------------------------------------------------------------------------
// The loose part
// ----------------------------------------------------------------------------

// Hang the skirt from the hem. It falls straight down, is pushed out by the
// legs behind it, and gathers in soft folds. Everything comes from the pose at
// this instant and the clock, so a seek gives the same cloth as playback.
// `under` is the room to leave for loose shorts, a sash or a fringe.
export function skirt({ cut, hem, geometry, legs }, under = 0) {
  const columns = hem.length;
  const rows = Math.max(3, Math.round(cut.skirt / 0.055));
  const step = cut.skirt / rows;
  const g = new T.BufferGeometry();
  const count = columns * (rows + 1);
  const position = new T.BufferAttribute(new Float32Array(3 * count), 3).setUsage(T.DynamicDrawUsage);
  const tag = new Float32Array(4 * count),
    bind = new Float32Array(3 * count);
  const from = geometry.attributes;
  const rest = hem.map((i) => new T.Vector3().fromBufferAttribute(from.position, i));
  // Metres round the hem from one front edge to the other.
  const run = [0];
  for (let k = 1; k < columns; k++) run.push(run[k - 1] + rest[k].distanceTo(rest[k - 1]));
  const round = run[columns - 1];
  const index = [];
  for (let r = 0; r <= rows; r++)
    for (let k = 0; k < columns; k++) {
      const i = r * columns + k;
      tag.set([Math.min(run[k], round - run[k]), 0, r * step, 3], 4 * i);
      bind.set([rest[k].x, rest[k].y - r * step, rest[k].z], 3 * i);
      if (r && k) index.push(i - columns - 1, i - 1, i - columns, i - 1, i, i - columns);
    }
  g.setAttribute("position", position);
  g.setAttribute(
    "normal",
    new T.BufferAttribute(new Float32Array(3 * count), 3).setUsage(T.DynamicDrawUsage),
  );
  g.setAttribute("tag", new T.BufferAttribute(tag, 4));
  g.setAttribute("bind", new T.BufferAttribute(bind, 3));
  g.setIndex(index);
  const top = hem.map(() => new T.Vector3()),
    away = hem.map(() => new T.Vector3());
  const tmp = new T.Vector3();
  const slices = legs.map((leg) =>
    leg.map((slice) => {
      const room = under * (1 - smooth(-slice.middle.y, 0.3, 0.42));
      return { ...slice, wide: slice.wide + room, deep: slice.deep + room, at: new T.Vector3() };
    }),
  );
  const push = Array.from({ length: rows + 1 }, () => new Float32Array(columns));

  // How far along `out` a point has to move to clear a leg at its own height.
  function clear(at, out, leg) {
    let i = 1;
    while (i < leg.length - 1 && leg[i].at.y > at.y) i++;
    const [a, b] = [leg[i - 1], leg[i]];
    const u = clamp((a.at.y - at.y) / Math.max(0.004, a.at.y - b.at.y));
    const wide = mix(a.wide, b.wide, u) + 0.016,
      deep = mix(a.deep, b.deep, u) + 0.016;
    // Measure in a frame where the slice is a circle.
    const x = (at.x - mix(a.at.x, b.at.x, u)) / wide,
      z = (at.z - mix(a.at.z, b.at.z, u)) / deep,
      ox = out.x / wide,
      oz = out.z / deep;
    const A = ox * ox + oz * oz,
      B = x * ox + z * oz,
      C = x * x + z * z - 1;
    const root = B * B - A * C;
    return root <= 0 ? 0 : Math.max(0, (Math.sqrt(root) - B) / A);
  }

  // `stride` is how fast the wearer is walking, in metres a second, and
  // `flow` nought when the picture should hold still.
  function update(palette, pivots, time = 0, stride = 0, flow = 1) {
    for (const leg of slices)
      for (const { middle, knee, hip, at } of leg) {
        at.copy(middle).applyMatrix4(palette[hip]);
        if (knee) at.lerp(tmp.copy(middle).applyMatrix4(palette[hip + 1]), knee);
      }
    hem.forEach((i, k) => {
      top[k].set(0, 0, 0);
      for (let j = 0; j < 4; j++) {
        const w = from.weights.getComponent(i, j);
        if (w)
          top[k].addScaledVector(tmp.copy(rest[k]).applyMatrix4(palette[from.joints.getComponent(i, j)]), w);
      }
    });
    const middle = tmp.copy(pivots[0]).applyMatrix4(palette[0]).clone();
    middle.z += 0.03;
    top.forEach((at, k) => {
      away[k].set(at.x - middle.x, 0, at.z - middle.z).normalize();
    });
    const at = new T.Vector3();
    for (let r = 1; r <= rows; r++) {
      const v = r / rows,
        fall = r * step;
      for (let k = 0; k < columns; k++) {
        const out = away[k];
        // Folds deepen towards the hem and drift with each stride.
        const s = run[k];
        const fold = 0.5 + 0.5 * Math.sin(52 * s + 1.9 * Math.sin(11 * s) + 1.1 * Math.sin(3 * v));
        const swing = flow * Math.sin(5.2 * time + 7 * s - 2.4 * v) * (0.006 + 0.007 * stride);
        let need = cut.flare * fall + Math.min(0.036, 0.075 * fall) * fold * cut.crumple + swing * v * v;
        at.copy(top[k]);
        at.y -= fall;
        // Air catches the open cloth: the back trails, the front blows open.
        at.z -= 0.05 * stride * v * v * cut.skirt * (0.7 - 0.6 * out.z);
        for (const leg of slices) need = Math.max(need, clear(at, out, leg));
        push[r][k] = need;
      }
    }
    // No part of the cloth can reach further out than its own length allows, so
    // a leg pushing at the hem lifts the cloth above it too. Below a bulge it
    // hangs straight down instead of tucking back under.
    const lean = () => {
      for (let r = rows; r > 1; r--)
        for (let k = 0; k < columns; k++) push[r - 1][k] = Math.max(push[r - 1][k], push[r][k] - 0.72 * step);
      for (let r = 2; r <= rows; r++)
        for (let k = 0; k < columns; k++) push[r][k] = Math.max(push[r][k], push[r - 1][k] - 0.3 * step);
    };
    lean();
    // One leg lifts a whole panel, not a line of cloth.
    for (let pass = 0; pass < 12; pass++)
      for (let r = 1; r <= rows; r++) {
        const row = push[r],
          below = push[Math.min(rows, r + 1)],
          above = push[r - 1];
        for (let k = 0; k < columns; k++) {
          const l = row[Math.max(0, k - 1)],
            m = row[Math.min(columns - 1, k + 1)];
          row[k] = Math.max(row[k], 0.325 * (l + m) + 0.165 * (above[k] + below[k]));
        }
      }
    lean();
    // The seam at the hips only gives so far. A high thigh takes up the last of
    // the room between the cloth and the leg instead.
    for (let r = 1; r <= rows; r++)
      for (let k = 0; k < columns; k++)
        push[r][k] = Math.min(push[r][k], 0.027 + step * (1 + 0.72 * (r - 1)));
    const p = position.array;
    for (let k = 0; k < columns; k++) {
      let [x, y, z] = [top[k].x, top[k].y, top[k].z];
      p.set([x, y, z], 3 * k);
      const { x: ox, z: oz } = away[k];
      for (let r = 1; r <= rows; r++) {
        const v = r / rows;
        const back = 0.05 * stride * v * v * cut.skirt * (0.7 - 0.6 * oz);
        const dx = top[k].x + ox * push[r][k] - x,
          dz = top[k].z + oz * push[r][k] - back - z;
        x += dx;
        z += dz;
        // Cloth pushed outwards rides up. It does not stretch.
        y -= Math.sqrt(Math.max(0.04 * step * step, step * step - dx * dx - dz * dz));
        p.set([x, y, z], 3 * (r * columns + k));
      }
    }
    position.needsUpdate = true;
    g.computeVertexNormals();
    hem.forEach((i, k) => {
      tmp.fromBufferAttribute(from.normal, i).transformDirection(palette[0]);
      g.attributes.normal.setXYZ(k, tmp.x, tmp.y, tmp.z);
    });
  }
  return { geometry: g, update, columns, rows };
}

// ----------------------------------------------------------------------------
// Cloth in the light
// ----------------------------------------------------------------------------

const vertexShader = `
#ifdef WORN
attribute vec4 weights, joints;
#endif
${fleshUniforms}
attribute vec4 tag;
attribute vec3 bind;
varying vec3 n, world, flat3;
varying vec4 part;
void main(){
  mat4 bone=mat4(1.);
  #ifdef WORN
  bone=jointed(joints,weights);
  #endif
  part=tag;
  flat3=bind;
  mat4 whole=modelMatrix*bone;
  vec4 here=whole*vec4(position,1.);
  n=faced(whole,normal);
  world=here.xyz;
  gl_Position=projectionMatrix*viewMatrix*here;
}`;

const fragmentShader = `
uniform sampler2D surfaceTile;
uniform vec3 colour, trim, lining, stage;
uniform vec4 gel;
uniform float fabric, cut, backed;
uniform sampler2D shadowMap, back;
uniform mat4 toLight;
varying vec3 n, world, flat3;
varying vec4 part;
${keyLight}
${gelLight}
float line(float d,float w){float f=max(fwidth(d),.0004);return 1.-smoothstep(w-f,w+f,abs(d));}
// Tip the surface by a height given in metres.
vec3 bump(vec3 N,float h){
  vec3 dx=dFdx(world),dy=dFdy(world);
  vec3 u=cross(dy,N),v=cross(N,dx);
  float det=dot(dx,u);
  return normalize(abs(det)*N-sign(det)*(dFdx(h)*u+dFdy(h)*v));
}
void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-world);
  float edge=part.x, sleeve=part.y, along=part.z, kind=floor(part.w+.5);
  // A collar turned down shows the side that faced the neck.
  bool front=gl_FrontFacing||kind==1.;
  float x=abs(flat3.x), y=flat3.y;
  vec4 tile=texture2D(surfaceTile,flat3.xy*3.1+flat3.z*vec2(2.3,1.7));
  vec4 broad=texture2D(surfaceTile,flat3.xy*.21+flat3.z*vec2(.17,.23));
  bool leather=fabric<.5, satin=fabric>.5&&fabric<1.5, wool=fabric>1.5&&fabric<2.5, sequin=fabric>2.5;
  vec3 c=colour;
  // Creases gather at the elbow and above the cuff, and run down the body.
  float warp=broad.a*5.+3.*flat3.z;
  float elbow=sleeve*exp(-pow((along-1.02)*4.2,2.));
  float cuff=sleeve*smoothstep(1.45,1.8,along);
  float crease=(elbow+.6*cuff)*sin(along*44.+warp*2.+9.*flat3.x);
  float hang=(1.-sleeve)*sin(x*58.+warp*1.6+4.*y)*smoothstep(.5,.1,y);
  float h=(leather?.0007:.0008)*crease+(leather?.0004:.0007)*hang;
  if(kind==1.)h=0.;
  if(leather)h+=.00016*(tile.b-.6);
  if(wool)h+=.00012*tile.a;
  N=bump(N,h);
  c*=.93+.14*tile.a*(leather?1.:.5);
  float shiny=0.;

  // Trim follows the cut: piping, stripes, a zip, a satin border.
  float border=0.;
  if(cut==5.||cut==4.){
    border=max(line(edge-TRIM*.5,TRIM*.5+.001),kind==1.&&cut==5.?1.:0.);
    border=max(border,sleeve*smoothstep(CUFF-TRIM*3.,CUFF-TRIM*3.+.012,along));
    if(kind==3.)border=max(border,smoothstep(HEM-TRIM,HEM-TRIM+.004,along));
  }else if(cut==2.){
    float band=abs(atan(flat3.z-ARMZ,x-SHOULDER));
    float seam=sleeve*line(y-SLEEVEY+(x-SHOULDER)*SLOPE,.013);
    border=max(seam*step(-.02,flat3.z-ARMZ+.05),0.);
    border=max(border,line(sleeve*(along-CUFF+.05)+(1.-sleeve),.016));
    border=max(border,kind==1.?line(along-.8,.09):0.);
    if(kind==3.)border=max(border,line(along-HEM+.022,.006));
    shiny=max(shiny,(kind==1.?0.:line(edge-.004,.004)));
  }else{
    // Stitched seams on leather and a cold zip down the front.
    float seam=(1.-sleeve)*(line(y-YOKE,.0016)+line(edge-.026,.0013));
    if(kind==3.)seam=line(along-HEM+.018,.0014)+line(edge-.026,.0013);
    c*=1.-.45*clamp(seam,0.,1.);
    border=.85*clamp((cut==0.?line(edge-.007,.004):0.)+sleeve*line(along-CUFF+.1,.012),0.,1.);
    if(cut==1.&&kind!=1.)shiny=line(edge-.005,.0028)*(.62+.38*sin(1300.*(y-(kind==3.?along:0.)))*(1.-smoothstep(.3,1.2,fwidth(y*1300.))));
  }
  c=mix(c,trim*(.9+.12*tile.a),clamp(border,0.,1.));
  if(backed>0.&&kind==0.&&sleeve<.01&&flat3.z<ARMZ-.02){
    // Their name and logo, sewn on between the shoulders.
    vec2 at=vec2(.5-flat3.x/BACK,1.+(y-YOKE+.03)/BACK), run=flat3.xy/BACK;
    vec2 off=abs(at-.5);
    vec4 sewn=textureGrad(back,at,dFdx(run),dFdy(run))*step(max(off.x,off.y),.5);
    c=c*(1.-sewn.a)+sewn.rgb;
  }
  if(!front||kind==2.)c=lining*(.62+.1*tile.a);
  c=mix(c,vec3(.62,.63,.66),shiny);

  vec3 L=normalize(vec3(-.43,.82,.58)), B=normalize(vec3(.29,.55,-.9));
  float k=dot(N,L), reached=1.;
  if(stage.z>0.){
    float facing=smoothstep(-.06,.22,k);
    if(facing>0.)reached=mix(1.,keyLight(world+N*.02),stage.z*facing);
  }
  float house=1.-.4*stage.x, truss=(1.+.3*stage.x)*reached, bounce=.03*stage.x;
  float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float glint=max(dot(N,normalize(L+V)),0.), back=max(dot(N,B),0.);
  // No lamp reaches far into the armpit.
  vec3 pit=(vec3(x,y,flat3.z)-ARMPIT)/.075;
  float hidden=exp(-dot(pit,pit));
  back*=1.-.92*hidden;
  fres*=1.-.8*hidden;
  float soft=wool?.25:0.;
  vec3 lit=c*(vec3(.49,.54,.65)*house+vec3(.74,.68,.60)*truss*max((k+soft)/(1.+soft),0.)+(.12+bounce)*N.y);
  vec3 R=reflect(-V,N);
  float hall=.05+.5*smoothstep(.2,.8,R.y);
  vec3 tint=c/max(max(c.r,c.g),max(c.b,.02));
  if(!front)lit*=.7;
  else if(leather){
    lit+=vec3(1.,.95,.88)*(.3*pow(glint,30.)+.055*pow(glint,6.))*reached+vec3(.55,.62,.75)*hall*(.035+.26*fres);
  }else if(satin||border>.5&&!wool){
    // Satin turns bright where it faces the lamp and deep where it does not.
    lit=lit*(.62+.3*hall)+tint*(.3*pow(glint,9.)+.16*pow(glint,40.))*reached+c*hall*.5+tint*.16*fres;
  }else if(sequin){
    // Every disc sits at its own angle, fixed to the cloth.
    vec2 grid=vec2(flat3.x+flat3.z*.8,y)*150.;
    vec2 cell=floor(grid);
    float a=fract(sin(dot(cell,vec2(12.98,78.23)))*43758.5), b2=fract(a*57.3);
    float dist=length(fract(grid)-.5);
    float far=smoothstep(1.4,.35,max(fwidth(grid.x),fwidth(grid.y)));
    vec3 M=normalize(N+far*.42*vec3(a-.5,b2-.5,fract(a*91.7)-.5));
    float flash=pow(max(dot(M,normalize(L+V)),0.),18.);
    lit=lit*.8+tint*(.42*flash+.2*pow(max(dot(M,normalize(B+V)),0.),14.))*mix(1.,smoothstep(.5,.4,dist),far)+c*hall*.6;
  }else lit+=c*.5*fres;
  lit+=vec3(.75,.78,.82)*shiny*(.5*pow(glint,20.)+.3*hall);
  lit+=vec3(.5,.76,1.)*(.1+.5*fres)*back*(wool?.55:.8);
  lit+=stageGel(N,c,fres)*(kind==2.?0.:front?1.:.4)*(1.-.9*hidden);
  float peak=max(max(lit.r,lit.g),lit.b), high=max(peak-.78,0.);
  lit*=(min(peak,.78)+high/(1.+high*3.4))/max(peak,.0001);
  lit*=.8+.2*smoothstep(0.,.5,world.y);
  gl_FragColor=vec4(lit,1.);
}`;
const castShader = "void main(){gl_FragColor=vec4(1.);}";

const rgb = (code) => new T.Color(code).convertLinearToSRGB();

// Put it on. Returns the pieces and what moves them, or nothing for somebody
// who comes out as they are or has a sculpted body of their own.
export function wearJacket(actor, wear, belted = false) {
  const skin = actor.body.children[0];
  const { geometry, material } = skin;
  if (!wear || !geometry.attributes.joints || material.defines.SCULPT) return null;
  const { stage, gel, shadowMap, toLight, bones, surfaceTile, eyeLine } = material.uniforms;
  const pivots = actor.drawn.joints;
  const gear = actor.body.children.find((part) => part.userData.fit);
  const shape = pattern(geometry, pivots, wear.cut, eyeLine.value > 0.8, belted, gear);
  // Shorts stand up to 19 mm off the thigh. Cloth tied at the waist needs more.
  const { wear: ringWear, attire } = material.uniforms;
  const loose = skirt(shape, attire?.value > 0 ? 0.036 : ringWear?.value === 3 ? 0.022 : 0);
  const { cut } = shape;
  const f = (x) => Number(x).toFixed(4);
  const [shoulder, elbow] = [pivots[5], pivots[6]];
  const slope = (shoulder.y - elbow.y) / (elbow.x - shoulder.x);
  const defines = {
    CUFF: f(1 + (cut.sleeve || 0)),
    HEM: f(cut.skirt),
    YOKE: f(shoulder.y - 0.03),
    BACK: f(eyeLine.value > 0.8 ? 0.26 : 0.32),
    SHOULDER: f(shoulder.x),
    ARMZ: f(shoulder.z),
    SLEEVEY: f(shoulder.y + 0.035),
    SLOPE: f(slope),
    TRIM: f(wear.cut === "robe" ? 0.034 : 0.014),
    ARMPIT: `vec3(${f(shoulder.x - 0.035)},${f(shoulder.y - 0.11)},${f(shoulder.z)})`,
  };
  const back = coatBack(actor.printed, wear.colour);
  const uniforms = {
    back: { value: back },
    backed: { value: Number(Boolean(back)) },
    stage,
    gel,
    shadowMap,
    toLight,
    surfaceTile,
    colour: { value: rgb(wear.colour) },
    trim: { value: rgb(wear.trim) },
    lining: { value: rgb(wear.lining) },
    fabric: { value: fabrics.indexOf(wear.fabric) },
    cut: { value: Object.keys(cuts).indexOf(wear.cut) },
  };
  const meshes = [
    [shape.geometry, { ...defines, WORN: 1 }, { ...uniforms, bones }],
    [loose.geometry, defines, uniforms],
  ].map(([geometry, defines, uniforms]) => {
    const make = (fragmentShader) =>
      new T.ShaderMaterial({ defines, uniforms, vertexShader, fragmentShader, side: T.DoubleSide });
    const mesh = new T.Mesh(geometry, make(fragmentShader));
    mesh.name = "Entrance " + wear.cut;
    mesh.frustumCulled = false;
    mesh.layers.enable(castLayer);
    mesh.userData = { lit: mesh.material, cast: make(castShader) };
    actor.body.add(mesh);
    return mesh;
  });
  // Long hair goes inside the collar, which stands 4 cm up the neck.
  const hair = actor.body.children.map((part) => part.material.uniforms).filter((u) => u?.strands?.value);
  const [closed, open] = [new T.Vector2(pivots[3].y + 0.03, pivots[3].z), new T.Vector2(-9, 0)];
  return {
    wear,
    show(on) {
      for (const mesh of meshes) mesh.visible = on;
      for (const { collar } of hair) collar.value = on ? closed : open;
    },
    update: (time, stride, flow) => loose.update(actor.drawn.matrices, pivots, time, stride, flow),
    dispose() {
      // The upper part is shared. Only the loose cloth belongs to one wearer.
      loose.geometry.dispose();
      back?.dispose();
      for (const mesh of meshes) {
        mesh.userData.lit.dispose();
        mesh.userData.cast.dispose();
      }
    },
  };
}
