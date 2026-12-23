// The hand pivots follow the original 17 body joints in both meshes.
// Build rotations in the palm's own frame so the two builds and the
// mirrored hand share angles without sharing positions or bone lengths.
import { Matrix4, Quaternion, Vector3 } from "../vendor/three/three.module.min.js";

export const jointCount = 47;
const cache = new WeakMap();
const radians = Math.PI / 180;
const down = new Vector3(0, -1, 0);
function smooth(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

// How far the forearm turns the hand from its neutral, thumb up, in
// degrees: pronation turns the palm down, supination turns it up. The rig
// has no forearm twist bone, so any turn shows at the wrist, and the skin
// there pinches into a narrow neck well before half a turn.
export const forearm = { pronation: 80, supination: 80 };
// A palm laid flat on the canvas rolls onto its back over this span of
// requested turn, so the forearm never has to go past its range.
const roll = { from: 60 * radians, span: 95 * radians };

// Turn of a rotation about one of its own axes, from -pi to pi.
function twistOf(q, axis) {
  const angle = 2 * Math.atan2(q.x * axis.x + q.y * axis.y + q.z * axis.z, q.w);
  return angle > Math.PI ? angle - 2 * Math.PI : angle < -Math.PI ? angle + 2 * Math.PI : angle;
}

function calibrate(rest, i) {
  const s = i ? -1 : 1;
  const wrist = 7 + 6 * i,
    first = 17 + 15 * i;
  const forward = rest[first + 6].clone().sub(rest[wrist]).normalize();
  const across = rest[first + 3]
    .clone()
    .sub(rest[first + 12])
    .projectOnPlane(forward)
    .normalize();
  const palm = forward.clone().cross(across).multiplyScalar(s);
  const axis = across.clone().multiplyScalar(-s);
  const local = (f, p, a) =>
    forward.clone().multiplyScalar(f).addScaledVector(palm, p).addScaledVector(across, a).normalize();
  const palmFrame = new Quaternion()
    .setFromRotationMatrix(new Matrix4().makeBasis(forward, palm, axis))
    .invert();
  const joints = [];
  for (let finger = 0; finger < 5; finger++) {
    const last = [new Quaternion(), new Quaternion()];
    for (let part = 0; part < 3; part++) {
      const index = first + finger * 3 + part;
      const start = index - (part === 2 ? 1 : 0);
      const direction = rest[start + 1].clone().sub(rest[start]).normalize();
      const poses = [0, 1].map((closed) => {
        let q;
        if (finger === 0) {
          // Oppose the thumb across the outside of the bent fingers.
          const path = closed
            ? [
                [19, 36, 13],
                [32, 28, -16],
                [12, 3, -30],
              ]
            : [
                [22, 10, 28],
                [35, 7, 28],
                [26, 10, 17],
              ];
          if (part === 2) direction.copy(local(27, 16, 13));
          q = new Quaternion().setFromUnitVectors(direction, local(...path[part]));
        } else {
          // Absolute angles in the palm plane, including the slight curl
          // already present in the source mesh. Keep the knuckle fan when open.
          const flex = Math.atan2(direction.dot(palm), direction.dot(forward)) + (part === 2 ? 0.13 : 0);
          const angle = closed ? [77, 171, 222][part] + finger * 1.5 : [2, 7, 11][part];
          q = new Quaternion().setFromAxisAngle(axis, angle * radians - flex);
          if (closed)
            q.multiply(
              new Quaternion().setFromUnitVectors(
                direction,
                direction.clone().projectOnPlane(axis).normalize(),
              ),
            );
        }
        // Interpolate each joint relative to its parent. Blending absolute
        // tip rotations would reverse the last phalanx past half a turn.
        const relative = last[closed].invert().multiply(q);
        last[closed] = q;
        return relative;
      });
      joints.push({ index, parent: part ? index - 1 : wrist, finger, poses });
    }
  }
  return { wrist, s, forward, palm, palmFrame, joints };
}

// Store the contact surface in the gripping wrestler's own rig space.
// This is attached to the sampled pose, never shared between frames.
export function gripSurface(actor, i, wrist, center, radius, weight) {
  const local = new Vector3();
  actor.reach(local, center, 1);
  actor.reach(actor.p.hands[i], wrist, weight);
  const surfaces = (actor.p.grips ??= []);
  // A hand on its way from one hold to the next still faces the first, in the
  // same measure as the wrist does. Dropping it here would snap the palm round.
  const held = surfaces[i];
  if (held?.weight) {
    const both = 1 - (1 - held.weight) * (1 - weight);
    const share = weight / both;
    local.lerpVectors(held.center, local, share);
    radius = held.radius + (radius - held.radius) * share;
    weight = both;
  }
  surfaces[i] = { center: local, radius, weight };
}

// Set the heel of the palm against the curved surface. The elbow solver
// may have left the wrist short, so work from its actual position.
function fitPalm(spin, hand, matrix, at, surface, weight) {
  const { forward, palm } = hand;
  const inward = surface.center.clone().sub(at);
  const distance = Math.max(inward.length(), 0.001);
  inward.divideScalar(distance);
  const f = forward.clone().transformDirection(matrix);
  const n = palm.clone().applyQuaternion(spin).transformDirection(matrix);
  // A bounded turn avoids a sudden half revolution if a hand passes
  // behind the target. The flexion axis follows this turn.
  // Letting go, a palm stops following what has already passed behind it.
  weight *= 1 - (1 - weight ** 4) * (1 - smooth((inward.dot(n) + 0.45) / 0.6));
  const side = f.clone().cross(n);
  const turn = Math.atan2(inward.dot(side), Math.max(0.5, inward.dot(n)));
  const rolled = 0.86 * weight * turn;
  spin.premultiply(new Quaternion().setFromAxisAngle(forward, rolled));
  // Distance from the wrist to the centre of the knuckle fan.
  const depth = 0.111;
  const gap = surface.radius + 0.022;
  const aim = (distance * distance + depth * depth - gap * gap) / (2 * distance * depth);
  const error =
    Math.asin(Math.max(-0.3, Math.min(0.78, aim))) - Math.asin(Math.min(1, Math.max(-1, f.dot(inward))));
  // Pointed straight at the hold, the forearm has no side to bend towards, so
  // the wrist hinges the way its own palm faces.
  const hinge = side.multiplyScalar(Math.cos(rolled)).addScaledVector(n, -Math.sin(rolled));
  const axis = f.cross(inward).addScaledVector(hinge, 0.35 * (1 - smooth(f.length() / 0.8)));
  const bend = weight * Math.max(-0.81, Math.min(0.76, error)) * smooth(axis.length() / 0.48);
  const local = new Quaternion().setFromRotationMatrix(matrix).invert();
  axis.normalize().applyQuaternion(local);
  spin.premultiply(new Quaternion().setFromAxisAngle(axis, bend));
}

export function poseHands(m, rest, p) {
  let rig = cache.get(rest);
  if (!rig) {
    rig = [calibrate(rest, 0), calibrate(rest, 1)];
    cache.set(rest, rig);
  }
  const spin = new Quaternion(),
    turn = new Quaternion(),
    delta = new Matrix4(),
    shift = new Vector3();
  // A local rotation about a bind pivot followed by the parent's transform.
  function rotate(index, parent, q) {
    const origin = rest[index];
    shift.copy(origin).applyQuaternion(q).negate().add(origin);
    delta.makeRotationFromQuaternion(q).setPosition(shift);
    m[index].multiplyMatrices(m[parent], delta);
  }
  for (let i = 0; i < 2; i++) {
    const { wrist, s, forward, palmFrame, joints } = rig[i];
    shift.copy(rest[wrist]).applyMatrix4(m[wrist]);
    const height = shift.y + p.y - (p.canvasFloor?.(shift.x, shift.z) ?? p.floor ?? 0);
    // Open earlier when falling backwards. A wrestler leaning forward for
    // the leg hook needs to keep that grip clear of the mat.
    const reach = 0.15 + 0.29 * Math.max(smooth(-Math.sin(p.pitch)), p.posting?.[i] ?? 0);
    // A hand that holds on all the way down does not let go to post.
    const brace = (1 - smooth((height - 0.19) / reach)) * (1 - (p.clutch?.[i] ?? 0));
    let over = 0;
    spin.setFromAxisAngle(forward, s * p.roll[i]);
    const surface = p.grips?.[i];
    const touch = surface ? surface.weight * (1 - brace) : 0;
    // Hooked fingers keep their hold without the palm facing it.
    const facing = touch * (1 - (surface?.hooked ?? 0));
    if (facing) fitPalm(spin, rig[i], m[wrist], shift, surface, facing);
    if (brace > 0) {
      // Spread the palm towards the canvas as the wrestler posts, or the
      // official counts. Use the solved wrist height, not the requested one.
      const f = forward.clone().transformDirection(m[wrist]);
      f.set(f.x, 0, Math.max(0.32, f.z)).normalize();
      // On the back, the forearms fan out past the head. Follow the
      // sweep through the side instead of folding the fingers back.
      if (p.pinRest) {
        const angle = Math.atan2(s * f.x, f.z);
        const sweep = angle + (2.89 - angle) * p.pinRest;
        f.set(s * Math.sin(sweep), 0, Math.cos(sweep));
      }
      f.y = -0.087;
      f.normalize();
      const normal = down.clone().projectOnPlane(f).normalize();
      const orient = new Quaternion().setFromRotationMatrix(
        new Matrix4().makeBasis(f, normal, f.clone().cross(normal)),
      );
      const base = new Quaternion().setFromRotationMatrix(m[wrist]);
      const target = base.invert().multiply(orient).multiply(palmFrame);
      // With the forearm laid out overhead, or wherever a limp arm falls, a
      // flat palm may need more turn than the forearm has. The hand rolls
      // onto its back instead, further the more turn the palm would need.
      const turned = s * twistOf(target, forward);
      over =
        Math.max(p.pinRest ?? 0, p.limp ?? 0) *
        (smooth((turned - roll.from) / roll.span) - smooth((-turned - roll.from) / roll.span));
      if (over) target.multiply(turn.setFromAxisAngle(forward, -s * Math.PI * over));
      spin.slerp(target, brace);
      over = Math.abs(over) * brace;
    }
    // Nothing else may turn the hand past the forearm's range.
    const turned = (s * twistOf(spin, forward)) / radians;
    const kept = Math.min(forearm.pronation, Math.max(-forearm.supination, turned));
    if (kept !== turned) spin.multiply(turn.setFromAxisAngle(forward, s * (kept - turned) * radians));
    rotate(wrist, wrist, spin);
    // A hand resting on its back relaxes into a loose curl.
    const curl = p.curl[i] * (1 - brace) + 0.3 * over;
    let flex = curl;
    for (const { index, parent, finger, poses } of joints) {
      if (touch && parent === wrist) {
        // Probe each open finger separately. Its pad stops closing when
        // it meets the surface, while the shorter fingers can hook around.
        const root = rest[index].clone().applyMatrix4(m[wrist]);
        const pad = rest[index + 2].clone().applyMatrix4(m[wrist]);
        const length = Math.max(0.025, pad.distanceTo(root));
        const gap = pad.distanceTo(surface.center) - surface.radius - 0.031;
        const close = Math.max(0.04, Math.min(0.62, 0.12 + gap / (2.4 * length)));
        flex = curl + touch * (close - curl);
      }
      // The small fingers catch first. The thumb comes over the grip last.
      const amount = flex + flex * (1 - flex) * (finger === 0 ? -0.52 : (finger - 2) * 0.13);
      rotate(index, parent, spin.slerpQuaternions(poses[0], poses[1], amount));
    }
  }
}
