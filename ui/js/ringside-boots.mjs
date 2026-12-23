import * as T from "../vendor/three/three.module.min.js";

// Metres from the left ankle pivot, mirrored across X for the right boot.
// Heel, arch, ball and toe share these contact points with the leg solver.
export const soleDepth = 0.09;
export const soleOutline = [
  [-0.007, -0.084],
  [0.017, -0.084],
  [0.036, -0.067],
  [0.049, -0.041],
  [0.053, 0],
  [0.062, 0.061],
  [0.072, 0.115],
  [0.073, 0.144],
  [0.067, 0.178],
  [0.056, 0.207],
  [0.038, 0.231],
  [0.016, 0.246],
  [-0.006, 0.25],
  [-0.026, 0.247],
  [-0.04, 0.234],
  [-0.046, 0.218],
  [-0.049, 0.184],
  [-0.048, 0.144],
  [-0.042, 0.099],
  [-0.036, 0.055],
  [-0.035, 0.003],
  [-0.034, -0.035],
  [-0.031, -0.061],
  [-0.022, -0.078],
];

// The boot bends across the ball of the foot, this far ahead of the ankle.
// `soleCorners` are the same points with the toes bent up from there.
export const ball = 0.155;
const flat = soleOutline.map(([x, z]) => [x, -soleDepth, z]);
export function soleCorners(bend = 0) {
  if (!bend) return flat;
  const s = Math.sin(bend),
    c = Math.cos(bend);
  return flat.map(([x, y, z]) => (z > ball ? [x, y + (z - ball) * s, ball + (z - ball) * c] : [x, y, z]));
}

// One indexed pair for each skeleton. Loft from the sole over the instep and up
// the shin, closing on the leg so the painted shaft carries straight on. Rows
// give heel and toe Z, height at heel and toe, roundness, amount of team colour
// and trim, then half the width once round. The foot is wider than the ankle.
const layers = [
  [-0.084, 0.25, -soleDepth, -soleDepth, 0, -0.55, 0, 0.05],
  [-0.084, 0.25, -0.083, -0.083, 0, -0.35, 0, 0.05],
  [-0.083, 0.249, -0.08, -0.08, 0, 0, 0.58, 0.05],
  [-0.083, 0.249, -0.077, -0.077, 0, 0, 0.38, 0.05],
  [-0.083, 0.249, -0.074, -0.074, 0, 0, 0, 0.05],
  [-0.082, 0.246, -0.052, -0.057, 0.05, 0, 0, 0.05],
  [-0.081, 0.232, -0.026, -0.044, 0.14, 0, 0, 0.049],
  [-0.079, 0.196, -0.004, -0.031, 0.28, 0.4, 0, 0.048],
  [-0.077, 0.156, 0.016, -0.015, 0.44, 0.85, 0, 0.047],
  [-0.075, 0.12, 0.034, 0.006, 0.62, 0.85, 0, 0.046],
  [-0.073, 0.091, 0.052, 0.033, 0.78, 0.85, 0, 0.045],
  [-0.068, 0.068, 0.07, 0.061, 0.91, 0.85, 0, 0.042],
  [-0.065, 0.055, 0.089, 0.086, 1, 0.85, 0, 0.04],
  [-0.063, 0.048, 0.108, 0.107, 1, 0.85, 0, 0.038],
  [-0.061, 0.043, 0.128, 0.128, 1, 0.85, 0, 0.0365],
  [-0.048, 0.031, 0.142, 0.142, 1, 0.85, 0, 0.026],
];

// The leg leans in a little by the top of the loft.
const lean = 0.025;

export function boots(pivots) {
  const positions = [],
    uv = [],
    joints = [],
    weights = [],
    fold = [],
    indices = [];
  const n = soleOutline.length;
  for (const [ankle, sign] of [
    [10, 1],
    [16, -1],
  ]) {
    const pivot = pivots[ankle];
    function point(x, y, z, colour, trim) {
      const index = positions.length / 3;
      positions.push(pivot.x + sign * x, pivot.y + y, pivot.z + z);
      uv.push(colour, trim);
      // Toe and outsole follow the foot rigidly. The collar rides up
      // the shin, so a crouch does not open a seam at the instep.
      const ankleBend = T.MathUtils.smoothstep(y, -0.04, 0.1);
      const shin = Math.round(255 * ankleBend * (1 - T.MathUtils.smoothstep(z, 0.072, 0.159)));
      joints.push(ankle, ankle - 1, 0, 0);
      weights.push(255 - shin, shin, 0, 0);
      // How far this point goes with the toes, and where it is from the crease.
      fold.push(T.MathUtils.smoothstep(z, ball - 0.02, ball + 0.023), y + soleDepth, z - ball);
      return index;
    }
    function face(a, b, c) {
      if (sign > 0) indices.push(a, b, c);
      else indices.push(a, c, b);
    }
    const rings = layers.map(([back, front, heel, toe, round, colour, trim, wide]) =>
      soleOutline.map(([x, z], i) => {
        const u = (z + 0.084) / 0.334;
        const a = ((i - 0.5) * 2 * Math.PI) / n;
        const y = T.MathUtils.lerp(heel, toe, T.MathUtils.smoothstep(u, 0.26, 0.88));
        const side = T.MathUtils.lerp(x, wide * Math.sin(a), round) - lean * Math.max(0, y);
        const forward = T.MathUtils.lerp(u, 0.5 - 0.5 * Math.cos(a), round);
        return point(side, y, T.MathUtils.lerp(back, front, forward), colour, trim);
      }),
    );
    const sole = point(0, -soleDepth, 0.09, -0.67, 0);
    const collar = point(-lean * 0.13, 0.13, 0, 0.85, 0);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      face(sole, rings[0][i], rings[0][j]);
      face(collar, rings.at(-1)[j], rings.at(-1)[i]);
      for (let k = 1; k < rings.length; k++) {
        const a = rings[k - 1],
          b = rings[k];
        face(a[i], b[i], a[j]);
        face(a[j], b[i], b[j]);
      }
    }
    // Cross the tongue in short strips following its curved surface.
    const lace = (k, i, r) => {
      const a = rings[k][i] * 3,
        b = rings[k + 1][i] * 3;
      const at = (j) => T.MathUtils.lerp(positions[a + j], positions[b + j], r);
      return point((at(0) - pivot.x) * sign, at(1) - pivot.y + 0.002, at(2) - pivot.z + 0.002, 0.15, 0.85);
    };
    for (let k = 8; k < 13; k++) {
      for (const d of [-1, 1]) {
        let last;
        for (let i = 10; i <= 14; i++) {
          const u = 0.5 + d * 0.185 * (i - 12);
          const edge = [lace(k, i, u - 0.09), lace(k, i, u + 0.09)];
          if (last) {
            face(last[0], last[1], edge[0]);
            face(edge[0], last[1], edge[1]);
          }
          last = edge;
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("joints", new T.Uint8BufferAttribute(joints, 4));
  g.setAttribute("weights", new T.Uint8BufferAttribute(weights, 4, true));
  g.setAttribute("fold", new T.Float32BufferAttribute(fold, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
