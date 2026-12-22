// Resolve paired contacts from this instant only. All distances are metres
// in ring space until a goal is transformed back into a scaled rig.
import { Euler, Matrix4, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";
import { reactToImpact } from "./ringside-ragdoll.mjs";
import { clearBody, clearKnees } from "./ringside-collision.mjs";
import { kickContact } from "./ringside-dropkick.mjs";
import { lineContact } from "./ringside-clothesline.mjs";
import { fitPinSupport } from "./ringside-canvas.mjs";
import { fitCover } from "./ringside-pins.mjs";
import { gripSurface } from "./ringside-hands.mjs";
import { positions, exchange, poseRig, popFree } from "./ringside-pose.mjs";
import { throwPhase } from "./ringside-throws.mjs";
import { flatBack, isSlam, slamContact, slamHold } from "./ringside-slams.mjs";
import { flipContact, flipHold, isFlip } from "./ringside-flips.mjs";
import { afterBell, finalePoses } from "./ringside-finale.mjs";

const up = new Vector3(0, 1, 0);
function smooth(x, a, b) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
const windowAt = (x, a, b, c, d) => smooth(x, a, b) * (1 - smooth(x, c, d));

function body(p, { scale, joints }, side) {
  const s = side ? -1 : 1;
  const angle = p.yaw + (s * Math.PI) / 2;
  const origin = new Vector3(s * p.x, p.y * scale.y, s * p.z);
  const torso = Array.from({ length: 5 }, () => new Matrix4());
  poseRig(torso, joints, p, true);
  const vector = (delta) => delta.applyAxisAngle(up, -angle).divide(scale);
  const point = (j, base = j) =>
    joints[j].clone().applyMatrix4(torso[base]).multiply(scale).applyAxisAngle(up, angle).add(origin);
  const waist = point(2),
    neck = point(3),
    head = point(4);
  const chest = waist.clone().lerp(neck, 0.63);
  const shoulders = [point(5, 2), point(11, 2)];
  const hips = [point(8, 0), point(14, 0)];
  // Fit the legs only on demand, after the roots and any planted feet
  // have been adjusted. Grips can then follow the actual thigh angle.
  let knees;
  function fittedKnees() {
    if (!knees) {
      for (const j of [8, 9, 10, 14, 15, 16]) torso[j] ??= new Matrix4();
      poseRig(torso, joints, p, false, true);
      knees = [point(9), point(15)];
    }
    return knees;
  }
  // A line of overlapping spheres approximates the pelvis, chest and skull.
  const radius = 0.148 + (scale.x - 1) * 0.06;
  const bounds = [
    [origin, radius],
    [waist, radius],
    [chest, radius],
    [neck, 0.102],
    [head, 0.123],
  ];
  function move(delta) {
    knees = null;
    const local = vector(delta.clone());
    const previousY = p.y;
    p.x += s * delta.x;
    p.z += s * delta.z;
    p.y += local.y;
    for (const foot of p.feet) {
      const plant = 1 - smooth(foot.y + previousY, 0.09, 0.21);
      foot.addScaledVector(local, -plant);
    }
    for (const q of [origin, waist, neck, chest, head, ...shoulders, ...hips]) q.add(delta);
  }
  function reach(limb, target, w) {
    if (w > 0) limb.lerp(vector(target.clone().sub(origin)), w);
  }
  return {
    p,
    scale,
    origin,
    waist,
    chest,
    neck,
    head,
    shoulders,
    hips,
    bounds,
    move,
    reach,
    // Which of the two bind meshes this is, and how high a point on its trunk
    // or head stands above the flat canvas. Points are in the bind pose.
    build: joints[1].z > -0.04 ? 0 : 1,
    height: (j, at) => origin.y + new Vector3(...at).applyMatrix4(torso[j]).y * scale.y,
    // Height of the shoulders above the pelvis in the rest pose, unscaled.
    shoulderRest: joints[5].y,
    // Ring-space offsets in the rig's own unscaled frame, where the arm
    // solver works, and each arm's full length in that frame.
    local: (delta) => vector(delta.clone()),
    arms: [5, 11].map((j) => joints[j + 1].distanceTo(joints[j]) + joints[j + 2].distanceTo(joints[j + 1])),
    get knees() {
      return fittedKnees();
    },
    steer(i, offset) {
      p.knees[i].x += vector(offset.clone()).x;
      knees = null;
    },
  };
}

function separate(a, b, weight = 1) {
  if (!weight) return;
  // Correct the deepest overlap, with less displacement for the heavier
  // wrestler or one already braced on the canvas. Preserve planted boots.
  const mobility = (actor) => (0.08 + smooth(actor.origin.y, 0.17, 0.63)) / actor.scale.x;
  const share = mobility(a) / (mobility(a) + mobility(b));
  clearBody(a, b, share, weight);
  const normal = new Vector3();
  for (let pass = 0; pass < 3; pass++) {
    let depth = 0;
    for (const [x, r] of a.bounds)
      for (const [y, s] of b.bounds) {
        const gap = r + s - x.distanceTo(y);
        if (gap > depth) {
          depth = gap;
          normal.subVectors(x, y);
        }
      }
    if (depth < 0.0001) break;
    if (normal.lengthSq() < 1e-8) normal.set(0, 0, 1);
    normal.normalize().multiplyScalar(weight * Math.min(0.05, depth));
    a.move(normal.clone().multiplyScalar(share));
    b.move(normal.multiplyScalar(share - 1));
  }
  clearKnees(a, b, weight);
}

// Keep the end of the glove or boot at the surface of its target. Let
// captured wind-up and follow-through take over away from contact.
function strike(a, b, dt, type, miss, bodyShot, gapAtImpact) {
  if (type === "knee" || miss) return;
  const loaded = windowAt(dt, -0.46, -0.22, 0.08, 0.43);
  if (!loaded) return;
  const kick = type === "kick" || type === "high";
  const low = type === "kick" || bodyShot;
  const jab = type === "jab";
  const i = jab ? 0 : 1;
  const axis = a.origin.clone().sub(b.origin).setY(0).normalize();
  // Split the extra clearance between both roots so the arm can
  // extend and the fist meets the cheek. Keep planted boots fixed.
  const distance = kick ? (low ? 0.087 : 0) : low ? 0.13 : (gapAtImpact?.() ?? punchGap(a, b, i, axis));
  a.move(axis.clone().multiplyScalar(loaded * distance * 0.57));
  b.move(axis.clone().multiplyScalar(-loaded * distance * 0.43));
  const weight = kick
    ? windowAt(dt, -0.295, -0.115, 0.105, 0.313)
    : jab
      ? windowAt(dt, -0.14, -0.045, 0.019, 0.134)
      : windowAt(dt, -0.169, -0.056, 0.041, 0.132);
  if (!weight) return;
  const centre = low ? b.waist.clone().lerp(b.chest, bodyShot ? 0.43 : 0.16) : b.head.clone();
  // The heel reaches the front of the abdomen before the knee locks.
  // Tuck the toes clear on approach and fold the knee on the way back.
  const reach = kick ? (low ? 0.31 : 0.237) : low ? 0.334 : 0.263;
  const retract = kick ? 0.32 * smooth(Math.abs(dt), 0, 0.233) : 0.17 * smooth(Math.abs(dt), 0, 0.103);
  const target = centre.addScaledVector(axis, reach + retract);
  if (kick) target.y -= retract * (low ? 0.56 : 1.08);
  target.y += type === "high" ? -0.056 : low ? 0 : -0.034;
  a.reach(kick ? a.p.feet[i] : a.p.hands[i], target, weight);
  if (kick) {
    a.p.shoe[1] += (-1.62 - a.p.shoe[1]) * weight;
    a.p.toe[1] *= 1 - weight;
  }
}

// A punch lands with the elbow almost locked and in line behind the fist.
// Size the gap for this pair of builds. A fixed gap bends a big rig's
// arm into an uppercut against a small rig and overstretches it the other
// way round. Find the separation along the line of attack that puts the
// wrist goal at 98.5% of the arm's length from its shoulder.
function punchGap(a, b, i, axis) {
  const goal = b.head.clone().addScaledVector(axis, 0.263).addScaledVector(up, -0.034);
  const r = a.local(goal.sub(a.shoulders[i]));
  const along = a.local(axis);
  const n = along.length();
  along.divideScalar(n);
  const depth = r.dot(along),
    side = r.lengthSq() - depth * depth;
  const arm = 0.985 * a.arms[i];
  const gap = arm * arm > side ? (depth + Math.sqrt(arm * arm - side)) / n : 0.2;
  return Math.max(0.03, Math.min(0.2, gap));
}

// The gap is measured once, on the poses at the instant of impact, and
// held for the whole strike. Measuring each frame would push the roots
// apart as the shoulder drives forward and as the head snaps back.
function impactGap(sample, rigs, frame, side, type) {
  const actors = sample(frame).map((p, i) => body(p, rigs[i], i));
  separate(actors[0], actors[1]);
  const a = actors[side],
    b = actors[1 - side];
  return punchGap(a, b, type === "jab" ? 0 : 1, a.origin.clone().sub(b.origin).setY(0).normalize());
}

function tie(a, b, w) {
  // Stop the wrist on the near edge of the shoulder cap. Let the palm
  // reach over it and the outside hand come up under the other elbow.
  const axis = a.origin.clone().sub(b.origin).setY(0).normalize();
  const cap = b.shoulders[1].clone().addScaledVector(axis, 0.112).addScaledVector(up, 0.106);
  gripSurface(a, 0, cap, b.shoulders[1], 0.093, w);
  a.reach(a.p.hands[1], b.shoulders[0].clone().lerp(a.shoulders[1], 0.47).addScaledVector(up, -0.075), w);
  a.p.roll[0] += 0.79 * w;
  a.p.roll[1] -= 0.67 * w;
}

// A separate pitch keeps a deliberate look up or down from triggering the
// blink and strain response associated with an impact nod.
function follow(a, b, w) {
  const v = b.chest.clone().lerp(b.head, 0.59).sub(a.head);
  const distance = Math.hypot(v.x, v.z);
  const angle = Math.atan2(-v.y, Math.max(0.32, distance));
  a.p.gaze = w * Math.max(-0.447, Math.min(0.453, angle - 0.095));
}

function carry(a, b, key, t, form) {
  // The viewer-only standing pop-up holds and seats like the run-in.
  const pop = key === "powerbomb" && (form === "popup" || form === "standing");
  // On a pop-up both watch each other from the start of the run.
  if (key !== "suplex") {
    follow(a, b, windowAt(t, pop ? 0.08 : 0.292, pop ? 0.18 : 0.409, 0.78, 0.977));
    follow(b, a, windowAt(t, pop ? 0.13 : 0.347, pop ? 0.2 : 0.423, 0.501, 0.567));
  }
  // Tuck before the wrist crosses the bend axis and let the elbow
  // unfold after the hand has let go. Cutting this at release pops the
  // elbow even if the wrist itself has a continuous trajectory.
  if (key === "suplex") b.p.elbows[0].x -= 0.57 * windowAt(t, 0.455, 0.516, 0.552, 0.608);
  // The pop-up catch meets the runner's hips as both boots plant.
  // It holds the thighs through most of the drive down and lets go late.
  const grip = pop ? windowAt(t, 0.232, 0.268, 0.553, 0.612) : windowAt(t, 0.161, 0.259, 0.514, 0.572);
  // The toss lets go at the top. Only the receiver's palms reach for the
  // shoulders while the legs come over.
  const held = pop ? grip * (1 - popFree(t)) : grip;
  if (!grip) return;
  const lifting = pop ? smooth(t, 0.3, 0.405) : smooth(t, 0.322, 0.429);
  // The IK goals are wrist pivots. Leave room between the pivot and the
  // skeleton for the receiver's soft tissue and the heel of the hand.
  const across = b.shoulders[0].clone().sub(b.shoulders[1]).normalize();
  const front = across.clone().cross(b.neck.clone().sub(b.waist)).normalize();
  const arc = Math.sin(Math.PI * lifting);
  if (pop) {
    // The keyframes seat the runner on a full-size male rig's shoulders.
    // Raise or lower the runner for the attacker's actual shoulder height.
    const seat = windowAt(t, 0.33, 0.4, 0.53, 0.6);
    const rise = a.p.y * (a.scale.y - 1) + a.shoulderRest * a.scale.y - 0.499 - b.p.y * (b.scale.y - 1);
    if (seat && rise) b.move(up.clone().multiplyScalar(rise * seat));
    // Non-physical anchors only. Palms meet the waist and move to the outside
    // of the hips for the toss. They let go while the knees come over the
    // head, then take the outside of the thighs on the shoulders and slide
    // under them on the drive. The receiver's palms ride the shoulder caps.
    const toss = smooth(t, 0.285, 0.335),
      wrap = smooth(t, 0.372, 0.43),
      drive = smooth(t, 0.47, 0.55);
    for (const i of [0, 1]) {
      const d = i ? 1 : -1;
      const waist = b.origin.clone().lerp(b.waist, 0.42);
      const flank = waist
        .clone()
        .addScaledVector(across, d * (0.178 * b.scale.x + 0.035))
        .addScaledVector(front, 0.03);
      // Hold the outside of the thighs on the shoulders. On the drive the
      // hands slide under them towards the hips, inside the splayed legs.
      const bone = b.hips[1 - i].clone().lerp(b.knees[1 - i], 0.06 + 0.5 * wrap - 0.28 * drive);
      const axis = b.knees[1 - i]
        .clone()
        .sub(b.hips[1 - i])
        .normalize();
      const out = across.clone().multiplyScalar(d);
      out.addScaledVector(axis, -out.dot(axis)).normalize();
      const side = bone
        .clone()
        .addScaledVector(out, 0.112 * b.scale.x * (1 - 0.5 * drive))
        .addScaledVector(up, 0.045 * wrap - 0.11 * drive);
      gripSurface(a, i, flank.lerp(side, toss), waist.lerp(bone, toss), 0.17 - 0.052 * toss, held);
      const cap = a.shoulders[i].clone().addScaledVector(up, 0.075 + 0.05 * lifting);
      gripSurface(b, 1 - i, cap, a.shoulders[i], 0.087, windowAt(t, 0.375, 0.43, 0.514, 0.572));
    }
  } else if (key === "powerbomb") {
    // Standing headscissors. The arms reach over the bent receiver's back
    // and lock round the belly. Defined on the receiver's body, the lock
    // stays a belly-to-back waistlock while the receiver is upside down.
    // As the legs come over, the palms move to the outside of the thighs
    // and hold them on the shoulders until the release.
    const seat = smooth(t, 0.395, 0.44),
      drive = smooth(t, 0.47, 0.55);
    // The receiver holds the backs of the lifter's thighs until the flip,
    // then rides the shoulder caps.
    const hug = windowAt(t, 0.17, 0.25, 0.322, 0.35);
    const ride = windowAt(t, 0.42, 0.475, 0.514, 0.572);
    for (const i of [0, 1]) {
      const d = i ? 1 : -1;
      const waist = b.origin.clone().lerp(b.waist, 0.62 - 0.2 * seat);
      const belly = waist
        .clone()
        .addScaledVector(front, 0.17 * b.scale.x + 0.03)
        .addScaledVector(across, d * 0.075 * b.scale.x);
      const bone = b.hips[1 - i].clone().lerp(b.knees[1 - i], 0.06 + 0.21 * seat - 0.2 * drive);
      const axis = b.knees[1 - i]
        .clone()
        .sub(b.hips[1 - i])
        .normalize();
      const out = across.clone().multiplyScalar(d);
      out.addScaledVector(axis, -out.dot(axis)).normalize();
      const side = bone
        .clone()
        .addScaledVector(out, 0.128 * b.scale.x * (1 - 0.4 * drive))
        .addScaledVector(up, 0.045 * seat - 0.11 * drive);
      // Reach round the outside of the waist before locking under the belly.
      // Slide round the flank, outside the hips, on the way to the thigh.
      const wrap = 0.17 * (1 - smooth(t, 0.235, 0.29)) + 0.14 * Math.sin(Math.PI * seat);
      const hold = belly.lerp(side, seat).addScaledVector(across, d * wrap);
      gripSurface(a, i, hold, waist.lerp(bone, seat), 0.15 - 0.03 * seat, grip);
      if (hug) {
        const leg = a.hips[i].clone().lerp(a.knees[i], 0.55);
        const outward = a.hips[i]
          .clone()
          .sub(a.hips[1 - i])
          .setY(0)
          .normalize();
        const behind = a.origin.clone().sub(b.origin).setY(0).normalize();
        const back = leg.clone().addScaledVector(outward, 0.075).addScaledVector(behind, 0.085);
        gripSurface(b, 1 - i, back, leg, 0.1, hug);
        // Elbows out, so the forearms come round the outside of the legs.
        b.p.elbows[1 - i].lerp(new Vector3(d * 0.9, -0.3, -0.45), hug);
      }
      // Turning over, the arms swing out wide of the receiver's own shoulders
      // from one hold to the next. Straight across would pass through them,
      // so the hands open forward first and then settle down and out.
      const swing = windowAt(t, 0.31, 0.355, 0.43, 0.48);
      const settle = smooth(t, 0.335, 0.385);
      const wide = b.shoulders[1 - i]
        .clone()
        .addScaledVector(across, d * (0.53 - 0.2 * settle))
        .addScaledVector(front, 0.12 * (1 - settle))
        .addScaledVector(up, -0.16 * settle);
      b.reach(b.p.hands[1 - i], wide, swing);
      // Elbows behind the arms, clear of every line the arms swing through.
      b.p.elbows[1 - i].lerp(new Vector3(d * 0.5, -0.4, -0.9), Math.max(swing, ride));
      const cap = a.shoulders[i].clone().addScaledVector(up, 0.075 + 0.05 * lifting);
      gripSurface(b, 1 - i, cap, a.shoulders[i], 0.087, ride);
    }
  } else if (key === "chokeslam") {
    // Set the high hand against the upper chest and brace the outside hip.
    const chest = b.waist
      .clone()
      .lerp(b.neck, 0.575)
      .addScaledVector(front, 0.201)
      .addScaledVector(across, 0.103);
    const hip = b.origin
      .clone()
      .lerp(b.waist, 0.35)
      .addScaledVector(across, -0.218)
      .addScaledVector(front, 0.133);
    const pec = b.waist.clone().lerp(b.neck, 0.575).addScaledVector(across, 0.073);
    gripSurface(a, 1, chest, pec, 0.158, grip);
    // The elbow stays out to the side as the arm goes up. Pointing it back
    // would line it up with the arm itself, and it would flip over the top.
    // The forearm turns the palm forward, onto the chest.
    a.p.elbows[1].lerp(new Vector3(-0.9, -0.1, 0.3), grip);
    a.p.roll[1] += 0.4 * grip;
    const crest = b.origin.clone().lerp(b.waist, 0.35).addScaledVector(across, -0.083);
    gripSurface(a, 0, hip, crest, 0.12, grip);
    b.reach(b.p.hands[0], a.shoulders[1].clone().lerp(b.chest, 0.54), grip);
  } else {
    // Roll around the waistband during inversion. The receiver drapes
    // the free arm across the lifter's shoulders as the near arm hooks.
    const waist = b.waist
      .clone()
      .lerp(b.origin, 0.29)
      .addScaledVector(across, 0.171 - 0.081 * lifting + 0.048 * arc)
      .addScaledVector(front, 0.119 - 0.219 * lifting);
    const shoulder = b.shoulders[0]
      .clone()
      .addScaledVector(across, 0.087)
      .addScaledVector(front, 0.1 - 0.042 * lifting);
    // Slide onto the trapezius during the drive. Reaching straight to
    // the far shoulder here stretches the arm through the lifter’s chest.
    const tuck = windowAt(t, 0.235, 0.309, 0.39, 0.443);
    const pad = a.shoulders[1].clone().lerp(a.shoulders[0], 0.36 * tuck);
    const wrap = pad
      .clone()
      .addScaledVector(up, 0.098 + 0.035 * tuck)
      .addScaledVector(across, -0.054)
      .addScaledVector(across.clone().cross(up), -0.082 * tuck);
    const belt = b.waist.clone().lerp(b.origin, 0.29).addScaledVector(across, 0.034);
    gripSurface(a, 0, waist, belt, 0.14, grip);
    gripSurface(a, 1, shoulder, b.shoulders[0], 0.1, grip);
    gripSurface(b, 0, wrap, pad, 0.082, grip);
    // Turn each palm towards what it holds. The far hand reaches over the
    // shoulder palm down, and the receiver's draped palm turns back in as the
    // body goes over. The belt hand hooks its fingers inside the waistband, so
    // its palm stays outward and does not follow the waist past the wrist.
    a.p.grips[0].hooked = smooth(t, 0.36, 0.42);
    a.p.roll[1] += 0.8 * windowAt(t, 0.161, 0.2, 0.28, 0.35);
    b.p.roll[0] -= 0.4 * windowAt(t, 0.3, 0.35, 0.42, 0.485);
    b.p.elbows[0].x += 0.49 * grip;
    // While inverted, the draped elbow rides up over the outside of the
    // lifter's near shoulder. Pointing it out from the receiver's own side
    // would drive the upper arm through the lifter's chest.
    b.p.elbows[0].lerp(new Vector3(-0.85, 0.47, -0.5), windowAt(t, 0.3, 0.35, 0.43, 0.47));
  }
}

// The celebration walks on from the settled finish. Its result also carries
// the official, the winner's partner and the belts as `finale`, and takes the
// real rigs of those two through `crew`.
export function activePoses(m, tracks, rigs, frame, M, member = 0, crew) {
  const after = afterBell(frame, M);
  if (after.finale) {
    const settle = (routes, f) => activePoses(m, routes, rigs, { ...f, finale: null }, M, member);
    return finalePoses(m, tracks, rigs, after, M, member, settle, crew);
  }
  const sample = (f) => pairedPose(m, tracks, rigs, f, M, member);
  const poses = sample(frame);
  reactToImpact(poses, rigs, m, frame, M, sample);
  fitCover(poses, rigs, frame, m, M, body);
  fitPinSupport(poses, rigs, frame, m, M);
  return poses;
}

// Take a back landing the way wrestlers are trained to. The chin tucks
// on the way down, and both arms open to about 45 degrees from the trunk
// so the palms slap the canvas with the back and spread the load. The
// slap lands on the booked mat cue and adds no sound or timing of its own.
const slapping = {
  powerbomb: [0, 1],
  chokeslam: [0, 1],
  suplex: [0, 1],
  rebound: [0, 1],
  dropkick: [0.8, 1],
};
function backBump(poses, frame, m, M) {
  const { beat } = frame;
  let dt, key, offense;
  if (beat) {
    if (beat.landing == null || !slapping[beat.key] || !flatBack(beat)) return;
    ({ key, offense } = beat);
    dt = (frame.u - beat.landing) * beat.length;
  } else {
    // The high kick, the overhead slam and the clothesline before the dive.
    if (M.decision(m) || !["kick", "power", "aerial"].includes(m.move)) return;
    const first = m.move === "aerial";
    key = "rebound";
    offense = m.winner;
    dt = frame.t - (first ? 16.71 : 20.25);
  }
  const open = smooth(dt, -0.26, -0.01) * (1 - smooth(dt, 0.2, 0.52));
  const tuck = smooth(dt, -0.3, -0.06) * (1 - smooth(dt, 0.24, 0.62));
  // The fingers open well ahead of the slap so the palm lands flat.
  const relax = smooth(dt, -0.45, -0.02) * (1 - smooth(dt, 0.2, 0.52));
  // On contact the palms meet the canvas even if the back lands sloped,
  // then lift off it a little as the canvas recoils. Wait for the back,
  // so the hands never reach the canvas before it.
  const flat = smooth(dt, -0.12, 0) * (1 - smooth(dt, 0.04, 0.14));
  if (!relax && !tuck) return;
  for (const [side, p] of poses.entries()) {
    const share = slapping[key][side === offense ? 0 : 1];
    if (!share) continue;
    // Hand goals are pelvis-relative in world directions. Lay the arms
    // out in the body's own frame, so they open with the fall and do not
    // reach for the canvas early: out to the side, towards the feet and a
    // little behind the back.
    const base = new Quaternion().setFromEuler(new Euler(p.pitch, 0, 0, "YXZ"));
    const mat = (p.floor || 0) - p.y;
    const press = flat * (1 - smooth(-mat, 0.17, 0.3));
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      // After a chokeslam the protective hand goes back to the throat.
      if (key === "chokeslam" && side !== offense && d !== (beat.variant || (side ? -1 : 1))) continue;
      const slap = new Vector3(d * 0.664, 0.17, -0.04).applyQuaternion(base);
      slap.y = Math.min(slap.y, slap.y + (mat + 0.062 - slap.y) * press);
      p.hands[i].lerp(slap, open * share);
      // The point of the elbow faces the mat and out past the shoulder, square
      // to the arm. Along the arm, a small wobble would roll the whole forearm.
      p.elbows[i].lerp(new Vector3(d * 0.5, 0.45, -0.7), open * share);
      p.curl[i] *= 1 - relax * share;
    }
    p.nod += 0.32 * tuck * share;
  }
}

function pairedPose(m, tracks, rigs, frame, M, member) {
  const sample = (f) =>
    rigs.map(({ scale }, side) => {
      const rest = positions(m, side, tracks[side], f.t, M, member, scale);
      return f.beat?.key ? exchange(rest, side, f, M, scale) : rest;
    });
  const poses = sample(frame);
  contact(poses, rigs, frame, m, M, sample);
  backBump(poses, frame, m, M);
  // The lower spine sits 29 mm nearer the pelvis axis in the flatter
  // bind pose. Match the back to the canvas while keeping both palm
  // targets in place. Let the shoulders take over on the first recoil.
  const { beat, u } = frame;
  if (
    beat?.landing != null &&
    flatBack(beat) &&
    ["powerbomb", "chokeslam", "suplex", "rebound", "dropkick"].includes(beat.key)
  ) {
    const dt = (u - beat.landing) * beat.length;
    const press = windowAt(dt, -0.081, 0, 0.025, beat.key === "chokeslam" ? 0.061 : 0.121);
    if (press) {
      for (const [i, p] of poses.entries()) {
        if (i === beat.offense && !["suplex", "dropkick"].includes(beat.key)) continue;
        const flatter = smooth(rigs[i].joints[1].z, -0.055, -0.026);
        const settle = ["rebound", "dropkick"].includes(beat.key) || i === beat.offense ? 0.028 : 0.018;
        const drop = press * (flatter * (settle + 0.005) - 0.005);
        p.y -= drop;
        for (const hand of p.hands) hand.y += drop;
      }
    }
  }
  return poses;
}

export function contact(poses, rigs, frame, m, M, sample) {
  const { t, beat, u } = frame;
  const actors = poses.map((p, i) => body(p, rigs[i], i));
  const [a, b] = actors;
  if (!beat && m.move === "aerial" && t > 19.56 && t < 23.4 && !M.decision(m)) {
    const diver = actors[m.winner],
      receiver = actors[1 - m.winner];
    // Model the stacked torsos. As the diver rotates into the lateral
    // press, the support shifts from the ribs to the upper chest.
    const pin = M.pin(m);
    const w = pin ? windowAt(t, 19.56, 20.16, 22.93, 23.4) : windowAt(t, 19.56, 20.16, 20.32, 20.72);
    const pad = 0.334 + 0.43 * (receiver.scale.y - 1);
    const load = pin ? smooth(t, 20.3, 20.72) : 0;
    const adjust = receiver.origin.y + pad - (0.455 * (1 - load) + M.cover[1] * diver.scale.y * load);
    diver.move(new Vector3(0, w * adjust, 0));
    if (t >= 20.25) {
      const support = new Vector3();
      diver.reach(support, receiver.origin, 1);
      diver.p.splashSupport = support;
    }
  }
  // A slam's own keyframes keep the pair apart while they are in the hold.
  separate(a, b, isSlam(beat) ? 1 - slamHold(beat, u) : isFlip(beat) ? 1 - flipHold(beat, u) : 1);
  if (!beat?.key) {
    const lock = windowAt(t, 4.68, 5.217, 6.16, 6.723);
    if (lock) {
      tie(a, b, lock);
      tie(b, a, lock);
    }
    for (const [at, side, type] of M.events(m)) {
      const gap = sample && (() => impactGap(sample, rigs, { ...frame, t: at }, side, type));
      strike(actors[side], actors[1 - side], t - at, type, false, false, gap);
    }
    if (!M.decision(m) && m.move === "power" && t > 16.6 && t < 20.1) {
      const w = windowAt(t, 16.62, 17.208, 19.45, 19.818);
      const driver = actors[m.winner],
        other = actors[1 - m.winner];
      // Rotate the two supports underneath the horizontal torso as it
      // clears the shoulders. Keep the wrist outside the body's centre.
      const over = smooth(t, 17.55, 18.42);
      const near = new Vector3(m.winner ? 1 : -1, 0, 0);
      const support = (anchor, depth) =>
        anchor
          .clone()
          .addScaledVector(near, (1 - over) * depth)
          .addScaledVector(up, -over * depth);
      driver.reach(driver.p.hands[0], support(other.waist, 0.157), w);
      driver.reach(driver.p.hands[1], support(other.shoulders[0], 0.116), w);
      driver.p.elbows[1].x -= 0.87 * windowAt(t, 17.47, 18.27, 19.45, 19.88);
    }
    return;
  }
  const { offense, key } = beat;
  const lead = actors[offense],
    receiver = actors[1 - offense];
  if (key === "rebound") return lineContact(lead, receiver, frame);
  if (key === "dropkick") return kickContact(lead, receiver, frame);
  if (key === "clinch") {
    const w = windowAt(u, 0.106, 0.221, 0.779, 0.9);
    tie(a, b, w);
    tie(b, a, w);
  } else if (key === "hold") {
    const w = windowAt(u, 0.105, 0.239, 0.755, 0.903);
    const hand = lead.chest.clone().lerp(receiver.waist, 0.42).addScaledVector(up, -0.104);
    lead.reach(lead.p.hands[0], hand, w);
    receiver.reach(receiver.p.hands[1], hand, w);
    lead.reach(lead.p.hands[1], hand.clone().lerp(receiver.shoulders[1], 0.39), w);
  } else if (isSlam(beat)) {
    slamContact(lead, receiver, beat, u);
  } else if (isFlip(beat)) {
    flipContact(lead, receiver, beat, u);
  } else if (["powerbomb", "suplex", "chokeslam"].includes(key)) {
    carry(lead, receiver, key, throwPhase(key, u, beat.length, beat.form), beat.form);
  }
  for (const [at, side, type, miss] of beat.hits) {
    const impact = { ...frame, u: at, t: t + (at - u) * beat.length };
    const gap = sample && (() => impactGap(sample, rigs, impact, side, type));
    strike(actors[side], actors[1 - side], (u - at) * beat.length, type, miss, key === "body", gap);
  }
}
