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
//
// Every pose is a function of the clock alone. A seek, a replay or slow
// motion rebuilds the same frame.
import { Euler, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";
import { footwork } from "./ringside-footwork.mjs";
import { travel } from "./ringside-movement.mjs";
import { gripSurface } from "./ringside-hands.mjs";
import { soleDepth } from "./ringside-boots.mjs";

const up = new Vector3(0, 1, 0);
const v = (x, y, z) => new Vector3(x, y, z);
const mix = (a, b, w) => a + (b - a) * w;
const smooth = (x, a, b) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const span = (x, a, b, c, d) => smooth(x, a, b) * (1 - smooth(x, c, d));

// Seconds before and after the landing cue that the keyframes below cover in
// an exchange of the usual length. The slam itself always runs in real
// seconds. Only the approach and the rise stretch to fill the booked time.
const reach = { before: 4.3, after: 2.236 };
export const slams = {
  spinebuster: { core: [-1.35, 0.9], hold: [-1.5, -1.15, 0.5, 0.95], rope: -2.3 },
  driver: { core: [-1.2, 0.9], hold: [-3.4, -3, 1.3, 1.9] },
};
export const isSlam = (beat) => beat?.key === "powerbomb" && beat.form in slams;
// The driver is a sit-out. The opponent never lands flat on their back, so
// there is no back bump to slap away and no loose fall to simulate.
export const flatBack = (beat) => beat?.form !== "driver";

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
function track(rows) {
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
const pieces = (...runs) => {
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
const names = ["y", "yaw", "pitch", "spine", "twist", "nod", "look"];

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
        [-1.5, -0.5, 0.15, 0.85, face, 0.08, 0.2, 0],
        [-1.25, -0.52, 0.136, 0.6, face, 0.34, 0.34, 0, -0.2],
        [-1.06, -0.52, 0.136, 0.475, face, 0.47, 0.36, 0, -0.3],
        [-0.96, -0.505, 0.147, 0.5, face, 0.43, 0.34, 0, -0.2],
        [-0.8, -0.47, 0.17, 0.72, face, 0.19, 0.2, 0, -0.05],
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
        [-1.45, 0.5, 0.72, 0.3],
        [-1.22, 0.42, 0.5, 0.5],
        [-1.02, 0.26, 0.36, 0.55],
        [-0.2, 0.26, 0.36, 0.5],
        [0.1, 0.34, 0.3, 0.42],
        [0.55, 0.3, 0.02, 0.26],
        [1.2, 0.27, -0.04, 0.24],
      ],
      [
        [-4.3, -0.186, 0.495, 0.27],
        [-3.3, -0.32, 0.4, 0.5],
        [-2.7, -0.32, 0.36, 0.42],
        [-1.9, -0.3, 0.3, 0.42],
        [-1.45, -0.42, 0.12, 0.52],
        [-1.22, -0.4, 0.2, 0.58],
        [-1.02, -0.26, 0.36, 0.55],
        [-0.2, -0.26, 0.36, 0.5],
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
      [-1.1, 0.6, -0.23, 0.91, 0, 0.02, 0.06],
      [-0.98, 0.51, -0.23, 0.92, 0, 0.06, 0.16],
      [-0.86, 0.43, -0.22, 1.03, 0, 0.05, 0.2],
      [-0.72, 0.35, -0.18, 1.25, 0, 0.0, 0.16],
      [-0.58, 0.31, -0.14, 1.345, 0, 0.0, 0.12],
      [-0.42, 0.31, -0.14, 1.345, 0, -0.04, 0.12],
      [-0.29, 0.36, -0.15, 1.27, 0, -0.32, 0.12],
      [-0.18, 0.44, -0.14, 0.98, 0, -0.85, 0.08],
      [-0.09, 0.5, -0.09, 0.6, 0, -1.3, 0.04],
      [0, seatGap, -0.03, 0.149, 0, -1.571, 0],
    ]),
    loose: [
      // Weight, foot, sole angle, then where the knee points.
      track([
        [-1.0, 0, 0.17, -0.86, 0, 0, 0.3, 0, 1],
        [-0.86, 1, 0.24, -0.85, -0.1, 0.3, 0.6, 0, 1],
        [-0.7, 1, 0.6, -0.62, -0.02, 0.3, 1.4, 0, 1],
        [-0.55, 1, 0.78, -0.5, 0.06, 0.2, 1.5, 0.1, 1],
        [-0.35, 1, 0.74, -0.54, 0.12, 0.2, 1.4, 0.1, 1],
        [-0.15, 1, 0.6, -0.6, 0.2, 0.1, 1.2, 0.1, 1],
        [0, 1, 0.5, -0.6, 0.02, 0, 1, 0, 1],
      ]),
      track([
        [-1.0, 0, -0.17, -0.86, 0, 0, -0.3, 0, 1],
        [-0.86, 1, -0.24, -0.86, -0.02, 0.2, -0.6, 0, 1],
        [-0.7, 1, -0.58, -0.65, 0, 0.3, -1.4, 0, 1],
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

// The caught kick. After the turn the pair stand back to back, so the same
// heading serves both. The opponent goes over backwards, three quarters of a
// turn on to hands and knees and the last quarter getting up.
const quarter = Math.PI / 2;
const seat = -quarter;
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
        [-0.42, -0.02, 0, 0, seat, 0.35, 0.8, 0.1, -1.1, 0.12],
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
        [-0.32, 0, 0, 0, seat, -0.35, 0.8, 0.1, -1.1, 0.1],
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
        [0.4, 0.4, 0.05, 0.1],
        [1.3, 0.28, 0.1, 0.4],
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
        [1.3, -0.28, 0.1, 0.4],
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
      [-3.05, 0.57, 0, 0.91, -0.1, -0.06, 0.06, 0.05],
      [-2.75, 0.48, 0, 0.92, -1.1, 0, 0.08, 0.2],
      [-2.42, 0.3, 0, 0.92, -2.6, 0.02, 0.08, 0.1],
      [-2.2, 0.22, 0, 0.94, -3.1, -0.05, 0.06],
    ]),
    // The head clears to one side of the attacker's on the way over.
    carried: pieces(
      [
        [-2.42, -0.43, 0, 0.92, 0, 0.02, 0.08, 0.1],
        [-2.15, -0.27, -0.04, 0.98, 0, -0.2, 0.06],
        [-1.9, -0.14, -0.06, 1.09, 0, -0.5, 0.14],
        [-1.6, -0.17, -0.06, 1.11, 0, -0.42, 0.12],
        [-1.32, -0.2, -0.06, 1.08, 0, -0.34, 0.1],
        [-1.12, -0.21, -0.08, 1.0, 0, -0.34, 0.1],
        [-0.93, -0.25, -0.16, 1.36, 0, -0.12, 0.04],
        [-0.76, -0.24, -0.24, 1.55, 0, -0.62, -0.06],
        [-0.6, -0.22, -0.29, 1.66, 0, -1.45, -0.12],
        [-0.46, -0.03, -0.29, 1.73, 0, -2.1, -0.1],
        [-0.34, 0.2, -0.2, 1.63, 0, -2.75, 0.02],
        [-0.23, 0.29, -0.09, 1.42, 0, -3.02, 0.06],
        [-0.11, 0.3, 0, 1.14, 0, -3.1, 0.08],
        [0, 0.3, 0, 0.88, 0, -3.14, 0.1],
      ],
      [
        [0, 0.3, 0, 0.88, 0, -3.14, 0.1],
        // The hips swing over the shoulders, away from the attacker.
        [0.1, 0.42, 0, 0.86, 0, -3.34, 0.26],
        [0.24, 0.82, 0, 0.72, 0, -3.96, 0.4],
        [0.4, 1.08, 0, 0.55, 0, -4.44, 0.24],
        [0.7, 1.18, 0, 0.51, 0, -4.56, 0.22, 0, 0.1],
        [1.0, 1.34, 0, 0.51, 0, -4.7, 0.3, 0, 0.1],
        [1.3, 1.46, 0, 0.53, 0, -5.5, 0.4, 0, 0.1],
        [1.6, 1.5, 0, 0.58, 0, -6.0, 0.4, 0, 0.1],
        [1.95, 1.48, 0, 0.84, 0, -6.2, 0.34],
        [2.236, 1.46, 0, 0.915, 0, -2 * Math.PI, 0.24],
      ],
    ),
    held: (t) => smooth(t, -2.42, -2.2),
    boots: [
      [
        [-9, -9, 0.94, 0, 0, 0.175, 0.158],
        [-4.2, -3.96, 0.62, 0, 0, 0.13, 0.02],
        // Two hops round on the standing leg.
        [-2.98, -2.74, 0.48, 0, -1.4, 0.11, 0.02, soleDepth, 0, 0.05],
        [-2.62, -2.38, 0.26, 0, -2.9, 0.11, 0, soleDepth, 0, 0.05],
        [0.1, 0.36, 0, 1.12, seat, 0.16, -0.42, 0.16, 1.42, 0],
        [0.72, 0.96, 0, 1.36, seat, 0.16, -0.42, 0.16, 1.42, 0.02],
        [1.18, 1.56, 0, 1.48, seat, 0.19, 0.24, soleDepth, 0, 0.05, 0.26],
      ],
      [
        [-9, -9, 0.94, 0, 0, -0.175, -0.158],
        [0.14, 0.42, 0, 1.12, seat, -0.16, -0.42, 0.16, 1.42, 0],
        [0.84, 1.08, 0, 1.42, seat, -0.17, -0.42, 0.16, 1.42, 0.02],
        [1.66, 1.92, 0, 1.48, seat, -0.18, -0.16, soleDepth, 0, 0.05],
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
for (const clip of [spinebuster, driver])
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

const turnBack = (p) => new Quaternion().setFromEuler(new Euler(p.pitch, 0, 0, "YXZ"));

function plantBoots(p, boots, t, sign, scale) {
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  for (const i of [0, 1]) {
    const { from, to, w, r } = bootAt(boots[i], t);
    const [a, b] = [from, to].map(([, , x, z, yaw, left, forward]) => {
      const [px, pz] = ahead(yaw, sign * x, sign * z, forward, left * scale.x);
      return { x: px, z: pz, yaw };
    });
    const air = r > 0 && r < 1 ? Math.sin(Math.PI * r) ** 2 : 0;
    const height = mix(from[7] ?? soleDepth, to[7] ?? soleDepth, w) + (to[9] ?? 0.07) * air;
    // A sweep takes the boot round the outside instead of straight through.
    const wide = (to[10] ?? 0) * air * (i ? -1 : 1);
    const dx = mix(a.x, b.x, w) - p.x - wide * s,
      dz = mix(a.z, b.z, w) - p.z - wide * c;
    const angle = mix(a.yaw, b.yaw, w) - p.yaw;
    p.feet[i].set((-s * dx - c * dz) / scale.x, height - p.y, c * dx - s * dz);
    p.toe[i] = (i ? -0.14 : 0.14) + Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle));
    // A whole turn of the body is no turn of the sole.
    const tilt = Math.atan2(Math.sin(p.pitch), Math.cos(p.pitch));
    p.shoe[i] = mix(from[8] ?? 0, to[8] ?? 0, w) + 0.3 * air * Math.cos(Math.PI * r) - tilt;
  }
}

function looseLegs(p, loose, t) {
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

const clips = { spinebuster, driver };
const act = { spinebuster: spinebusterPose, driver: driverPose };

// The booked variant plays the whole exchange the other way round: the far
// ropes, the other shoulder and the opposite turn.
function flip(p) {
  p.z *= -1;
  for (const key of ["yaw", "twist", "look"]) p[key] *= -1;
  for (const key of ["hands", "feet", "elbows", "knees"]) {
    p[key].reverse();
    for (const q of p[key]) q.x *= -1;
  }
  for (const key of ["toe", "roll"]) p[key] = [-p[key][1], -p[key][0]];
  for (const key of ["shoe", "curl", "tension"]) p[key].reverse();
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
function view(actor, mirrored) {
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
    hand: (i, at, w) => actor.reach(p.hands[k(i)], at, w),
    foot: (i, at, w) => actor.reach(p.feet[k(i)], at, w),
    grip: (i, at, centre, radius, w) => gripSurface(actor, k(i), at, centre, radius, w),
    // How closely the palm still follows what it holds.
    ease: (i, w) => p.grips?.[k(i)] && (p.grips[k(i)].weight *= w),
    elbow: (i, pole, w) => bend(p.elbows, i, pole, w),
    knee: (i, pole, w) => bend(p.knees, i, pole, w),
    curl: (i, value, w) => (p.curl[k(i)] = mix(p.curl[k(i)], value, w)),
  };
}

// The keyframes were set on two full-size male rigs. Carry the opponent at
// this attacker's own shoulder height, and never put the head through the
// canvas when a shorter or longer body comes down upside down.
function fit(a, b, form, t) {
  const carried = form === "driver" ? span(t, -1.5, -0.9, -0.3, -0.05) : span(t, -0.95, -0.65, -0.2, 0);
  const rise = a.p.y * (a.scale.y - 1) + a.shoulderRest * a.scale.y - 0.499 - b.p.y * (b.scale.y - 1);
  if (carried && rise) b.move(up.clone().multiplyScalar(rise * carried));
  if (form !== "driver") return;
  const low = span(t, -0.2, -0.04, 0.3, 0.5) * Math.max(0, 0.19 - b.head.y);
  if (low) b.move(up.clone().multiplyScalar(low));
}

export function slamContact(a, b, beat, u) {
  const mirrored = beat.variant < 0;
  fit(a, b, beat.form, slamClock(beat, u));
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
  const clasp = span(t, -1.02, -0.86, -0.36, -0.17);
  for (const i of [0, 1]) {
    const d = i ? 1 : -1;
    if (hug) {
      const centre = b.actor.origin.clone().lerp(b.actor.waist, 0.55);
      const hold = centre
        .clone()
        .addScaledVector(b.front, -0.13 - 0.03 * (b.actor.scale.x - 1))
        .addScaledVector(b.across, d * 0.1 * b.actor.scale.x)
        .addScaledVector(b.spine, i ? 0.03 : -0.04);
      // One hand leaves early for the canvas.
      a.grip(i, hold, centre, 0.13, hug * (i ? 1 : 1 - smooth(t, -0.24, -0.1)));
      a.elbow(i, [-d, -0.25, 0.1], hug);
      a.curl(i, 0.4, hug);
    }
    if (clasp) {
      const centre = a.actor.waist.clone().lerp(a.actor.neck, 0.72);
      const hold = centre
        .clone()
        .addScaledVector(a.front, -0.15)
        .addScaledVector(a.across, d * 0.05)
        .addScaledVector(a.spine, i ? 0.03 : -0.05);
      b.grip(i, hold, centre, 0.13, clasp);
      b.elbow(i, [-d, -0.35, 0.2], clasp);
    }
  }
  // The free hand comes down ahead of the shoulder and takes the attacker's
  // weight off the opponent, then pushes back up.
  const post = span(t, -0.14, -0.005, 0.24, 0.5);
  if (post) {
    const palm = a.beside(0.66, 0.44, 0);
    palm.y = 0.065;
    a.hand(0, palm, post);
    a.elbow(0, [0.9, 0.1, -0.5], post);
    a.curl(0, 0.05, post);
  }
}

function driverGrips(a, b, t) {
  // The kicking leg stays in the attacker's hands: at the belly, then on the
  // hip as they turn underneath. The other one hooks round as it leaves the
  // canvas. Both boots hang in front of the thighs until the tip over.
  const caught = span(t, -3.6, -3.46, -1.08, -0.9);
  const hooked = span(t, -2.1, -1.88, -1.06, -0.88);
  const turned = smooth(t, -3.0, -2.45);
  // The leg swings from in front to behind, and dips as it passes the side.
  const pass = span(t, -3.2, -2.8, -2.6, -2.2);
  // A shorter opponent hopping round cannot hold the leg up at that height.
  const stoop = Math.max(0, a.actor.origin.y - b.actor.origin.y) * turned * (1 - smooth(t, -2.1, -1.7));
  const boot = a.beside(
    mix(0.36, 0.1, turned),
    mix(0.05, 0.3, turned),
    mix(0.02, -0.12, turned) - (stoop + 0.3 * pass),
  );
  if (caught) b.foot(1, boot, caught);
  if (hooked) b.foot(0, a.beside(0.1, -0.3, -0.12), hooked);
  const near = span(t, -3.66, -3.46, -1.95, -1.7),
    far = span(t, -3.64, -3.44, -2.9, -2.6);
  if (near) a.grip(0, boot.clone().addScaledVector(up, -0.02), boot, 0.06, near);
  if (far) a.grip(1, boot.clone().addScaledVector(up, 0.07), boot, 0.06, far);
  // The palms roll round the ankle as it goes by, and close on it again after.
  for (const i of [0, 1]) a.ease(i, 1 - span(t, -3.4, -3.1, -2.5, -2.0));
  // Reach back over the shoulders for the opponent's arms and keep hold of
  // them until the body has gone over.
  const hook = span(t, -1.75, -1.48, -0.6, -0.42);
  // Then lock both arms round the chest for the drop.
  const lock = span(t, -0.46, -0.28, 0.12, 0.3);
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
        .addScaledVector(b.front, 0.15 + 0.05 * b.actor.scale.x)
        .addScaledVector(b.across, -d * 0.03)
        .addScaledVector(b.spine, i ? 0.06 : -0.06);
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
        .addScaledVector(b.across, -d * 0.1);
      b.hand(i, hold, cling);
      b.elbow(i, [-d * 1.2, -0.73, -1.03], cling);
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
const grips = { spinebuster: spinebusterGrips, driver: driverGrips };
