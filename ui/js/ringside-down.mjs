// Time on the mat, from the fifth move book. A hard landing keeps somebody down,
// for longer the more they have taken. The exchange stops its clock when the other
// one is back on their feet, and in that pause each of them has a clock of their
// own: one lies where they fell, gets an elbow under them, loses it and tries again,
// while the other puts the boots in, plays to the crowd or walks round and waits.
//
// ringside-match.js has the times, in seconds from the start of the exchange. Every
// pose is a function of the match clock, so a seek or a replay draws the same.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { ring, ropeLine } from "./ring-plan.mjs";
import { footfalls, plant } from "./ringside-brawl.mjs";
import { tailOf } from "./ringside-fall.mjs";
import { poise, settleHips, worn } from "./ringside-gaits.mjs";
import { aim, between, bones } from "./ringside-limbs.mjs";
import { mix, smooth, span, track } from "./ringside-slams.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const { PI } = Math;
export const isDown = (beat) => !!beat?.down;

// --- the clocks --------------------------------------------------------------
// Seconds into the exchange as the match has it, with the pause.
export function downTime({ beat, u, held = 0 }) {
  const at = u * beat.length;
  const { hinge, hold } = beat.down;
  if (at < hinge - 1e-6) return at;
  return at + (at > hinge + 1e-6 ? hold : held);
}

// How far the clock of the exchange itself moves in the next so many seconds.
export function later(frame, seconds) {
  const { beat, u } = frame;
  if (!isDown(beat)) return seconds;
  const { hinge, hold } = beat.down;
  const t = downTime(frame) + seconds;
  return (t < hinge ? t : t < hinge + hold ? hinge : t - hold) - u * beat.length;
}

// The clock runs down to a stop and up again, so nobody freezes in mid step.
const soft = 0.4;
function waiting(t, hinge, hold) {
  const lag = Math.min(soft, hold / 2);
  if (t <= hinge - lag) return t;
  if (t >= hinge + hold + lag) return t - hold;
  if (t < hinge + lag) {
    const x = t - hinge + lag;
    return hinge - lag + x - (x * x) / (4 * lag);
  }
  const x = t - hinge - hold + lag;
  return hinge + (x > 0 ? (x * x) / (4 * lag) : 0);
}

// How far up somebody has got in an attempt that fails, from nothing to one.
function effort({ tries }, t) {
  for (const { at, reach, lift, held, drop } of tries) {
    const s = t - at;
    if (s <= 0 || s >= lift + held + drop) continue;
    if (s < lift) return { by: reach * smooth(s, 0, lift), shake: smooth(s, 0.3 * lift, lift) };
    if (s < lift + held) return { by: reach, shake: 1 };
    return { by: reach * (1 - smooth(s, lift + held, lift + held + drop) ** 1.3), shake: 0 };
  }
  return { by: 0, shake: 0 };
}

export function ownTime(beat, side, t) {
  const { hinge, hold, sides } = beat.down;
  const s = sides[side];
  if (!s) return waiting(t, hinge, hold);
  if (t <= s.from) return t;
  const still = s.rest - s.from;
  if (t < s.up) {
    const x = Math.min(t - s.from, 2 * still);
    return s.from + x - (x * x) / (4 * still) + effort(s, t).by;
  }
  // The last one up sets the end of the pause. Anybody up before that waits.
  const early = hinge + hold - s.done > 2 * soft;
  const done = early ? s.done : hinge + hold;
  // Somebody who made the other one miss does not wait on a knee. Straight up.
  if (s.quick && t >= done) return Math.max(t - hold, Math.min(beat.length, hinge + 1.35 * (t - done)));
  if (t >= done) return early ? waiting(Math.max(t, hinge + soft), hinge, hold) : t - hold;
  // Slow and heavy to begin with. It gets easier once they have a foot under them.
  const time = done - s.up,
    way = hinge - s.rest;
  const pace = early ? 0 : Math.min(1, (2.6 * way) / time);
  const y = (t - s.up) / time;
  return s.rest + way * y * y * (3 - 2 * y) - time * pace * y * y * (1 - y);
}

// One wrestler's own frame of the exchange.
export function ownFrame(frame, side) {
  if (!isDown(frame.beat)) return frame;
  const t = downTime(frame);
  return { ...frame, u: ownTime(frame.beat, side, t) / frame.beat.length };
}

// Seconds since the landing and whether this one is still on the mat.
export function lying(frame, side) {
  if (!isDown(frame.beat)) return null;
  const s = frame.beat.down.sides[side];
  if (!s) return null;
  const t = downTime(frame);
  return t > s.from && t < s.up ? { since: t - s.from, left: s.up - t, hurt: s.hurt } : null;
}

// --- the one who stays down --------------------------------------------------
// Face down on the mat, for somebody who is left folded over their knees.
const prone = {
  y: 0.14,
  pitch: PI / 2,
  hands: (d) => v(d * 0.4, -0.07, 0.57),
  elbows: (d) => v(d * 0.44, -1, -0.62),
  feet: (d) => v(d * 0.16, 0.04, -0.9),
  knees: (d) => v(d * 0.18, 0, 1),
};
function topple(p, w) {
  if (!w) return;
  p.y = mix(p.y, prone.y, w);
  p.pitch = mix(p.pitch, prone.pitch, w);
  p.spine *= 1 - w;
  p.nod *= 1 - w;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    for (const part of ["hands", "elbows", "feet", "knees"]) p[part][i].lerp(prone[part](d), w);
    p.shoe[i] = mix(p.shoe[i], -0.14, w);
    p.toe[i] = mix(p.toe[i], 0.03 * d, w);
    p.curl[i] = mix(p.curl[i], 0.5, w);
  }
}

// How an arm lies when its owner is on their back: the upper arm along the mat, so
// far round from straight out at the side towards the feet, the height of the elbow,
// and which way the forearm goes from there. Moving from one to another swings the
// forearm up and over with the elbow on the mat, the way a tired arm goes.
const arms = {
  slack: { round: 0.6, elbow: 0.08, fore: [0.96, -0.05, 0.28] },
  belly: { round: 1.24, elbow: 0.08, fore: [-0.74, 0.66, 0.12] },
  head: { round: -0.85, elbow: 0.19, fore: [-0.84, 0.54, 0.05] },
};
const limb = { shoulder: 0.02, upper: 0.29 };
function rest(p, i, from, to, s, lift = 0) {
  const d = i ? -1 : 1;
  const round = mix(from.round, to.round, s);
  const drop = (mix(from.elbow, to.elbow, s) - p.y - limb.shoulder) / limb.upper;
  const flat = Math.sqrt(1 - drop * drop);
  const fore = v(...from.fore).lerp(v(...to.fore), s);
  fore.y += 0.95 * Math.sin(PI * s) + lift;
  fore.x *= d;
  return { upper: v(d * Math.cos(round) * flat, drop, Math.sin(round) * flat), fore: fore.normalize() };
}

// The chest heaves, the head rolls, a knee comes up and a hand goes to where it
// hurts. Most of it waits until the body has come to rest.
// `over` is the side somebody stands over them on: 1 their left, -1 their right.
function lie(p, beat, side, t, booked, over) {
  const s = beat.down.sides[side];
  const since = t - s.from;
  const leave = 1 - smooth(t, s.up - 0.1, s.up + 0.5);
  const settled = smooth(since, 0.35, 1) * leave;
  // Hands and boots are needed for getting up.
  const busy = s.tries.reduce(
    (most, n) => Math.max(most, span(t, n.at - 0.3, n.at + 0.3, n.at + n.lift + n.held + 0.1, n.at + 2.3)),
    0,
  );
  const w = settled * (1 - busy);
  const seed = beat.down.seed + side;
  const d = -over || (seed % 2 ? 1 : -1),
    i = d > 0 ? 0 : 1;
  const rate = 2.9 + 2.1 * s.hurt;
  const breath = Math.sin(rate * since);
  const { shake } = effort(s, t);
  const idle = side === beat.offense ? null : beat.down.idle;
  const stomps = idle?.stomps;
  const coming = idle?.act === "drop" ? idle.at : null;
  const struck = coming != null && !idle.miss;
  p.exertion = Math.max(p.exertion || 0, 0.6 * settled);
  // Hands that are not in use lie the way they fall.
  p.limp = smooth(since, 0, 0.2) * leave * (1 - busy);
  // On an elbow with everything they have.
  if (shake) {
    p.nod += 0.3 * shake + 0.03 * shake * Math.sin(23 * t);
    p.twist += 0.012 * shake * Math.sin(19 * t);
  }
  if (p.pitch > 0.9) {
    if (p.y > 0.3) topple(p, smooth(since, 0.02, 0.6) * leave * (1 - busy));
    p.spine -= 0.02 * breath * w;
    // The cheek on the mat, and an arm that feels for something to hold.
    p.look += w * d * (0.8 + 0.12 * Math.sin(0.8 * since + seed)) * smooth(since, 0.6, 1.5);
    p.hands[i].add(v(-d * 0.06, 0, 0.1).multiplyScalar(w * smooth(Math.sin(0.9 * since + seed), -0.6, 0.8)));
    return booked;
  }
  p.spine += (0.02 + 0.022 * s.hurt) * breath * settled;
  p.look += w * 0.42 * Math.sin(1.13 * since + seed) * smooth(since, 0.8, 1.8);
  // On the back: up the body is towards the head, and out of the chest is up.
  // Not while somebody is still getting up from between the legs.
  const wait = beat.form === "spinebuster" ? 0.8 : 0;
  const knee = w * smooth(since, 1.1 + wait, 2.1 + wait);
  const sway = 0.07 * Math.sin(0.9 * since + seed);
  p.feet[i].lerp(v(d * (0.2 + sway), 0.09 - p.y, 0.47), knee);
  p.knees[i].lerp(v(d * (0.3 + 2.4 * sway), 0.2, 1), knee);
  p.shoe[i] = mix(p.shoe[i], 0, knee);
  p.toe[i] = mix(p.toe[i], d * 0.2, knee);
  // The leg beside somebody who stands over them lies flat, and not into theirs.
  const flat = over ? smooth(since, 0.7 + wait, 1.6 + wait) * (1 - smooth(t, s.up + 0.05, s.up + 0.5)) : 0;
  p.feet[1 - i].lerp(v(-d * 0.13, 0.09 - p.y, 0.83), flat);
  p.knees[1 - i].lerp(v(-d * 0.1, 0.2, 1), flat);
  // The arms lie where they fell. Then a hand goes to the head or the ribs, or both
  // of them over the stomach once the first boot is on its way there.
  const dead = tailOf(beat.key, side === beat.offense, beat) - (s.from - beat.landing * beat.length);
  const head = seed % 3 === 0;
  // The arm gives way first, and the rest of them goes with it. It lies as it falls
  // for a while, before the hand goes back to where it hurts.
  const during = (a, b, c, d) =>
    s.tries.reduce((most, n) => {
      const over = n.at + n.lift + n.held;
      return Math.max(most, span(t, n.at + a, n.at + b, over + c, over + d));
    }, 0);
  const propped = during(-0.3, 0.3, 0.1, 0.9),
    dropped = during(-0.9, -0.2, 1, 1.9);
  const loose = smooth(since, 0, 0.25) * leave * (1 - propped);
  return [0, 1].map((j) => {
    // The near arm is out of the way before they walk past it.
    const early = j === 1 - i ? 1 : 0;
    const cover = stomps
      ? smooth(t, stomps[0] - 1 - 1.1 * early, stomps[0] - 0.3 - early)
      : coming != null
        ? // The near arm comes in from under the knees, and both go to the chest after.
          early
          ? smooth(t, coming - 2.1, coming - 1.25)
          : struck
            ? smooth(t, coming + 0.25, coming + 1)
            : 0
        : j === 1 - i
          ? smooth(since, dead + 0.05, dead + 1.05) * (1 - dropped)
          : 0;
    p.curl[j] = mix(p.curl[j], 0.28, w);
    const to = head && !stomps && coming == null ? arms.head : arms.belly;
    return between(booked[j], rest(p, j, arms.slack, to, cover, 0.05 * breath * cover), loose);
  });
}

// A boot in the stomach folds them up round it. In the back it arches them.
function takeStomp(p, stomps, t, over) {
  for (const at of stomps) {
    const dt = t - at;
    if (dt < 0 || dt > 0.9) continue;
    const j = smooth(dt, 0, 0.09) * Math.exp(-5.2 * Math.max(0, dt - 0.09)) * (1 - smooth(dt, 0.6, 0.9));
    p.hitReaction = Math.max(p.hitReaction || 0, j);
    if (p.pitch > 0) {
      p.spine -= 0.26 * j;
      p.nod -= 0.3 * j;
      for (const i of [0, 1]) p.feet[i].y += (i ? 0.13 : 0.08) * j;
      continue;
    }
    p.spine += 0.36 * j;
    p.nod += 0.3 * j;
    // The knees come up and away from whoever is kicking.
    for (const i of [0, 1]) {
      const near = over === (i ? -1 : 1);
      p.feet[i].add(v(-0.03 * over, near ? 0.06 : 0.13, near ? -0.06 : -0.17).multiplyScalar(j));
      p.knees[i].lerp(v(-0.4 * over, 0.2, 1), 0.7 * j);
    }
  }
}

// An elbow with somebody's whole weight behind it. They fold up round it, and the
// head and both boots come off the mat.
function takeDrop(p, at, t, over) {
  const dt = t - at;
  if (dt < 0 || dt > 1.5) return;
  const j = smooth(dt, 0, 0.07) * Math.exp(-4.2 * Math.max(0, dt - 0.07)) * (1 - smooth(dt, 0.9, 1.5));
  p.hitReaction = Math.max(p.hitReaction || 0, j);
  // Pinned under it at the chest: it is the head and the legs that come up off the mat.
  p.spine += 0.1 * j;
  p.nod += 0.6 * j;
  for (const i of [0, 1]) {
    const near = over === (i ? -1 : 1);
    p.feet[i].add(v(-0.04 * over, near ? 0.13 : 0.26, near ? -0.05 : -0.14).multiplyScalar(j));
    p.knees[i].lerp(v(-0.3 * over, 0.2, 1), 0.5 * j);
  }
  return j;
}

// Out from under it. Arms in, legs together and over once, away from the one who
// is on the way down. Where they stop is where they get up.
const tucked = { hand: [0.04, 0.17, -0.5], boot: [0.1, -0.02, 0.93] };
function rollAway(p, roll, t) {
  // The arms are in before the body turns on to them, and out again once it has stopped.
  const into = smooth(t, roll.from - 0.4, roll.from + 0.02),
    out = smooth(t, roll.to - 0.02, roll.to + 0.45),
    // The elbows are the last thing to go back to where getting up wants them.
    late = smooth(t, roll.to + 0.2, roll.to + 0.85);
  if (into <= 0 || late >= 1) return;
  const tuck = into * (1 - out);
  const k = smooth(t, roll.from, roll.to);
  const turn = k < 1 ? 2 * PI * k * roll.sense : 0;
  p.limp = (p.limp || 0) * (1 - tuck);
  // The body turns about its own length.
  const axis = v(0, Math.cos(p.pitch), Math.sin(p.pitch));
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    // Legs together and straight, and the forearms up in front of the chest with the elbows in,
    // so that neither arm is under them as they go over it.
    p.feet[i].lerp(v(d * tucked.boot[0], tucked.boot[1], tucked.boot[2]), tuck);
    p.knees[i].lerp(v(d * 0.15, 0.2, 1), tuck);
    p.hands[i].lerp(v(d * tucked.hand[0], tucked.hand[1], tucked.hand[2]), tuck);
    // The arm goes over the shoulder rather than through it. The elbow comes in over the top, and
    // goes back out round the side, so that it is never asked to be on both sides at once.
    p.hands[i].y += 0.8 * tuck * (1 - tuck);
    const r = out > 0 ? 1 - late : into,
      by = out > 0 ? v(d * 0.6, 0.8, 0.1) : v(d * 0.3, -0.5, 1);
    p.elbows[i]
      .multiplyScalar((1 - r) ** 2)
      .addScaledVector(by, 2 * r * (1 - r))
      .addScaledVector(v(d * 0.05, -1, 0.25), r * r);
    for (const q of [p.hands[i], p.feet[i]]) q.applyAxisAngle(axis, turn);
    for (const q of [p.knees[i], p.elbows[i]]) q.applyAxisAngle(v(0, 1, 0), turn);
    p.toe[i] += turn;
  }
  p.hipYaw += turn;
  p.twist += turn;
  p.look += turn;
  // Higher on a hip and a shoulder than flat on the back, and on the forearms face down.
  p.y += 0.05 * Math.sin(turn) ** 2 + 0.035 * (1 - Math.cos(turn));
  p.nod += 0.2 * tuck;
}
// How far from where the exchange has them, from the roll until they walk back.
function shifted(p, roll, t, s) {
  const back = 1 - smooth(t, roll.t0 + 0.08, roll.t1 - 0.08);
  const k = smooth(t, roll.from, roll.to) * back;
  p.x += roll.dx * k;
  p.z += roll.dz * k;
  // Round to face the one who missed while they scramble up.
  p.yaw += roll.turn * smooth(t, s.up + 0.1, s.done) * back;
}

// --- the one who is up -------------------------------------------------------
const boot = { reach: 0.5, side: 0.09, belly: 0.17 };
// Where on the body it lands, how far out the knees go, the step in behind it,
// how far away a roll takes somebody, and the height of the hips over the heels.
const elbow = {
  chest: 0.36,
  knees: 0.5,
  step: 0.3,
  roll: 0.95,
  hips: 0.4,
  ankle: 0.1,
  knee: 0.07,
  sole: 0.08,
};
// Both knees instead: lower down the body, from further back, and they land on it.
const kneeDrop = { chest: 0.24, knees: 0.3, step: 0.5 };

// From the pelvis to a point in the wrestler's own frame.
function local(p, x, z, scale) {
  const dx = x - p.x,
    dz = z - p.z;
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  return { x: (-s * dx - c * dz) / scale.x, z: c * dx - s * dz };
}
// Where a boot of this pose stands, the other way round.
function printOf(p, i, scale) {
  const f = p.feet[i],
    s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const turned = p.toe[i] - (i ? -0.14 : 0.14);
  return {
    x: p.x - s * f.x * scale.x + c * f.z,
    z: p.z - c * f.x * scale.x - s * f.z,
    yaw: p.yaw + Math.atan2(Math.sin(turned) * scale.x, Math.cos(turned)),
  };
}
const inside = (x, z) => Math.abs(x) + Math.abs(z) < (ropeLine - 0.42) * Math.SQRT2;
const nearest = (angle, to) => angle - 2 * PI * Math.round((angle - to) / (2 * PI));

const plans = new WeakMap();
function planOf(beat, side, pair, pose, placed = pose) {
  const key = [side, ring.size, ...pair.map(({ x, y }) => `${x.toFixed(4)},${y.toFixed(4)}`)].join("|");
  let known = plans.get(beat);
  if (!known) plans.set(beat, (known = new Map()));
  if (known.has(key)) return known.get(key);
  const { hinge, hold, sides, idle } = beat.down;
  const scale = pair[side];
  const end = hinge + hold;
  const start = idle.from + 0.1;
  const home = pose(side, hinge);
  const other = pose(1 - side, sides[1 - side].rest);
  // The one on the mat, in the frame of the one standing. Along the body
  // towards the head, and across it.
  const at = { x: -other.x, z: -other.z };
  const on = other.pitch > 0.5 ? -1 : 1;
  const ax = on * Math.cos(other.yaw),
    az = -on * Math.sin(other.yaw);
  const point = (along, across) => ({
    x: at.x + ax * along - az * across,
    z: at.z + az * along + ax * across,
  });
  const along = (home.x - at.x) * ax + (home.z - at.z) * az,
    across = -(home.x - at.x) * az + (home.z - at.z) * ax;
  const g = side ? -1 : 1;
  let rows,
    over = 0,
    stomps = [],
    target = null,
    drop = null,
    roll = null,
    done;
  if (idle.act === "stomp") {
    stomps = idle.stomps;
    // The side they are on already, or else the far one, behind the body.
    const far = g * ax > 0 ? -1 : 1;
    let way = Math.abs(across) > 0.32 ? Math.sign(across) : far;
    const spot = (k) => point(boot.belly, k * (boot.reach + 0.12 * (pair[1 - side].x - 1)));
    if (!inside(spot(way).x, spot(way).z)) way = -way;
    const stand = spot(way);
    over = way;
    target = point(boot.belly, 0);
    // Facing across the body.
    const face = nearest(Math.atan2(-(target.z - stand.z), target.x - stand.x), home.yaw);
    stand.x -= -Math.sin(face) * -boot.side;
    stand.z -= -Math.cos(face) * -boot.side;
    const round = along < -0.3 || along > 0.7 ? point(along * 0.62, way * 0.72) : null;
    const first = stomps[0] - 0.42,
      last = stomps.at(-1) + 0.4;
    done = Math.min(end - 0.1, last + 1.7);
    const there = [stand.x, stand.z, face],
      back = [home.x, home.z, home.yaw];
    const half = [round?.x, round?.z, (face + home.yaw) / 2];
    rows = [
      [start, ...back],
      ...(round ? [[mix(start, first, 0.42), ...half]] : []),
      [first, ...there],
      [last, ...there],
      ...(round ? [[mix(last, done, 0.58), ...half]] : []),
      [done, ...back],
    ];
  } else if (idle.act === "drop") {
    const { at: hit, miss } = idle;
    const both = idle.kind === "knees";
    const aim = both ? kneeDrop : elbow;
    const far = g * ax > 0 ? -1 : 1;
    let way = Math.abs(across) > 0.32 ? Math.sign(across) : far;
    const knees = both ? aim.knees : aim.knees + 0.1 * (pair[1 - side].x - 1);
    // With no room to roll far, the one coming down is that much further off.
    let wide = 0;
    const spot = (k, back = aim.step) => point(aim.chest, k * (knees + wide + back));
    // How far they can roll away from somebody kneeling on that side of them.
    // Where they lie after it, and where they kneel and stand on the way back up.
    const marks = miss ? [other, pose(1 - side, hinge), placed(1 - side, beat.length)] : [];
    const room = (k) => {
      for (let far = elbow.roll; far > 0.42; far -= 0.05)
        if (marks.every((q) => inside(q.x - az * k * far, q.z + ax * k * far))) return far;
      return 0.4;
    };
    const fits = (k) => inside(spot(k).x, spot(k).z);
    if (miss) {
      // The one on the mat needs the room more than the one coming down does.
      const near = (k) => Math.abs(spot(k).x) + Math.abs(spot(k).z) < (ropeLine - 0.2) * Math.SQRT2;
      const worth = (k) => (near(k) ? room(k) : 0) + (k === way ? 0.01 : 0);
      if (worth(-way) > worth(way)) way = -way;
      wide = 0.7 * Math.max(0, 0.9 - room(way));
    } else if (!fits(way) && fits(-way)) way = -way;
    over = way;
    target = point(aim.chest, way * wide);
    const stand = spot(way),
      knelt = spot(way, 0);
    const face = nearest(Math.atan2(-(target.z - stand.z), target.x - stand.x), home.yaw);
    const round = along < -0.3 || along > 0.7 ? point(along * 0.62, way * 0.8) : null;
    const first = hit - 1;
    // Longer on their knees over an elbow that found the mat.
    const rise = miss ? Math.max(hit + 1.3, end - 2.3) : hit + 0.55;
    // Somebody kneeling on a body has to get off it before they can stand.
    const off = both && !miss ? 0.5 : 0;
    const up = rise + off + 1.05;
    done = Math.min(end - 0.1, up + 0.9);
    const there = [stand.x, stand.z, face],
      low = [knelt.x, knelt.z, face],
      back = [home.x, home.z, home.yaw];
    const half = [round?.x, round?.z, (face + home.yaw) / 2];
    rows = [
      [start, ...back],
      ...(round ? [[mix(start, first, 0.45), ...half]] : []),
      [first, ...there],
      [hit - 0.4, ...there],
      [hit - 0.04, ...low],
      ...(off ? [[rise, ...low]] : []),
      [rise + off + 0.45, ...(off ? there : low)],
      [up, ...there],
      ...(round ? [[mix(up, done, 0.55), ...half]] : []),
      [done, ...back],
    ];
    drop = { hit, miss: !!miss, rise, up, arm: 1, both, off };
    if (miss) {
      // Away from the knees, in the frame of the one who rolls, and back on their
      // feet to where the exchange has them before its clock starts again.
      const length = room(way);
      const dx = -az * way * length,
        dz = ax * way * length;
      const sense = Math.sign(-dx * Math.sin(other.yaw) - dz * Math.cos(other.yaw)) || 1;
      const theirs = pair[1 - side];
      // They watch the one on their knees, and step back in as that one gets up.
      const stood = placed(1 - side, beat.length);
      const t1 = end + 0.4,
        t0 = t1 - 1.05;
      const facing = nearest(Math.atan2(dz, -dx), stood.yaw) - stood.yaw;
      const turn = Math.max(-1.3, Math.min(1.3, facing));
      const path = (t) => {
        const k = 1 - smooth(t, t0 + 0.08, t1 - 0.08);
        return { x: stood.x + dx * k, z: stood.z + dz * k, yaw: stood.yaw + turn * k };
      };
      const feet = footfalls(path, {
        from: t0,
        to: t1 - 0.3,
        scale: theirs,
        seed: idle.seed + 5,
        kicks: [],
        planted: [],
        loose: () => 0,
      });
      feet.forEach((list, i) => {
        const print = printOf(stood, i, theirs);
        const first = printOf({ ...stood, yaw: stood.yaw + turn }, i, theirs);
        Object.assign(list[0], { x: first.x + dx, z: first.z + dz, yaw: first.yaw });
        const lift = Math.max(list.at(-1).land + 0.02, t1 - (i ? 0.26 : 0.5));
        list.push({ lift, land: lift + 0.24, ...print });
      });
      roll = { from: hit - 0.6, to: hit + 0.12, dx, dz, sense, t0, t1, feet, turn };
    }
  } else if (idle.act === "taunt") {
    // Out to the crowd in front of the camera, or as near as they can turn.
    const face = nearest((-g * PI) / 2, home.yaw);
    const turn = home.yaw + Math.max(-1.75, Math.min(1.75, face - home.yaw));
    done = Math.min(end - 0.1, Math.max(start + 2.6, sides[1 - side].up + 0.9));
    rows = [
      [start, home.x, home.z, home.yaw],
      [start + 0.75, home.x, home.z, turn],
      [done - 0.85, home.x, home.z, turn],
      [done, home.x, home.z, home.yaw],
    ];
  } else if (idle.act === "stalk") {
    // Round them and back, with the eyes on them all the way.
    done = end - 0.1;
    const middle = point(0.1, 0);
    const from = Math.atan2(home.z - middle.z, home.x - middle.x),
      radius = Math.hypot(home.x - middle.x, home.z - middle.z);
    const room = (sign) => {
      let a = 0;
      const most = Math.min(1.25, (0.33 * (done - start)) / Math.max(0.8, radius));
      while (
        a < most &&
        inside(
          middle.x + radius * Math.cos(from + sign * (a + 0.25)),
          middle.z + radius * Math.sin(from + sign * (a + 0.25)),
        )
      )
        a += 0.05;
      return a;
    };
    const first = idle.seed % 2 ? 1 : -1;
    const way = room(first) >= room(-first) - 0.2 ? first : -first;
    const sweep = way * room(way);
    rows = [0, 0.25, 0.5, 0.75, 1].map((k) => {
      const a = from + sweep * Math.sin(PI * k);
      const w = Math.sin(PI * k);
      const x = middle.x + radius * Math.cos(a),
        z = middle.z + radius * Math.sin(a);
      const look = nearest(Math.atan2(-(middle.z - z), middle.x - x), home.yaw);
      return [mix(start, done, k), x, z, mix(home.yaw, look, w)];
    });
  } else {
    done = Math.min(end - 0.1, Math.max(start + 1.6, sides[1 - side].up + 0.7));
  }
  const plan = {
    act: idle.act,
    start,
    done,
    home,
    stomps,
    over,
    target,
    drop,
    roll,
    route: null,
    feet: null,
  };
  if (rows) {
    const path = track(rows);
    plan.route = (t) => {
      const [x, z, yaw] = path(t);
      return { x, z, yaw };
    };
    plan.feet = footfalls(plan.route, {
      from: start,
      to: done - 0.3,
      scale,
      seed: idle.seed + side,
      kicks: stomps,
      planted: [],
      loose: () => 0,
    });
    // From the boots as they are to the boots as they were.
    plan.feet.forEach((list, i) => {
      const print = printOf(home, i, scale);
      Object.assign(list[0], print);
      const lift = Math.max(list.at(-1).land + 0.02, done - (i ? 0.26 : 0.5));
      list.push({ lift, land: Math.max(lift + 0.12, lift + 0.24), ...print });
    });
  }
  known.set(key, plan);
  return plan;
}

function stand(p, beat, side, t, { pair, pose, placed, rigs }) {
  const { hinge, hold, idle } = beat.down;
  const s = beat.down.sides[side];
  const scale = pair[side];
  const tired = worn(beat.fatigue[side]);
  // Somebody who rolled away steps back in as the other one gets off their knees.
  const roll =
    s && side !== beat.offense && idle?.miss ? planOf(beat, beat.offense, pair, pose, placed).roll : null;
  if (roll && t > roll.t0 && t < roll.t1 + 0.3) {
    const feet = p.feet.map((f) => f.clone()),
      toe = [...p.toe],
      shoe = [...p.shoe];
    plant(p, roll.feet, t, scale);
    const w = span(t, roll.t0, roll.t0 + 0.2, roll.t1 + 0.02, roll.t1 + 0.3);
    for (const i of [0, 1]) {
      p.feet[i].lerpVectors(feet[i], p.feet[i], w);
      p.toe[i] = mix(toe[i], p.toe[i], w);
      p.shoe[i] = mix(shoe[i], p.shoe[i], w);
    }
    for (const foot of p.feet) foot.y += p.y;
    settleHips(p, scale);
    for (const foot of p.feet) foot.y -= p.y;
  }
  if (roll) {
    // Hands up and on their toes, waiting for the other one to turn round.
    const ready = span(t, s.done + 0.5, s.done + 1.1, roll.t1 - 0.2, roll.t1 + 0.5);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.hands[i].lerp(v(d * 0.17, 0.42 + 0.02 * Math.sin(6.1 * t + i), 0.33 - 0.07 * i), 0.8 * ready);
      p.elbows[i].lerp(v(d * 0.6, -1, -0.3), 0.6 * ready);
    }
    p.spine += 0.1 * ready;
    p.y -= (0.03 + 0.012 * Math.sin(6.1 * t)) * ready;
    return;
  }
  // Down on one knee to wait for the other one, breathing hard.
  if (s) {
    if (s.done > hinge + hold - 1.2) return;
    const rest = span(t, s.done - 0.3, s.done + 0.5, hinge + hold - 0.6, hinge + hold);
    p.spine += 0.045 * rest * Math.sin(4.7 * t);
    p.nod -= rest * (0.1 + 0.05 * Math.sin(4.7 * t - 0.4));
    p.exertion = Math.max(p.exertion || 0, rest);
    return;
  }
  // Nobody stands still, whatever they are doing.
  const awake = span(t, hinge - 0.3, hinge + 0.4, hinge + hold - 0.4, hinge + hold + 0.3);
  if (idle && side === beat.offense) {
    const plan = planOf(beat, side, pair, pose, placed);
    const { act, start, done, home } = plan;
    if (t > start && t < done + 0.3) {
      if (plan.route) {
        const here = plan.route(t);
        p.x += here.x - home.x;
        p.z += here.z - home.z;
        p.yaw += here.yaw - home.yaw;
        const feet = p.feet.map((f) => f.clone()),
          toe = [...p.toe],
          shoe = [...p.shoe];
        plant(p, plan.feet, t, scale);
        const w = span(t, start, start + 0.25, done + 0.02, done + 0.3);
        for (const i of [0, 1]) {
          p.feet[i].lerpVectors(feet[i], p.feet[i], w);
          p.toe[i] = mix(toe[i], p.toe[i], w);
          p.shoe[i] = mix(shoe[i], p.shoe[i], w);
        }
      }
      if (act === "stomp") stomping(p, plan, t, scale, pair[1 - side]);
      else if (act === "drop") dropping(p, plan, t, scale, pair[1 - side], rigs[side].joints);
      else if (act === "taunt") showing(p, plan, t, idle.seed);
      else if (act === "stalk") prowling(p, plan, t);
      else gasping(p, plan, t);
      for (const foot of p.feet) foot.y += p.y;
      settleHips(p, scale);
      for (const foot of p.feet) foot.y -= p.y;
    }
  }
  if (awake) poise(p, t, scale, { side, tired, weight: awake });
}

function stomping(p, { stomps, target, start, done }, t, scale, below) {
  const w = span(t, start, start + 0.5, done - 0.6, done);
  // Looking down at them.
  p.nod += 0.34 * w;
  p.spine += 0.1 * w;
  for (const at of stomps) {
    const dt = t - at;
    if (dt < -0.42 || dt > 0.36) continue;
    const up = smooth(dt, -0.36, -0.13) * (1 - smooth(dt, 0.08, 0.32));
    if (!up) continue;
    const drive = smooth(dt, -0.13, 0) ** 1.4;
    const to = local(p, target.x, target.z, scale);
    // The knee comes up to the belt, and the heel goes through them.
    const top = 0.125 + 0.13 * below.x;
    const height = mix(0.6, top + 0.085, drive) / scale.y - p.y;
    p.feet[1].lerp(v(mix(-0.13, to.x, drive), height, mix(0.24, to.z, drive)), up);
    p.toe[1] = mix(p.toe[1], -0.1, up);
    p.shoe[1] = mix(p.shoe[1], mix(0.35, -0.12, drive), up);
    p.knees[1].lerp(v(-0.2, 0.35, 1), up);
    const hit = smooth(dt, -0.1, 0) * (1 - smooth(dt, 0.05, 0.34));
    p.y -= 0.035 * hit;
    for (const foot of p.feet) foot.y += 0.035 * hit;
    p.spine += 0.2 * hit - 0.08 * up * (1 - drive);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.hands[i].lerp(v(d * 0.44, 0.36 - 0.22 * drive, 0.1), 0.75 * up);
      p.elbows[i].lerp(v(d, -0.35, -0.6), up);
    }
  }
}

// Up on the toes with the elbow as high as it goes, then all of their weight down
// behind it: knees to the mat beside the ribs and the point of the elbow into the
// chest. If nobody is there any more it is the mat, and they stay over the arm.
function dropping(p, { drop, target }, t, scale, below, joints) {
  const { hit, miss, both, off } = drop;
  const arm = drop.arm,
    // They come down off the body only once the knees are clear of it.
    slid = smooth(t, drop.rise + 0.8 * off, drop.rise + 1.5 * off + 1e-3),
    rise = drop.rise + off;
  const s = t - hit;
  const d = arm ? -1 : 1,
    free = 1 - arm;
  const there = span(t, hit - 1.3, hit - 0.8, rise + 0.6, rise + 1.2);
  p.nod += 0.3 * there;
  const wind = span(s, -1, -0.62, -0.36, -0.14);
  const fall = smooth(s, -0.4, -0.02);
  const low = fall * (1 - smooth(t, rise + 0.1, rise + 1));
  const over = fall * (1 - (miss ? smooth(s, 0.3, 0.9) : smooth(t, rise - 0.15, rise + 0.55)));
  const hurt = miss ? smooth(s, 0.25, 0.8) * (1 - smooth(t, rise + 0.05, rise + 0.9)) : 0;
  const jolt = smooth(s, 0, 0.05) * Math.exp(-5 * Math.max(0, s - 0.05));
  // How high the body under them is, where the knees come down on it.
  const top = (miss ? 0 : 0.15 + 0.13 * below.x) / scale.y;
  const lift = both ? (top + (miss ? 0 : 0.03 / scale.y)) * (1 - slid) : 0;
  if (both) {
    // Both arms back and up, and the knees tucked on the way.
    p.spine -= 0.1 * wind;
    for (const i of [0, 1]) {
      const e = i ? -1 : 1;
      p.hands[i].lerp(v(e * 0.62, 0.6, -0.02), wind);
      p.elbows[i].lerp(v(e * 0.2, -0.5, -0.8), wind);
    }
  } else {
    p.spine -= 0.12 * wind;
    p.twist -= 0.3 * d * wind;
    p.hands[free].lerp(v(-d * 0.42, 0.3, 0.3), wind);
  }
  // Down over the heels.
  // Never so low that the knees would have to fold further than knees do: the shins lie back
  // along the mat, so the thighs have to stand a good way up from them.
  const upper = joints[9].distanceTo(joints[8]),
    lower = joints[10].distanceTo(joints[9]);
  const knee = elbow.knee / scale.y + lift,
    ankle = elbow.ankle / scale.y + lift;
  const least = knee + upper * Math.sin(Math.asin((ankle - knee) / lower) + (48 * PI) / 180);
  const hips = Math.max(elbow.hips / scale.y + lift, least);
  p.y = mix(p.y, hips, low);
  p.spine += 0.05 * jolt * low;
  // Up off the mat first, when it is the knees.
  if (both) p.y += (0.16 / scale.y) * span(s, -0.42, -0.26, -0.2, -0.04);
  const lean = both ? (miss ? 0.75 : 0.34) : miss ? 1.3 : 1.15;
  p.pitch += lean * over + (both ? 0.3 : 0.55) * hurt;
  p.spine += (both ? 0.14 : 0.28) * over + 0.2 * hurt + 0.05 * hurt * Math.sin(5.3 * t);
  if (!both) p.twist += 0.34 * d * over;
  p.nod += 0.36 * hurt;
  if (miss) {
    p.hitReaction = Math.max(p.hitReaction || 0, jolt);
    p.exertion = Math.max(p.exertion || 0, hurt);
  }
  // Both knees on the mat, and one foot under them again before the other.
  const ahead = Math.sqrt(Math.max(0, upper * upper - (hips - knee) ** 2)),
    behind = Math.sqrt(Math.max(0, lower * lower - (ankle - knee) ** 2));
  for (const i of [0, 1]) {
    const e = i ? -1 : 1;
    // Up tall on both knees first: a foot brought forward from sitting on the heels has nowhere to go.
    const after = i === free ? 0.34 : 0.62;
    const leave = smooth(t, rise + after, rise + after + 0.42);
    // The feet are kicked out from under them first, so the knees lead the way down.
    const kneel = smooth(s, -0.42, -0.2) * (1 - smooth(leave, 0.55, 1));
    // The thigh goes from the knee on the mat to level, with a foot planted in front, and the shin
    // from lying back along the mat to nearly upright under the knee. A foot taken straight to
    // where it will stand passes under the hips, and that throws the knee up in a frame or two.
    // While the hips are low the boot they will stand on is on the mat, not below it.
    p.feet[i].y = Math.max(p.feet[i].y, elbow.sole / scale.y - p.y);
    // While the hips are too high for the knee to be down it hangs ahead of them, never straight
    // under, so that it does not shoot forward as they sit back. The toes stay down behind.
    const steep = 1.15;
    const under = Math.max(knee, p.y - upper * Math.sin(steep));
    const thigh = mix(Math.asin(Math.min(Math.sin(steep), Math.max(-1, (p.y - knee) / upper))), 0.12, leave),
      shin = mix(Math.asin(Math.max(-1, Math.min(1, (ankle - under) / lower))), -1, leave);
    p.feet[i].lerp(
      v(
        e * 0.2,
        lower * Math.sin(shin) - upper * Math.sin(thigh),
        upper * Math.cos(thigh) - lower * Math.cos(shin),
      ),
      kneel,
    );
    p.shoe[i] = mix(p.shoe[i], 1.45, kneel * (1 - leave));
    p.toe[i] = mix(p.toe[i], 0, kneel);
    // Shins straight back from the knees: a knee wider than its boot turns the hip out past its range.
    p.knees[i].lerp(v(e * 0.08, 0, 1), kneel);
  }
  if (both) {
    // Arms out for balance. After a miss both hands have hold of a knee.
    for (const i of [0, 1]) {
      const e = i ? -1 : 1;
      p.hands[i].lerp(v(e * 0.56, 0.24, 0.16), low * (1 - hurt));
      p.elbows[i].lerp(v(e * 0.2, -0.5, -0.8), low * (1 - hurt));
      p.hands[i].lerp(v(d * 0.2 + e * 0.05, knee - p.y + 0.1, ahead - 0.04), hurt);
      // Elbows out and back: brought round to the front they would have to swing the whole way.
      p.elbows[i].lerp(v(e * 0.7, -0.4, -0.5), hurt);
    }
    return;
  }
  // The arm is cocked with the fist at the chest and the elbow up and out, and the fist stays there
  // against the body all the way down, so that only the elbow swings.
  const letGo = miss ? smooth(s, 0.2, 0.7) : smooth(t, rise - 0.1, rise + 0.45);
  const cock = smooth(s, -1, -0.62) * (1 - letGo);
  p.hands[arm].lerp(v(d * 0.03, 0.42, 0.34).applyAxisAngle(v(1, 0, 0), lean * over), cock);
  p.elbows[arm].lerp(v(d * 0.9, 0.5, -0.3), cock);
  // Then the point of the elbow.
  const to = local(p, target.x, target.z, scale);
  const point = top + 0.07 / scale.y;
  const strike = fall * (1 - letGo);
  p.hands[arm].lerp(v(to.x + d * 0.04, point - p.y + 0.22, to.z - 0.13), strike);
  p.elbows[arm].lerp(v(d * 0.2, -0.2, 1), strike);
  // The other hand finds the mat. After a miss it has hold of the elbow.
  p.elbows[free].lerp(v(-d * 0.5, 0, -1), low);
  p.hands[free].lerp(v(-d * 0.36, 0.05 / scale.y - p.y, 0.36), low * (1 - hurt));
  p.hands[arm].lerp(v(d * 0.1, 0.3, 0.2), hurt);
  p.elbows[arm].lerp(v(d * 0.8, -0.6, 0.2), hurt);
  p.hands[free].lerp(v(d * 0.2, 0.17, 0.24), hurt);
}

// Arms out wide to the whole building, or both biceps.
function showing(p, { start, done }, t, seed) {
  const w = span(t, start + 0.25, start + 0.95, done - 1.05, done - 0.35);
  const flex = seed % 2;
  const beat = Math.sin(3.4 * (t - start));
  p.spine -= 0.13 * w;
  p.nod -= 0.2 * w;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.hands[i].lerp(flex ? v(d * 0.43, 0.72 + 0.012 * beat, 0.12) : v(d * 0.7, 0.62 + 0.045 * beat, 0.1), w);
    // Out round the shoulder and not up through the chest.
    p.hands[i].x += d * 0.16 * Math.sin(PI * w);
    p.elbows[i].lerp(flex ? v(d, 0.05, -0.1) : v(d * 0.6, -1, -0.3), w);
    p.curl[i] = mix(p.curl[i], flex ? 1 : 0.08, w);
  }
}

function prowling(p, { start, done }, t) {
  const w = span(t, start, start + 0.7, done - 0.8, done - 0.1);
  p.nod += 0.24 * w;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.hands[i].lerp(v(d * 0.33, 0.13 + 0.02 * Math.sin(2.7 * t + 2 * i), 0.24), 0.72 * w);
    p.elbows[i].lerp(v(d, -0.7, -0.5), 0.6 * w);
  }
}

// Bent over with the hands on the knees.
function gasping(p, { start, done }, t) {
  const w = span(t, start, start + 0.8, done - 0.8, done);
  const heave = Math.sin(5.1 * t);
  p.spine += w * (0.62 + 0.035 * heave);
  p.nod -= w * (0.24 + 0.03 * heave);
  p.y -= 0.085 * w;
  for (const foot of p.feet) foot.y += 0.085 * w;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.hands[i].lerp(v(d * 0.2, -0.27, 0.36), w);
    p.elbows[i].lerp(v(d, -0.1, 0.15), w);
    p.curl[i] = mix(p.curl[i], 0.28, w);
  }
  p.exertion = Math.max(p.exertion || 0, w);
}

// After a spinebuster the attacker kneels between the legs. The leg their first
// boot comes up past is pushed out of the way, limp as it is.
export function partLegs(poses, frame) {
  const { beat } = frame;
  if (!isDown(beat) || beat.form !== "spinebuster") return;
  const w = span(downTime(frame) - beat.landing * beat.length, 0.5, 0.85, 1.4, 2);
  if (!w) return;
  const p = poses[1 - beat.offense];
  const i = beat.variant < 0 ? 1 : 0,
    d = i ? -1 : 1;
  p.feet[i].x += 0.35 * d * w;
  p.knees[i].lerp(v(d, 0.2, 0.6), 0.6 * w);
}

// `pose(side, seconds)` is the exchange itself at a point of its own clock.
export function onTheMat(p, side, frame, context) {
  const { beat } = frame;
  const t = downTime(frame);
  const s = beat.down.sides[side];
  const landed = beat.landing * beat.length;
  p.floored = s ? span(t, landed, landed + 0.12, s.up, s.up + 0.5) : 0;
  if (s && t > s.from && t < s.up + 0.5) {
    const { joints } = context.rigs[side];
    const lies = p.pitch < 0.9;
    const idle = side === beat.offense ? null : beat.down.idle;
    const kicked = idle?.stomps;
    const drop = idle?.act === "drop" ? idle : null;
    const plan =
      kicked || drop ? planOf(beat, beat.offense, context.pair, context.pose, context.placed) : null;
    const over = plan ? plan.over : 0;
    const arms = lie(p, beat, side, t, lies && bones(p, joints), over);
    if (kicked) takeStomp(p, kicked, t, over);
    const jolt = drop && !drop.miss && takeDrop(p, drop.at, t, over);
    if (lies) aim(p, joints, arms);
    // The far arm flies up off the mat with the rest of them.
    if (jolt) p.hands[over > 0 ? 1 : 0].y += 0.2 * jolt;
    if (plan?.roll) rollAway(p, plan.roll, t);
  }
  if (s && side !== beat.offense && beat.down.idle?.miss) {
    const { roll } = planOf(beat, beat.offense, context.pair, context.pose, context.placed);
    if (t > roll.from) shifted(p, roll, t, s);
  }
  if (t > (s?.done ?? beat.down.hinge) - 0.3) stand(p, beat, side, t, context);
}
