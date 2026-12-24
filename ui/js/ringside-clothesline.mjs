// Both performers use the strike and landing cues as their clock. Sampling
// either side in isolation must give the same pose as playing through.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { ring } from "./ring-plan.mjs";
import { heft, run as running, settleHips, stride, swingArms } from "./ringside-gaits.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const across = v(1, 0, 0);
const mix = (a, b, u) => a + (b - a) * u;
function smooth(t, a, b) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
const pulse = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));
const sinceHit = (beat, u) => (u - beat.hits[0][0]) * beat.length;

// Back into the ropes, sink into them and come off at a run. Drive past the
// opponent's shoulder in a separate lane, faster all the way to contact, then
// brake over the next two steps. `sunk` is where the ropes give the most.
// In a bigger ring the ropes are further off. The run is longer by that much and
// starts harder, but meets the opponent at the same place and speed.
const near = { sunk: 0.462, x: -2.42, z: 1.22, x1: 0.172, z1: 0.566, rise: 1.85, brake: 0.44 };
const off = {
  ...near,
  get x() {
    return near.x - ring.corner / 2;
  },
  get z() {
    return near.z + ring.corner / 2;
  },
  get rise() {
    return (near.rise * (near.x1 - near.x)) / (near.x1 - this.x);
  },
};
const runTime = (beat) => (beat.hits[0][0] - off.sunk) * beat.length;
export function linePath(lead, beat, u) {
  if (!lead) {
    const guard = pulse(u, 0.199, 0.424, 0.559, 0.684);
    return { x: -0.516, y: 0.915 - 0.042 * guard, z: 0, yaw: 0.226 * guard };
  }
  const t = sinceHit(beat, u);
  const time = runTime(beat);
  const back = 0.88 * smooth(u, 0.153, 0.392) + 0.12 * smooth(u, 0.36, off.sunk);
  const run = Math.min(1, Math.max(0, 1 + t / time));
  const drive = run ** off.rise;
  const length = off.x1 - off.x;
  const speed = (off.rise * length) / time;
  const step = Math.min(off.brake, Math.max(0, t));
  const reset = smooth(u, 0.762, 0.88);
  const lane = smooth(run, 0.04, 0.94);
  return {
    x:
      -0.494 +
      ((off.x + 0.494) * back + length * drive + speed * step * (1 - step / (2 * off.brake))) * (1 - reset),
    z: (off.z * back + (off.z1 - off.z) * lane + 0.214 * smooth(t, 0.01, 0.45)) * (1 - smooth(u, 0.79, 0.88)),
    y: 0.92 - 0.111 * pulse(u, 0.153, 0.394, off.sunk, 0.56) - 0.049 * pulse(t, -0.39, -0.195, -0.16, -0.01),
    yaw:
      0.42 * back -
      0.16 * smooth(run, 0, 0.3) -
      0.26 * smooth(run, 0.45, 0.96) +
      0.64 * pulse(u, 0.699, 0.767, 0.795, 0.873),
  };
}

// How much of the wrestler is running rather than on guard. The boots change
// over one at a time, sunk in the ropes and again while braking.
export function runShare(beat, u) {
  const t = sinceHit(beat, u);
  return smooth(1 + t / runTime(beat), -0.16, 0.06) * (1 - smooth(t, 0.1, 0.52));
}
// The run itself: knees up, elbows bent and driving, chest turning against the
// hips and leaning into it. The boot across from the swinging arm is down at
// contact.
export function runUp(p, path, beat, u, scale, wear) {
  const at = (time) => path(time / beat.length);
  const hit = beat.hits[0][0] * beat.length;
  const time = u * beat.length;
  const pace = 0.33 + 0.02 * heft(scale) + 0.015 * wear;
  const start = hit - 0.055 - pace;
  Object.assign(p, at(time));
  p.y = 0.995 - 0.03 * wear;
  p.twist = 0;
  const { lead, amount } = stride(p, at, time, scale, {
    clip: running,
    gait: { start, step: pace, swing: 0 },
    spacing: 0.085,
    turnout: 0.06,
    sway: 0.026,
    knees: 0.07 * (1 - 0.5 * wear),
  });
  p.spine = 0.07 + (0.27 + 0.09 * wear) * amount;
  p.nod = -0.16 * amount;
  settleHips(p, scale);
  p.y -= 0.045 * pulse(time - hit, -0.39, -0.195, -0.16, -0.01);
  for (const foot of p.feet) foot.y -= p.y;
  swingArms(p, running, lead, amount, { scale, wide: 0.05, swing: 1.15 - 0.3 * wear });
  for (const i of [0, 1]) {
    p.curl[i] = 0.62;
    p.tension[i] = 0.4 * amount;
  }
  return p;
}

export function sweep(p, t) {
  const load = pulse(t, -0.6, -0.27, -0.105, 0.005);
  const swing = pulse(t, -0.285, -0.025, 0.09, 0.48);
  const follow = pulse(t, 0.04, 0.29, 0.465, 0.93);
  p.twist += 0.38 * load - 0.105 * swing - 0.36 * follow;
  p.spine = mix(p.spine, 0.074, swing) + 0.102 * load + 0.108 * follow;
  p.nod += 0.23 * follow;
  p.look += 0.56 * follow;
  p.hands[0]
    .lerp(v(0.757, 0.405, -0.139), load)
    .lerp(v(0.819, 0.524, 0.211), swing)
    .lerp(v(0.562, 0.118, 0.516), follow);
  p.hands[1]
    .lerp(v(-0.21, 0.295, 0.475), load)
    .lerp(v(-0.319, 0.26, 0.192), swing)
    .lerp(v(-0.384, 0.204, 0.259), follow);
  p.elbows[0].lerp(v(0.24, -0.63, -1), swing);
  p.curl[0] = mix(p.curl[0], 0.233, swing);
  p.tension[0] = 0.88 * swing;
  p.roll[0] += 0.32 * swing;
}

export function clothesline(p, lead, { u, beat }) {
  const t = sinceHit(beat, u);
  if (lead) return sweep(p, t);
  // Pick up the runner from the ropes and lower the guard on approach.
  const track = pulse(u, 0.18, 0.402, 0.678, 0.704);
  p.look += 0.424 * track;
  p.twist += 0.195 * pulse(u, 0.215, 0.418, 0.601, 0.679);
  knockDown(p, beat, u);
}

// Off their feet and on to the back, a moment lying there, and up again by way
// of one hand and one knee. The boots of somebody standing still are the last
// to leave the canvas, so the body goes back `travel` metres over them. A runner
// goes on by that much instead, with the feet already in the air.
export function knockDown(p, beat, u, { travel: carry = 0.594, running = false } = {}) {
  const t = sinceHit(beat, u);
  const elapsed = (u - beat.landing) * beat.length;
  const fall = Math.max(0, Math.min(1, t / ((beat.landing - beat.hits[0][0]) * beat.length)));
  // The strike comes late in the exchange. Stay down a beat longer, more
  // so when tired, and finish standing while the guard hands over to the
  // next move. The get-up keeps its order on this slower clock.
  const stir = 0.796 + 0.02 * (beat.fatigue?.[1 - beat.offense] ?? 0);
  const g =
    u <= 0.77
      ? u
      : u < stir
        ? 0.77 + (0.005 * (u - 0.77)) / (stir - 0.77)
        : 0.775 + (0.105 * (u - stir)) / (0.975 - stir);
  const down = pulse(g, beat.hits[0][0], beat.landing, 0.78, 0.84);
  const sit = pulse(g, 0.773, 0.816, 0.819, 0.853);
  const kneel = pulse(g, 0.805, 0.845, 0.847, 0.88);
  const recover = smooth(g, 0.806, 0.88);
  const brace = pulse(t, -0.282, -0.04, 0, 0.177);
  const flat = smooth(t, 0.046, 0.312) * (1 - smooth(g, 0.813, 0.861));
  // Accelerate into the mat. A brief compression precedes the smaller,
  // delayed rebounds of the hips, open palms and finally the heels.
  const spring = pulse(elapsed, 0.022, 0.11, 0.123, 0.25);
  const mat = 0.152 - 0.012 * pulse(elapsed, 0, 0.019, 0.023, 0.062) + 0.036 * spring;
  const height = mix(0.915, mat, fall ** 2);
  // Rise where the fall ended. The handover into the next exchange walks
  // back in on planted boots, where a return here would glide on one knee.
  const travel = carry * smooth(t, 0, 0.48);
  p.x -= travel * Math.cos(p.yaw);
  p.z += travel * Math.sin(p.yaw);
  p.y = mix(p.y, height + 0.108 * sit, smooth(t, -0.08, 0) * (1 - recover));
  p.pitch = (-Math.PI / 2) * down - 0.151 * sit + 0.201 * kneel;
  // The chin tucks on contact, then the receiver rolls away from the
  // outstretched arm and uses that palm to push into the seated pose.
  const roll = pulse(elapsed, 0.04, 0.291, 0.461, 0.806);
  p.nod += 0.253 * down + 0.132 * sit + 0.118 * pulse(elapsed, -0.091, 0.012, 0.033, 0.182);
  p.twist = p.twist * (1 - flat) + beat.variant * (0.181 * roll + 0.137 * sit);
  p.look += beat.variant * 0.292 * roll;
  p.spine = mix(p.spine, 0.015 + 0.129 * roll, flat) + 0.286 * sit + 0.21 * kneel;
  const draw = pulse(g, 0.782, 0.811, 0.84, 0.88);
  const plant = pulse(g, 0.799, 0.853, 0.854, 0.88);
  const heel = running ? 0 : pulse(t, 0, 0.064, 0.093, 0.211);
  const lift = running ? 1.9 * pulse(t, 0, 0.17, 0.2, 0.4) : pulse(t, 0.081, 0.29, 0.299, 0.412);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const first = d === beat.variant;
    const lag = first ? 0 : 0.061;
    const rebound = pulse(elapsed, 0.027 + lag, 0.124 + lag, 0.161 + lag, 0.363 + lag);
    p.hands[i].lerp(v(0.202 * d, 0.214, 0.268), brace);
    p.hands[i].lerp(
      v(0.504 * d, 0.136, -0.053 + 0.098 * rebound - 0.039 * pulse(elapsed, -0.083, 0.013, 0.04, 0.126)),
      flat,
    );
    if (first) p.hands[i].lerp(v(d * 0.612, 0.258, -0.02), roll);
    else p.hands[i].lerp(v(d * 0.142, 0.456, 0.29), roll);
    p.hands[i].lerp(first ? v(d * 0.319, -0.063, -0.127) : v(d * 0.219, 0.261, 0.28), sit);
    // Push up off the front knee. The hand that was on the mat comes to it
    // round the outside of the thigh, and the other knee passes under its arm.
    p.hands[i].lerp(first ? v(d * 0.3, 0.33, 0.36) : v(d * 0.293, 0.2, 0.416), kneel);
    if (first && g > 0.819) p.hands[i].x += d * 0.8 * sit * (1 - sit);
    if (!first) p.hands[i].y += 0.17 * pulse(g, 0.808, 0.826, 0.832, 0.846);
    p.hands[i].applyAxisAngle(across, p.pitch);
    p.elbows[i].x += d * (flat + 0.69 * sit);
    p.curl[i] = mix(p.curl[i], 0.115, flat);
    const kick = pulse(elapsed, -0.078, 0.141 + lag, 0.182 + lag, 0.39 + lag);
    const tuck = first ? 0.253 : 0.112;
    const swing = first ? 0.489 : 0.305;
    const leg = v(d * 0.183, -0.88 + tuck * kick, -0.042 + swing * kick).applyAxisAngle(across, p.pitch);

    // Let the hips go first, keeping the heels down for the initial
    // shoulder check. Draw the trailing boot in under the hip to stand.
    leg.lerp(v(d * 0.189, 0.094 - p.y, 0.703 + d * 0.139), draw);
    p.feet[i].z += travel * heel;
    p.feet[i].y = mix(p.feet[i].y, 0.09 - p.y, heel);
    p.feet[i].lerp(leg, smooth(t, 0.064, 0.287) * (1 - smooth(g, 0.837, 0.875)));
    if (lift) p.feet[i].y = Math.max(p.feet[i].y, 0.09 - p.y + (i ? 0.193 : 0.144) * lift);
    p.feet[i].lerp(v(d * 0.241, 0.09 - p.y, 0.074 + d * 0.277), plant);
    p.knees[i].x += d * (0.64 * kneel + 0.258 * kick);
    p.shoe[i] += 0.236 * kick + (i ? 0.69 : -0.21) * kneel;
  }
}

// Aim the wrist beyond the far shoulder so the inside of the arm meets
// the upper chest. The contact stays on the receiver as they tip back.
export function lineContact(a, b, { u, beat }) {
  const t = sinceHit(beat, u);
  const w = pulse(t, -0.13, -0.02, 0.042, 0.145);
  if (!w) return;
  const lateral = b.shoulders[1].clone().sub(b.shoulders[0]).normalize();
  const reach = 0.3 + (a.scale.x - 1) * 0.53;
  const target = b.chest.clone().lerp(b.neck, 0.18).addScaledVector(lateral, reach);
  target.x += (beat.offense ? 1 : -1) * 0.186;
  a.reach(a.p.hands[0], target, w);
}
