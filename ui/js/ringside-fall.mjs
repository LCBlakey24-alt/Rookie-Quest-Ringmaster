// Full-body ragdoll for a landing. The booking owns the whole throw, and
// decides where and when the back meets the canvas. From that contact the
// body is a set of linked masses that keeps the speed it landed with and
// comes to rest on the mat. Muscle tone then returns and hands the wrestler
// back to the authored recovery.
//
// Everything is solved on a fixed 240 Hz clock from the same start, so a
// seek, a replay or a second viewer rebuilds exactly the same fall.
import { Matrix4, Vector3 } from "../vendor/three/three.module.min.js";
import { poseRig, flexion } from "./ringside-pose.mjs";
import { liftHands } from "./ringside-canvas.mjs";
import { aim, between } from "./ringside-limbs.mjs";
import { flatBack } from "./ringside-slams.mjs";

const hz = 60;
const substeps = 4;
const h = 1 / (hz * substeps);
const gravity = 9.81;
const up = new Vector3(0, 1, 0);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Seconds from the scheduled mat cue. Two booked frames before it give the
// speed of every part at contact. Nothing on screen changes before the cue.
export const fallPlan = {
  start: -2 / hz,
  // When the authored recovery owns the body again, by move and by role.
  tail: { suplex: 0.8, powerbomb: 0.8, chokeslam: 0.8, rebound: 0.55, dropkick: 0.72, dropkickLead: 0.5 },
  // Both wrestlers go down on these.
  both: ["suplex", "dropkick"],
  // The trunk stops first and the legs swing on about the hips. Speeds of
  // the boots at contact in m/s for a hard landing, the trailing leg and
  // then the other one, so the two never come down as one plank. A clothesline
  // takes the feet away, so both boots fly.
  swing: {
    suplex: [2, 0.8],
    powerbomb: [2.2, 0.5],
    chokeslam: [3.8, 0.3],
    rebound: [4.8, 4.8],
    dropkick: [2.2, 1.1],
  },
};
const lead = Math.round(-fallPlan.start * hz);

// The 17 body pivots of the rig plus the centre of the skull.
const SKULL = 17;
const count = 18;
// Rough segment masses in kilograms, lumped at the pivots.
const mass = [9, 7, 12, 3, 1.5, 3, 2.2, 1.4, 6, 5, 3, 3, 2.2, 1.4, 6, 5, 3, 4];
const trunk = [0, 1, 2, 3, 4, 5, 8, 11, 14, SKULL];
const isTrunk = mass.map((_, i) => trunk.includes(i));
const arms = [
  [5, 6, 7],
  [11, 12, 13],
];
const legs = [
  [8, 9, 10],
  [14, 15, 16],
];
// Bones and the bracing that keeps the pelvis and the rib cage in shape.
const rigid = [
  [0, 1],
  [0, 8],
  [0, 14],
  [8, 14],
  [1, 8],
  [1, 14],
  [2, 3],
  [2, 5],
  [2, 11],
  [3, 5],
  [3, 11],
  [5, 11],
  [3, 4],
  [4, 5],
  [4, 11],
  [2, 4],
  [1, 2],
  [4, SKULL],
  [5, 6],
  [6, 7],
  [11, 12],
  [12, 13],
  [8, 9],
  [9, 10],
  [14, 15],
  [15, 16],
];
// The lower back and the neck give a little under load.
const soft = [
  [0, 2, 0.3],
  [0, 3, 0.2],
  [1, 3, 0.22],
  [8, 5, 0.14],
  [14, 11, 0.14],
  [8, 11, 0.12],
  [14, 5, 0.12],
  [8, 2, 0.2],
  [14, 2, 0.2],
  [3, SKULL, 0.16],
  [5, SKULL, 0.1],
  [11, SKULL, 0.1],
];
// Contact radius of each pivot on the canvas when nothing better is known.
const band = [
  [0.1, 0.17],
  [0.09, 0.17],
  [0.09, 0.17],
  [0.06, 0.13],
  [0.05, 0.11],
  [0.05, 0.1],
  [0.063, 0.063],
  [0.045, 0.045],
  [0.085, 0.14],
  [0.076, 0.076],
  [0.085, 0.085],
  [0.05, 0.1],
  [0.063, 0.063],
  [0.045, 0.045],
  [0.085, 0.14],
  [0.076, 0.076],
  [0.085, 0.085],
  [0.095, 0.105],
];
// Soft tissue around the pivots, for limbs meeting a trunk or each other.
const size = { elbow: 0.04, wrist: 0.045, forearm: 0.04, knee: 0.06, ankle: 0.05, shin: 0.05 };

const ids = new WeakMap();
let serial = 0;
const id = (object) => {
  if (!object || typeof object !== "object") return 0;
  if (!ids.has(object)) ids.set(object, ++serial);
  return ids.get(object);
};

// Is this frame inside a fall that nobody is controlling? A cover, a count
// and the short finish keep their own choreography on the way down.
export function falling(frame) {
  const { beat, u } = frame;
  if (!beat || beat.landing == null || beat.attempt || !(beat.key in fallPlan.tail)) return null;
  if (!flatBack(beat)) return null;
  const dt = (u - beat.landing) * beat.length;
  const receiver = 1 - beat.offense;
  if (dt <= 0 || dt >= tailOf(beat.key, false, beat)) return null;
  const sides = fallPlan.both.includes(beat.key) ? [receiver, beat.offense] : [receiver];
  return { dt, kind: beat.key, receiver, sides, beat };
}

// How long this wrestler stays a ragdoll after the cue. Somebody who is going to
// stay down has nothing left to catch themselves with. The more they have taken,
// the later the muscles come back, but always in time for the first try at getting up.
export function tailOf(kind, leading, beat) {
  const tail = fallPlan.tail[leading ? kind + "Lead" : kind] ?? fallPlan.tail[kind];
  const s = beat?.down?.sides[leading ? beat.offense : 1 - beat.offense];
  if (!s) return tail;
  const moves = Math.min(s.tries[0]?.at ?? s.up, beat.down.hinge) - beat.landing * beat.length;
  return Math.max(tail, Math.min(tail + 0.2 + 0.9 * s.hurt, 1.7, moves - 0.05));
}
// What they have already taken, from nothing to one, in a fall they stay down from.
const toll = (beat, side) => beat.down?.sides[side]?.hurt ?? 0;

const scratch = new WeakMap();
// Solved pivots in the rig's own frame, with the pelvis height included.
function pivots(p, rig, out = []) {
  let m = scratch.get(rig.joints);
  if (!m) scratch.set(rig.joints, (m = rig.joints.map(() => new Matrix4())));
  poseRig(m, rig.joints, p);
  for (let j = 0; j < 17; j++) {
    const point = (out[j] ??= new Vector3()).copy(rig.joints[j]).applyMatrix4(m[j]);
    point.y += p.y;
  }
  const skull = (out[SKULL] ??= new Vector3()).copy(rig.joints[4]);
  skull.y += 0.085;
  skull.z += 0.02;
  skull.applyMatrix4(m[4]).y += p.y;
  return out;
}

// A frame fixed at the start of the fall: the wrestler's own heading then,
// in unscaled rig metres, so every bone keeps one length throughout.
function space(p0, rig, side) {
  const s = side ? -1 : 1;
  const theta0 = p0.yaw + (s * Math.PI) / 2;
  const { scale } = rig;
  const point = new Vector3();
  return {
    s,
    theta0,
    scale,
    // From a rig-space point of any wrestler into this frame.
    enter(local, p, fromSide, fromScale, out, i) {
      const sign = fromSide ? -1 : 1;
      point
        .copy(local)
        .multiply(fromScale)
        .applyAxisAngle(up, p.yaw + (sign * Math.PI) / 2);
      point.x += sign * p.x;
      point.z += sign * p.z;
      point.applyAxisAngle(up, -theta0).divide(scale);
      out[i] = point.x;
      out[i + 1] = point.y;
      out[i + 2] = point.z;
    },
    // Back into ring metres.
    ring(x, y, z, out) {
      return out.set(x, y, z).multiply(scale).applyAxisAngle(up, theta0);
    },
  };
}

function build(key, side, kind, leading, beat, rigs, sample, frame) {
  const other = 1 - side;
  const at = (k) => {
    const dt = (k - lead) / hz;
    const u = beat.landing + dt / beat.length;
    return sample({ ...frame, u, time: beat.start + u * beat.length });
  };
  const first = at(0);
  const frameOf = space(first[side], rigs[side], side);
  const tail = tailOf(kind, leading, beat);
  const spent = toll(beat, side);
  const last = Math.ceil((tail - fallPlan.start) * hz);
  const auth = [],
    foe = [],
    state = [];
  const own = [],
    theirs = [];
  function read(k) {
    if (auth[k]) return;
    const pair = k ? at(k) : first;
    const a = (auth[k] = new Float64Array(count * 3));
    const b = (foe[k] = new Float64Array(17 * 3));
    pivots(pair[side], rigs[side], own);
    for (let i = 0; i < count; i++) frameOf.enter(own[i], pair[side], side, rigs[side].scale, a, i * 3);
    pivots(pair[other], rigs[other], theirs);
    for (let i = 0; i < 17; i++) frameOf.enter(theirs[i], pair[other], other, rigs[other].scale, b, i * 3);
  }
  read(0);
  read(1);
  read(lead);
  // Whatever rests on the canvas at the cue defines how thick it is there.
  const radius = new Float64Array(count);
  for (let i = 0; i < count; i++) radius[i] = clamp(auth[lead][i * 3 + 1], band[i][0], band[i][1]);
  const x = Float64Array.from(auth[0]);
  const v = new Float64Array(count * 3);
  for (let i = 0; i < count * 3; i++) v[i] = (auth[1][i] - auth[0][i]) * hz;
  state[0] = Float64Array.from(x);
  // A harder drop swings the legs further. A light body is thrown about
  // more than a heavy one by the same lift.
  const { scale } = rigs[side];
  const speed = Math.max(0, (auth[lead - 1][1] - auth[lead][1]) * hz * scale.y);
  const force = clamp(Math.sqrt(rigs[other].scale.x / (scale.x * scale.y)), 0.83, 1.18);
  const drive = force * clamp(speed / 5.4, 0.64, 1.18) * (1 + 0.3 * spent);
  const trailing = beat.variant || (side ? -1 : 1);
  const kick = legs.map((_, i) => drive * fallPlan.swing[kind][(i ? -1 : 1) === trailing ? 0 : 1]);
  const entry = { key, side, kind, tail, last, auth, foe, state, radius, frameOf };
  let done = 0;
  entry.reach = (k) => {
    k = Math.min(k, last);
    for (; done < k; done++) {
      read(done + 1);
      advance(x, v, auth[done], auth[done + 1], foe[done], foe[done + 1], radius, (done - lead) / hz, kick, {
        tail,
        scaleY: rigs[side].scale.y,
        girth: 1,
        foeGirth: 0.5 + 0.5 * rigs[other].scale.x,
        spent,
        // Hard enough to throw the whole body back up off the boards.
        launch: beat.down ? drive * (0.95 + 0.4 * spent) * (leading ? 0.6 : 1) : 0,
        clutch: kind === "chokeslam" ? arms[trailing > 0 ? 1 : 0][2] : -1,
      });
      state[done + 1] = Float64Array.from(x);
    }
    return entry;
  };
  return entry;
}

// --- one display frame of physics -------------------------------------
const target = new Float64Array(count * 3);
const rival = new Float64Array(17 * 3);
const old = new Float64Array(count * 3);
const struckAt = new Float64Array(count);
const rubbed = new Uint8Array(count);
const basisA = new Float64Array(9),
  basisS = new Float64Array(9);

// Orthonormal frame from an origin, an up pivot and a left to right pair.
function basis(p, o, t, r, l, out) {
  let yx = p[t * 3] - p[o * 3],
    yy = p[t * 3 + 1] - p[o * 3 + 1],
    yz = p[t * 3 + 2] - p[o * 3 + 2];
  let n = Math.hypot(yx, yy, yz) || 1;
  yx /= n;
  yy /= n;
  yz /= n;
  let xx = p[r * 3] - p[l * 3],
    xy = p[r * 3 + 1] - p[l * 3 + 1],
    xz = p[r * 3 + 2] - p[l * 3 + 2];
  const d = xx * yx + xy * yy + xz * yz;
  xx -= d * yx;
  xy -= d * yy;
  xz -= d * yz;
  n = Math.hypot(xx, xy, xz) || 1;
  xx /= n;
  xy /= n;
  xz /= n;
  out[0] = xx;
  out[1] = xy;
  out[2] = xz;
  out[3] = yx;
  out[4] = yy;
  out[5] = yz;
  out[6] = xy * yz - xz * yy;
  out[7] = xz * yx - xx * yz;
  out[8] = xx * yy - xy * yx;
}

// Where a limb pivot would be if the muscles still held the authored
// shape: the same offset from the rib cage or pelvis, in the body's frame.
function held(x, a, origin, i, out) {
  const ax = a[i * 3] - a[origin * 3],
    ay = a[i * 3 + 1] - a[origin * 3 + 1],
    az = a[i * 3 + 2] - a[origin * 3 + 2];
  for (let k = 0; k < 3; k++) {
    const along = ax * basisA[k * 3] + ay * basisA[k * 3 + 1] + az * basisA[k * 3 + 2];
    out[0] += along * basisS[k * 3];
    out[1] += along * basisS[k * 3 + 1];
    out[2] += along * basisS[k * 3 + 2];
  }
  out[0] += x[origin * 3];
  out[1] += x[origin * 3 + 1];
  out[2] += x[origin * 3 + 2];
}

const reachOut = [0, 0, 0];
// Tone moves a part towards its held place without throwing it there: the
// shift is taken out of the step, so it adds no momentum of its own.
function drift(x, i, goal, share) {
  // A held place inside the other wrestler cannot be reached. Aim for the
  // nearest free spot so the limb rests against them instead of shoving.
  for (const [a, b, t, girth] of foeBody)
    if (outside(goal[0], goal[1], goal[2], rival, a, b, t, girth + 0.05)) {
      goal[0] += push[0];
      goal[1] += push[1];
      goal[2] += push[2];
    }
  for (let k = 0; k < 3; k++) {
    const n = i * 3 + k;
    const move = share * (goal[k] - x[n]);
    x[n] += move;
    old[n] += move;
  }
}
const rate = (lambda) => 1 - Math.exp(-lambda * h);

// Tone in 1/s: how quickly a part is pulled back to the authored shape.
// It only comes part of the way back. The handover to the recovery is a
// blend of poses, which cannot push a blocked limb through an opponent.
function tone(dt, tail, floor, hold = 0.08) {
  const going = 1 - smooth(dt, 0, hold);
  return floor + (160 - floor) * going * going + 5 * smooth(dt, tail - 0.4, tail);
}

// The deck is sprung. It gives under the body and throws it back up a
// moment later, the same dip the canvas mesh shows. Seen from the deck,
// that is an extra push on everything near it. A leg in the air is not
// carried by the deck and feels gravity alone, as followCanvas draws it.
export const deck = { depth: 0.139, rate: 24, decay: 8.8, share: 0.5 };
function deckPush(t) {
  if (t <= 0 || t > 0.6) return 0;
  const { depth, rate: w, decay: b, share } = deck;
  return (
    -share * depth * Math.exp(-b * t) * ((w * w - b * b) * Math.sin(w * t) + 2 * b * w * Math.cos(w * t))
  );
}

// Somebody who falls like a dead weight is thrown clear of the boards as they
// spring back: metres per second at the end of the push, for a launch of one.
const thrown = { from: 0.045, to: 0.115 };
function throwBack(t) {
  const { from, to } = thrown;
  if (t <= from || t >= to) return 0;
  return (
    ((Math.PI / 2) * Math.sin((Math.PI * (t - from)) / (to - from)) + gravity * (to - from)) / (to - from)
  );
}

// How near the canvas a trunk pivot counts as lying on it, and how much
// of a limb's pull it then feels.
const pinned = { reach: 0.012, share: 0.25 };
const neckDamping = 30;
const neckBrace = (dt) => 60 * (1 - smooth(dt, 0.08, 0.25));
// Wrist pivot to fingertips, and the fingertips' clearance, rig metres.
const hand = { reach: 0.17, clear: 0.025 };
const inverse = new Float64Array(count);
const top = 7.5;
function link(x, i, j, length, share) {
  const a = i * 3,
    b = j * 3;
  const dx = x[b] - x[a],
    dy = x[b + 1] - x[a + 1],
    dz = x[b + 2] - x[a + 2];
  const d = Math.hypot(dx, dy, dz);
  if (d < 1e-9) return;
  const wi = inverse[i],
    wj = inverse[j];
  if (!(wi + wj)) return;
  const f = (share * (d - length)) / (d * (wi + wj));
  x[a] += dx * f * wi;
  x[a + 1] += dy * f * wi;
  x[a + 2] += dz * f * wi;
  x[b] -= dx * f * wj;
  x[b + 1] -= dy * f * wj;
  x[b + 2] -= dz * f * wj;
}
// Keep a point outside a capsule. Returns the push so a midpoint can
// hand it on to both of its ends.
const push = [0, 0, 0];
function outside(px, py, pz, q, i, j, t, reach) {
  const ax = q[i * 3],
    ay = q[i * 3 + 1],
    az = q[i * 3 + 2];
  const bx = ax + (q[j * 3] - ax) * t - ax,
    by = ay + (q[j * 3 + 1] - ay) * t - ay,
    bz = az + (q[j * 3 + 2] - az) * t - az;
  const along = clamp(
    ((px - ax) * bx + (py - ay) * by + (pz - az) * bz) / Math.max(1e-9, bx * bx + by * by + bz * bz),
  );
  const dx = px - ax - bx * along,
    dy = py - ay - by * along,
    dz = pz - az - bz * along;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 >= reach * reach) return false;
  const d = Math.sqrt(d2);
  if (d < 1e-6) {
    push[0] = 0;
    push[1] = reach;
    push[2] = 0;
    return true;
  }
  const f = (reach - d) / d;
  push[0] = dx * f;
  push[1] = dy * f;
  push[2] = dz * f;
  return true;
}

// The trunk as three capsules and a skull, the opponent with limbs too.
const ownBody = [
  [0, 1, 1, 0.115],
  [1, 2, 1, 0.12],
  [2, 3, 0.7, 0.125],
  [SKULL, SKULL, 0, 0.1],
];
const ownThighs = [
  [8, 9, 1, 0.075],
  [14, 15, 1, 0.075],
];
const foeBody = [
  [0, 1, 1, 0.125, 1],
  [1, 2, 1, 0.13, 1],
  [2, 3, 0.7, 0.135, 1],
  [4, 4, 0, 0.115, 0],
  [5, 6, 1, 0.05, 0],
  [6, 7, 1, 0.045, 0],
  [11, 12, 1, 0.05, 0],
  [12, 13, 1, 0.045, 0],
  [8, 9, 1, 0.08, 0],
  [9, 10, 1, 0.055, 0],
  [14, 15, 1, 0.08, 0],
  [15, 16, 1, 0.055, 0],
];
// Limb points to keep clear: both pivots and the middle of the lower segment.
const probes = [
  [6, 6, size.elbow, false],
  [7, 7, size.wrist, false],
  [6, 7, size.forearm, false],
  [12, 12, size.elbow, false],
  [13, 13, size.wrist, false],
  [12, 13, size.forearm, false],
  [9, 9, size.knee, true],
  [10, 10, size.ankle, true],
  [9, 10, size.shin, true],
  [15, 15, size.knee, true],
  [16, 16, size.ankle, true],
  [15, 16, size.shin, true],
];

// The trunk stops dead and each leg turns on about its hip as one piece. The
// hips keep the way they had along the mat.
function swingLegs(x, v, kick) {
  basis(x, 0, 1, 8, 14, basisS);
  const [ax, ay, az] = basisS;
  legs.forEach(([hip, knee, ankle], i) => {
    const turn = kick[i] / Math.max(0.5, distance(x, hip, ankle));
    for (const j of [knee, ankle]) {
      const rx = x[j * 3] - x[hip * 3],
        ry = x[j * 3 + 1] - x[hip * 3 + 1],
        rz = x[j * 3 + 2] - x[hip * 3 + 2];
      v[j * 3] = v[hip * 3] - turn * (ay * rz - az * ry);
      v[j * 3 + 1] = -turn * (az * rx - ax * rz);
      v[j * 3 + 2] = v[hip * 3 + 2] - turn * (ax * ry - ay * rx);
    }
  });
}

function advance(x, v, a0, a1, f0, f1, radius, from, kick, body) {
  const { tail, scaleY, girth, foeGirth, clutch, spent, launch } = body;
  for (let step = 0; step < substeps; step++) {
    const f = (step + 1) / substeps;
    const dt = from + f / hz;
    for (let i = 0; i < count * 3; i++) target[i] = a0[i] + (a1[i] - a0[i]) * f;
    for (let i = 0; i < 17 * 3; i++) rival[i] = f0[i] + (f1[i] - f0[i]) * f;
    old.set(x);
    // Up to the contact every part is carried by the booking.
    if (dt <= 1e-9) {
      x.set(target);
      for (let k = 0; k < count * 3; k++) v[k] = (x[k] - old[k]) / h;
      continue;
    }
    if (dt <= h + 1e-9) swingLegs(x, v, kick);
    const sprung = deckPush(dt - h / 2) + launch * throwBack(dt - h / 2);
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      // A trunk lying on the canvas is held there by its own weight. A
      // limb that is pushed aside turns at its joint and does not drag the
      // hips or the shoulders round with it.
      const lying = isTrunk[i] && x[k + 1] <= radius[i] + pinned.reach;
      inverse[i] = (lying ? pinned.share : 1) / mass[i];
      const near = 1 - smooth(x[k + 1], 0.125, 0.345);
      v[k + 1] += ((sprung * near - gravity) / scaleY) * h;
      x[k] += v[k] * h;
      x[k + 1] += v[k + 1] * h;
      x[k + 2] += v[k + 2] * h;
    }
    // Muscle tone. Limbs hold their authored shape relative to the trunk
    // they hang from, with a strength that drops away into the fall.
    basis(target, 2, 3, 5, 11, basisA);
    basis(x, 2, 3, 5, 11, basisS);
    for (const [, elbow, wrist] of arms)
      for (const i of [elbow, wrist]) {
        // The arms stay live for the slap, then drop.
        // A hand at the throat after a chokeslam stays there.
        const lambda =
          (wrist === clutch ? 60 * (launch ? 1 - smooth(dt, 0.15, 0.4) : 1) : 0) +
          tone(dt, tail, launch ? 6 * smooth(dt, 0.2, 0.5) + 0.5 : 1.5) +
          70 * (1 - smooth(dt, 0.04, 0.11));
        reachOut[0] = reachOut[1] = reachOut[2] = 0;
        held(x, target, 2, i, reachOut);
        drift(x, i, reachOut, rate(lambda));
      }
    {
      // A trained bump keeps the chin tucked. The neck braces for the
      // mat and gives only a little once the shoulders have stopped. The
      // rib cage alone cannot hold the head: its four points lie nearly in
      // one plane, so the neck needs tone of its own.
      const neck = rate(tone(dt, tail, 24) + neckBrace(dt));
      for (const [origin, i] of [
        [3, 4],
        [4, SKULL],
      ]) {
        reachOut[0] = reachOut[1] = reachOut[2] = 0;
        held(x, target, origin, i, reachOut);
        drift(x, i, reachOut, neck);
      }
    }
    basis(target, 0, 1, 8, 14, basisA);
    basis(x, 0, 1, 8, 14, basisS);
    for (const [, knee, ankle] of legs)
      for (const i of [knee, ankle]) {
        const lambda = tone(dt, tail, (i === knee ? 1.5 : 1) - 0.6 * spent, 0.02);
        reachOut[0] = reachOut[1] = reachOut[2] = 0;
        held(x, target, 0, i, reachOut);
        drift(x, i, reachOut, rate(lambda));
      }
    {
      // The booked line still owns where the body ends up. It steers the
      // trunk gently along the mat at once and lifts it only as tone returns.
      const along = rate(5 + 10 * smooth(dt, tail - 0.45, tail - 0.05));
      const lift = rate(10 * smooth(dt, tail - 0.42, tail - 0.05));
      for (const i of trunk) {
        const k = i * 3;
        for (const [n, share] of [
          [k, along],
          [k + 1, lift],
          [k + 2, along],
        ]) {
          const move = share * (target[n] - x[n]);
          x[n] += move;
          old[n] += move;
        }
      }
      for (const [i, j, share] of soft) {
        const k = i * 3,
          l = j * 3;
        link(
          x,
          i,
          j,
          Math.hypot(target[l] - target[k], target[l + 1] - target[k + 1], target[l + 2] - target[k + 2]),
          share,
        );
      }
    }
    struckAt.fill(0);
    rubbed.fill(0);
    for (let pass = 0; pass < 4; pass++) {
      for (const [i, j] of rigid) {
        const k = i * 3,
          l = j * 3;
        link(
          x,
          i,
          j,
          Math.hypot(target[l] - target[k], target[l + 1] - target[k + 1], target[l + 2] - target[k + 2]),
          1,
        );
      }
      // Elbows and knees stop at full flexion. A knee also cannot bend
      // forwards: the shin stays behind the line of the thigh.
      for (const [limbs, limit] of [
        [arms, flexion.elbow],
        [legs, flexion.knee],
      ])
        for (const [root, mid, tip] of limbs) {
          const upper = distance(target, root, mid),
            lower = distance(target, mid, tip);
          const min = Math.sqrt(
            upper * upper + lower * lower + 2 * upper * lower * Math.cos((limit * Math.PI) / 180),
          );
          if (distance(x, root, tip) < min) {
            inverse[root] *= 0.2;
            link(x, root, tip, min, 1);
            inverse[root] *= 5;
          }
          if (limbs === legs) hinge(x, root, mid, tip);
        }
      // The hips only turn so far: a thigh cannot fold flat against the
      // belly, swing up beside the ribs or cross far over the other leg.
      basis(x, 0, 1, 8, 14, basisS);
      hip(x, 8, 9, 1);
      hip(x, 14, 15, -1);
      // Knees and ankles do not pass through each other.
      apart(x, 9, 15, 0.13);
      apart(x, 10, 16, 0.105);
      // Limbs stay outside the trunk, the thighs and the other wrestler.
      for (const [i, j, r, leg] of probes) {
        const mid = i !== j;
        for (const set of [ownBody, leg ? null : ownThighs, foeBody]) {
          if (!set) continue;
          const points = set === foeBody ? rival : x;
          for (const [a, b, t, girthAt, wide] of set) {
            const k = i * 3,
              l = j * 3;
            const px = mid ? (x[k] + x[l]) / 2 : x[k],
              py = mid ? (x[k + 1] + x[l + 1]) / 2 : x[k + 1],
              pz = mid ? (x[k + 2] + x[l + 2]) / 2 : x[k + 2];
            const fat = set === foeBody ? (wide ? foeGirth : 1) : girth;
            if (!outside(px, py, pz, points, a, b, t, girthAt * fat + r)) continue;
            // Slide the limb out without throwing it. A push that gave the
            // limb speed would fight the bones and pump energy into it.
            for (const n of mid ? [k, l] : [k])
              for (let c = 0; c < 3; c++) {
                x[n + c] += push[c];
                old[n + c] += push[c];
              }
            // Skin on skin drags. The limb slides off the other wrestler.
            if (set === foeBody) rubbed[i] = rubbed[j] = rubbed[i - 1] = 1;
          }
        }
      }
      // The canvas.
      for (let i = 0; i < count; i++) {
        const k = i * 3 + 1;
        if (x[k] >= radius[i]) continue;
        if (!struckAt[i]) struckAt[i] = Math.min(-1e-9, v[k]);
        x[k] = radius[i];
      }
      // The hand reaches on past the wrist. On a forearm that points down
      // the fingers would dig in, so the elbow settles and the wrist lifts.
      for (const [, e, w] of arms) {
        const ke = e * 3 + 1,
          kw = w * 3 + 1;
        const dy = x[kw] - x[ke];
        if (dy >= 0) continue;
        const q = hand.reach / Math.hypot(x[kw - 1] - x[ke - 1], dy, x[kw + 1] - x[ke + 1]);
        const short = hand.clear - (x[kw] + dy * q);
        if (short <= 0) continue;
        const drop = Math.min(short / (2 * q), Math.max(0, x[ke] - radius[e]));
        const lift = (short - q * drop) / (1 + q);
        x[ke] -= drop;
        old[ke] -= drop;
        x[kw] += lift;
        old[kw] += lift;
        if (!struckAt[w]) struckAt[w] = Math.min(-1e-9, v[kw]);
      }
    }
    // New velocities, with what the mat gives back and what it grips.
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      const drag = Math.exp(-(isTrunk[i] ? 0.7 : rubbed[i] ? 24 : 2.1) * h);
      v[k] = ((x[k] - old[k]) / h) * drag;
      v[k + 1] = ((x[k + 1] - old[k + 1]) / h) * drag;
      v[k + 2] = ((x[k + 2] - old[k + 2]) / h) * drag;
      // No part of a falling body outruns the fall itself.
      const speed = Math.hypot(v[k], v[k + 1], v[k + 2]);
      if (speed > top) for (let c = 0; c < 3; c++) v[k + c] *= top / speed;
      const incoming = struckAt[i];
      if (incoming < 0) {
        const bounce = incoming < -0.9 ? -incoming * (isTrunk[i] ? (launch ? 0.2 : 0) : 0.28) : 0;
        v[k + 1] = Math.max(v[k + 1], bounce);
        const grip = clamp(1 - (0.9 * (bounce - incoming)) / Math.max(1e-6, Math.hypot(v[k], v[k + 2])));
        v[k] *= grip * Math.exp(-9 * h);
        v[k + 2] *= grip * Math.exp(-9 * h);
      }
    }
    // The braced neck damps the head's swing about the shoulders, so the
    // head follows the trunk instead of whipping on alone. So does an arm
    // that is held across the chest.
    {
      const keep = Math.exp(-(neckDamping + 2 * neckBrace(dt)) * h);
      for (const i of clutch < 0 ? [4, SKULL] : [4, SKULL, clutch - 1, clutch]) {
        const k = i * 3;
        for (let c = 0; c < 3; c++) v[k + c] = v[9 + c] + (v[k + c] - v[9 + c]) * keep;
      }
    }
  }
}

function distance(p, i, j) {
  return Math.hypot(p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1], p[j * 3 + 2] - p[i * 3 + 2]);
}

// Flexion is measured forwards from hanging straight down, abduction
// outwards from the midline, both in the simulated pelvis' own frame.
const hipRange = { flex: [-0.45, 2.05], abduct: [-0.38, 0.85] };
function hip(x, root, knee, out) {
  const dx = x[knee * 3] - x[root * 3],
    dy = x[knee * 3 + 1] - x[root * 3 + 1],
    dz = x[knee * 3 + 2] - x[root * 3 + 2];
  const length = Math.hypot(dx, dy, dz);
  if (length < 1e-6) return;
  const side = out * (dx * basisS[0] + dy * basisS[1] + dz * basisS[2]);
  const along = dx * basisS[3] + dy * basisS[4] + dz * basisS[5];
  const front = dx * basisS[6] + dy * basisS[7] + dz * basisS[8];
  const flex = Math.atan2(front, -along);
  const abduct = Math.atan2(side, Math.hypot(along, front));
  const f = clamp(flex, ...hipRange.flex),
    a = clamp(abduct, ...hipRange.abduct);
  if (f === flex && a === abduct) return;
  const r = Math.cos(a) * length;
  const sx = out * Math.sin(a) * length,
    sy = -Math.cos(f) * r,
    sz = Math.sin(f) * r;
  for (let c = 0; c < 3; c++)
    x[knee * 3 + c] = x[root * 3 + c] + sx * basisS[c] + sy * basisS[3 + c] + sz * basisS[6 + c];
}

function apart(x, i, j, gap) {
  const d = distance(x, i, j);
  if (d >= gap || d < 1e-9) return;
  link(x, i, j, gap, 1);
}

// The knee is a hinge. With the thigh in its neutral turn the hinge lies
// along the pelvis' side-to-side line, seen square to the thigh, and the
// hip lets the thigh turn only so far either way of that. So the shin may
// fold back, and swing out or in a little as it does, but it never folds
// forwards. A leg that is all but straight is left alone: it has no bend to
// read, and one lying on the canvas always sags a few degrees at the knee.
//
// The correction is the shortest way back into that range and is zero at
// its edge, so a leg resting against the limit is not thrown about.
export const kneeRange = { turn: 0.8, slack: 0.16, share: 0.5 };
function hinge(x, hip, knee, ankle) {
  let tx = x[knee * 3] - x[hip * 3],
    ty = x[knee * 3 + 1] - x[hip * 3 + 1],
    tz = x[knee * 3 + 2] - x[hip * 3 + 2];
  const tn = Math.hypot(tx, ty, tz);
  if (tn < 1e-6) return;
  tx /= tn;
  ty /= tn;
  tz /= tn;
  const sx = x[ankle * 3] - x[knee * 3],
    sy = x[ankle * 3 + 1] - x[knee * 3 + 1],
    sz = x[ankle * 3 + 2] - x[knee * 3 + 2];
  const length = Math.hypot(sx, sy, sz);
  if (length < 1e-6) return;
  // The hinge axis at the neutral turn of the hip.
  let ax = x[8 * 3] - x[14 * 3],
    ay = x[8 * 3 + 1] - x[14 * 3 + 1],
    az = x[8 * 3 + 2] - x[14 * 3 + 2];
  const width = Math.hypot(ax, ay, az) || 1;
  const d = ax * tx + ay * ty + az * tz;
  ax -= d * tx;
  ay -= d * ty;
  az -= d * tz;
  const an = Math.hypot(ax, ay, az);
  // A thigh lying along the hip line gives no axis to read.
  if (an < 0.2 * width) return;
  ax /= an;
  ay /= an;
  az /= an;
  // Backwards for this thigh: the way the heel goes when the knee folds.
  const bx = ay * tz - az * ty,
    by = az * tx - ax * tz,
    bz = ax * ty - ay * tx;
  const along = sx * tx + sy * ty + sz * tz;
  const back = sx * bx + sy * by + sz * bz;
  const out = sx * ax + sy * ay + sz * az;
  const bent = Math.hypot(back, out);
  const free = Math.sin(kneeRange.slack) * length;
  if (bent <= free) return;
  const turn = Math.atan2(out, back);
  if (Math.abs(turn) <= kneeRange.turn) return;
  // The nearest allowed bend: on the edge of the hip's turn, or barely
  // bent at all, whichever is the shorter move.
  const edge = Math.sign(turn) * kneeRange.turn;
  const onEdge = bent * Math.cos(turn - edge);
  let goBack, goOut;
  if (onEdge > 0 && bent * Math.abs(Math.sin(turn - edge)) < bent - free) {
    goBack = onEdge * Math.cos(edge);
    goOut = onEdge * Math.sin(edge);
  } else {
    goBack = (back * free) / bent;
    goOut = (out * free) / bent;
  }
  const kept =
    Math.sqrt(Math.max(0, length * length - goBack * goBack - goOut * goOut)) * (along < 0 ? -1 : 1);
  const w = kneeRange.share;
  const k = ankle * 3;
  const mx = w * (x[knee * 3] + kept * tx + goBack * bx + goOut * ax - x[k]),
    my = w * (x[knee * 3 + 1] + kept * ty + goBack * by + goOut * ay - x[k + 1]),
    mz = w * (x[knee * 3 + 2] + kept * tz + goBack * bz + goOut * az - x[k + 2]);
  const move = Math.hypot(mx, my, mz);
  if (move < 1e-12) return;
  // A joint at its limit stops the shin. It does not throw it back: the
  // move is taken out of the step, along with any speed into the limit.
  const into = Math.min(
    0,
    ((x[k] - old[k]) * mx + (x[k + 1] - old[k + 1]) * my + (x[k + 2] - old[k + 2]) * mz) / move,
  );
  const carry = 1 + into / move;
  x[k] += mx;
  x[k + 1] += my;
  x[k + 2] += mz;
  old[k] += mx * carry;
  old[k + 1] += my * carry;
  old[k + 2] += mz * carry;
}

// --- cache and output ---------------------------------------------------
// A stored fall is a pure function of the beat, so it can be kept between
// frames. It is never a playback history: any seek rebuilds the same one.
const cache = new Map();
const now = [0, 0, 0];
function entryFor(side, fall, rigs, m, frame, sample, p, pelvis) {
  const { beat, kind } = fall;
  const key = [
    id(m),
    id(rigs[0].joints),
    id(rigs[1].joints),
    beat.start,
    beat.key,
    beat.offense,
    beat.variant,
    beat.length,
    beat.landing,
    beat.fatigue?.join(":"),
    beat.down?.sides.map((s) => s && [s.hurt, s.up, s.tries[0]?.at].join(",")).join(":"),
    side,
    rigs[0].scale.x,
    rigs[0].scale.y,
    rigs[1].scale.x,
    rigs[1].scale.y,
  ].join("|");
  const g = (fall.dt - fallPlan.start) * hz;
  let entry = cache.get(key);
  if (entry) {
    // The same beat can be asked for with another match's motion. Trust a
    // stored fall only while the booked pelvis still agrees with it.
    const k = Math.min(Math.floor(g), entry.last - 1);
    entry.reach(k + 1);
    const f = clamp(g - k);
    entry.frameOf.enter(pelvis, p, side, rigs[side].scale, now, 0);
    for (let n = 0; n < 3; n++) {
      const stored = entry.auth[k][n] + (entry.auth[k + 1][n] - entry.auth[k][n]) * f;
      if (Math.abs(stored - now[n]) > 0.012) entry = null;
      if (!entry) break;
    }
  }
  if (!entry) {
    entry = build(key, side, kind, side === beat.offense, beat, rigs, sample, frame);
    cache.delete(key);
    cache.set(key, entry);
    if (cache.size > 8) cache.delete(cache.keys().next().value);
  }
  return entry;
}

const angle = (y, z) => Math.atan2(z, y);
const local = [];
const world = new Vector3();

// The solved fall behind a frame, for tests and tools: one set of pivots
// per 1/60 s from fallPlan.start, in the fall's own frame and in unscaled
// rig metres, beside the booked pivots and the canvas radius of each. Pass
// the booked poses, before the ragdoll has been applied to them.
export function solved(poses, rigs, fall, m, frame, sample, side) {
  const booked = pivots(poses[side], rigs[side], []);
  const entry = entryFor(side, fall, rigs, m, frame, sample, poses[side], booked[0]);
  entry.reach(entry.last);
  const { state, auth, radius, tail, last } = entry;
  return { state, booked: auth, radius, tail, last, hz, start: fallPlan.start };
}

// Replace the booked limbs and trunk with the simulated ones for as long
// as the fall lasts. Returns how much of each wrestler the physics owns.
export function ragdoll(poses, rigs, fall, m, frame, sample, { weightScale = 1 } = {}) {
  const owned = [0, 0];
  for (const side of fall.sides) {
    const p = poses[side],
      rig = rigs[side],
      { scale } = rig;
    const tail = tailOf(fall.kind, side === fall.beat.offense, fall.beat);
    const weight = (1 - smooth(fall.dt, tail - 0.3, tail)) * clamp(weightScale);
    if (!(weight > 0)) continue;
    const s = side ? -1 : 1;
    const authored = pivots(p, rig, []);
    const entry = entryFor(side, fall, rigs, m, frame, sample, p, authored[0]);
    const g = (fall.dt - fallPlan.start) * hz;
    const k = Math.min(Math.floor(g), entry.last - 1);
    entry.reach(k + 1);
    const f = clamp(g - k);
    const a = entry.state[k],
      b = entry.state[k + 1];
    // Simulated pivots back in this frame's rig space.
    const theta = p.yaw + (s * Math.PI) / 2;
    for (let i = 0; i < count; i++) {
      const n = i * 3;
      entry.frameOf.ring(
        a[n] + (b[n] - a[n]) * f,
        a[n + 1] + (b[n + 1] - a[n + 1]) * f,
        a[n + 2] + (b[n + 2] - a[n + 2]) * f,
        world,
      );
      world.x -= s * p.x;
      world.z -= s * p.z;
      (local[i] ??= new Vector3()).copy(world).applyAxisAngle(up, -theta).divide(scale);
    }
    apply(p, rig, s, authored, local, weight, !!fall.beat.down);
    liftHands(p, rig.joints);
    owned[side] = weight;
  }
  return owned;
}

// Fit the pose to the simulated body. The rig's trunk has a heading, a
// pitch, a spinal curve and a twist. Measure each on the simulated pivots
// and on the booked ones in the same way and apply the difference.
function apply(p, rig, s, authored, sim, w, limp) {
  const { scale } = rig;
  // Heading from the hip line, which the rig keeps level.
  const hx = sim[8].x - sim[14].x,
    hz2 = sim[8].z - sim[14].z;
  const level = Math.hypot(hx, hz2) / Math.max(1e-6, sim[8].distanceTo(sim[14]));
  const yaw = w * level * Math.atan2(-hz2, hx);
  const root = sim[0];
  const dx = root.x,
    dy = root.y - p.y,
    dz = root.z;
  // Everything else is measured in the turned frame, about the new root.
  const turned = sim.map((q) => q.clone().sub(root).applyAxisAngle(up, -yaw));
  const base = authored.map((q) => q.clone().sub(authored[0]));
  const lower = (set) => angle(set[2].y - set[0].y, set[2].z - set[0].z);
  const chest = (set) => angle(set[3].y - set[2].y, set[3].z - set[2].z);
  const dLower = wrap(lower(turned) - lower(base)),
    dChest = wrap(chest(turned) - chest(base));
  const spine = clamp((dChest - dLower) / 0.68, -0.7, 0.7);
  const pitch = dLower - 0.32 * spine;
  const twistOf = (set, tilt) => {
    const line = set[5].clone().sub(set[11]);
    line.applyAxisAngle(new Vector3(1, 0, 0), -tilt);
    return Math.atan2(-line.z, line.x);
  };
  const twist = clamp(wrap(twistOf(turned, p.pitch + pitch) - twistOf(base, p.pitch)), -0.6, 0.6);
  const head = (set) => angle(set[SKULL].y - set[4].y, set[SKULL].z - set[4].z);
  const nod = clamp(wrap(head(turned) - head(base)) - pitch - 0.1 * spine, -0.7, 0.7);

  // Move the root in the ring, then turn and fold the trunk.
  world
    .set(dx, 0, dz)
    .multiply(scale)
    .applyAxisAngle(up, p.yaw + (s * Math.PI) / 2);
  p.x += s * w * world.x;
  p.z += s * w * world.z;
  p.y += w * dy;
  p.yaw += yaw;
  p.pitch += w * pitch;
  p.spine += w * spine;
  p.twist += w * twist;
  p.nod += w * nod;
  p.limp = Math.max(p.limp ?? 0, w);

  // Limbs reach for the simulated wrists and ankles, now relative to the
  // moved root. Bend each one towards where its elbow or knee fell.
  const tilt = new Vector3(1, 0, 0);
  const shift = new Vector3(dx, dy, dz).multiplyScalar(w);
  const place = (q) =>
    q
      .clone()
      .sub(shift)
      .applyAxisAngle(up, -yaw)
      .setY(q.y - p.y);
  for (const i of [0, 1]) {
    for (const leg of [false, true]) {
      const j = 5 + i * 6 + (leg ? 3 : 0);
      const goal = leg ? p.feet[i] : p.hands[i];
      goal.lerp(place(sim[j + 2]), w);
      const hint = leg ? p.knees[i] : p.elbows[i];
      const chord = sim[j]
        .clone()
        .add(sim[j + 2])
        .multiplyScalar(0.5);
      const bend = sim[j + 1].clone().sub(chord).applyAxisAngle(up, -yaw);
      const kept = hint.clone().normalize();
      // A nearly straight limb has no bend to read. Keep the booked hint then,
      // or the part of it that lies across the limb. Limbs lying on the mat
      // wobble by a few centimetres. Read as a bend, that spun the kneecap of a
      // straight leg round between two frames.
      const line = sim[j + 2].clone().sub(sim[j]).normalize().applyAxisAngle(up, -yaw);
      line.applyAxisAngle(tilt, -p.pitch);
      const steady = kept.clone().addScaledVector(line, -kept.dot(line));
      bend
        .applyAxisAngle(tilt, -p.pitch)
        .addScaledVector(steady, leg ? 0.1 : 0.08)
        .normalize();
      // Never turn a joint inside out to follow a nearly straight limb.
      hint.copy(kept.lerp(bend, w * smooth(bend.dot(kept), -0.6, 0)));
    }
  }
  // The arms of somebody who stays down swing from the one to the other by their
  // bones, however far the slack ones have gone.
  if (limp)
    aim(
      p,
      rig.joints,
      [5, 11].map((j) => {
        const along = (set, k) => set[k + 1].clone().sub(set[k]).normalize();
        const arm = (set) => ({ upper: along(set, j), fore: along(set, j + 1) });
        return between(arm(base), arm(turned), w);
      }),
    );
}
