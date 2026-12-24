// Tag corners. A partner waits on the apron with both hands on the top rope,
// leans over it to make the tag, and steps through between the top and middle
// ropes. The wrestler who was tagged goes out the same way, more slowly.
//
// Everything is a function of the seconds since the tag, so a seek, a replay
// or slow motion shows the same step. Nothing here touches the match.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { soleDepth } from "./ringside-boots.mjs";
import { footwork } from "./ringside-footwork.mjs";
import { ring, ropeLine } from "./ring-plan.mjs";
import { mix, smooth, span, track } from "./ringside-slams.mjs";

const v = (x, y, z) => new Vector3(x, y, z);

// Each team has the far ropes beside its own corner post, where the hard
// camera sees their faces and nobody stands in front of the match. A place is
// given by `deep`, metres inside those ropes (negative on the apron), and
// `along`, from the middle of that side towards the far post.
const far = (side) => (side ? 1 : -1);
export const ropes = { top: 1.307, middle: 0.858 };
// Where the first partner waits, where the second does after the tag, and the
// spot inside the ropes where the tag is made.
export const gate = { fresh: -1.58, out: -0.1, spent: -1.3 };
export const tagSpot = { deep: 0.8, along: -0.62, turn: 2.95 };
export function place(side, deep, along) {
  const d = ropeLine - deep;
  return { x: Math.SQRT1_2 * (along - d), z: far(side) * Math.SQRT1_2 * (d + along) };
}
const inward = (side) => (far(side) * Math.PI) / 4;

const ease = (q, a, b, from, to) => mix(from, to, smooth(q, a, b));
const limit = (x, a, b) => Math.max(a, Math.min(b, x));
const depth = (side, p) => ropeLine + Math.SQRT1_2 * (p.x - far(side) * p.z);

// A step between two directions, and between two points, given in rope terms:
// `deep` into the ring, `along` the ropes and up.
function heading(p, side, scale, deep, along, height) {
  const dx = Math.SQRT1_2 * (along + deep),
    dz = far(side) * Math.SQRT1_2 * (along - deep),
    s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  return v((-s * dx - c * dz) / scale.x, height / scale.y, c * dx - s * dz);
}
function into(p, side, scale, { deep, along, height }) {
  const x = Math.SQRT1_2 * (p.x + far(side) * p.z);
  const goal = heading(p, side, scale, deep - depth(side, p), along - x, height);
  goal.y -= p.y;
  return goal;
}
// Knees and elbows bend towards a direction in the leaning pelvis' own frame.
function lean(p, d) {
  const s = Math.sin(p.pitch),
    c = Math.cos(p.pitch);
  return d.set(d.x, c * d.y + s * d.z, c * d.z - s * d.y).normalize();
}
function grip(p, side, scale, i, point, elbow, w, from = limit(depth(side, p) / 0.15, -1, 1)) {
  if (!w) return;
  // The heel of the hand sits just above the strand, on the wrestler's side.
  const heel = 0.075 * from;
  p.hands[i].lerp(into(p, side, scale, { ...point, deep: heel, height: point.height + 0.045 }), w);
  p.curl[i] = mix(p.curl[i], 0.78, w);
  p.elbows[i].normalize().lerp(lean(p, heading(p, side, scale, ...elbow)), w);
  if ((p.grips?.[i]?.weight ?? 0) < w)
    (p.grips ??= [])[i] = { center: into(p, side, scale, point), radius: 0.02, weight: w };
}
function boot(p, side, scale, i, { deep, along, height = 0, toe = 0, shoe = 0 }) {
  p.feet[i].copy(into(p, side, scale, { deep, along, height: soleDepth * scale.y + height }));
  const angle = toe - p.yaw;
  p.toe[i] = Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle));
  p.shoe[i] = shoe - p.pitch;
}
// A free arm hangs from the shoulder, wherever the trunk has taken it.
function hang(p, i) {
  const d = i ? -1 : 1;
  const chest = p.pitch + p.spine;
  p.hands[i].set(
    0.3 * d,
    0.2 * Math.cos(p.pitch) + 0.5 * Math.cos(chest) - 0.38,
    0.2 * Math.sin(p.pitch) + 0.3 * Math.sin(chest) + 0.26,
  );
  p.elbows[i].copy(lean(p, v(0.45 * d, -0.35, -1)));
}
// Bend a leg towards a point the knee should pass.
function knee(p, side, scale, i, point) {
  const hip = v(i ? -0.13 : 0.13, 0, 0);
  const goal = into(p, side, scale, point);
  p.knees[i].copy(lean(p, goal.addScaledVector(hip.add(p.feet[i]), -0.5)));
}

// Turn the head, then the shoulders, to something in the ring.
export function watch(p, side, target, w = 1) {
  const s = side ? -1 : 1;
  const heading = Math.atan2(p.z - s * target.z, s * target.x - p.x);
  const turn = Math.atan2(Math.sin(heading - p.yaw), Math.cos(heading - p.yaw));
  p.look = mix(p.look, Math.max(-0.85, Math.min(0.85, turn)), w);
  p.twist = mix(p.twist, 0.24 * p.look, w);
}

// Short steps along the apron from where this wrestler came through: the boot
// nearer the corner first, then the other up to it.
function sidestep(along, beside, from) {
  if (from == null || along >= from) return [along, 0];
  const x = (from - along) / 0.15,
    k = Math.floor(x + 1e-6),
    u = x - k;
  const w = beside < 0 ? smooth(u, 0, 0.5) : smooth(u, 0.5, 1);
  return [from - 0.15 * (k + w), 0.045 * Math.sin(Math.PI * w)];
}

// On the apron, toes under the bottom rope, hands on the top one. Seconds to
// or since the tag decide whether the arm is out for it.
export function waiting(stance, side, scale, { clock, along, from, since = null, target, tired = 0 }) {
  const sway = Math.sin(0.9 * clock + 2.1 * side),
    breath = Math.sin((2.4 + 1.6 * tired) * clock + side);
  const offer = since == null ? 0 : span(since, -1.9, -1.2, 0.02, 0.16);
  const stoop = 0.12 * offer + 0.16 * tired;
  const p = {
    ...stance,
    ...place(side, -0.235, along + 0.035 * sway),
    y: 0.93 - 0.03 * tired - 0.02 * offer,
    yaw: inward(side),
    pitch: 0.2 * stoop,
    spine: 0.03 + 0.02 * breath + 0.4 * stoop,
    twist: 0,
    look: 0,
    nod: 0.05 + 0.1 * tired,
  };
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const beside = -d * far(side);
    const [at, lift] = sidestep(along, beside, from);
    boot(p, side, scale, i, {
      deep: -0.165,
      along: at + 0.17 * beside * scale.x,
      height: lift,
      toe: p.yaw + 0.3 * d,
    });
    p.knees[i].x += 0.12 * d;
  }
  watch(p, side, target ?? { x: 0, z: 0 });
  for (const i of [0, 1]) {
    const beside = (i ? 1 : -1) * far(side);
    grip(
      p,
      side,
      scale,
      i,
      { deep: 0, along: along + hold.top * beside, height: ropes.top },
      [-0.45, 0.35 * beside, -1],
      1,
    );
  }
  const hand = side ? 1 : 0;
  reachOut(p, side, scale, hand, since, offer);
  return p;
}

// Both hands meet over the top rope at the instant of the tag. Each uses the
// one the cameras can see.
const palm = { deep: 0.36, along: -1.12, height: 1.4 };
export function reachOut(p, side, scale, i, since, w) {
  if (!w) return;
  // A little short of each other until the slap, and apart again after it.
  const shy = 1 - span(since, -0.2, 0, 0.03, 0.2);
  const waits = p.x < place(side, 0, palm.along).x;
  const goal = into(p, side, scale, {
    deep: palm.deep + (waits ? -0.07 : 0.07) * (1 + 0.8 * shy),
    along: palm.along + (waits ? 0.005 : -0.005),
    height: palm.height + 0.07 * shy,
  });
  p.hands[i].lerp(goal, w);
  p.elbows[i].lerp(v(i ? -0.7 : 0.7, -0.7, -0.1), w);
  p.curl[i] = mix(p.curl[i], 0.12, w);
  if (p.grips?.[i]) p.grips[i].weight *= 1 - w;
}

// Through the ropes, side on. The inside leg goes over the middle rope, the
// shoulders duck under the top one, and the other leg follows. Rows are
// [clock, metres inside and along, height, pitch, spine], and the heading:
// zero for the ring, a quarter turn for along the ropes.
const crossing = track([
  [0, -0.235, 0, 0.93, 0, 0.05],
  [0.12, -0.22, 0, 0.94, 0.05, 0.1],
  [0.28, -0.2, 0, 0.93, 0.1, 0.3],
  [0.4, -0.12, 0, 0.86, 0.32, 0.75],
  [0.5, 0.02, 0, 0.81, 0.5, 0.85],
  [0.6, 0.18, 0.01, 0.8, 0.5, 0.82],
  [0.72, 0.36, 0.05, 0.83, 0.42, 0.62],
  [0.86, 0.56, 0.13, 0.89, 0.24, 0.34],
  [1, 0.74, 0.25, 0.92, 0.05, 0.12],
]);
const facing = {
  enter: track([
    [0, 0],
    [0.12, 0.95],
    [0.28, 1.25],
    [0.4, 1.5],
    [0.5, 1.3],
    [0.6, 1.05],
    [0.72, 0.78],
    [0.86, 0.68],
    [1, 0.785],
  ]),
  leave: track([
    [0, 0],
    [0.12, 0.8],
    [0.28, 1.2],
    [0.4, 1.45],
    [0.5, 1.35],
    [0.6, 1.2],
    [0.72, 1.1],
    [0.86, 1.15],
    [1, 1.25],
  ]),
};
// Each leg as [clock, ankle inside, along and up, knee inside, along and up].
const legs = [
  track([
    [0, -0.165, -0.17, 0, 0.1, -0.17, 0.5],
    [0.05, -0.165, -0.17, 0, -0.045, -0.08, 0.5],
    [0.14, -0.08, 0, 0.32, 0.06, 0.05, 0.93],
    // Up beside the standing leg and over. Folded any tighter, the knee flips.
    [0.235, -0.045, 0.235, 0.735, 0.18, 0.135, 1.16],
    [0.305, 0.225, 0.3, 0.54, 0.69, -0.195, 0.755],
    [0.355, 0.235, 0.35, 0.29, 0.82, -0.085, 0.9],
    [0.48, 0.5, -0.04, 0, 0.62, 0.1, 0.5],
    [1, 0.5, -0.04, 0, 0.95, 0.05, 0.5],
  ]),
  track([
    [0, -0.165, 0.17, 0, 0.1, 0.17, 0.5],
    [0.14, -0.165, 0.17, 0, -0.1, 0.4, 0.5],
    [0.46, -0.165, 0.17, 0.02, -0.2, 0.42, 0.5],
    [0.54, -0.23, 0.13, 0.3, -0.2, 0.44, 0.68],
    [0.61, -0.26, 0.13, 0.64, -0.02, 0.5, 0.83],
    [0.69, -0.06, 0.22, 0.74, 0.27, 0.54, 0.84],
    [0.77, 0.24, 0.4, 0.62, 0.66, 0.42, 0.8],
    [0.87, 0.64, 0.24, 0.17, 0.95, 0.3, 0.62],
    [0.92, 0.78, 0.18, 0, 1.05, 0.22, 0.5],
    [1, 0.78, 0.18, 0, 1.1, 0.18, 0.5],
  ]),
];
// How far the ropes are held apart, and where a strand is then. The ends are
// fixed at the posts, so it gives most in the middle of a side.
export const parted = (q) => span(q, 0.1, 0.28, 0.76, 0.96);
const slack = (x) => Math.max(0, 1 - (x / (2.475 + ring.grow)) ** 2);
export const pull = (top, x, gap) =>
  (gap.open * (top ? 0.1 : -0.25) * Math.exp(-1.5 * (x - gap.along) ** 2) * slack(x)) / slack(gap.along);
// Where the hands take the ropes, and where the strands are held apart,
// from where the wrestler goes through.
const hold = { top: 0.42, middle: 0.5, gap: 0.15 };

// `way` is 1 to go in facing away from the corner. Going out is the same
// steps backwards, facing the corner.
export function through(way, stance, side, scale, q, along) {
  const [deep, by, y, pitch, spine] = crossing(q);
  const turn = way * facing[way > 0 ? "enter" : "leave"](q)[0];
  const p = { ...stance, ...place(side, deep, along + way * by), y, pitch, spine, twist: 0, look: 0 };
  p.yaw = inward(side) - far(side) * turn;
  p.nod = -0.42 * parted(q);
  // Both hands are on the ropes: a raised knee does not tip the body back.
  p.brace = 1;
  const inside = side === (way > 0 ? 1 : 0) ? 0 : 1;
  legs.forEach((leg, k) => {
    const i = k ? 1 - inside : inside;
    const [ankle, by, up, kneeIn, kneeBy, kneeUp] = leg(q);
    // A wide wrestler stands wider. The steps between are the same.
    const wide = 1 + (scale.x - 1) * (1 - smooth(q, 0.1, 0.3));
    boot(p, side, scale, i, {
      deep: ankle,
      along: along + way * by * wide,
      height: up,
      toe:
        inward(side) - far(side) * way * (k ? ease(q, 0.42, 0.9, -0.3, 0.2) : ease(q, 0.08, 0.5, 0.3, 0.7)),
      shoe: (k ? 0.75 : 0.25) * smooth(up, 0, 0.5),
    });
    knee(p, side, scale, i, { deep: kneeIn, along: along + way * kneeBy, height: kneeUp });
  });
  const gap = { open: parted(q), along: along + way * hold.gap };
  const strand = (top, x) => ({
    deep: 0,
    along: x,
    height: ropes[top ? "top" : "middle"] + pull(top, x, gap),
  });
  const leaves = way < 0;
  const take = (i, top, by, elbow, w, from) =>
    grip(p, side, scale, i, strand(top, along + way * by), elbow, w, from);
  for (const i of [0, 1]) hang(p, i);
  // One hand holds the top rope throughout. The other lets go of it to turn,
  // then holds the middle rope down on the way under.
  const free = leaves ? [0.66, 0.86] : [0.5, 0.76];
  // Coming in, it lets go from outside instead of rolling over the rope.
  const outside = leaves ? undefined : -1;
  take(1 - inside, true, hold.top, [-0.5, -0.3 * way, -1], 1 - smooth(q, ...free), outside);
  take(inside, true, -hold.top, [-0.45, -0.35 * way, -1], 1 - smooth(q, 0, 0.22));
  take(inside, false, hold.middle, [0.35, -0.6 * way, 0.5], span(q, 0.3, 0.46, ...free));
  return p;
}

// The way from the tag to the ropes, turning back out of the lunge.
export function withdraw(stance, side, scale, since) {
  const at = (sec) => {
    const w = smooth(sec, 0.05, leave.start + 0.15);
    return {
      ...place(side, mix(tagSpot.deep, 0.74, w), mix(tagSpot.along, gate.out - 0.25, w)),
      yaw: far(side) * mix(tagSpot.turn, Math.PI / 4 + 1.25, w),
      y: 0.915,
      pitch: 0,
      spine: 0.18,
    };
  };
  const p = { ...stance, ...at(since) };
  footwork(p, at, since, scale, { spacing: 0.165, lead: 0.09, gait: { step: 0.24, swing: 0.89 } });
  return p;
}

// Hand over hand along the top rope, back to the corner.
export const back = (since) =>
  mix(gate.out, gate.spent, smooth(since, leave.start + leave.length + 0.2, 4.9));

// Seconds from the tag: the fresh partner is through in a second, and the tired
// one takes longer over it.
export const enter = { start: 0.03, length: 1 };
export const leave = { start: 0.6, length: 1.35 };

// What a partner on the apron goes by: the seconds since the tag, the clock
// their breathing runs on, and where the action is.
export const ringside = ([one, two], clock, since) => ({
  since,
  clock,
  target: { x: (one.x - two.x) / 2, z: (one.z - two.z) / 2 },
});

// Which ropes are held apart just now, in ring space, for the strands.
export function gaps(m, since, finale) {
  if (!m.tags || m.cage) return [];
  const list = [];
  const add = (way, side, along, q) => {
    if (q > 0 && q < 1) list.push({ side, along: along + way * hold.gap, open: parted(q) });
  };
  if (since != null)
    for (const side of [0, 1]) {
      add(1, side, gate.fresh, (since - enter.start) / enter.length);
      add(-1, side, gate.out, 1 - (since - leave.start) / leave.length);
    }
  if (finale) add(1, finale.side, gate.spent, (finale.s - finale.start) / finale.length);
  return list;
}
