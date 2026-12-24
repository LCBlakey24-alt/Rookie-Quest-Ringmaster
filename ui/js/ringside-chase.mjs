// Running the ropes, from the fifth move book. One wrestler is whipped into the
// ropes, comes off them at full speed, gets past the other in the middle, hits
// the far ropes and comes back again, and this time somebody is laid out.
//
// The one who runs is always moving: from rope to rope it is one swing, fastest
// through the middle, so nothing is lost in the bounce. The other stands in the
// middle, drops flat, leaps over or swings and misses, turns, and is waiting.
//
// Times are seconds from the clothesline. The run is laid out along its own line
// between two sides of the ring: `s` metres along it towards the ropes that come
// first, `c` metres to the left of that, and a heading measured from it. Every
// pose is a function of the clock, so a seek or a replay draws the same picture.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { ring } from "./ring-plan.mjs";
import { footfalls, plant } from "./ringside-brawl.mjs";
import { knockDown, sweep } from "./ringside-clothesline.mjs";
import { heft, run as running, settleHips, stride, swingArms } from "./ringside-gaits.mjs";
import { flip, mix, smooth, span, track } from "./ringside-slams.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const { PI } = Math;
const degree = PI / 180;
export const isChase = (beat) => !!beat?.chase;

// The hips of somebody sunk in the ropes, metres from the middle.
const depth = () => 2.574 + ring.grow;
// Three steps from the ropes to the middle.
const steps = 3;
// The share of two steps a boot is down for.
const grounded = 0.29;

// When things happen, in seconds from the clothesline. The same in every ring, so
// the sounds and the commentary fit; a bigger one is run at a longer stride.
export function chaseTimes(beat) {
  const { leg } = beat.chase;
  const hit = beat.hits[0][0] * beat.length;
  return {
    hit,
    leg,
    start: beat.length * (beat.edge ?? 0.12) - hit,
    end: beat.length * (1 - (beat.edge ?? 0.12)) - hit,
    whip: -3 * leg - 1.55,
    go: -3 * leg - 0.86,
    first: -3 * leg,
    pass: -2 * leg,
    second: -leg,
  };
}

// The runner is the opponent when the attacker stands and waits, and the attacker
// when they are the one who ducks and comes back.
const runnerOf = (beat) => (beat.chase.pass === "duck" ? beat.offense : 1 - beat.offense);

// Along the line of the run. The attacker runs left to right towards the first
// ropes, or whips the opponent back past them.
function layout(beat) {
  const T = chaseTimes(beat);
  const D = depth();
  const { grow } = ring;
  const duck = beat.chase.pass === "duck";
  // Where they meet for the last time. The one laid out ends near their own side.
  const meet = duck ? -0.17 : -0.45;
  const last = Math.acos(Math.abs(meet) / D);
  const lane = duck ? 0.17 : 0.1;
  const home = 0.665;
  // Past somebody's shoulder on the way out, then on to the line of the return.
  const out = 0.2;
  const lead = track([
    [T.start, -home, home, -45],
    [T.whip, -0.5, 0.4, -45],
    [T.whip + 0.22, -0.46, 0.36, -38],
    [T.go, 0.16 + 0.25 * grow, out - 0.02, -8],
    [T.go + 0.28, 1.12 + 0.55 * grow, out, 0],
    [T.first - 0.24, 2.34 + 0.93 * grow, out, 0],
    [T.first, D, out, 0],
  ]);
  // Running through somebody takes some of the speed.
  const kept = (0.78 * D * last) / T.leg;
  const turn = (t) => 180 * (smooth(t, T.first - 0.42, T.first - 0.02) - smooth(t, T.second - 0.4, T.second));
  const after = duck
    ? track([
        [0.5, meet + kept * 0.25, lane + 0.12, 0],
        [0.75, meet + kept * 0.25 + 0.06, lane + 0.24, -60],
        [1.05, 0.98, 0.62, -150],
        [1.7, 0.05, 0.94, -140],
        [Math.max(2, T.end), -0.32, 0.86, -100],
      ])
    : null;
  const runner = (t) => {
    if (t < T.first) {
      const [along, across, heading] = lead(t);
      return [along, across, heading + turn(t)];
    }
    if (t < T.second)
      return [
        D * Math.cos((PI * (t - T.first)) / (2 * T.leg)),
        mix(out, lane, smooth(t, T.first, T.first + 0.55)),
        turn(t),
      ];
    if (t < 0) return [-D * Math.cos((last * (t - T.second)) / T.leg), lane, turn(t)];
    if (!duck) return [meet, lane, 0];
    if (t < 0.5) return [meet + kept * t * (1 - t), lane + 0.12 * smooth(t, 0, 0.5), 0];
    return after(t);
  };
  // Hand on the wrist, round on the heel, and let go. Then into the path of the
  // runner, or beside it to swing.
  const hold = [
    [T.start, home, -home, 135],
    [T.whip, 0.34, -0.46, 135],
    [T.whip + 0.22, 0.32, -0.5, 128],
    [T.go, 0.1, -0.46, 60],
    [T.go + 0.3, 0.05, -0.43, 14],
  ];
  const stander = track(
    duck
      ? [
          ...hold,
          [T.first, 0, -0.4, 0],
          [T.pass - 0.1, 0.02, -0.425, 0],
          [T.pass + 0.3, 0, -0.4, 14],
          [T.second - 0.05, 0.02, -0.4, 150],
          [T.second + 0.35, 0.17, -0.4, 180],
          [0, 0.174, -0.396, 180],
          [9, 0.174, -0.396, 180],
        ]
      : [
          ...hold,
          ...(beat.chase.pass === "drop"
            ? [
                [T.pass - 0.75, 0.06, lane - 0.14, 0],
                [T.pass - 0.5, 0.04, lane - 0.04, -50],
                [T.pass - 0.2, 0, lane, -90],
                [T.pass + 0.25, 0, lane, -90],
                [T.pass + 0.62, -0.04, lane - 0.12, -112],
              ]
            : [
                [T.pass - 0.5, 0.02, lane, 0],
                [T.pass - 0.26, 0.04, lane, 0],
                [T.pass + 0.26, 0.2, lane, 0],
                [T.pass + 0.5, 0.18, lane - 0.12, -50],
              ]),
          [T.second + 0.3, meet + 0.36, lane - 0.5, -174],
          [-0.22, meet + 0.36, lane - 0.566, -180],
          [0, meet + 0.344, lane - 0.566, -180],
          [0.42, meet + 0.22, lane - 0.92, -196],
          [0.95, meet + 0.42, lane - 1.12, -240],
          [Math.max(1.5, T.end), 0.24, -0.92, -236],
        ],
  );
  return { T, runner, stander, lane, meet };
}

// A side's place in its own frame. The attacker looks along X from their corner.
// The first ropes are behind whoever does the whipping.
function route(beat, side) {
  const plan = layout(beat);
  const lead = side === beat.offense;
  const duck = beat.chase.pass === "duck";
  const line = duck ? PI / 4 : (-3 * PI) / 4;
  const [cos, sin] = [Math.cos(line), Math.sin(line)];
  const path = side === runnerOf(beat) ? plan.runner : plan.stander;
  const g = lead ? 1 : -1;
  return {
    ...plan,
    at(t) {
      const [s, c, turn] = path(t);
      return {
        x: g * (s * cos - c * sin),
        z: g * (-s * sin - c * cos),
        yaw: line + turn * degree + (lead ? 0 : PI),
      };
    },
  };
}

// --- one plan for each pair of builds ----------------------------------------
const plans = new WeakMap();
function planOf(beat, side, scale) {
  const key = [side, ring.size, scale.x.toFixed(4), scale.y.toFixed(4)].join("|");
  let known = plans.get(beat);
  if (!known) plans.set(beat, (known = new Map()));
  if (known.has(key)) return known.get(key);
  const plan = route(beat, side);
  const { T } = plan;
  const stands = side !== runnerOf(beat);
  const { pass } = beat.chase;
  // Both boots off the canvas at once: over the runner, or out behind to lie flat
  // and back in under the hips.
  const jumps = !stands
    ? []
    : pass === "frog"
      ? [{ lift: T.pass - 0.29, land: T.pass + 0.29 }]
      : pass === "drop"
        ? [
            { lift: T.pass - 0.5, land: T.pass - 0.24, back: 0.86 },
            { lift: T.pass + 0.28, land: T.pass + 0.5, back: 0.08, hold: 0.6 },
          ]
        : [];
  plan.feet = footfalls(plan.at, {
    from: T.start,
    to: T.end,
    scale,
    seed: beat.chase.seed + side,
    kicks: [],
    planted: [],
    loose: () => 0,
    jumps,
  });
  known.set(key, plan);
  return plan;
}

// --- the runner --------------------------------------------------------------
function sprint(p, plan, t, scale, wear, pass) {
  const { T, at } = plan;
  Object.assign(p, at(t));
  // A longer stride is run lower.
  p.y = 1 - 0.03 * wear - 0.07 * ring.grow;
  p.twist = 0;
  const step = T.leg / steps;
  const { lead, amount } = stride(p, at, t, scale, {
    clip: running,
    // A boot comes down half a step either side of the ropes and of the middle.
    gait: { start: -step / 2, step, swing: 0, off: grounded },
    spacing: 0.085,
    turnout: 0.06,
    sway: 0.026,
    knees: 0.07 * (1 - 0.5 * wear),
  });
  p.spine = 0.07 + (0.27 + 0.07 * wear) * amount;
  p.nod = -0.16 * amount;
  const by = t - T.pass;
  let low = 0;
  if (pass === "drop") {
    // Over the one on the canvas without breaking stride.
    // Only the boot in the air is lifted: one clears them before the other pushes off.
    const over = span(by, -0.32, -0.08, 0.2, 0.38);
    for (const i of [0, 1]) {
      const share = (((t + step / 2) / (2 * step) - i / 2) % 1) + 1;
      const air = (share % 1) - grounded;
      p.feet[i].y += 0.4 * over * smooth(air, -0.03, 0.2) * (1 - smooth(air, 0.54, 0.7));
    }
  } else {
    // Head down, under the arm or between the legs.
    low = span(by, -0.44, -0.2, pass === "frog" ? 0.12 : 0.08, 0.36);
    p.y -= (pass === "frog" ? 0.25 : 0.22) * low;
    p.spine += (pass === "frog" ? 0.95 : 0.84) * low;
    p.pitch += 0.12 * low;
    p.nod -= 0.36 * low;
  }
  settleHips(p, scale);
  for (const foot of p.feet) foot.y -= p.y;
  swingArms(p, running, lead, amount, { scale, wide: 0.05, swing: 1.15 - 0.3 * wear });
  for (const i of [0, 1]) {
    // Elbows in going under.
    const d = i ? -1 : 1;
    p.hands[i].lerp(v((d * 0.15) / scale.x, 0.2, 0.52), 0.9 * low);
    p.elbows[i].lerp(v(d * 0.35, -1, -0.1), 0.9 * low);
    p.curl[i] = 0.62;
    p.tension[i] = 0.4 * amount;
  }
  return p;
}

// Back into the ropes with both arms along the top one, and off again.
function onRopes(p, plan, t, scale) {
  for (const when of [plan.T.first, plan.T.second]) {
    const w = span(t - when, -0.24, -0.03, 0.07, 0.27);
    if (!w) continue;
    p.spine = mix(p.spine, -0.2, w);
    p.pitch -= 0.09 * w;
    p.nod += 0.16 * w;
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      p.hands[i].lerp(v((d * 0.62) / scale.x, 0.41 / scale.y, -0.17), 0.95 * w);
      p.elbows[i].lerp(v(d, -0.5, -0.55), w);
      p.curl[i] = mix(p.curl[i], 0.4, w);
    }
  }
}

// --- the one in the middle ---------------------------------------------------
// Hands first, then the chest. Then a push off the hands, both boots jumped in
// under the hips, and up out of the crouch: height of the hips and lean.
const flat = track([
  [-0.62, 0.93, 0],
  [-0.46, 0.76, 0.55],
  [-0.3, 0.42, 1.25],
  [-0.19, 0.185, PI / 2],
  [-0.12, 0.165, PI / 2],
  [0.14, 0.17, PI / 2],
  [0.27, 0.36, 1.44],
  [0.38, 0.56, 1.12],
  [0.52, 0.62, 0.6],
  [0.68, 0.8, 0.22],
  [0.84, 0.93, 0],
]);
function dropDown(p, plan, t) {
  const by = t - plan.T.pass;
  const w = span(by, -0.62, -0.46, 0.68, 0.84);
  if (!w) return;
  const [height, lean] = flat(by);
  const hands = span(by, -0.58, -0.3, 0.42, 0.8);
  p.y = mix(p.y, height, w);
  p.pitch += lean;
  p.spine = mix(p.spine, 0.02 + 0.3 * span(by, 0.38, 0.52, 0.55, 0.8), w);
  p.nod -= 0.34 * w * Math.min(1, lean);
  p.twist *= 1 - w;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.hands[i].lerp(v(d * 0.33, 0.075 - p.y, 0.3 + 0.16 * Math.min(1, lean)), hands);
    p.elbows[i].lerp(v(d, 0.6, -0.5), hands);
    p.curl[i] = mix(p.curl[i], 0.05, hands);
    p.knees[i].lerp(v(d * 0.2, -1, 0.35), smooth(lean, 0.9, 1.4));
  }
}
function leapFrog(p, plan, t, scale) {
  const by = t - plan.T.pass;
  const crouch = span(by, -0.66, -0.44, -0.4, -0.22) + 0.8 * span(by, 0.2, 0.33, 0.37, 0.66);
  p.y -= 0.17 * crouch;
  p.spine += 0.34 * crouch;
  const air = Math.max(0, 1 - (by / 0.29) ** 2);
  const up = 0.43 * air + 0.05 * span(by, -0.42, -0.27, 0.27, 0.38);
  p.y += up;
  const split = span(by, -0.28, -0.1, 0.05, 0.23);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    p.feet[i].lerp(v((d * 0.74) / scale.x, -0.3, 0.16), split);
    p.toe[i] = mix(p.toe[i], d * 0.7, split);
    p.shoe[i] = mix(p.shoe[i], 0.35, split);
    p.knees[i].lerp(v(d, 0.35, 0.75), split);
    // The arms throw the body up, and stay out for balance.
    p.hands[i].lerp(v(d * 0.42, -0.02, -0.28), span(by, -0.6, -0.4, -0.34, -0.2));
    p.hands[i].lerp(v(d * 0.62, 0.62, 0.2), span(by, -0.24, -0.06, 0.12, 0.42));
  }
  p.spine += 0.3 * split;
}

// Somebody else's arm, mirrored: the swing is written for the left one.
export function swingRight(p, t) {
  flip(p);
  sweep(p, t);
  flip(p);
}

export function chasePose(stance, beat, side, u, scale, { slump, blown, blend }) {
  const mirrored = beat.variant < 0;
  const plan = planOf(beat, side, scale);
  const { T, at } = plan;
  const { pass } = beat.chase;
  const t = Math.max(T.start, Math.min(T.end, u * beat.length - T.hit));
  const runs = side === runnerOf(beat),
    lead = side === beat.offense;
  const p = { ...stance(), ...at(t) };
  p.y = 0.937 - 0.052 * blown - 0.012 * heft(scale);
  slump(p, blown);
  if (!runs) {
    if (pass === "drop") dropDown(p, plan, t);
    if (pass === "duck") sweep(p, t - T.pass);
  }
  plant(p, plan.feet, t, scale);
  if (!runs && pass === "frog") leapFrog(p, plan, t, scale);
  for (const foot of p.feet) foot.y += p.y;
  settleHips(p, scale);
  for (const foot of p.feet) foot.y -= p.y;
  if (runs) {
    const share = smooth(t, T.go - 0.42, T.go - 0.02) * (lead ? 1 - smooth(t, 0.12, 0.6) : 1);
    if (share) {
      const q = sprint(stance(), plan, Math.min(t, lead ? t : 0), scale, beat.fatigue[side], pass);
      onRopes(q, plan, t, scale);
      blend(p, q, share, scale);
    }
  }
  if (lead) {
    swingRight(p, t);
    if (runs) p.hands[1].y += 0.3 * span(t, 0.03, 0.12, 0.2, 0.48);
  } else {
    knockDown(p, { ...beat, variant: 1 }, u, runs ? { travel: -0.3, running: true } : {});
    // Up on their own feet again, where they fell.
  }
  p.exertion = beat.fatigue[side];
  return mirrored ? flip(p) : p;
}

// --- contact -----------------------------------------------------------------
// Both hold the same wrist for the whip. The miss goes over the runner's back,
// and the last one is fitted like the running clothesline.
export function chaseContact(actors, beat, u) {
  const T = chaseTimes(beat);
  const t = u * beat.length - T.hit;
  whipContact(actors[runnerOf(beat)], actors[1 - runnerOf(beat)], beat, t, T);
  lastContact(actors, beat, t, beat.chase.pass === "duck" ? 0.1 : 0.05);
}
const armOf = (beat, right) => +(right !== beat.variant < 0);
export function whipContact(r, s, beat, t, T) {
  const arm = (right) => armOf(beat, right);
  const whip = span(t, T.whip - 0.12, T.whip + 0.1, T.go + 0.02, T.go + 0.2);
  if (whip) {
    const hold = s.chest.clone().lerp(r.chest, 0.53);
    hold.y -= 0.1;
    for (const actor of [r, s]) {
      actor.reach(actor.p.hands[arm(true)], hold, whip);
      actor.p.curl[arm(true)] = mix(actor.p.curl[arm(true)], 0.78, whip);
    }
    const second = span(t, T.whip - 0.05, T.whip + 0.12, T.go - 0.42, T.go - 0.2);
    s.reach(s.p.hands[arm(false)], hold.clone().lerp(r.chest, 0.24), second);
  }
}
export function lastContact(actors, beat, t, ahead) {
  const arm = (right) => armOf(beat, right);
  const [a, b] = [actors[beat.offense], actors[1 - beat.offense]];
  const w = span(t, -0.13, -0.02, 0.02, 0.19);
  if (w) {
    const right = arm(true) ? 1 : -1;
    const lateral = b.shoulders[1].clone().sub(b.shoulders[0]).normalize().multiplyScalar(-right);
    const toward = a.origin.clone().sub(b.origin).setY(0);
    toward.addScaledVector(lateral, -toward.dot(lateral)).normalize();
    const target = b.chest
      .clone()
      .lerp(b.neck, 0.18)
      .addScaledVector(lateral, 0.3 + (a.scale.x - 1) * 0.53)
      .addScaledVector(toward, ahead);
    // The arm goes on over somebody who is dropping out from under it.
    target.y = Math.max(target.y, 1.3 * b.scale.y);
    a.reach(a.p.hands[arm(true)], target, w);
  }
}

// How firmly the plan keeps the two where it put them. One goes over or under the
// other in the middle, where they would otherwise be pushed apart.
export function chaseHold(beat, u) {
  const T = chaseTimes(beat);
  const t = u * beat.length - T.hit;
  return Math.max(span(t, T.pass - 0.5, T.pass - 0.36, T.pass + 0.4, T.pass + 0.6), 0);
}

// When each side of the ropes is let go of, and which: the sign of the ring's X
// and Z on that side.
export function chaseRopes(beat) {
  const T = chaseTimes(beat);
  const duck = beat.chase.pass === "duck";
  const g = beat.offense ? -1 : 1,
    m = beat.variant < 0 ? -1 : 1;
  const x = g * (duck ? 1 : -1);
  const z = g * m * (duck ? -1 : 1);
  return [
    { at: (T.first + T.hit) / beat.length, x, z },
    { at: (T.second + T.hit) / beat.length, x: -x, z: -z },
  ];
}

// What one side does through an exchange: the times, their own footsteps and
// whether they are the one who runs.
export function chaseState(beat, side, scale) {
  const { T, feet, at } = planOf(beat, side, scale);
  return { times: T, feet, at, runs: side === runnerOf(beat), step: T.leg / steps };
}
