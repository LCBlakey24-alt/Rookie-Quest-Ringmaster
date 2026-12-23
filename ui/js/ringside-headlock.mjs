// The side headlock, the standing hold a technical wrestler grinds the pace
// down with. From the tie-up both turn towards the hard camera. The attacker
// pulls the head down under the near arm, takes their own wrist and leans on
// it. The opponent is bent over beside them, one arm round the back of the
// waist and the other hand pushing at the hip, and the two shuffle round until
// the head is let go.
//
// The poses are our own keyframes for the game's fictional rigs. They are a
// function of the exchange clock alone and never touch the result.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { footwork } from "./ringside-footwork.mjs";
import { mix, span, track, view } from "./ringside-slams.mjs";

// Attacker's space: X from their corner towards the opponent, Z to their
// right. Rows are [clock, X, Z, height, turn to the camera, pitch, spine].
const lead = track([
  [0, -0.5, 0, 0.92, 0, 0, 0.08],
  [0.12, -0.42, 0, 0.9, 0, 0, 0.14],
  [0.2, -0.33, 0.02, 0.885, 0.3, 0, 0.22],
  [0.3, -0.24, 0.1, 0.875, 1.4, 0, 0.16],
  [0.74, -0.24, 0.1, 0.875, 1.4, 0, 0.16],
  [0.82, -0.38, 0.08, 0.895, 0.6, 0, 0.12],
  [0.88, -0.52, 0.02, 0.915, 0, 0, 0.1],
  [1, -0.5, 0, 0.92, 0, 0, 0.08],
]);
const receiver = track([
  [0, 0.5, 0, 0.92, 0, 0, 0.08],
  [0.12, 0.43, 0, 0.9, 0, 0, 0.16],
  [0.2, 0.42, -0.08, 0.89, 0.2, 0.34, 0.34],
  [0.3, 0.4, -0.24, 0.88, 0.8, 0.86, 0.46],
  [0.74, 0.4, -0.24, 0.88, 0.8, 0.86, 0.46],
  [0.82, 0.47, -0.14, 0.89, 0.4, 0.36, 0.34],
  [0.88, 0.56, -0.02, 0.905, 0, 0.05, 0.18],
  [1, 0.5, 0, 0.92, 0, 0, 0.08],
]);

// The attacker cranks the hold twice. In between, the opponent pushes up.
const crank = (u) => span(u, 0.36, 0.4, 0.43, 0.49) + span(u, 0.57, 0.61, 0.64, 0.7);
const resist = (u) => span(u, 0.46, 0.51, 0.53, 0.59);
export const headlockHold = (u) => span(u, 0.13, 0.21, 0.82, 0.9);

export function headlock(stance, leads, { beat, u }, scale) {
  const m = beat.offense ? -1 : 1;
  const rows = leads ? lead : receiver;
  const s = leads ? 1 : -1;
  const at = (r) => {
    const [X, z, y, turn, pitch, spine] = rows(r);
    // The pair turns together as they struggle for footing.
    const about = 0.34 * Math.sin((2 * Math.PI * (r - 0.3)) / 0.44) * span(r, 0.28, 0.4, 0.62, 0.74);
    const c = Math.cos(about),
      n = Math.sin(about);
    const Z = m * z;
    return {
      x: s * (X * c + Z * n),
      z: s * (Z * c - X * n),
      y,
      yaw: about - s * m * turn,
      pitch,
      spine,
    };
  };
  const p = { ...stance, ...at(u) };
  footwork(p, (t) => at(t / beat.length), u * beat.length, scale);
  const held = headlockHold(u),
    pull = crank(u),
    push = resist(u);
  const tired = beat.fatigue[leads ? beat.offense : 1 - beat.offense];
  if (leads) {
    p.spine += 0.1 * pull - 0.07 * push;
    p.twist += m * (0.12 * held - 0.24 * pull + 0.1 * push);
    p.look += m * 0.3 * held;
    p.nod += 0.12 * held + 0.1 * pull;
    p.y -= 0.02 * pull;
  } else {
    p.pitch -= 0.13 * push - 0.05 * pull;
    p.y -= 0.03 * pull - 0.02 * push;
    p.nod += 0.1 * held;
    // The guard goes down with the shoulders. Left at standing height, the
    // hands would be jammed against the wrestler's own face.
    const bent = Math.min(1, p.pitch / 0.8);
    for (const i of [0, 1]) p.hands[i].lerp(new Vector3((i ? -1 : 1) * 0.27, -0.1, 0.62), bent);
  }
  p.spine += 0.05 * tired * (1 - held);
  p.exertion = Math.min(1, tired + 0.3 * held * (pull + push));
  return p;
}

const middle = (actor) => actor.shoulders[0].clone().lerp(actor.shoulders[1], 0.5);
// From between the attacker's shoulders: towards the opponent, up the spine and
// out from the chest.
const from = (a, [x, y, z]) =>
  middle(a.actor).addScaledVector(a.across, x).addScaledVector(a.spine, y).addScaledVector(a.front, z);

export function headlockContact(leader, opponent, beat, u) {
  const mirrored = beat.offense === 1;
  const a = view(leader, mirrored);
  const held = headlockHold(u),
    pull = crank(u);
  if (!held) return;
  // Whatever the two builds, the neck lies in the crook of the arm.
  // It comes round the front of the chest to get there, and leaves the same way.
  const under = span(u, 0.2, 0.31, 0.73, 0.83);
  const round = Math.sin(Math.PI * under);
  const thick = opponent.scale.x - 1;
  const crook = from(a, [
    mix(0.12, 0.3 + 0.12 * thick, under) + 0.08 * round,
    mix(0, -0.2, under) - 0.02 * pull,
    mix(0.5, 0.14, under) + 0.1 * round,
  ]);
  const nape = middle(opponent).lerp(opponent.neck, 0.7);
  opponent.move(crook.sub(nape).multiplyScalar(span(u, 0.13, 0.21, 0.82, 0.9)));
  // Their near side is the other hand from the attacker's.
  const b = view(opponent, !mirrored);
  const neck = middle(opponent).lerp(opponent.neck, 0.7);

  // Over the back of the neck, round the outside of the head and back in
  // front of the chest, where the other hand takes the wrist. That hand waits
  // low and wide until the head has gone by.
  const lock = span(u, 0.12, 0.2, 0.83, 0.9);
  const wrist = from(a, [0.13, -0.31, 0.4]);
  // Up and over the head as it comes in, not through it.
  const over = span(u, 0.12, 0.18, 0.24, 0.31) + span(u, 0.73, 0.79, 0.85, 0.91);
  a.grip(0, wrist.clone().lerp(from(a, [0.42, 0.24, 0.3]), over), neck, 0.13, lock);
  a.elbow(0, [1, -0.1, 0.45], lock);
  a.curl(0, 0.75, lock);
  const wait = span(u, 0.12, 0.18, 0.84, 0.91);
  const clasp = span(u, 0.25, 0.32, 0.74, 0.8);
  a.hand(1, from(a, [-0.24, -0.36, 0.26]), wait);
  a.grip(1, from(a, [0.02, -0.33, 0.36]), wrist, 0.05, clasp);
  a.elbow(1, [-0.9, -0.7, 0.1], wait);

  // One arm goes round behind the back to the far side of the waist.
  const clear = span(u, 0.2, 0.27, 0.77, 0.84);
  const behind = 1 - span(u, 0.26, 0.34, 0.7, 0.78);
  const waist = leader.origin.clone().lerp(leader.waist, 0.62);
  const far = waist
    .clone()
    .addScaledVector(a.across, mix(-0.13, 0.3, behind))
    .addScaledVector(a.front, mix(-0.15, -0.24, behind));
  b.grip(0, far, waist, 0.14, clear);
  // The other hand pushes at the front of the near thigh. Bent over, the elbow
  // of the usual guard would turn right round as the hand passes underneath,
  // so it goes out to the side first.
  const thigh = a.thigh(0, 0.3);
  const along = a.thigh(0, 1).sub(thigh).normalize();
  const out = a.front.clone().addScaledVector(a.across, 0.7);
  out.addScaledVector(along, -out.dot(along)).normalize();
  const push = thigh.clone().addScaledVector(out, 0.11 + 0.08 * leader.scale.x);
  b.grip(1, push, thigh, 0.06 + 0.06 * leader.scale.x, span(u, 0.24, 0.33, 0.73, 0.8));
  b.elbow(1, [-0.95, -0.1, 0.2], span(u, 0.12, 0.2, 0.8, 0.88));
}
