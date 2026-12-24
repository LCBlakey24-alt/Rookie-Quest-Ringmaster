// Compare the two weighted, indexed body meshes after contact, reaction
// and canvas movement, each in the shape its build is drawn in. No facial
// morphs, live shader bulge, hair or gear.
//   node tools/audit_pinfalls.mjs near hook 0 male female .446 --gaps
//   node tools/audit_pinfalls.mjs power press 1 female:giant male:flyer 21.25
//   node tools/audit_pinfalls.mjs --all [near|kick|power|aerial] [hook|press] [--counts] [--strict]
// --all checks both sides and both meshes, the lightest flyer against the heaviest
// brawler and the other way round. Add --builds for every pairing of flyer,
// rounder, power, brawler and giant, --counts for mat slaps only.
// --strict fails for any crossings, a hook hand >25 mm from the knee at a count,
// the near leg raised instead of the far one, or the far knee not in front of
// the shoulder that holds it.
// The times are exchange fractions for near falls and seconds for finishes.
// The bodies default to a flyer who pins a brawler.
// Side and limb indices match poseRig. Counts are triangle pairs, not depth.
import { readFileSync } from "node:fs";
import { Box3, Matrix4, Ray, Triangle, Vector3 } from "../ui/vendor/three/three.module.min.js";
import { poseRig } from "../ui/js/ringside-pose.mjs";
import { activePoses } from "../ui/js/ringside-contact.mjs";
import { girth, physique, stature, typical, unpack, unpackShapes } from "../ui/js/ringside-physique.mjs";
import { flesh, restJoints, rigJoint } from "../ui/js/ringside-flesh.mjs";
import { landing, footprints, canvasDeck, followCanvas } from "../ui/js/ringside-canvas.mjs";

globalThis.window = {};
await import("../ui/js/ringside-match.js");
const M = window.RingsideMatch;
const read = (file) => readFileSync(new URL("../assets/ringside/" + file, import.meta.url));
const parts =
  "hips waist chest neck head arm0 forearm0 hand0 thigh0 shin0 foot0 arm1 forearm1 hand1 thigh1 shin1 foot1".split(
    " ",
  );
const BODY = 1,
  TORSO = 2,
  HAND = 4,
  KNEE = 16; // Shift the latter two left once for limb 1.
const part = (joint) => parts[joint] || (joint < 32 ? "hand0" : "hand1");

// Partition in rest space just once. Keep references to the three skinned
// vertices so even a finger bent completely across a palm refits correctly.
function tree(tris) {
  const box = new Box3(),
    mask = tris.reduce((m, t) => m | t.mask, 0);
  const leaf = () => ({ box, mask, tris, vertices: [...new Set(tris.flatMap((t) => t.points))] });
  if (tris.length <= 10) return leaf();
  for (const tri of tris) box.expandByPoint(tri.center);
  const size = box.getSize(new Vector3());
  const axis = size.x > size.y && size.x > size.z ? "x" : size.y > size.z ? "y" : "z";
  const pivot = (box.min[axis] + box.max[axis]) * 0.5;
  const left = [],
    right = [];
  for (const t of tris) (t.center[axis] < pivot ? left : right).push(t);
  if (!left.length || !right.length) return leaf();
  return { box, mask, a: tree(left), b: tree(right) };
}
function refit(node) {
  if (!node.tris) return node.box.copy(refit(node.a)).union(refit(node.b));
  node.ready = false;
  return node.box.setFromPoints(node.vertices);
}
// Only leaves close to contact need per-triangle bounds.
function detailed(node) {
  if (!node.ready) {
    for (const t of node.tris) (t.box ??= new Box3()).setFromPoints(t.points);
    node.ready = true;
  }
  return node.tris;
}

// The bodies to try: the build each belongs to, and how far up its range it is.
const bodies = {
  flyer: ["Lean", 0],
  rounder: ["Athletic", 0.5],
  power: ["Heavy", 0.5],
  brawler: ["Heavy", 1],
  giant: ["Heavy", 1],
};
function mesh(model, kind) {
  const data = read(model + ".bin");
  const pivots = JSON.parse(read(model + ".json"));
  const joints = pivots.map((p) => new Vector3(...p));
  const female = model === "female";
  const [build, at] = bodies[kind];
  const packed = {
    ...unpack(data),
    form: new Int8Array(read("body-form.bin")),
    shapes: unpackShapes(read(model + "-shapes.bin")),
  };
  const figure = physique(packed, pivots, female, build, typical(build, female, kind, at));
  const shape = figure.position;
  const matrices = joints.map(() => new Matrix4());
  const scale = new Vector3(girth[build], stature(female), 1);
  Object.assign(scale, { chest: figure.chest, knee: figure.knee });
  // The skin hangs on more joints than the rig that is posed.
  const drawn = flesh(joints, restJoints(joints, female, build, scale), scale);
  const finer = read("body-joints.bin");
  const n = data.readUInt32LE(0);
  const vertices = Array.from({ length: n }, (_, i) => {
    const offset = 4 + 24 * i;
    const position = new Vector3().fromArray(shape, 3 * i);
    const weights = [0, 1, 2, 3]
      .map((k) => [finer[8 * i + k], finer[8 * i + 4 + k] / 255])
      .filter(([, w]) => w)
      .sort((a, b) => b[1] - a[1]);
    const name = part(rigJoint(weights[0][0]));
    return {
      position,
      point: position.clone(),
      name,
      weights: weights.map(([j, w]) => [drawn.matrices[j], w]),
    };
  });
  const triangles = [];
  for (let offset = 4 + n * 24; offset < data.length; offset += 6) {
    const [a, b, c] = [0, 2, 4].map((k) => vertices[data.readUInt16LE(offset + k)]);
    const points = [a.point, b.point, c.point];
    const center = a.point
      .clone()
      .add(b.point)
      .add(c.point)
      .multiplyScalar(1 / 3);
    const name = b.name === c.name ? b.name : a.name;
    // Include the lower thigh, knee crease and upper calf in the grip area.
    let mask = BODY;
    if (name === "chest" || name === "waist") mask |= TORSO;
    if (name === "hand0") mask |= HAND;
    if (name === "hand1") mask |= HAND << 1;
    if (center.y < -0.292 && center.y > -0.61 && /thigh|shin/.test(name))
      mask |= center.x > 0 ? KNEE : KNEE << 1;
    triangles.push({ points, center, name, mask });
  }
  const root = tree(triangles);
  const tmp = new Vector3();
  function skin(p, side) {
    poseRig(matrices, joints, p);
    drawn.update(matrices);
    const sign = side ? -1 : 1;
    const world = new Matrix4()
      .makeRotationY(p.yaw + (sign * Math.PI) / 2)
      .scale(scale)
      .setPosition(sign * p.x, p.y * scale.y, sign * p.z);
    for (const { position, point, weights } of vertices) {
      point.set(0, 0, 0);
      for (const [matrix, w] of weights) point.addScaledVector(tmp.copy(position).applyMatrix4(matrix), w);
      point.applyMatrix4(world);
    }
    refit(root);
    if (!Number.isFinite(root.box.min.x + root.box.min.y + root.box.min.z)) throw Error("Nonfinite skin");
    const y = (index) => tmp.copy(joints[index]).applyMatrix4(matrices[index]).y;
    root.highKnee = y(9) > y(15) ? 0 : 1;
    const at = (index) => joints[index].clone().applyMatrix4(matrices[index]).applyMatrix4(world);
    root.knees = [at(9), at(15)];
    // Millimetres from one shoulder along the line of the back, neck end up.
    root.ahead = (point, arm) => {
      const spine = at(3).sub(at(1)).normalize();
      return (
        1000 *
        point
          .clone()
          .sub(at(arm ? 11 : 5))
          .dot(spine)
      );
    };
    return root;
  }
  return { rig: { joints, scale }, skin };
}

// A triangle crosses the other when one of their six edges cuts the
// opposing face. Exclude endpoints to allow tangential contact.
const ray = new Ray(),
  hit = new Vector3();
function cuts(points, [a, b, c]) {
  for (let i = 0; i < 3; i++) {
    ray.origin.copy(points[i]);
    ray.direction.subVectors(points[(i + 1) % 3], ray.origin);
    if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
    const distance = ray.origin.distanceToSquared(hit);
    if (distance > 1e-16 && distance < ray.direction.lengthSq() - 1e-16) return true;
  }
  return false;
}
function overlaps(a, b, hits) {
  if (!a.box.intersectsBox(b.box)) return;
  if (!a.tris && !b.tris) {
    overlaps(a.a, b.a, hits);
    overlaps(a.a, b.b, hits);
    overlaps(a.b, b.a, hits);
    overlaps(a.b, b.b, hits);
  } else if (!a.tris) {
    overlaps(a.a, b, hits);
    overlaps(a.b, b, hits);
  } else if (!b.tris) {
    overlaps(a, b.a, hits);
    overlaps(a, b.b, hits);
  } else
    for (const x of detailed(a))
      for (const y of detailed(b)) {
        if (!x.box.intersectsBox(y.box)) continue;
        if (cuts(x.points, y.points) || cuts(y.points, x.points)) {
          const k = x.name + "/" + y.name;
          hits[k] = (hits[k] || 0) + 1;
        }
      }
}

// The minimum between disjoint triangles is a vertex-face or an interior
// edge-edge pair. Endpoint cases are already covered by the face pass.
const face = new Triangle(),
  closest = new Vector3();
const u = new Vector3(),
  v = new Vector3(),
  r = new Vector3();
function distance(a, b, limit) {
  if (cuts(a, b) || cuts(b, a)) return 0;
  for (const [points, triangle] of [
    [a, b],
    [b, a],
  ]) {
    face.set(...triangle);
    for (const p of points)
      limit = Math.min(limit, face.closestPointToPoint(p, closest).distanceToSquared(p));
  }
  for (let i = 0; i < 3; i++) {
    u.subVectors(a[(i + 1) % 3], a[i]);
    const uu = u.lengthSq();
    for (let j = 0; j < 3; j++) {
      v.subVectors(b[(j + 1) % 3], b[j]);
      r.subVectors(a[i], b[j]);
      const uv = u.dot(v),
        vv = v.lengthSq(),
        ur = u.dot(r),
        vr = v.dot(r);
      const denom = uu * vv - uv * uv;
      if (denom <= 1e-18) continue;
      const s = (uv * vr - vv * ur) / denom;
      const t = (uu * vr - uv * ur) / denom;
      if (s > 0 && s < 1 && t > 0 && t < 1)
        limit = Math.min(limit, r.addScaledVector(u, s).addScaledVector(v, -t).lengthSq());
    }
  }
  return limit;
}

function boxDistance(a, b) {
  const dx = Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x);
  const dy = Math.max(0, a.min.y - b.max.y, b.min.y - a.max.y);
  const dz = Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z);
  return dx * dx + dy * dy + dz * dz;
}

function minimum(a, b, left, right, best = Infinity) {
  if (!(a.mask & left) || !(b.mask & right) || boxDistance(a.box, b.box) >= best) return best;
  if (a.tris && b.tris) {
    for (const x of detailed(a))
      if (x.mask & left)
        for (const y of detailed(b))
          if (y.mask & right && boxDistance(x.box, y.box) < best) best = distance(x.points, y.points, best);
    return best;
  }
  // Search the closer child first so far branches can be dropped early.
  if (a.tris) return minimum(b, a, right, left, best);
  let first = a.a,
    last = a.b;
  if (boxDistance(first.box, b.box) > boxDistance(last.box, b.box)) [first, last] = [last, first];
  best = minimum(b, first, right, left, best);
  return minimum(b, last, right, left, best);
}

const argv = process.argv.slice(2);
const all = argv.includes("--all"),
  strict = argv.includes("--strict"),
  gaps = argv.includes("--gaps"),
  builds = argv.includes("--builds");
for (const flag of argv.filter((a) => a.startsWith("--")))
  if (!["--all", "--strict", "--gaps", "--counts", "--builds"].includes(flag))
    throw Error("Unknown option " + flag);
if (builds && !all) throw Error("--builds requires --all");
const maxGap = 25;
// How far the knee has to be past the shoulder, towards the pinner's head.
const minAhead = 100;
let widestGrip = 0,
  widestAt,
  nearest = Infinity,
  nearestAt,
  checked = 0;
const [move, style, index = "0", attacker = "male", receiver = "male", ...times] = argv.filter(
  (a) => !a.startsWith("--"),
);
const cache = new Map();
const deck = canvasDeck();
const teams = [
  [{ uid: "one", look: { style: "Powerhouse" }, fatigue: 30 }],
  [{ uid: "two", look: { style: "Striker" }, fatigue: 55 }],
];

function player(person, name) {
  const [model, kind = person === 0 ? "flyer" : "brawler"] = name.split(":");
  if (!["male", "female"].includes(model) || !bodies[kind]) throw Error("Invalid body: " + name);
  const key = person + model + kind;
  if (!cache.has(key)) cache.set(key, mesh(model, kind));
  return cache.get(key);
}

function scenario(move, coverStyle, pinner, top, bottom) {
  const near = move === "near";
  const m = { teams, minutes: 3, winner: pinner, finish: "Pin", move: near ? "kick" : move, coverStyle };
  const run = M.program(m, true);
  const source = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === "cover");
  const beat = { ...source, offense: pinner, attempt: { ...source.attempt, coverStyle } };
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  const actors = [player(0, top), player(1, bottom)];
  if (pinner) actors.reverse();
  const rigs = actors.map((a) => a.rig);
  const slaps = near ? beat.attempt.counts : M.count;
  const frames = argv.includes("--counts")
    ? slaps
    : times.length
      ? times.map(Number)
      : near
        ? [0.25, 0.3, 0.35, 0.4, ...slaps, beat.attempt.escape, beat.attempt.escape + 0.05]
        : [20.35, 20.5, 20.7, 20.9, ...slaps, 23.1, 23.3];
  const label = [move, coverStyle, pinner, top, bottom].join(" ");
  if (!all || gaps) console.log(label);
  const counts = {};
  let total = 0,
    worst = 0,
    at;
  for (const t of frames) {
    if (!Number.isFinite(t)) throw Error("Invalid frame time");
    const f = near ? { ...run.at(beat.start + t * beat.length), u: t, beat } : { t };
    const sample = (x) => activePoses(m, tracks, rigs, x, M);
    const pair = sample(f),
      bump = landing(m, f, M);
    deck.update(bump, bump && footprints(bump, sample(bump.frame), rigs));
    const meshes = actors.map((a, i) => {
      if (bump) followCanvas(pair[i], rigs[i].scale, i, deck.height);
      return a.skin(pair[i], i);
    });
    const a = meshes[pinner],
      b = meshes[1 - pinner];
    const hits = {};
    overlaps(a, b, hits);
    const n = Object.values(hits).reduce((sum, k) => sum + k, 0);
    if (n > 0) total++;
    if (n > worst) {
      worst = n;
      at = t;
    }
    for (const [key, value] of Object.entries(hits)) counts[key] = (counts[key] || 0) + value;

    const mm = (left, right) => 1000 * Math.sqrt(minimum(a, b, left, right));
    // A hooked leg is the one on the far side of the cover, and it comes up
    // in front of the shoulder rather than beside the ribs.
    const knee = b.highKnee;
    const hand = (i) => mm(HAND << i, KNEE << knee);
    if ((strict || gaps) && coverStyle === "hook" && slaps.includes(t)) {
      const expected = near ? pinner : 0;
      const grip = hand(expected);
      checked++;
      if (grip > widestGrip) {
        widestGrip = grip;
        widestAt = label + " at " + t.toFixed(4);
      }
      if (knee === expected) throw Error(label + " raised wrong knee at " + t);
      const ahead = a.ahead(b.knees[knee], expected);
      if (ahead < nearest) {
        nearest = ahead;
        nearestAt = label + " at " + t.toFixed(4);
      }
    }
    if (all && !gaps) continue;
    let clearance = "";
    if (gaps) {
      const min = n ? 0 : mm(BODY, BODY).toFixed(1);
      clearance =
        `mm min=${min} torso=${mm(TORSO, TORSO).toFixed(1)}` +
        ` hand0/knee${knee}=${hand(0).toFixed(1)} hand1/knee${knee}=${hand(1).toFixed(1)}`;
    }
    console.log(t.toFixed(4), n, clearance, rank(hits));
  }
  if (all && !gaps && total)
    console.log(label, total + "/" + frames.length, "peak", worst, "at", at.toFixed(4), rank(counts, 4));
  return { total, sampled: frames.length };
}

function rank(hits, k) {
  return Object.entries(hits)
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([part, n]) => part + "=" + n)
    .join(" ");
}
const moves = ["near", "kick", "power", "aerial"],
  styles = ["hook", "press"];
if ((move && !moves.includes(move)) || (style && !styles.includes(style)) || !["0", "1"].includes(index))
  throw Error("Expected sequence, cover style and side 0 or 1.");

function* pairs() {
  if (!all) {
    yield [attacker, receiver];
    return;
  }
  const kinds = Object.keys(bodies);
  const sizes = builds
    ? kinds.flatMap((a) => kinds.map((b) => [a, b]))
    : [
        ["flyer", "brawler"],
        ["brawler", "flyer"],
      ];
  for (const a of ["male", "female"])
    for (const b of ["male", "female"]) for (const [x, y] of sizes) yield [a + ":" + x, b + ":" + y];
}
let total = 0,
  sampled = 0;
for (const action of move ? [move] : all ? moves : ["near"])
  for (const type of style ? [style] : all ? styles : ["hook"])
    for (const pinner of all ? [0, 1] : [Number(index)])
      for (const [a, b] of pairs()) {
        const result = scenario(action, type, pinner, a, b);
        total += result.total;
        sampled += result.sampled;
      }
console.log(total + "/" + sampled + " frames with intersecting body triangles");
if (checked)
  console.log(
    `Largest hand-to-knee gap over ${checked} hook counts: ${widestGrip.toFixed(1)} mm`,
    widestAt || "",
  );
if (checked)
  console.log(`Least the raised knee is ahead of the shoulder: ${nearest.toFixed(0)} mm`, nearestAt);
if (strict && (total || widestGrip > maxGap || (checked && nearest < minAhead))) process.exitCode = 1;
