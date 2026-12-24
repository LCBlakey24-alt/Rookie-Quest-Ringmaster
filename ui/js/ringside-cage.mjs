// Nobody goes through the wire. The moves are laid out for a ring with ropes, where
// an arm can hang over the top one and a shoulder can go past the pads. In the cage
// a body that gets there is stopped by foam or by chain link, and so is each arm.
//
// It works from the pose alone, so a seek gives the same picture.
import { Matrix4, Vector3 } from "../vendor/three/three.module.min.js";
import { poseRig } from "./ringside-pose.mjs";
import { aim } from "./ringside-limbs.mjs";
import { cage, octagon, ring } from "./ring-plan.mjs";

const up = new Vector3(0, 1, 0);
const eighth = Math.PI / 4;
// How far each joint stays off the wire: the flesh round it, less what the foam and
// the wire give.
const flesh = [0.1, 0.1, 0.1, 0.07, 0.1, 0.07, 0.055, 0.045];
const trunk = [
  [0, 0],
  [1, 1],
  [2, 2],
  [3, 3],
  [4, 4],
  [5, 5],
  [11, 5],
];

// Metres past the wire or into the padding of a post, for a point that close to it.
// Anything above the cap is over the top and free.
export function through({ x, y, z }, room) {
  if (y > cage.top + 0.06) return 0;
  const out = Math.hypot(x, z),
    heading = Math.atan2(x, z);
  const wire = out + room - octagon(heading, cage.post);
  const near = Math.round(heading / eighth) * eighth;
  const post = Math.hypot(x - Math.sin(near) * cage.post, z - Math.cos(near) * cage.post);
  return Math.max(0, wire, cage.radius + room - post);
}

const scratch = new WeakMap();
export function keepInside(p, { joints, scale }, side) {
  let m = scratch.get(joints);
  if (!m) scratch.set(joints, (m = joints.map(() => new Matrix4())));
  const s = side ? -1 : 1,
    turn = p.yaw + (s * Math.PI) / 2;
  const at = (j) =>
    joints[j]
      .clone()
      .applyMatrix4(m[j])
      .setY(joints[j].clone().applyMatrix4(m[j]).y + p.y)
      .multiply(scale)
      .applyAxisAngle(up, turn)
      .add(new Vector3(s * p.x, 0, s * p.z));
  const own = (d) => d.applyAxisAngle(up, -turn).divide(scale);
  const middle = (q) => new Vector3(-q.x, 0, -q.z).normalize();

  // The trunk first. A blow turns a shoulder into the post, or the body back over
  // it, and the post stops that short.
  const past = () => {
    poseRig(m, joints, p, true);
    return Math.max(
      ...trunk.map(([j, room]) => {
        const q = joints[j]
          .clone()
          .applyMatrix4(m[j > 4 ? 2 : j])
          .add(new Vector3(0, p.y, 0))
          .multiply(scale)
          .applyAxisAngle(up, turn)
          .add(new Vector3(s * p.x, 0, s * p.z));
        return through(q, flesh[room]);
      }),
    );
  };
  if (past() > 0) {
    const free = { twist: p.twist, spine: p.spine, pitch: p.pitch };
    const stopped = { twist: 0, spine: Math.max(p.spine, -0.12), pitch: Math.max(p.pitch, -0.06) };
    let [low, high] = [0, 1];
    for (let n = 0; n < 8; n++) {
      const half = (low + high) / 2;
      for (const k in free) p[k] = stopped[k] + (free[k] - stopped[k]) * half;
      if (past() > 0) high = half;
      else low = half;
    }
    for (const k in free) p[k] = stopped[k] + (free[k] - stopped[k]) * low;
  }
  // What is left moves all of it, towards the middle, with the boots left where they stand.
  const most = past();
  if (most > 0) {
    const step = middle(new Vector3(s * p.x, 0, s * p.z)).multiplyScalar(most);
    p.x += s * step.x;
    p.z += s * step.z;
    const local = own(step);
    for (const foot of p.feet) foot.addScaledVector(local, foot.y + p.y < 0.2 ? -1 : 0);
  }

  // Then each arm, a bone at a time.
  poseRig(m, joints, p);
  const arms = [5, 11].map((j) => [at(j), at(j + 1), at(j + 2)]);
  let touched = false;
  const bones = arms.map(([shoulder, elbow, wrist]) => {
    const fore = wrist.clone().sub(elbow),
      upper = elbow.clone().sub(shoulder);
    const long = [upper.length(), fore.length()];
    for (let n = 0; n < 4; n++) {
      const e = through(elbow, flesh[6]);
      if (e > 0) {
        touched = true;
        elbow.addScaledVector(middle(elbow), 1.15 * e);
        elbow.sub(shoulder).setLength(long[0]).add(shoulder);
      }
      if (n === 0) wrist.copy(elbow).add(fore);
      const w = through(wrist, flesh[7]);
      if (w > 0) {
        touched = true;
        wrist.addScaledVector(middle(wrist), 1.15 * w);
      }
      wrist.sub(elbow).setLength(long[1]).add(elbow);
    }
    return {
      upper: own(elbow.clone().sub(shoulder)).normalize(),
      fore: own(wrist.clone().sub(elbow)).normalize(),
    };
  });
  if (touched) aim(p, joints, bones);
}

export function insideCage(poses, rigs) {
  if (ring.frame === "cage") poses.forEach((p, side) => keepInside(p, rigs[side], side));
}
