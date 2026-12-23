// How a person walks, runs and stands on guard, as small tables of numbers for
// our own skeleton. They were measured from licensed motion-capture reference
// (see docs/RINGSIDE.md): several strides averaged into one, both sides made
// to mirror each other, then fitted to our leg and arm lengths. Everything is
// read from the match clock, so a seek shows the same frame as playing to it.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { ball, soleDepth } from "./ringside-boots.mjs";
import { anchor, rampHeight } from "./ringside-footwork.mjs";

const mix = (a, b, u) => a + (b - a) * u;
const ramped = (x, a, b) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const wrap = (u) => u - Math.floor(u);

// One stride of the left side in 24 parts, starting as the left boot lands.
// The right side does the same half a stride later. The columns:
//   0 boot pitch, heel up positive   1 the boot's way to its next footfall
//   2 clearance under the boot       3 hips against standing height
//   4 chest turn   5 chest tilt      6 lean, about its average
//   7-9 wrist from the shoulder      10-12 direction from shoulder to elbow
// Metres and radians. `hips` is how far they turn and tip, and `arms` how they
// hang before the first step. `off` is when the toe leaves the floor, `under` when
// the hips pass over the planted ankle, as shares of the stride.
export const walk = {
  period: 1.156,
  stride: 1.593,
  off: 0.625,
  under: 0.245,
  hips: [0.085, 0.075],
  arms: [0.035, -0.575, 0, 0.13, -0.97, -0.12],
  rows: [
    [-0.342, 0, 0, -0.047, 0.191, 0.084, 0.015, 0.024, -0.564, -0.105, 0.098, -0.935, -0.34],
    [-0.186, 0, 0, -0.05, 0.189, 0.066, 0.01, 0.009, -0.564, -0.117, 0.075, -0.936, -0.343],
    [-0.018, 0, 0, -0.046, 0.18, 0.035, -0.004, -0.005, -0.563, -0.125, 0.053, -0.94, -0.338],
    [0, 0, 0, -0.041, 0.166, 0.002, -0.02, -0.014, -0.564, -0.127, 0.038, -0.945, -0.323],
    [0, 0, 0, -0.036, 0.132, -0.025, -0.028, -0.012, -0.566, -0.118, 0.04, -0.953, -0.301],
    [0, 0, 0, -0.028, 0.075, -0.046, -0.024, -0.001, -0.57, -0.099, 0.054, -0.962, -0.268],
    [0, 0, 0, -0.018, 0.009, -0.063, -0.015, 0.014, -0.574, -0.072, 0.073, -0.972, -0.223],
    [0, 0, 0, -0.01, -0.051, -0.079, -0.007, 0.031, -0.577, -0.036, 0.099, -0.981, -0.169],
    [0, 0, 0, -0.007, -0.104, -0.09, 0.002, 0.047, -0.575, 0.003, 0.129, -0.985, -0.114],
    [0.038, 0, 0, -0.01, -0.15, -0.098, 0.014, 0.06, -0.57, 0.044, 0.162, -0.985, -0.058],
    [0.05, 0, 0, -0.02, -0.184, -0.1, 0.026, 0.072, -0.562, 0.085, 0.193, -0.981, -0.002],
    [0.067, 0, 0, -0.033, -0.211, -0.098, 0.029, 0.083, -0.553, 0.118, 0.217, -0.975, 0.047],
    [0.129, 0, 0, -0.047, -0.191, -0.084, 0.015, 0.092, -0.544, 0.156, 0.216, -0.97, 0.11],
    [0.263, 0, 0, -0.05, -0.189, -0.066, 0.01, 0.1, -0.54, 0.162, 0.227, -0.968, 0.104],
    [0.532, 0, 0, -0.046, -0.18, -0.035, -0.004, 0.102, -0.542, 0.151, 0.228, -0.971, 0.071],
    [0.832, 0, 0, -0.041, -0.166, -0.002, -0.02, 0.097, -0.55, 0.121, 0.221, -0.975, 0.008],
    [0.851, 0.065, 0.049, -0.036, -0.132, 0.025, -0.028, 0.091, -0.557, 0.088, 0.214, -0.976, -0.048],
    [0.89, 0.156, 0.076, -0.028, -0.075, 0.046, -0.024, 0.089, -0.563, 0.054, 0.209, -0.973, -0.099],
    [0.823, 0.265, 0.077, -0.018, -0.009, 0.063, -0.015, 0.083, -0.567, 0.023, 0.197, -0.97, -0.142],
    [0.631, 0.391, 0.061, -0.01, 0.051, 0.079, -0.007, 0.073, -0.569, -0.005, 0.182, -0.965, -0.187],
    [0.383, 0.528, 0.045, -0.007, 0.104, 0.09, 0.002, 0.061, -0.569, -0.032, 0.166, -0.958, -0.234],
    [0.102, 0.672, 0.045, -0.01, 0.15, 0.098, 0.014, 0.05, -0.568, -0.058, 0.15, -0.948, -0.279],
    [-0.149, 0.813, 0.033, -0.02, 0.184, 0.1, 0.026, 0.04, -0.566, -0.084, 0.134, -0.938, -0.319],
    [-0.309, 0.92, 0.022, -0.033, 0.211, 0.098, 0.029, 0.029, -0.564, -0.106, 0.116, -0.931, -0.347],
  ],
};

export const run = {
  period: 0.894,
  stride: 1.615,
  off: 0.37,
  under: 0.095,
  hips: [0.08, 0.06],
  arms: [0.05, -0.34, 0.12, 0.17, -0.8, -0.55],
  rows: [
    [0.133, 0, 0, -0.03, 0.309, 0.135, 0.006, 0.084, -0.38, -0.006, 0.123, -0.628, -0.768],
    [0.001, 0, 0, -0.054, 0.274, 0.103, -0.018, 0.085, -0.38, 0.02, 0.148, -0.673, -0.725],
    [-0.017, 0, 0, -0.078, 0.222, 0.052, -0.033, 0.079, -0.385, 0.058, 0.185, -0.742, -0.645],
    [-0.011, 0, 0, -0.095, 0.141, -0.002, -0.011, 0.066, -0.386, 0.113, 0.237, -0.829, -0.507],
    [0, 0, 0, -0.1, 0.048, -0.039, -0.005, 0.05, -0.372, 0.18, 0.274, -0.904, -0.327],
    [0.044, 0, 0, -0.09, -0.043, -0.068, -0.009, 0.02, -0.337, 0.239, 0.286, -0.945, -0.159],
    [0.168, 0, 0, -0.069, -0.133, -0.093, -0.007, -0.007, -0.289, 0.276, 0.286, -0.958, -0.034],
    [0.403, 0, 0, -0.043, -0.22, -0.117, -0.003, -0.03, -0.249, 0.29, 0.287, -0.957, 0.039],
    [0.631, 0, 0, -0.019, -0.286, -0.137, 0.002, -0.045, -0.221, 0.29, 0.297, -0.952, 0.078],
    [0.762, 0.003, 0.001, -0.003, -0.322, -0.151, 0.01, -0.05, -0.201, 0.289, 0.313, -0.944, 0.104],
    [0.795, 0.024, 0.023, -0.003, -0.322, -0.162, 0.041, -0.051, -0.196, 0.285, 0.322, -0.941, 0.104],
    [0.824, 0.059, 0.053, -0.011, -0.325, -0.153, 0.027, -0.047, -0.194, 0.278, 0.341, -0.937, 0.082],
    [0.835, 0.106, 0.064, -0.03, -0.309, -0.135, 0.006, -0.04, -0.204, 0.265, 0.353, -0.935, 0.023],
    [0.825, 0.167, 0.07, -0.054, -0.274, -0.103, -0.018, -0.028, -0.228, 0.249, 0.355, -0.932, -0.071],
    [0.813, 0.246, 0.07, -0.078, -0.222, -0.052, -0.033, -0.009, -0.267, 0.232, 0.337, -0.925, -0.175],
    [0.768, 0.336, 0.061, -0.095, -0.141, 0.002, -0.011, 0.012, -0.32, 0.199, 0.302, -0.906, -0.298],
    [0.651, 0.439, 0.045, -0.1, -0.048, 0.039, -0.005, 0.019, -0.366, 0.152, 0.273, -0.869, -0.413],
    [0.473, 0.548, 0.032, -0.09, 0.043, 0.068, -0.009, 0.028, -0.389, 0.104, 0.264, -0.814, -0.517],
    [0.271, 0.662, 0.031, -0.069, 0.133, 0.093, -0.007, 0.049, -0.394, 0.067, 0.251, -0.756, -0.605],
    [0.108, 0.775, 0.039, -0.043, 0.22, 0.117, -0.003, 0.067, -0.397, 0.04, 0.224, -0.713, -0.665],
    [0.026, 0.876, 0.05, -0.019, 0.286, 0.137, 0.002, 0.079, -0.397, 0.021, 0.189, -0.685, -0.704],
    [0.005, 0.951, 0.06, -0.003, 0.322, 0.151, 0.01, 0.086, -0.391, 0.006, 0.155, -0.656, -0.739],
    [0.029, 0.977, 0.047, -0.003, 0.322, 0.162, 0.041, 0.077, -0.39, -0.023, 0.134, -0.615, -0.777],
    [0.118, 1.001, 0.013, -0.011, 0.325, 0.153, 0.027, 0.081, -0.382, -0.02, 0.118, -0.607, -0.786],
  ],
};

// Seven seconds of a fighter keeping still on guard, ten rows a second, made
// to repeat: hips across, forward and up, then hip turn and tilt, chest turn
// and tilt, and lean, all about their averages.
export const guard = {
  rate: 10,
  rows: [
    [-0.005, 0.005, 0.019, 0.004, -0.002, 0.021, 0.02, -0.008],
    [-0.001, 0, 0.014, -0.011, 0.01, 0.015, 0.021, -0.008],
    [0.008, -0.003, 0.01, -0.017, 0.011, 0.013, 0.018, -0.01],
    [0.014, -0.003, 0.01, -0.009, 0.005, 0.02, 0.01, -0.012],
    [0.015, -0.001, 0.011, 0.001, -0.003, 0.03, 0.002, -0.014],
    [0.009, 0.001, 0.008, 0.007, -0.005, 0.034, 0.001, -0.013],
    [0.001, 0.005, 0.004, 0.011, -0.007, 0.031, 0.006, -0.011],
    [-0.003, 0.009, 0.004, 0.008, -0.004, 0.024, 0.017, -0.006],
    [-0.001, 0.007, 0.004, -0.004, 0.006, 0.014, 0.026, -0.001],
    [0.006, -0.001, 0, -0.018, 0.009, 0.004, 0.022, -0.002],
    [0.016, -0.009, -0.003, -0.026, 0.009, 0.002, 0.012, -0.011],
    [0.021, -0.011, -0.002, -0.026, 0.007, 0.007, 0.005, -0.019],
    [0.019, -0.01, 0.001, -0.017, 0, 0.021, -0.005, -0.023],
    [0.011, -0.009, 0.003, -0.002, -0.006, 0.039, -0.016, -0.025],
    [-0.001, -0.005, 0.004, 0.018, -0.012, 0.055, -0.02, -0.028],
    [-0.014, 0.003, 0.007, 0.035, -0.019, 0.063, -0.014, -0.025],
    [-0.027, 0.01, 0.009, 0.043, -0.02, 0.061, -0.004, -0.016],
    [-0.035, 0.013, 0.008, 0.041, -0.014, 0.052, 0.004, -0.005],
    [-0.038, 0.014, 0.008, 0.031, -0.007, 0.04, 0.011, 0],
    [-0.032, 0.013, 0.01, 0.016, 0, 0.026, 0.017, 0.002],
    [-0.02, 0.008, 0.012, -0.005, 0.007, 0.008, 0.018, 0],
    [-0.005, -0.001, 0.01, -0.031, 0.011, -0.01, 0.011, -0.006],
    [0.007, -0.01, 0.005, -0.045, 0.009, -0.021, -0.003, -0.015],
    [0.013, -0.012, 0.004, -0.042, 0.004, -0.017, -0.01, -0.021],
    [0.011, -0.009, 0.006, -0.024, -0.003, -0.004, -0.013, -0.021],
    [0.002, -0.004, 0.005, -0.002, -0.007, 0.006, -0.012, -0.013],
    [-0.01, 0.001, 0.002, 0.02, -0.011, 0.004, -0.005, 0.002],
    [-0.018, 0.007, 0.001, 0.033, -0.014, -0.007, -0.001, 0.016],
    [-0.018, 0.009, 0.004, 0.022, -0.006, -0.024, 0.005, 0.026],
    [-0.01, 0.004, 0.005, 0.002, 0.005, -0.036, 0.008, 0.027],
    [0.003, -0.007, 0.001, -0.015, 0.009, -0.042, 0.005, 0.02],
    [0.015, -0.014, -0.003, -0.022, 0.006, -0.041, -0.001, 0.007],
    [0.023, -0.015, -0.003, -0.023, 0.002, -0.037, -0.005, -0.002],
    [0.023, -0.012, -0.001, -0.018, -0.004, -0.032, -0.012, -0.004],
    [0.016, -0.008, 0.002, -0.008, -0.008, -0.026, -0.018, 0],
    [0.007, -0.003, 0.003, 0.004, -0.009, -0.02, -0.018, 0.007],
    [-0.003, 0.003, 0.005, 0.011, -0.005, -0.016, -0.013, 0.013],
    [-0.01, 0.007, 0.006, 0.012, 0.001, -0.016, -0.005, 0.02],
    [-0.011, 0.008, 0.007, 0.01, 0.006, -0.018, 0.001, 0.024],
    [-0.007, 0.006, 0.007, 0.004, 0.009, -0.022, 0.003, 0.022],
    [0.001, 0.004, 0.006, -0.003, 0.008, -0.025, 0, 0.018],
    [0.01, 0.001, 0.005, -0.009, 0.004, -0.028, -0.006, 0.013],
    [0.017, -0.001, 0.004, -0.016, -0.002, -0.03, -0.014, 0.008],
    [0.02, -0.001, 0.005, -0.018, -0.007, -0.029, -0.021, 0.006],
    [0.018, -0.001, 0.005, -0.013, -0.01, -0.022, -0.027, 0.006],
    [0.013, 0.001, 0.005, 0, -0.01, -0.012, -0.03, 0.006],
    [0.005, 0.004, 0.005, 0.017, -0.007, -0.001, -0.022, 0.007],
    [-0.003, 0.009, 0.006, 0.031, 0, 0.006, -0.005, 0.012],
    [-0.01, 0.013, 0.006, 0.034, 0.009, 0.003, 0.013, 0.02],
    [-0.012, 0.012, 0.007, 0.026, 0.016, -0.007, 0.025, 0.026],
    [-0.008, 0.006, 0.006, 0.008, 0.019, -0.019, 0.028, 0.027],
    [0, -0.004, 0.001, -0.011, 0.014, -0.03, 0.02, 0.022],
    [0.008, -0.011, -0.004, -0.02, 0.008, -0.033, 0.006, 0.015],
    [0.012, -0.013, -0.003, -0.021, 0.003, -0.03, 0, 0.009],
    [0.011, -0.011, -0.002, -0.018, -0.002, -0.027, -0.004, 0.007],
    [0.009, -0.007, -0.002, -0.014, -0.009, -0.026, -0.008, 0.006],
    [0.007, -0.003, -0.002, -0.018, -0.011, -0.031, -0.002, 0.005],
    [0.005, -0.004, -0.011, -0.024, -0.006, -0.037, 0, 0.005],
    [0.006, -0.008, -0.029, -0.028, 0.002, -0.035, -0.01, -0.003],
    [0.006, -0.008, -0.047, -0.025, 0.011, -0.023, -0.025, -0.015],
    [0, -0.002, -0.052, -0.013, 0.014, -0.004, -0.029, -0.021],
    [-0.012, 0.006, -0.044, 0.003, 0.014, 0.009, -0.019, -0.016],
    [-0.025, 0.013, -0.037, 0.021, 0.013, 0.015, -0.002, -0.001],
    [-0.036, 0.017, -0.031, 0.033, 0.013, 0.014, 0.014, 0.014],
    [-0.041, 0.017, -0.02, 0.032, 0.013, 0.01, 0.021, 0.022],
    [-0.036, 0.014, -0.009, 0.022, 0.012, 0.004, 0.027, 0.023],
    [-0.021, 0.009, -0.007, 0.01, 0.005, 0.002, 0.027, 0.017],
    [-0.002, -0.001, -0.012, -0.006, 0.003, 0.006, 0.015, 0.006],
    [0.014, -0.009, -0.01, -0.013, 0.003, 0.016, 0.001, -0.007],
    [0.022, -0.011, -0.001, -0.005, -0.005, 0.025, -0.009, -0.018],
    [0.022, -0.011, 0.007, 0.008, -0.014, 0.032, -0.017, -0.026],
    [0.019, -0.008, 0.011, 0.018, -0.022, 0.039, -0.019, -0.027],
    [0.01, -0.002, 0.016, 0.023, -0.025, 0.038, -0.007, -0.02],
    [0, 0.005, 0.02, 0.017, -0.016, 0.029, 0.01, -0.012],
  ],
};

// Smooth, repeating read of a table. `climb` columns gain one every time round.
export function read(rows, u, climb = -1) {
  const n = rows.length,
    at = wrap(u) * n,
    i = Math.min(n - 1, Math.floor(at)),
    f = at - i;
  const row = (k) => rows[(i + k + n) % n];
  const lap = (k) => Math.floor((i + k) / n);
  const [a, b, c, d] = [row(-1), row(0), row(1), row(2)];
  return b.map((_, j) => {
    const up = j === climb ? 1 : 0;
    const p = a[j] + up * lap(-1),
      q = b[j],
      r = c[j] + up * lap(1),
      s = d[j] + up * lap(2);
    return q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)));
  });
}

// Where the ankle goes as a planted boot rolls: over the back of the heel while
// the toes are up, over the ball once the heel lifts. Forward and up from where
// it stands flat.
const heel = -0.084;
export function rocker(pitch) {
  const pivot = pitch > 0 ? ball : heel,
    s = Math.sin(pitch),
    c = Math.cos(pitch);
  return [pivot + soleDepth * s - pivot * c, soleDepth * c + pivot * s - soleDepth];
}
// The toes stay on the floor and bend at the ball as the heel comes up.
export const toeBend = 0.8;

// How big somebody is, from 0 for the lean and athletic builds to 1 for a
// heavyweight. Weight shows as a wider base, more sway and less spring.
export const heft = (scale) => ramped(scale.x, 1.02, 1.14);
// The women's frame has its shoulders a little higher and its arms shorter.
const frames = [
  { shoulder: [0.224, 0.499, 0.03], arm: 1.03, leg: 0.9265 },
  { shoulder: [0.21, 0.551, 0.005], arm: 0.985, leg: 0.919 },
];
const frameOf = (scale) => frames[+(scale.y < 0.97)];

// Hang the arms from the turning shoulders. `swing` scales how far they go and
// `wide` carries them clear of a broad back and hips.
export function swingArms(p, clip, u, amount, { swing = 1, wide = 0.05, scale, weight = 1 }) {
  const { shoulder, arm } = frameOf(scale);
  const s = Math.sin(p.twist),
    c = Math.cos(p.twist);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const row = read(clip.rows, u + i / 2);
    const [x, y, z, ex, ey, ez] = row
      .slice(7)
      .map((n, k) => mix(clip.arms[k], n, amount * (k === 2 ? swing : 1)));
    const reach = new Vector3(d * x, y, z).multiplyScalar(arm);
    const lean = Math.sin(p.spine);
    const at = new Vector3(
      d * (shoulder[0] * c + wide) + shoulder[2] * s,
      shoulder[1] + d * shoulder[0] * p.chestRoll,
      shoulder[2] * c - d * shoulder[0] * s + shoulder[1] * lean * 0.75,
    );
    p.hands[i].lerp(at.add(reach), weight);
    p.elbows[i].lerp(new Vector3(d * (ex + 0.25), ey, ez), weight);
  }
}

// Walk or run along `at`, the path of the hips. The boots land on the beats of
// `gait` (the first after `start`, then every `step`), heel first when walking,
// stay where they landed while the hips pass over them, and leave from the ball.
export function stride(
  p,
  at,
  t,
  scale,
  { clip = walk, gait, spacing = 0.1, turnout = 0.09, sway = 0.02, knees = 0.02 },
) {
  const cycle = 2 * gait.step;
  const heavy = heft(scale);
  const { off } = clip;
  // Quicker steps spend a smaller share of the stride on the floor.
  const lift = gait.off ?? off;
  const table = (u) => (u < lift ? (u / lift) * off : off + ((u - lift) / (1 - lift)) * (1 - off));
  const under = clip.under * (lift / off);
  const wide = spacing + 0.018 * heavy;
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const lead = wrap((t - gait.start - gait.swing * gait.step) / cycle);
  const sizes = [];
  const boots = [0, 1].map((i) => {
    const d = i ? -1 : 1;
    const u = wrap(lead - i / 2);
    const landed = t - u * cycle;
    const plant = (n) => anchor(at, landed + (n + under) * cycle, d * wide * scale.x, 0);
    const [last, here, next] = [-1, 0, 1].map(plant);
    const size = (a, b) => ramped(Math.hypot(b.x - a.x, b.z - a.z) / clip.stride, 0.05, 0.75);
    const share = mix(size(last, here), size(here, next), ramped(u, 0.12, 0.4));
    sizes.push(share);
    const row = read(clip.rows, table(u), 1);
    const flying = u > lift;
    const pitch = row[0] * share;
    const bend = Math.max(0, Math.min(toeBend, pitch)) * (1 - ramped(u, lift, lift + 0.15));
    // Roll out of the last footfall and into the next one.
    const leaving = rocker(read(clip.rows, off, 1)[0] * share),
      landing = rocker(clip.rows[0][0] * share);
    const way = flying ? Math.max(0, row[1]) : 0;
    const roll = rocker(pitch);
    const forward = flying ? mix(leaving[0], landing[0], way) : roll[0];
    const x = mix(here.x, next.x, way),
      z = mix(here.z, next.z, way);
    const up =
      roll[1] +
      (flying
        ? (row[2] + knees * Math.sin((Math.PI * (u - lift)) / (1 - lift)) ** 2) * share * (1 - 0.15 * heavy)
        : 0);
    return { d, x, z, yaw: mix(here.yaw, next.yaw, way), forward, up, pitch, bend, share };
  });
  const amount = (sizes[0] + sizes[1]) / 2;
  const body = read(clip.rows, table(lead));
  // Over the standing leg, then across to the other.
  const across = amount * (sway + 0.012 * heavy) * Math.sin(2 * Math.PI * (lead + 0.02));
  p.x -= s * across;
  p.z -= c * across;
  p.y += body[3] * amount * (1 - 0.2 * heavy);
  p.twist = body[4] * amount * (1 - 0.15 * heavy);
  p.chestRoll = body[5] * amount * 0.8;
  p.spine += body[6] * amount;
  // The hip goes forward with its leg, and drops on the side in the air.
  p.hipYaw = -clip.hips[0] * amount * Math.cos(2 * Math.PI * lead);
  p.hipRoll = clip.hips[1] * amount * (1 + 0.35 * heavy) * Math.sin(2 * Math.PI * (lead + 0.04));
  boots.forEach((b, i) => {
    const slope = p.rampScale
      ? Math.atan((rampHeight(b.z - 0.084) - rampHeight(b.z + 0.25)) / (0.334 * scale.y))
      : 0;
    const floor = p.rampScale ? rampHeight(b.z) / scale.y : 0;
    const toe = b.d * turnout + b.yaw - p.yaw;
    const x = b.x - p.x,
      z = b.z - p.z;
    // The roll follows the boot's own heading and the slope under it.
    const along = b.forward * Math.cos(slope) + (b.up + soleDepth) * Math.sin(slope);
    p.feet[i].set(
      (-s * x - c * z) / scale.x + along * Math.sin(toe),
      floor + (b.up + soleDepth) * Math.cos(slope) - b.forward * Math.sin(slope),
      c * x - s * z + along * Math.cos(toe),
    );
    p.toe[i] = toe;
    p.shoe[i] = slope + b.pitch;
    p.flex[i] = b.bend;
  });
  return { lead: table(lead), amount };
}

// The hips come down as far as the longer leg needs, before a knee locks.
export function settleHips(p, scale) {
  const longest = frameOf(scale).leg;
  let limit = Infinity;
  for (const i of [0, 1]) {
    const f = p.feet[i],
      d = i ? -1 : 1;
    const x = f.x - d * 0.13 * Math.cos(p.hipYaw),
      z = f.z + d * 0.13 * Math.sin(p.hipYaw);
    limit = Math.min(
      limit,
      f.y + Math.sqrt(Math.max(0, longest ** 2 - x * x - z * z)) - d * 0.13 * p.hipRoll,
    );
  }
  // Ease into the limit, so a leg never snaps straight.
  const over = p.y - limit;
  p.y -= over > 0.01 ? over : over > -0.01 ? (over + 0.01) ** 2 / 0.04 : 0;
}

// How worn out somebody looks. Most matches run from a fifth to a half on the
// fatigue scale, so the posture changes over that stretch: upright and quick to
// begin with, then the guard sinks, the back rounds and the chest heaves.
export const worn = (fatigue) => ramped(fatigue, 0.12, 0.62);

// Nobody stands still on guard. The weight goes from foot to foot, the hips and
// shoulders follow it, and the chest breathes, slowly when fresh and twice as
// fast when blown. A heavyweight shifts more weight more slowly. The boots keep
// their places. `side` keeps the two from moving together.
export function poise(p, time, scale, { side = 0, tired = 0, weight = 1 } = {}) {
  const heavy = heft(scale);
  const { rows, rate } = guard;
  const [x, z, y, hipYaw, hipRoll, twist, chestRoll, lean] = read(
    rows,
    (time * rate * (1 - 0.22 * heavy)) / rows.length + 0.41 * side,
  );
  const amount = weight * (1 + 0.3 * tired);
  const dx = x * amount * (1 + 0.45 * heavy),
    dz = z * amount,
    dy = y * amount * 0.8;
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  p.x += c * dz - s * dx * scale.x;
  p.z += -s * dz - c * dx * scale.x;
  p.y += dy;
  for (const foot of p.feet) {
    foot.x -= dx;
    foot.y -= dy;
    foot.z -= dz;
  }
  p.hipYaw += hipYaw * amount;
  p.hipRoll += hipRoll * amount;
  p.twist += twist * amount;
  p.chestRoll += chestRoll * amount;
  p.spine += lean * amount;
  const slow = Math.sin(2.35 * time + 2 * side),
    fast = Math.sin(4.7 * time + 4 * side);
  const breath = weight * mix(0.011 * slow, 0.03 * fast, tired);
  p.spine -= breath;
  p.nod += 0.5 * breath;
  // The shoulders ride up with a heavy breath, and the guard with them.
  for (const i of [0, 1])
    p.hands[i].y += weight * (0.35 * breath + 0.012 * Math.sin(3.1 * time + 2 * i + side));
}
