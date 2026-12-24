// After the bell. The official raises the winner's arm, or collects the title
// from the timekeeper's table and hands it over, while the beaten wrestler
// stays down. All of it follows the settled result and the match clock: every
// frame is worked out from its own time, so a seek and a replay agree.
//
// Routes are planned in ring space (metres, +Z towards the hard camera, a
// heading of zero facing it). Poses stay in each wrestler's own frame.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { official, officialRoute, positions } from "./ringside-pose.mjs";
import { beltGrips, beltSize } from "./ringside-belt.mjs";
import { floorPlan } from "./hall-plan.mjs";
import { ring } from "./ring-plan.mjs";
import { gate, place as cornerSpot, ringside } from "./ringside-corner.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const mix = (a, b, u) => a + (b - a) * u;
const smooth = (x, a, b) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const envelope = (x, a, b, c, d) => smooth(x, a, b) * (1 - smooth(x, c, d));
const bend = (a, b, c, u) =>
  a
    .clone()
    .multiplyScalar((1 - u) ** 2)
    .addScaledVector(b, 2 * u * (1 - u))
    .addScaledVector(c, u * u);
// Equivalent headings differ by whole turns. Take the one nearest to `from`.
const near = (a, from) => a - Math.round((a - from) / (2 * Math.PI)) * 2 * Math.PI;

// The finish clock simply runs on. Everything that settles after a landing
// keeps settling, and only the celebration itself reads `finale`.
export function afterBell(frame, M) {
  const beat = frame?.beat;
  if (!beat?.finale) return frame;
  const s = frame.u * beat.length;
  return { ...frame, beat: null, prev: null, next: null, t: M.closing + s, finale: { s, beat } };
}

// A walk through a few points at an even pace. The body turns into the line
// of travel, then to the heading it stops on. Over a step or two it backs away
// or shuffles sideways instead.
function walk(rows, points, t0, t1, to) {
  const from = rows.at(-1)[3];
  const all = [rows.at(-1).slice(1, 3), ...points];
  t0 = Math.max(t0, rows.at(-1)[0]);
  const at = (k) => all[Math.max(0, Math.min(all.length - 1, k))];
  const path = [];
  for (let k = 0; k < all.length - 1; k++)
    for (let n = 0; n < 24; n++) {
      const u = n / 24,
        [p, a, b, q] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
      path.push(
        [0, 1].map(
          (i) =>
            0.5 *
            (2 * a[i] +
              (b[i] - p[i]) * u +
              (2 * p[i] - 5 * a[i] + 4 * b[i] - q[i]) * u * u +
              (3 * a[i] - p[i] - 3 * b[i] + q[i]) * u ** 3),
        ),
      );
    }
  path.push(all.at(-1));
  const run = [0];
  for (let i = 1; i < path.length; i++)
    run.push(run[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const total = run.at(-1),
    ramp = 0.26,
    shuffle = total < 0.75;
  // Accelerate, hold one speed, then slow down over the last steps.
  const pace = (u) =>
    u < ramp
      ? (u * u) / (2 * ramp * (1 - ramp))
      : u > 1 - ramp
        ? 1 - (1 - u) ** 2 / (2 * ramp * (1 - ramp))
        : (u - ramp / 2) / (1 - ramp);
  // Nobody jogs to a celebration. A long way round simply takes longer.
  t1 = Math.max(t1, t0 + total / (1 - ramp) / 1.55);
  const steps = Math.max(8, Math.ceil((t1 - t0) * 10));
  rows.push([t0, ...all[0], from]);
  let heading = from;
  for (let n = 1; n <= steps; n++) {
    const u = n / steps,
      d = pace(u) * total;
    let j = 1;
    while (j < run.length - 1 && run[j] < d) j++;
    const w = (d - run[j - 1]) / Math.max(1e-9, run[j] - run[j - 1]);
    const [x, z] = [0, 1].map((i) => mix(path[j - 1][i], path[j][i], w));
    const line = near(Math.atan2(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]), heading);
    let turn = mix(from, near(line, from), smooth(u, 0, 0.34));
    turn = shuffle
      ? mix(from, near(to, from), smooth(u, 0, 1))
      : mix(turn, near(to, turn), smooth(u, 0.6, 1));
    heading = near(turn, heading);
    rows.push([mix(t0, t1, u), x, z, heading]);
  }
}
function turnTo(rows, t0, t1, to) {
  const [, x, z, from] = rows.at(-1);
  const end = near(to, from);
  t0 = Math.max(t0, rows.at(-1)[0]);
  for (let n = 0; n <= 6; n++) rows.push([mix(t0, t1, n / 6), x, z, mix(from, end, smooth(n / 6, 0, 1))]);
}

// Ring space to the pose of the wrestler in either corner, and back.
const sign = (side) => (side ? -1 : 1);
function asTrack(rows, side, rest, M) {
  const g = sign(side);
  // One row to an instant, where a turn starts as a walk ends.
  const once = rows.filter(([s], i) => !i || s > rows[i - 1][0] + 1e-4);
  return once.map(([s, x, z, h]) => [
    M.closing + s,
    g * x,
    rest.y,
    g * z,
    rest.pitch,
    rest.spine,
    h - (g * Math.PI) / 2,
  ]);
}
function extend(track, rows, side, M) {
  const rest = M.pose(track, M.closing);
  // Keep the end of the finish exactly as it was, then walk on from there.
  const kept = track.filter(([t]) => t < M.closing);
  const last = kept.at(-1)[0];
  for (let n = 1; n <= 6; n++) {
    const t = mix(last, M.closing, n / 6);
    const p = M.pose(track, t);
    kept.push([t, p.x, p.y, p.z, p.pitch, p.spine, p.yaw]);
  }
  const out = kept.concat(asTrack(rows, side, rest, M).filter(([t]) => t > M.closing));
  out.push([M.closing + 60, ...out.at(-1).slice(1)]);
  return out;
}

// The timekeeper's table, on the far right of the ring. The belts lie on its
// near side. See hall-plan.mjs.
const table = { heading: (3 * Math.PI) / 4, top: -0.22 };
const collect = {
  get out() {
    return 2.02 + ring.grow;
  },
};
const outward = (r, along = 0) => [
  Math.sin(table.heading) * r + Math.cos(table.heading) * along,
  Math.cos(table.heading) * r - Math.sin(table.heading) * along,
];
// Where each belt lies during the match, face up beside the bell.
export function onTable(k, count) {
  const [x, z] = outward(floorPlan.table - 0.17, count > 1 ? k * 0.56 - 0.46 : -0.17);
  return { at: v(x, table.top + 0.024, z), heading: table.heading, tilt: 0, flat: true };
}

const plans = new WeakMap();
// Everyone's route for the whole celebration, planned once per match.
export function finalePlan(m, tracks, frame, M) {
  const { beat } = frame.finale;
  const kept = plans.get(beat);
  if (kept?.tracks === tracks && kept.m === m) return kept;
  const party = beat.finale;
  const fell = !M.decision(m);
  const w = m.winner;
  // The side of the ring the winner came from. A beaten opponent lies with
  // the boots on this side and the head on the other.
  const from = w ? 1 : -1;
  const start = (side) => {
    const p = M.pose(tracks[side], M.closing);
    const g = sign(side);
    return [[0, g * p.x, g * p.z, p.yaw + (g * Math.PI) / 2]];
  };
  // The official comes round the opponent by the shorter way, or from the
  // timekeeper's table, and always stands between two tag partners.
  const first = officialRoute(beat.start, beat.start, M.closing, null, w ? -1 : 1, M.decision(m));
  const d = party.title ? 1 : m.tags || !fell || first.x * from > -0.25 ? from : -from;
  // Two champions stand a little ahead of the official, who passes behind them.
  const ahead = party.title ? 0.26 : 0;
  const spot = m.tags
    ? { x: -0.7 * from, z: 1.12 + ahead }
    : { x: (party.title ? -0.24 : -0.2) * d, z: 1.05 };
  const refSpot = m.tags
    ? { x: 0.08 * from, z: 0.94 + 0.7 * ahead }
    : { x: (party.title ? 0.62 : 0.58) * d, z: 1.0 };
  const toRef = Math.sign(refSpot.x - spot.x);

  const winner = start(w);
  // Step round the fallen opponent before turning to the camera.
  const round = fell && w ? [[from * 1.02, 0.18]] : [];
  // After a hold the winner starts by the shoulder. Set off sooner, ahead of
  // the official, and go along the legs first.
  const far = round.length && from * winner[0][1] < 0.4;
  if (far) round.unshift([from * 0.6, -0.76]);
  walk(winner, [...round, [spot.x, spot.z]], far ? 0.25 : 0.6, fell && w ? 2.9 : 2.5, 0.1 * toRef);
  if (party.title) {
    turnTo(winner, party.meet - 0.45, party.hand + 0.1, 0.72 * toRef);
    turnTo(winner, party.hand + 0.75, party.lift + 0.1, 0);
    turnTo(winner, party.raised + 0.5, party.raised + 1.5, 0.34 * toRef);
    turnTo(winner, party.raised + 1.9, party.raised + 3.2, -0.3 * toRef);
  } else {
    turnTo(winner, party.take - 0.5, party.take, 0.22 * toRef);
    turnTo(winner, party.lift, party.raised, 0);
    turnTo(winner, party.drop + 0.1, party.drop + 1, -0.24 * toRef);
  }

  let partner, entry;
  if (m.tags) {
    const g = sign(w);
    if (m.cage) partner = [[0, g * (-2.22 - ring.corner), g * -0.858, -0.42 + (g * Math.PI) / 2]];
    else {
      // Through the ropes first, then on across the ring.
      entry = { start: party.title ? 1.5 : 0.95, length: 1.45 };
      const { x, z } = cornerSpot(w, 0.74, gate.spent);
      const facing = Math.atan2(-Math.sign(g * x), 1);
      partner = [[0, g * x, g * z, facing]];
    }
    // Wait for the official to pass on the way to the middle.
    const [leave, arrive] = party.title
      ? [party.meet - (w ? 1.3 : 2.7), party.meet + 0.6]
      : [entry ? entry.start + entry.length : w ? 1.7 : 0.9, party.take + 0.1];
    walk(
      partner,
      [
        [from * 1.78, 0.95],
        [from * 0.9, 1.12 + ahead],
      ],
      leave,
      arrive,
      -0.1 * from,
    );
    if (party.title)
      turnTo(partner, party.hand + party.second - 0.4, party.hand + party.second + 0.1, -0.6 * from);
    turnTo(partner, party.lift - 0.2, party.lift + 0.4, 0);
  }

  const loser = start(1 - w);
  if (!fell) {
    // Turn to the official to argue, then away in disgust.
    const [, x, z] = loser[0];
    turnTo(loser, 0.5, 1.3, Math.atan2(refSpot.x - x, refSpot.z - z));
    turnTo(loser, 4.2, 5.4, from * -0.95);
  }

  // The official's own route starts wherever the end of the match left it.
  const ref = [[0, first.x, first.z, first.yaw + Math.PI / 2]];
  if (party.title) {
    walk(ref, [outward(collect.out)], 0.2, party.collect - 0.3, table.heading);
    const path = w
      ? [
          [1.5, -0.55],
          [1.36, 0.42],
        ]
      : fell
        ? [
            [1.86, -0.6],
            [1.62, 0.55],
          ]
        : [
            // Behind an opponent who is still standing there.
            [2.2, -0.5],
            [2.12, 0.42],
          ];
    if (m.tags && !w) path.push([0.95, 0.66]);
    // Arrive facing the winner. With two belts, turn to the partner next.
    walk(ref, [...path, [refSpot.x, refSpot.z]], party.leave, party.meet, (m.tags ? 0.62 : 0.95) * -toRef);
    if (m.tags) {
      turnTo(ref, party.hand + 0.5, party.hand + party.second, 0.62 * from);
      walk(ref, [[refSpot.x, 0.5]], party.lift - 0.35, party.lift + 0.75, 0);
    } else walk(ref, [[0.86 * d, 0.62]], party.lift - 0.3, party.lift + 0.75, -0.62 * d);
  } else {
    const wide = d === from ? 1.1 : 1.32;
    const path = [
      [d * wide, -0.5],
      [d * (wide - 0.08), 0.42],
    ];
    walk(ref, [...path, [refSpot.x, refSpot.z]], 0.12, party.take - 0.15, -0.12 * toRef);
    turnTo(ref, party.take - 0.1, party.lift, 0);
    walk(
      ref,
      [[refSpot.x + (m.tags ? 0 : 0.3 * d), m.tags ? 0.5 : 0.72]],
      party.drop + 0.2,
      party.drop + 1.2,
      0,
    );
  }

  const lower = (t) => smooth(t - M.closing, 0.3, 1.15);
  const routed = (track, rows, side) => Object.assign(extend(track, rows, side, M), { finale: { lower } });
  const pair = w ? [loser, winner] : [winner, loser];
  const plan = {
    m,
    tracks,
    party,
    fell,
    d,
    from,
    toRef,
    pair: tracks.map((track, side) => routed(track, pair[side], side)),
    ref: asTrack(ref, 0, { y: 0, pitch: 0, spine: 0 }, M),
  };
  plan.ref.push([M.closing + 60, ...plan.ref.at(-1).slice(1)]);
  plan.entry = entry;
  if (partner) {
    // The waiting corner comes from the tag, not from the shared track.
    const corner = { y: 0.95, pitch: 0, spine: 0.045 };
    const rows = asTrack(partner, w, corner, M);
    rows.unshift([M.closing - 9, ...rows[0].slice(1)]);
    rows.push([M.closing + 60, ...rows.at(-1).slice(1)]);
    plan.partner = Object.assign(rows, { finale: { lower }, gate: entry });
  }
  plans.set(beat, plan);
  return plan;
}

// A wrestler's own frame at one instant: ring space to hand goals and back.
function place(p, side, scale) {
  const g = sign(side),
    h = p.yaw + (g * Math.PI) / 2,
    c = Math.cos(h),
    s = Math.sin(h);
  const at = v(g * p.x, p.y * scale.y, g * p.z);
  return {
    at,
    heading: h,
    out: (q) => v(q.x * scale.x * c + q.z * s, q.y * scale.y, -q.x * scale.x * s + q.z * c).add(at),
    into: (w) => {
      const q = w.clone().sub(at);
      return v((q.x * c - q.z * s) / scale.x, q.y / scale.y, q.x * s + q.z * c);
    },
  };
}
const shoulderOf = (rig, i) => rig.joints[i ? 11 : 5];
// Wrist goal for a palm that closes on `grip`, in the wrestler's own frame.
const palm = 0.088;
function wristFor(rig, i, grip) {
  const arm = grip.clone().sub(shoulderOf(rig, i));
  return grip.clone().addScaledVector(arm.normalize(), -palm);
}
function hold(p, i, wrist, grip, w, { curl = 0.72, radius = 0.024 } = {}) {
  if (!w) return;
  p.hands[i].lerp(wrist, w);
  p.curl[i] = mix(p.curl[i], curl, w);
  p.tension[i] = Math.max(p.tension[i], 0.4 * w);
  if (grip && w > 0.05) (p.grips ??= [])[i] = { center: grip.clone(), radius, weight: w };
}
function pace(track, t, M) {
  const a = M.pose(track, t - 0.085),
    b = M.pose(track, t + 0.085);
  return Math.min(1, Math.hypot(b.x - a.x, b.z - a.z) / 0.17);
}
// Loose arms at the sides, swinging against the feet on the way.
function relax(p, side, t, weight, stride) {
  for (const [i, d] of [
    [0, 1],
    [1, -1],
  ]) {
    const swing = 0.15 * Math.cos((Math.PI * (t + side * 0.075)) / 0.305) * d * stride;
    p.hands[i].lerp(v(d * 0.3, -0.02, 0.1 + swing), weight);
    p.curl[i] = mix(p.curl[i], 0.3, weight);
  }
}
const raised = (d, x = 0.36, z = 0.05) => v(d * x, 1.03, z);
// Swing an arm up in front of the shoulder instead of through it.
function sweep(p, i, goal, w) {
  if (!w) return;
  const d = i ? -1 : 1;
  const arc = Math.sin(Math.PI * w);
  p.hands[i].lerp(goal, w);
  p.hands[i].x += d * 0.17 * arc;
  p.hands[i].z += 0.24 * arc;
  p.elbows[i].z -= 0.4 * arc;
}

// Each wrestler ends on a signature pose of their own.
const signature = (actor) =>
  Array.from(actor.uid || actor.name || "").reduce((n, c) => (31 * n + c.charCodeAt()) >>> 0, 0) % 3;

function flourish(p, i, style, w, first) {
  const d = i ? -1 : 1;
  if (style === 0) sweep(p, i, raised(d), w);
  else if (style === 1) sweep(p, i, v(d * 0.7, 0.6, 0.12), w);
  else sweep(p, i, first ? raised(d, 0.3, 0.12) : v(d * 0.34, 0.12, 0.2), w);
  p.curl[i] = mix(p.curl[i], style === 1 ? 0.06 : 0.95, w);
}

// Where a belt is held, in the wrestler's own frame, from the chest to
// overhead. `tilt` leans the plates down towards the people below.
function presented(rig, u) {
  const high = shoulderOf(rig, 0).y;
  return {
    at: bend(v(0, 0.2, 0.37), v(0, 0.66, 0.7), v(0, high + 0.62, 0.12), u),
    tilt: mix(0.12, -0.2, u),
  };
}
const carried = { at: v(0, 0.13, 0.36), tilt: 0.12 };

// The belts at one instant. A held belt has a centre, a heading and a tilt in
// ring space. The hands then go to the belt, so it can never leave them.
function beltsAt(plan, s, folk) {
  const { party, m } = plan;
  if (!party.title) return [];
  const official = folk.official;
  const count = m.tags ? 2 : 1;
  const takers = [folk.winner, ...(m.tags ? [folk.partner] : [])];
  return Array.from({ length: count }, (_, k) => {
    if (s < party.collect) return onTable(k, count);
    const lifted = smooth(s, party.collect + 0.05, party.collect + 0.7);
    const local = v(0, -0.06, 0.6).lerp(carried.at, lifted);
    // The second belt rides behind the first.
    local.z -= 0.035 * k;
    local.y += 0.045 * k * lifted;
    // Held out to the new owner for the handover.
    local.z += 0.13 * smooth(s, party.hand + party.second * k - 0.6, party.hand + party.second * k);
    const from = {
      at: official.place.out(local),
      heading: official.place.heading,
      tilt: mix(0.5, carried.tilt, lifted),
    };
    const hand = party.hand + party.second * k;
    const taken = smooth(s, hand + 0.12, hand + 0.8);
    if (!taken) return { ...from, owner: k };
    const { place, rig } = takers[k];
    const up = presented(rig, smooth(s, party.lift, party.raised));
    const at = place.out(up.at);
    at.y += 0.012 * Math.sin(3.4 * s + k) * smooth(s, party.raised, party.raised + 0.5);
    return {
      owner: k,
      at: from.at.lerp(at, taken),
      heading: mix(from.heading, near(place.heading, from.heading), taken),
      tilt: mix(from.tilt, up.tilt, taken),
    };
  });
}
function carry(p, place, rig, belt, weights, spread, poles) {
  const grips = beltGrips(belt, spread);
  for (const i of [0, 1]) {
    const w = weights[i];
    if (!w) continue;
    const d = i ? -1 : 1;
    const grip = place.into(grips[i]);
    hold(p, i, wristFor(rig, i, grip), grip, w, { curl: 0.66, radius: 0.02 });
    p.elbows[i].lerp(v(d * 0.95, ...poles[i]), 0.7 * w);
  }
}
// Taking the belt from the official. The nearer hand gets there first. The
// other comes across in front of the chest with its elbow out, not behind.
function receive(p, place, rig, belt, s, at, near, high) {
  const first = smooth(s, at - 0.45, at + 0.12),
    second = smooth(s, at - 0.02, at + 0.5);
  if (!first) return;
  const settled = smooth(s, at + 0.45, at + 1);
  const rest = [mix(-0.75, 0.1, high), -0.35];
  const across = [mix(-0.05, rest[0], settled), mix(0.75, rest[1], settled)];
  const order = (a, b) => (near ? [b, a] : [a, b]);
  carry(p, place, rig, belt, order(first, second), beltSize.grip, order(rest, across));
}

function celebrate(p, side, s, plan, folk, rig) {
  const { party, m, toRef } = plan;
  const t = folk.t;
  const { place } = folk.winner;
  const inside = toRef > 0 ? 0 : 1,
    outside = 1 - inside;
  relax(p, side, t, smooth(s, 0.55, 1.3), folk.stride.winner);
  p.look = mix(p.look, 0.34 * Math.sin(0.9 * s + side), smooth(s, 0.8, 1.6));
  if (party.title) {
    const wait = envelope(s, 2.9, 3.7, party.meet - 1.2, party.meet - 0.3);
    if (m.belt.news === "still champion") {
      for (const i of [0, 1]) flourish(p, i, 1, wait);
    } else {
      // A first title takes a moment to sink in: hands on the head.
      const crown = rig.joints[4].y + 0.13;
      for (const i of [0, 1]) {
        const d = i ? -1 : 1;
        sweep(p, i, v(d * 0.165, crown, 0.06), wait);
        p.elbows[i].lerp(v(d, 0.25, 0.25), wait);
        p.curl[i] = mix(p.curl[i], 0.16, wait);
      }
      p.nod += 0.12 * wait;
    }
    const belt = folk.belts[0];
    const high = smooth(s, party.lift, party.raised);
    receive(p, place, rig, belt, s, party.hand, inside, high);
    // Look at the belt, then up at it, then out to the crowd.
    const admire = envelope(s, party.hand - 0.2, party.hand + 0.4, party.lift, party.raised);
    p.nod +=
      0.33 * admire -
      0.2 * envelope(s, party.lift + 0.1, party.raised, party.raised + 0.9, party.raised + 1.6);
    p.look *= 1 - admire;
    p.spine -= 0.07 * high;
    p.exertion = 0.3 * high;
    return;
  }
  // The official has this wrist. Both arms rise together.
  const up = smooth(s, party.lift, party.raised);
  const held = envelope(s, party.take - 0.3, party.take, party.drop, party.drop + 0.35);
  // Once raised it stays up by itself, so nothing falls when the hand lets go.
  sweep(p, inside, raised(toRef), smooth(s, party.raised - 0.1, party.raised + 0.1));
  if (held) hold(p, inside, place.into(folk.wrist), null, held, { curl: mix(0.35, 0.92, up) });
  if (held) p.elbows[inside].lerp(v(toRef * 0.8, -0.5, -0.5), held);
  const style = signature(folk.winner.actor);
  // The free fist goes up for the crowd, then both arms open from there into
  // the last pose without dropping first.
  const fist = smooth(s, party.raised - 0.1, party.raised + 0.7);
  sweep(p, outside, raised(-toRef, 0.33, 0.1), fist);
  p.curl[outside] = mix(p.curl[outside], 0.97, fist);
  const last = smooth(s, party.drop + 0.2, party.drop + 1.15);
  flourish(p, outside, style, last, true);
  flourish(p, inside, style, last, false);
  p.nod -= 0.13 * Math.max(up, last);
  p.spine -= 0.05 * up;
}

function mate(p, side, s, plan, folk, rig) {
  const { party, from, m } = plan;
  const inside = from > 0 ? 1 : 0;
  // Arms up out on the apron, then both hands on the ropes to come through.
  const { entry } = plan;
  const early = entry
    ? envelope(s, 0.05, 0.45 * entry.start, 0.5 * entry.start, entry.start - 0.05)
    : envelope(s, 0.15, 0.8, party.title ? 2.2 : 1.0, party.title ? 3 : 1.5);
  const clear = entry ? entry.start + entry.length : 0;
  relax(p, side, folk.t, smooth(s, clear - 0.1, clear + 0.5), folk.stride.partner);
  for (const grip of p.grips ?? []) if (grip) grip.weight *= 1 - early;
  for (const i of [0, 1]) {
    sweep(p, i, raised(i ? -1 : 1), early);
    p.curl[i] = mix(p.curl[i], 0.95, early);
  }
  p.look = mix(p.look, -0.3 * Math.sin(0.85 * s), smooth(s, clear + 0.5, clear + 1.4));
  if (party.title) {
    const belt = folk.belts[1];
    const high = smooth(s, party.lift, party.raised);
    receive(p, folk.partner.place, rig, belt, s, party.hand + party.second, inside, high);
    p.nod +=
      0.3 *
        envelope(
          s,
          party.hand + party.second - 0.1,
          party.hand + party.second + 0.4,
          party.lift,
          party.raised,
        ) -
      0.12 * high;
    p.spine -= 0.07 * high;
    return;
  }
  const up = smooth(s, party.lift, party.raised);
  const held = envelope(s, party.take - 0.05, party.take + 0.3, party.drop, party.drop + 0.35);
  for (const i of [0, 1]) {
    const from = party.raised + (i === inside ? -0.1 : 0.1);
    sweep(p, i, raised(i ? -1 : 1), smooth(s, from, from + (i === inside ? 0.2 : 0.8)));
    p.curl[i] = mix(p.curl[i], 0.95, smooth(s, from, from + 0.5));
  }
  if (held)
    hold(p, inside, folk.partner.place.into(folk.wrists[1]), null, held, { curl: mix(0.35, 0.92, up) });
  const style = signature(m.teams[m.winner][0]);
  const last = smooth(s, party.drop + 0.2, party.drop + 1.15);
  for (const i of [0, 1]) flourish(p, i, style, last, i !== inside);
  p.nod -= 0.13 * Math.max(up, last);
}

// Beaten, and in no hurry to get up: a knee comes up, a hand goes to the
// head and the shoulders roll. Late on they look for the winner and drop back.
function beaten(p, side, s, plan) {
  if (!plan.fell) {
    const argue = envelope(s, 0.7, 1.35, 3.3, 4.1),
      hips = smooth(s, 4.0, 4.9);
    relax(p, side, s, 0.6 * smooth(s, 0.2, 0.9), 0);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      const beatHand = 0.05 * Math.sin(5.2 * s + i);
      p.hands[i].lerp(v(d * 0.42, 0.3 + beatHand, 0.36), argue);
      p.curl[i] = mix(p.curl[i], 0.05, argue);
      p.roll[i] = mix(p.roll[i], 0.7, argue);
      p.hands[i].lerp(v(d * 0.25, 0.09, 0.06), hips);
      p.elbows[i].lerp(v(d, -0.2, -0.55), hips);
    }
    p.nod += 0.24 * hips;
    p.look = mix(p.look, 0.24 * Math.sin(2.6 * s), hips * (1 - smooth(s, 6.4, 7.4)));
    return;
  }
  const hurt = smooth(s, 0.3, 1.5);
  const k = plan.from > 0 ? 1 : 0; // the arm and leg nearer the camera
  const d = k ? -1 : 1;
  const rock = Math.sin(1.35 * s);
  const peek = envelope(s, 5.6, 6.5, 7.1, 7.9);
  p.twist += hurt * (0.13 * rock - 0.1 * d);
  p.spine += 0.3 * peek;
  p.nod += 0.22 * hurt + 0.24 * peek;
  p.look += hurt * (0.3 * Math.sin(0.95 * s + 0.6) + 0.12 * d);
  // Lying on the back, +Y runs up the spine and +Z points at the lights.
  const back = (q) => {
    const c = Math.cos(p.pitch),
      n = Math.sin(p.pitch);
    return v(q.x, q.y * c - q.z * n, q.y * n + q.z * c);
  };
  p.hands[k].lerp(back(v(d * 0.12, 0.72, 0.27)), hurt);
  p.elbows[k].lerp(v(d, 0.15, 0.5), hurt);
  p.curl[k] = mix(p.curl[k], 0.28, hurt);
  const rest = envelope(s, 2.6, 3.7, 9, 10);
  p.hands[1 - k].lerp(back(v(-d * 0.2, 0.2, 0.26)), rest);
  p.elbows[1 - k].lerp(v(-d, -0.2, 0.3), rest);
  const draw = smooth(s, 0.5, 1.9) * (0.86 + 0.14 * Math.sin(1.1 * s));
  p.feet[k].lerp(back(v(d * 0.19, -0.56, -0.05)), draw);
  p.knees[k].lerp(v(d * 0.3, 0, 1), draw);
  p.shoe[k] = mix(p.shoe[k], Math.PI / 2, draw);
}
// A losing partner in the corner: hands on hips, head down.
export function dejected(p, s) {
  const w = smooth(s, 0.3, 1.4);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.hands[i].lerp(v(d * 0.25, 0.09, 0.06), w);
    p.elbows[i].lerp(v(d, -0.2, -0.55), w);
    p.curl[i] = mix(p.curl[i], 0.4, w);
    if (p.grips?.[i]) p.grips[i].weight *= 1 - w;
  }
  p.nod += 0.3 * w;
  p.look = mix(p.look, 0.2 * Math.sin(1.7 * s), w);
}

function attend(p, s, plan, folk, rig) {
  const { party, m, d, toRef } = plan;
  const { place } = folk.official;
  // Look the winner in the eye, and up at the title once it is raised.
  const lift = smooth(s, party.lift, party.raised);
  p.gaze = mix(p.gaze, mix(0.02, -0.3, lift), smooth(s, party.meet ?? 2, (party.meet ?? 2) + 0.5));
  if (party.title) {
    // Lean through the ropes to the timekeeper, then carry the belt in front.
    const lean = envelope(
      s,
      party.collect - 0.6,
      party.collect - 0.1,
      party.collect + 0.15,
      party.leave + 0.1,
    );
    p.spine = mix(p.spine, 0.62, lean);
    const last = party.hand + party.second;
    const grip =
      smooth(s, party.collect - 0.55, party.collect - 0.02) * (1 - smooth(s, last + 0.36, last + 0.72));
    // With two to give, the official keeps hold of the second throughout.
    const belt = folk.belts.at(-1);
    const target = !belt.flat ? belt : { at: place.out(v(0, -0.06, 0.6)), heading: place.heading, tilt: 0 };
    const down = [-0.8, -0.35];
    carry(p, place, rig, target, [grip, grip], beltSize.grip + 0.085, [down, down]);
    // Step back and show the crowd who holds it.
    const show = smooth(s, party.raised - 0.35, party.raised + 0.35);
    const hand = m.tags ? 0 : d > 0 ? 1 : 0;
    sweep(p, hand, v((hand ? -1 : 1) * 0.6, 0.47, 0.26), show);
    if (m.tags) sweep(p, 1, v(-0.6, 0.47, 0.26), show);
    return;
  }
  for (const [n, wrist] of folk.wrists.entries()) {
    const across = n ? -toRef * -1 : -toRef;
    const i = across > 0 ? 0 : 1;
    const w = envelope(s, party.take - 0.55, party.take - 0.05, party.drop, party.drop + 0.4);
    if (!w) continue;
    // Take hold just below the wrist, from the official's side.
    const up = smooth(s, party.lift, party.raised);
    const grip = place.into(folk.forearms[n]);
    hold(p, i, wristFor(rig, i, grip), grip, w, { curl: 0.74, radius: 0.036 });
    p.elbows[i].lerp(v(across * 0.8, mix(-0.7, -0.35, up), -0.5), w);
  }
}

// The winner's wrist from the side up to full stretch, short of either
// shoulder's limit, and the part of the forearm the official holds.
function armOf(place, rig, scale, ref, across, u) {
  const i = across > 0 ? 0 : 1;
  const mine = shoulderOf(rig, i).y;
  const theirs = ref.place.into(place.out(v(0, mine, 0))).y;
  const reach = mine + 0.5 + Math.min(0, (shoulderOf(ref.rig, 0).y - theirs) * ref.scale.y * 0.9);
  const low = v(across * 0.33, -0.02, 0.2),
    high = v(across * 0.3, Math.max(mine + 0.3, reach), 0.06);
  const wrist = bend(low, v(across * 0.36, 0.42, 0.52), high, u);
  const arm = wrist.clone().sub(shoulderOf(rig, i)).normalize();
  return [place.out(wrist), place.out(wrist.clone().addScaledVector(arm, -0.075))];
}

// The four people of a celebration and their belts, from one frame. `pair`
// is the two active wrestlers after every contact of the finish has settled.
export function finalePoses(m, tracks, rigs, frame, M, member, settle, crew) {
  const plan = finalePlan(m, tracks, frame, M);
  const { s } = frame.finale;
  const { t } = frame;
  const w = m.winner;
  const pair = settle(plan.pair, frame);
  const winner = {
    actor: m.teams?.[w]?.[member] ?? {},
    rig: rigs[w],
    place: place(pair[w], w, rigs[w].scale),
  };
  const ref = crew?.official ?? { joints: rigs[0].joints, scale: v(1, 1, 1) };
  // Watch the winner rather than the space between the two wrestlers. The
  // eyes move across from one to the other.
  const eyes = [...pair];
  const [one, other] = [pair[w], pair[1 - w]],
    look = smooth(s, 0, 0.7);
  eyes[1 - w] = { ...other };
  for (const [k, to] of [
    ["x", -one.x],
    ["z", -one.z],
    ["y", one.y],
    ["twist", 0],
  ])
    eyes[1 - w][k] = mix(other[k], to, look);
  const { start } = frame.finale.beat;
  const clock = start + s;
  const route = (sec) => {
    const p = M.pose(plan.ref, M.closing + sec - start);
    // The official is still pacing when the match ends, so ease out of that.
    // The step under way is already placed, and lands where it was going.
    const w = smooth(sec - start, 0.3, 0.9);
    if (w === 1) return { x: p.x, z: p.z, yaw: p.yaw };
    const q = officialRoute(sec, clock, t, null, m.winner === 1 ? -1 : 1, M.decision(m));
    return { x: mix(q.x, p.x, w), z: mix(q.z, p.z, w), yaw: mix(q.yaw, near(p.yaw, q.yaw), w) };
  };
  const third = official(m, t, M, { time: clock, route }, ref.scale, eyes);
  const folk = {
    t,
    winner,
    official: { rig: ref, scale: ref.scale, place: place(third, 0, ref.scale) },
    stride: { winner: pace(plan.pair[w], t, M) },
  };
  let fourth;
  if (plan.partner) {
    const rig = crew?.partner ?? rigs[w];
    fourth = positions(m, w, plan.partner, t, M, 1 - member, rig.scale, ringside(pair, clock));
    folk.partner = { rig, place: place(fourth, w, rig.scale) };
    folk.stride.partner = pace(plan.partner, t, M);
  }
  folk.belts = beltsAt(plan, s, folk);
  if (!plan.party.title) {
    const u = smooth(s, plan.party.lift, plan.party.raised);
    const arms = [armOf(winner.place, winner.rig, winner.rig.scale, folk.official, plan.toRef, u)];
    if (fourth)
      arms.push(
        armOf(folk.partner.place, folk.partner.rig, folk.partner.rig.scale, folk.official, -plan.from, u),
      );
    folk.wrists = arms.map((a) => a[0]);
    folk.wrist = folk.wrists[0];
    folk.forearms = arms.map((a) => a[1]);
  }
  celebrate(pair[w], w, s, plan, folk, winner.rig);
  beaten(pair[1 - w], 1 - w, s, plan);
  if (fourth) mate(fourth, w, s, plan, folk, folk.partner.rig);
  attend(third, s, plan, folk, ref);
  const entry = plan.entry && { ...plan.entry, side: w, s };
  return Object.assign(pair, { finale: { official: third, partner: fourth, belts: folk.belts, plan, entry } });
}

// The broadcast shots of a celebration. One slow move while the winner comes
// forward, then a low shot for the last pose. A title adds a wider shot while
// the official walks round with the belt. `blend` eases the first
// one in from the shot that covered the bell, instead of cutting to its twin.
export function finaleShot(plan, s, { winner, partner, official }) {
  const { party, from, d } = plan;
  const group = partner ? winner.clone().lerp(partner, 0.5) : winner.clone();
  const shot = (x, y, z, range, angle, height, name) => ({
    from: [x + Math.sin(angle) * range, height, z + Math.cos(angle) * range],
    aim: [x, y, z],
    blend: smooth(s, 0, 1.7),
    name,
  });
  const wider = partner ? 0.5 : 0;
  const near = mix(group.z, 0.98, 0.5);
  if (party.title) {
    const fetched = party.collect + 0.3;
    if (s < fetched) {
      const u = smooth(s, 0, fetched);
      return shot(mix(winner.x, 0, 0.35), 1.12, near, 3.75 - 0.3 * u + wider, 0.2 * from, 1.62, "winner");
    }
    if (s < party.hand - 0.35) {
      // Wide enough for the walk round and the opponent on the mat.
      const u = smooth(s, fetched, party.hand - 0.35);
      const x = mix(mix(group.x, official.x, 0.42), group.x + 0.2 * d, u);
      return shot(x, 1.02, 0.7, 4.7 - 0.75 * u + wider, -0.3 + 0.22 * u, 1.86, "belt");
    }
    if (s < party.lift + 0.1) {
      const x = mix(group.x, official.x, partner ? 0.2 : 0.4);
      return shot(x, 1.2, 1.02, 2.75 + 1.5 * wider, 0.16, 1.52, "handover");
    }
    const u = smooth(s, party.lift + 0.1, party.length);
    return shot(group.x, 1.44 + 0.03 * u, 1.05, 3.5 - 0.3 * u + wider, -0.2 + 0.34 * u, 0.98, "champion");
  }
  if (s < party.drop + 0.15) {
    const u = smooth(s, 0, party.drop);
    const x = mix(group.x, official.x, partner ? 0 : 0.42 * smooth(s, 1.6, 3));
    return shot(
      x,
      1.12 + 0.14 * u,
      near,
      3.95 - 0.55 * u + wider,
      (0.24 - 0.34 * u) * from,
      1.7 - 0.35 * u,
      "winner",
    );
  }
  const u = smooth(s, party.drop + 0.15, party.length);
  return shot(group.x, 1.3, 1.05, 3.05 - 0.22 * u + wider, (-0.3 + 0.16 * u) * from, 0.98, "hero");
}
