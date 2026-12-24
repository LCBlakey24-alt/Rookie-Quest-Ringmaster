// All camera targets come from this instant's solved pose, never a previous
// frame. Changing playback speed, scrubbing, or replaying an edit stays exact.
import * as T from "../vendor/three/three.module.min.js";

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
  if (!upright.includes(key) && !opening && !(impact && (fall || (finish && m.move !== "aerial"))))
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
  if (fall || finish) {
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
