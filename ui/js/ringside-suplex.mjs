// The vertical suplex, from the front facelock to the top of the lift. The
// lifter tucks the opponent's head under the near arm and takes the trunks
// with the far hand. The opponent's near arm goes over the back of the
// lifter's neck. The hips then swing up over that shoulder, which carries
// the weight, until both go down backwards together.
//
// The poses are our own keyframes for the game's fictional rigs. Like every
// throw they are a function of the throw clock alone, and they never touch
// the landing cue, the landing spot or the result.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { mix, smooth, span, view } from "./ringside-slams.mjs";

// Pelvis: [throw clock, distance from the centre, height, pitch, spine], each
// in that wrestler's own direction of travel.
export const suplexRoots = {
  lead: [
    [0, -0.94, 0.92],
    [0.16, -0.52, 0.92],
    [0.25, -0.28, 0.85, 0, 0.36],
    [0.295, -0.263, 0.808, 0, 0.425],
    [0.325, -0.245, 0.639, 0, 0.55],
    // Drive with the legs first. Unfold the spine as the hips rise.
    [0.364, -0.225, 0.772, 0, 0.449],
    [0.426, -0.17, 0.947, 0, -0.08],
    [0.471, -0.155, 0.904, 0, -0.146],
    [0.49, -0.15, 0.932, 0, -0.112],
    [0.55, -0.204, 0.75, -0.68, -0.09],
    [0.62, -0.25, 0.16, -Math.PI / 2, 0],
    [0.69, -0.25, 0.16, -Math.PI / 2, 0],
    [0.77, -0.55, 0.36, -0.65, 0.53],
    [0.85, -0.84, 0.56, 0, 0.42],
    [0.94, -0.95, 0.913],
    [1, -0.94, 0.92],
  ],
  receiver: [
    [0, -0.94, 0.92],
    [0.16, -0.68, 0.92, 0.1, 0.16],
    // Bent over with the head under the arm, the hips well back.
    // Duck before stepping in, so the head goes under the arm.
    [0.205, -0.72, 0.9, 0.75, 0.34],
    [0.25, -0.6, 0.9, 0.92, 0.34],
    [0.325, -0.56, 0.84, 1.12, 0.36],
    [0.355, -0.5, 0.98, 1.36, 0.3],
    [0.38, -0.4, 1.3, 1.85, 0.24],
    [0.41, -0.2, 1.76, 2.55, 0.16],
    [0.44, -0.06, 2.04, 3.0, 0.1],
    [0.471, -0.03, 1.987, 3.07, 0.08],
    [0.49, 0, 2.009, 3.14, 0.07],
    [0.55, 0.82, 1.6, 4.031, 0],
    [0.598, 1.5, 0.66, 4.56, 0],
    [0.62, 1.71, 0.149, 4.712, 0],
    [0.636, 1.71, 0.195, 4.712, 0],
    [0.69, 1.71, 0.151, 4.712, 0],
    [0.77, 1.5, 0.265, 5.24, 0.426],
    [0.88, 1.29, 0.565, 6.06, 0.51],
    [0.964, 1.16, 0.91, Math.PI * 2, 0.16],
    [1, 1.16, 0.92, Math.PI * 2, 0.12],
  ],
};

// How far the opponent has gone from bent over to upside down.
const over = (t) => smooth(t, 0.33, 0.425);
const nape = (actor) => middle(actor).lerp(actor.neck, 0.55);
const middle = (actor) => actor.shoulders[0].clone().lerp(actor.shoulders[1], 0.5);
const lerp3 = (a, b, x) => a.map((n, i) => mix(n, b[i], x));
// A point given from between the lifter's shoulders: towards the near side,
// up the spine and out from the chest.
const from = (lead, { across, spine, front }, [x, y, z]) =>
  middle(lead).addScaledVector(across, x).addScaledVector(spine, y).addScaledVector(front, z);
// A direction in the ring as this body's own elbow setting.
const pole = (actor, way) =>
  actor
    .local(way)
    .normalize()
    .applyAxisAngle(new Vector3(1, 0, 0), -actor.p.pitch);

// Lay the opponent's neck in the crook of the arm, whatever the two builds.
// Their shoulder rests against the lifter's chest and their head is outside it.
function fit(a, b, t) {
  const caught = span(t, 0.19, 0.265, 0.495, 0.555);
  if (!caught) return;
  const crook = from(a, view(a, false), lerp3([0.27, -0.09, 0.2], [0.27, 0, 0.17], over(t)));
  b.move(crook.sub(nape(b)).multiplyScalar(caught));
}

export function suplexContact(lead, receiver, t) {
  fit(lead, receiver, t);
  // Once let go, the draped arm lifts off in front of the chest, away from the
  // lifter's head, until the shoulders are past it.
  const clear = span(t, 0.525, 0.565, 0.612, 0.65);
  if (clear) {
    const { across, front, spine, elbow } = view(receiver, false);
    const off = receiver.shoulders[0].clone().addScaledVector(front, 0.5).addScaledVector(spine, -0.14);
    receiver.reach(receiver.p.hands[0], off.addScaledVector(across, -0.06), clear);
    elbow(0, [0.5, -0.5, 0.6], clear);
  }
  const hold = span(t, 0.161, 0.259, 0.514, 0.572);
  if (t < 0.145 || t > 0.585) return;
  const a = view(lead, false),
    b = view(receiver, false);
  const turned = over(t);

  // The facelock: over the back of the neck, round the outside of the head and
  // back under the throat.
  const neck = nape(receiver);
  // It goes on and comes off round the outside.
  const locked = span(t, 0.175, 0.265, 0.522, 0.565);
  const wrist = neck
    .clone()
    .addScaledVector(b.front, 0.15 * locked)
    .addScaledVector(a.across, 0.24 * (1 - locked));
  a.grip(0, wrist, neck, 0.12, span(t, 0.145, 0.265, 0.514, 0.572));
  const outside = neck.clone().addScaledVector(a.across, 0.14).addScaledVector(b.front, -0.05);
  const aim = outside.sub(lead.shoulders[0]);
  // The elbow rises over the ducking head, then clamps down behind it.
  aim.y += 0.6 * span(t, 0.16, 0.2, 0.225, 0.268);
  lead.p.elbows[0].lerp(pole(lead, aim), span(t, 0.145, 0.262, 0.514, 0.58));
  a.curl(0, 0.6, hold);

  // The far hand has the near side of the trunks. It rides on to the ribs as
  // the hips go up out of reach, in front of the lifter's own face.
  const side = receiver.waist.clone().lerp(receiver.neck, mix(0.05, 0.22, turned));
  const flank = side
    .clone()
    .addScaledVector(b.across, 0.15 * receiver.scale.x + 0.035)
    .addScaledVector(b.front, 0.03);
  a.grip(1, flank, side, 0.15, hold);
  a.elbow(1, lerp3([-0.6, -0.8, 0.3], [-0.4, -0.5, 0.9], turned), hold);

  // The opponent's near arm goes up over the lifter's shoulder and lies across
  // the back of the neck, with the elbow above that shoulder all the way.
  // The hand is lifted up and over, never straight through.
  const laid = lerp3([0.04, 0.14, -0.19], [-0.1, 0.12, -0.13], turned);
  const rest = from(lead, a, lerp3([0.3, 0.38, 0.16], laid, smooth(t, 0.2, 0.275)));
  b.grip(0, rest, from(lead, a, [-0.02, 0.08, -0.02]), 0.1, hold);
  const bend = from(lead, a, lerp3([0.18, 0.21, 0.06], [0.13, 0.17, -0.06], turned));
  // The elbow swings out to the side first, then up. Going straight from under
  // the arm to over it would turn the arm round in a single frame.
  const raised = pole(receiver, bend.sub(receiver.shoulders[0]));
  const swing = new Vector3(1, 0.1, -0.2).lerp(raised, smooth(t, 0.185, 0.262));
  receiver.p.elbows[0].lerp(swing, span(t, 0.145, 0.2, 0.515, 0.575));
}
