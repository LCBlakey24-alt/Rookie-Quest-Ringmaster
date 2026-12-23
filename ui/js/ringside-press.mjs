// The overhead slam that ends a power finish. The winner scoops the opponent
// across the chest, presses them overhead, turns a quarter circle on the spot
// and lets them roll off the palms on to their back. The fall ends on the same
// cue and in the same place as before, with the winner already at the side the
// cover is made from.
import { Matrix4, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";
import { gripSurface } from "./ringside-hands.mjs";
import { mix, plantBoots, smooth, span, track } from "./ringside-slams.mjs";

const up = new Vector3(0, 1, 0);
const v = (x, y, z) => new Vector3(x, y, z);
const quarter = Math.PI / 2;
// Seconds on the finish clock.
const release = 19.62,
  impact = 20.25;
const rest = 0.142;

// Pair space, as in ringside-slams.mjs: X runs from the winner's corner towards
// the opponent and Z to the winner's right. A heading turns to the left.
// [time, X, Z, pelvis height, heading, pitch, spine, twist, nod]
const lifter = track([
  [16.61, -0.5, 0, 0.92, 0, 0, 0.14],
  [17.0, -0.33, 0, 0.86, 0, 0.03, 0.26],
  [17.3, -0.24, 0, 0.74, 0, 0.04, 0.26, 0, -0.1],
  [17.48, -0.22, 0, 0.71, 0, 0.04, 0.24, 0, -0.1],
  [17.62, -0.21, 0, 0.8, 0, 0.0, 0.12, 0, -0.05],
  [17.76, -0.2, 0, 0.91, 0, -0.06, 0],
  [17.95, -0.17, 0.01, 0.93, 0.06, -0.09, -0.06],
  [18.1, -0.12, 0.04, 0.9, 0.18, -0.08, -0.05],
  [18.24, -0.06, 0.09, 0.9, 0.34, -0.05, 0],
  [18.46, 0.05, 0.23, 0.95, 0.68, -0.01, 0.02],
  [18.8, 0.18, 0.43, 0.945, 1.16, 0, 0.03],
  [19.12, 0.27, 0.6, 0.945, 1.5, 0, 0.03],
  [19.28, 0.29, 0.64, 0.93, quarter, 0, 0.03],
  [19.45, 0.3, 0.65, 0.87, quarter, -0.03, 0],
  [release, 0.3, 0.67, 0.95, quarter, 0, 0.04],
  [19.86, 0.31, 0.7, 0.935, quarter, -0.03, 0.03],
  [19.97, 0.32, 0.7, 0.91, quarter, 0.01, 0.1],
  [20.08, 0.35, 0.67, 0.87, quarter, 0.1, 0.32],
  [impact, 0.4, 0.66, 0.78, quarter, 0.18, 0.4],
]);
// Where the feet stand and when each one steps, in the rows plantBoots takes.
const stood = [1, -1].map((d) => [[-9, -9, 0.27, 0, 0, d * 0.2, d * 0.09]]);
const boots = [
  [
    [-9, -9, -0.24, 0, 0, 0.24, 0.1],
    [18.02, 18.26, 0.02, 0.15, 0.62, 0.23, 0.04],
    [18.52, 18.76, 0.23, 0.5, 1.35, 0.23, 0.04],
    [19.0, 19.2, 0.3, 0.64, quarter, 0.24, 0.08],
  ],
  [
    [-9, -9, -0.24, 0, 0, -0.24, -0.1],
    [18.27, 18.51, 0.13, 0.33, 1.0, -0.23, -0.05],
    [18.77, 18.99, 0.29, 0.62, 1.52, -0.24, -0.06],
    [19.2, 19.21, 0.29, 0.62, 1.52, -0.24, -0.06],
  ],
];
// The opponent, from the winner's pelvis:
// [time, forward, left, height, tilt across the chest, roll on to the front]
// They tip over the winner's right hand, so the breastbone stays put and the
// hips swing across. The first two columns and the height are where the
// breastbone is. They hang chest to chest, then roll face down on the way up,
// which has to go round the winner's own face.
const breast = 0.37;
const carried = track([
  [16.61, 1.1, 0, 1.29, 0, 0],
  [17.0, 0.72, -0.04, 1.29, 0, 0],
  [17.3, 0.59, -0.13, 1.29, 0, 0],
  [17.52, 0.52, -0.17, 1.31, 0, 0],
  [17.63, 0.52, -0.18, 1.41, 0.1, 0],
  [17.76, 0.51, -0.18, 1.48, 0.5, 0],
  [17.95, 0.45, -0.18, 1.48, 1.28, 0.1],
  [18.1, 0.39, -0.18, 1.48, quarter, 0.35],
  [18.24, 0.38, -0.18, 1.7, quarter, 0.85],
  [18.4, 0.22, -0.18, 2.02, quarter, 1.38],
  [18.56, 0.0, -0.18, 2.15, quarter, quarter],
  [18.8, -0.03, -0.18, 2.17, quarter, quarter],
  [19.3, -0.03, -0.18, 2.17, quarter, quarter],
  [19.45, 0.02, -0.18, 2.1, quarter, quarter],
  [release, 0.28, -0.18, 2.17, quarter, quarter],
]);
// Once let go they roll the other way, so the back turns down.
const rolling = track([
  [release - 0.1, quarter],
  [release, 1.45],
  [19.78, 0.72],
  [19.96, -0.45],
  [20.12, -1.34],
  [20.21, -quarter],
]);
// Their limbs in their own upright frame: x to their left, z to the front.
// The arms go over the winner's shoulder on the way up, then they flail.
const limbs = {
  hands: [1, -1].map((d) =>
    track([
      [17.2, d * 0.28, 0.42, 0.3],
      [17.6, d > 0 ? 0.24 : -0.3, 0.62, 0.3],
      [18.05, d > 0 ? 0.2 : -0.36, 0.72, 0.3],
      [18.5, d * 0.4, 0.58, 0.32],
      [release, d * 0.44, 0.5, 0.34],
      [19.95, d * 0.5, 0.42, 0.2],
    ]),
  ),
  feet: [1, -1].map((d) =>
    track([
      [17.44, d * 0.17, -0.84, 0.02],
      [17.6, d * 0.14, -0.8 + d * 0.02, 0.05 + d * 0.06],
      [18.1, d * 0.11, -0.84, 0.1 + d * 0.1],
      [18.6, d * 0.13, -0.86, 0.06 - d * 0.07],
      [release, d * 0.13, -0.87, 0.04 + d * 0.05],
      [20.0, d * 0.15, -0.88, 0.02],
    ]),
  ),
};

export const pressHold = (t) => span(t, 17.15, 17.5, release, 19.8);
const active = (t) => t > 16.6 && t < impact;

function row(t) {
  const [x, z, y, yaw, pitch = 0, spine = 0, twist = 0, nod = 0] = lifter(t);
  return { x, z, y, yaw, pitch, spine, twist, nod };
}
const ahead = ({ x, z, yaw }, forward, left) => [
  x + Math.cos(yaw) * forward - Math.sin(yaw) * left,
  z - Math.sin(yaw) * forward - Math.cos(yaw) * left,
];

// Turn of the whole body, the pitch it is posed at, and its place in the ring.
function opponent(t) {
  const at = Math.min(t, release);
  const [forward, left, height, tilt, roll] = carried(at);
  const host = row(at);
  let [x, z] = ahead(host, forward, left + breast * Math.sin(tilt));
  let y = height - breast * Math.cos(tilt);
  let turn = roll;
  if (t > release - 0.1) [turn] = rolling(t);
  if (t > release) {
    // A free fall to the booked cue, drifting to where the cover expects them.
    const r = Math.min(1, (t - release) / (impact - release));
    y = mix(height, rest, r * r);
    x = mix(x, 0.33, r);
    z = mix(z, 0, r);
  }
  // Laid out, the body is posed on its back and turned from there.
  const pitch = -tilt;
  const q = new Quaternion()
    .setFromAxisAngle(up, host.yaw * smooth(tilt, 0, 1.2))
    .multiply(new Quaternion().setFromAxisAngle(v(0, 0, 1), -tilt))
    .multiply(new Quaternion().setFromAxisAngle(up, turn))
    .multiply(new Quaternion().setFromAxisAngle(v(1, 0, 0), -pitch));
  return { x, z, y, pitch, q };
}

// Everything the finish needs from the winner or the loser at this time, laid
// over the ordinary track. Runs before the limbs are turned with the pelvis.
export function pressPose(p, leads, t, scale) {
  if (!active(t)) return;
  const w = span(t, 16.62, 17.0, impact - 0.001, impact);
  if (leads) {
    const q = row(t);
    for (const key of Object.keys(q)) p[key] = mix(p[key], q[key], w);
    return;
  }
  const q = opponent(t);
  p.x = mix(p.x, -q.x, w);
  p.z = mix(p.z, -q.z, w);
  p.y = mix(p.y, q.y, w);
  p.pitch = q.pitch;
  p.spine = mix(p.spine, -0.06, span(t, 17.4, 17.9, 19.7, impact));
  // The turn is a rotation of the finished body, outside its build's scale.
  const s = new Matrix4().makeScale(scale.x, scale.y, 1);
  const turn = new Matrix4().makeRotationFromQuaternion(q.q);
  p.tumble = s.clone().invert().multiply(turn).multiply(s);
}

export function pressLimbs(p, leads, t, scale) {
  if (!active(t)) return;
  if (leads) {
    const feet = p.feet.map((q) => q.clone());
    const kept = { toe: [...p.toe], shoe: [...p.shoe] };
    plantBoots(p, boots, t, 1, scale);
    for (const i of [0, 1]) {
      // Step into the stance one foot at a time, and out of it for the cover.
      const take = smooth(t, i ? 16.9 : 16.65, i ? 17.15 : 16.9) * (1 - smooth(t, 20.1, impact));
      p.feet[i].lerpVectors(feet[i], p.feet[i], take);
      p.toe[i] = mix(kept.toe[i], p.toe[i], take);
      p.shoe[i] = mix(kept.shoe[i], p.shoe[i], take);
      p.knees[i].x += (i ? -1 : 1) * 0.4 * span(t, 17.0, 17.4, 17.7, 17.95);
    }
    return;
  }
  const loose = span(t, 17.2, 17.6, 19.8, impact);
  const air = span(t, 17.44, 17.6, 19.9, impact);
  const kick = air * Math.sin(9.2 * t);
  const feet = p.feet.map((q) => q.clone());
  const toe = [...p.toe],
    shoe = [...p.shoe];
  plantBoots(p, stood, t, -1, scale);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const take = smooth(t, i ? 17.08 : 16.86, i ? 17.3 : 17.08) * (1 - air);
    p.feet[i].lerpVectors(feet[i], p.feet[i], take);
    p.toe[i] = mix(toe[i], p.toe[i], take);
    p.shoe[i] = mix(shoe[i], p.shoe[i], take);
    p.hands[i].lerp(v(...limbs.hands[i](t)), loose);
    // Hands held up in front of the shoulders need the elbows out to the side.
    p.elbows[i].lerp(v(d, -0.35, -0.15), loose);
    p.feet[i].lerp(v(...limbs.feet[i](t)), air);
    p.feet[i].z += 0.05 * d * kick;
    p.hands[i].z += 0.04 * d * kick;
    p.shoe[i] = mix(p.shoe[i], 0.5, air * smooth(t, 17.62, 17.9));
    p.curl[i] = mix(p.curl[i], 0.3, loose);
  }
}

// The palms lie under the breastbone and the hips, whichever side of the body
// faces the canvas, and take the weight at the lifter's own arm's length.
const stretch = track([
  [18.1, -0.32],
  [18.24, 0.1],
  [18.4, 0.68],
  [18.56, 0.94],
  [19.28, 0.94],
  [19.45, 0.82],
  [release, 0.98],
]);
// Half the width, and the depth in front of the spine to the skin, at the hips
// and the breastbone of each of the two bodies.
const girth = [
  [
    [0.205, 0.172],
    [0.185, 0.194],
  ],
  [
    [0.215, 0.142],
    [0.18, 0.18],
  ],
];
const depth = (body, i, roll) => {
  const [wide, deep] = girth[body.build][i];
  return Math.hypot(wide * body.scale.x * Math.cos(roll), deep * Math.sin(roll));
};
// From the skin to the wrist of a hand bent flat against it.
const palm = 0.07;

export function pressContact(a, b, side, t) {
  if (!active(t)) return;
  const at = Math.min(t, release);
  const arm = (a.arms[0] + a.arms[1]) / 2;
  const turned = carried(at)[4];
  const floor = (row(at).y + a.shoulderRest + stretch(at)[0] * arm) * a.scale.y;
  const held = floor + palm + depth(b, 1, turned);
  const r = Math.max(0, (t - release) / (impact - release));
  const y = mix(held, rest * b.scale.y, r * r);
  b.move(up.clone().multiplyScalar((y - b.origin.y) * span(t, 17.8, 18.1, impact - 0.001, impact)));

  const grip = span(t, 17.12, 17.48, release, 19.74);
  if (!grip) return;
  const spine = b.neck.clone().sub(b.origin).normalize();
  const left = b.hips[0].clone().sub(b.hips[1]).normalize();
  const front = left.clone().cross(spine).normalize();
  const roll = carried(at)[4];
  const angle = mix(1, roll, smooth(t, 18.05, 18.45));
  const under = left.clone().multiplyScalar(Math.cos(angle)).addScaledVector(front, Math.sin(angle));
  const facing = v(Math.cos(a.p.yaw), 0, -Math.sin(a.p.yaw)).multiplyScalar(side ? -1 : 1);
  const pressed = smooth(t, 18.08, 18.52);
  for (const i of [0, 1]) {
    const centre = b.origin.clone().addScaledVector(spine, i ? breast : -0.02);
    const radius = depth(b, i, angle);
    const wrist = centre
      .clone()
      .addScaledVector(under, radius + palm)
      .addScaledVector(facing, 0.05 * pressed);
    gripSurface(a, i, wrist, centre, radius, grip);
    a.p.elbows[i].lerp(v((i ? -1 : 1) * 0.6, -0.5, 0.5), grip * pressed);
  }
}
