// Ring space uses +X as forward at yaw zero. One phase unit is a step,
// two are a full stride. Changing pace never restarts the leading leg.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { soleDepth } from "./ringside-boots.mjs";

const mix = (a, b, w) => a + (b - a) * w;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function ease(v, a, b) {
  const u = clamp((v - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
}
const point = (x, y, z) => new Vector3(x, y, z);
const limit = 2.46;
const inside = (v) => clamp(v, -limit, limit);

// Common to an authored route and live input. The hands counter-swing,
// the eyes anticipate a turn, and fatigue shortens the arm drive before
// the chest drops. Keep the gait clock running through the weight shift.
export function stride(p, motion, weight = 1) {
  if (!weight) return;
  const { vx, vz, spin, phase, wear, time, brake = 0, aim = 0 } = motion;
  const speed = Math.hypot(vx, vz);
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const run = ease(speed, 1.52, 2.85);
  const move = ease(speed, 0.04, 0.86);
  const pivot = ease(Math.abs(spin), 0.25, 3.8);
  const tired = ease(wear, 0.22, 0.96);
  const direction = (c * vx - s * vz) / Math.max(speed, 0.1);
  const lateral = (-s * vx - c * vz) / Math.max(speed, 0.1);
  const foot = Math.sin(Math.PI * phase);
  const swing = Math.cos(Math.PI * phase) * move;
  const breath = Math.sin(time * 3.72);
  const drive = run * (1 - 0.32 * tired);
  // Yield over the support leg, then extend at toe-off. An exhausted
  // runner takes shorter, flatter steps and leans more heavily forward.
  const lower =
    weight *
    (0.059 * tired +
      0.038 * brake +
      0.023 * pivot +
      0.013 * move +
      (0.012 + 0.024 * drive) * move * Math.cos(2 * Math.PI * phase) -
      0.008 * breath * (0.5 + tired));
  p.y -= lower;
  p.spine += weight * (0.201 * tired + 0.23 * drive + 0.082 * move - 0.14 * brake + 0.023 * breath);
  p.nod += weight * (0.146 * tired - 0.118 * drive + 0.035 * brake);
  p.twist +=
    weight * (0.154 + 0.169 * swing * direction + 0.117 * clamp(spin, -2, 2) - 0.056 * lateral * move);
  p.look += weight * clamp(0.19 * spin + 0.31 * aim + 0.25 * lateral * move, -0.72, 0.72);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const pass = d * swing * direction;
    const pump = pass * (0.213 + 0.179 * drive) * (1 - 0.31 * tired);
    const hand = point(
      d * (0.267 + 0.041 * brake + 0.042 * pivot) - 0.061 * move * lateral,
      0.047 + 0.195 * drive + 0.127 * pass - 0.139 * tired + 0.019 * breath,
      0.186 + 0.112 * drive + pump,
    );
    p.hands[i].lerp(hand, weight);
    p.elbows[i].lerp(point(d * 0.52, -0.68, -1.05), weight);
    p.curl[i] = mix(p.curl[i], 0.25 + 0.39 * drive - 0.11 * tired, weight);
    p.tension[i] = mix(p.tension[i], drive * 0.71, weight);
    const rise = Math.max(0, d * foot);
    const flight = drive * 0.025 * ease(Math.abs(Math.cos(phase * Math.PI)), 0.74, 1);
    p.knees[i].x += weight * d * (0.136 * pivot + 0.09 * brake);
    p.feet[i].y += lower + weight * (flight + rise * rise * (0.106 * drive - 0.022 * tired * move));
    p.shoe[i] += weight * 0.31 * rise * drive;
  }
}

// A replay evaluates the same layer at its exact route velocity. No history
// or input state is consulted when stepping back through a recording.
export function travel(p, at, time, phase, wear, weight) {
  if (!weight) return;
  const a = at(time - 0.066),
    b = at(time + 0.066);
  const vx = (b.x - a.x) / 0.132,
    vz = (b.z - a.z) / 0.132;
  const spin = turn(b.yaw - a.yaw) / 0.132;
  const speed = Math.hypot(vx, vz);
  const brake = clamp((Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(b.x - p.x, b.z - p.z)) / 0.059, 0, 1);
  stride(
    p,
    { vx, vz, spin, phase, wear, time, brake },
    weight * ease(speed + Math.abs(spin) * 0.35, 0.02, 0.68),
  );
}

// Solo practice uses small fixed simulation steps, even on slow displays.
// At touchdown remember a point on the canvas, not an offset to the hip.
// While the boot swings we can still redirect the step to brake or turn.
export function runner(fatigue = 0) {
  let x = 0,
    z = 0,
    yaw = -Math.PI / 2,
    vx = 0,
    vz = 0,
    spin = 0,
    aim = 0,
    wear = clamp(fatigue, 0, 1);
  let phase = 0,
    time = 0,
    brake = 0,
    remaining = 0;
  let leg = 0,
    step = 0,
    pace = 0,
    flight = 0,
    settle = 0;
  const feet = [null, null];
  const state = () => ({ x, z, yaw, vx, vz, spin, aim, wear, phase, time, brake });
  function goal(i, scale) {
    const d = i ? -1 : 1;
    const speed = Math.hypot(vx, vz),
      run = ease(speed, 1.5, 2.86);
    const horizon = ((1 - 0.32 * run) * 0.5) / Math.max(2.7, pace);
    const angle = yaw + clamp(spin * horizon, -0.28, 0.28);
    const across = d * scale.x * (0.172 - 0.07 * run);
    const lead = d * 0.103 * (1 - ease(speed, 0, 0.9));
    return {
      x: x + vx * horizon + Math.cos(angle) * lead - Math.sin(angle) * across,
      z: z + vz * horizon - Math.sin(angle) * lead - Math.cos(angle) * across,
      yaw: angle,
    };
  }
  function tick(intent, scale, dt) {
    time += dt;
    const nx = intent.x || 0,
      nz = intent.z || 0;
    const magnitude = Math.hypot(nx, nz);
    const push = Math.min(1, magnitude);
    // A directional change normally steers the body. A separate turn
    // axis lets the player pivot in place or face across the travel line.
    const manual = clamp(intent.turn || 0, -1, 1);
    const sprint = intent.run && !intent.lock && push > 0.35;
    const heading = magnitude && !intent.lock ? Math.atan2(-nz, nx) : yaw;
    const delta = manual ? manual * 0.384 : turn(heading - yaw);
    aim += (delta - aim) * dt * 12;
    const wanted = clamp(delta * 10, -6.3, 6.3) * (1 - 0.19 * wear);
    spin += clamp(wanted - spin, -37 * dt, 37 * dt);
    yaw += spin * dt;
    const facing = intent.lock ? 1 : 1 - ease(Math.abs(delta), 0.36, 2.28);
    const target =
      push * facing * (sprint ? 3.69 - 1.18 * wear : 1.44 - 0.5 * wear) * (intent.lock ? 0.8 : 1);
    const dx = (nx * target) / (magnitude || 1) - vx,
      dz = (nz * target) / (magnitude || 1) - vz;
    const slowing = dx * vx + dz * vz < -0.6;
    const impulse = Math.min(1, ((slowing ? 12.7 : 8.4) * dt) / Math.max(0.00001, Math.hypot(dx, dz)));
    vx += dx * impulse;
    vz += dz * impulse;
    // Slow into the rope line. A held stick cannot push a body out.
    const stop = (pos) => Math.sqrt(19 * Math.max(0, limit - pos));
    vx = clamp(vx, -stop(-x), stop(x));
    vz = clamp(vz, -stop(-z), stop(z));
    x = inside(x + vx * dt);
    z = inside(z + vz * dt);
    const speed = Math.hypot(vx, vz);
    brake += ((slowing ? ease(speed, 0.15, 2.5) : 0) - brake) * dt * 13;
    const running = ease(speed, 1.58, 2.33);
    if (intent.wear != null) wear += clamp(intent.wear - wear, -1.32 * dt, 1.32 * dt);
    else
      wear = clamp(
        wear + dt * (0.162 * running - 0.114 * (1 - ease(speed, 0, 0.62)) - 0.018 * (1 - running)),
        0,
        1,
      );
    pace = 2.2 + Math.min(2.35, speed * 0.83) + 0.94 * ease(Math.abs(spin), 0.2, 4.4);
    const moving = speed > 0.019 || Math.abs(spin) > 0.05;
    if (moving) settle = 2;
    if (!step && !settle) return;
    if (!step) {
      if (!moving) settle--;
      // At speed the departing heel rises before the other foot lands.
      flight = 1 - 0.14 * (1 - running);
    }
    step += dt * pace;
    phase += dt * pace;
    if (step >= 1) {
      feet[leg] = goal(leg, scale);
      leg = 1 - leg;
      step = 0;
      phase = Math.round(phase);
    }
  }
  function advance(input, seconds, scale) {
    feet[0] ??= goal(0, scale);
    feet[1] ??= goal(1, scale);
    remaining += Math.max(0, seconds);
    const dt = 1 / 120;
    while (remaining >= dt - 1e-10) {
      tick(input, scale, dt);
      remaining -= dt;
    }
    return state();
  }
  function pose(p, scale) {
    p.x = x;
    p.z = z;
    p.yaw = yaw;
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const amount = flight ? clamp(step / flight, 0, 1) : 0;
    const transfer = ease(amount, 0, 1);
    for (let i = 0; i < 2; i++) {
      const a = feet[i] || goal(i, scale),
        b = goal(i, scale);
      const u = i === leg ? transfer : 0;
      const dx = mix(a.x, b.x, u) - x,
        dz = mix(a.z, b.z, u) - z;
      const d = i ? -1 : 1;
      const swing = Math.sin(amount * Math.PI);
      const lift =
        i === leg
          ? swing * Math.min(1, Math.hypot(a.x - b.x, a.z - b.z) / 0.35 + Math.abs(a.yaw - b.yaw) * 0.4)
          : 0;
      const heel = lift * 0.34 * Math.cos(amount * Math.PI);
      // Keep the foot on its own side in fast lateral changes.
      p.feet[i].set(
        d * clamp((d * (-s * dx - c * dz)) / scale.x, 0.065, 0.33),
        soleDepth - p.y + 0.113 * lift + 0.22 * Math.max(0, heel),
        clamp(c * dx - s * dz, -0.411, 0.427),
      );
      p.toe[i] = d * 0.09 + clamp(mix(a.yaw, b.yaw, u) - yaw, -0.63, 0.63);
      p.shoe[i] = heel;
    }
    stride(p, state());
    p.exertion = wear;
    return p;
  }
  return { advance, pose, state };
}

// The demo supplies the same stick requests as a player. Gates are in
// ring space, so a tired athlete takes longer to finish the same route.
export function drill() {
  let step = 0;
  return ({ x, z, vx, vz }) => {
    if (step === 0 && x < -1.33) step++;
    if (step === 1 && x > 1.68) step++;
    if (step === 2 && Math.hypot(vx, vz) < 0.07) step++;
    if (step === 3 && x < -0.9) step++;
    if (step === 4 && z < -1.04) step++;
    if (step === 5 && z > 0.29) step++;
    if (step === 6 && x > 0.83) step++;
    if (step === 7 && x < 0.08) step++;
    if (step === 0) return { x: -1, z: -0.19 };
    if (step === 1) return { x: 1, run: true };
    if (step === 2) return {};
    if (step === 3) return { x: -1, z: 0.12, run: true };
    if (step === 4) return { z: -1, lock: true };
    if (step === 5) return { z: 1, lock: true };
    if (step === 6) return { x: 1, z: 0.17 };
    if (step === 7) return { x: -1, lock: true };
    return null;
  };
}
export function motionName({ vx, vz, spin, wear, brake, yaw }, lock) {
  const speed = Math.hypot(vx, vz);
  if (Math.abs(spin) > 1.78) return "Turning";
  if (brake > 0.43) return "Braking";
  if (speed < 0.09) return wear > 0.36 ? "Catching breath" : "Ready";
  if (lock) {
    const forward = (Math.cos(yaw) * vx - Math.sin(yaw) * vz) / speed;
    if (forward < -0.63) return "Backpedalling";
    if (forward < 0.63) return "Sidestepping";
  }
  const tired = wear >= 0.65;
  if (speed > 1.68) return tired ? "Tired run" : "Running";
  return tired ? "Tired walk" : "Walking";
}
