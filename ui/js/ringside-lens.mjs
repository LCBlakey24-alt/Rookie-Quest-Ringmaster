// All camera targets come from this instant's solved pose, never a previous
// frame. Changing playback speed, scrubbing, or replaying an edit stays exact.
import * as T from "../vendor/three/three.module.min.js";
import { ring } from "./ring-plan.mjs";
import { chargeCorner, chargeTimes, isCharge } from "./ringside-charge.mjs";
import { chaseRopes, chaseTimes, isChase } from "./ringside-chase.mjs";
import { downTime, isDown } from "./ringside-down.mjs";

const { lerp: mix } = T.MathUtils;

const ease = (t, a, b) => {
  const u = T.MathUtils.clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
const lifts = ["suplex", "powerbomb", "chokeslam"];
const upright = ["clinch", "hold", "flurry", "body", "counter", "knee", "turn", "drag", "wristlock"];
const unitY = new T.Vector3(0, 1, 0);

// Reserve the clock above and the desk below. Solve for the shortest
// distance along the optical axis that keeps the protected points inside
// these bounds, accounting for the different depth of each wrestler.
export function framePair(camera, aim, yaw, pitch, distance, points) {
  const slope = Math.tan((camera.fov * Math.PI) / 360);
  const eye = new T.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  );
  const right = new T.Vector3().crossVectors(unitY, eye).normalize();
  const up = new T.Vector3().crossVectors(eye, right);
  const d = new T.Vector3();
  for (const { point, radius } of points) {
    d.subVectors(point, aim);
    const y = d.dot(up);
    const range = Math.max(
      (Math.abs(d.dot(right)) + radius) / (camera.aspect * 0.91),
      (y + radius) / 0.8,
      (radius - y) / 0.625,
    );
    distance = Math.max(distance, d.dot(eye) + radius + range / slope);
  }
  camera.position.copy(aim).addScaledVector(eye, distance);
  camera.lookAt(aim);
  return distance;
}

function landmark(actor, index) {
  const { body } = actor;
  return actor.joint(index).multiply(body.scale).applyQuaternion(body.quaternion).add(body.position);
}

// Down to somebody who stays on the mat, with the other one in the picture, and up
// again as they get to their feet. It takes over from whichever shot was on.
export function floorLens(camera, actors, sample, impact) {
  const { beat } = sample;
  if (!isDown(beat)) return false;
  const { hinge, hold, sides } = beat.down;
  const t = downTime(sample);
  const fell = beat.landing * beat.length;
  const up = Math.max(...sides.map((s) => s?.up ?? 0));
  const there =
    ease(t, fell + 0.75, fell + 1.9) * (1 - ease(t, up + 0.35, Math.min(up + 1.7, hinge + hold + 0.5)));
  const blend = there * ease(up - fell, 1.3, 2.3);
  if (!blend) return false;
  const eye = camera.position.clone(),
    look = camera.quaternion.clone();
  const lies = 1 - beat.offense;
  const [low, high] = [actors[lies], actors[1 - lies]];
  const [hips, head] = [low.body.position, landmark(low, 4)];
  // Broadside to the body, from this side of the ring.
  const along = head.clone().sub(hips).setY(0);
  const side = Math.sign(along.x) || 1;
  const broad = Math.atan2(-along.z * side, Math.max(0.12, along.x * side));
  const yaw = T.MathUtils.clamp(broad, -0.62, 0.62) * (impact ? 1 : 0.8);
  const body = hips.clone().lerp(head, 0.35);
  const aim = body
    .clone()
    .lerp(high.body.position, 0.36)
    .setY(impact ? 0.66 : 0.78);
  const points = [
    { point: head, radius: 0.2 },
    { point: hips, radius: 0.24 },
    { point: hips.clone().sub(along.setLength(0.72)).setY(0.12), radius: 0.12 },
    { point: landmark(high, 4), radius: 0.2 },
    { point: high.body.position.clone().setY(0.3), radius: 0.2 },
  ];
  framePair(camera, aim, yaw, impact ? 0.13 : 0.24, impact ? 2.7 : 3.5, points);
  camera.position.lerp(eye, 1 - blend);
  camera.quaternion.slerp(look, 1 - blend);
  return blend > 0.5;
}

// Direct the camera over the attacker's shoulder on punches, around
// towards a side-on view on the duck, and low beside the mat on a fall.
// Stay on the same side of the line so left and right never swap on air.
export function ringsideLens(camera, actors, m, sample, M, impact) {
  const { t, beat, u } = sample;
  const key = beat?.key;
  const opening = !key && t >= 4.34 && t < 11.42;
  const finish = !key && !M.decision(m) && t >= 15.44 && t < 23.22;
  // Retain the crane shot for aerial takeoff and the runway during tags.
  const fall = lifts.includes(key) || key === "cover" || key === "dropkick" || key === "rebound";
  const chase = isChase(beat),
    charge = isCharge(beat);
  if (
    !upright.includes(key) &&
    !chase &&
    !charge &&
    !opening &&
    !(impact && (fall || (finish && m.move !== "aerial")))
  )
    return null;

  const attacker = key ? beat.offense : opening ? +(t >= 8.78) : m.winner;
  const sign = attacker ? -1 : 1;
  const heads = actors.map((actor) => landmark(actor, 4));
  const centre = actors[0].body.position.clone().lerp(actors[1].body.position, 0.5);
  const headCentre = heads[0].clone().lerp(heads[1], 0.5);
  const aim = centre.clone().lerp(headCentre, 0.39);
  const protectedPoints = heads.map((point) => ({ point, radius: 0.196 }));
  const approach = key ? ease(u, 0.03, 0.28) * (1 - ease(u, 0.76, 1)) : 1;
  let pitch = impact ? -0.048 : 0.077;
  let yaw = sign * (impact ? 0.38 : -0.38);
  let distance = impact ? 1.98 : 2.52;
  let shot = "exchange";
  if (chase) {
    // Wide and still while somebody runs, so the speed is theirs and not the
    // camera's, and in with them for the last few steps and the landing.
    shot = "run";
    const { whip, second } = chaseTimes(beat);
    const t = u * beat.length - beat.hits[0][0] * beat.length;
    const wide = ease(t, whip, whip + 0.9) * (1 - ease(t, second + 0.1, second + 0.95));
    const [far] = chaseRopes(beat);
    const reach = 1.94 + 0.7 * ring.grow;
    aim.lerp(new T.Vector3(0, 0.95, 0), wide);
    const low = ease(t, 0, 0.4) * (1 - ease(t, 1.1, 2));
    aim.y = mix(aim.y, 0.95, wide) - 0.34 * low;
    yaw = -0.42 * far.x * far.z * (impact ? 1.35 : 1);
    pitch = (impact ? 0.05 : 0.12) + 0.05 * wide + 0.08 * low;
    distance = 3.7;
    for (const [i, { body }] of actors.entries()) {
      const way = i ? -1 : 1;
      const rope = new T.Vector3(way * far.x * reach, 0.75, way * far.z * reach);
      protectedPoints[i].point.lerp(rope, wide);
      protectedPoints.push({ point: body.position.clone().setY(0.4).lerp(rope, wide), radius: 0.2 });
    }
  } else if (charge) {
    // Back far enough for the whole run across, then on to that corner and wait
    // there for the other one to arrive. Always from a little inside the ring, so
    // the wrestler is not looking away from it with a post in front of them.
    shot = "corner";
    const when = chargeTimes(beat);
    const t = u * beat.length - when.hit;
    const { x: side } = chargeCorner(beat);
    const wide =
      ease(t, when.whip - 0.3, when.whip + 0.6) * (1 - ease(t, when.crash + 0.7, when.crash + 1.5));
    const there = ease(t, when.go, when.pads + 0.3);
    const low = ease(t, 0, 0.4) * (1 - ease(t, 1.1, 2));
    const reach = side * (2.95 + ring.corner);
    aim.lerp(new T.Vector3(mix(side * 0.9, side * (1.55 + 0.8 * ring.corner), there), 1.05, 0), wide);
    aim.y = mix(aim.y, 1.05, wide) - 0.34 * low;
    yaw = -side * mix(0.3, impact ? 0.66 : 0.5, there * wide) * mix(0.7, 1, wide);
    pitch = (impact ? 0.04 : 0.1) + 0.04 * wide + 0.08 * low;
    distance = 3.6;
    const ends = [new T.Vector3(mix(-side * 0.7, side * 0.35, there), 1.6, 0), new T.Vector3(reach, 1.72, 0)];
    for (const [i, { body }] of actors.entries()) {
      const end = ends[i];
      protectedPoints[i].point.lerp(end, wide);
      protectedPoints.push({
        point: body.position.clone().setY(0.4).lerp(end.clone().setY(0.35), wide),
        radius: 0.2,
      });
    }
  } else if (fall || finish) {
    shot = "landing";
    const dt = key ? (u - beat.landing) * beat.length : t - 20.25;
    const low = ease(dt, -0.25, 0.29) * (1 - ease(dt, 0.85, 1.98));
    const pin = key === "cover" || (!key && t >= 20.25);
    const arch = key === "suplex";
    const lift = key ? lifts.includes(key) : m.move === "power";
    const high = lift ? ease(dt, -2.2, -1.07) * (1 - ease(dt, -0.36, 0.18)) : 0;
    // Pull out before extension. A boot changing direction at 9 m/s
    // must not drag the lens out and back in a couple of frames.
    const wide = lift ? ease(dt, -2.35, -1.16) * (1 - ease(dt, -0.05, 1.05)) : 0;
    const mat = pin ? ease(dt, -0.29, 0.33) * (key ? 1 - ease(u, 0.68, 0.9) : 1) : low;
    const both = arch || key === "dropkick";
    aim.y = 0.98 + (arch ? 0.59 : 0.32) * high - mat * (both || pin ? 0.56 : 0.27);
    pitch = 0.072 + (pin ? 0.42 : 0.2) * mat;
    yaw = sign * ((arch ? -0.24 : 0.29) + (pin ? 0.46 : -0.085) * mat);
    // The chokeslam lands a body length out in front of the attacker.
    const room = arch ? 1.91 : key === "chokeslam" ? 1.6 : 0.99;
    distance = 4.19 + room * wide - mat * (pin ? 1.01 : 0.16);
    if (key === "dropkick") distance += 0.83 * ease(dt, -1.15, -0.33) * (1 - ease(dt, 0.9, 2));
    // Waist and head define the visible trunk throughout a landing.
    for (const actor of actors) protectedPoints.push({ point: actor.body.position, radius: 0.115 });
  } else if (beat?.trade) {
    // An exchange of blows covers ground. Stay square on to the two of them
    // wherever it goes, far enough back to see the feet under them, and come
    // in close once they have settled in to it.
    shot = "fight";
    const [a, b] = actors.map((actor) => actor.body.position);
    const facing = a.x > b.x ? -1 : 1;
    yaw = Math.atan2(facing * (a.z - b.z), facing * (b.x - a.x)) + sign * (impact ? 0.34 : -0.27);
    yaw += sign * 0.09 * (approach - 0.5);
    const near = ease(u, 0.15, 0.44) * (1 - ease(u, 0.7, 0.86));
    aim.y = impact ? 1.2 : 1 + 0.16 * near;
    pitch = impact ? 0.02 : 0.1 - 0.03 * near;
    distance = impact ? 2.5 : 3.3 - 0.8 * near;
    const low = impact ? 0.8 : 1.3 - (1.16 - 0.56 * near) * ease(u, 0, 0.13) * (1 - ease(u, 0.88, 1));
    for (const { x, z } of [a, b]) protectedPoints.push({ point: new T.Vector3(x, low, z), radius: 0.16 });
  } else {
    const kicks = key === "knee" || key === "body" ? 1 : opening ? ease(t, 9.61, 10.44) : 0;
    const close = key === "clinch" || key === "hold" || (opening && t < 6.68);
    const miss = key === "counter" && beat.hits.find((h) => h[3]);
    const reverse = miss ? ease((u - miss[0]) * beat.length, -0.47, 0.69) : 0;
    const spread = Math.abs(actors[0].body.position.x - actors[1].body.position.x);
    aim.y = 1.34 - 0.175 * kicks + (headCentre.y - 1.64) * 0.32;
    if (miss) {
      shot = "counter";
      yaw *= 1 - 1.76 * reverse;
    } else if (close) {
      shot = "lock";
      yaw *= -1.19;
      pitch += 0.042;
    } else if (kicks) {
      shot = "body";
      yaw *= 1 - 0.49 * kicks;
      distance += 0.65 * kicks;
    }
    yaw += sign * 0.102 * (approach - 0.5);
    const easeIn = opening ? ease(t, 4.4, 6.33) : approach;
    distance += (1 - easeIn) * (impact ? 0.31 : 1.12) + 0.58 * Math.max(0, spread - 1.34);
    if (miss) distance = Math.max(distance, 2.59);
    if (kicks) distance = Math.max(distance, 2.25 + 0.9 * kicks);
  }
  return { shot, distance: framePair(camera, aim, yaw, pitch, distance, protectedPoints) };
}
