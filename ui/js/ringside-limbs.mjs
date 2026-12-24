// Arms by the direction of their two bones, for bodies that lie on the mat.
//
// A pose holds a hand's place and a hint for the elbow. Blending those from one lie
// to another draws the hand straight through the shoulder, and the elbow has to jump
// round it. Blending the bones swings the arm there about its own joints.
import { Matrix4, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";
import { poseRig } from "./ringside-pose.mjs";

const scratch = new WeakMap();
function solved(p, joints, torsoOnly) {
  let m = scratch.get(joints);
  if (!m) scratch.set(joints, (m = joints.map(() => new Matrix4())));
  poseRig(m, joints, p, torsoOnly);
  return (j, from) => joints[j].clone().applyMatrix4(m[from ?? j]);
}

// The upper arm and the forearm of both arms as the rig draws them, about the pelvis.
export function bones(p, joints) {
  const at = solved(p, joints);
  return [5, 11].map((j) => {
    const [shoulder, elbow, wrist] = [at(j), at(j + 1), at(j + 2)];
    return { upper: elbow.clone().sub(shoulder).normalize(), fore: wrist.sub(elbow).normalize() };
  });
}

const turn = new Quaternion(),
  still = new Quaternion();
// From one direction to another. Two that are nearly opposite go over the top.
export function swing(from, to, w) {
  if (w <= 0) return from.clone();
  if (w >= 1) return to.clone();
  const start = from.clone();
  const apart = Math.max(0, -from.dot(to) - 0.6);
  if (apart) {
    const over = new Vector3(0, 1, 0);
    const half = from
      .clone()
      .add(to)
      .addScaledVector(over, 1.2 * apart)
      .normalize();
    return w < 0.5 ? swing(from, half, 2 * w) : swing(half, to, 2 * w - 1);
  }
  turn.setFromUnitVectors(from, to);
  return start.applyQuaternion(still.identity().slerp(turn, w)).normalize();
}
export const between = (a, b, w) => ({ upper: swing(a.upper, b.upper, w), fore: swing(a.fore, b.fore, w) });

const across = new Vector3(1, 0, 0);
const clear = { elbow: 0.072, wrist: 0.062 };
// No bone points through the mat: the end of it comes up, and the length stays.
function above(from, bone, length, floor) {
  const least = Math.min(1, (floor - from.y) / length);
  if (bone.y >= least) return bone;
  const flat = Math.hypot(bone.x, bone.z) || 1e-6;
  const k = Math.sqrt(1 - least * least) / flat;
  return bone.set(bone.x * k, least, bone.z * k);
}
// Put both arms of a pose where their bones point.
export function aim(p, joints, arms) {
  const at = solved(p, joints, true);
  const mat = (p.floor ?? 0) - p.y;
  arms.forEach(({ upper, fore }, i) => {
    const j = 5 + 6 * i;
    const hand = p.hands[i].copy(at(j, 2));
    const [u, l] = [j, j + 1].map((k) => joints[k].distanceTo(joints[k + 1]));
    hand.addScaledVector(above(hand, upper, u, mat + clear.elbow), u);
    hand.addScaledVector(above(hand, fore, l, mat + clear.wrist), l);
    p.elbows[i].copy(upper).applyAxisAngle(across, -p.pitch);
  });
}
