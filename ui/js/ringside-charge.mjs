// Into the corner, from the fifth move book. One wrestler is whipped across the
// ring, turns and takes the pads in the back, and the other comes after them at a
// run. The charge lands, or there is nobody there when it does, or the one in the
// corner has gone up on the ropes and over the top of it. Whoever comes off worse
// staggers out on loose legs, and the other is waiting.
//
// Times are seconds from the clothesline that ends it. Everything is laid out along
// the line from the middle of the ring to that corner: `s` metres along it, `c`
// metres to the left of it, and a heading measured from it. Every pose is a function
// of the clock, so a seek or a replay draws the same picture.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { pads, ring } from "./ring-plan.mjs";
import { footfalls, leaning, plant } from "./ringside-brawl.mjs";
import { lastContact, swingRight, whipContact } from "./ringside-chase.mjs";
import { knockDown } from "./ringside-clothesline.mjs";
import { heft, run as running, settleHips, stride, swingArms } from "./ringside-gaits.mjs";
import { flip, mix, smooth, span, track } from "./ringside-slams.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const { PI } = Math;
const degree = PI / 180;
export const isCharge = (beat) => !!beat?.charge;

const step = 0.28;
const grounded = 0.31;
// The hips of somebody with their back on the pads, and of one who has run into
// them chest or shoulder first, metres from the middle.
const back = () => pads.out - 0.36;
const front = (low) => pads.out - (low ? 0.8 : 0.46);
// Boots on the middle ropes where they come together, and hands on the top ones.
const perch = { boot: 0.34, ankle: 0.968, hand: 0.56, rope: 1.35 };
const ropes = (c) => pads.out + 0.137 - Math.abs(c);

export function chargeTimes(beat) {
  const hit = beat.hits[0][0] * beat.length;
  return {
    hit,
    start: beat.length * (beat.edge ?? 0.12) - hit,
    end: beat.length * (1 - (beat.edge ?? 0.12)) - hit,
    whip: -4.35,
    go: -3.72,
    pads: -2.8,
    run: -2.95,
    crash: -1.78,
    // Up on the ropes, off them again and down.
    up: -2.52,
    leap: -2.06,
    land: -1.42,
  };
}

// The attacker does the whipping when their own charge lands.
const whipperOf = (beat) => (beat.charge.way === "crash" ? beat.offense : 1 - beat.offense);

function layout(beat) {
  const T = chargeTimes(beat);
  const { way } = beat.charge;
  const g = ring.corner;
  const D = back();
  // Where the clothesline lands. In a bigger ring the corner is further away.
  const meet = 1.15 + 0.75 * g;
  const lower = way === "climb";
  const F = front(lower);
  // Past the shoulder of the one who lets go, and into the pads at a run.
  const sent = track([
    [T.start, -0.94, 0, 0],
    [T.whip, -0.5, 0.1, 0],
    [T.whip + 0.22, -0.44, 0.12, 0],
    [T.go, 0.2 + 0.1 * g, 0.2, 0],
    [T.go + 0.3, 1.05 + 0.4 * g, 0.17, 0],
    [T.pads - 0.2, D - 0.72, 0.05, 0],
    [T.pads + 0.1, D + 0.36, 0, 0],
  ]);
  const into = (t) => {
    const [s, c] = sent(t);
    const give = 0.05 * span(t - T.pads, -0.01, 0.06, 0.08, 0.28);
    return [Math.min(D, s) + give, c, 180 * smooth(t, T.pads - 0.4, T.pads - 0.03)];
  };
  const hold = [
    [T.start, 0.94, 0, 180],
    [T.whip, 0.42, -0.2, 180],
    [T.whip + 0.22, 0.36, -0.38, 165],
    [T.go, 0.1, -0.5, 60],
    [T.go + 0.32, -0.02, -0.42, 8],
    [T.run, -0.34, -0.2, 0],
  ];
  // What the charge stops against.
  const stop = way === "crash" ? D - 0.34 : F;
  const lane = way === "climb" ? -0.2 : 0;
  const rush = track([
    ...hold,
    [T.run + 0.36, 0.3 + 0.12 * g, -0.14, 0],
    [T.crash - 0.3, stop - 1.02, lane, 0],
    [T.crash, stop, lane, 0],
    [T.crash + 0.15, stop + 0.5, lane, 0],
  ]);
  // Out of the corner on somebody else's legs.
  const dazed =
    way === "crash"
      ? track([
          [T.crash, D, 0, 180],
          [T.crash + 0.66, D - 0.02, 0, 180],
          [T.crash + 0.95, D - 0.34, 0.05, 172],
          [-0.42, meet + 0.36, -0.03, 188],
          [-0.12, meet, 0, 180],
          [9, meet, 0, 180],
        ])
      : track([
          [T.crash, F, lane, 0],
          [T.crash + 0.24, F - 0.05, lane, 0],
          [T.crash + 0.58, F - 0.42, lane * 0.8 - 0.03, 24],
          [T.crash + 1.05, mix(F, meet, 0.62), -0.04, 104],
          [-0.24, meet + 0.05, 0, 176],
          [0, meet, 0, 180],
          [9, meet, 0, 180],
        ]);
  const swing = [
    [-0.42, meet - 0.44, 0.62, 356],
    [0, meet - 0.31, 0.566, 360],
    [0.42, meet - 0.22, 0.9, 344],
    [0.95, meet - 0.42, 1.08, 306],
    [Math.max(1.5, T.end), meet - 0.72, 0.94, 306],
  ];
  const turned = (rows) => rows.map(([t, s, c, h]) => [t, s, c, h - 360]);
  const sharp =
    way === "crash"
      ? track([
          [T.crash, stop, 0, 0],
          [T.crash + 0.08, stop - 0.01, 0, 0],
          [T.crash + 0.2, stop - 0.27, 0.01, 0],
          [T.crash + 0.45, stop - 0.46, 0.08, 0],
          [T.crash + 0.82, mix(stop, meet - 0.4, 0.5), 0.44, -10],
          ...turned(swing),
        ])
      : way === "dodge"
        ? track([
            [T.pads, D, 0, 180],
            [T.crash - 0.7, D, 0, 180],
            [T.crash - 0.42, D - 0.22, 0.44, 198],
            [T.crash - 0.12, D - 0.68, 0.82, 222],
            [T.crash + 0.42, mix(D, meet, 0.62), 0.8, 272],
            [T.crash + 0.9, meet - 0.14, 0.8, 322],
            ...swing,
          ])
        : track([
            [T.pads, D, 0, 180],
            [T.up, D, 0, 180],
            [T.up + 0.28, D - 0.1, 0, 180],
            [T.leap, D - 0.12, 0, 180],
            [T.land, D - 1.52, 0.1, 180],
            [T.land + 0.3, D - 1.98, 0.3, 206],
            [T.land + 0.72, meet - 0.5, 0.6, 296],
            ...swing,
          ]);
  const whipped = (t) => (t < T.pads + 0.28 ? into(t) : way === "crash" ? victim(t) : sharp(t));
  const victim = (t) => {
    if (t < T.crash) return [D, 0, 180];
    const [s, c, h] = dazed(t);
    return [s + 0.05 * span(t - T.crash, -0.01, 0.05, 0.08, 0.3), c, h];
  };
  const whipper = (t) => {
    if (t >= T.crash) return way === "crash" ? sharp(t) : dazed(t);
    const [s, c, h] = rush(t);
    return [Math.min(stop, s), c, h];
  };
  return { T, D, F, meet, stop, whipped, whipper };
}

// A side's place in its own frame. The corner is behind whoever does the whipping.
function route(beat, side) {
  const plan = layout(beat);
  const lead = side === beat.offense;
  const line = beat.charge.way === "crash" ? PI : 0;
  const [cos, sin] = [Math.cos(line), Math.sin(line)];
  const path = side === whipperOf(beat) ? plan.whipper : plan.whipped;
  const g = lead ? 1 : -1;
  const put = (s, c) => ({ x: g * (s * cos - c * sin), z: g * (-s * sin - c * cos) });
  return {
    ...plan,
    put,
    at(t) {
      const [s, c, turn] = path(t);
      return { ...put(s, c), yaw: line + turn * degree + (lead ? 0 : PI) };
    },
  };
}

const plans = new WeakMap();
function planOf(beat, side, scale) {
  const key = [side, ring.size, scale.x.toFixed(4), scale.y.toFixed(4)].join("|");
  let known = plans.get(beat);
  if (!known) plans.set(beat, (known = new Map()));
  if (known.has(key)) return known.get(key);
  const plan = route(beat, side);
  const { T } = plan;
  const { way, seed } = beat.charge;
  const hurt = side !== beat.offense;
  const climbs = way === "climb" && !hurt;
  plan.feet = footfalls(plan.at, {
    from: T.start,
    to: T.end,
    scale,
    seed: seed + side,
    kicks: [],
    planted: [],
    // Rubber legs, from the crash to the clothesline.
    loose: (t) => (hurt ? 0.75 * span(t, T.crash + 0.2, T.crash + 0.7, -0.5, -0.15) : 0),
    jumps: climbs ? [{ lift: T.up, land: T.land }] : [],
  });
  known.set(key, plan);
  return plan;
}

// --- running -----------------------------------------------------------------
// Knees up and elbows driving, with a boot coming down at `lands`.
function sprint(p, plan, t, scale, wear, lands) {
  const { at } = plan;
  Object.assign(p, at(t));
  p.y = 1 - 0.03 * wear - 0.05 * ring.grow;
  p.twist = 0;
  const { lead, amount } = stride(p, at, t, scale, {
    clip: running,
    gait: { start: lands - 8 * step, step, swing: 0, off: grounded },
    spacing: 0.085,
    turnout: 0.06,
    sway: 0.026,
    knees: 0.07 * (1 - 0.5 * wear),
  });
  p.spine = 0.07 + (0.27 + 0.07 * wear) * amount;
  p.nod = -0.16 * amount;
  return { lead, amount };
}
function finishRun(p, { lead, amount }, scale, wear) {
  settleHips(p, scale);
  for (const foot of p.feet) foot.y -= p.y;
  swingArms(p, running, lead, amount, { scale, wide: 0.05, swing: 1.15 - 0.3 * wear });
  for (const i of [0, 1]) {
    p.curl[i] = 0.62;
    p.tension[i] = 0.4 * amount;
  }
}

// --- in the corner -------------------------------------------------------------
// Back first at a run: the pads stop the shoulders, the head goes on over the top
// one and comes forward again, and the arms fall along the ropes.
function onPads(p, dt, until, scale) {
  const w = span(dt, -0.12, 0.05, until, until + 0.4);
  if (!w) return;
  leaning(p, w, true, scale);
  const jolt = span(dt, -0.02, 0.05, 0.08, 0.34),
    sag = span(dt, 0.12, 0.42, until, until + 0.3);
  p.spine += -0.16 * jolt + 0.2 * sag;
  p.nod += -0.5 * jolt + 0.32 * sag;
  p.y -= 0.03 * jolt + 0.05 * sag;
}

// Somebody else's whole weight on top of that.
function crushed(p, dt, scale) {
  // The head goes back a moment before, seeing it come.
  const jolt = span(dt, -0.17, 0.01, 0.1, 0.4),
    sag = span(dt, 0.18, 0.52, 0.78, 1.3),
    limp = span(dt, 0.62, 0.95, 1.42, 1.62);
  p.spine += -0.26 * jolt + 0.44 * sag + 0.2 * limp;
  p.pitch += -0.05 * jolt + 0.1 * sag;
  p.nod += -0.62 * jolt + 0.42 * sag + 0.3 * limp;
  p.look += 0.3 * jolt - 0.18 * sag + 0.14 * Math.sin(5 * dt) * limp;
  p.y -= 0.03 * jolt + 0.13 * sag + 0.045 * limp;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.hands[i].lerp(v((d * 0.66) / scale.x, 0.52 / scale.y, 0.22), 0.8 * jolt);
    // Nothing left in the arms on the way out.
    p.hands[i].lerp(v(d * (0.27 + 0.03 * Math.sin(5 * dt + i)), -0.06, 0.2 + 0.05 * d), limp);
    p.elbows[i].lerp(v(d * 0.6, -0.6, -0.5), limp);
    p.curl[i] = mix(p.curl[i], 0.2, Math.max(jolt, limp));
  }
}

// The whole body thrown at them, arms up over the top ropes.
function splash(p, dt, scale) {
  const wind = span(dt, -0.5, -0.24, -0.2, -0.06),
    fly = span(dt, -0.24, -0.03, 0.1, 0.4),
    push = span(dt, 0.2, 0.4, 0.5, 0.85);
  const air = Math.max(0, 1 - ((dt + 0.02) / 0.23) ** 2);
  p.y += 0.17 * air - 0.05 * wind;
  p.spine = mix(p.spine, 0.02, fly) + 0.12 * push;
  p.pitch += 0.31 * fly;
  p.nod += -0.2 * fly;
  p.twist *= 1 - fly;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.hands[i].lerp(v(d * 0.34, 0.04, -0.32), wind);
    p.hands[i].lerp(v((d * 0.6) / scale.x, 0.68, 0.2), fly);
    p.elbows[i].lerp(v(d, -0.2, -0.3), fly);
    // Off them again, with a hand on the ropes either side.
    p.hands[i].lerp(v((d * 0.42) / scale.x, 0.42, 0.42), 0.8 * push);
    p.curl[i] = mix(p.curl[i], 0.12, fly);
    // Off the floor, a leg either side of theirs, with the boots trailing.
    p.feet[i].lerp(v(d * 0.31, -0.77 + (i ? 0.06 : 0), -0.2 - (i ? 0.12 : 0)), air);
    p.shoe[i] = mix(p.shoe[i], 0.5, air);
  }
}

// There is nobody there. Chest first over the top pad, or low with the shoulder
// into the middle one, then back out holding whatever hit it.
function rammed(p, dt, low, scale) {
  const brace = span(dt, -0.16, -0.02, 0.05, 0.3),
    jolt = span(dt, -0.02, 0.05, 0.12, 0.44),
    hang = span(dt, 0.1, 0.3, 0.42, 0.72),
    sore = span(dt, 0.5, 0.86, 1.34, 1.6);
  if (low) {
    const bent = span(dt, -0.5, -0.24, 0.3, 0.78);
    p.spine += 0.86 * bent + 0.12 * jolt;
    p.pitch += 0.16 * bent;
    p.y -= 0.2 * bent + 0.08 * hang;
    p.nod += -0.34 * bent + 0.3 * jolt;
    p.chestRoll -= 0.2 * jolt;
  } else {
    p.spine += 0.1 * brace - 0.12 * jolt + 0.3 * hang;
    p.pitch += 0.1 * brace;
    p.nod += 0.5 * jolt - 0.1 * hang;
    p.y -= 0.05 * jolt + 0.06 * hang;
  }
  p.spine += 0.24 * sore;
  p.nod += 0.3 * sore;
  p.look += 0.2 * Math.sin(4.4 * dt) * sore;
  p.y -= 0.045 * sore;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    // Low, the arms go through beside the pad. High, over the top of it.
    p.hands[i].lerp(low ? v(d * 0.4, 0.2, 0.5) : v((d * 0.34) / scale.x, 0.5, 0.46), Math.max(brace, hang));
    p.elbows[i].lerp(v(d, -0.4, -0.1), Math.max(brace, hang));
    // One hand across to the shoulder or the ribs, the other hanging.
    p.hands[i].lerp(i ? v(low ? 0.1 : 0.04, low ? 0.44 : 0.22, 0.24) : v(0.31, -0.03, 0.14), 0.95 * sore);
    p.curl[i] = mix(p.curl[i], 0.25, Math.max(jolt, sore));
  }
}

// --- up and over ----------------------------------------------------------------
// Hands on the top ropes, a hop on to the middle ones with the seat over the pad,
// and off again with the legs apart over whoever is coming in underneath.
const height = track([
  [-2.6, 0.9],
  [-2.52, 0.84],
  [-2.38, 1.18],
  [-2.24, 1.56],
  [-2.14, 1.55],
  [-2.06, 1.62],
]);
function overTheTop(p, plan, t, scale) {
  const { T, at, put } = plan;
  if (t < T.up - 0.2 || t > T.land + 0.5) return;
  const top = 1.62,
    down = 0.83;
  const flight = T.land - T.leap;
  const q = Math.max(0, Math.min(1, (t - T.leap) / flight));
  const free = mix(top, down, q) + 4.905 * flight * flight * q * (1 - q);
  const w = smooth(t, T.up - 0.12, T.up) * (1 - smooth(t, T.land, T.land + 0.34));
  const [stand] = height(Math.min(t, T.leap));
  const before = p.y;
  p.y = mix(p.y, (t < T.leap ? stand : free) / scale.y, w);
  for (const foot of p.feet) foot.y += before - p.y;
  const crouch = span(t, T.up - 0.2, T.up - 0.02, T.up, T.up + 0.1),
    squat = span(t, T.up + 0.06, T.up + 0.26, T.leap - 0.08, T.leap + 0.04),
    split = span(t, T.leap - 0.03, T.leap + 0.12, T.land - 0.26, T.land - 0.06),
    absorb = span(t, T.land - 0.03, T.land + 0.05, T.land + 0.1, T.land + 0.42);
  p.spine += 0.16 * crouch + 0.42 * squat + 0.34 * split + 0.34 * absorb;
  p.pitch += 0.1 * squat;
  p.nod += -0.2 * squat + 0.14 * split;
  const here = at(t);
  const sin = Math.sin(here.yaw),
    cos = Math.cos(here.yaw);
  // A point of the ring, in the body's own axes.
  const own = (s, c, y) => {
    const { x, z } = put(s, c);
    const dx = x - here.x,
      dz = z - here.z;
    return v((-sin * dx - cos * dz) / scale.x, y / scale.y - p.y, cos * dx - sin * dz);
  };
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    // Facing out of the corner, so the left of the body is the right of the line.
    const c = -d;
    const grip = span(t, T.pads + 0.06, T.pads + 0.24, T.up + 0.2, T.up + 0.36);
    p.hands[i].lerp(own(ropes(perch.hand), c * perch.hand, perch.rope), grip);
    p.elbows[i].lerp(v(d, 0.1, -0.9), grip);
    p.curl[i] = mix(p.curl[i], 0.8, grip);
    // One boot goes up just before the other.
    const hop = T.up + 0.02 + 0.05 * i;
    const on = smooth(t, hop, hop + 0.24),
      off = smooth(t, T.leap - 0.02 + 0.03 * i, T.leap + 0.1 + 0.03 * i);
    const rope = own(ropes(perch.boot) - 0.02, c * perch.boot, perch.ankle);
    const knee = Math.sin(PI * on);
    if (t < T.leap + 0.2) {
      p.feet[i].lerp(rope, on * (1 - off));
      p.feet[i].z += 0.16 * knee;
      p.toe[i] = mix(p.toe[i], d * 0.55, on * (1 - off));
    }
    p.knees[i].lerp(v(d * 0.7, 0.1, 1), on * (1 - off));
    p.feet[i].lerp(v((d * 0.7) / scale.x, -0.36, 0.14), split);
    p.toe[i] = mix(p.toe[i], d * 0.7, split);
    p.shoe[i] = mix(p.shoe[i], 0.35, split);
    p.knees[i].lerp(v(d, 0.35, 0.75), split);
    p.hands[i].lerp(v(d * 0.62, 0.5, 0.18), span(t, T.leap, T.leap + 0.16, T.land - 0.1, T.land + 0.3));
  }
}

export function chargePose(stance, beat, side, u, scale, { slump, blown, blend }) {
  const plan = planOf(beat, side, scale);
  const { T, at } = plan;
  const { way } = beat.charge;
  const t = Math.max(T.start, Math.min(T.end, u * beat.length - T.hit));
  const lead = side === beat.offense,
    whips = side === whipperOf(beat);
  const wear = beat.fatigue[side];
  const p = { ...stance(), ...at(t) };
  p.y = 0.937 - 0.052 * blown - 0.012 * heft(scale);
  slump(p, blown);
  // Everything that bends the trunk goes on first, over boots that stay put.
  const bend = (q) => {
    if (!whips) onPads(q, t - T.pads, way === "crash" ? 1.5 : way === "dodge" ? 0.22 : 0.14, scale);
    if (!lead) {
      if (way === "crash") crushed(q, t - T.crash, scale);
      else rammed(q, t - T.crash, way === "climb", scale);
    }
  };
  bend(p);
  plant(p, plan.feet, t, scale);
  for (const foot of p.feet) foot.y += p.y;
  settleHips(p, scale);
  for (const foot of p.feet) foot.y -= p.y;
  const share = whips
    ? span(
        t,
        T.run - 0.05,
        T.run + 0.3,
        T.crash - (way === "crash" ? 0.02 : 0.04),
        T.crash + (way === "crash" ? 0.2 : 0.3),
      )
    : span(t, T.go - 0.42, T.go - 0.02, T.pads - 0.04, T.pads + 0.18);
  if (share) {
    const until = whips ? T.crash : T.pads;
    const q = stance();
    const gait = sprint(q, plan, Math.min(t, until), scale, wear, until - 0.02);
    finishRun(q, gait, scale, wear);
    const { x, z, yaw } = p;
    Object.assign(q, { x, z, yaw });
    if (whips && !lead) bend(q);
    if (!whips) onPads(q, t - T.pads, 1, scale);
    blend(p, q, share, scale);
  }
  if (whips && lead) splash(p, t - T.crash, scale);
  if (!whips && way === "climb") overTheTop(p, plan, t, scale);
  if (lead) swingRight(p, t);
  else knockDown(p, { ...beat, variant: 1 }, u);
  p.exertion = wear;
  return beat.variant < 0 ? flip(p) : p;
}

export function chargeContact(actors, beat, u) {
  const T = chargeTimes(beat);
  const t = u * beat.length - T.hit;
  const whips = whipperOf(beat);
  whipContact(actors[1 - whips], actors[whips], beat, t, T);
  lastContact(actors, beat, t, 0.03);
}

// How firmly the plan keeps the two where it put them. One goes over the other's
// head, where they would otherwise be pushed apart.
export function chargeHold(beat, u) {
  const T = chargeTimes(beat);
  const t = u * beat.length - T.hit;
  const { way } = beat.charge;
  if (way === "climb") return span(t, T.leap - 0.3, T.leap - 0.16, T.land + 0.1, T.land + 0.3);
  // Nor does the one against the pads give any more ground than the pads do.
  return way === "crash" ? span(t, T.crash - 0.2, T.crash - 0.06, T.crash + 0.5, T.crash + 0.8) : 0;
}

// Which corner, as the sign of the ring's X, and when the pads are hit.
export function chargeCorner(beat) {
  const T = chargeTimes(beat);
  return {
    x: (beat.offense ? -1 : 1) * (beat.charge.way === "crash" ? -1 : 1),
    at: [T.pads, T.crash].map((t) => (t + T.hit) / beat.length),
  };
}

export function chargeState(beat, side, scale) {
  const { T, feet, at, D, F, meet } = planOf(beat, side, scale);
  return { times: T, feet, at, D, F, meet, whips: side === whipperOf(beat), step };
}
