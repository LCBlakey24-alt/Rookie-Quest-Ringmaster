// The hold that ends a submission match: a cross armbar. The winner takes the
// near wrist, steps a leg over the head, drops back beside the shoulder with
// both legs across the chest and stretches the arm out over the hips. The
// opponent bridges, pushes at the leg, then taps the canvas three times. After
// the bell the winner lets go, swings the legs clear and gets up.
//
// The result is already settled. This only draws it, from the match clock.
// Coordinates run from the opponent's feet to the head along +x, with +z on
// the side the winner works from, as in ringside-pins.mjs. Metres and seconds.
// The poses are our own keyframes for the game's fictional rigs.
import { Euler, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";
import { gripSurface } from "./ringside-hands.mjs";
import { mix, smooth, span, track } from "./ringside-slams.mjs";

const v = (x, y, z) => new Vector3(x, y, z);

// The booked bell is at 23.18. The hold comes off just after it.
const release = 23.24;

// Pelvis: [time, x, height, z, heading, pitch, spine, nod]. A heading of a
// quarter turn faces straight across the opponent, half a turn faces the feet.
const seat = [
  [21.2, 0.8, 0.8, 0.84, 1.57, 0.12, 0.42, 0.1],
  [21.38, 0.8, 0.62, 0.84, 1.57, 0, 0.5, 0.1],
  [21.5, 0.8, 0.42, 0.82, 1.57, -0.25, 0.5, 0.15],
  [21.62, 0.81, 0.2, 0.78, 1.57, -0.5, 0.46, 0.2],
  // Down on the seat, then in tight against the shoulder and back.
  [21.68, 0.81, 0.157, 0.76, 1.57, -0.55, 0.42, 0.2],
  [21.86, 0.81, 0.155, 0.6, 1.57, -0.66, 0.28, 0.3],
  [22.05, 0.81, 0.155, 0.5, 1.57, -0.92, 0.1, 0.42],
  [release, 0.81, 0.155, 0.5, 1.57, -0.92, 0.1, 0.42],
  // Slide out from under the arm with the knees drawn up, then rock forward
  // on to the boots.
  [23.5, 0.81, 0.155, 0.63, 1.57, -0.86, 0.36, 0.2],
  [23.64, 0.81, 0.155, 0.8, 1.57, -0.74, 0.5, 0.1],
  [23.8, 0.81, 0.157, 0.96, 1.57, -0.6, 0.62],
  [23.94, 0.81, 0.165, 1.02, 1.57, -0.42, 0.66],
  [24.08, 0.81, 0.25, 0.99, 1.57, -0.12, 0.62],
  [24.24, 0.81, 0.48, 0.9, 1.57, 0.36, 0.48, -0.1],
  [24.44, 0.8, 0.78, 0.8, 1.57, 0.24, 0.3, -0.1],
  [24.6, 0.8, 0.9, 0.75, 1.57, 0.06, 0.16],
];
// How each finish leaves the winner, before they drop into the hold.
const entries = {
  // Off the splash: up on to the knees beside the ribs, then round the arm.
  aerial: {
    from: [20.28, 20.46],
    root: [
      [20.28, -0.06, 0.45, 0.16, 0.3, 1.48, 0],
      [20.42, 0, 0.64, 0.34, 0.5, 1.16, 0.2],
      [20.6, 0.16, 0.7, 0.54, 0.86, 0.7, 0.36],
      [20.84, 0.5, 0.77, 0.76, 1.3, 0.3, 0.46],
      [21.06, 0.76, 0.81, 0.84, 1.55, 0.14, 0.44],
    ],
    boots: [
      [
        [20.28, -0.9, 0.3, 0.2, 1.4],
        [20.46, -0.62, 0.2, 0.56, 1.3],
        [20.64, -0.1, 0.09, 0.8, 0.3],
        [20.78, -0.04, 0.09, 0.8, 0.5],
        [20.93, 0.36, 0.2, 0.68, 0.2],
        [21.08, 0.63, 0.09, 0.56, 0],
      ],
      [
        [20.28, -0.76, 0.3, 0.66, 1.4],
        [20.5, -0.38, 0.22, 0.98, 1.1],
        [20.72, 0.3, 0.2, 1.14, 0.3],
        [20.86, 0.58, 0.09, 1.12, 0],
        [20.96, 0.62, 0.09, 1.1, 0.3],
        [21.08, 0.84, 0.17, 0.98, 0.2],
        [21.2, 0.98, 0.09, 0.82, 0],
      ],
    ],
  },
  other: { from: [20.98, 21.2], root: [], boots: [[], []] },
};
// Ankles: [time, x, height, z, angle of the sole]. The left boot starts by the
// ribs and ends across the chest, the right one goes round over the head.
const boots = [
  [
    [21.2, 0.63, 0.09, 0.54, 0],
    [21.38, 0.63, 0.09, 0.54, 0.1],
    [21.5, 0.63, 0.3, 0.36, -0.2],
    [21.6, 0.62, 0.42, 0.1, -0.6],
    [21.72, 0.61, 0.42, -0.06, -0.9],
    [21.88, 0.61, 0.34, -0.24, -1.1],
    [22.05, 0.61, 0.29, -0.36, -1.1],
    [release, 0.61, 0.29, -0.36, -1.1],
    [23.36, 0.59, 0.44, -0.22, -1],
    [23.5, 0.57, 0.47, -0.02, -0.9],
    [23.64, 0.57, 0.45, 0.22, -0.7],
    [23.8, 0.6, 0.27, 0.48, -0.4],
    [23.94, 0.64, 0.09, 0.61, 0],
  ],
  [
    [21.2, 0.98, 0.09, 0.82, 0],
    [21.3, 1.14, 0.22, 0.68, 0.2],
    [21.42, 1.32, 0.42, 0.36, -0.1],
    [21.54, 1.29, 0.5, 0.06, -0.5],
    [21.68, 1.12, 0.42, -0.1, -0.8],
    [21.86, 1.02, 0.33, -0.25, -1.1],
    [22.05, 1, 0.27, -0.36, -1.1],
    [release, 1, 0.27, -0.36, -1.1],
    [23.38, 1.04, 0.45, -0.22, -1],
    [23.52, 1.07, 0.49, -0.02, -0.9],
    [23.68, 1.06, 0.45, 0.24, -0.7],
    [23.84, 1.01, 0.25, 0.51, -0.4],
    [23.98, 0.97, 0.09, 0.63, 0],
  ],
];
const curves = Object.fromEntries(
  Object.entries(entries).map(([move, { from, root, boots: way }]) => [
    move,
    {
      from,
      root: track([...root, ...seat]),
      boots: way.map((rows, i) => track([...rows, ...boots[i].filter(([at]) => !(at <= rows.at(-1)?.[0]))])),
    },
  ]),
);
// Which way the held arm points from the shoulder: straight up as it is
// lifted, then out along the winner's body.
const arm = track([
  [21.1, -0.1, 0.8, 0.6],
  [21.35, 0, 0.97, 0.26],
  [21.6, 0, 0.85, 0.5],
  [21.86, 0, 0.78, 0.63],
  [22.05, 0, 0.73, 0.68],
]);
// The free hand pushes at the boot from outside, then taps the canvas between
// the boots. Once the hold is off it comes over the top to the sore arm.
const free = track([
  [21.3, 0.44, 0.07, -0.36],
  [21.78, 0.52, 0.2, -0.46],
  [21.98, 0.54, 0.34, -0.45],
  [22.12, 0.54, 0.34, -0.45],
  [22.28, 0.7, 0.26, -0.62],
  [22.42, 0.81, 0.066, -0.69],
  [23.2, 0.81, 0.066, -0.69],
  [23.6, 0.72, 0.34, -0.5],
  [23.86, 0.62, 0.5, -0.16],
  [24.1, 0.66, 0.49, 0.06],
]);

const strikes = (t, taps) => taps.reduce((n, at) => Math.max(n, 1 - Math.abs(t - at) / 0.105), 0);
// Two bridges, with the arm hauled back in answer to each.
const bridge = (t) => span(t, 21.92, 22.02, 22.08, 22.2) + 0.8 * span(t, 22.18, 22.28, 22.32, 22.42);
const haul = (t) => span(t, 22.06, 22.14, 22.18, 22.26) + span(t, 22.26, 22.36, 22.86, 23.1);

export const submits = (m, M) => !M.decision(m) && !M.pin(m);

export function fitSubmission(poses, rigs, frame, m, M, body) {
  const { beat, t } = frame;
  if (beat || !submits(m, M)) return;
  const lead = m.winner;
  const { from, root, boots: ankles } = curves[m.move] ?? curves.other;
  if (t < from[0]) return;
  const sign = lead ? -1 : 1;
  const world = (x, y, z) => v(sign * x, y, sign * z);
  const top = poses[lead],
    back = poses[1 - lead];
  const { scale } = rigs[lead],
    lower = rigs[1 - lead].scale;
  const { taps } = M,
    hits = strikes(t, taps);
  const pull = haul(t),
    arch = bridge(t);
  // The hold sits round the opponent's own shoulder, whatever the two builds.
  const under = body(back, rigs[1 - lead], 1 - lead);
  const shift = sign * under.shoulders[0].x - 0.83;

  const wrist = hurt(back, rigs[1 - lead], 1 - lead);
  const hold = smooth(t, ...from) * (1 - smooth(t, 24.5, 24.76));
  if (!hold) return;
  attack();

  function attack() {
    const [x, y, z, yaw, pitch, spine, nod = 0] = root(t);
    const goal = { x: x + shift, z, yaw, pitch: pitch - 0.07 * pull, spine: spine - 0.05 * pull };
    // A seated pelvis rests on the canvas at any height.
    goal.y = mix(y / scale.y, y, smooth(y, 0.3, 0.6));
    for (const k in goal) top[k] = mix(top[k], goal[k], hold);
    top.twist = mix(top.twist, 0, hold);
    top.nod = mix(top.nod, nod, hold);
    top.look = mix(top.look, 0.12 * Math.sin(2.3 * t), hold);
    const actor = body(top, rigs[lead], lead);
    // Poles are given in the ring. The solver reads them in the pelvis' frame.
    const untilt = new Quaternion().setFromEuler(new Euler(-top.pitch, 0, 0));
    const pole = (limb, d, w) => limb.lerp(actor.local(d).applyQuaternion(untilt).normalize(), w);
    const over = span(t, 21.22, 21.56, 24.04, 24.4);
    // The legs ride on the chest, as deep as it is and as it heaves.
    const lift = 0.45 * (lower.x - 1) + 0.05 * arch;
    for (const i of [0, 1]) {
      const [fx, fy, fz, sole] = ankles[i](t);
      actor.reach(top.feet[i], world(fx + shift, fy + lift * smooth(fy, 0.18, 0.3), fz), hold);
      top.shoe[i] = mix(top.shoe[i], sole - top.pitch, hold);
      top.toe[i] *= 1 - hold;
      const c = Math.cos(top.yaw),
        n = Math.sin(top.yaw),
        out = (i ? -1 : 1) * mix(0.3, 0.12, over),
        ahead = mix(1, 0.15, over);
      // Forward, or up once the legs are across, and a little to the outside.
      // Facing across, the winner's left is towards the opponent's feet.
      pole(top.knees[i], world(c * ahead - n * out, mix(0.05, 1, over), -n * ahead - c * out), hold);
    }
    // Both hands round the wrist, thumbs up, elbows in against the ribs.
    const victim = body(back, rigs[1 - lead], 1 - lead);
    const take = span(t, 21.03, 21.24, release - 0.02, release + 0.2);
    const along = wrist.clone().sub(victim.shoulders[0]).normalize();
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      const centre = wrist.clone().addScaledVector(along, i ? -0.015 : -0.105);
      const inward = actor.shoulders[i].clone().sub(centre);
      inward.addScaledVector(along, -0.6 * inward.dot(along)).normalize();
      gripSurface(actor, i, centre.clone().addScaledVector(inward, 0.1), centre, 0.036, take);
      top.elbows[i].lerp(v(d, -0.35, -0.12), take);
      top.curl[i] = mix(top.curl[i], 0.72, take);
      top.tension[i] = mix(top.tension[i], 0.5 + 0.4 * pull, take);
      // Both hands push off the canvas on the way up.
      const push = span(t, 23.6, 23.86, 23.96, 24.4);
      actor.reach(top.hands[i], world(0.81 + shift - d * 0.36, 0.08, 1.12), push);
      if (push) {
        top.elbows[i].lerp(v(d * 0.7, 0.1, -0.7), push);
        // The palm peels off the canvas instead of snapping away from it.
        (top.posting ??= [0, 0])[i] = span(t, 23.6, 23.86, 24.3, 24.4);
      }
      const rest = hold * (1 - take) * (1 - push) * smooth(t, release, release + 0.3);
      top.hands[i].lerp(v(d * 0.3, 0.12, 0.34), rest);
      top.curl[i] = mix(top.curl[i], 0.3, rest);
    }
    top.exertion = Math.max(top.exertion ?? 0, hold * (0.35 + 0.5 * pull));
  }

  // The wrestler in the hold. It hurts most between the bridges and the tap.
  function hurt(p, rig, side) {
    const w = smooth(t, 21.05, 21.35),
      loose = smooth(t, release + 0.14, release + 0.66);
    const fight = span(t, 21.5, 21.8, 22.86, 23.4);
    // The hips come up, the shoulders stay pinned under the legs.
    p.y += (0.075 * arch) / rig.scale.y;
    p.pitch -= 0.14 * arch;
    p.nod += 0.16 * fight - 0.1 * arch;
    p.look = mix(p.look, 0.36 * Math.sin(7.5 * t) * (1 - 0.5 * hits), fight);
    const actor = body(p, rig, side);
    // The near arm is the winner's.
    const [ax, ay, az] = arm(t);
    const line = world(ax, ay, az).normalize();
    const full = actor.arms[0] / actor.local(line).length();
    const drawn = actor.shoulders[0].clone().addScaledVector(line, 0.992 * full);
    const held = smooth(t, 21.02, 21.28) * (1 - loose);
    const chest = actor.origin.clone().add(world(0.3, 0.25, 0.02));
    actor.reach(p.hands[0], chest, loose);
    actor.reach(p.hands[0], drawn, held);
    p.elbows[0].lerp(v(0.55, -0.4, -0.75), w);
    p.curl[0] = mix(p.curl[0], mix(0.75, 0.3, loose), w);
    // The other hand pushes at the leg, taps, then holds the sore elbow.
    const [hx, hy, hz] = free(t);
    const beatHand = t > taps[0] ? 0.17 * (1 - hits) * (1 - smooth(t, 22.9, 23.1)) : 0;
    actor.reach(p.hands[1], world(hx + shift, hy + beatHand, hz), smooth(t, 21.3, 21.6));
    // Straight up off the canvas, square to all this arm does.
    p.elbows[1].lerp(v(0, 0.2, 1), w);
    p.curl[1] = mix(p.curl[1], mix(0.35, 0.05, smooth(t, 22.2, 22.4)), w);
    // The far heel digs in to bridge. The near leg kicks out.
    const dig = span(t, 21.3, 21.7, 22.95, 23.7);
    const kick = fight * Math.max(0, Math.sin(8.5 * (t - 21.5)));
    actor.reach(p.feet[1], world(-0.14, 0.088, -0.18), dig);
    p.shoe[1] = mix(p.shoe[1], -p.pitch, dig);
    p.feet[0].z += 0.2 * kick;
    p.feet[0].y += 0.12 * kick;
    p.knees[0].lerp(v(0.2, 0, 1), fight);
    p.knees[1].lerp(v(-0.12, 0, 1), dig);
    p.exertion = Math.max(p.exertion ?? 0, fight * (0.6 + 0.4 * arch));
    return drawn;
  }
}
