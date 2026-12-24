// A fight at ringside. The attacker clotheslines the opponent over the near
// ropes, follows them out, throws them back into the barricade, chops them
// there and rolls them back in before the referee's count is up.
//
// The keyframes run on a script in seconds. RingsideMatch books the script's
// cues and holds (`beat.knots`), so the sounds, the count and the captions sit
// on the same clock as the bodies. Every pose is a function of that clock: a
// seek, a replay or slow motion rebuilds the same frame.
//
// Everything is written for one side of the ring, in metres: X runs out from
// the centre through the middle of the near ropes, Z along those ropes to the
// near corner post. The attacker from the other corner plays the mirror image
// over the other near ropes. It is written for the smallest ring; in a bigger one
// the whole script is moved out with the ropes.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { soleDepth } from "./ringside-boots.mjs";
import { through, parted, ropes } from "./ringside-corner.mjs";
import { flip, looseLegs, mix, pieces, smooth, span, track, turnBack, view } from "./ringside-slams.mjs";
import { clearance, floorPlan, wall } from "./hall-plan.mjs";
import { ring } from "./ring-plan.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const up = v(0, 1, 0);
const { PI } = Math;

export const isOutside = (beat) => beat?.key === "outside";

// Heights above the canvas. The mats round the ring are 25 mm thick.
export const ground = { mat: -0.995, floor: -1.02 };
const line = 2.44,
  apron = 2.66,
  mats = 4.11;
// The barricade stands where the show has it, here in the script's own metres.
// The script is written for the usual space, so `beyond` is how much further
// from the ring it is than that.
export const barricade = {
  top: -0.078,
  get x() {
    return floorPlan.wall - ring.grow;
  },
};
const beyond = () => barricade.x - wall;
// How far each of them is carried along by it: all the way out for the throw
// and the chops, both together on the way back, and not at all by the ring.
const back = (t) => 1 - smooth(t, 11.5, 12.8);
const carried = {
  lead: (t) => smooth(t, 7.95, 9.2) * back(t),
  opponent: (t) => smooth(t, 7.86, 8.72) * back(t),
};
// A root path with that added.
const further = (root, share, extra) =>
  extra
    ? (t) => {
        const [x, ...rest] = root(t);
        return [x + extra * share(t), ...rest];
      }
    : root;
const under = (x) => {
  if (x > apron + 0.1) return mix(ground.mat, ground.floor, smooth(x, mats - 0.03, mats + 0.03));
  return ground.mat * smooth(x, apron - 0.02, apron + 0.1);
};

// Seconds of the script at this point of the exchange.
export function outsideClock(beat, u) {
  const s = u * beat.length,
    { knots } = beat;
  let k = 1;
  while (k < knots.length - 1 && s > knots[k][0]) k++;
  const [a, from] = knots[k - 1],
    [b, to] = knots[k];
  return from + ((to - from) * (s - a)) / (b - a || 1);
}

// --- placing ---------------------------------------------------------------
// The heading, in the ring, of straight out over those ropes.
const outward = (offense) => (offense ? (-3 * PI) / 4 : -PI / 4);
export function toRing(offense, x, z) {
  const a = outward(offense),
    out = x + ring.grow,
    across = offense ? -z : z;
  return { x: Math.cos(a) * out + Math.sin(a) * across, z: Math.cos(a) * across - Math.sin(a) * out };
}
const distanceOut = (offense, x, z) => {
  const a = outward(offense);
  return Math.cos(a) * x - Math.sin(a) * z - ring.grow;
};
const point = (offense, x, y, z) => {
  const at = toRing(offense, x, z);
  return v(at.x, y, at.z);
};

// From the script's frame to this wrestler's own corner frame.
function settle(p, side, offense, scale) {
  if (offense) {
    flip(p);
    if (p.grips) {
      p.grips.length = 2;
      p.grips.reverse();
      for (const grip of p.grips) if (grip) grip.center.x *= -1;
    }
  }
  const a = outward(offense),
    s = side ? -1 : 1;
  const { z } = p,
    x = p.x + ring.grow;
  p.x = s * (Math.cos(a) * x + Math.sin(a) * z);
  p.z = s * (Math.cos(a) * z - Math.sin(a) * x);
  p.yaw += a + (side ? PI : 0);
  return p;
}

// What is under each hand and boot: the canvas, the mats or the bare floor.
export function outsideFloor(p, side, offense, scale) {
  const s = side ? -1 : 1;
  const at = (across, ahead) => {
    const heading = p.yaw + (s * PI) / 2,
      left = across * scale.x;
    const x = s * p.x + left * Math.cos(heading) + ahead * Math.sin(heading),
      z = s * p.z - left * Math.sin(heading) + ahead * Math.cos(heading);
    return under(distanceOut(offense, x, z)) / scale.y;
  };
  p.floor = at(0, 0);
  p.canvasFloor = at;
}

// --- steps -----------------------------------------------------------------
// Boots: [lift, land, X, Z, heading, left, forward, support height, ankle
// height above it, sole angle, hop, sweep].
const mat = ground.mat;
const ahead = (yaw, x, z, forward, left) => ({
  x: x + Math.cos(yaw) * forward - Math.sin(yaw) * left,
  z: z - Math.sin(yaw) * forward - Math.cos(yaw) * left,
  yaw,
});

// Alternate steps along a root path. A boot comes down where the body will be
// halfway through the time it stands there.
function steps(
  root,
  from,
  to,
  count,
  { first = 0, wide = 0.165, forward = 0, level = mat, hop = 0.07 } = {},
) {
  const rows = [[], []],
    each = (to - from) / count;
  for (let k = 0; k < count; k++) {
    const i = (k + first) % 2,
      lift = from + k * each;
    const [x, z, , yaw] = root(Math.min(to, lift + 1.75 * each));
    const lead = k >= count - 2 ? (i ? -0.12 : 0.12) : 0;
    rows[i].push([
      lift,
      lift + 0.94 * each,
      x,
      z,
      yaw,
      i ? -wide : wide,
      forward + lead,
      level,
      soleDepth,
      0,
      hop,
    ]);
  }
  return rows;
}

function spot(row, scale) {
  const [, , x, z, yaw, left, forward, level = 0, ankle = soleDepth, sole = 0] = row;
  if (typeof x === "function") return x(scale);
  return { ...ahead(yaw, x, z, forward, left * scale.x), height: level / scale.y + ankle, sole };
}

function plant(p, boots, t, scale) {
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  for (const i of [0, 1]) {
    const rows = boots[i];
    let k = 0;
    while (k < rows.length - 1 && t >= rows[k + 1][0]) k++;
    const [lift, land] = rows[k];
    const w = k ? smooth(t, lift, land) : 1,
      r = k ? Math.min(1, (t - lift) / (land - lift)) : 1;
    const a = spot(rows[Math.max(0, k - 1)], scale),
      b = spot(rows[k], scale);
    const air = r > 0 && r < 1 ? Math.sin(PI * r) ** 2 : 0;
    const hop = rows[k][10] ?? 0.07,
      wide = (rows[k][11] ?? 0) * air * (i ? -1 : 1);
    const dx = mix(a.x, b.x, w) - p.x - wide * s,
      dz = mix(a.z, b.z, w) - p.z - wide * c;
    const heading = a.yaw + w * Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    const angle = heading - p.yaw;
    p.feet[i].set(
      (-s * dx - c * dz) / scale.x,
      mix(a.height, b.height, w) + hop * air - p.y,
      c * dx - s * dz,
    );
    p.toe[i] = (i ? -0.14 : 0.14) + Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle));
    const tilt = Math.atan2(Math.sin(p.pitch), Math.cos(p.pitch));
    const roll = hop ? 0.3 * air * Math.cos(PI * r) : 0;
    p.shoe[i] = mix(a.sole, b.sole, w) + roll - tilt;
  }
}

// --- back in under the bottom rope -----------------------------------------
// Belly on the apron, a slide inside, then up on to the knees and the feet.
// `slide` and `rise` are the seconds each part takes.
const prone = PI / 2;
function climb(t0, x, z, start, slide, rise) {
  const a = (r) => t0 + r * slide,
    b = (r) => t0 + slide + r * rise,
    far = (r) => mix(start, x, r);
  const pairs = (rows) => [1, -1].map(rows);
  return {
    root: [
      [a(0.14), far(0.04), z, -0.08, PI, 0.46, 0.42, 0, 0.05],
      [a(0.3), far(0.18), z, 0.05, PI, 1.02, 0.34, 0, -0.2],
      [a(0.44), far(0.4), z, 0.17, PI, 1.4, 0.1, 0, -0.3],
      [a(0.62), far(0.68), z, 0.155, PI, prone - 0.02, -0.04, 0, -0.2],
      [a(0.8), far(0.9), z, 0.145, PI, prone, -0.02, 0, -0.1],
      [a(1), x, z, 0.14, PI, prone, 0, 0, -0.12],
      [b(0.1), x, z, 0.142, PI, prone, 0, 0, -0.3],
      [b(0.26), x + 0.13, z, 0.36, PI, prone - 0.12, 0.2, 0, -0.15],
      [b(0.4), x + 0.25, z, 0.5, PI, prone - 0.12, 0.3, 0, 0.1],
      [b(0.58), x + 0.34, z, 0.53, PI, 0.72, 0.4, 0, 0.1],
      [b(0.74), x + 0.38, z, 0.6, PI, 0.26, 0.4, 0, 0.1],
      [b(0.9), x + 0.36, z, 0.84, PI, 0.08, 0.32],
      [b(1), x + 0.34, z, 0.91, PI, 0, 0.22],
    ],
    level: [
      [a(0.1), mat],
      [a(0.44), 0],
    ],
    boots: pairs((d) => {
      const first = d > 0;
      return [
        // Off the floor, up behind and on to the toes inside.
        [a(0.5), a(0.8), x, z, PI, d * 0.15, -0.916, 0, 0.185, 1.42, 0],
        [
          b(first ? 0.14 : 0.19),
          b(first ? 0.33 : 0.37),
          x + 0.25,
          z,
          PI,
          d * 0.165,
          -0.42,
          0,
          0.16,
          1.42,
          0.02,
        ],
        first
          ? [b(0.48), b(0.7), x + 0.36, z, PI, 0.19, 0.24, 0, soleDepth, 0, 0.05, 0.26]
          : [b(0.76), b(0.94), x + 0.35, z, PI, -0.18, -0.16, 0, soleDepth, 0, 0.05],
      ];
    }),
    loose: pairs((d) => [
      [a(0.1), 0, d * 0.16, -0.86, -0.06, 0.2, d * 0.2, 0, 1],
      [a(0.48), 1, d * 0.17, -0.87, -0.17, 0.6, d * 0.2, 0, 1],
      [a(0.62), 1, d * 0.17, -0.88, -0.14, 0.7, d * 0.2, 0, 1],
      [a(0.8), 1, d * 0.16, -0.9, -0.07, 0.5, d * 0.2, 0, 1],
      [a(1), 0, d * 0.15, -0.916, -0.045, 0, d * 0.15, 0, 1],
    ]),
    hands: pairs((d) => [
      [a(0.1), d * 0.3, 0.52, 0.42],
      [a(0.28), d * 0.34, 0.66, 0.2],
      [a(0.44), d * 0.32, 0.82, 0.1],
      [a(0.62), d * 0.36, 0.74, 0.09],
      [a(0.8), d * 0.4, 0.62, 0.075],
      [a(1), d * 0.38, 0.52, 0.065],
      [b(0.1), d * 0.35, 0.49, 0.1],
      [b(0.2), d * 0.32, 0.48, 0.23],
      [b(0.27), d * 0.3, 0.48, 0.34],
      [b(0.4), d * 0.27, 0.44, 0.46],
      [b(0.56), d * 0.25, 0.4, 0.46],
      [b(0.76), d * 0.24, 0.24, 0.36],
      d > 0 ? [b(1), 0.185, 0.38, 0.44] : [b(1), -0.186, 0.495, 0.27],
    ]),
  };
}

// --- the attacker ----------------------------------------------------------
// Out through the ropes, on the steps the tag partners use.
const exit = { start: 4, length: 1, until: 4.93, along: 0.75 };
const exitPhase = (t) => 1 - (t - exit.start) / exit.length;
function crossing(stance, scale, t) {
  const p = through(-1, stance(), 1, scale, exitPhase(t), exit.along);
  // Those steps are written for the far ropes. Turn them to these.
  const { x, z } = p,
    r = Math.SQRT1_2;
  p.x = r * (z - x) - ring.grow;
  p.z = -r * (x + z);
  p.yaw += (3 * PI) / 4 - 2 * PI;
  return p;
}
// Where a boot stands at that moment of the crossing.
let still;
const standing = (t, i) => (scale) => {
  const p = crossing(still, scale, t);
  const f = p.feet[i],
    s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  return {
    x: p.x - s * f.x * scale.x + c * f.z,
    z: p.z - c * f.x * scale.x - s * f.z,
    yaw: p.yaw + p.toe[i] - (i ? -0.14 : 0.14),
    height: p.y + f.y,
    sole: 0,
  };
};

const leadIn = climb(13.24, 1.4, 0.76, 3.26, 0.8, 1.06);
const leadBelow = [
  [5.66, 3.23, -0.68, -0.18, -0.42, 0.08, 0.26],
  [5.78, 3.24, -0.66, -0.34, -0.38, 0.28, 0.5, 0, 0.1],
  [6.02, 3.22, -0.56, -0.16, -0.36, 0.1, 0.28],
  [6.3, 3.12, -0.42, -0.1, -0.4, 0.06, 0.24, 0, 0.2],
  [6.55, 3.07, -0.36, -0.22, -0.42, 0.4, 0.66, 0, 0.1],
  [6.75, 3.03, -0.34, -0.27, -0.42, 0.42, 0.64, 0, 0],
  [7, 3, -0.3, -0.23, -0.38, 0.28, 0.48, 0, 0],
  [7.3, 2.98, -0.22, -0.15, -0.3, 0.1, 0.24],
  [7.55, 2.97, -0.14, -0.1, -0.2, 0.02, 0.1, -0.2],
  [7.72, 2.97, -0.1, -0.13, -0.14, -0.02, 0.04, -0.3],
  [7.88, 3.1, -0.06, -0.14, -0.1, 0.1, 0.16, 0.1],
  [8.02, 3.2, -0.05, -0.15, -0.08, 0.14, 0.24, 0.15],
  [8.25, 3.46, -0.05, -0.12, -0.06, 0.06, 0.18],
  [8.7, 4.3, -0.05, -0.09, -0.04, 0.02, 0.14],
  [9.1, 5.1, -0.05, -0.09, 0, 0, 0.12],
  [9.35, 5.3, -0.05, -0.1, 0, 0, 0.1, -0.2],
  // The chops: load on the back leg, then the whole trunk turns through.
  [9.58, 5.26, -0.05, -0.1, 0, -0.06, -0.02, -0.62, -0.05],
  [9.75, 5.38, -0.05, -0.15, 0, 0.08, 0.2, 0.34, 0.1],
  [9.86, 5.4, -0.05, -0.16, 0, 0.1, 0.24, 0.46, 0.1],
  [10.12, 5.32, -0.05, -0.1, 0, 0.02, 0.12, 0],
  [10.42, 5.25, -0.05, -0.09, 0, -0.08, -0.05, -0.68, -0.08],
  [10.6, 5.39, -0.05, -0.16, 0, 0.1, 0.24, 0.36, 0.1],
  [10.72, 5.41, -0.05, -0.17, 0, 0.12, 0.28, 0.5, 0.1],
  // Round to one side, facing them all the way, to steer from behind.
  [10.95, 5.28, 0.02, -0.1, 0.05, 0.02, 0.12, 0.05],
  [11.15, 5.2, 0.26, -0.1, 0.4, 0.02, 0.12],
  [11.4, 5.3, 0.6, -0.1, 1.25, 0.03, 0.16],
  [11.65, 5.48, 0.72, -0.1, 2.3, 0.04, 0.18, 0.1, 0.1],
  [11.9, 5.36, 0.66, -0.1, PI, 0.06, 0.2, 0, 0.1, 0.2],
  [12.2, 4.78, 0.58, -0.09, PI, 0.08, 0.2, -0.1, 0.1, 0.2],
  [12.62, 3.92, 0.54, -0.1, PI, 0.08, 0.24, -0.1, 0.1, 0.2],
  [12.86, 3.6, 0.52, -0.13, PI, 0.16, 0.34, -0.1, 0.1, 0.2],
  [13.02, 3.42, 0.58, -0.14, PI, 0.24, 0.4, 0.1, 0.1, 0.2],
  [13.24, 3.33, 0.72, -0.12, PI, 0.16, 0.34],
  ...leadIn.root,
];
const leadRoot = pieces(
  [
    [0, -0.6, -0.12, 0.92, 0, 0, 0.12, -0.15],
    [1, -0.6, -0.12, 0.9, 0, 0, 0.17, -0.15],
    [1.2, -0.44, -0.12, 0.885, 0, 0.02, 0.26, -0.1],
    [1.5, 0.34, -0.17, 0.9, 0, 0.05, 0.2, -0.2],
    [1.75, 1.14, -0.21, 0.905, 0, 0.04, 0.1, -0.5],
    [1.95, 1.68, -0.24, 0.915, 0, 0.03, 0.1, 0.1],
    [2.1, 1.84, -0.3, 0.9, 0, 0.05, 0.2, 0.44],
    [2.3, 1.92, -0.36, 0.9, 0, 0.06, 0.24, 0.3, 0.05],
    [2.6, 1.97, -0.37, 0.905, 0, 0.08, 0.3, 0.1, 0.16],
    [2.95, 2.01, -0.36, 0.91, 0, 0.1, 0.4, 0, 0.3],
    [3.35, 2.0, -0.35, 0.91, 0, 0.1, 0.4, 0, 0.3],
    [3.6, 1.9, -0.37, 0.915, -0.75, 0.05, 0.26, 0, 0.14, -0.2],
    [3.82, 1.76, -0.44, 0.92, -1.5, 0.04, 0.18, 0, 0, -0.2],
    [4, 1.7, -0.5, 0.92, -1.89, 0.05, 0.12],
  ],
  [
    [4.93, 2.665, -0.75, 0.938, -2.6, 0.02, 0.08, 0, 0, 0.5],
    [5.08, 2.7, -0.75, 0.88, -2.2, 0.12, 0.36, 0, 0.2, 0.5],
    [5.2, 2.79, -0.74, 0.8, -1.75, 0.16, 0.46, 0, 0.3, 0.3],
    [5.32, 2.95, -0.72, 0.76, -1.25, 0.06, 0.3, 0, 0.3, 0.2],
    [5.44, 3.09, -0.7, 0.52, -0.85, 0, 0.18, 0, 0.3],
    [5.56, 3.18, -0.69, 0.14, -0.55, 0.02, 0.16, 0, 0.2],
    [5.66, 3.23, -0.68, -0.18, -0.42, 0.08, 0.26],
  ],
  leadBelow,
);
// Off a ring without ropes: up to the edge, a look at what they have done, and a
// jump down after them.
const leadOpenRoot = pieces(
  [
    [0, -0.6, -0.12, 0.92, 0, 0, 0.12, -0.15],
    [1, -0.6, -0.12, 0.9, 0, 0, 0.17, -0.15],
    [1.2, -0.44, -0.12, 0.885, 0, 0.02, 0.26, -0.1],
    [1.5, 0.34, -0.17, 0.9, 0, 0.05, 0.2, -0.2],
    [1.75, 1.14, -0.21, 0.905, 0, 0.04, 0.1, -0.5],
    [1.95, 1.68, -0.24, 0.915, 0, 0.03, 0.1, 0.1],
    [2.1, 1.82, -0.3, 0.9, 0, 0.04, 0.2, 0.44],
    [2.3, 1.86, -0.36, 0.89, 0, 0.02, 0.22, 0.3, 0.05],
    [2.6, 1.86, -0.37, 0.9, 0, 0.02, 0.2, 0.1, 0.2],
    [3.0, 1.87, -0.37, 0.915, 0, 0.02, 0.16, 0, 0.36],
    [3.5, 1.88, -0.38, 0.92, 0, 0.02, 0.14, 0, 0.36],
    [4.0, 2.02, -0.46, 0.925, -0.08, 0.04, 0.14, 0, 0.3],
    [4.4, 2.26, -0.58, 0.92, -0.18, 0.05, 0.18, 0, 0.3],
    [4.65, 2.36, -0.65, 0.9, -0.26, 0.08, 0.26, 0, 0.3],
    [4.88, 2.41, -0.68, 0.8, -0.32, 0.18, 0.44, 0, 0.2],
    [5.0, 2.49, -0.69, 0.83, -0.35, 0.16, 0.38, 0, 0.2],
    [5.1, 2.62, -0.7, 0.9, -0.37, 0.12, 0.22, 0, 0.3],
  ],
  [
    [5.1, 2.62, -0.7, 0.9, -0.37, 0.12, 0.22, 0, 0.3],
    [5.24, 2.7725, -0.695, 0.9186, -0.38, 0.05, 0.2, 0, 0.35],
    [5.38, 2.925, -0.69, 0.7446, -0.4, 0.02, 0.2, 0, 0.35],
    [5.52, 3.0775, -0.685, 0.3786, -0.41, 0.03, 0.22, 0, 0.2],
    [5.66, 3.23, -0.68, -0.18, -0.42, 0.08, 0.26],
  ],
  leadBelow,
);
const receiverIn = climb(12.84, 1.2, -0.2, 3.24, 0.8, 1.44);
const receiverDown = [
  [3.58, 3.86, 0.25, -0.848, PI, -7.74, 0.05, 0, 0.42],
  [3.63, 3.86, 0.25, -0.86, PI, -7.83, 0, 0, 0.3],
  [3.74, 3.86, 0.25, -0.835, PI, -7.81, 0.06, 0, 0.05],
  [3.9, 3.86, 0.25, -0.848, PI, -7.84, 0.02, 0.05, 0, 0.1],
  [4.6, 3.86, 0.25, -0.848, PI, -7.83, 0.04, 0.12, 0, 0.3],
  [5.5, 3.86, 0.25, -0.848, PI, -7.82, 0.06, 0.05, 0.05, 0.1],
  [5.9, 3.85, 0.25, -0.846, PI, -7.55, 0.34, 0, 0.25],
  [6.3, 3.83, 0.25, -0.842, PI, -6.95, 0.62, 0, 0.3],
  [6.62, 3.84, 0.25, -0.826, PI, -6.62, 0.76, 0, 0.3],
  [6.85, 3.83, 0.25, -0.67, PI, -6.4, 0.74, 0, 0.2],
  [7.08, 3.8, 0.25, -0.44, PI, -6.04, 0.6, 0, 0.1],
  [7.32, 3.75, 0.25, -0.24, PI, -5.98, 0.42, 0, 0.1],
  [7.55, 3.7, 0.24, -0.13, PI, -6.1, 0.34, 0, 0.1],
  [7.72, 3.67, 0.22, -0.14, PI, -6.12, 0.32, 0, 0.1],
  [7.86, 3.74, 0.2, -0.12, PI, -6.24, 0.2, 0, -0.05],
  [8.02, 4.02, 0.18, -0.1, PI, -6.36, 0.1, 0, -0.1],
  [8.25, 4.7, 0.16, -0.12, PI, -6.42, 0.14],
  [8.5, 5.5, 0.14, -0.13, PI, -6.42, 0.12],
  [8.62, 5.87, 0.13, -0.13, PI, -6.42, 0.08],
  [8.7, 6.09, 0.13, -0.12, PI, -6.42, 0],
];
const receiverBack = [
  [8.7, 6.09, 0.13, -0.12, PI, -6.42, 0],
  [8.77, 6.13, 0.13, -0.15, PI, -6.5, -0.2, 0, -0.35],
  [8.9, 6.12, 0.13, -0.24, PI, -6.4, 0, 0, 0.05],
  [9.08, 6.08, 0.13, -0.32, PI, -6.26, 0.26, 0, 0.35],
  [9.3, 6.07, 0.13, -0.33, PI, -6.24, 0.26, 0, 0.34],
  [9.6, 6.07, 0.13, -0.32, PI, -6.26, 0.2, 0, 0.2],
  [9.75, 6.07, 0.13, -0.32, PI, -6.28, 0.14, 0, 0.1],
  [9.83, 6.1, 0.13, -0.29, PI, -6.38, -0.1, 0, -0.3],
  [10.02, 6.07, 0.13, -0.35, PI, -6.22, 0.3, 0, 0.36],
  [10.3, 6.07, 0.13, -0.35, PI, -6.22, 0.28, 0, 0.32],
  [10.6, 6.07, 0.13, -0.34, PI, -6.26, 0.18, 0, 0.12],
  [10.68, 6.1, 0.13, -0.31, PI, -6.38, -0.08, 0, -0.32],
  [10.9, 6.06, 0.12, -0.38, PI, -6.18, 0.36, 0, 0.42],
  [11.2, 6.05, 0.06, -0.38, PI, -6.14, 0.42, 0, 0.42],
  [11.45, 5.98, -0.03, -0.3, PI, -5.94, 0.5, 0, 0.3],
  [11.7, 5.68, -0.12, -0.19, PI, -5.72, 0.52, 0, 0.1],
  [12.2, 4.52, -0.16, -0.16, PI, -5.68, 0.52, 0, 0.1],
  [12.62, 3.54, -0.19, -0.16, PI, -5.74, 0.5, 0, 0.1],
  [12.84, 3.28, -0.2, -0.14, PI, -5.76, 0.44, 0, 0.1],
  ...receiverIn.root.map(([t, x, z, y, yaw, pitch, ...rest]) => [t, x, z, y, yaw, pitch - 2 * PI, ...rest]),
];
const receiverRoot = pieces(
  [
    [0, 1.75, 0.25, 0.92, PI, 0, 0.12, -0.15],
    [1.15, 1.76, 0.25, 0.9, PI, 0, 0.18, -0.1],
    [1.5, 1.9, 0.25, 0.9, PI, -0.02, 0.1],
    [1.8, 2.07, 0.25, 0.91, PI, -0.05, 0.02],
    [1.95, 2.13, 0.25, 0.92, PI, -0.1, -0.02],
    [2.05, 2.21, 0.25, 0.98, PI, -0.42, -0.06, 0, -0.25],
    [2.18, 2.34, 0.25, 1.17, PI, -1.02, 0, 0, -0.1],
    [2.32, 2.45, 0.25, 1.43, PI, -1.75, 0.12, 0, 0.1],
    [2.46, 2.58, 0.25, 1.56, PI, -2.62, 0.24, 0, 0.2],
    [2.58, 2.82, 0.25, 1.5, PI, -3.4, 0.24, 0, 0.2],
    [2.7, 3.13, 0.25, 1.25, PI, -4.2, 0.24, 0, 0.1],
    [2.82, 3.37, 0.25, 0.86, PI, -4.98, 0.28],
    [2.94, 3.46, 0.25, 0.38, PI, -5.62, 0.28],
    [3.05, 3.47, 0.25, -0.1, PI, -6.04, 0.22],
  ],
  // The feet take it first, then the knees give and the back follows.
  [
    [3.05, 3.47, 0.25, -0.1, PI, -6.04, 0.22],
    [3.15, 3.5, 0.25, -0.33, PI, -5.98, 0.42, 0, 0.1],
    [3.28, 3.62, 0.25, -0.58, PI, -6.3, 0.42, 0, 0.2],
    [3.4, 3.76, 0.25, -0.8, PI, -6.78, 0.34, 0, 0.3],
    [3.48, 3.82, 0.25, -0.845, PI, -7.16, 0.24, 0, 0.4],
    [3.58, 3.86, 0.25, -0.848, PI, -7.74, 0.05, 0, 0.42],
  ],
  receiverDown,
  receiverBack,
);
// Knocked straight off the edge of a ring without ropes. Nothing turns them over
// and there is nothing to hold: they fall as anything does and land on their back.
const upright = (rows) =>
  rows.map(([t, x, z, y, yaw, pitch, ...rest]) => [t, x, z, y, yaw, pitch + 2 * PI, ...rest]);
const receiverOpenRoot = pieces(
  [
    [0, 1.75, 0.25, 0.92, PI, 0, 0.12, -0.15],
    [1.15, 1.76, 0.25, 0.9, PI, 0, 0.18, -0.1],
    [1.5, 1.9, 0.25, 0.9, PI, -0.02, 0.1],
    [1.8, 2.07, 0.25, 0.91, PI, -0.05, 0.02],
    [1.95, 2.13, 0.25, 0.92, PI, -0.1, -0.02],
    [2.1, 2.3, 0.25, 0.95, PI, -0.36, -0.04, 0, -0.25],
  ],
  [
    [2.1, 2.3, 0.25, 0.95, PI, -0.36, -0.04, 0, -0.25],
    [2.25, 2.604, 0.25, 1.0378, PI, -0.64, 0.16, 0, 0],
    [2.4, 2.908, 0.25, 0.9049, PI, -0.94, 0.26, 0, 0.2],
    [2.55, 3.212, 0.25, 0.5517, PI, -1.21, 0.26, 0, 0.3],
    [2.7, 3.516, 0.25, -0.0222, PI, -1.42, 0.2, 0, 0.4],
    [2.85, 3.82, 0.25, -0.82, PI, -1.54, 0.1, 0, 0.44],
  ],
  [
    [2.85, 3.82, 0.25, -0.82, PI, -1.54, 0.1, 0, 0.44],
    [2.91, 3.85, 0.25, -0.852, PI, -1.56, 0.02, 0, 0.3],
    [3.03, 3.89, 0.25, -0.795, PI, -1.5, 0.12, 0, 0],
    [3.17, 3.91, 0.25, -0.85, PI, -1.56, 0, 0, 0.1],
    [3.32, 3.91, 0.25, -0.838, PI, -1.54, 0.04, 0, 0.05],
    [3.58, 3.9, 0.25, -0.848, PI, -1.552, 0.04, 0, 0.1],
    ...upright(receiverDown).filter(([t]) => t > 3.8),
  ],
  upright(receiverBack),
);

const lead = (extra, open) => {
  const root = further(open ? leadOpenRoot : leadRoot, carried.lead, extra);
  const run = steps(root, 1, 1.95, 4, { level: 0, wide: 0.14, hop: 0.12 }),
    brake = steps(root, 1.95, 2.45, 2, { level: 0 }),
    edge = steps(root, 3.6, 4.7, 4, { level: 0, hop: 0.05 }),
    close = steps(root, 5.95, 6.45, 2, { first: 1, wide: 0.2 }),
    chase = steps(root, 7.74, 9.24, 6),
    round = steps(root, 10.95, 11.87, 4, { first: 1, wide: 0.17 }),
    march = steps(root, 11.87, 13.02, 5, { first: 1 });
  return {
    root,
    level: track([[0, 0], [5.3, 0], [5.6, mat], ...leadIn.level]),
    boots: [0, 1].map((i) => {
      const d = i ? -1 : 1;
      return [
        [-9, -9, -0.6, -0.12, 0, d * 0.175, d * 0.158, 0],
        ...run[i],
        ...brake[i],
        ...(open
          ? edge[i]
          : [
              i
                ? [3.36, 3.62, 1.84, -0.42, -1.3, -0.17, 0, 0]
                : [3.56, 3.8, 1.72, -0.42, -1.7, 0.17, 0.06, 0],
              [i ? 3.76 : 3.86, i ? 3.94 : 4, standing(exit.start, i)],
              // The next stretch, up to the apron, is the crossing's own.
              [4.5, 4.51, standing(exit.until, i)],
            ]),
        [open ? 5.08 : 5.2, 5.66, 3.21, -0.68, -0.42, d * 0.2, d * 0.07, mat, soleDepth, 0, 0],
        ...close[i],
        ...chase[i],
        ...round[i],
        ...march[i],
        ...leadIn.boots[i],
      ];
    }),
    loose: [0, 1].map((i) => {
      const d = i ? -1 : 1;
      return track([
        [open ? 5.06 : 5.2, 0, d * 0.17, -0.74 - (open ? 0.08 : 0), 0, 0, d * 0.26, 0, 1],
        [5.32, 1, d * 0.17, -0.7, -0.04 + 0.1 * d, 0.3, d * 0.26, 0, 1],
        [5.5, 1, d * 0.17, -0.82, 0.02 + 0.08 * d, 0.2, d * 0.26, 0, 1],
        [5.64, 0, d * 0.18, -0.85, 0.06 * d, 0, d * 0.26, 0, 1],
        ...leadIn.loose[i],
      ]);
    }),
    hands: [
      track([
        [0, 0.185, 0.38, 0.44],
        [1, 0.2, 0.36, 0.42],
        [1.3, 0.28, 0.24, 0.3],
        [1.7, 0.3, 0.36, 0.4],
        [1.95, 0.34, 0.24, 0.16],
        [2.2, 0.36, 0.34, 0.34],
        [3.4, 0.3, 0.36, 0.42],
        [4, 0.34, 0.2, 0.2],
        [4.93, 0.34, 0.3, 0.3],
        [5.2, 0.44, 0.24, 0.26],
        [5.44, 0.56, 0.44, 0.12],
        [5.72, 0.42, 0.16, 0.3],
        [6.2, 0.28, 0.24, 0.34],
        [6.6, 0.22, 0.4, 0.5],
        [7.6, 0.2, 0.42, 0.4],
        [8.04, 0.2, 0.44, 0.38],
        [8.2, 0.2, 0.46, 0.56],
        [8.4, 0.26, 0.24, 0.36],
        [9.1, 0.24, 0.34, 0.4],
        // The front hand measures the distance, then pulls in.
        [9.5, 0.16, 0.42, 0.52],
        [9.76, 0.26, 0.26, 0.2],
        [10.1, 0.22, 0.34, 0.4],
        [10.36, 0.16, 0.42, 0.52],
        [10.61, 0.26, 0.26, 0.2],
        [11, 0.3, 0.26, 0.3],
        [11.7, 0.34, 0.12, 0.2],
        [12.2, 0.34, 0.1, 0.12],
        [12.8, 0.34, 0.14, 0.3],
        ...leadIn.hands[0],
      ]),
      track([
        [0, -0.186, 0.495, 0.27],
        [1, -0.24, 0.42, 0.24],
        [1.35, -0.4, 0.3, 0.06],
        [1.62, -0.66, 0.42, -0.14],
        [1.8, -0.72, 0.5, 0],
        [1.95, -0.56, 0.52, 0.36],
        [2.12, 0.04, 0.5, 0.36],
        [2.35, -0.06, 0.42, 0.36],
        [2.7, -0.16, 0.38, 0.4],
        [3.4, -0.3, 0.36, 0.42],
        [4, -0.34, 0.2, 0.2],
        [4.93, -0.34, 0.3, 0.3],
        [5.2, -0.44, 0.24, 0.26],
        [5.44, -0.56, 0.5, 0.08],
        [5.72, -0.42, 0.16, 0.3],
        [6.2, -0.28, 0.24, 0.34],
        [6.6, -0.22, 0.4, 0.5],
        [7.6, -0.2, 0.42, 0.4],
        [8.04, -0.2, 0.44, 0.38],
        [8.2, -0.2, 0.46, 0.56],
        [8.4, -0.28, 0.2, 0.3],
        [9.1, -0.28, 0.3, 0.3],
        [9.4, -0.48, 0.48, 0.12],
        [9.58, -0.66, 0.56, -0.2],
        [9.68, -0.52, 0.52, 0.3],
        [9.75, -0.14, 0.42, 0.56],
        [9.9, 0.12, 0.16, 0.38],
        [10.12, -0.24, 0.22, 0.2],
        [10.26, -0.48, 0.5, 0.1],
        [10.42, -0.68, 0.6, -0.22],
        [10.53, -0.52, 0.54, 0.3],
        [10.6, -0.14, 0.42, 0.56],
        [10.75, 0.14, 0.12, 0.36],
        [10.92, -0.12, 0.12, 0.26],
        [11.1, -0.24, 0.28, 0.28],
        [11.4, -0.3, 0.36, 0.4],
        [12.8, -0.3, 0.3, 0.4],
        [13.06, -0.26, 0.24, 0.52],
        ...leadIn.hands[1],
      ]),
    ],
  };
};

// --- the opponent ----------------------------------------------------------
const receiver = (extra, open) => {
  const root = further(open ? receiverOpenRoot : receiverRoot, carried.opponent, extra);
  const giveGround = steps(root, 1.2, 1.86, 3, { level: 0, forward: 0.06 }),
    stumble = steps(root, 7.8, 8.7, 6, { wide: 0.15 }),
    dragged = steps(root, 11.4, 12.84, 6, { wide: 0.15, first: 1 });
  return {
    root,
    level: track([
      [0, 0],
      ...(open
        ? [
            [2.1, 0],
            [2.85, mat],
          ]
        : [
            [2, 0],
            [2.3, ropes.top],
            [2.52, ropes.top],
            [3.02, mat],
          ]),
      ...receiverIn.level,
    ]),
    boots: [0, 1].map((i) => {
      const d = i ? -1 : 1;
      return [
        [-9, -9, 1.75, 0.25, PI, d * 0.175, d * 0.158, 0],
        ...giveGround[i],
        [2, 3.04, 3.36, 0.25, PI, d * 0.18, d * 0.03, mat, soleDepth, 0, 0],
        // One knee stays up while they lie there. The other leg slides out.
        ...(i ? [[3.98, 4.5, 3.5, 0.25, PI, -0.18, 0.46, mat, 0.075, -1.2, 0.02]] : []),
        ...(i ? [[5.9, 6.4, 3.34, 0.25, PI, -0.2, 0.02, mat, soleDepth, 0, 0.04]] : []),
        [i ? 7.1 : 7.34, i ? 7.32 : 7.56, 3.66, 0.24, PI, d * 0.17, d * 0.06, mat],
        ...stumble[i],
        // Braced out in front, with the weight on the barricade.
        [
          i ? 8.94 : 8.76,
          i ? 9.12 : 8.94,
          6.07 + extra,
          0.13,
          PI,
          d * 0.21,
          0.34 + 0.05 * d,
          mat,
          soleDepth,
          0,
          0.04,
        ],
        ...dragged[i],
        ...receiverIn.boots[i],
      ];
    }),
    loose: [0, 1].map((i) => {
      const d = i ? -1 : 1,
        late = i ? 0.03 : 0;
      return track([
        ...(open
          ? [
              // The boots are swept from under them and come down last.
              [2.02 + late, 0, d * 0.17, -0.86, 0.06, 0, d * 0.26, 0, 1],
              [2.16 + late, 1, d * 0.17, -0.83, 0.2, 0.2, d * 0.26, 0, 1],
              [2.35 + late, 1, d * 0.18, -0.74, 0.4 + 0.05 * d, 0.4, d * 0.3, 0, 1],
              [2.6 + late, 1, d * 0.2, -0.64, 0.5 + 0.06 * d, 0.4, d * 0.34, 0, 1],
              [2.86 + late, 1, d * 0.2, -0.58, 0.52 + 0.04 * d, 0.3, d * 0.4, 0, 1],
              [3.02 + late, 1, d * 0.21, -0.52, 0.56, 0.2, d * 0.4, 0, 1],
              [3.4 + late, 1, d * 0.21, -0.54, 0.34 - 0.05 * d, 0.2, d * 0.4, 0, 1],
            ]
          : [
              [1.98 + late, 0, d * 0.17, -0.86, 0.08, 0, d * 0.26, 0, 1],
              [2.1 + late, 1, d * 0.17, -0.8, 0.26, 0.3, d * 0.26, 0, 1],
              [2.3 + late, 1, d * 0.17, -0.74, 0.36, 0.4, d * 0.3, 0, 1],
              [2.5 + late, 1, d * 0.16, -0.78, 0.3, 0.5, d * 0.3, 0, 1],
              [2.68 + late, 1, d * 0.15, -0.8, 0.24, 0.5, d * 0.3, 0, 1],
              [2.84 + late, 1, d * 0.16, -0.78, 0.26, 0.4, d * 0.3, 0, 1],
              [2.96, 1, d * 0.17, -0.8, 0.2, 0.2, d * 0.3, 0, 1],
              [3.05, 0, d * 0.17, -0.86, 0.1, 0, d * 0.3, 0, 1],
              // Both heels come up as the back lands.
              [3.46, 0, d * 0.18, -0.6, 0.42, 0, d * 0.4, 0, 1],
              [3.62 + late, 1, d * 0.2, -0.5, 0.5 - 0.05 * d, 0.2, d * 0.4, 0, 1],
              [3.76 + late, 1, d * 0.2, -0.52, 0.46 - 0.05 * d, 0.2, d * 0.4, 0, 1],
            ]),
        [3.98 + late, 0, d * 0.2, -0.5, 0.2, 0, d * 0.4, 0, 1],
        ...receiverIn.loose[i],
      ]);
    }),
    hands: [1, -1].map((d, i) =>
      track([
        d > 0 ? [0, 0.185, 0.38, 0.44] : [0, -0.186, 0.495, 0.27],
        [1.2, d * 0.25, 0.32, 0.38],
        [1.65, d * 0.38, 0.2, 0.26],
        [1.95, d * 0.5, 0.22, 0.12],
        // Thrown out wide, with nothing there to catch.
        ...(open
          ? [
              [2.12, d * 0.54, 0.34, 0.26],
              [2.35, d * 0.6, 0.5, 0.34],
              [2.6, d * 0.64, 0.42, 0.16],
              [2.84, d * 0.66, 0.24, -0.04],
              [2.92, d * 0.66, 0.2, -0.08],
              [3.1, d * 0.62, 0.22, 0.1],
              [3.4, d * 0.6, 0.16, 0],
            ]
          : [
              [2.1, d * 0.52, 0.3, 0.1],
              [2.4, d * 0.42, 0.1, 0],
              [2.9, d * 0.4, 0.62, 0.2],
              [3.06, d * 0.42, 0.44, 0.34],
              [3.3, d * 0.5, 0.2, 0.2],
              [3.52, d * 0.62, 0.16, -0.02],
              [3.6, d * 0.66, 0.16, -0.08],
              [3.8, d * 0.6, 0.18, 0.02],
            ]),
        d > 0 ? [4.08, 0.52, 0.04, 0.08] : [4.08, -0.5, 0.5, 0.18],
        // One hand goes to the small of the back, the other to the head.
        d > 0 ? [4.4, 0.36, -0.06, 0.02] : [4.4, -0.2, 0.7, 0.2],
        d > 0 ? [5.4, 0.36, -0.06, 0.04] : [5.4, -0.2, 0.68, 0.22],
        [5.9, d * 0.4, 0.06, -0.02],
        [6.5, d * 0.34, -0.02, 0.02],
        [6.9, d * 0.38, 0.12, 0.28],
        [7.6, d * 0.38, 0.06, 0.16],
        [7.9, d * 0.5, 0.26, 0.24],
        [8.2, d * 0.56, 0.4, 0.2],
        [8.6, d * 0.6, 0.42, -0.06],
        [8.8, d * 0.62, 0.42, -0.2],
        [11.1, d * 0.6, 0.4, -0.1],
        [11.5, d * 0.3, 0.3, 0.34],
        [11.9, d * 0.24, 0.42, 0.42 + 0.04 * i],
        [12.55, d * 0.26, 0.44, 0.44],
        [12.76, d * 0.28, 0.6, 0.4],
        ...receiverIn.hands[i],
      ]),
    ),
  };
};
// Both parts, written out once for each space and with or without ropes.
const scripts = new Map();
function script(open = false) {
  const extra = beyond(),
    key = extra + (open ? " open" : "");
  if (!scripts.has(key)) scripts.set(key, { lead: lead(extra, open), receiver: receiver(extra, open) });
  return scripts.get(key);
}

// --- the pose --------------------------------------------------------------
const names = ["yaw", "pitch", "spine", "twist", "nod", "look"];
// Driven hips first into the side of the ring before they are rolled in: how much
// further in than the usual way back, and how far that folds them over the edge.
const driven = track([
  [12.3, 0, 0],
  [12.5, -0.09, -0.04],
  [12.72, -0.37, 0.05],
  [12.8, -0.27, 0.3],
  [12.92, -0.04, 0.2],
  [13.06, 0, 0],
]);
function keyed(role, stance, t, scale, share = 0) {
  const [x, z, height, ...turns] = role.root(t);
  const [level] = role.level(t);
  const p = { ...stance(), x, z };
  names.forEach((name, i) => (p[name] = turns[i] ?? 0));
  if (share) {
    const [inwards, fold] = driven(t);
    p.x += share * inwards;
    p.spine += share * fold;
  }
  // Heights are given for a full-size wrestler standing on that level.
  p.y = height - level + level / scale.y;
  plant(p, role.boots, t, scale);
  looseLegs(p, role.loose, t);
  const base = turnBack(p);
  for (const i of [0, 1]) p.hands[i].copy(v(...role.hands[i](t)).applyQuaternion(base));
  return p;
}

function blend(p, q, w) {
  for (const key of Object.keys(p)) {
    if (typeof p[key] === "number") p[key] = mix(p[key], q[key], w);
    else if (Array.isArray(p[key]) && key !== "grips")
      for (const i of [0, 1])
        if (typeof p[key][i] === "number") p[key][i] = mix(p[key][i], q[key][i], w);
        else p[key][i].lerp(q[key][i], w);
  }
  if (q.brace) p.brace = mix(p.brace ?? 0, q.brace, w);
  if (q.grips) p.grips = q.grips.map((grip) => grip && { ...grip, weight: grip.weight * w });
  return p;
}

function attacker(stance, t, scale, drive, open) {
  still = stance;
  const w = open ? 0 : smooth(t, 3.86, 4.02) * (1 - smooth(t, exit.until - 0.02, exit.until + 0.14));
  const p = keyed(script(open).lead, stance, t, scale, 0.4 * drive);
  if (w) blend(p, crossing(stance, scale, Math.max(exit.start, Math.min(exit.until, t))), w);
  // Knees out over the boots in the drop and while bending down.
  const squat = Math.max(span(t, 5.6, 5.76, 5.86, 6.1), 0.7 * span(t, 6.4, 6.7, 7, 7.3));
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.knees[i].x += d * 0.4 * squat;
    p.curl[i] = mix(p.curl[i], 0.3, span(t, 3.4, 4, 5, 6));
  }
  // An open palm for the chops.
  const palm = Math.max(span(t, 9.3, 9.5, 9.9, 10.1), span(t, 10.15, 10.35, 10.75, 10.95));
  p.curl[1] = mix(p.curl[1], 0.03, palm);
  return p;
}

function opponent(stance, t, scale, drive, open) {
  const p = keyed(script(open).receiver, stance, t, scale, drive);
  // Off the open edge they are down sooner.
  const soon = open ? 0.62 : 0;
  const down = span(t, 3.3 - soon, 3.6 - soon, 6.6, 7);
  const slump = span(t, 8.75, 9.05, 11.2, 11.5);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    // On the back, a bent knee points up.
    p.knees[i].lerp(v(d * 0.25, 1, 0.35), span(t, 3.3 - soon, 3.5 - soon, 5.8, 6.4));
    p.knees[i].x += d * (0.2 * span(t, 6.2, 6.6, 7, 7.4) + 0.22 * slump);
    // The points of the elbows stay out on the floor, not under the back.
    p.elbows[i].lerp(v(d, -0.12, 0.05), span(t, 3.3 - soon, 3.55 - soon, 5.9, 6.5));
    p.curl[i] = mix(p.curl[i], 0.2, Math.max(down, slump));
  }
  return p;
}

export function outsidePose(stance, beat, leads, u, scale, side) {
  const t = outsideClock(beat, u);
  const drive = beat.apron ? 1 : 0;
  const { open } = beat;
  const p = leads ? attacker(stance, t, scale, drive, open) : opponent(stance, t, scale, drive, open);
  // Breathe on the real clock, also while the script holds.
  const breath = Math.sin(3.1 * u * beat.length + side);
  p.spine += 0.018 * breath;
  p.exertion = Math.max(beat.fatigue?.[side] ?? 0, leads ? 0 : 0.7 * span(t, 2, 3.2, 14, 16));
  return settle(p, side, beat.offense, scale);
}

// --- contact ---------------------------------------------------------------
export function outsideContact(first, second, beat, u) {
  const t = outsideClock(beat, u),
    { offense } = beat;
  const a = view(first, !!offense),
    b = view(second, !!offense);
  const at = (x, y, z) => point(offense, x, y, z);
  const inwards = at(-1, 0, 0),
    beside = at(0, 0, 1);

  // The inside of the arm comes across the throat, then rides over the chest
  // as they tip back.
  const hit = span(t, 1.8, 1.93, 2.04, 2.15);
  if (hit) {
    const on = smooth(t, 1.96, 2.1);
    a.hand(
      1,
      second.neck
        .clone()
        .lerp(second.chest, 0.5 * on)
        .addScaledVector(b.front, mix(0.08, 0.21, on))
        .addScaledVector(beside, mix(0.27, 0.1, on))
        .addScaledVector(up, -0.02),
      hit,
    );
    a.elbow(1, [-0.9, -0.1, -0.3], hit);
  }

  // They keep hold of the top rope on the way over, which brings the feet down
  // first. The strand gives under them.
  const hold = beat.open ? 0 : span(t, 2.06, 2.2, 2.74, 2.86);
  if (hold)
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      const strand = at(line + 0.03, ropes.top - 0.1 * ropeLoad(t), 0.25 + d * 0.4);
      const wrist = strand.clone().addScaledVector(up, 0.06).addScaledVector(inwards, -0.03);
      b.grip(i, wrist, strand, 0.02, hold);
      b.elbow(i, [d * 0.9, -0.2, -0.5], hold);
      b.curl(i, 0.8, hold);
    }
  // The attacker stops on the ropes and looks over them.
  const lean = beat.open ? 0 : span(t, 2.6, 2.86, 3.3, 3.52);
  if (lean)
    for (const i of [0, 1]) {
      const strand = at(line + 0.02, ropes.top, -0.36 - (i ? -1 : 1) * 0.34);
      a.grip(
        i,
        strand.clone().addScaledVector(up, 0.045).addScaledVector(inwards, 0.075),
        strand,
        0.02,
        lean,
      );
      a.elbow(i, [i ? -0.8 : 0.8, -0.3, -0.7], lean);
      a.curl(i, 0.78, lean);
    }

  // Up by the head and one arm.
  const haul = span(t, 6.5, 6.72, 7.7, 7.84);
  if (haul) {
    const nape = second.neck.clone().lerp(second.head, 0.2).addScaledVector(b.front, -0.02);
    a.grip(1, nape.clone().addScaledVector(beside, -0.15).addScaledVector(inwards, 0.02), nape, 0.07, haul);
    a.elbow(1, [-0.15, -0.9, -0.3], haul);
    const arm = b.shoulder(1).clone().addScaledVector(up, -0.06);
    a.elbow(0, [0.9, -0.5, -0.2], haul);
    a.grip(0, arm.clone().addScaledVector(inwards, 0.08).addScaledVector(beside, -0.06), arm, 0.06, haul);
  }
  // Both palms on the chest for the throw.
  const shove = span(t, 7.74, 7.86, 7.98, 8.1);
  if (shove)
    for (const i of [0, 1]) {
      const chest = second.chest.clone().addScaledVector(beside, i ? 0.13 : -0.13);
      a.grip(i, chest.clone().addScaledVector(inwards, 0.2).addScaledVector(up, 0.02), chest, 0.13, shove);
      a.elbow(i, [i ? -0.9 : 0.9, -0.5, -0.3], shove);
      a.curl(i, 0.1, shove);
    }

  // Arms thrown back over the barricade, where they hang.
  const drape = span(t, 8.64, 8.86, 11.12, 11.4);
  if (drape)
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      b.hand(i, at(barricade.x + 0.17, barricade.top - 0.02, 0.13 + d * 0.62), drape);
      b.elbow(i, [d * 0.9, 0.3, -0.6], drape);
      b.curl(i, 0.24, drape);
    }

  // Chops land flat across the chest.
  for (const chop of [9.75, 10.6]) {
    const w = span(t, chop - 0.09, chop - 0.01, chop + 0.03, chop + 0.14);
    if (!w) continue;
    const chest = second.chest.clone().addScaledVector(up, -0.03);
    a.grip(
      1,
      chest.clone().addScaledVector(inwards, 0.25).addScaledVector(beside, 0.1).addScaledVector(up, 0.03),
      chest,
      0.13,
      w,
    );
  }

  // Marched back by the neck and the tights, then sent under the bottom rope.
  const guide = span(t, 11.5, 11.72, 12.92, 13.06);
  if (guide) {
    const nape = second.neck.clone().lerp(second.chest, 0.25);
    a.grip(1, nape.clone().addScaledVector(b.front, -0.13).addScaledVector(beside, 0.06), nape, 0.09, guide);
  }
  const push = span(t, 12.8, 12.94, 13.02, 13.16);
  if (push) {
    const hip = second.origin.clone();
    a.grip(1, hip.clone().addScaledVector(b.front, -0.2).addScaledVector(beside, 0.06), hip, 0.14, push);
  }
}

// --- the ring around them --------------------------------------------------
// How far the top rope is pressed down by whoever goes over it.
const ropeLoad = (t) => span(t, 2.04, 2.26, 2.5, 2.72);
const hum = (dt) => (dt < 0 || dt > 1.1 ? 0 : Math.sin(24 * dt) * Math.exp(-4.4 * dt));
// What the near ropes on that side do: the gap held open to step out, the
// push of a back against them, the weight on the top one and how they ring.
export function outsideRopes(beat, u) {
  if (!isOutside(beat)) return null;
  const t = outsideClock(beat, u);
  const q = exitPhase(t);
  return {
    side: beat.offense ? -1 : 1,
    // Along the ropes as the strands are laid out, away from the near post.
    along: beat.offense ? 0.25 : -0.25,
    push: smooth(t, 1.6, 1.95) * (1 - smooth(t, 2.08, 2.3)),
    load: ropeLoad(t),
    ring: hum(t - 2.72),
    gap:
      q > 0 && q < 1 && t < 5.2
        ? { along: beat.offense ? -(exit.along - 0.15) : exit.along - 0.15, open: parted(q) }
        : null,
  };
}

// The referee comes to the near ropes and counts over them.
export function officialOutside(beat, r) {
  const t = outsideClock(beat, Math.max(0, Math.min(1, r)));
  const w = smooth(t, 2.35, 3.75) * (1 - smooth(t, 12.5, 14.2));
  if (!w) return null;
  return { w, ...toRing(beat.offense, 1.98, 1.12), yaw: outward(beat.offense) };
}

// One hand on the top rope, leaning over it. The other goes up between the
// numbers and comes down on each.
export function countOutside(p, beat, u) {
  const near = officialOutside(beat, u);
  if (!near) return;
  const w = smooth(near.w, 0.8, 1);
  p.spine += 0.26 * w;
  p.nod += 0.08 * w;
  // The arm the aisle camera can see.
  const i = beat.offense ? 0 : 1,
    d = i ? -1 : 1;
  const { count } = beat;
  const s = count ? u * beat.length - count.start : 0;
  const under = count
    ? smooth(s, -0.7, -0.25) * (1 - smooth(s, count.every * count.last, count.every * count.last + 0.5))
    : 0;
  const phase = ((s % count?.every) + count?.every) % count?.every;
  const down = count && s > -0.2 ? 1 - span(phase, 0.24, 0.55, count.every - 0.2, count.every) : 0;
  // Without a rope to lean on, that hand goes to the thigh.
  p.hands[1 - i].lerp(beat.open ? v(-d * 0.22, -0.16, 0.26) : v(-d * 0.28, 0.4, 0.42), w);
  p.elbows[1 - i].lerp(v(-d * 0.8, -0.5, -0.4), w);
  p.curl[1 - i] = mix(p.curl[1 - i], 0.7, w);
  const swing = v(d * (0.36 + 0.14 * Math.sin(PI * down)), mix(0.98, 0.46, down), mix(0.14, 0.6, down));
  p.hands[i].lerp(swing, w * under);
  p.elbows[i].lerp(v(d * 0.9, -0.3, -0.3), w * under);
  p.curl[i] = mix(p.curl[i], 0.3, w * under);
}

// Where the light and the camera follow them.
export function outsideFocus(beat, u, action) {
  const t = outsideClock(beat, u);
  const lit = smooth(t, 1.7, 2.7) * (1 - smooth(t, 13.4, 14.6));
  return { x: (action[0].x + action[1].x) / 2, z: (action[0].z + action[1].z) / 2, lit };
}

// Three cameras. The hard camera has the charge. One low in the aisle, by the
// near post, has the fall over the ropes and the barricade. One behind the
// barricade is wide enough for the count: both of them and the referee.
const lowAim = [
  [0, 1.7, 0.8, 0.1],
  [1.5, 1.95, 0.8, 0.1],
  [2.1, 2.3, 0.84, 0.1],
  [2.5, 2.7, 0.8, 0.1],
  [3.05, 3.25, 0.02, 0.1],
  [3.6, 3.5, -0.26, 0.1],
  [4.4, 3.5, -0.26, 0.1],
  [7.5, 3.5, -0.12, 0],
  [7.9, 3.7, -0.12, 0],
  [8.6, 5.3, -0.12, 0],
  [9.2, 5.65, -0.14, 0],
  [11.4, 5.65, -0.16, 0],
  [12.2, 4.7, -0.1, 0.1],
  [12.9, 3.2, 0, 0.1],
  [13.6, 2.6, 0.1, 0.1],
  [15.1, 2.2, 0.4, 0.1],
];
const low = {
  from: track([
    [0, 4.5, 0.02, 3.86],
    [1.9, 4.5, 0.02, 3.86],
    [3.4, 4.6, -0.1, 3.8],
    [6.4, 4.6, -0.06, 3.7],
    [8.7, 4.35, -0.04, 3.7],
    [11.4, 4.3, 0, 3.6],
    [13.2, 4.75, 0.12, 3.55],
  ]),
  aim: track(lowAim),
  // Off a ring without ropes they drop sooner, and the picture goes down with them.
  open: track([
    [0, 1.7, 0.8, 0.1],
    [1.5, 1.95, 0.8, 0.1],
    [2.1, 2.3, 0.8, 0.1],
    [2.4, 2.8, 0.5, 0.1],
    [2.7, 3.3, -0.24, 0.1],
    [2.9, 3.5, -0.52, 0.1],
    ...lowAim.filter(([t]) => t > 3.5),
  ]),
};
const wide = {
  from: track([
    [3.5, 5.6, 1.5, 5.4],
    [7.8, 5.5, 1.42, 5.25],
    [11, 5.7, 1.5, 5.4],
    [13.1, 5.9, 1.4, 4.5],
    [15.1, 5.85, 1.4, 4.1],
  ]),
  aim: track([
    [3.5, 3.1, -0.05, 0],
    [5.6, 3.1, -0.12, 0],
    [7.8, 3.3, -0.1, 0],
    [11, 4.7, -0.2, 0],
    [11.8, 4.5, -0.16, 0],
    [12.8, 3.1, -0.02, 0.1],
    [13.8, 2.0, 0.3, 0.1],
    [15.1, 1.8, 0.62, 0.1],
  ]),
};
// Each cut falls on a movement: the charge, the turn to the ropes, the throw,
// the walk back and both of them up again.
const shots = [
  [1.22, null],
  [3.72, low],
  [7.76, wide],
  [11.02, low],
  [14.96, wide],
  [Infinity, null],
];
// The low camera slides along towards the middle where a barricade that comes
// in at the corner would otherwise be in front of it. In the hall, a fight goes
// over the side across from the ramp or the one on its right.
function inFront(camera, offense, x, z) {
  if (camera !== low) return z;
  const { shape, wall: out } = floorPlan,
    from = x + ring.grow;
  const past = (along) => clearance(shape, out, offense ? -from : along, offense ? along : from) + 0.32;
  if (past(z) <= 0) return z;
  let near = 0,
    far = z;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    if (past(mid) < 0) near = mid;
    else far = mid;
  }
  return near;
}
// Viewers who chose the ringside camera stay with the one in the aisle.
export function outsideShot(beat, u, angle) {
  const t = outsideClock(beat, u);
  const cut = shots.find(([until]) => t < until)[1];
  const camera = cut && angle === "mat" ? low : cut;
  if (!camera) return null;
  const [x, y, z] = camera.from(t),
    [ax, ay, az] = ((beat.open && camera.open) || camera.aim)(t);
  // Both move with the barricade: the low one stays in front of it, and the
  // picture follows whoever is carried out there.
  const extra = beyond(),
    out = camera === low ? (extra < 0 ? 0.9 : 0.3) * extra : 0.5 * extra;
  const from = toRing(beat.offense, x + out, inFront(camera, beat.offense, x + out, z + out)),
    aim = toRing(beat.offense, ax + extra * carried.opponent(t), az);
  return { from: [from.x, y, from.z], aim: [aim.x, ay, aim.z] };
}
