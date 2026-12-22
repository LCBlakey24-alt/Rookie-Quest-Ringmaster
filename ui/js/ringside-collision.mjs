// Clothing and muscle are approximated by capsules between the scaled
// skeleton landmarks. Resolve from this frame so scrubbing has no history.
import { Vector3 } from "../vendor/three/three.module.min.js";

const clamp = (x) => Math.max(0, Math.min(1, x));

// A capsule between the shoulders catches the inside shoulder when
// wrestlers pass head to head. The hips form a shorter, lower bar.
export function clearBody(a, b, share, weight = 1) {
  if (a.origin.distanceToSquared(b.origin) > 2.3 ** 2) return;
  const contacts = new Vector3();
  let largest = 0;
  const normal = new Vector3();
  const segment = new Vector3();
  const delta = new Vector3();
  function against(point, first, last, radius, sign) {
    segment.subVectors(last, first);
    delta.subVectors(point, first);
    const t = clamp(delta.dot(segment) / Math.max(segment.lengthSq(), 1e-8));
    delta.addScaledVector(segment, -t);
    if (delta.lengthSq() >= radius * radius) return;
    const depth = radius - delta.length();
    largest = Math.max(largest, depth);
    contacts.addScaledVector(delta, (sign * depth * depth) / Math.max(0.045, delta.length()));
  }
  for (const [x, y, sign] of [
    [a, b, 1],
    [b, a, -1],
  ]) {
    const [left, right] = y.shoulders;
    const pad = 0.09 * y.scale.x;
    against(x.head, left, right, 0.118 + pad, sign);
    against(x.neck, left, right, 0.097 + pad, sign);
    against(x.chest, left, right, 0.139 + pad, sign);
    against(x.waist, left, right, 0.124 + pad, sign);
    for (const shoulder of x.shoulders) {
      against(shoulder, left, right, 0.09 * x.scale.x + pad, sign);
      against(shoulder, y.waist, y.chest, 0.137 + 0.09 * x.scale.x, sign);
    }
    for (const hip of x.hips) against(hip, y.hips[0], y.hips[1], 0.098 * (x.scale.x + y.scale.x), sign);
  }
  if (!largest) return;
  // A shoulder can already be on the far side of a centreline. Slide
  // the trunks past each other instead of reversing at the crossing.
  normal.subVectors(a.origin, b.origin).lerp(delta.subVectors(a.chest, b.chest), 0.75);
  normal.y = 0;
  normal.normalize().multiplyScalar(largest * 1.72);
  normal.addScaledVector(contacts, 0.22 / largest);
  normal.clampLength(0, Math.min(largest * 1.49, 0.186)).multiplyScalar(weight);
  a.move(normal.clone().multiplyScalar(share));
  b.move(normal.multiplyScalar(share - 1));
}

// Steer a knee sideways in the hip's bend plane, leaving both ankle
// goals fixed. The leg solver enforces shin length and the bend limits.
export function clearKnees(a, b, share = 1) {
  // Blend out while one wrestler goes inverted or the pair separates.
  const upright = clamp((1.1 - Math.max(Math.abs(a.p.pitch), Math.abs(b.p.pitch))) / 0.2);
  const weight = share * upright * clamp((1.04 - a.origin.distanceToSquared(b.origin)) / 0.15);
  if (!weight) return;
  const x = a.knees,
    y = b.knees;
  const gap = 0.083 * (a.scale.x + b.scale.x);
  const delta = new Vector3();
  for (const i of [0, 1])
    for (const j of [0, 1]) {
      delta.subVectors(x[i], y[j]);
      if (delta.lengthSq() >= gap * gap) continue;
      const depth = gap - delta.length();
      // Keep opposing lead knees on their original sides, including
      // when their centres would be coincident in the authored pose.
      if (i === j) {
        const lane = a.shoulders[i]
          .clone()
          .sub(a.shoulders[1 - i])
          .setY(0)
          .normalize();
        const opening = clamp(1 - delta.length() / gap);
        delta.addScaledVector(lane, 0.32 * opening);
      }
      delta.multiplyScalar(weight * Math.min(6, (3.5 * depth) / Math.max(0.03, delta.length())));
      a.steer(i, delta);
      b.steer(j, delta.negate());
    }
}
