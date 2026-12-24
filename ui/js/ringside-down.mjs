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
  const stomps = side === beat.offense ? null : beat.down.idle?.stomps;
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
      : j === 1 - i
        ? smooth(since, dead + 0.05, dead + 1.05) * (1 - dropped)
        : 0;
    p.curl[j] = mix(p.curl[j], 0.28, w);
    const to = head && !stomps ? arms.head : arms.belly;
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

// --- the one who is up -------------------------------------------------------
const boot = { reach: 0.5, side: 0.09, belly: 0.17 };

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
function planOf(beat, side, pair, pose) {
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
  const plan = { act: idle.act, start, done, home, stomps, over, target, route: null, feet: null };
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

function stand(p, beat, side, t, { pair, pose }) {
  const { hinge, hold, idle } = beat.down;
  const s = beat.down.sides[side];
  const scale = pair[side];
  const tired = worn(beat.fatigue[side]);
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
    const plan = planOf(beat, side, pair, pose);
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
    const kicked = side !== beat.offense && beat.down.idle?.stomps;
    const over = kicked ? planOf(beat, beat.offense, context.pair, context.pose).over : 0;
    const arms = lie(p, beat, side, t, lies && bones(p, joints), over);
    if (kicked) takeStomp(p, kicked, t, over);
    if (lies) aim(p, joints, arms);
  }
  if (t > (s?.done ?? beat.down.hinge) - 0.3) stand(p, beat, side, t, context);
}
