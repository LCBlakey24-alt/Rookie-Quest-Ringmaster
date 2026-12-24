// Partial active ragdoll for the receiver. The pelvis and planted feet
// stay on the booking timeline. A released limb is a pair of linked masses
// seeded from the contact pose. Rebuild the short solve on seek or replay.
import { Matrix4, Vector3 } from "../vendor/three/three.module.min.js";
import { poseRig, flexion } from "./ringside-pose.mjs";
import { landing } from "./ringside-canvas.mjs";
import { falling, ragdoll } from "./ringside-fall.mjs";
import { flatBack } from "./ringside-slams.mjs";
import { isOutside } from "./ringside-outside.mjs";

const step = 1 / 120;
const interval = 1 / 60;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

// Use the same clock as the sound and mat. A miss, a count and a
// decision ending have no contact impulse. Stop before a new hold.
function impact(m, frame, M) {
  const { beat, t, u } = frame;
  const fall = landing(m, frame, M);
  if (fall) {
    const duration = !beat || beat.attempt ? 0.34 : beat.key === "rebound" ? 0.5 : 0.62;
    if (fall.dt < duration) return { ...fall, duration, down: true };
    return;
  }
  const hits = beat ? beat.hits || [] : M.events(m);
  for (let i = hits.length - 1; i >= 0; i--) {
    const [when, hitter, kind, missed, blow] = hits[i];
    const dt = beat ? (u - when) * beat.length : t - when;
    if (dt < 0 || missed || blow?.answer) continue;
    const duration = kind === "clothesline" ? 0.32 : kind === "jab" ? 0.39 : 0.5;
    if (dt >= duration) return;
    return {
      dt,
      duration,
      kind,
      receiver: 1 - hitter,
      frame: { ...frame, t: beat ? t : when, u: beat ? when : 0 },
    };
  }
}

// Position-based dynamics in the pelvis frame. Project the upper and
// lower links back onto their rest lengths, then limit flexion and floor
// penetration. The final rig solve also accounts for the moving fabric.
function swing(joints, previous, index, leg, dt, drive, down, side, scale) {
  const root = joints[index];
  const mid = joints[index + 1].clone();
  const tip = joints[index + 2].clone();
  const upper = mid.distanceTo(root),
    lower = tip.distanceTo(mid);
  const limit = ((leg ? flexion.knee : flexion.elbow) * Math.PI) / 180;
  const min = Math.sqrt(upper * upper + lower * lower + 2 * upper * lower * Math.cos(limit));
  const velocity = (j) =>
    joints[j]
      .clone()
      .sub(previous[j])
      .multiplyScalar(1 / interval)
      .clampLength(0, 3.3);
  const elbow = velocity(index + 1),
    end = velocity(index + 2);
  const sign = index < 11 ? 1 : -1;
  const near = sign === side;
  if (down) {
    // The trunk stops first. The knees fold and the shins swing on,
    // while the forearms strike the canvas and rebound independently.
    const kick = drive * (near ? 1 : 0.72);
    elbow.y = leg ? 2.05 * kick : -0.65 * kick;
    end.y = leg ? 3.66 * kick : -1.23 * kick;
    end.z = leg ? -0.87 * kick : 0.73 * kick;
    end.x = sign * (leg ? 0.61 : 1.34) * kick;
    elbow.x = 0.41 * end.x;
  } else {
    end.multiplyScalar(0.35);
    elbow.multiplyScalar(0.28);
    end.x += sign * (near ? 1.05 : 0.47) * drive;
    end.z -= 0.58 * drive;
    end.y += (near ? 0.79 : -0.51) * drive;
    elbow.z -= 1.25 * drive;
  }
  const beforeMid = new Vector3(),
    beforeTip = new Vector3(),
    delta = new Vector3();
  const project = (p, anchor, distance, share) => {
    delta.subVectors(p, anchor);
    delta.multiplyScalar(1 - distance / Math.max(1e-6, delta.length()));
    p.addScaledVector(delta, -share);
    if (share < 1) anchor.addScaledVector(delta, 1 - share);
  };
  const midFloor = leg ? 0.076 : 0.063,
    floor = leg ? 0.085 : 0.07;
  for (let s = 0; s < dt; s += step) {
    const h = Math.min(step, dt - s);
    if (h < 1e-8) break;
    beforeMid.copy(mid);
    beforeTip.copy(tip);
    elbow.y -= (h * 9.81) / scale.y;
    end.y -= (h * 9.81) / scale.y;
    mid.addScaledVector(elbow, h);
    tip.addScaledVector(end, h);
    const speed = end.y;
    for (let pass = 0; pass < 4; pass++) {
      project(mid, root, upper, 1);
      project(tip, mid, lower, 0.66);
      if (tip.distanceToSquared(root) < min * min) project(tip, root, min, 1);
      mid.y = Math.max(midFloor, mid.y);
      tip.y = Math.max(floor, tip.y);
    }
    const damp = Math.exp(-(down ? 1.42 : 3.35) * h) / h;
    elbow.subVectors(mid, beforeMid).multiplyScalar(damp);
    end.subVectors(tip, beforeTip).multiplyScalar(damp);
    if (tip.y === floor && speed < -0.4) {
      end.multiplyScalar(0.68);
      end.y = -speed * (leg ? 0.21 : 0.32);
    }
  }
  return tip;
}

// Read partial skeletons after IK so the simulation starts on the
// actual wrist/boot instead of an unreachable animation target.
function skeleton(p, { joints }) {
  const m = joints.map(() => new Matrix4());
  poseRig(m, joints, p);
  return joints.slice(0, 17).map((joint, j) => {
    const point = joint.clone().applyMatrix4(m[j]);
    point.y += p.y;
    return point;
  });
}

export function reactToImpact(poses, rigs, m, frame, M, sample) {
  // A drop nobody controls is a whole-body ragdoll, from the mat until the
  // recovery. It replaces the limb swing and the nod below.
  const fall = frame.scriptedLandings ? null : falling(frame);
  const limp = fall ? ragdoll(poses, rigs, fall, m, frame, sample) : null;
  const hit = impact(m, frame, M);
  if (!hit || hit.dt < 1e-7) return;
  const { down, kind, dt, duration, receiver } = hit;
  const p = poses[receiver],
    rig = rigs[receiver],
    { scale } = rig;
  const beat = frame.beat;
  const phase = dt / duration;
  const release = 1 - ease((phase - 0.52) / 0.48);
  const side = down ? beat?.variant || (receiver ? -1 : 1) : kind === "jab" ? 1 : -1;
  const blows = !!beat?.trade;
  const body = kind === "kick" || kind === "knee" || kind === "hook" || (!blows && beat?.key === "body");
  const controlled = kind === "knee" || (down && (!beat || beat.attempt));
  const power = {
    jab: 0.62,
    cross: 1,
    high: 1.16,
    kick: 0.91,
    knee: 0.95,
    clothesline: 1.1,
    chop: 0.8,
    forearm: 1.1,
    hook: 0.86,
    low: 0.5,
  };
  const mass = scale.x * scale.y;
  const force = (power[kind] || 1) * clamp(Math.sqrt(rigs[1 - receiver].scale.x / mass), 0.83, 1.18);
  p.hitReaction = Math.min(1, force * ease(dt / 0.038) * Math.exp(-3.6 * Math.max(0, dt - 0.084))) * release;

  // An angular impulse on a damped neck joint. Preserve chin tuck on
  // a back bump. Hits to the body fold forward instead of snapping back.
  // In an exchange of blows the pose already takes most of it.
  const neck = (blows ? 0.4 : 1) * force * Math.exp(-7.8 * dt) * Math.sin(22 * dt) * release;
  p.look += side * neck * (down ? 0.47 : body ? 0.09 : 0.39);
  if (limp?.[receiver] > 0) return;
  // In a sit-out the attacker still has hold of the body.
  if (!flatBack(beat)) return;
  p.nod += neck * (down ? 0.097 : body ? 0.145 : -0.18);
  p.twist += side * neck * (controlled ? 0.026 : down ? 0.069 : 0.17);

  // The short-arm knee retains its wrist lock, and the cover owns the
  // hooked leg. Only unlock the limbs that are free to follow through.
  // At ringside the arms have the ropes and the barricade to hold on to.
  if (kind === "knee" || isOutside(beat)) return;
  function reference(offset) {
    const f = { ...hit.frame };
    if (beat) {
      f.u += offset / beat.length;
      f.time = beat.start + f.u * beat.length;
    } else f.t += offset;
    return skeleton(sample(f)[receiver], rig);
  }
  const start = reference(0),
    prior = reference(-interval);
  const speed = Math.max(0, ((prior[0].y - start[0].y) * scale.y) / interval);
  const drive = force * (down ? clamp(speed / 5.4, 0.64, 1.18) : 1);
  // Arms flung by a hit have to be back for the slap. The landing starts a
  // reaction of its own, so anything left of this one would vanish there.
  const airborne = !down && beat?.landing != null ? (beat.landing - frame.u) * beat.length : 1;
  const loose = ease(dt / (down ? 0.094 : 0.056)) * release * ease(airborne / 0.13);
  for (const i of [0, 1]) {
    for (const leg of [false, true]) {
      if (leg && (!down || controlled)) continue;
      // A protective arm returns to the chest early on a chokeslam.
      // End the free swing before the receiver posts on an elbow.
      if (!leg && kind === "chokeslam" && (i ? -1 : 1) !== side) continue;
      const free = down && !leg ? 1 - ease((dt - 0.14) / 0.19) : 1;
      if (!free) continue;
      const node = (leg ? 8 : 5) + i * 6;
      const q = swing(start, prior, node, leg, dt, drive, down, side, scale);
      q.y -= p.y;
      const target = leg ? p.feet[i] : p.hands[i];
      const weight = leg ? 0.62 : controlled ? 0.28 : down ? 0.46 : kind === "clothesline" ? 0.36 : 0.68;
      // Avoid reaching through the torso on an unusually deep fold.
      const excursion = q.sub(target).clampLength(0, leg ? 0.43 : 0.38);
      // The chokeslam lifter crouches over the legs, so they slap down
      // flat between the lifter's knees instead of swinging up.
      if (leg && kind === "chokeslam") excursion.y = Math.min(excursion.y, 0.04);
      target.addScaledVector(excursion, loose * weight * free);
    }
  }
}
