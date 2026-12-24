// Exchanges of blows, from the fifth move book. RingsideAI.trade decides who
// throws what, when, and whether it lands, is blocked or slipped. This turns the
// list into two people fighting over ground. A blow drives its target back, the
// feet go after the falling weight, and the attacker has to follow to land the
// next one. It ends where the blows have taken them: in the middle, against the
// ropes or in a corner.
//
// Everything is worked out from the list, never from the frame before, so a
// seek, a replay or slow motion rebuilds the same picture.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { soleDepth } from "./ringside-boots.mjs";
import { anchor } from "./ringside-footwork.mjs";
import { heft, settleHips } from "./ringside-gaits.mjs";
import { mix, smooth, span, track } from "./ringside-slams.mjs";
import { pads, ring, ropeLine } from "./ring-plan.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const { PI } = Math;
export const isTrade = (beat) => !!beat?.trade;

// Metres between the two when it lands, before the arm or leg is fitted to its
// target, and how far a full-strength one of each drives them back.
const blows = {
  jab: { range: 1.12, push: 0.07 },
  cross: { range: 1.12, push: 0.24 },
  forearm: { range: 0.86, push: 0.4 },
  chop: { range: 0.87, push: 0.22 },
  hook: { range: 0.86, push: 0.16 },
  kick: { range: 1.04, push: 0.42 },
  low: { range: 0.98, push: 0.05 },
  high: { range: 0.9, push: 0.5 },
};
const legs = ["kick", "low", "high"];
// Seconds before a blow lands that the one who throws it has to be there, and
// the metres a second they step in at.
const before = (type) => (legs.includes(type) ? 0.27 : 0.05);
const quickest = 1.7;
// On guard, out of reach, and with a hand on the other's shoulder.
const apart = 1.17,
  wide = 1.36;
// The back of somebody leaning on the ropes, and sat back on the pads.
const against = {
  ropes: () => ropeLine - 0.15,
  corner: () => pads.out - (ring.frame === "cage" ? 0.45 : 0.36),
};

const roll = (seed, n) => {
  const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const mass = ({ x, y }) => x * x * y;

// --- the ground they cover ---------------------------------------------------
// Along one line, from the attacker to the opponent, in metres. The attacker of
// the exchange is the one who starts it, not whoever comes out on top.
function layout(beat, scales) {
  const { hits, offense, length, trade, fatigue } = beat;
  const edge = (beat.edge ?? 0.12) * length;
  const seed = trade.seed;
  const winner = hits.at(-1)[1];
  // Which way each goes when driven back.
  const back = (side) => (side === offense ? -1 : 1);
  const at = { [offense]: -wide, [1 - offense]: 0 };
  const rows = [0, 1].map((side) => [[edge, at[side], 0]]);
  const put = (side, t, x, z = 0) => {
    const list = rows[side];
    const last = list.at(-1);
    if (t < last[0] + 0.05) {
      last[1] = x;
      last[2] = z;
    } else list.push([t, x, z]);
    at[side] = x;
  };
  const hold = (side, t) => {
    const last = rows[side].at(-1);
    if (t > last[0] + 0.05) put(side, t, last[1], last[2]);
  };
  const struck = [[], []],
    thrown = [[], []];
  let free = [edge + 0.1, edge + 0.1];
  hits.forEach(([f, side, type, , { power, answer, drive, held, last }], n) => {
    const t = f * length,
      other = 1 - side;
    const { range, push } = blows[type];
    // Step in to land it. From further off it takes longer.
    const from = at[side],
      to = at[other] - back(other) * range;
    const need = 0.26 + 0.52 * Math.abs(to - from);
    // A kick is thrown off a foot that is already down, so get there sooner.
    const early = before(type);
    hold(side, Math.max(free[side], t - early - need));
    put(side, t - early, to);
    hold(side, t + 0.1);
    hold(other, t + 0.03);
    // Lighter and wearier people go further.
    const weight = Math.max(0.78, Math.min(1.28, Math.sqrt(mass(scales[side]) / mass(scales[other]))));
    const force = power * weight * (0.88 + 0.34 * fatigue[other]);
    let away = push * weight * (0.85 + 0.5 * fatigue[other]) * (last ? 1.5 : 1);
    if (answer === "block") away = 0.09 + 0.12 * power;
    if (answer === "slip") away = 0.1;
    if (held) away = 0.03;
    if (drive) away = trade.to === "corner" ? 1.45 : 1.15;
    // No further than whoever has to throw the next one can cover in the time.
    const [f2, s2, type2] = hits[n + 1] ?? [];
    if (f2 && !drive) {
      const time = f2 * length - before(type2) - t;
      const nearer = range + (answer === "slip" ? -0.05 : 0) - blows[type2].range;
      // Whoever was hit has to stop going back before they can come forward.
      const most =
        s2 === side
          ? quickest * (time - (legs.includes(type) ? 0.42 : 0.26)) - nearer
          : (quickest * (time - 0.24) - nearer) / (1 + 1.05 * quickest);
      away = Math.max(0.03, Math.min(away, most));
    }
    // One step for a knock, and another for every thirty centimetres.
    const time = drive ? 0.72 : 0.24 + 1.05 * away;
    const lands = at[other] + back(other) * away;
    if (away > 0.2) put(other, t + 0.09, at[other] + back(other) * away * 0.1);
    put(other, t + (answer === "slip" ? 0.16 : time), lands);
    free[other] = t + time;
    // Someone who swings and misses falls in after it.
    if (answer === "slip") put(side, t + 0.3, at[side] + back(other) * 0.05);
    free[side] = t + (legs.includes(type) ? 0.42 : 0.26);
    const next = hits.slice(n + 1);
    const hit = {
      t,
      type,
      answer,
      force,
      drive,
      held,
      last,
      // A left turns the head one way, everything else the other.
      turn: type === "jab" ? 1 : -1,
      // Seconds until this one has to do something else.
      until: Math.min(...next.map((h) => (h[0] - f) * length - (h[1] === other ? 0.42 : 0.02)), 9),
    };
    struck[other].push(hit);
    thrown[side].push(hit);
  });
  // The dust settles. The one who won it backs off a step to look at the work.
  const done = length - edge - 0.03;
  const final = hits.at(-1)[0] * length;
  hold(winner, Math.max(free[winner], final + 0.4));
  // Only as far as there is time for. The walk to the next exchange does the rest.
  const ease = (side, to) => {
    const room = Math.max(0, done - rows[side].at(-1)[0]);
    const far = Math.min(1.6 * room, 4 * room * room);
    put(side, done, Math.max(at[side] - far, Math.min(at[side] + far, to)));
  };
  if (trade.to === "middle") ease(winner, at[1 - winner] - back(1 - winner) * wide * 1.06);
  else {
    // Off the ropes or the pads again, and out into the open.
    hold(1 - winner, final + 0.42);
    ease(1 - winner, at[1 - winner] - back(1 - winner) * 0.42);
    ease(winner, at[1 - winner] - back(1 - winner) * wide * 1.06);
  }
  for (const side of [0, 1]) hold(side, done);
  // Lay it out in the ring. A fight that ends on the ropes is measured back from
  // them, so it starts further out in a bigger ring.
  const span = rows.map((list) => list.map((r) => r[1]));
  let shift, line;
  if (trade.to === "middle") {
    const all = span.flat();
    shift = -(Math.min(...all) + Math.max(...all)) / 2;
    line = 0.5 * (roll(seed, 1) - 0.5);
  } else {
    const loser = 1 - winner;
    const wall = Math.max(...span[loser].map((x) => x * back(loser)));
    shift = back(loser) * (against[trade.to]() - wall);
    // The ropes run an eighth of a turn from the line between two corners. Mostly
    // the far ones, where the picture has both faces.
    const far = (offense ? -1 : 1) * back(loser);
    line = trade.to === "corner" ? 0 : ((roll(seed, 2) < 0.8 ? 1 : -1) * far * PI) / 4;
  }
  return {
    rows: rows.map((list) => list.map(([t, x, z]) => [t, x + shift, z])),
    line,
    struck,
    thrown,
    edge,
    done,
  };
}

// --- the feet ----------------------------------------------------------------
// A boot stays exactly where it came down until the body has gone too far from
// it. The next print is where the body is going to be, so somebody knocked back
// steps after their own weight, and the harder the knock the longer the steps.
export function footfalls(route, { from, to, scale, seed, kicks, planted, loose, jumps = [] }) {
  const ideal = (i, t) => {
    const d = i ? -1 : 1;
    const wobble = loose(t);
    return anchor(
      route,
      t,
      d * (0.17 + 0.05 * wobble) * scale.x + 0.13 * wobble * (roll(seed, 7 + Math.round(t * 5)) - 0.5),
      d * 0.158 * (1 - 0.5 * wobble),
    );
  };
  const rows = [0, 1].map((i) => [{ lift: Math.min(-1, from), land: Math.min(-1, from), ...ideal(i, from) }]);
  let gate = from,
    last = 1;
  for (let t = from; t < to; t += 1 / 60) {
    // Both at once: a jump, or shot out behind to lie flat.
    const jump = jumps.find((j) => t >= j.lift - (j.hold ?? 0.3) && t < j.land);
    if (jump) {
      if (t >= jump.lift && rows[0].at(-1).jump !== jump)
        for (const i of [0, 1]) {
          const { lift, land, back } = jump;
          const s = ideal(i, land);
          const at = back == null ? s : anchor(route, land, (i ? -0.15 : 0.15) * scale.x, -back);
          rows[i].push({ lift, land, ...at, jump });
        }
      gate = jump.land + 0.04;
      continue;
    }
    // A kicking boot comes down wherever the kick has left the body.
    const kick = kicks.find((k) => t >= k - 0.34 && t < k + 0.32);
    if (kick != null) {
      const list = rows[1];
      if (list.at(-1).kick !== kick)
        list.push({ lift: kick - 0.3, land: kick + 0.3, ...ideal(1, Math.min(to, kick + 0.5)), kick });
      last = 1;
      gate = kick + 0.34;
      continue;
    }
    if (t < gate) continue;
    const a = route(t),
      b = route(t + 0.2);
    const speed = Math.hypot(b.x - a.x, b.z - a.z) / 0.2;
    const time = Math.max(0.21, 0.31 - 0.07 * speed);
    // The other foot has to be down under where a kick is thrown from, so the
    // last step before one is always with that foot.
    const next = kicks.find((k) => k > t && k - t < 1.1);
    const left = next == null ? 9 : next - 0.36 - t;
    if (left < time) continue;
    const set = left < 2.15 * time + 0.04;
    // The front boot is down as a punch lands. The back one may still be coming.
    const front = planted.some((p) => t + time > p - 0.06 && t < p + 0.07);
    let best = null,
      most = 1;
    for (const i of [0, 1]) {
      if (i ? set : front) continue;
      const here = rows[i].at(-1),
        there = ideal(i, Math.min(to, set ? next - 0.24 : t + time * 1.6));
      const dx = there.x - here.x,
        dz = there.z - here.z;
      const far = Math.hypot(dx, dz) + 0.3 * Math.abs(there.yaw - here.yaw);
      // Left and right take turns. Off balance, the trailing boot goes first.
      const own = Math.cos(a.yaw) * dx - Math.sin(a.yaw) * dz;
      const lead = own * (i ? -1 : 1) > 0 ? 1.12 : 1;
      const score = (far * lead) / (set ? 0.05 : i === last ? 0.24 : 0.105);
      if (score > most) {
        most = score;
        best = { i, there };
      }
    }
    if (!best) continue;
    rows[best.i].push({ lift: t, land: t + time, ...best.there, speed });
    last = best.i;
    gate = t + time * (speed > 1 ? 0.98 : 1.1);
  }
  return rows;
}

export function plant(p, rows, t, scale) {
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  for (const i of [0, 1]) {
    const list = rows[i],
      d = i ? -1 : 1;
    let k = 0;
    while (k < list.length - 1 && t >= list[k + 1].lift) k++;
    const b = list[k],
      a = list[Math.max(0, k - 1)];
    const r = k ? Math.max(0, Math.min(1, (t - b.lift) / (b.land - b.lift))) : 1;
    const glide = r * r * (3 - 2 * r);
    const far = Math.hypot(b.x - a.x, b.z - a.z) + 0.3 * Math.abs(b.yaw - a.yaw);
    const air = Math.sin(PI * r) ** 2 * smooth(far, 0.01, 0.12);
    const dx = mix(a.x, b.x, glide) - p.x,
      dz = mix(a.z, b.z, glide) - p.z;
    const angle = mix(a.yaw, b.yaw, glide) - p.yaw;
    p.feet[i].set(
      (-s * dx - c * dz) / scale.x,
      soleDepth + air * (0.03 + 0.11 * Math.min(1, far / 0.7)) - p.y,
      c * dx - s * dz,
    );
    p.toe[i] = d * 0.14 + Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle));
    // Heel first going in, toes first going back.
    const own = Math.cos(b.yaw) * (b.x - a.x) - Math.sin(b.yaw) * (b.z - a.z);
    p.shoe[i] = 0.42 * air * Math.cos(PI * r) * Math.sign(own || 1) * Math.min(1, far / 0.45);
    p.hipYaw -= d * Math.sign(own || 1) * air * 0.09;
    p.hipRoll -= d * air * 0.04;
  }
}

// --- one plan for each pair of builds ----------------------------------------
const plans = new WeakMap();
function planOf(beat, scales) {
  const key = [ring.size, ...scales.map(({ x, y }) => `${x.toFixed(4)},${y.toFixed(4)}`)].join("|");
  let known = plans.get(beat);
  if (!known) plans.set(beat, (known = new Map()));
  if (known.has(key)) return known.get(key);
  const { offense, trade } = beat;
  const { rows, line, struck, thrown, edge, done } = layout(beat, scales);
  const sides = [0, 1].map((side) => {
    const path = track(rows[side]);
    const first = side === offense ? 1 : -1;
    // How unsteady they are, from the last heavy blow to the head.
    const loose = (t) =>
      Math.min(
        1,
        struck[side].reduce((sum, h) => {
          const dt = t - h.t;
          if (h.answer || h.held || dt < 0) return sum;
          const head = h.type === "forearm" || h.type === "high" || h.type === "cross";
          return sum + (head ? 0.75 : 0.35) * h.force * smooth(dt, 0, 0.12) * Math.exp(-1.5 * dt);
        }, 0),
      );
    // Turned by the blow, then round again to face them.
    const spin = (t) =>
      struck[side].reduce((sum, h) => {
        const dt = t - h.t;
        if (h.answer || dt < 0) return sum;
        const amount = { forearm: 0.42, high: 0.5, cross: 0.26, chop: 0.16, low: -0.14 }[h.type] ?? 0.05;
        const long = Math.min(1.5, Math.max(0.5, h.until));
        return (
          sum -
          amount * h.force * (h.held ? 0.4 : 1) * smooth(dt, 0.02, 0.24) * (1 - smooth(dt, 0.45 * long, long))
        );
      }, 0);
    const route = (t) => {
      const [x, z] = path(t);
      const across = z + 0.05 * loose(t) * Math.sin(5.6 * t + side);
      const yaw = line * 1;
      return {
        x: first * (x * Math.cos(yaw) - across * Math.sin(yaw)),
        z: first * (-x * Math.sin(yaw) - across * Math.cos(yaw)),
        yaw: yaw + spin(t),
      };
    };
    const kicks = thrown[side].filter((h) => legs.includes(h.type)).map((h) => h.t);
    const planted = thrown[side].map((h) => h.t);
    const feet = footfalls(route, {
      from: edge,
      to: done,
      scale: scales[side],
      seed: trade.seed + side,
      kicks,
      planted,
      loose,
    });
    return { route, feet, loose, struck: struck[side], thrown: thrown[side] };
  });
  // When the back meets the ropes or the pads, and when it comes away again.
  const loser = 1 - beat.hits.at(-1)[1];
  const wall =
    trade.wall != null
      ? { side: loser, from: trade.wall * beat.length, to: beat.hits.at(-1)[0] * beat.length + 0.5 }
      : null;
  const plan = { sides, edge, done, wall };
  known.set(key, plan);
  return plan;
}

// --- taking it ---------------------------------------------------------------
// The head goes first, the shoulders follow it, and the hips and feet are left
// to catch up. Then the body sags after it, until the next thing happens.
function hurt(p, h, dt, plan) {
  if (dt < 0 || dt > 2.6) return;
  const k = 1 - smooth(dt, h.until, h.until + 0.16);
  const f = Math.min(1.25, h.force) * k;
  if (!(f > 0.002)) return;
  const d = h.turn;
  const { type } = h;
  const reach = (i, at, w) => p.hands[i].lerp(at, Math.min(1, w));
  if (h.answer === "block") {
    // Taken on the arms: a jolt through the guard and nothing worse.
    const jolt = span(dt, 0, 0.04, 0.08, 0.26) * (0.5 + f);
    p.spine -= 0.1 * jolt;
    p.nod += 0.05 * jolt;
    p.y -= 0.02 * jolt;
    for (const hand of p.hands) hand.z -= 0.05 * jolt;
    if (type === "high") {
      // That one hurts the arm. Shake it out.
      const sore = span(dt, 0.26, 0.5, 0.9, 1.3) * k;
      reach(0, v(0.27, 0.02 + 0.03 * Math.sin(26 * dt), 0.2), 0.85 * sore);
      reach(1, v(0.13, 0.12, 0.27), 0.7 * sore);
      p.look += 0.2 * sore;
      p.nod += 0.16 * sore;
    }
    return;
  }
  if (h.answer) return;
  if (["jab", "cross", "forearm", "high"].includes(type)) {
    const snap = span(dt, 0, 0.055, 0.09, 0.34),
      rock = span(dt, 0.03, 0.17, 0.3, 0.8),
      sag = span(dt, 0.3, 0.58, 0.85, 1.6);
    const heavy = smooth(h.force, 0.4, 0.8);
    p.nod += f * (-0.5 * snap - 0.2 * rock + 0.36 * heavy * sag);
    p.look += d * f * (0.62 * snap + 0.3 * rock);
    p.twist += d * f * (0.26 * snap + (0.3 + 0.2 * heavy) * rock - 0.1 * sag);
    p.spine += f * (-0.12 * snap - (0.3 + 0.2 * heavy) * rock + 0.36 * heavy * sag);
    p.pitch -= f * heavy * 0.13 * rock;
    p.chestRoll += d * f * (0.1 + 0.1 * heavy) * rock;
    const dip = f * (0.03 * rock + 0.075 * heavy * sag);
    p.y -= dip;
    // The arms fly open, then hang, and one comes up to the jaw.
    const fling = span(dt, 0.02, 0.14, 0.24, 0.62) * smooth(f, 0.2, 0.6);
    for (const i of [0, 1])
      reach(i, v((i ? -1 : 1) * 0.5, 0.2 + (i === (d > 0 ? 0 : 1) ? 0.14 : 0), 0.1), 0.72 * fling);
    const jaw = span(dt, 0.55, 0.85, 1.2, 1.7) * heavy * k;
    const i = d > 0 ? 1 : 0;
    reach(i, v((i ? -1 : 1) * 0.09, 0.52, 0.24), 0.9 * jaw);
    reach(1 - i, v((i ? 1 : -1) * 0.3, 0.04, 0.17), 0.8 * jaw);
    for (const j of [0, 1]) p.curl[j] = mix(p.curl[j], 0.16, Math.min(1, fling + jaw));
  } else if (type === "chop") {
    const snap = span(dt, 0, 0.05, 0.1, 0.36),
      clutch = span(dt, 0.2, 0.36, 0.8, 1.35);
    p.spine += f * (-0.5 * snap + 0.42 * clutch);
    p.pitch -= 0.08 * f * snap;
    p.nod += f * (-0.46 * snap + 0.22 * clutch + 0.05 * Math.sin(17 * dt) * clutch);
    p.twist += d * f * (0.2 * snap + 0.3 * clutch);
    p.y += f * (0.022 * snap - 0.05 * clutch);
    for (const i of [0, 1]) {
      reach(i, v((i ? -1 : 1) * 0.52, 0.32, 0.02), 0.85 * snap * f);
      // Both arms across a chest on fire.
      reach(i, v((i ? 1 : -1) * 0.03, 0.4 - 0.07 * i, 0.27 + 0.03 * i), 1.15 * clutch * f);
      p.curl[i] = mix(p.curl[i], 0.2, Math.max(snap, clutch) * f);
    }
  } else if (type === "low") {
    // The front leg goes from under them. They hop off it and hold the thigh.
    const buckle = span(dt, 0, 0.09, 0.17, 0.55),
      limp = span(dt, 0.22, 0.46, 0.9, 1.5);
    p.y -= f * (0.15 * buckle + 0.05 * limp);
    p.chestRoll -= f * (0.3 * buckle + 0.08 * limp);
    p.hipRoll += f * 0.16 * buckle;
    p.spine += f * (0.24 * buckle + 0.34 * limp);
    p.nod += f * 0.24 * (buckle + limp);
    p.knees[0].x -= f * 0.62 * buckle;
    reach(0, v(0.2, -0.05, 0.24), 1.5 * f * limp);
    reach(1, v(-0.4, 0.22, 0.2), 1.1 * f * buckle);
  } else {
    // Folded over the fist or the boot, with the wind gone.
    const lift = span(dt, 0, 0.05, 0.08, 0.2),
      fold = span(dt, 0, 0.13, 0.42 + 0.3 * h.force, 1.05 + 0.5 * h.force);
    p.y += f * (0.02 * lift - 0.1 * fold);
    p.pitch += f * 0.16 * fold;
    p.spine += f * 0.64 * fold;
    p.nod += f * (0.1 * lift + 0.2 * fold);
    p.look += d * f * 0.1 * fold;
    for (const i of [0, 1]) {
      reach(i, v((i ? -1 : 1) * 0.07, 0.12 + 0.06 * i, 0.27), 1.25 * f * fold);
      p.curl[i] = mix(p.curl[i], 0.3, fold * f);
    }
  }
}

// --- seeing it coming --------------------------------------------------------
function defend(p, h, dt) {
  if (!h.answer || dt < -0.6 || dt > 0.8) return;
  const { type } = h;
  if (h.answer === "block") {
    const up = span(dt, -0.27, -0.06, 0.16, 0.44);
    if (!up) return;
    if (type === "low") {
      // Turn the shin out and pick it up.
      const check = span(dt, -0.24, -0.04, 0.05, 0.3);
      p.checked = check;
      p.spine += 0.06 * check;
      return;
    }
    const body = type === "kick" || type === "hook";
    p.spine += (body ? 0.26 : 0.16) * up;
    p.nod += (body ? 0.1 : 0.24) * up;
    p.y -= 0.035 * up;
    if (type === "high") p.twist += 0.3 * up;
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.hands[i].lerp(body ? v(d * 0.13, 0.27, 0.27) : v(d * 0.115, 0.6 + 0.03 * i, 0.235), up);
      p.elbows[i].lerp(body ? v(d * 0.35, -1, 0.15) : v(d * 0.42, -1, 0.42), up);
      p.curl[i] = mix(p.curl[i], 0.95, up);
      p.tension[i] = Math.max(p.tension[i], up);
    }
    return;
  }
  // Under it to the outside of the arm, and up again once it has gone by.
  const low = span(dt, -0.36, -0.07, 0.17, 0.52);
  p.spine += 0.5 * low;
  p.twist -= h.turn * 0.42 * low;
  p.chestRoll -= h.turn * 0.42 * low;
  p.nod -= 0.12 * low;
  p.y -= 0.21 * low;
  for (const hand of p.hands) hand.z += 0.12 * low;
}

// --- throwing it -------------------------------------------------------------
// The forearm and the chop come from the hips: wound up on the back leg, the
// chest turns through, and the arm arrives last.
function swing(p, h, dt) {
  const { type } = h;
  if (dt < -0.6 || dt > 0.7) return;
  const wind = span(dt, -0.56, -0.24, -0.17, -0.02),
    drive = span(dt, -0.2, 0.01, 0.05, 0.42),
    past = span(dt, -0.01, 0.12, 0.2, 0.55);
  const chop = type === "chop";
  p.twist += -0.62 * wind + (chop ? 0.52 : 0.62) * drive + 0.16 * past;
  p.spine += -0.06 * wind + 0.15 * drive + 0.05 * past;
  p.chestRoll += (chop ? 0.1 : -0.06) * wind;
  p.y -= 0.045 * wind + 0.02 * drive;
  p.hipYaw += -0.16 * wind + 0.2 * drive;
  // The other hand keeps the guard, or takes hold to line them up.
  p.hands[0].lerp(v(0.2, 0.46, 0.3), Math.max(wind, drive));
  const back = chop ? v(-0.5, 0.52, -0.08) : v(-0.42, 0.5, -0.02);
  p.hands[1].lerp(back, wind);
  p.elbows[1].lerp(chop ? v(-1, -0.2, -0.45) : v(-1, 0.35, -0.5), wind);
  // Through to the far side.
  p.hands[1].lerp(chop ? v(0.06, 0.4, 0.55) : v(0.14, 0.58, 0.34), drive);
  p.elbows[1].lerp(chop ? v(-1, -0.1, 0.1) : v(-1, 0.32, 0.3), drive);
  p.curl[1] = mix(p.curl[1], chop ? 0.05 : 0.9, Math.max(wind, drive));
  p.tension[1] = Math.max(p.tension[1], drive);
}

// --- the back against something ------------------------------------------------
export function leaning(p, w, corner, scale) {
  if (!w) return;
  p.spine -= 0.2 * w;
  p.pitch -= 0.1 * w;
  p.y -= (corner ? 0.05 : 0.03) * w;
  p.nod += 0.12 * w;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    // Arms out along the top rope.
    p.hands[i].lerp(
      v((d * (corner ? 0.6 : 0.62)) / scale.x, (corner ? 0.44 : 0.4) / scale.y, corner ? 0.1 : -0.14),
      0.94 * w,
    );
    p.elbows[i].lerp(v(d, -0.5, -0.55), w);
    p.curl[i] = mix(p.curl[i], 0.35, w);
  }
}

// How much of their weight the ropes or the pads have, zero to one.
function restOn(plan, side, t) {
  const { wall } = plan;
  return wall && wall.side === side ? span(t, wall.from - 0.1, wall.from + 0.12, wall.to, wall.to + 0.5) : 0;
}

export function tradePose(stance, beat, side, u, scale, { attack, clips, slump, blown, pair }) {
  const plan = planOf(beat, pair ?? [scale, scale]);
  const t = u * beat.length;
  const clock = Math.max(plan.edge, Math.min(plan.done, t));
  const { route, feet, struck, thrown } = plan.sides[side];
  const p = { ...stance(), ...route(clock) };
  p.y = 0.937 - 0.052 * blown - 0.012 * heft(scale);
  slump(p, blown);
  const lean = restOn(plan, side, t);
  leaning(p, lean, beat.trade.to === "corner", scale);
  for (const h of struck) {
    defend(p, h, t - h.t);
    hurt(p, h, t - h.t, plan);
  }
  for (const h of thrown) {
    const dt = t - h.t;
    if (h.type === "forearm" || h.type === "chop") swing(p, h, dt);
  }
  // Boots last, from where the hips ended up.
  const grounded = p.y;
  plant(p, feet, clock, scale);
  for (const h of thrown) {
    const dt = t - h.t;
    if (h.type === "forearm" || h.type === "chop") continue;
    const clip = h.type === "hook" ? "cross" : h.type === "low" ? "high" : h.type;
    attack(p, clips[clip], dt, clip);
    if (h.type === "low") {
      const w = span(dt, -0.34, -0.12, 0.08, 0.3);
      p.feet[1].lerp(v(-0.1, 0.5 - grounded, 0.72), w);
    }
  }
  if (p.checked) {
    const w = p.checked;
    p.feet[0].lerp(v(0.24, -0.42, 0.26), w);
    p.knees[0].lerp(v(0.55, 0.5, 1), w);
    p.shoe[0] = mix(p.shoe[0], 0.5, w);
  }
  delete p.checked;
  // The hips come down with whichever leg is further off.
  for (const foot of p.feet) foot.y += p.y;
  settleHips(p, scale);
  for (const foot of p.feet) foot.y -= p.y;
  p.exertion = beat.fatigue[side];
  return p;
}

// --- contact -----------------------------------------------------------------
// The blows with their own swing. The straight ones and the boots to the body or
// the head are fitted where the older strikes are. True when it is one of these.
const up = new Vector3(0, 1, 0);
export function landBlow(a, b, dt, type, { answer }) {
  if (answer === "slip") return throwOver(a, b, dt, type);
  if (!["forearm", "chop", "low"].includes(type)) return false;
  const w = type === "low" ? span(dt, -0.24, -0.05, 0.04, 0.24) : span(dt, -0.12, -0.02, 0.035, 0.16);
  if (!w) return true;
  const axis = a.origin.clone().sub(b.origin).setY(0).normalize();
  // To the attacker's left, who faces the other way along it.
  const left = up.clone().cross(axis).negate();
  const guard = answer ? 0.1 : 0;
  if (type === "forearm") {
    // The forearm lies across the jaw, the fist past the far side of it.
    a.reach(
      a.p.hands[1],
      b.head
        .clone()
        .addScaledVector(axis, 0.16 + guard)
        .addScaledVector(left, 0.13)
        .addScaledVector(up, -0.03),
      w,
    );
  } else if (type === "chop") {
    a.reach(
      a.p.hands[1],
      b.chest.clone().addScaledVector(axis, 0.2).addScaledVector(left, -0.04).addScaledVector(up, 0.09),
      w,
    );
  } else {
    // The shin into the outside of the front thigh, or the leg lifted to meet it.
    const thigh = b.hips[0].clone().lerp(b.knees[0], answer ? 1 : 0.72);
    a.reach(a.p.feet[1], thigh.addScaledVector(axis, 0.1).addScaledVector(left, -0.06), w);
  }
  return true;
}

// Thrown at where the head was a moment ago. A cross goes straight over the top
// and a forearm swings right round after it.
function throwOver(a, b, dt, type) {
  const cross = type === "cross";
  const w = cross ? span(dt, -0.17, -0.04, 0.06, 0.26) : span(dt, -0.18, -0.07, 0.14, 0.34);
  if (!w) return true;
  const ahead = b.origin.clone().sub(a.origin).setY(0).normalize(),
    left = up.clone().cross(ahead);
  const shoulder = a.shoulders[1];
  const arm = a.arms[1] * a.scale.x * (cross ? 0.97 : 0.62);
  const round = cross ? 0.2 : mix(-0.7, 1.15, smooth(dt, -0.16, 0.2));
  const target = shoulder
    .clone()
    .addScaledVector(ahead, arm * Math.cos(round))
    .addScaledVector(left, arm * Math.sin(round));
  target.y = Math.min(shoulder.y + 0.3 * a.scale.y, 1.66 * b.scale.y);
  a.reach(a.p.hands[1], target, w);
  return true;
}

// Where the referee watches a fight on the ropes or in a corner from: across from
// it, and never on the line the two of them come down.
export function officialTrade(beat) {
  const { roots } = tradeState(beat, beat.trade.wall);
  const x = roots[0].x + roots[1].x,
    z = roots[0].z + roots[1].z;
  return beat.trade.to === "corner"
    ? [Math.sign(x) * 0.95, -1.75]
    : [-0.42 * Math.sign(x), z > 0 ? -1.5 : -2.02];
}

// For the picture, the referee and the tests.
const usual = { x: 1, y: 1 };
export function tradeState(beat, u, scales = [usual, usual]) {
  const plan = planOf(beat, scales);
  const t = u * beat.length;
  return {
    lean: [0, 1].map((side) => restOn(plan, side, t)),
    feet: plan.sides.map((s) => s.feet),
    roots: plan.sides.map((s, side) => {
      const { x, z, yaw } = s.route(Math.max(plan.edge, Math.min(plan.done, t)));
      const g = side ? -1 : 1;
      return { x: g * x, z: g * z, yaw };
    }),
  };
}
