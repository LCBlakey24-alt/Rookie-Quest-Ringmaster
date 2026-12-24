// Two slams timed from the mat cue, in seconds. Both are forms of the
// powerbomb exchange, so the booked landing, its sound, the camera and the
// canvas stay where they were. The timings were read from training footage.
// The poses are our own keyframes for the game's fictional rigs.
//
// spinebuster: the opponent is whipped to the ropes. The attacker sinks into
//   a squat under the return, takes them round the waist, stands up with
//   them, turns on one boot and drives them down, landing on the knees.
// driver: the attacker catches a front kick, turns underneath and hoists the
//   opponent back to back, tips them over one shoulder and sits out.
// cutter: a kick to the body doubles the opponent over. The attacker takes the
//   waist from a standing headscissors, throws them up past the shoulders,
//   turns away under them, takes the head on the way down and falls back.
//
// Every pose is a function of the clock alone. A seek, a replay or slow
// motion rebuilds the same frame.
import { Euler, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";
import { footwork } from "./ringside-footwork.mjs";
import { travel } from "./ringside-movement.mjs";
import { gripSurface } from "./ringside-hands.mjs";
import { soleDepth } from "./ringside-boots.mjs";
import { ring } from "./ring-plan.mjs";

const up = new Vector3(0, 1, 0);
const v = (x, y, z) => new Vector3(x, y, z);
export const mix = (a, b, w) => a + (b - a) * w;
export const smooth = (x, a, b) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
export const span = (x, a, b, c, d) => smooth(x, a, b) * (1 - smooth(x, c, d));

// Seconds before and after the landing cue that the keyframes below cover in
// an exchange of the usual length. The slam itself always runs in real
// seconds. Only the approach and the rise stretch to fill the booked time.
const reach = { before: 4.3, after: 2.236 };
export const slams = {
  spinebuster: { core: [-1.35, 0.9], hold: [-1.5, -1.15, 0.5, 0.95], rope: -2.3 },
  driver: { core: [-1.2, 0.9], hold: [-3.4, -3, 1.3, 1.9] },
  cutter: { core: [-3.5, 0.9], hold: [-3, -2.6, 0.9, 1.5] },
};
export const isSlam = (beat) => beat?.key === "powerbomb" && beat.form in slams;
// The driver is a sit-out, the cutter lands the opponent on their front and a
// sunset flip rolls them on to the shoulders in the attacker's hold. None has
// a back bump to slap away or a loose fall to simulate.
export const flatBack = (beat) => !["driver", "cutter", "sunset"].includes(beat?.form);

export function slamClock({ form, length, landing }, u) {
  const [early, late] = slams[form].core;
  const s = (u - landing) * length;
  if (s < early) return early + ((s - early) * (reach.before + early)) / ((landing - 0.12) * length + early);
  if (s > late) return late + ((s - late) * (reach.after - late)) / ((0.88 - landing) * length - late);
  return s;
}
// The other way round, for cues that belong to a keyframe.
export function slamPhase(beat, at) {
  const { form, length, landing } = beat;
  const [early, late] = slams[form].core;
  let s = at;
  if (at < early) s = early + ((at - early) * ((landing - 0.12) * length + early)) / (reach.before + early);
  if (at > late) s = late + ((at - late) * ((0.88 - landing) * length - late)) / (reach.after - late);
  return landing + s / length;
}

// Monotone cubic through rows of [time, ...channels]. Nothing overshoots a
// key, and an end key keeps the speed it arrives with, so a fall does not
// brake before the canvas.
export function track(rows) {
  const n = rows.length,
    width = Math.max(...rows.map((r) => r.length)) - 1;
  const t = rows.map((r) => r[0]);
  const value = (k, c) => rows[k][c + 1] ?? 0;
  const slopes = rows.map(() => new Float64Array(width));
  for (let c = 0; c < width; c++) {
    const d = (k) => (value(k + 1, c) - value(k, c)) / (t[k + 1] - t[k]);
    for (let k = 0; k < n; k++) {
      if (n === 1) continue;
      if (!k) slopes[k][c] = d(0);
      else if (k === n - 1) slopes[k][c] = d(n - 2);
      else {
        const a = d(k - 1),
          b = d(k);
        slopes[k][c] = a * b > 0 ? (2 * a * b) / (a + b) : 0;
      }
    }
  }
  return (at) => {
    if (at <= t[0]) return Array.from({ length: width }, (_, c) => value(0, c));
    if (at >= t[n - 1]) return Array.from({ length: width }, (_, c) => value(n - 1, c));
    let k = 0;
    while (t[k + 1] < at) k++;
    const h = t[k + 1] - t[k],
      x = (at - t[k]) / h;
    const a = x * x * (3 - 2 * x),
      b = h * x * (1 - x) ** 2,
      c = h * x * x * (x - 1);
    return Array.from(
      { length: width },
      (_, i) => value(k, i) * (1 - a) + value(k + 1, i) * a + slopes[k][i] * b + slopes[k + 1][i] * c,
    );
  };
}
// Separate runs either side of an impact, so a fall can stop dead on it.
export const pieces = (...runs) => {
  const parts = runs.map((rows) => [rows[0][0], track(rows)]);
  return (at) => {
    let k = parts.length - 1;
    while (k && at < parts[k][0]) k--;
    return parts[k][1](at);
  };
};

// Pair space is the attacker's own: X runs from their corner towards the
// opponent, Z to their right. The opponent's coordinates are the same point
// reversed. Equal headings mean face to face, or back to back once turned.
const ahead = (yaw, x, z, forward, left) => [
  x + Math.cos(yaw) * forward - Math.sin(yaw) * left,
  z - Math.sin(yaw) * forward - Math.cos(yaw) * left,
];
export const names = ["y", "yaw", "pitch", "spine", "twist", "nod", "look"];

// --- keyframes -----------------------------------------------------------
// Roots: [time, X, Z, pelvis height, heading, pitch, spine, twist, nod, look].
// A carried opponent is placed from the attacker's pelvis instead:
//        [time, forward, left, height, heading offset, pitch, spine, ...].
// Boots: [lift, land, X, Z, heading, left, forward, ankle height, sole angle].
// Loose limbs and hands: [time, x, y, z] in the tilted pelvis frame.
const face = -0.62,
  end = 0.95;
const spot = [-0.5, 0.15];
// From the kneeling attacker's pelvis to the opponent's on impact.
const seatGap = 0.54;
const spinebuster = {
  lead: {
    root: pieces(
      [
        [-4.3, -0.94, 0, 0.925, 0, 0, 0.1, -0.15],
        [-3.95, -0.66, 0, 0.905, 0, 0.02, 0.2, -0.3],
        [-3.62, -0.62, -0.02, 0.87, 0.06, 0.02, 0.18, 0.1],
        [-3.3, -0.62, 0.04, 0.885, -0.42, 0.04, 0.18, -0.34],
        [-2.85, -0.6, 0.09, 0.92, face, 0, 0.12, -0.18],
        [-1.95, -0.53, 0.14, 0.915, face, 0, 0.12, -0.05],
        // Hips back, so the knees stay short of the opponent's legs.
        [-1.5, -0.53, 0.13, 0.85, face, 0.1, 0.22, 0],
        [-1.25, -0.63, 0.06, 0.68, face, 0.38, 0.36, 0, -0.3],
        [-1.06, -0.645, 0.047, 0.615, face, 0.46, 0.38, 0, -0.4],
        [-0.96, -0.615, 0.068, 0.63, face, 0.43, 0.36, 0, -0.3],
        [-0.8, -0.5, 0.15, 0.76, face, 0.24, 0.24, 0, -0.05],
        [-0.67, -0.455, 0.18, 0.905, -0.5, -0.02, 0.02],
        [-0.54, -0.46, 0.2, 0.945, -0.12, -0.08, -0.04],
        [-0.4, -0.475, 0.215, 0.94, 0.45, -0.05, 0],
        [-0.28, -0.475, 0.205, 0.905, 0.8, 0.14, 0.16],
        [-0.17, -0.45, 0.165, 0.79, 0.93, 0.42, 0.34],
        [-0.08, -0.415, 0.115, 0.655, end, 0.66, 0.42],
        [0, -0.39, 0.08, 0.525, end, 0.8, 0.46],
      ],
      [
        [0, -0.39, 0.08, 0.525, end, 0.8, 0.46],
        [0.08, -0.39, 0.08, 0.507, end, 0.82, 0.48],
        [0.25, -0.39, 0.08, 0.51, end, 0.66, 0.42],
        [0.5, -0.39, 0.08, 0.525, end, 0.22, 0.26],
        [0.75, -0.39, 0.08, 0.53, end, 0.04, 0.02, 0, -0.2],
        [1.2, -0.39, 0.08, 0.53, end, 0.04, 0.02, 0, -0.16],
      ],
    ),
    boots: [
      [
        [-9, -9, -0.94, 0, 0, 0.175, 0.158],
        [-4.28, -4.02, -0.64, 0, 0, 0.19, 0.2],
        [-3.42, -3.18, ...spot, -0.3, 0.2, 0.1],
        [-2.3, -2.05, ...spot, face, 0.23, 0.14],
        // The turning boot. It stays under the weight and pivots.
        [-0.68, -0.22, ...spot, end, 0.13, 0.1, soleDepth, 0, 0.012],
        [-0.17, 0, -0.39, 0.08, end, 0.17, -0.42, 0.16, 1.42, 0.02],
      ],
      [
        [-9, -9, -0.94, 0, 0, -0.175, -0.158],
        [-4.06, -3.8, -0.68, 0, 0, -0.2, -0.16],
        [-3.2, -2.96, ...spot, face + 0.1, -0.2, -0.12],
        [-2.06, -1.8, ...spot, face, -0.23, 0.1],
        [-0.62, -0.22, -0.45, 0.17, end, -0.2, -0.28, soleDepth, 0.35, 0.2],
        [-0.19, 0, -0.39, 0.08, end, -0.17, -0.45, 0.16, 1.42, 0.02],
      ],
    ],
    hands: [
      [
        [-4.3, 0.185, 0.38, 0.44],
        [-3.3, 0.3, 0.32, 0.4],
        [-1.9, 0.3, 0.3, 0.42],
        // One arm sweeps up and round, the other reaches low.
        [-1.45, 0.52, 0.72, 0.3],
        [-1.22, 0.46, 0.7, 0.42],
        // Past the ribs first, then round the back.
        [-1.02, 0.16, 0.66, 0.6],
        [-0.9, 0.26, 0.36, 0.55],
        [-0.2, 0.26, 0.36, 0.5],
        [-0.08, 0.42, 0.34, 0.46],
        [0.1, 0.34, 0.3, 0.42],
        [0.55, 0.3, 0.02, 0.26],
        [1.2, 0.27, -0.04, 0.24],
      ],
      [
        [-4.3, -0.186, 0.495, 0.27],
        [-3.3, -0.32, 0.4, 0.5],
        [-2.7, -0.32, 0.36, 0.42],
        [-1.9, -0.3, 0.3, 0.42],
        [-1.45, -0.5, 0.22, 0.46],
        [-1.22, -0.58, 0.56, 0.42],
        [-1.02, -0.58, 0.68, 0.52],
        [-0.9, -0.42, 0.46, 0.55],
        [-0.2, -0.26, 0.36, 0.5],
        [-0.08, -0.42, 0.34, 0.46],
        [0.1, -0.34, 0.3, 0.42],
        [0.55, -0.3, 0.02, 0.26],
        [1.2, -0.27, -0.04, 0.24],
      ],
    ],
  },
  receiver: {
    root: track([
      [-4.3, 0.94, 0, 0.925, 0, 0, 0.1, -0.15],
      [-3.95, 0.9, 0, 0.91, 0.05, 0.02, 0.16, -0.1],
      [-3.62, 0.84, 0.06, 0.9, 0.4, 0.05, 0.2, 0.1],
      [-3.35, 0.95, 0.34, 0.905, 1.5, 0.04, 0.14],
      [-3.1, 1.13, 0.75, 0.905, 1.94, 0.04, 0.1],
      [-2.8, 1.39, 1.24, 0.9, 1.7, 0.02, 0.08],
      [-2.5, 1.62, 1.58, 0.885, 0.1, -0.06, 0],
      [-2.3, 1.69, 1.67, 0.87, -0.5, -0.14, -0.08],
      [-2.08, 1.6, 1.61, 0.885, -0.56, 0, 0.06],
      [-1.75, 1.06, 1.31, 0.9, -0.56, 0.05, 0.12],
      [-1.35, 0.3, 0.88, 0.905, -0.58, 0.03, 0.1],
      [-1.1, -0.13, 0.65, 0.91, face, 0.02, 0.06],
      [-0.9, -0.3, 0.55, 0.93, face, 0, 0.06],
    ]),
    carried: track([
      [-1.1, 0.77, -0.27, 0.91, 0, 0.02, 0.06],
      [-0.98, 0.68, -0.27, 0.92, 0, 0.06, 0.16],
      [-0.86, 0.52, -0.26, 1.03, 0, 0.05, 0.2],
      [-0.72, 0.37, -0.24, 1.25, 0, 0.0, 0.16],
      [-0.58, 0.33, -0.21, 1.345, 0, 0.0, 0.12],
      [-0.42, 0.33, -0.2, 1.345, 0, -0.04, 0.12],
      [-0.29, 0.42, -0.18, 1.27, 0, -0.32, 0.12],
      [-0.18, 0.53, -0.14, 0.98, 0, -0.85, 0.08],
      [-0.09, 0.57, -0.08, 0.6, 0, -1.3, 0.04],
      [0, seatGap, -0.03, 0.149, 0, -1.571, 0],
    ]),
    loose: [
      // Weight, foot, sole angle, then where the knee points.
      track([
        [-1.0, 0, 0.17, -0.86, 0, 0, 0.3, 0, 1],
        [-0.86, 1, 0.34, -0.84, -0.02, 0.3, 0.9, 0, 1],
        [-0.7, 1, 0.68, -0.58, 0.04, 0.3, 1.5, 0, 1],
        [-0.55, 1, 0.78, -0.5, 0.06, 0.2, 1.5, 0.1, 1],
        [-0.35, 1, 0.74, -0.54, 0.12, 0.2, 1.4, 0.1, 1],
        [-0.15, 1, 0.6, -0.6, 0.2, 0.1, 1.2, 0.1, 1],
        [0, 1, 0.5, -0.6, 0.02, 0, 1, 0, 1],
      ]),
      track([
        [-1.0, 0, -0.17, -0.86, 0, 0, -0.3, 0, 1],
        // It trails until the attacker's knee has straightened past it.
        [-0.86, 1, -0.2, -0.83, -0.18, 0.4, -0.5, 0, 1],
        [-0.74, 1, -0.42, -0.74, -0.18, 0.5, -1.1, 0, 1],
        [-0.64, 1, -0.7, -0.58, -0.02, 0.3, -1.5, 0.1, 1],
        [-0.55, 1, -0.76, -0.52, 0.1, 0.2, -1.5, 0.1, 1],
        [-0.35, 1, -0.74, -0.5, 0.2, 0.2, -1.4, 0.1, 1],
        // This leg is flung highest and comes down last.
        [-0.15, 1, -0.58, -0.54, 0.46, 0.1, -1.2, 0.1, 1],
        [0, 1, -0.46, -0.52, 0.56, 0, -1, 0.1, 1],
      ]),
    ],
    hands: [
      [
        [-1.6, 0.27, 0.22, 0.3],
        [-1.3, 0.52, 0.52, 0.3],
        [-1.12, 0.48, 0.5, 0.42],
        [-0.98, 0.26, 0.34, 0.44],
        [-0.3, 0.26, 0.34, 0.4],
        [0, 0.5, 0.2, -0.04],
      ],
      [
        [-1.6, -0.27, 0.22, 0.3],
        [-1.3, -0.54, 0.5, 0.26],
        [-1.12, -0.5, 0.5, 0.4],
        [-0.98, -0.26, 0.34, 0.44],
        [-0.3, -0.26, 0.34, 0.4],
        [0, -0.5, 0.2, -0.04],
      ],
    ],
  },
};
spinebuster.receiver.held = (t) => smooth(t, -1.12, -0.96);
// Let go of, the opponent runs on to wherever the ropes are and comes back.
const whipped = spinebuster.receiver.root;
spinebuster.receiver.root = (t) => {
  const row = whipped(t),
    more = (ring.corner / 2) * span(t, -3.45, -2.36, -2.26, -1.2);
  if (more) for (const i of [0, 1]) row[i] += more;
  return row;
};

// The caught kick. After the turn the pair stand back to back, so the same
// heading serves both. The opponent goes over backwards, three quarters of a
// turn on to hands and knees and the last quarter getting up.
const quarter = Math.PI / 2;
const seat = -quarter;
// The opponent turns the other way, so the two of them stay side by side.
const round = 2 * Math.PI;
const driver = {
  lead: {
    root: pieces(
      [
        [-4.3, -0.94, 0, 0.925, 0, 0, 0.1, -0.15],
        [-3.95, -0.78, 0, 0.9, 0, 0, 0.14, -0.1],
        [-3.62, -0.5, 0, 0.88, 0, 0.03, 0.2, -0.05],
        [-3.45, -0.47, 0, 0.865, 0, 0.07, 0.28, 0, 0.1],
        [-3.05, -0.47, 0, 0.885, -0.15, 0.04, 0.2, -0.1],
        [-2.75, -0.34, 0, 0.87, -1.3, 0.06, 0.22, -0.2],
        [-2.42, -0.13, 0, 0.85, -2.7, 0.16, 0.26, 0],
        [-2.15, -0.06, 0, 0.8, -3.12, 0.5, 0.3, 0, -0.1],
        [-1.9, -0.04, 0, 0.8, -3.1, 0.62, 0.3, 0, -0.25],
        [-1.6, -0.02, 0, 0.82, -2.5, 0.42, 0.25, 0, -0.2],
        [-1.32, 0, 0, 0.8, -1.78, 0.3, 0.22, 0, -0.1],
        [-1.12, 0, 0, 0.73, seat, 0.3, 0.22, 0, -0.1],
        [-0.93, 0, 0, 0.93, seat, 0.04, 0.05, 0.05],
        [-0.72, 0, 0, 0.95, seat, -0.02, -0.02, 0.1],
        [-0.5, 0, 0.01, 0.945, seat, -0.05, -0.02, 0.06],
        [-0.36, 0, 0.02, 0.91, seat, -0.06, 0.02],
        [-0.24, 0, 0.03, 0.76, seat, -0.1, 0.06],
        [-0.12, 0, 0.02, 0.47, seat, -0.13, 0.1],
        [0, 0, 0, 0.13, seat, -0.14, 0.12],
      ],
      [
        [0, 0, 0, 0.13, seat, -0.14, 0.12],
        [0.05, 0, 0, 0.115, seat, -0.12, 0.18, 0, 0.1],
        [0.18, 0, 0, 0.128, seat, -0.16, 0.16],
        [0.5, 0, 0, 0.125, seat, -0.2, 0.2, 0, 0.05],
        [0.85, 0, 0, 0.13, seat, -0.08, 0.26, 0, 0.1],
        [1.12, 0.03, 0.04, 0.34, seat, 0.2, 0.34, 0.16, 0.05],
        [1.34, 0.02, 0.08, 0.53, seat, 0.2, 0.28, 0.08],
        [1.56, 0.01, 0.08, 0.56, seat, 0.12, 0.24],
        [1.88, 0, 0.02, 0.84, seat, 0.06, 0.18],
        [2.2, 0, -0.02, 0.92, seat, 0, 0.12],
      ],
    ),
    boots: [
      [
        [-9, -9, -0.94, 0, 0, 0.175, 0.158],
        [-4.16, -3.92, -0.6, 0, 0, 0.19, 0.12],
        [-3.02, -2.78, -0.28, 0, -0.75, 0.2, 0.14],
        [-2.6, -2.34, -0.05, 0, -2.95, 0.24, 0.05],
        [-1.86, -1.62, -0.02, 0, -2.3, 0.26, 0.04],
        [-1.5, -1.28, 0, 0, seat, 0.27, 0.04],
        [-0.42, -0.02, 0, 0, seat, 0.45, 0.8, 0.1, -1.1, 0.12],
        [1.12, 1.4, 0, 0, seat, 0.19, 0.44, soleDepth, 0, 0.05],
        [1.98, 2.18, 0, 0, seat, 0.175, 0.158],
      ],
      [
        [-9, -9, -0.94, 0, 0, -0.175, -0.158],
        [-3.94, -3.7, -0.5, 0, 0, -0.2, -0.2],
        [-2.84, -2.58, -0.12, 0, -1.9, -0.2, 0.06],
        [-2.32, -2.08, -0.05, 0, -Math.PI, -0.26, 0.02],
        [-1.68, -1.46, -0.01, 0, seat - 0.3, -0.26, 0.02],
        [-1.26, -1.1, 0, 0, seat, -0.27, 0.0],
        [-0.32, 0, 0, 0, seat, -0.45, 0.8, 0.1, -1.1, 0.1],
        // Swept round outside the hip and tucked under for the first knee.
        [0.8, 1.26, 0, 0, seat, -0.2, -0.32, 0.16, 1.42, 0.04, 0.3],
        [1.6, 1.88, 0, 0, seat, -0.175, -0.158, soleDepth, 0, 0.05],
      ],
    ],
    hands: [
      [
        [-4.3, 0.185, 0.38, 0.44],
        [-3.75, 0.2, 0.2, 0.42],
        [-3.5, 0.14, 0.12, 0.42],
        [-3.0, 0.14, 0.1, 0.34],
        [-2.4, 0.28, 0.02, 0.2],
        [-1.9, 0.3, 0.02, 0.26],
        [-1.6, 0.42, 0.6, 0.12],
        [-1.0, 0.34, 0.72, -0.02],
        [-0.55, 0.32, 0.72, 0.18],
        [-0.3, 0.16, 0.34, 0.42],
        [0.1, 0.16, 0.34, 0.42],
        // Off the mat, round the outside of the thigh and on to the knee.
        [0.4, 0.4, 0.05, 0.1],
        [0.86, 0.46, 0.1, 0.04],
        [1.24, 0.5, 0.34, 0.26],
        [1.55, 0.3, 0.34, 0.38],
        [2.2, 0.185, 0.38, 0.44],
      ],
      [
        [-4.3, -0.186, 0.495, 0.27],
        [-3.75, -0.2, 0.2, 0.42],
        [-3.5, -0.06, 0.06, 0.42],
        [-3.0, -0.06, 0.06, 0.36],
        [-2.4, -0.2, 0.12, 0.34],
        [-1.9, -0.3, 0.04, 0.26],
        [-1.6, -0.42, 0.6, 0.12],
        [-1.0, -0.34, 0.72, -0.02],
        [-0.55, -0.32, 0.72, 0.18],
        [-0.3, -0.16, 0.34, 0.42],
        [0.1, -0.16, 0.34, 0.42],
        [0.4, -0.4, 0.05, 0.1],
        [0.8, -0.46, 0.1, 0.04],
        [1.14, -0.52, 0.34, 0.26],
        [1.55, -0.3, 0.26, 0.4],
        [2.2, -0.186, 0.495, 0.27],
      ],
    ],
  },
  receiver: {
    root: track([
      [-4.3, 0.94, 0, 0.925, 0, 0, 0.1, -0.15],
      [-3.95, 0.76, 0, 0.915, 0, 0, 0.1, 0],
      [-3.68, 0.63, 0, 0.92, 0, -0.08, 0.02, 0.1],
      [-3.5, 0.58, 0, 0.92, 0, -0.16, 0.02, 0.15],
      [-3.05, 0.57, 0, 0.91, 0.1, -0.06, 0.06, 0.05],
      [-2.75, 0.48, 0, 0.92, 1.1, 0, 0.08, 0.2],
      [-2.42, 0.3, 0, 0.92, 2.6, 0.02, 0.08, 0.1],
      [-2.2, 0.22, 0, 0.94, 3.1, -0.05, 0.06],
    ]),
    // The head clears to one side of the attacker's on the way over.
    carried: pieces(
      [
        [-2.42, -0.43, 0, 0.92, round, 0.02, 0.08, 0.1],
        [-2.15, -0.27, -0.04, 0.98, round, -0.2, 0.06],
        [-1.9, -0.14, -0.06, 1.09, round, -0.5, 0.14],
        [-1.6, -0.17, -0.06, 1.11, round, -0.42, 0.12],
        [-1.32, -0.2, -0.06, 1.08, round, -0.34, 0.1],
        [-1.12, -0.21, -0.08, 1.0, round, -0.34, 0.1],
        [-0.93, -0.25, -0.16, 1.36, round, -0.12, 0.04],
        [-0.76, -0.24, -0.24, 1.55, round, -0.62, -0.06],
        [-0.6, -0.22, -0.29, 1.66, round, -1.45, -0.12],
        [-0.46, -0.03, -0.33, 1.73, round, -2.1, -0.1],
        [-0.34, 0.2, -0.24, 1.63, round, -2.75, 0.02],
        [-0.23, 0.29, -0.09, 1.42, round, -3.02, 0.06],
        [-0.11, 0.3, 0, 1.14, round, -3.1, 0.08],
        [0, 0.3, 0, 0.88, round, -3.14, 0.1],
      ],
      [
        [0, 0.3, 0, 0.88, round, -3.14, 0.1],
        // The hips swing over the shoulders, away from the attacker.
        [0.1, 0.42, 0, 0.86, round, -3.34, 0.26],
        [0.24, 0.82, 0, 0.72, round, -3.96, 0.4],
        [0.4, 1.08, 0, 0.55, round, -4.44, 0.24],
        [0.7, 1.18, 0, 0.51, round, -4.56, 0.22, 0, 0.1],
        [1.0, 1.34, 0, 0.51, round, -4.7, 0.3, 0, 0.1],
        [1.3, 1.46, 0, 0.53, round, -5.5, 0.4, 0, 0.1],
        [1.6, 1.5, 0, 0.58, round, -6.0, 0.4, 0, 0.1],
        [1.95, 1.48, 0, 0.84, round, -6.2, 0.34],
        [2.236, 1.46, 0, 0.915, round, -2 * Math.PI, 0.24],
      ],
    ),
    held: (t) => smooth(t, -2.42, -2.2),
    boots: [
      [
        [-9, -9, 0.94, 0, 0, 0.175, 0.158],
        [-4.2, -3.96, 0.62, 0, 0, 0.13, 0.02],
        // Two hops round on the standing leg.
        [-2.98, -2.74, 0.48, 0, 1.4, 0.11, 0.02, soleDepth, 0, 0.05],
        [-2.62, -2.38, 0.26, 0, 2.9, 0.11, 0, soleDepth, 0, 0.05],
        [0.1, 0.36, 0, 1.12, seat + round, 0.16, -0.42, 0.16, 1.42, 0],
        [0.72, 0.96, 0, 1.36, seat + round, 0.16, -0.42, 0.16, 1.42, 0.02],
        [1.18, 1.56, 0, 1.48, seat + round, 0.19, 0.24, soleDepth, 0, 0.05, 0.26],
      ],
      [
        [-9, -9, 0.94, 0, 0, -0.175, -0.158],
        [0.14, 0.42, 0, 1.12, seat + round, -0.16, -0.42, 0.16, 1.42, 0],
        [0.84, 1.08, 0, 1.42, seat + round, -0.17, -0.42, 0.16, 1.42, 0.02],
        [1.66, 1.92, 0, 1.48, seat + round, -0.18, -0.16, soleDepth, 0, 0.05],
      ],
    ],
    loose: [
      track([
        [-2.12, 0, 0.13, -0.88, -0.04, 0.3, 0.26, 0, 1],
        [-1.95, 1, 0.24, -0.72, -0.4, 0.9, 0.5, 0, 1],
        [-1.0, 1, 0.3, -0.62, -0.42, 0.9, 0.6, 0, 1],
        [-0.8, 1, 0.24, -0.72, -0.34, 0.7, 0.5, 0, 1],
        [-0.55, 1, 0.16, -0.78, -0.26, 0.6, 0.4, 0, 1],
        [-0.36, 1, 0.2, -0.82, -0.08, 0.4, 0.4, 0, 1],
        [-0.2, 1, 0.42, -0.78, 0, 0.4, 0.8, 0, 1],
        [0, 1, 0.48, -0.76, 0.06, 0.3, 0.9, 0, 1],
        [0.12, 1, 0.42, -0.62, 0.4, 0.3, 0.9, 0, 1],
        [0.24, 1, 0.26, -0.34, 0.72, 0.2, 0.5, 0, 1],
        [0.36, 0, 0.18, -0.2, 0.6, 0.2, 0.3, 0, 1],
      ]),
      track([
        [-3.86, 0, -0.17, -0.86, -0.2, 0.3, -0.26, 0, 1],
        [-3.66, 1, -0.12, -0.36, 0.42, 0.2, -0.26, 0.2, 1],
        [-3.5, 1, -0.06, 0.06, 0.87, -0.1, -0.2, 0.3, 1],
        [-3.0, 1, -0.06, 0.0, 0.84, -0.1, -0.2, 0.3, 1],
        [-2.7, 1, -0.16, -0.2, 0.2, 0.4, -0.4, 0.4, 0.8],
        [-2.4, 1, -0.26, -0.5, -0.4, 0.9, -0.3, -0.5, 1],
        [-1.0, 1, -0.3, -0.62, -0.42, 0.9, -0.6, 0, 1],
        [-0.8, 1, -0.24, -0.7, -0.38, 0.7, -0.5, 0, 1],
        [-0.55, 1, -0.2, -0.76, -0.3, 0.6, -0.5, 0, 1],
        [-0.36, 1, -0.32, -0.8, -0.04, 0.4, -0.6, 0, 1],
        [-0.2, 1, -0.46, -0.76, 0.04, 0.4, -0.8, 0, 1],
        [0, 1, -0.5, -0.74, 0.1, 0.3, -0.9, 0, 1],
        [0.14, 1, -0.42, -0.6, 0.4, 0.3, -0.9, 0, 1],
        [0.28, 1, -0.26, -0.34, 0.72, 0.2, -0.5, 0, 1],
        [0.42, 0, -0.18, -0.2, 0.6, 0.2, -0.3, 0, 1],
      ]),
    ],
    hands: [
      [
        [-4.3, 0.185, 0.38, 0.44],
        [-3.7, 0.34, 0.5, 0.34],
        [-3.5, 0.46, 0.42, 0.3],
        [-2.9, 0.54, 0.4, 0.22],
        [-2.3, 0.56, 0.34, 0.16],
        [-1.9, 0.5, 0.12, 0.12],
        [-1.4, 0.62, 0.42, 0.06],
        [-0.95, 0.64, 0.5, 0.1],
        [-0.6, 0.52, 0.66, 0.3],
        [-0.3, 0.42, 0.62, 0.32],
        [0, 0.4, 0.74, 0.22],
        [0.3, 0.3, 0.5, 0.44],
        [1.2, 0.26, 0.3, 0.4],
        [1.6, 0.2, 0.46, 0.3],
        [2.236, 0.185, 0.38, 0.44],
      ],
      [
        [-4.3, -0.186, 0.495, 0.27],
        [-3.7, -0.34, 0.36, 0.1],
        [-3.5, -0.5, 0.3, -0.06],
        [-2.9, -0.56, 0.38, 0.04],
        [-2.3, -0.56, 0.34, 0.14],
        [-1.9, -0.5, 0.12, 0.12],
        [-1.4, -0.62, 0.42, 0.06],
        [-0.95, -0.64, 0.5, 0.1],
        [-0.6, -0.52, 0.66, 0.3],
        [-0.3, -0.42, 0.62, 0.32],
        [0, -0.4, 0.74, 0.22],
        [0.3, -0.3, 0.5, 0.44],
        [1.2, -0.26, 0.3, 0.4],
        [1.6, -0.24, 0.24, 0.3],
        [2.236, -0.186, 0.495, 0.27],
      ],
    ],
  },
};

// The toss. The opponent turns over forwards, once to sit above the attacker's
// hands and a quarter more to come down on their front.
const whole = 2 * Math.PI;
const flat = whole + quarter;
// Where the pair come to rest, and the way the attacker faces by then.
const drop = [-0.36, -0.1],
  away = 2.5;
const cutter = {
  lead: {
    root: pieces(
      [
        [-4.3, -0.94, 0, 0.925, 0, 0, 0.1, -0.15],
        [-3.9, -0.68, 0, 0.92, 0, 0, 0.12, -0.1],
        [-3.56, -0.5, 0, 0.925, 0, -0.1, 0.04, 0.1],
        [-3.36, -0.48, 0, 0.93, 0, -0.2, 0.02, 0.15],
        [-3.18, -0.47, 0, 0.925, 0, -0.1, 0.06, 0.1],
        [-2.95, -0.44, 0, 0.92, 0, 0.02, 0.12, 0],
        [-2.65, -0.36, 0, 0.88, 0, 0.14, 0.26],
        [-2.35, -0.3, 0, 0.81, 0, 0.38, 0.5],
        [-2.0, -0.285, 0, 0.77, 0, 0.47, 0.58],
        [-1.68, -0.28, 0, 0.73, 0, 0.5, 0.6],
        [-1.48, -0.25, 0, 0.83, 0, 0.24, 0.32],
        [-1.32, -0.2, 0, 0.93, 0, 0.02, 0.05],
        [-1.16, -0.18, 0, 0.95, 0, -0.05, -0.06],
        [-0.98, -0.17, 0, 0.935, 0, -0.06, -0.08],
        [-0.84, -0.16, 0, 0.95, 0, -0.06, -0.08, 0, -0.2],
        [-0.72, -0.16, 0, 0.94, 0.12, -0.04, -0.06, 0.1, -0.2],
        [-0.56, -0.15, -0.01, 0.915, 0.9, 0, 0, 0.1, -0.1],
        [-0.42, -0.15, -0.02, 0.9, 1.7, 0, 0.04],
        [-0.3, -0.19, -0.04, 0.84, 2.1, -0.16, 0.06],
        [-0.2, -0.25, -0.06, 0.7, 2.3, -0.5, 0.06],
        [-0.1, -0.32, -0.08, 0.45, 2.43, -1.05, 0.04],
        [0, ...drop, 0.15, away, -quarter, 0],
      ],
      [
        [0, ...drop, 0.15, away, -quarter, 0],
        [0.03, ...drop, 0.138, away, -quarter, 0],
        [0.13, ...drop, 0.17, away, -quarter, 0.03],
        [0.26, ...drop, 0.15, away, -quarter, 0],
        [0.5, ...drop, 0.15, away, -quarter, 0, 0, 0.15],
        // Rock up on to both feet, then turn back to the opponent.
        [0.84, ...drop, 0.145, away, -0.42, 0.45, 0, 0.1],
        [1.0, -0.37, -0.11, 0.26, away, -0.3, 0.66, 0, 0.1],
        [1.14, -0.42, -0.16, 0.43, away - 0.08, 0.06, 0.6],
        [1.32, -0.55, -0.28, 0.6, away - 0.24, 0.34, 0.48],
        [1.54, -0.62, -0.31, 0.76, 1.6, 0.24, 0.34, -0.1],
        [1.88, -0.6, -0.17, 0.9, 0.6, 0.07, 0.18, -0.1],
        [2.2, -0.56, -0.04, 0.92, 0, 0, 0.12],
      ],
    ),
    boots: [
      [
        [-9, -9, -0.94, 0, 0, 0.175, 0.158],
        [-4.18, -3.92, -0.5, 0, 0, 0.16, 0.0],
        [-2.66, -2.42, -0.29, 0, 0, 0.32, 0.05],
        // The turn goes round this boot. Then both kick out from under.
        [-0.62, -0.4, -0.16, 0, 1.75, 0.2, 0.06, soleDepth, 0, 0.03],
        [-0.3, 0, ...drop, away, 0.17, 0.8, 0.1, -1.1, 0.1],
        [0.42, 0.74, ...drop, away, 0.2, 0.42, soleDepth, 0, 0.05],
        [1.32, 1.56, -0.62, -0.3, 1.35, 0.2, 0.12, soleDepth, 0, 0.05],
        [1.74, 1.96, -0.58, -0.08, 0.2, 0.18, 0.15],
      ],
      [
        [-9, -9, -0.94, 0, 0, -0.175, -0.158],
        // The kick. It comes down a step closer.
        [-3.74, -3.5, -0.43, 0, 0, -0.24, 0.08],
        [-2.36, -2.14, -0.29, 0, 0, -0.32, 0.05],
        [-0.78, -0.56, -0.16, 0, 1.35, -0.22, 0.02, soleDepth, 0, 0.04],
        [-0.36, -0.02, ...drop, away, -0.17, 0.8, 0.1, -1.1, 0.12],
        [0.5, 0.82, ...drop, away, -0.2, 0.42, soleDepth, 0, 0.05],
        [1.54, 1.76, -0.6, -0.2, 0.9, -0.19, -0.02, soleDepth, 0, 0.05],
        [1.94, 2.16, -0.56, -0.04, 0, -0.175, -0.158],
      ],
    ],
    loose: [
      () => [0],
      track([
        [-3.86, 0, -0.17, -0.86, -0.2, 0.3, -0.26, 0, 1],
        [-3.56, 1, -0.12, -0.36, 0.42, 0.2, -0.26, 0.2, 1],
        [-3.36, 1, -0.05, -0.02, 0.87, -0.1, -0.2, 0.3, 1],
        [-3.24, 1, -0.07, -0.16, 0.66, 0, -0.2, 0.3, 1],
        [-3.08, 1, -0.14, -0.5, 0.42, 0.2, -0.2, 0.2, 1],
        [-2.88, 0, -0.22, -0.82, 0.14, 0.1, -0.2, 0.2, 1],
      ]),
    ],
    hands: [
      [
        [-4.3, 0.185, 0.38, 0.44],
        [-3.6, 0.36, 0.5, 0.3],
        [-3.36, 0.46, 0.42, 0.2],
        [-3.0, 0.3, 0.42, 0.42],
        [-2.6, 0.26, 0.3, 0.5],
        [-1.2, 0.22, 0.34, 0.42],
        [-0.8, 0.24, 0.94, 0.3],
        [-0.55, 0.34, 0.66, 0.2],
        [-0.36, 0.2, 0.66, 0.24],
        [-0.1, 0.2, 0.5, 0.24],
        [0.05, 0.62, 0.34, -0.06],
        [0.5, 0.26, 0.4, 0.34],
        // Reach forward past the outside of the knees to rock up on to the feet.
        [0.66, 0.52, 0.5, 0.36],
        [0.95, 0.52, 0.28, 0.42],
        [1.35, 0.36, 0.3, 0.42],
        [2.2, 0.185, 0.38, 0.44],
      ],
      [
        [-4.3, -0.186, 0.495, 0.27],
        [-3.6, -0.4, 0.4, 0.24],
        [-3.36, -0.52, 0.3, 0.0],
        [-3.0, -0.32, 0.42, 0.42],
        [-2.6, -0.26, 0.3, 0.5],
        [-1.2, -0.22, 0.34, 0.42],
        [-0.8, -0.3, 0.9, 0.3],
        [-0.64, -0.2, 0.75, 0.5],
        [-0.5, -0.1, 0.5, 0.45],
        [-0.4, -0.2, 0.74, 0.36],
        [-0.1, -0.2, 0.72, 0.16],
        [0.05, -0.2, 0.7, 0.16],
        [0.5, -0.28, 0.44, 0.34],
        [0.66, -0.52, 0.5, 0.36],
        [0.95, -0.52, 0.28, 0.42],
        [1.35, -0.36, 0.3, 0.42],
        [2.2, -0.186, 0.495, 0.27],
      ],
    ],
  },
  receiver: {
    root: pieces(
      [
        [-4.3, 0.94, 0, 0.925, 0, 0, 0.1, -0.15],
        [-3.9, 0.8, 0, 0.92, 0, 0, 0.1, 0],
        [-3.5, 0.72, 0, 0.92, 0, 0, 0.1],
        [-3.36, 0.7, 0, 0.92, 0, 0.02, 0.12],
        [-3.2, 0.77, 0, 0.88, 0, 0.5, 0.5, 0, 0.2],
        [-2.98, 0.78, 0, 0.84, 0, 1.0, 0.6, 0, 0.1],
        [-2.7, 0.6, 0, 0.86, 0, 1.55, 0.44],
        [-2.4, 0.38, 0, 0.9, 0, 1.92, 0.36],
        [-2.0, 0.365, 0, 0.905, 0, 1.98, 0.38],
        [-1.68, 0.36, 0, 0.88, 0, 2.02, 0.38],
        [-1.5, 0.33, 0, 1.0, 0, 2.14, 0.3],
        [-1.36, 0.24, 0, 1.24, 0, 2.48, 0.16],
        [-1.24, 0.16, 0, 1.47, 0, 3.0, 0.06],
        [-1.12, 0.17, 0, 1.63, 0, 3.75, 0.1],
        [-1.0, 0.17, 0, 1.75, 0, 4.6, 0.16],
        [-0.9, 0.14, 0, 1.89, 0, 5.3, 0.2],
        [-0.8, 0.16, 0, 2.02, 0, 5.9, 0.24],
        [-0.68, 0.22, 0, 2.08, 0, 6.42, 0.3],
        [-0.56, 0.34, 0, 2.04, 0, 6.88, 0.24],
        [-0.45, 0.48, 0, 1.9, 0, 7.24, 0.14],
        [-0.34, 0.62, 0, 1.65, 0, 7.55, 0.04],
        [-0.23, 0.74, 0.01, 1.27, 0, 7.74, 0],
        [-0.11, 0.83, 0.01, 0.72, 0, 7.82, -0.02],
        [0, 0.88, 0.02, 0.14, 0, flat, -0.02],
      ],
      [
        [0, 0.88, 0.02, 0.14, 0, flat, -0.02],
        [0.03, 0.88, 0.02, 0.128, 0, flat, -0.02],
        [0.13, 0.88, 0.02, 0.155, 0, flat, 0.02],
        [0.26, 0.88, 0.02, 0.14, 0, flat, 0],
        [0.6, 0.88, 0.02, 0.14, 0, flat, 0, 0, 0.05],
        [0.85, 1.0, 0.02, 0.36, 0, flat - 0.12, 0.2],
        [1.06, 1.12, 0.02, 0.5, 0, flat - 0.1, 0.3, 0, 0.1],
        [1.34, 1.22, 0.02, 0.53, 0, whole + 0.75, 0.4, 0, 0.1],
        [1.62, 1.26, 0.02, 0.58, 0, whole + 0.26, 0.4, 0, 0.1],
        [1.95, 1.24, 0.01, 0.84, 0, whole + 0.08, 0.34],
        [2.236, 1.22, 0, 0.915, 0, whole, 0.24],
      ],
    ),
    held: () => 0,
    boots: [
      [
        [-9, -9, 0.94, 0, 0, 0.175, 0.158],
        [-4.2, -3.96, 0.72, 0, 0, 0.17, 0.12],
        [-3.3, -3.08, 0.84, 0, 0, 0.18, 0.06],
        [-2.62, -2.38, 0.38, 0, 0, 0.17, 0.0],
        [-1.2, -0.9, 0.88, 0.02, 0, 0.15, -0.916, 0.185, 1.42, 0],
        [0.62, 0.92, 1.12, 0.02, 0, 0.16, -0.42, 0.16, 1.42, 0.02],
        [1.18, 1.56, 1.24, 0.02, 0, 0.19, 0.24, soleDepth, 0, 0.05, 0.26],
      ],
      [
        [-9, -9, 0.94, 0, 0, -0.175, -0.158],
        [-3.98, -3.74, 0.72, 0, 0, -0.17, -0.12],
        [-3.22, -2.98, 0.84, 0, 0, -0.18, -0.06],
        [-2.76, -2.52, 0.38, 0, 0, -0.17, -0.02],
        [-1.2, -0.9, 0.88, 0.02, 0, -0.15, -0.916, 0.185, 1.42, 0],
        [0.7, 1.0, 1.14, 0.02, 0, -0.17, -0.42, 0.16, 1.42, 0.02],
        [1.66, 1.92, 1.24, 0.02, 0, -0.18, -0.16, soleDepth, 0, 0.05],
      ],
    ],
    loose: [1, -1].map((d) =>
      track([
        [-1.6, 0, d * 0.16, 0.36, 0.74, 0.2, d * 0.3, 0, 1],
        [-1.46, 1, d * 0.16, 0.24, 0.74, 0.3, d * 0.3, 0, 1],
        [-1.35, 1, d * 0.17, 0.08, 0.7, 0.5, d * 0.3, 0, 1],
        [-1.22, 1, d * 0.2, -0.4, 0.52, 0.6, d * 0.4, 0, 1],
        [-1.1, 1, d * 0.25, -0.6, 0.44, 0.6, d * 0.6, 0, 1],
        [-0.98, 1, d * 0.31, -0.5, 0.5, 0.5, d * 0.7, 0, 1],
        [-0.88, 1, d * 0.34, -0.34, 0.46, 0.4, d * 0.7, 0, 1],
        [-0.78, 1, d * 0.33, -0.4, 0.38, 0.4, d * 0.6, 0, 1],
        [-0.66, 1, d * 0.29, -0.47, 0.4, 0.4, d * 0.5, 0, 1],
        [-0.54, 1, d * 0.25, -0.57, 0.32, 0.5, d * 0.4, 0, 1],
        [-0.44, 1, d * 0.21, -0.67, 0.23, 0.6, d * 0.3, 0, 1],
        [-0.34, 1, d * 0.18, -0.77, 0.14, 0.8, d * 0.3, 0, 1],
        [-0.2, 1, d * 0.16, -0.85, -0.05, 0.8, d * 0.2, 0, 1],
        // The thighs land, the shins whip up behind and then drop.
        [-0.05, 1, d * 0.15, -0.81, -0.2, 0.8, d * 0.15, 0, 1],
        [0.02, 1, d * 0.15, -0.785, -0.27, 0.8, d * 0.15, 0, 1],
        [0.1, 1, d * 0.15, -0.77, -0.3, 0.7, d * 0.15, 0, 1],
        [0.24, 1, d * 0.15, -0.872, -0.16, 0.3, d * 0.15, 0, 1],
        [0.36, 1, d * 0.15, -0.916, -0.045, -0.12, d * 0.15, 0, 1],
        [0.56, 0, d * 0.15, -0.916, -0.045, -0.15, d * 0.15, 0, 1],
      ]),
    ),
    hands: [1, -1].map((d) => [
      d > 0 ? [-4.3, 0.185, 0.38, 0.44] : [-4.3, -0.186, 0.495, 0.27],
      [-3.5, d * 0.22, 0.36, 0.4],
      [-3.3, d * 0.2, 0.2, 0.36],
      [-2.9, d * 0.16, 0.12, 0.3],
      // Bent over, the arms hang.
      [-2.4, d * 0.24, 0.62, 0.42],
      [-1.55, d * 0.24, 0.62, 0.42],
      [-1.3, d * 0.34, 0.6, 0.24],
      [-1.05, d * 0.44, 0.6, 0.2],
      [-0.85, d * 0.26, 0.24, 0.52],
      [-0.6, d * 0.28, 0.3, 0.54],
      [-0.4, d * 0.32, 0.56, 0.5],
      [-0.2, d * 0.36, 0.66, 0.4],
      [0, d * 0.4, 0.72, 0.082],
      [0.06, d * 0.4, 0.72, 0.07],
      [0.14, d * 0.4, 0.71, 0.06],
      [0.4, d * 0.4, 0.6, 0.07],
      [0.6, d * 0.36, 0.5, 0.065],
      // Push up, with the palms where they lie.
      [0.72, d * 0.33, 0.48, 0.145],
      [0.79, d * 0.315, 0.48, 0.22],
      [0.86, d * 0.3, 0.48, 0.325],
      [1.06, d * 0.27, 0.44, 0.46],
      [1.2, d * 0.25, 0.4, 0.46],
      [1.62, d * 0.22, 0.3, 0.34],
      d > 0 ? [2.236, 0.185, 0.38, 0.44] : [2.236, -0.186, 0.495, 0.27],
    ]),
  },
};
for (const clip of [spinebuster, driver, cutter])
  for (const role of [clip.lead, clip.receiver]) role.hands = role.hands.map(track);

// Ring position and heading of the attacker at any time, for the opponent
// they carry.
function rootOf(clip, t) {
  const [x, z, ...rest] = clip.lead.root(t);
  return { x, z, ...Object.fromEntries(names.map((name, i) => [name, rest[i] ?? 0])) };
}
function placed(clip, lead, t) {
  if (lead) return rootOf(clip, t);
  const read = (row) => Object.fromEntries(names.map((name, i) => [name, row[i + 2] ?? 0]));
  const w = clip.receiver.held(t);
  const free = clip.receiver.root(t);
  const own = { x: free[0], z: free[1], ...read(free) };
  if (!w) return own;
  const row = clip.receiver.carried(t);
  // From the canvas on they are apart, whatever the attacker does next.
  const host = rootOf(clip, Math.min(t, 0));
  const [x, z] = ahead(host.yaw, host.x, host.z, row[0], row[1]);
  const q = { x, z, ...read(row) };
  q.yaw += host.yaw;
  if (w === 1) return q;
  for (const key of Object.keys(own)) own[key] = mix(own[key], q[key], w);
  return own;
}
// One boot on the canvas: where it stands now, or how far through a step.
function bootAt(steps, t) {
  let k = 0;
  while (k < steps.length - 1 && t >= steps[k + 1][0]) k++;
  const [lift, land] = steps[k];
  const w = k ? smooth(t, lift, land) : 1;
  return { from: steps[Math.max(0, k - 1)], to: steps[k], w, r: k ? (t - lift) / (land - lift) : 1 };
}

export const turnBack = (p) => new Quaternion().setFromEuler(new Euler(p.pitch, 0, 0, "YXZ"));

export function plantBoots(p, boots, t, sign, scale) {
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  for (const i of [0, 1]) {
    const { from, to, w, r } = bootAt(boots[i], t);
    const [a, b] = [from, to].map(([, , x, z, yaw, left, forward]) => {
      const [px, pz] = ahead(yaw, sign * x, sign * z, forward, left * scale.x);
      return { x: px, z: pz, yaw };
    });
    const air = r > 0 && r < 1 ? Math.sin(Math.PI * r) ** 2 : 0;
    const hop = to[9] ?? 0.07;
    const height = mix(from[7] ?? soleDepth, to[7] ?? soleDepth, w) + hop * air;
    // A sweep takes the boot round the outside instead of straight through.
    const wide = (to[10] ?? 0) * air * (i ? -1 : 1);
    const dx = mix(a.x, b.x, w) - p.x - wide * s,
      dz = mix(a.z, b.z, w) - p.z - wide * c;
    const angle = mix(a.yaw, b.yaw, w) - p.yaw;
    p.feet[i].set((-s * dx - c * dz) / scale.x, height - p.y, c * dx - s * dz);
    p.toe[i] = (i ? -0.14 : 0.14) + Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle));
    // A whole turn of the body is no turn of the sole.
    const tilt = Math.atan2(Math.sin(p.pitch), Math.cos(p.pitch));
    // A step rolls from heel to toe. A heel raised in place just rises.
    const roll = hop ? 0.3 * air * Math.cos(Math.PI * r) : 0;
    p.shoe[i] = mix(from[8] ?? 0, to[8] ?? 0, w) + roll - tilt;
  }
}

export function looseLegs(p, loose, t) {
  const base = turnBack(p);
  for (const i of [0, 1]) {
    const [w, x, y, z, shoe, kx, ky, kz] = loose[i](t);
    if (!w) continue;
    const hold = smooth(w, 0, 1);
    p.feet[i].lerp(v(x, y, z).applyQuaternion(base), hold);
    p.shoe[i] = mix(p.shoe[i], shoe, hold);
    p.toe[i] = mix(p.toe[i], 0, hold);
    p.knees[i].lerp(v(kx, ky, kz), hold);
  }
}

function runIn(p, clip, t, beat, scale) {
  const at = (sec) => {
    const q = placed(clip, false, sec);
    return { x: -q.x, z: -q.z, yaw: q.yaw };
  };
  const step = 0.235;
  footwork(p, at, t, scale, { phase: reach.before, gait: { step, swing: 0.89 } });
  travel(
    p,
    at,
    t,
    (t + reach.before) / step,
    beat.fatigue?.[1 - beat.offense] ?? 0,
    span(t, -3.7, -3.3, -1.5, -1.2) * (1 - 0.7 * span(t, -2.6, -2.35, -2.2, -2)),
  );
}

// The drive down is the attacker's weight too: the knees meet the canvas on
// the booked cue, together with the opponent's back.
function spinebusterPose(p, lead, t, beat, scale) {
  const clip = spinebuster;
  const role = lead ? clip.lead : clip.receiver;
  if (lead) {
    plantBoots(p, role.boots, t, 1, scale);
    // Knees out over the boots in the squat, then square on the canvas.
    const squat = span(t, -1.5, -1.15, -0.85, -0.65);
    const kneel = smooth(t, -0.16, 0);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.knees[i].x += d * 0.5 * squat;
      p.knees[i].lerp(v(d * 0.12, 0, 1), kneel);
      p.toe[i] += d * 0.3 * squat;
    }
  } else {
    runIn(p, clip, t, beat, scale);
    looseLegs(p, role.loose, t);
  }
  const base = turnBack(p);
  const take = lead ? smooth(t, -4.3, -4) : smooth(t, -1.6, -1.35);
  for (const i of [0, 1]) p.hands[i].lerp(v(...role.hands[i](t)).applyQuaternion(base), take);
  return p;
}

function driverPose(p, lead, t, beat, scale) {
  const role = lead ? driver.lead : driver.receiver;
  plantBoots(p, role.boots, t, lead ? 1 : -1, scale);
  if (!lead) looseLegs(p, role.loose, t);
  const base = turnBack(p);
  const take = smooth(t, -4.3, -4);
  for (const i of [0, 1]) p.hands[i].lerp(v(...role.hands[i](t)).applyQuaternion(base), take);
  return p;
}

function cutterPose(p, lead, t, beat, scale) {
  const role = lead ? cutter.lead : cutter.receiver;
  plantBoots(p, role.boots, t, lead ? 1 : -1, scale);
  looseLegs(p, role.loose, t);
  if (lead) {
    // Knees out round the opponent's head in the squat.
    const squat = span(t, -2.6, -2.1, -1.6, -1.3);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.knees[i].x += d * 0.45 * squat;
      p.toe[i] += d * 0.3 * squat;
      // Seated, they point up. Forward would run straight down the shins.
      p.knees[i].lerp(v(d * 0.5, 1, 0.5), span(t, -0.2, 0.05, 1.25, 1.6));
    }
  }
  const base = turnBack(p);
  const take = smooth(t, -4.3, -4);
  for (const i of [0, 1]) p.hands[i].lerp(v(...role.hands[i](t)).applyQuaternion(base), take);
  return p;
}

const clips = { spinebuster, driver, cutter };
const act = { spinebuster: spinebusterPose, driver: driverPose, cutter: cutterPose };

// The booked variant plays the whole exchange the other way round: the far
// ropes, the other shoulder and the opposite turn.
export function flip(p) {
  p.z *= -1;
  for (const key of ["yaw", "twist", "look", "chestRoll", "hipYaw", "hipRoll"]) if (p[key]) p[key] *= -1;
  for (const key of ["hands", "feet", "elbows", "knees"]) {
    p[key].reverse();
    for (const q of p[key]) q.x *= -1;
  }
  p.toe = [-p.toe[1], -p.toe[0]];
  // A hand's roll is already counted from its own side of the body.
  for (const key of ["shoe", "roll", "curl", "tension", "flex"]) p[key]?.reverse();
  return p;
}

// Where the recovery starts from. The classic keyframes run along the pair's
// own line through the centre of the ring. This moves that line to where the
// turn left them, and keeps the attacker close over the opponent until they
// step back out from between the legs.
const line = 0.547;
export function slamLine(beat, lead, u, root) {
  const { x, z, yaw } = rootOf(clips[beat.form], 0);
  const [dx, dz] = ahead(yaw, x, z, seatGap - line, 0);
  let along = lead ? root.x : -root.x;
  if (lead) along += 0.37 + seatGap - line + (0.12 - 0.293) * smooth(slamClock(beat, u), 1.15, 2.2);
  const sign = lead ? 1 : -1;
  const [px, pz] = ahead(yaw, dx, dz, along, 0);
  const side = beat.variant < 0 ? -1 : 1;
  root.x = sign * px;
  root.z = side * sign * pz;
  root.yaw += side * yaw;
}

// The pose before contact and through the drive. `settle` is the recovery
// that the classic powerbomb already plays from the same landing.
export function slamPose(p, beat, lead, u, scale) {
  const t = slamClock(beat, u);
  const q = placed(clips[beat.form], lead, t);
  const sign = lead ? 1 : -1;
  Object.assign(p, q, { x: sign * q.x, z: sign * q.z });
  act[beat.form](p, lead, t, beat, scale);
  return beat.variant < 0 ? flip(p) : p;
}

// How firmly the hold keeps the pair where the keyframes put them.
export const slamHold = (beat, u) => span(slamClock(beat, u), ...slams[beat.form].hold);

// How much of the recovery is on screen.
export function slamSettle(beat, lead, u) {
  const t = slamClock(beat, u);
  if (beat.form !== "spinebuster") return 0;
  return lead ? smooth(t, 0.5, 1) : smooth(t, 0, 0.12);
}

// --- contact -------------------------------------------------------------
// One wrestler as the keyframes see them. In the mirrored exchange left and
// right swap, so every grip below is written once.
export function view(actor, mirrored) {
  const m = mirrored ? -1 : 1;
  const k = (i) => (mirrored ? 1 - i : i);
  const { p, waist, neck } = actor;
  const across = actor.shoulders[k(0)].clone().sub(actor.shoulders[k(1)]).normalize();
  const spine = neck.clone().sub(waist).normalize();
  const front = across.clone().cross(spine).multiplyScalar(m).normalize();
  const flat = across.clone().setY(0).normalize();
  const forward = flat.clone().cross(up).multiplyScalar(m);
  const bend = (list, i, pole, w) => list[k(i)].lerp(v(pole[0] * m, pole[1], pole[2]), w);
  return {
    actor,
    across,
    spine,
    front,
    // A point beside the body, measured along the canvas from the pelvis.
    beside: (ahead, left, height) =>
      actor.origin
        .clone()
        .addScaledVector(forward, ahead)
        .addScaledVector(flat, left)
        .add(v(0, height, 0)),
    shoulder: (i) => actor.shoulders[k(i)],
    thigh: (i, along) => actor.hips[k(i)].clone().lerp(actor.knees[k(i)], along),
    hand: (i, at, w) => actor.reach(p.hands[k(i)], at, w),
    foot: (i, at, w) => actor.reach(p.feet[k(i)], at, w),
    grip: (i, at, centre, radius, w) => gripSurface(actor, k(i), at, centre, radius, w),
    // Set a boot down further to the left.
    step: (i, left, w) => (p.feet[k(i)].x += m * left * w),
    // How closely the palm still follows what it holds.
    ease: (i, w) => p.grips?.[k(i)] && (p.grips[k(i)].weight *= w),
    // Hold on at the canvas instead of laying the palm flat on it.
    clutch: (i, w) => ((p.clutch ??= [0, 0])[k(i)] = w),
    elbow: (i, pole, w) => bend(p.elbows, i, pole, w),
    knee: (i, pole, w) => bend(p.knees, i, pole, w),
    curl: (i, value, w) => (p.curl[k(i)] = mix(p.curl[k(i)], value, w)),
    // Turn the forearm, palm up for a negative angle in radians.
    roll: (i, angle, w) => (p.roll[k(i)] = mix(p.roll[k(i)], angle, w)),
  };
}

// The keyframes were set on two full-size male rigs. Carry the opponent at
// this attacker's own shoulder height, and never put the head through the
// canvas when a shorter or longer body comes down upside down.
function fit(a, b, form, t, mirrored) {
  if (form === "cutter") {
    // The head comes down over the shoulder, clear of this attacker's own.
    const caught = span(t, -0.62, -0.36, 0.3, 0.8);
    if (!caught) return;
    const side = view(a, mirrored).shoulder(1).clone().sub(a.neck);
    const along = a.neck.clone().sub(a.waist).normalize();
    side.addScaledVector(along, -side.dot(along)).normalize();
    const target = a.neck
      .clone()
      .addScaledVector(side, 0.17 + 0.07 * a.scale.x)
      .addScaledVector(along, 0.11);
    const by = target.sub(b.head).multiplyScalar(caught);
    by.y *= 1 - smooth(t, -0.25, -0.05);
    b.move(by);
    return;
  }
  const carried = form === "driver" ? span(t, -1.5, -0.9, -0.3, -0.05) : span(t, -0.95, -0.65, -0.2, 0);
  const rise = a.p.y * (a.scale.y - 1) + a.shoulderRest * a.scale.y - 0.499 - b.p.y * (b.scale.y - 1);
  if (carried && rise) b.move(up.clone().multiplyScalar(rise * carried));
  if (form !== "driver") return;
  const low = span(t, -0.2, -0.04, 0.3, 0.5) * Math.max(0, 0.19 - b.head.y);
  if (low) b.move(up.clone().multiplyScalar(low));
}

export function slamContact(a, b, beat, u) {
  const mirrored = beat.variant < 0;
  fit(a, b, beat.form, slamClock(beat, u), mirrored);
  grips[beat.form](view(a, mirrored), view(b, mirrored), slamClock(beat, u));
}

function spinebusterGrips(a, b, t) {
  // The whip: right wrist to right wrist, swept across the attacker's body.
  const whip = span(t, -4.05, -3.86, -3.42, -3.26);
  if (whip) {
    const hold = a.actor.chest.clone().lerp(b.actor.chest, 0.52);
    hold.y -= 0.14;
    a.hand(1, hold, whip);
    b.hand(1, hold, whip);
    a.curl(1, 0.75, whip);
  }
  const hug = span(t, -1.03, -0.88, -0.2, -0.05);
  for (const i of [0, 1]) {
    const d = i ? 1 : -1;
    const clasp = span(t, -1.02, -0.86 + 0.1 * i, -0.36, -0.17);
    if (hug) {
      const centre = b.actor.origin.clone().lerp(b.actor.waist, 0.55);
      const hold = centre
        .clone()
        .addScaledVector(b.front, -0.13 - 0.03 * (b.actor.scale.x - 1))
        .addScaledVector(b.across, d * 0.1 * b.actor.scale.x)
        .addScaledVector(b.spine, i ? 0.03 : -0.04);
      // One hand leaves early for the canvas.
      a.grip(i, hold, centre, 0.13, hug * (i ? 1 : 1 - smooth(t, -0.24, -0.1)));
      // The elbows come up over the opponent's thighs on the way down.
      const over = smooth(t, -0.34, -0.2);
      a.elbow(i, [mix(-d, -0.3 * d, over), mix(-0.25, 1, over), 0.1], hug);
      a.curl(i, 0.4, hug);
    }
    if (clasp) {
      // One arm goes over the attacker's back. The other hand holds the
      // shoulder, clear of the head between them.
      const centre = i ? a.shoulder(0).clone() : a.actor.waist.clone().lerp(a.actor.neck, 0.72);
      const hold = centre
        .clone()
        .addScaledVector(a.front, i ? -0.03 : -0.15)
        .addScaledVector(a.across, i ? 0.05 : -0.05)
        .addScaledVector(a.spine, i ? 0.09 : -0.05);
      b.grip(i, hold, centre, i ? 0.1 : 0.13, clasp);
      b.elbow(i, [-d, -0.35, 0.2], clasp);
    }
  }
  for (const i of [0, 1]) a.elbow(i, [i ? -0.3 : 0.3, 1, 0.1], span(t, -0.24, -0.16, -0.06, 0.1));
  // The hands slip out from under the ribs to either side, one ahead of the
  // other, and take the attacker's weight on the opponent's belly. Then they
  // come up over the thighs, not back through them, until the attacker is on
  // the way up. The front boot comes through between the opponent's legs.
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const press = span(t, -0.14 + 0.03 * i, 0.04 + 0.03 * i, 0.28, 0.6);
    const clear = span(t, 0.28, 0.6, 0.9, 1.4);
    a.hand(i, a.beside(0.42, 0.24 * d, 0.24), clear);
    a.elbow(i, [d, 0.45, -0.2], span(t, -0.06, 0.1, 0.9, 1.4));
    if (!press) continue;
    const centre = b.actor.origin
      .clone()
      .lerp(b.actor.waist, 0.7)
      .addScaledVector(b.across, -0.06 * d);
    const hold = centre
      .clone()
      .addScaledVector(b.front, 0.25)
      .addScaledVector(b.across, -0.06 * d)
      .addScaledVector(b.spine, -0.04);
    a.grip(i, hold, centre, 0.18, press);
    a.clutch(i, press);
    a.curl(i, 0.1, press);
    // The palm turns flat once it is down, and is loose again before it lifts.
    a.ease(i, span(t, -0.02, 0.12, 0.12, 0.34));
  }
  a.step(1, 0.12, span(t, 0.72, 0.9, 1.25, 1.7));
  for (const i of [0, 1]) {
    b.step(i, i ? -0.24 : 0.24, span(t, 0.5, 0.75, 1, 1.3));
    b.knee(i, [i ? -1.3 : 1.3, 0, 1], 0.8 * span(t, 0, 0.22, 0.95, 1.3));
  }
}

function driverGrips(a, b, t) {
  // Getting up, the palms stay flat until well clear of the mat.
  a.actor.p.posting = [0, 0].fill(span(t, 0.3, 0.5, 1.3, 1.7));
  // The kicking leg stays in the attacker's hands: at the belly, then on the
  // hip as they turn underneath. The other one hooks round as it leaves the
  // canvas. Both boots hang in front of the thighs until the tip over.
  const caught = span(t, -3.6, -3.46, -1.2, -0.95);
  const hooked = span(t, -2.1, -1.88, -1.2, -0.95);
  const turned = smooth(t, -3.0, -2.45);
  // The leg swings from in front to behind, and dips as it passes the side.
  const pass = span(t, -3.2, -2.8, -2.6, -2.2);
  // A shorter opponent hopping round cannot hold the leg up at that height.
  const stoop = Math.max(0, a.actor.origin.y - b.actor.origin.y) * turned * (1 - smooth(t, -2.1, -1.7));
  const boot = a.beside(
    mix(0.36, 0.1, turned),
    mix(0.05, 0.38, turned) + 0.15 * Math.sin(Math.PI * turned),
    mix(0.02, -0.12, turned) - (stoop + 0.3 * pass),
  );
  if (caught) b.foot(1, boot, caught);
  if (hooked) b.foot(0, a.beside(0.1, -0.38, -0.12), hooked);
  const near = span(t, -3.66, -3.46, -1.95, -1.7),
    far = span(t, -3.64, -3.44, -3.05, -2.6);
  if (near) a.grip(0, boot.clone().addScaledVector(up, -0.05), boot, 0.06, near);
  if (far) a.grip(1, boot.clone().addScaledVector(up, 0.07), boot, 0.06, far);
  // The palms roll round the ankle as it goes by, and close on it again after.
  for (const i of [0, 1]) a.ease(i, 1 - span(t, -3.4, -3.1, -2.5, -2.0));
  // Reach back over the shoulders for the opponent's arms and keep hold of
  // them until the body has gone over.
  const hook = span(t, -1.75, -1.4, -0.6, -0.42);
  // Then lock both arms round the chest for the drop.
  const lock = span(t, -0.46, -0.28, 0.02, 0.3);
  for (const i of [0, 1]) {
    const d = i ? 1 : -1;
    if (hook) {
      const arm = b
        .shoulder(1 - i)
        .clone()
        .addScaledVector(b.spine, -0.08)
        .addScaledVector(b.across, d * 0.07 * b.actor.scale.x);
      // The arm the body passes over lets go first.
      const w = i ? hook * (1 - smooth(t, -0.76, -0.6)) : hook;
      const over = smooth(t, -0.9, -0.6);
      a.grip(i, arm.clone().addScaledVector(a.front, mix(0.08, -0.02, over)), arm, 0.08, w);
      // The palm lets the arm slide through before it closes on the chest.
      a.ease(i, 1 - smooth(t, -0.9, -0.62));
      a.elbow(i, [-d * 0.3, 0.5, 1], hook);
      a.curl(i, 0.55, hook);
    }
    // That arm rides up the outside of the ribs before it closes in front.
    const guide = i ? span(t, -0.76, -0.58, -0.36, -0.16) : 0;
    if (guide) {
      const centre = b.actor.waist.clone().lerp(b.actor.chest, 0.4);
      const flank = centre.clone().addScaledVector(a.across, -0.17 * b.actor.scale.x - 0.06);
      a.hand(1, flank, guide);
      a.elbow(1, [-1.6, 0.1, 0.1], guide);
    }
    if (lock) {
      const centre = b.actor.waist.clone().lerp(b.actor.chest, 0.55);
      const hold = centre
        .clone()
        .addScaledVector(b.front, 0.12)
        .addScaledVector(b.across, d * 0.17 * b.actor.scale.x)
        .addScaledVector(b.spine, i ? 0.03 : -0.03);
      a.grip(i, hold, centre, 0.17, lock);
      a.elbow(i, [-d * 1.4, -0.1, 0.1], lock);
    }
    // Afterwards the attacker leans back on both hands.
    const rest = span(t, 0.34, 0.6, 0.98, 1.2);
    if (rest) {
      const palm = a.beside(-0.24, -d * 0.36, 0);
      palm.y = 0.065;
      a.hand(i, palm, rest);
      a.elbow(i, [-d * 0.5, 0, -1], rest);
      a.curl(i, 0.05, rest);
    }
    // Upside down, the opponent clings to the arms round the chest.
    const cling = span(t, -0.4, -0.18, 0.08, 0.42);
    if (cling) {
      const hold = b.actor.waist
        .clone()
        .lerp(b.actor.chest, 1.6)
        .addScaledVector(b.front, 0.2)
        .addScaledVector(b.across, -d * 0.02);
      b.hand(i, hold, cling);
      b.elbow(i, [-d * 0.5, -0.73, 1], cling);
      b.curl(i, 0.6, cling);
    }
    // They drop on to both palms, outside the attacker's legs.
    const brace = span(t, 0.14, 0.48, 1.0, 1.24);
    if (brace) {
      const palm = b.beside(0.5, -d * 0.36, 0);
      palm.y = 0.065 + 0.36 * (1 - smooth(t, 0.16, 0.38));
      b.hand(i, palm, brace);
      b.elbow(i, [-d * 0.8, -0.75, -1.4], brace);
      b.curl(i, 0.05, brace);
    }
  }
}

function cutterGrips(a, b, t) {
  // The boot finds the body, whatever the two heights are.
  const kick = span(t, -3.48, -3.37, -3.33, -3.22);
  if (kick) {
    const belly = b.actor.origin.clone().lerp(b.actor.waist, 0.62);
    a.foot(1, belly.addScaledVector(b.front, 0.34), kick);
  }
  // From a lock round the waist, past the flanks, to a push under the thighs.
  const slide = smooth(t, -1.34, -1.02);
  // Over the shoulder and round the back of the head, all the way down.
  const head = span(t, -0.42, -0.24, 0.3, 0.66);
  // The elbows stay in front from the push to the catch.
  const lead = span(t, -1.02, -0.82, 0.3, 0.7);
  for (const i of [0, 1]) {
    const d = i ? 1 : -1;
    // The reaching hand lets go first. It comes round in front as the
    // attacker turns, out of the way of the body on its way down.
    const hold = span(t, -2.6, -2.2, i ? -0.82 : -0.76, i ? -0.66 : -0.56);
    a.elbow(i, [-d * 0.55, 0.45, 0.9], lead);
    a.elbow(i, [-d, 0, 0.3], span(t, -2.6, -2.2, -1.3, -1.0));
    if (hold) {
      const waist = b.actor.origin.clone().lerp(b.actor.waist, mix(1.4, 0.32, slide));
      const belly = waist
        .clone()
        .addScaledVector(b.front, 0.22)
        .addScaledVector(b.across, d * 0.2 * b.actor.scale.x);
      const thigh = b.thigh(1 - i, 0.16);
      const palm = thigh
        .clone()
        .addScaledVector(b.across, d * 0.06)
        .addScaledVector(up, -0.12);
      const round = 0.17 * (1 - smooth(t, -2.4, -2.05)) + 0.2 * b.actor.scale.x * Math.sin(Math.PI * slide);
      const at = belly.lerp(palm, slide).addScaledVector(b.across, d * round);
      a.grip(i, at, waist.lerp(thigh, slide), 0.15 - 0.04 * slide, hold);
      a.ease(i, 1 - smooth(t, -0.86, -0.68));
      // Palms up under the thighs for the push.
      a.roll(i, -1, slide * hold);
    }
    if (head) {
      const centre = b.actor.head;
      const at = centre
        .clone()
        .addScaledVector(b.front, -0.1)
        .addScaledVector(b.spine, i ? -0.02 : 0.08)
        .addScaledVector(b.across, i ? 0.03 : -0.03);
      // The knuckles stay off the canvas.
      const clear = up.clone().multiplyScalar(0.05 * smooth(t, -0.12, 0));
      a.grip(i, at.add(clear), centre.clone().add(clear), 0.11, head);
      a.clutch(i, head);
      a.roll(i, -1, head);
      a.curl(i, 0.5, head);
    }
  }
}
const grips = { spinebuster: spinebusterGrips, driver: driverGrips, cutter: cutterGrips };
