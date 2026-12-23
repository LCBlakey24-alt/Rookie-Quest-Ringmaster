// The sunset flip, a pin that comes out of a leap instead of a takedown. It
// is a form of the cover exchange: the same count, the same kickout and the
// same result, on a longer way in.
//
// The opponent charges with the head down, looking to throw the attacker over
// their back. The attacker vaults it with both hands, straddles the
// shoulders, dives down behind and takes the waist. The two then go over as
// one: the attacker rolls through on to the seat, the opponent sits back over
// them on to the shoulders and is folded there by the thighs. At two the
// legs kick free and carry the opponent on over, on to their knees.
//
// Timings were read from training footage. The poses are our own keyframes
// for the game's fictional rigs, in the pair space of ringside-slams.mjs, and
// a function of the match clock alone.
import { Vector3 } from "../vendor/three/three.module.min.js";
import {
  flip,
  looseLegs,
  mix,
  names,
  pieces,
  plantBoots,
  smooth,
  span,
  track,
  turnBack,
  view,
} from "./ringside-slams.mjs";
import { soleDepth } from "./ringside-boots.mjs";

const up = new Vector3(0, 1, 0);
const v = (x, y, z) => new Vector3(x, y, z);

export const isFlip = (beat) => beat?.key === "cover" && beat.form === "sunset";

// Seconds on the keyframes' own clock. Zero is the opponent's back meeting
// the canvas and `out` the kickout. The hold in between lasts as long as the
// booked count does. The way in and the rise fill what the exchange leaves.
const clock = { start: -2.07, leap: -1.75, held: 1, out: 2.5, rolled: 3.7, end: 4.5 };
function knots({ length, attempt }) {
  const { impact, escape } = attempt;
  const kick = (escape - impact) * length;
  return [
    [(0.12 - impact) * length, clock.start],
    [clock.leap, clock.leap],
    [clock.held, clock.held],
    [kick - 0.2, clock.out - 0.2],
    [kick + clock.rolled - clock.out, clock.rolled],
    [(0.88 - impact) * length, clock.end],
  ];
}
function along(rows, x, from, to) {
  let k = 1;
  while (k < rows.length - 1 && x > rows[k][from]) k++;
  const a = rows[k - 1],
    b = rows[k];
  return a[to] + ((x - a[from]) * (b[to] - a[to])) / (b[from] - a[from]);
}
export const flipClock = (beat, u) => along(knots(beat), (u - beat.attempt.impact) * beat.length, 0, 1);
export const flipPhase = (beat, t) => beat.attempt.impact + along(knots(beat), t, 1, 0) / beat.length;

const whole = 2 * Math.PI;
// Where the opponent's boots stand under the leap, in pair space.
const spot = -0.25;
// Roots: [time, X, Z, pelvis height, heading, pitch, spine, twist, nod, look],
// with X counted from that spot.
const from = (rows) => rows.map(([t, x, ...rest]) => [t, x + spot, ...rest]);
const stand = (rows) => rows.map(([lift, land, x, ...rest]) => [lift, land, x + spot, ...rest]);

const sunset = {
  lead: {
    root: pieces(
      from([
        [-2.07, -0.85, 0, 0.925, 0, 0, 0.1, -0.15],
        [-1.87, -0.86, 0, 0.9, 0, 0.1, 0.2],
        [-1.68, -0.86, 0, 0.78, 0, 0.35, 0.3],
        [-1.56, -0.83, 0, 0.87, 0, 0.42, 0.26],
        [-1.42, -0.75, 0, 1.15, 0, 0.55, 0.22],
        [-1.28, -0.63, 0, 1.36, 0, 0.7, 0.22],
        [-1.17, -0.54, 0, 1.39, 0, 0.88, 0.24],
        [-1.05, -0.46, 0, 1.28, 0, 1.12, 0.26],
        [-0.96, -0.42, 0, 1.2, 0, 1.38, 0.28],
        [-0.84, -0.37, 0, 1.2, 0, 1.8, 0.34],
        [-0.7, -0.27, 0, 1.18, 0, 2.05, 0.4],
        [-0.56, -0.05, 0, 1.1, 0, 2.5, 0.46],
        [-0.44, 0.2, 0, 0.97, 0, 2.95, 0.5],
        [-0.34, 0.4, 0, 0.8, 0, 3.35, 0.52],
        [-0.22, 0.58, 0, 0.55, 0, 3.8, 0.54],
        [-0.1, 0.65, 0, 0.29, 0, 4.4, 0.46],
        [0, 0.66, 0, 0.15, 0, 4.85, 0.34],
      ]),
      from([
        [0, 0.66, 0, 0.15, 0, 4.85, 0.34],
        [0.12, 0.65, 0, 0.145, 0, 5.05, 0.36],
        [0.35, 0.58, 0, 0.15, 0, 5.55, 0.44],
        [0.6, 0.53, 0, 0.15, 0, 6.0, 0.36],
        [0.85, 0.52, 0, 0.15, 0, 6.2, 0.26],
        [2.4, 0.52, 0, 0.15, 0, 6.2, 0.26],
        // Shoved back by the kick, on to both hands.
        [2.56, 0.48, 0, 0.15, 0, 5.98, 0.2],
        [2.72, 0.32, 0, 0.145, 0, 5.74, 0.24],
        [2.95, 0.24, 0, 0.145, 0, 5.74, 0.4],
        [3.15, 0.24, 0, 0.25, 0, 5.98, 0.6, 0, 0.1],
        [3.32, 0.29, 0, 0.42, 0, 6.34, 0.6],
        [3.55, 0.41, 0, 0.6, 0, 6.6, 0.48],
        [3.8, 0.45, 0, 0.76, 0, 6.5, 0.34],
        [4.12, 0.37, 0, 0.9, 0, 6.35, 0.18],
        [4.5, 0.3, 0, 0.92, 0, whole, 0.12],
      ]),
    ),
    boots: [
      stand([
        [-9, -9, -0.85, 0, 0, 0.175, 0.158],
        [-2.0, -1.82, -0.85, 0, 0, 0.17, 0.02],
        [0.0, 0.24, 0.52, 0, 0, 0.52, 0.76, 0.1, -1.0, 0],
        [2.86, 3.12, 0.24, 0, 0, 0.2, 0.42, soleDepth, 0, 0.05],
        [4.16, 4.4, 0.3, 0, 0, 0.175, 0.158],
      ]),
      stand([
        [-9, -9, -0.85, 0, 0, -0.175, -0.158],
        [-1.9, -1.74, -0.85, 0, 0, -0.17, 0.0],
        [0.0, 0.26, 0.52, 0, 0, -0.52, 0.76, 0.1, -1.0, 0],
        [2.94, 3.2, 0.24, 0, 0, -0.2, 0.42, soleDepth, 0, 0.05],
        [3.82, 4.08, 0.3, 0, 0, -0.175, -0.158],
      ]),
    ],
    loose: [1, -1].map((d) =>
      track([
        [-1.62, 0, d * 0.18, -0.84, 0, 0.4, d * 0.3, 0, 1],
        [-1.5, 1, d * 0.22, -0.84, -0.1, 0.8, d * 0.3, 0, 1],
        [-1.36, 1, d * 0.4, -0.66, 0.1, 0.6, d * 0.7, 0, 1],
        [-1.2, 1, d * 0.5, -0.46, 0.36, 0.4, d * 0.9, 0, 1],
        [-1.02, 1, d * 0.38, -0.26, 0.68, 0.3, d * 0.8, 0, 1],
        [-0.84, 1, d * 0.3, -0.4, 0.71, 0.4, d * 0.6, 0, 1],
        [-0.7, 1, d * 0.28, -0.35, 0.76, 0.4, d * 0.6, 0, 1],
        [-0.56, 1, d * 0.28, -0.22, 0.82, 0.3, d * 0.6, 0.1, 1],
        [-0.44, 1, d * 0.28, -0.07, 0.85, 0.2, d * 0.6, 0.2, 1],
        [-0.34, 1, d * 0.29, 0.06, 0.85, 0.2, d * 0.6, 0.2, 1],
        [-0.22, 1, d * 0.32, 0.04, 0.86, 0.2, d * 0.7, 0.2, 1],
        [-0.1, 1, d * 0.38, -0.16, 0.84, 0.2, d * 0.8, 0.2, 1],
        [0, 1, d * 0.42, -0.42, 0.72, 0.2, d * 0.8, 0.2, 1],
        [0.1, 1, d * 0.44, -0.66, 0.46, 0.2, d * 0.8, 0.3, 1],
        [0.24, 0, d * 0.44, -0.72, 0.3, 0.2, d * 0.8, 0.4, 1],
      ]),
    ),
    hands: [1, -1].map((d) =>
      track([
        d > 0 ? [-2.07, 0.185, 0.38, 0.44] : [-2.07, -0.186, 0.495, 0.27],
        [-1.78, d * 0.24, 0.3, 0.44],
        [-1.6, d * 0.18, 0.18, 0.54],
        [-1.2, d * 0.18, 0.05, 0.5],
        [-0.95, d * 0.24, 0.6, 0.42],
        [-0.8, d * 0.26, 0.62, 0.36],
        [-0.3, d * 0.24, 0.46, 0.34],
        [0.1, d * 0.24, 0.4, 0.36],
        [0.5, d * 0.24, 0.34, 0.46],
        [2.44, d * 0.24, 0.34, 0.46],
        [2.56, d * 0.5, 0.42, 0.34],
        [2.69, d * 0.5, 0.24, 0],
        [2.86, d * 0.37, 0.06, -0.3],
        [2.98, d * 0.37, 0.06, -0.3],
        [3.2, d * 0.42, 0.16, 0.14],
        [3.5, d * 0.28, 0.1, 0.4],
        d > 0 ? [4.4, 0.185, 0.38, 0.44] : [4.4, -0.186, 0.495, 0.27],
      ]),
    ),
  },
  receiver: {
    root: pieces(
      from([
        [-2.07, 0.85, 0, 0.925, 0, 0, 0.1, -0.15],
        [-1.87, 0.7, 0, 0.9, 0, 0.2, 0.26],
        [-1.64, 0.4, 0, 0.85, 0, 0.7, 0.4, 0, 0.1],
        [-1.43, 0.14, 0, 0.8, 0, 1.05, 0.44, 0, 0.1],
        [-1.26, 0.03, 0, 0.8, 0, 1.2, 0.42, 0, 0.15],
        [-1.1, 0, 0, 0.8, 0, 1.2, 0.4, 0, 0.15],
        [-0.98, 0, 0, 0.765, 0, 1.22, 0.4, 0, 0.15],
        [-0.84, 0, 0, 0.77, 0, 1.1, 0.38, 0, 0.1],
        [-0.7, 0.01, 0, 0.71, 0, 0.85, 0.35],
        [-0.56, 0.04, 0, 0.6, 0, 0.5, 0.35],
        [-0.44, 0.09, 0, 0.53, 0, 0.12, 0.34],
        [-0.34, 0.14, 0, 0.53, 0, -0.22, 0.34],
        [-0.22, 0.23, 0, 0.53, 0, -0.7, 0.36, 0, 0.2],
        [-0.1, 0.38, 0, 0.47, 0, -1.35, 0.38, 0, 0.3],
        [0, 0.52, 0, 0.4, 0, -1.95, 0.4, 0, 0.35],
      ]),
      from([
        [0, 0.52, 0, 0.4, 0, -1.95, 0.4, 0, 0.35],
        [0.12, 0.6, 0, 0.4, 0, -2.08, 0.4, 0, 0.35],
        // Rolled up on the shoulders: the back curls so that they stay flat.
        [0.35, 0.72, 0, 0.36, 0, -2.27, 0.5, 0, 0.8],
        [0.6, 0.78, 0, 0.33, 0, -2.42, 0.57, 0, 1.2],
        [0.85, 0.79, 0, 0.33, 0, -2.44, 0.58, 0, 1.25],
        [2.3, 0.79, 0, 0.33, 0, -2.44, 0.58, 0, 1.25],
        // Load, kick up and out, and let the legs carry the hips over.
        [2.42, 0.8, 0, 0.32, 0, -2.36, 0.62, 0, 1.1],
        [2.53, 0.84, 0, 0.46, 0, -2.46, 0.42, 0, 0.8],
        [2.66, 0.88, 0, 0.56, 0, -2.68, 0.5, 0, 0.5],
        [2.8, 0.97, 0, 0.65, 0, -3.12, 0.75, 0, 0.6],
        [2.9, 1.13, 0, 0.73, 0, -3.56, 0.95, 0, 0.7],
        [3, 1.43, 0, 0.77, 0, -4.1, 1, 0, 0.7],
        [3.08, 1.62, 0, 0.7, 0, -4.5, 0.98, 0, 0.6],
        [3.18, 1.72, 0, 0.56, 0, -4.92, 0.86, 0, 0.4],
        [3.32, 1.77, 0, 0.5, 0, -5.38, 0.6, 0, 0.25],
        [3.52, 1.8, 0, 0.48, 0, -5.82, 0.42, 0, 0.1],
        [3.78, 1.78, 0, 0.55, 0, -6.1, 0.34, 0, 0.1],
        [4.12, 1.76, 0, 0.82, 0, -6.22, 0.32],
        [4.5, 1.75, 0, 0.915, 0, -whole, 0.24],
      ]),
    ),
    boots: [
      stand([
        [-9, -9, 0.85, 0, 0, 0.175, 0.158],
        [-1.9, -1.68, 0.38, 0, 0, 0.17, 0.12],
        [-1.4, -1.2, 0, 0, 0, 0.2, 0.26],
        [2.8, 3.16, 1.73, 0, 0, 0.16, -0.42, 0.16, 1.42, 0],
        [3.62, 3.9, 1.75, 0, 0, 0.19, 0.24, soleDepth, 0, 0.05, 0.22],
      ]),
      stand([
        [-9, -9, 0.85, 0, 0, -0.175, -0.158],
        [-2.06, -1.88, 0.62, 0, 0, -0.17, 0.12],
        [-1.66, -1.44, 0.14, 0, 0, -0.18, 0.12],
        [-1.18, -1.02, 0, 0, 0, -0.22, 0.02],
        [2.8, 3.16, 1.73, 0, 0, -0.16, -0.42, 0.16, 1.42, 0],
        [3.98, 4.22, 1.75, 0, 0, -0.18, -0.16, soleDepth, 0, 0.05],
      ]),
    ],
    loose: [1, -1].map((d) =>
      track([
        [-0.3, 0, d * 0.18, -0.5, 0.02, 0.4, d * 0.3, 0, 1],
        [-0.16, 1, d * 0.18, -0.5, 0.12, 0.5, d * 0.3, 0, 1],
        [-0.06, 1, d * 0.18, -0.46, 0.44, 0.5, d * 0.3, 0, 1],
        [0.04, 1, d * 0.18, -0.3, 0.68, 0.4, d * 0.3, 0, 1],
        [0.2, 1, d * 0.2, -0.08, 0.8, 0.3, d * 0.3, 0.1, 1],
        [0.45, 1, d * 0.22, 0.14, 0.84, 0.2, d * 0.3, 0.2, 1],
        [0.75, 1, d * 0.23, 0.28, 0.81, 0.2, d * 0.3, 0.3, 1],
        [2.3, 1, d * 0.23, 0.28, 0.81, 0.2, d * 0.3, 0.3, 1],
        [2.42, 1, d * 0.19, 0.12, 0.6, 0.2, d * 0.3, 0.4, 1],
        [2.54, 1, d * 0.22, -0.42, 0.78, 0.4, d * 0.3, 0.2, 1],
        [2.68, 1, d * 0.2, -0.02, 0.78, 0.4, d * 0.3, 0.6, 1],
        [2.82, 1, d * 0.17, 0.12, 0.62, 0.5, d * 0.3, 1, 0.6],
        [2.94, 1, d * 0.16, 0.1, 0.58, 0.6, d * 0.3, 1, 0.5],
        [3.06, 1, d * 0.16, -0.14, 0.62, 0.6, d * 0.3, 0.8, 0.6],
        [3.16, 1, d * 0.16, -0.36, 0.5, 0.6, d * 0.3, 0.5, 0.8],
        [3.24, 0, d * 0.16, -0.4, 0.46, 0.6, d * 0.3, 0.3, 0.9],
      ]),
    ),
    hands: [1, -1].map((d) =>
      track([
        d > 0 ? [-2.07, 0.185, 0.38, 0.44] : [-2.07, -0.186, 0.495, 0.27],
        [-1.7, d * 0.26, 0.44, 0.48],
        [-1.2, d * 0.28, 0.5, 0.48],
        [-0.3, d * 0.3, 0.4, 0.4],
        // Up past the head before the legs come down either side of them.
        [-0.12, d * 0.34, 0.56, 0.4],
        [0.02, d * 0.31, 0.74, 0.34],
        [0.18, d * 0.31, 0.85, 0.28],
        [0.56, d * 0.32, 0.9, 0.25],
        [2.4, d * 0.32, 0.9, 0.25],
        // Off the canvas with the kick and in to the chest while the hips go
        // over, then palms down beside the head as the knees come under.
        [2.5, d * 0.44, 0.72, 0.44],
        [2.62, d * 0.36, 0.46, 0.5],
        [2.78, d * 0.3, 0.38, 0.5],
        [2.9, d * 0.3, 0.46, 0.46],
        [3.02, d * 0.32, 0.58, 0.5],
        [3.2, d * 0.32, 0.46, 0.56],
        [3.5, d * 0.27, 0.44, 0.46],
        [3.8, d * 0.24, 0.32, 0.36],
        d > 0 ? [4.4, 0.185, 0.38, 0.44] : [4.4, -0.186, 0.495, 0.27],
      ]),
    ),
  },
};

export function flipPose(p, beat, lead, u, scale) {
  const t = flipClock(beat, u);
  const role = lead ? sunset.lead : sunset.receiver;
  const [x, z, ...rest] = role.root(t);
  const sign = lead ? 1 : -1;
  Object.assign(p, Object.fromEntries(names.map((name, i) => [name, rest[i] ?? 0])));
  Object.assign(p, { x: sign * x, z: sign * z });
  plantBoots(p, role.boots, t, sign, scale);
  looseLegs(p, role.loose, t);
  if (lead) {
    // Seated, the knees point up. Forward would run straight down the shins.
    const seat = span(t, 0.02, 0.24, 3.1, 3.5);
    // Leaning back on the hands, the elbows point behind.
    const prop = span(t, 2.5, 2.62, 3.2, 3.5);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.knees[i].lerp(v(d * 0.7, 1, 0.5), seat);
      p.elbows[i].lerp(v(d * 0.7, 0.1, -0.9), prop);
    }
  } else {
    // Arms out for the vault, on the canvas and through the roll: the elbows
    // stay wide. They trail behind while the hands have hold of the legs.
    const wide = span(t, -1.95, -1.6, 3.25, 3.6);
    const held = span(t, -1.5, -1.1, -0.2, 0.1);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.elbows[i].lerp(v(d * mix(1.3, 0.6, held), mix(-0.2, 0, held), mix(0.05, -0.8, held)), wide);
      // Pinned, they lie close to the head, inside the legs that hold them.
      p.elbows[i].lerp(v(d * 0.4, 0.2, -0.6), span(t, -0.16, 0.1, 2.36, 2.56));
      // Turned over on the way down, so the palm is flat before it lands.
      p.roll[i] = 1.3 * span(t, 2.62, 2.88, 3.15, 3.5);
    }
  }
  // Nobody lies still under a count: one leans on, the other works to sit up.
  const strain = span(t, 0.8, 1.3, 2, 2.3) * Math.sin((t - 0.8) * 5.4);
  p.pitch += strain * (lead ? 0.03 : 0.045);
  if (!lead) for (const i of [0, 1]) p.feet[i].y += strain * (i ? 0.05 : -0.03);

  const base = turnBack(p);
  const take = smooth(t, clock.start, clock.start + 0.2);
  for (const i of [0, 1]) p.hands[i].lerp(v(...role.hands[i](t)).applyQuaternion(base), take);
  return beat.variant < 0 ? flip(p) : p;
}

// How firmly the keyframes keep the pair where they are.
export const flipHold = (beat, u) => span(flipClock(beat, u), -1.7, -1.5, 2.9, 3.3);

// The skin that meets the canvas on the way over, in the bind pose of each
// body: the shoulder blades and the nape, then up over the back of the skull.
const rests = [
  [
    [2, 0.03, 0.527, -0.08],
    [3, 0, 0.71, -0.026],
    [4, 0, 0.748, -0.047],
    [4, 0, 0.822, -0.041],
    [4, 0, 0.861, 0],
    [4, 0, 0.872, 0.08],
    [4, 0, 0.853, 0.148],
  ],
  [
    [2, 0.026, 0.58, -0.109],
    [3, 0, 0.77, -0.046],
    [4, 0, 0.8, -0.074],
    [4, 0, 0.885, -0.085],
    [4, 0, 0.932, -0.046],
    [4, 0, 0.953, 0.031],
    [4, 0, 0.936, 0.104],
  ],
];

// The keyframes were set on two full-size rigs. Keep the attacker's front on
// the opponent's back while they go over together, whatever the two builds.
// Once the attacker is down, the canvas will not give, so the other one rides
// higher instead.
function fit(lead, receiver, front, t) {
  // The weight is on the shoulders for the count, so they are what lies on the
  // canvas. Nobody goes over with the back of the head under it either.
  const lowest = Math.min(...rests[receiver.build].map(([j, ...at]) => receiver.height(j, at)));
  const pinned = span(t, 0.2, 0.55, 2.36, 2.5);
  const roll = span(t, 0.05, 0.4, 3.1, 3.3) * Math.max(0, 0.012 - lowest);
  const settle = mix(roll, 0.012 - lowest, pinned);
  if (settle) receiver.move(up.clone().multiplyScalar(settle));
  const joined = span(t, -1.12, -0.9, 0.05, 0.4);
  if (!joined) return;
  const need = 0.115 * (lead.scale.x + receiver.scale.x) + 0.02;
  let short = 0;
  for (const [from, to, share] of [
    ["origin", "waist", 0],
    ["origin", "waist", 1],
    ["waist", "neck", 0.45],
  ]) {
    const point = lead[from].clone().lerp(lead[to], share);
    const axis = receiver.neck.clone().sub(receiver.origin);
    const along = Math.max(0, Math.min(1, point.clone().sub(receiver.origin).dot(axis) / axis.lengthSq()));
    const gap = point.sub(receiver.origin.clone().addScaledVector(axis, along)).dot(front);
    short = Math.max(short, need + gap);
  }
  const down = smooth(t, -0.34, -0.12);
  lead.move(front.clone().multiplyScalar(-short * joined * (1 - down)));
  receiver.move(front.clone().multiplyScalar(short * joined * down));
}

export function flipContact(lead, receiver, beat, u) {
  const mirrored = beat.variant < 0;
  const t = flipClock(beat, u);
  fit(lead, receiver, view(receiver, mirrored).front, t);
  const a = view(lead, mirrored),
    b = view(receiver, mirrored);
  // Folded up, the arms lie overhead on the backs of the hands.
  b.actor.p.pinRest = span(t, 0, 0.3, 2.62, 2.75);
  const { origin, waist, neck } = b.actor;
  const girth = b.actor.scale.x;
  // Both hands on the back for the vault. They slide down it as the body
  // goes over, then close round the waist from behind.
  const vault = span(t, -1.68, -1.52, -1.1, -0.92);
  const lock = span(t, -0.9, -0.62, 0.16, 0.42);
  const hug = span(t, 0.22, 0.6, 2.34, 2.58);
  for (const i of [0, 1]) {
    const d = i ? 1 : -1;
    if (vault) {
      const centre = waist.clone().lerp(neck, mix(0.72, 0.2, smooth(t, -1.5, -1.05)));
      const palm = centre
        .clone()
        .addScaledVector(b.front, -0.1 - 0.05 * girth)
        .addScaledVector(b.across, d * 0.12);
      a.grip(i, palm, centre, 0.12, vault);
    }
    if (lock) {
      const centre = origin.clone().lerp(waist, 0.95);
      // Out round the flanks on the way in.
      const round = 1 - smooth(t, -0.74, -0.52);
      const palm = centre
        .clone()
        .addScaledVector(b.front, mix(0.1 * girth, 0, round))
        .addScaledVector(b.across, d * mix(0.17 * girth, 0.2 * girth + 0.06, round));
      a.grip(i, palm, centre, 0.15, lock);
      a.elbow(i, [-d * 1.1, 0.2, 0.4], lock);
    }
    if (hug) {
      // Out past the hips, then both palms down on the backs of the thighs to
      // lean the weight on them. There is no room for an arm between the
      // thighs and the chest they are folded on to.
      const thigh = b.thigh(1 - i, 0.56);
      const line = b
        .thigh(1 - i, 1)
        .sub(thigh)
        .normalize();
      const quad = b.spine.clone().addScaledVector(line, -b.spine.dot(line)).normalize();
      const open = 1 - span(t, 0.4, 0.7, 2.3, 2.5);
      const palm = thigh
        .clone()
        .addScaledVector(quad, -0.13 - 0.04 * (girth - 1))
        .addScaledVector(b.across, d * mix(0.02, 0.17, open));
      a.grip(i, palm, thigh, 0.085, hug);
      a.elbow(i, [-d, -0.4, -0.2], hug);
      a.curl(i, 0.25, hug);
    }
    // The opponent grabs the legs that come over the shoulders.
    const leg = span(t, -1.04, -0.64, -0.3, -0.02);
    if (leg) {
      const thigh = a.thigh(1 - i, 0.9);
      const palm = thigh
        .clone()
        .addScaledVector(a.across, d * 0.13)
        .addScaledVector(b.front, 0.05);
      b.grip(i, palm, thigh, 0.08, leg);
      b.curl(i, 0.5, leg);
    }
  }
}
