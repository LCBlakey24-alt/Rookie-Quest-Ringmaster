// Resolve paired contacts from this instant only. All distances are metres
// in ring space until a goal is transformed back into a scaled rig.
import { Matrix4, Vector3 } from "../vendor/three/three.module.min.js";
import { reactToImpact } from "./ringside-ragdoll.mjs";
import { clearBody, clearKnees } from "./ringside-collision.mjs";
import { kickContact } from "./ringside-dropkick.mjs";
import { lineContact } from "./ringside-clothesline.mjs";
import { fitPinSupport } from "./ringside-canvas.mjs";
import { fitCover } from "./ringside-pins.mjs";
import { gripSurface } from "./ringside-hands.mjs";
import { positions, exchange, poseRig } from "./ringside-pose.mjs";
import { throwPhase } from "./ringside-throws.mjs";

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
    get knees() {
      return fittedKnees();
    },
    steer(i, offset) {
      p.knees[i].x += vector(offset.clone()).x;
      knees = null;
    },
  };
}

function separate(a, b) {
  // Correct the deepest overlap, with less displacement for the heavier
  // wrestler or one already braced on the canvas. Preserve planted boots.
  const mobility = (actor) => (0.08 + smooth(actor.origin.y, 0.17, 0.63)) / actor.scale.x;
  const share = mobility(a) / (mobility(a) + mobility(b));
  clearBody(a, b, share);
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
    normal.normalize().multiplyScalar(Math.min(0.05, depth));
    a.move(normal.clone().multiplyScalar(share));
    b.move(normal.multiplyScalar(share - 1));
  }
  clearKnees(a, b);
}

// Keep the end of the glove or boot at the surface of its target. Let
// captured wind-up and follow-through take over away from contact.
function strike(a, b, dt, type, miss, bodyShot) {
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
  const distance = kick ? (low ? 0.087 : 0) : low ? 0.13 : 0.082;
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

function carry(a, b, key, t) {
  if (key !== "suplex") {
    follow(a, b, windowAt(t, 0.292, 0.409, 0.78, 0.977));
    follow(b, a, windowAt(t, 0.347, 0.423, 0.501, 0.567));
  }
  // Tuck before the wrist crosses the bend axis and let the elbow
  // unfold after the hand has let go. Cutting this at release pops the
  // elbow even if the wrist itself has a continuous trajectory.
  if (key === "suplex") b.p.elbows[0].x -= 0.57 * windowAt(t, 0.455, 0.516, 0.552, 0.608);
  const grip = windowAt(t, 0.161, 0.259, 0.514, 0.572);
  if (!grip) return;
  const lifting = smooth(t, 0.322, 0.429);
  // The IK goals are wrist pivots. Leave room between the pivot and the
  // skeleton for the receiver's soft tissue and the heel of the hand.
  const across = b.shoulders[0].clone().sub(b.shoulders[1]).normalize();
  const front = across.clone().cross(b.neck.clone().sub(b.waist)).normalize();
  const arc = Math.sin(Math.PI * lifting);
  if (key === "powerbomb") {
    // The receiver folds forward. Clear the hip creases on the way out
    // and scoop under the thighs from below, independent of chest pitch.
    const near = across.clone().cross(up).normalize();
    const spread = (0.167 + 0.091 * lifting) * b.scale.x + 0.092 * arc;
    for (const i of [0, 1]) {
      const d = i ? 1 : -1;
      const thigh = b.origin
        .clone()
        .addScaledVector(across, d * spread)
        .addScaledVector(near, 0.181 - 0.088 * lifting)
        .addScaledVector(up, 0.044 - 0.176 * lifting);
      const leg = b.hips[1 - i].clone().lerp(b.knees[1 - i], 0.27 * lifting);
      const support = leg
        .clone()
        .addScaledVector(up, -0.14)
        .addScaledVector(across, d * 0.062);
      thigh.lerp(support, lifting * lifting);
      // Follow the broad waist first, then cup the narrower, moving thigh.
      const center = b.origin
        .clone()
        .lerp(b.waist, 0.23)
        .addScaledVector(across, d * 0.071)
        .lerp(leg, lifting);
      gripSurface(a, i, thigh, center, 0.148 - 0.044 * lifting, grip);
      const cap = a.shoulders[i].clone().addScaledVector(up, 0.075 + 0.05 * lifting);
      gripSurface(b, 1 - i, cap, a.shoulders[i], 0.087, grip);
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
    a.p.elbows[1].x -= 0.42 * grip;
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
    b.p.elbows[0].x += 0.49 * grip;
  }
}

export function activePoses(m, tracks, rigs, frame, M, member = 0) {
  const sample = (f) => pairedPose(m, tracks, rigs, f, M, member);
  const poses = sample(frame);
  reactToImpact(poses, rigs, m, frame, M, sample);
  fitCover(poses, rigs, frame, m, M, body);
  fitPinSupport(poses, rigs, frame, m, M);
  return poses;
}

function pairedPose(m, tracks, rigs, frame, M, member) {
  const poses = rigs.map(({ scale }, side) => {
    const rest = positions(m, side, tracks[side], frame.t, M, member, scale);
    return frame.beat?.key ? exchange(rest, side, frame, M, scale) : rest;
  });
  contact(poses, rigs, frame, m, M);
  // The lower spine sits 29 mm nearer the pelvis axis in the flatter
  // bind pose. Match the back to the canvas while keeping both palm
  // targets in place. Let the shoulders take over on the first recoil.
  const { beat, u } = frame;
  if (
    beat?.landing != null &&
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

export function contact(poses, rigs, frame, m, M) {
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
  separate(a, b);
  if (!beat?.key) {
    const lock = windowAt(t, 4.68, 5.217, 6.16, 6.723);
    if (lock) {
      tie(a, b, lock);
      tie(b, a, lock);
    }
    for (const [at, side, type] of M.events(m)) strike(actors[side], actors[1 - side], t - at, type);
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
  } else if (["powerbomb", "suplex", "chokeslam"].includes(key)) {
    carry(lead, receiver, key, throwPhase(key, u, beat.length));
  }
  for (const [at, side, type, miss] of beat.hits)
    strike(actors[side], actors[1 - side], (u - at) * beat.length, type, miss, key === "body");
}
