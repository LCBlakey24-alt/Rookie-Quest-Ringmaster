// The chokeslam, timed from the mat cue in seconds. The attacker takes the
// throat at arm's length and shows it off, steps in beside the opponent with a
// hand on the hip, dips with them, stands up under the straight arm and drives
// them down past the front boot. Landing, sound and recovery are the booked
// ones. The poses are our own keyframes for the game's fictional rigs.
//
// Every pose is a function of the clock alone, like the other slams.
import { Vector3 } from "../vendor/three/three.module.min.js";
import {
  flip,
  looseLegs,
  names,
  pieces,
  plantBoots,
  smooth,
  span,
  track,
  turnBack,
  view,
} from "./ringside-slams.mjs";
import { throws } from "./ringside-throws.mjs";
import { soleDepth } from "./ringside-boots.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
// The keyframes start this long before the cue. From `live` on they run in
// real seconds. Only the walk in and the hold at the throat stretch.
const reach = 5.33,
  live = -2.45;
export const chokeClock = ({ length, landing }, u) => {
  const s = (u - landing) * length;
  return s < live ? live + ((s - live) * (reach + live)) / (landing * length + live) : s;
};
// Which hand takes the throat. The opponent is carried on that side.
export const mirrored = (beat) => !!beat.offense;

// Pair space as in the slams: X from the attacker's corner to the opponent,
// Z to the attacker's right.
// Roots: [time, X, Z, pelvis height, heading, pitch, spine, twist, nod, look].
// Boots: [lift, land, X, Z, heading, left, forward, ankle height, sole angle].
// Loose limbs and hands: [time, x, y, z] in the tilted pelvis frame.

// The attacker works this far to the left of the opponent's line, so the
// falling legs pass outside the front boot.
export const lane = { lead: -0.28, receiver: 0.34 };
export const stand = { x: -0.155, width: 0.285, stagger: 0.063 };
// Heels up with the toes still on the same spot.
const tiptoe = { out: 0.015, ahead: 0.025, ankle: soleDepth + 0.062, angle: 0.24 };
const top = 1.46;
const crest = -0.43;
const lead = {
  root: track([
    [-5.33, -0.94, 0, 0.92, 0, 0, 0.11, -0.15],
    [-4.7, -0.74, -0.01, 0.905, 0, 0, 0.14, -0.15],
    [-4.25, -0.6, -0.03, 0.895, 0.04, 0.02, 0.14, -0.2],
    [-3.95, -0.58, -0.04, 0.885, 0, 0.02, 0.12, -0.34],
    [-3.66, -0.5, -0.05, 0.88, 0.2, 0.09, 0.16, 0.22],
    [-3.35, -0.52, -0.05, 0.9, 0.2, 0.04, 0.08, 0.2],
    [-2.9, -0.53, -0.05, 0.915, 0.16, 0, 0.02, 0.16],
    [-2.45, -0.52, -0.06, 0.905, 0.14, 0.02, 0.06, 0.12],
    [-2.05, -0.38, -0.18, 0.87, 0.06, 0.08, 0.14, 0.05],
    [-1.75, -0.3, lane.lead, 0.8, 0, 0.12, 0.2],
    [-1.46, -0.32, lane.lead, 0.66, 0, 0.2, 0.24],
    [-1.18, -0.24, lane.lead, 0.82, -0.04, 0.08, 0.14],
    [-0.94, -0.17, lane.lead, 0.975, 0.02, 0.01, 0.03, 0.06],
    [-0.72, -0.15, lane.lead, 1.025, 0.05, 0, 0, 0.08],
    [-0.44, -0.15, lane.lead, 1.01, 0.02, 0.02, 0.02, 0.04],
    [-0.28, -0.17, lane.lead, 0.9, -0.1, 0.12, 0.16, 0],
    [-0.12, -0.27, lane.lead, 0.74, -0.04, 0.24, 0.42, 0.06],
    [0, -0.33, lane.lead, 0.6, 0, 0.2, 0.54, 0.08],
    [0.12, -0.34, lane.lead, 0.572, 0, 0.18, 0.55, 0.08],
    [0.5, -0.36, lane.lead, 0.6, 0, 0.06, 0.5],
  ]),
  boots: [
    [
      [-9, -9, -0.94, 0, 0, 0.175, 0.158],
      [-5.12, -4.8, -0.66, -0.01, 0, 0.19, 0.16],
      [-4.4, -4.1, -0.6, -0.03, 0.05, 0.2, 0.02],
      [-2.42, -2.08, stand.x, lane.lead, 0, stand.width, stand.stagger],
      // Up on the toes at the top of the lift.
      [
        -1.12,
        -0.84,
        stand.x,
        lane.lead,
        0,
        stand.width + tiptoe.out,
        stand.stagger + tiptoe.ahead,
        tiptoe.ankle,
        tiptoe.angle,
        0,
      ],
      [-0.44, -0.24, stand.x, lane.lead, 0, stand.width, stand.stagger, soleDepth, 0, 0],
    ],
    [
      [-9, -9, -0.94, 0, 0, -0.175, -0.158],
      [-4.78, -4.46, -0.62, -0.02, 0, -0.19, -0.14],
      [-3.92, -3.62, -0.5, -0.04, 0.1, -0.19, 0.12],
      [-2.02, -1.72, stand.x, lane.lead, 0, -stand.width, -stand.stagger],
      [
        -1.12,
        -0.84,
        stand.x,
        lane.lead,
        0,
        -stand.width - tiptoe.out,
        tiptoe.ahead - stand.stagger,
        tiptoe.ankle,
        tiptoe.angle,
        0,
      ],
      [-0.44, -0.24, stand.x, lane.lead, 0, -stand.width, -stand.stagger, soleDepth, 0, 0],
    ],
  ],
  // The free arm goes up to the crowd while the other holds on.
  hands: [
    track([
      [-5.33, 0.185, 0.38, 0.44],
      [-3.9, 0.24, 0.36, 0.36],
      [-3.5, 0.34, 0.24, 0.16],
      [-3.1, 0.5, 0.86, 0.06],
      [-2.7, 0.5, 0.9, 0.04],
      [-2.3, 0.42, 0.42, 0.3],
      [-1.9, 0.28, 0.14, 0.44],
      [-0.3, 0.3, 0.2, 0.4],
      [0, 0.46, 0.06, 0.4],
      [0.5, 0.48, 0.08, 0.38],
    ]),
    track([
      [-5.33, -0.186, 0.45, 0.32],
      [-4.2, -0.24, 0.42, 0.24],
      [-3.93, -0.36, 0.36, 0.06],
      [-3.72, -0.22, 0.52, 0.42],
      [-0.3, -0.1, 0.6, 0.5],
      [-0.1, -0.14, 0.12, 0.62],
      [0, -0.2, -0.06, 0.6],
      [0.5, -0.24, -0.04, 0.6],
    ]),
  ],
};
const receiver = {
  root: pieces([
    [-5.33, 0.94, 0, 0.92, 0, 0, 0.11, -0.15],
    [-4.7, 0.62, 0, 0.905, 0, 0.02, 0.16, -0.15],
    [-4.2, 0.4, 0, 0.9, 0, 0.02, 0.16, -0.1],
    [-3.9, 0.35, 0, 0.9, 0, 0.02, 0.14, -0.05],
    [-3.68, 0.32, 0, 0.905, 0, -0.02, 0.06, 0, -0.06],
    [-3.45, 0.32, 0, 0.93, 0, -0.06, -0.06, 0, -0.2],
    [-3.1, 0.29, 0, 0.93, 0.03, -0.05, -0.02, 0.05, -0.16],
    [-2.7, 0.29, 0, 0.92, -0.02, -0.05, 0, -0.05, -0.14],
    [-2.2, 0.32, 0, 0.9, 0, -0.01, 0.04, 0, -0.1],
    [-1.78, 0.36, 0, 0.86, 0, 0.05, 0.14, 0, -0.08],
    [-1.46, 0.36, 0.02, 0.73, 0, 0.14, 0.2, 0, -0.1],
    [-1.24, 0.29, 0.03, 0.88, 0, 0, 0.1, 0, -0.14],
    [-1.04, 0.19, 0.05, 1.2, 0, -0.14, 0, 0, -0.12],
    [-0.85, 0.14, 0.09, 1.4, 0, -0.24, -0.04, 0, -0.08],
    [-0.68, 0.12, 0.13, 1.45, 0, -0.31, -0.04, 0, -0.06],
    [-0.43, 0.13, 0.18, top, 0, -0.42, -0.04, 0, 0],
    [-0.28, 0.24, 0.24, 1.25, 0, -0.86, 0, 0, 0.1],
    [-0.12, 0.44, 0.31, 0.64, 0, -1.36, 0.02, 0, 0.2],
    [0, 0.547, lane.receiver, 0.149, 0, -Math.PI / 2, 0, 0, 0.24],
  ]),
  boots: [
    [
      [-9, -9, 0.94, 0, 0, 0.175, 0.158],
      [-5.2, -4.88, 0.68, 0, 0, 0.18, 0.14],
      [-4.5, -4.2, 0.4, 0, 0, 0.2, 0.1],
      [-3.6, -3.36, 0.38, 0, 0, 0.21, -0.02],
      [-2.2, -1.95, 0.35, 0, 0, 0.21, 0.02],
      [-1.32, -1.16, 0.35, 0, 0, 0.2, -0.02, 0.2, 0.7, 0],
    ],
    [
      [-9, -9, 0.94, 0, 0, -0.175, -0.158],
      [-4.88, -4.56, 0.5, 0, 0, -0.19, -0.1],
      [-4.14, -3.88, 0.34, 0, 0, -0.2, -0.06],
      [-1.85, -1.62, 0.36, 0, 0, -0.2, 0.02],
      [-1.32, -1.16, 0.35, 0, 0, -0.2, -0.02, 0.2, 0.7, 0],
    ],
  ],
  // The heels kick up behind on the way and swing through long and together.
  loose: [1, -1].map((d) =>
    track([
      [-1.3, 0, d * 0.17, -0.88, -0.02, 0.5, d * 0.2, 0, 1],
      [-1.14, 1, d * 0.15, -0.87, -0.1, 0.6, d * 0.2, 0, 1],
      [-0.95, 1, d * 0.11, -0.77, -0.32 - 0.05 * d, 0.6, d * 0.14, 0, 1],
      [-0.7, 1, d * 0.09, -0.74, -0.44 - 0.05 * d, 0.6, d * 0.1, 0, 1],
      [-0.43, 1, d * 0.08, -0.8, -0.36, 0.5, d * 0.1, 0.1, 1],
      [-0.22, 1, d * 0.07, -0.86, -0.16, 0.3, d * 0.1, 0.1, 1],
      [0, 1, d * 0.07, -0.89, -0.06, 0.1, d * 0.14, 0.05, 1],
    ]),
  ),
  hands: [1, -1].map((d) =>
    track([
      [-5.33, d * 0.185, d > 0 ? 0.38 : 0.45, d > 0 ? 0.44 : 0.32],
      [-3.9, d * 0.22, 0.34, 0.36],
      [-3.6, d * 0.3, 0.42, 0.34],
      [-0.4, d * 0.34, 0.3, 0.3],
      [-0.1, d * 0.56, 0.2, 0.06],
      [0, d * 0.6, 0.17, 0],
    ]),
  ),
};

// Mirrored or not, both come in with the left foot forward, as in every other
// exchange. Only the hold itself changes sides.
for (const role of [lead, receiver])
  role.mirrored = role.boots.map((rows) =>
    rows.map((row, k) => row.map((q, i) => (k < 2 && i === 6 ? -q : q))),
  );

export function chokePose(p, beat, leading, u, scale) {
  const t = chokeClock(beat, u);
  const role = leading ? lead : receiver;
  const sign = leading ? 1 : -1;
  const [x, z, ...rest] = role.root(t);
  names.forEach((name, i) => (p[name] = rest[i] ?? 0));
  p.x = sign * x;
  p.z = sign * z;
  const { drop } = throws.chokeslam;
  if (!leading && t > -drop && t < 0) {
    // Driven down, not dropped: it leaves the top already moving.
    const r = 1 + t / drop;
    p.y = top + (0.149 - top) * r * (0.16 + 0.84 * r);
  }
  plantBoots(p, mirrored(beat) ? role.mirrored : role.boots, t, sign, scale);
  if (!leading) {
    looseLegs(p, role.loose, t);
    // Falling, the elbows already point out and back, ready for the slap.
    for (const i of [0, 1]) p.elbows[i].lerp(v(i ? -0.7 : 0.7, 0.15, -0.7), span(t, -0.5, -0.3, 0, 0.1));
  } else {
    // Knees out over the boots in the dip and again on the drive.
    const bent = span(t, -1.8, -1.46, -1.2, -0.95) + smooth(t, -0.3, 0);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      // The front knee stays in, clear of the legs coming down beside it.
      p.knees[i].x += d * (i ? 0.1 : 0.4) * bent;
      p.toe[i] += d * 0.21 * smooth(t, -2, -1.6);
    }
  }
  const base = turnBack(p);
  const take = smooth(t, -5.33, -5);
  for (const i of [0, 1]) {
    p.hands[i].lerp(v(...role.hands[i](t)).applyQuaternion(base), take);
    if (leading) {
      // An open hand for the throat until the grip closes it, open again on
      // the mat, and one for the crowd.
      const open = i ? span(t, -4, -3.8, 0.1, 0.4) : span(t, -3.4, -3.1, -2.6, -2.2);
      p.curl[i] += (0.08 - p.curl[i]) * open;
      // The arms strain through the dip, the lift and the drive.
      p.tension[i] = Math.max((i ? 0.6 : 0) * span(t, -3.8, -3.5, 0, 0.3), span(t, -2.1, -1.75, 0, 0.4));
    }
  }
  return mirrored(beat) ? flip(p) : p;
}

// How firmly the hold keeps the pair where the keyframes put them, and how
// much of the booked recovery is on screen.
export const chokeHold = (beat, u) => span(chokeClock(beat, u), -4, -3.7, 0.4, 0.9);
export const chokeSettle = (beat, leading, u) => {
  const t = chokeClock(beat, u);
  return leading ? smooth(t, 0.02, 0.5) : smooth(t, -0.06, 0.02);
};
// The recovery starts from where the drive left them and closes back on to the
// pair's own line as they get up.
export function chokeLine(beat, leading, r, root) {
  const away = 1 - smooth(r, 0.72, 0.93);
  root.z += (mirrored(beat) ? -1 : 1) * (leading ? lane.lead : -lane.receiver) * away;
}

// Where the wrist goes: just in front of the throat, under the chin.
const collarOf = (b, B) => b.neck.clone().addScaledVector(B.spine, -0.03).addScaledVector(B.front, 0.12);

export function chokeContact(a, b, beat, u) {
  const t = chokeClock(beat, u);
  const flipped = mirrored(beat);
  const A = view(a, flipped),
    B = view(b, flipped);
  // As high as this attacker's own shoulder and arm go, straight up. The
  // difference fades with the height itself, so the fall stays one clean drop.
  const peak =
    (1.01 + a.shoulderRest) * a.scale.y +
    Math.sqrt((0.98 * a.arms[1] * a.scale.y) ** 2 - 0.3 ** 2) -
    0.57 * b.scale.y;
  const high = t < crest ? smooth(t, -1.3, -0.8) : t < 0 ? Math.max(0, (b.p.y - 0.149) / (top - 0.149)) : 0;
  if (high) b.move(v(0, (peak - top * b.scale.y) * Math.min(1, high), 0));
  // A shorter arm pulls them in instead of stopping short of the throat.
  const close = span(t, -3.8, -3.55, -1.9, -1.5);
  if (close) {
    const gap = collarOf(b, B).sub(A.shoulder(1));
    const short = 1 - (0.97 * a.arms[1]) / a.local(gap).length();
    const over = 0.5 * (short + Math.hypot(short, 0.02));
    b.move(gap.setY(0).multiplyScalar(-close * over));
  }
  // Palm against the throat, the arm almost straight throughout.
  const throat = span(t, -3.8, -3.62, -0.32, -0.08);
  // The throat lies below the wrist, so the hand bends back to face it.
  const collar = b.neck.clone().addScaledVector(B.spine, -0.13);
  const hold = collarOf(b, B);
  if (throat) {
    const centre = collar;
    A.grip(1, hold, centre, 0.105, throat);
    A.elbow(1, [-1, -0.35, 0.1], throat);
    A.curl(1, 0.42, throat);
  }
  // The other hand takes the near hip and pushes up from below.
  const hip = span(t, -2, -1.72, -0.4, -0.22);
  if (hip) {
    const centre = b.origin.clone().lerp(b.waist, 0.3);
    const hold = centre
      .clone()
      .addScaledVector(B.across, -0.24 * b.scale.x)
      .addScaledVector(B.front, 0.02);
    A.grip(0, hold, centre, 0.17, hip);
    A.elbow(0, [1, -0.5, 0], hip);
    A.curl(0, 0.4, hip);
  }
  // The opponent grabs the wrist, then pushes off the shoulder for the lift.
  // That arm is as good as straight, so the forearm lies on its line.
  const arm = hold.clone().sub(A.shoulder(1));
  const full = Math.min(1, (0.985 * a.arms[1]) / a.local(arm).length());
  const forearm = (along) =>
    A.shoulder(1)
      .clone()
      .addScaledVector(arm, full * (1 - along));
  const pull = span(t, -3.5, -3.28, -0.54, -0.3);
  const push = span(t, -1.32, -1.04, -0.5, -0.28);
  for (const i of [0, 1]) {
    const w = i ? pull * (1 - smooth(t, -1.32, -1.04)) : pull;
    if (!w) continue;
    const centre = forearm(i ? 0.2 : 0.09);
    const side = B.across.clone().multiplyScalar(i ? -0.06 : 0.06);
    B.grip(i, centre.clone().add(side), centre, 0.045, w);
    B.elbow(i, [i ? -1 : 1, -0.45, -0.35], w);
    B.curl(i, 0.72, w);
  }
  if (push) {
    const centre = A.shoulder(1).clone().addScaledVector(A.across, 0.02);
    B.grip(1, centre.clone().addScaledVector(A.spine, 0.12), centre, 0.09, push);
    B.elbow(1, [-1, 0.1, -0.3], push);
    B.curl(1, 0.35, push);
  }
}
