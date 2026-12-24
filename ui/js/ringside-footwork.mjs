import clips from "./ringside-clips.mjs";
import { soleCorners, soleDepth } from "./ringside-boots.mjs";

const mix = (a, b, u) => a + (b - a) * u;
const clamp = (x, limit) => Math.max(-limit, Math.min(x, limit));
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export function sample(rows, u) {
  const at = Math.max(0, Math.min(1, u)) * (rows.length - 1),
    i = Math.min(rows.length - 2, Math.floor(at));
  return rows[i].map((x, j) => mix(x, rows[i + 1][j], at - i));
}

// The top edge of the inclined slab meets the deck beside the entrance portal.
export const ramp = { edge: -14.52, end: -4.78, top: 0.285, pitch: 0.129 };
// The other two ways to the ring are flat from end to end: an aisle along the
// floor, and a runway level with the canvas. The stage stands lower for them.
export const flatRamps = { level: -0.98, runway: 0 };

// A raised walkway runs flat from the stage, over the heads of the crowd, then
// comes down to the floor by the ring. The stage stands `run` metres further
// away for it. The way over the edge is rounded, `soft` metres either side of
// the `brow`. Everything is measured from the ring.
const fall = 0.19,
  crest = 1.5;
export const highWalk = {
  crest,
  fall,
  brow: ramp.end - (crest - ramp.top + (ramp.end - ramp.edge) * Math.tan(ramp.pitch)) / fall,
  soft: 0.8,
  run: 13,
  // The second shot of the walk starts just short of the brow, with the ring
  // this much further off than usual.
  pick: 4.6,
};
export function highHeight(z) {
  const { brow, soft } = highWalk,
    u = z - brow;
  return crest - fall * (u <= -soft ? 0 : u >= soft ? u : (u + soft) ** 2 / (4 * soft));
}
// The height of the way to the ring in a room, measured from the ring.
export function wayHeight({ design, run, rise, pitch }) {
  if (design.ramp === "high") return highHeight;
  const tan = Math.tan(pitch);
  return (z) => ramp.top + rise - Math.max(0, z - (ramp.edge - run)) * tan;
}

let flat, raised;
// The kind of ramp, and where the hall has been moved to for the shot. For
// things that stand with the stage it is the hall seen from the stage.
export function useRamp(kind, { y = 0, z = 0 } = {}) {
  flat = flatRamps[kind] === undefined ? undefined : flatRamps[kind] + y;
  raised = kind === "high" ? { y, z } : null;
}
export const rampHeight = (z) =>
  raised
    ? highHeight(z - raised.z) + raised.y
    : (flat ?? ramp.top - Math.max(0, z - ramp.edge) * Math.tan(ramp.pitch));

// Walk at a sustainable stride length after pushing off from the stage.
// Integrate a smooth acceleration instead of easing to a stop at the cut.
export function walkPosition(t) {
  const time = Math.max(0, t);
  const duration = 0.72;
  const u = Math.min(1, time / duration);
  const travel = time > duration ? time - duration / 2 : duration * u ** 3 * (1 - u / 2);
  return -16.01 + 2.13 * travel;
}

// Solve for the ankle height using the lowest corner of the rotated sole.
// During a ramp entrance the rig's forward axis is world Z. Each corner
// can be on a different side of the join between the two surfaces.
export function bootFloor(p, foot, d, q) {
  const { x, y, z, w } = q;
  const yx = 2 * (x * y + z * w),
    yy = 1 - 2 * (x * x + z * z),
    yz = 2 * (y * z - x * w);
  const xx = 1 - 2 * (y * y + z * z),
    xy = 2 * (x * y - z * w),
    xz = 2 * (x * z + y * w);
  const zx = 2 * (x * z - y * w),
    zy = 2 * (y * z + x * w),
    zz = 1 - 2 * (x * x + y * y);
  let height = -Infinity;
  for (const [a, h, b] of soleCorners(p.flex?.[d > 0 ? 0 : 1])) {
    const floor = p.rampScale
      ? rampHeight(p.z + foot.z + zx * d * a + zy * h + zz * b) / p.rampScale
      : p.canvasFloor
        ? p.canvasFloor(
            foot.x + xx * d * a + xy * h + xz * b,
            foot.z + zx * d * a + zy * h + zz * b,
          )
        : p.floor || 0;
    height = Math.max(height, floor - yx * d * a - yy * h - yz * b);
  }
  // A kneeling pinner can balance on the toe box past the sole's edge.
  return height - p.y + (p.pinToe || 0) * Math.max(0, -yz);
}

// A contact is a point on the floor with its own heading, including the
// wrestler's stance offset at footfall. All phases can be sampled on seek.
export function anchor(at, t, across, lead) {
  const { x, z, yaw } = at(t);
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  return { x: x - s * across + c * lead, z: z - c * across - s * lead, yaw };
}

// Between exchanges, bring the lead foot in first and follow with the
// rear foot. Reversing the blend steps back out in the opposite order.
// Evaluate both ankles in ring space before the root is blended.
export function transitionSteps(p, q, w, scale) {
  const yaw = mix(p.yaw, q.yaw, w);
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const place = (pose, i) => {
    const f = pose.feet[i],
      a = Math.sin(pose.yaw),
      b = Math.cos(pose.yaw);
    return {
      x: pose.x - a * f.x * scale.x + b * f.z,
      y: pose.y + f.y,
      z: pose.z - b * f.x * scale.x - a * f.z,
    };
  };
  for (const i of [0, 1]) {
    const from = place(p, i),
      to = place(q, i);
    const phase = Math.max(0, Math.min(1, (w - i * 0.5) * 2));
    // Lift the moving foot before transferring its horizontal weight,
    // land after the transfer, and leave tiny stance adjustments alone.
    // Both phases are sampled solely from the blend clock, not last frame.
    const step = smooth((phase - 0.18) / 0.64);
    const travel = Math.hypot(to.x - from.x, to.z - from.z);
    const lift =
      smooth(phase / 0.18) * (1 - smooth((phase - 0.82) / 0.18)) *
      (0.86 + 0.14 * Math.sin(Math.PI * phase)) * Math.min(1, travel / 0.44);
    const x = mix(from.x, to.x, step) - mix(p.x, q.x, w);
    const z = mix(from.z, to.z, step) - mix(p.z, q.z, w);
    p.feet[i].set(
      (-s * x - c * z) / scale.x,
      mix(from.y, to.y, step) + 0.092 * lift - mix(p.y, q.y, w),
      c * x - s * z,
    );
    p.toe[i] = mix(p.yaw + p.toe[i], q.yaw + q.toe[i], step) - yaw;
    p.shoe[i] = mix(p.shoe[i], q.shoe[i], step) + 0.127 * lift;
  }
}

export function footwork(p, at, t, scale, { phase = 0, spacing = 0.175, lead = 0.158, sway = 0, gait } = {}) {
  const walking = !!p.rampScale;
  const step = gait?.step ?? 0.305;
  const cycle = 2 * step;
  const swing = step * (gait?.swing ?? 0.89);
  const halfStance = (cycle - swing) / 2;
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const before = at(t - 0.085),
    after = at(t + 0.085);
  const speed = Math.min(1, Math.hypot(after.x - before.x, after.z - before.z) / (walking ? 0.36 : 0.155));
  const shift = -sway * speed * Math.sin(((t + phase) * Math.PI) / step);
  p.x -= s * shift;
  p.z -= c * shift;
  // Only somebody upright walks from the hips. Falling, the pose has its own.
  const upright =
    smooth((p.y - (p.floor || 0) - 0.7) / 0.12) * (1 - smooth((Math.abs(p.pitch || 0) - 0.15) / 0.35));
  for (let i = 0; i < 2; i++) {
    const d = i ? -1 : 1;
    const offset = step * i - phase;
    const start = Math.floor((t - offset) / cycle) * cycle + offset;
    const u = Math.min(1, (t - start) / swing);
    const plant = (time) => anchor(at, time, d * spacing * scale.x, d * lead);
    const a = plant(start - halfStance),
      b = plant(start + cycle - halfStance);
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const mid = (a.yaw + b.yaw) / 2;
    const forward = dx * Math.cos(mid) - dz * Math.sin(mid);
    const lateral = -dx * Math.sin(mid) - dz * Math.cos(mid);
    const direction =
      Math.abs(lateral) > Math.abs(forward) ? "sidestep" : forward > 0 ? "advance" : "retreat";
    const [travel, heel, bob] = sample(clips[direction], u);
    // Ease into and out of double support. A retreat leads with the toes.
    const f = mix(travel, smooth(u), walking ? 0.8 : 0.49);
    const stride = Math.min(1, Math.hypot(dx, dz) / 0.55 + Math.abs(b.yaw - a.yaw) * 0.39);
    const x = mix(a.x, b.x, f) - p.x,
      z = mix(a.z, b.z, f) - p.z;
    const reach = d * spacing;
    const across = (-s * x - c * z) / scale.x;
    const angle = clamp(mix(a.yaw, b.yaw, f) - p.yaw, 0.49);
    const arc = Math.sin(Math.PI * u) ** 2;
    const roll =
      stride *
      arc *
      Math.cos(Math.PI * u) *
      (direction === "advance" ? 0.68 : direction === "retreat" ? -0.42 : 0.091);
    const pitch = walking
      ? Math.atan((rampHeight(p.z + z - 0.084) - rampHeight(p.z + z + 0.25)) / (0.334 * scale.y))
      : 0;
    p.toe[i] = walking ? 0 : d * 0.12 + Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle));
    p.shoe[i] = pitch + roll;
    const lift = (0.68 * heel + 0.017 * arc) * stride + Math.max(0.25 * roll, -0.084 * roll);
    const floor = walking ? rampHeight(p.z + z) / scale.y : 0;
    p.feet[i].set(
      reach + clamp(across - reach, 0.148),
      floor + soleDepth + lift,
      clamp(c * x - s * z, 0.427),
    );
    p.y += bob * stride * 0.53;
    // The hip goes with its own leg and drops while that leg is in the air.
    // The shoulders turn the other way.
    const ahead = direction === "advance" ? 1 : direction === "retreat" ? -1 : 0;
    p.twist += d * arc * stride * (ahead < 0 ? -0.03 : 0.067);
    p.hipYaw -= d * ahead * arc * stride * 0.1 * upright;
    p.hipRoll -= d * arc * stride * 0.045 * upright;
  }
  // Let the pelvis yield slightly on a long step, before the knee runs
  // out of extension. Leave the authored airborne and mat poses alone.
  const height = p.y - (p.floor || 0);
  if (walking || (height > 0.79 && height < 1 && Math.abs(p.pitch) < 0.08)) {
    for (let i = 0; i < 2; i++) {
      const f = p.feet[i];
      const limit = f.y + Math.sqrt(Math.max(0, 0.914 ** 2 - (f.x - (i ? -0.13 : 0.13)) ** 2 - f.z ** 2));
      p.y -= Math.max(0, p.y - limit) * (walking ? 1 : smooth((1 - height) / 0.047));
    }
  }
  for (const foot of p.feet) foot.y -= p.y;
}
