import { Matrix4, Quaternion, Vector3, Euler } from "../vendor/three/three.module.min.js";
import { chargeCorner, chargePose, isCharge } from "./ringside-charge.mjs";
import { later } from "./ringside-down.mjs";
import { chasePose, chaseRopes, isChase } from "./ringside-chase.mjs";
import { clothesline, linePath, runShare, runUp } from "./ringside-clothesline.mjs";
import { travel } from "./ringside-movement.mjs";
import { dropkick } from "./ringside-dropkick.mjs";
import { poseHands } from "./ringside-hands.mjs";
import clips from "./ringside-clips.mjs";
import {
  sample,
  footwork,
  transitionSteps,
  bootFloor,
  rampHeight,
  walkPosition,
} from "./ringside-footwork.mjs";
import { heft, poise, settleHips, stride, swingArms, walk, worn } from "./ringside-gaits.mjs";
import { throwPhase } from "./ringside-throws.mjs";
import { pressLimbs, pressPose } from "./ringside-press.mjs";
import { suplexRoots } from "./ringside-suplex.mjs";
import { isSlam, slamPose, slamLine, slamSettle } from "./ringside-slams.mjs";
import { chokeLine, chokePose, chokeSettle, lane as chokeLane, mirrored } from "./ringside-chokeslam.mjs";
import { back, enter, gate, leave, reachOut, through, waiting, withdraw } from "./ringside-corner.mjs";
import { headlock } from "./ringside-headlock.mjs";
import { flipPose, isFlip } from "./ringside-flips.mjs";
import { countOutside, isOutside, officialOutside, outsideFloor, outsidePose } from "./ringside-outside.mjs";
import { isTrade, officialTrade, tradePose } from "./ringside-brawl.mjs";
import { soleDepth } from "./ringside-boots.mjs";
import { cage, ring } from "./ring-plan.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const rot = (x, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
const smooth = (x, a, b) => {
  const p = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return p * p * (3 - 2 * p);
};
const pulse = (x, c, r) => Math.max(0, 1 - Math.abs(x - c) / r);
const local = (p, q) => p.applyQuaternion(q);

const mix = (a, b, u) => a + (b - a) * u;
const envelope = (x, a, b, c, d) => smooth(x, a, b) * (1 - smooth(x, c, d));
const lerp3 = (v, a, i, w) => v.lerp(new Vector3().fromArray(a, i), w);

export function stance() {
  return {
    x: 0,
    y: 0.941,
    z: 0,
    pitch: 0,
    spine: 0.07,
    twist: -0.15,
    chestRoll: 0,
    hipYaw: 0,
    hipRoll: 0,
    yaw: 0,
    look: 0,
    nod: 0,
    shoe: [0, 0],
    toe: [0.12, -0.12],
    flex: [0, 0],
    curl: [0.54, 0.61],
    roll: [0, 0],
    tension: [0, 0],
    hands: [v(0.185, 0.38, 0.44), v(-0.186, 0.495, 0.27)],
    feet: [v(0.17, -0.86, 0.217), v(-0.17, -0.86, -0.21)],
    elbows: [v(0.44, -1, -0.62), v(-0.44, -1, -0.62)],
    knees: [v(0.26, 0, 1), v(-0.26, 0, 1)],
  };
}

// Fix the supporting ankle in ring space across the strike, including
// during yaw changes. Reconstruct the plant from the contact time on seek.
function plant(p, anchor, dt, type, scale) {
  const kick = type === "kick" || type === "high";
  const w = kick ? envelope(dt, -0.407, -0.205, 0.175, 0.39) : envelope(dt, -0.211, -0.105, 0.083, 0.192);
  if (!w) return;
  const side = scale.x * (kick ? 0.16 : 0.188),
    step = kick ? 0.055 : 0.148;
  const dx = anchor.x - p.x - side * Math.sin(anchor.yaw) + step * Math.cos(anchor.yaw);
  const dz = anchor.z - p.z - side * Math.cos(anchor.yaw) - step * Math.sin(anchor.yaw);
  p.feet[0].lerp(
    v(
      (-dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / scale.x,
      soleDepth - p.y,
      dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw),
    ),
    w,
  );
  p.shoe[0] *= 1 - w;
  // The kick opens the supporting leg, starting at the ankle.
  const angle = anchor.yaw - p.yaw + (kick ? 0.37 : 0.12);
  p.toe[0] = mix(p.toe[0], Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle)), w);
  p.knees[0].x += (kick ? 0.23 : 0.06) * w;
}

// Open on approach, close as the target bears weight and release before
// withdrawing. Joint closure and muscle effort have separate envelopes.
function grasp(p, i, reach, hold, load = hold) {
  p.curl[i] = mix(mix(p.curl[i], 0.085, reach), 0.68, hold);
  p.tension[i] = load;
}

// Head movement starts at the hit. The torso follows and the fingers
// loosen before guard returns. A slipped punch never calls this function.
function recoil(p, dt, type, body) {
  const shock = envelope(dt, 0, 0.057, 0.086, 0.26);
  const give = envelope(dt, 0.035, 0.097, 0.164, 0.398);
  p.look += (type === "jab" ? 0.279 : -0.318) * shock * (body ? 0.24 : 1);
  p.nod += shock * (body ? 0.112 : -0.156);
  // Absorb a heavier blow in the legs after the initial head turn.
  const sink = (type === "jab" ? 0.021 : body ? 0.069 : 0.047) * give;
  p.y -= sink;
  for (const foot of p.feet) foot.y += sink;
  for (const i of [0, 1]) p.curl[i] = mix(p.curl[i], body ? 0.32 : 0.145, give);
}

function attack(p, clip, dt, type) {
  const jab = type === "jab";
  const span = type === "high" ? 1.22 : type === "kick" ? 1.04 : jab ? 0.54 : 0.73;
  const u = clip.impact + dt / span;
  if (u <= 0 || u >= 1) return;
  const a = sample(clip.samples, u),
    w = envelope(u, 0, 0.29, 0.66, 1);
  const leg = a.length > 15,
    hit = Math.exp((-dt * dt) / 0.011);
  p.spine = mix(p.spine, leg ? a[2] - 0.22 * hit : a[2], w);
  p.twist = mix(p.twist, a[1], w);
  // Bend the knees as weight goes onto the rear leg and drive back
  // through the planted lead foot. Keep the pelvis below the guard.
  const load = envelope(dt, -0.29, -0.151, -0.114, 0);
  const change = ((a[0] - 0.91) * 0.55 - load * (jab ? 0.032 : 0.055)) * w;
  p.y += change;
  for (let i = 0; i < 2; i++) {
    const d = i ? -1 : 1,
      j = i ? 9 : 3;
    const throwing = !leg && (type === "jab") === (i === 0);
    const wrist = v(a[j], a[j + 1], a[j + 2]);
    if (throwing) {
      const clench = envelope(dt, -0.234, -0.064, 0.046, 0.213);
      p.curl[i] = mix(p.curl[i], 1, clench);
      p.roll[i] = 0.65 * envelope(dt, -0.185, -0.022, 0.028, 0.172);
      p.tension[i] = clench;
      wrist.x = mix(wrist.x, d * 0.038, hit * 0.85);
      wrist.y += 0.078 * hit;
      wrist.z += 0.091 * hit;
      const arm = v(a[j + 3] - 0.22 * d, a[j + 4] - 0.5, a[j + 5] - 0.03);
      p.elbows[i].lerp(arm.normalize(), w * 0.72);
    }
    if (jab || !throwing) {
      // Bring both fists up before committing. The rear hand stays by
      // the cheek as the lead shoulder turns, then the jab folds back.
      const guard = v(d * 0.17, 0.56, throwing ? 0.316 : leg ? 0.308 : 0.217);
      const extend = envelope(dt, -0.153, -0.024, 0.007, 0.184);
      wrist.lerp(guard, throwing ? 1 - extend : 1);
      p.curl[i] = mix(p.curl[i], 0.88, w * (throwing ? 1 - extend : 1));
    }
    p.hands[i].lerp(wrist, w);
    p.feet[i].y -= change;
  }
  if (leg) {
    lerp3(p.feet[1], a, 15, w);
    p.feet[1].y += hit * (type === "high" ? 0.092 : 0.024);
    p.feet[1].z += hit * 0.068;
    p.feet[1].x -= 0.058 * w;
    p.knees[1].lerp(v(a[18] + 0.13, a[19], a[20]).normalize(), w);
    // Keep the knee above the lifting shin through the chamber. The
    // original pole can cross the hip-to-ankle line on short rigs.
    p.knees[1].lerp(v(-0.45, 1.2, 0.34), envelope(dt, -0.39, -0.24, 0.23, 0.38));
    p.shoe[1] = mix(p.shoe[1], -0.38, w);
  }
}

// Turnbuckle, launch and landing are in ring metres. Only the local
// goals use the rig's scale, so both builds can load the same pad.
function splash(p, t, scale, cover) {
  if (t <= 16.36 || t >= 20.72) return;
  const takeoff = 19.155,
    hit = 20.25;
  const flight = hit - takeoff;
  // The pad is 1.403 m high and sinks 34 mm as it takes the load.
  // Raise the boots in sequence, then keep them planted until takeoff.
  // In a cage they go up the wire to the cap of the post, which is higher.
  const flex = envelope(t, 17.63, 18.39, 19.02, 19.2);
  const caged = ring.frame === "cage";
  const lift = caged ? cage.cap - 1.403 : 0;
  const pad = 1.403 + lift - 0.034 * flex;
  // How much further out the corner is than in the smallest ring.
  const { corner } = ring;
  if (t < 18.5) {
    // Turn into the post on the retreating foot. The eyes initiate
    // the turn back to the ring before the hips follow on the ropes.
    const approach = smooth(t, 16.36, 16.57);
    const square = smooth(t, 16.41, 16.91);
    const pivot = smooth(t, 17.67, 18.39);
    const settle = smooth(t, 18.09, 18.5);
    p.yaw = -Math.PI * (square + pivot);
    p.look = mix(
      p.look,
      -0.74 * envelope(t, 16.36, 16.54, 16.56, 16.89) - 0.94 * envelope(t, 17.46, 17.79, 17.92, 18.33),
      approach,
    );
    p.twist = mix(
      p.twist,
      -0.27 * Math.sin(Math.PI * square) - 0.39 * envelope(t, 17.53, 17.81, 17.96, 18.28),
      approach,
    );
    p.nod += 0.315 * envelope(t, 16.88, 17.28, 17.55, 17.89);
    p.spine = mix(
      p.spine,
      0.183 + 0.31 * envelope(t, 16.99, 17.3, 17.6, 17.92) + 0.24 * envelope(t, 17.79, 18.04, 18.31, 18.47),
      approach * (1 - settle),
    );

    // Two strides with each boot to get there. A corner that is further off
    // takes longer ones, the first most of all, with the hips between the boots
    // all the way. The second boot is off the canvas sooner for that.
    const push = 0.62;
    const strides = [
      [smooth(t, 16.49, 16.778), smooth(t, 16.947, 17.134)],
      [smooth(t, 16.75 - 0.08 * corner, 17.012), smooth(t, 17.093, 17.333)],
    ];
    for (const [first, second] of strides) p.x -= 0.5 * corner * mix(second, first, push);
    // Transfer the hips over each loaded boot before lifting the other.
    const climb = smooth(t, 17.08, 17.4);
    const perch = smooth(t, 17.7, 18.16);
    const rise =
      0.399 * smooth(t, 17.3, 17.594) +
      0.409 * smooth(t, 17.539, 17.811) +
      0.16 * smooth(t, 17.771, 17.997) +
      0.086 * smooth(t, 18.077, 18.22);
    // The two footholds in the wire share the extra height between them.
    const higher = 1 + lift / 1.054;
    p.y = mix(p.y, mix(0.835 + (rise * higher) / scale.y, (2.138 + lift) / scale.y, settle), approach);
    p.x = mix(p.x, -corner - 2.58 - 0.163 * smooth(t, 17.29, 17.61) - 0.289 * perch - 0.342 * settle, climb);
    p.x += 0.198 * envelope(t, 17.209, 17.518, 17.853, 18.184);
    p.z = mix(
      p.z,
      0.047 * envelope(t, 17.02, 17.2, 17.32, 17.48) -
        0.081 * envelope(t, 17.32, 17.46, 17.56, 17.7) +
        0.075 * envelope(t, 17.56, 17.7, 17.78, 17.92) -
        0.081 * envelope(t, 17.81, 17.98, 18.11, 18.36),
      approach,
    );
    const tuck = envelope(t, 17.935, 18.025, 18.157, 18.35);
    p.x += 0.101 * tuck;

    // Invert the heading for fixed targets in the corner. The same
    // coordinates serve either winner because the ring is mirrored.
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    const goal = (x, y, z) =>
      v((-s * (x - p.x) - c * (z - p.z)) / scale.x, y / scale.y - p.y, c * (x - p.x) - s * (z - p.z));
    // Support the entire toe box as the bent leg swings over the pad.
    if (t > 17.9)
      p.canvasFloor = (x, z) => {
        const forward = p.x - s * x * scale.x + c * z;
        const across = p.z - c * x * scale.x - s * z;
        const edge = Math.max(Math.abs(forward + corner + 3.314) - 0.171, Math.abs(across) - 0.146);
        return (pad / scale.y) * (1 - smooth(edge, 0.023, 0.13));
      };
    // As the elbow straightens the heel of the hand rolls over
    // the rope. Shorter rigs need a lower wrist under the same load.
    const heel = smooth(t, 17.338, 17.516);
    const rope = 1.3 + 0.36 * lift - 0.03 * flex;
    const wire = caged ? 0.11 : 0;
    const wristHeight = rope + (0.073 + 0.087 * heel) * scale.y ** 3 + 0.024 * (scale.x - 1.14);
    for (const i of [0, 1]) {
      const d = i ? -1 : 1;
      // Pivot, two running contacts, then climb. Keep each ankle
      // fixed in ring space during the other foot's weight transfer.
      const [stride, plant] = strides[i];
      const middle = i ? smooth(t, 17.575, 17.804) : smooth(t, 17.334, 17.575);
      const up = i ? smooth(t, 18.108, 18.317) : smooth(t, 17.79, 17.994);
      const top = i ? smooth(t, 18.182, 18.395) : smooth(t, 17.907, 18.119);
      const swing = stride * (1 - stride) + plant * (1 - plant) + middle * (1 - middle) + top * (1 - top);
      const tread = i ? smooth(t, 17.576, 17.729) : smooth(t, 17.33, 17.54);
      const clearance = i ? 0 : 0.128 * tuck;
      const height =
        mix(mix(i ? (0.446 + 0.3 * lift) * plant : 0, 0.872 + 0.62 * lift, tread), pad, up) +
        clearance +
        0.434 * swing +
        0.192 * (4 * up * (1 - up)) +
        soleDepth * scale.y;
      const run = mix(i ? -1.08 : -0.472, (i ? -1.941 : -1.497) - push * corner, stride);
      const firstStep = mix(run, (i ? -2.886 : -2.393) - corner, plant);
      const forward = mix(mix(firstStep, -2.922 - corner, middle), -3.288 - corner, top);
      const across = mix(
        mix(mix(-d * 0.172, d * 0.152, stride), d * 0.295, i ? plant : middle),
        -d * 0.084,
        top,
      );
      p.feet[i].lerp(goal(forward, height, across), approach);
      p.shoe[i] = mix(p.shoe[i], 0.87 * swing, approach);
      p.toe[i] = mix(p.toe[i], d * 0.12, approach);
      p.knees[i].x += d * (0.08 * climb + 0.11 * middle * (1 - top) + 0.156 * settle);

      // Catch the two strands to pull up. The inside hand lets
      // go first to make space for the step around on the middle rope.
      const reach = envelope(
        t,
        16.838 + i * 0.055,
        17.215 + i * 0.034,
        17.475 + i * 0.044,
        17.829 + i * 0.047,
      );
      const grip = envelope(t, 17.18 + i * 0.035, 17.278 + i * 0.03, 17.453 + i * 0.045, 17.591 + i * 0.05);
      const wrist = v(d * 0.24, 0.25, 0.34);
      wrist.x += d * 0.398 * envelope(t, 17.52 + i * 0.06, 17.83 + i * 0.06, 18.091, 18.46);
      wrist.y += 0.18 * envelope(t, 17.72, 18.08, 18.11, 18.46);
      wrist.z += d * 0.141 * Math.sin(Math.PI * stride);
      wrist.lerp(goal(-2.824 - corner - wire, wristHeight, d * 0.481), reach);
      p.hands[i].lerp(wrist, approach);
      if (grip)
        (p.grips ??= [])[i] = {
          center: goal(-2.873 - corner - wire, rope, d * 0.58),
          radius: 0.016,
          weight: grip,
        };
      p.elbows[i].x += d * 0.47 * reach;
      grasp(p, i, approach, grip, Math.max(grip, 0.48 * reach));
      p.exertion = Math.max(p.exertion || 0, 0.68 * grip, 0.37 * climb * (1 - settle));
    }
    return;
  }

  const dt = t - hit,
    air = t - takeoff;
  const turn = cover ? smooth(dt, 0.05, 0.47) : smooth(dt, 0, 0.47);
  const load = smooth(t, 18.5, 18.82);
  const leap = smooth(t, 18.83, 19.22);
  const tuck = envelope(air, 0.1, 0.36, 0.41, 0.72);
  const drive = smooth(air, -0.285, 0.035);
  const spread = smooth(air, 0.34, 0.77);
  const landing = smooth(dt, -0.28, -0.018);
  const y = scale.y;
  const start = 1.403 + lift + 0.9 * y;
  const end = 0.455;
  const f = Math.max(0, Math.min(1, air / flight));
  const x = cover ? 0.16 : -0.08;
  const z = cover ? 0.306 : 0.17;
  const yaw = cover ? 0.695 : 0.31;
  const compress = envelope(dt, 0, 0.03, 0.041, 0.114);
  const rebound = envelope(dt, 0.04, 0.135, 0.16, 0.39);
  const recover = 1 - turn;
  // Accelerate out of the squat. Fly at constant horizontal speed with
  // gravity all the way to impact, then carry the momentum into the pin.
  const dip = Math.max(0, Math.min(1, (t - 18.82) / (takeoff - 18.82)));
  const height =
    air < 0
      ? mix(2.003 + lift + 0.135 * (1 - smooth(t, 18.48, 18.82)), start, dip ** 3.2)
      : mix(start, end, f) + 4.905 * flight * flight * f * (1 - f) - 0.01 * compress + 0.015 * rebound;
  if (cover && dt > 0.05 && dt < 0.47) {
    [p.x, , p.z, , , p.yaw] = cover;
  }
  p.x = mix(
    p.x,
    air < 0
      ? -corner - 3.374 + 0.348 * dip ** 2.8
      : mix(-corner - 3.026, x, f) + 0.078 * (1 - Math.exp(-Math.max(0, dt) * 36)),
    recover,
  );
  p.z = mix(p.z, z * f, recover);
  p.y = mix(p.y, height / y, recover);
  p.yaw = mix(p.yaw, yaw * smooth(f, 0.28, 1), recover);
  p.nod -= 0.45 * landing * recover;
  p.twist *= 1 - recover;
  p.spine += 0.29 * tuck - 0.064 * landing * recover;
  p.exertion = Math.max(p.exertion || 0, 0.8 * envelope(t, 18.83, 19.155, 19.39, 19.65), 0.9 * compress);
  // Sweep the arms around the shoulders on the way up. Bring the
  // heels in at the apex and open out before the chest takes the hit.
  const base = rot(p.pitch);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const arm = v(0.24 * d, 0.25, 0.34);
    arm.lerp(v(d * 0.299, 0.068, -0.295), load);
    arm.x += d * 0.211 * Math.sin(Math.PI * load);
    arm.lerp(v(d * 0.305, 0.864, 0.383), drive);
    arm.x += d * 0.347 * Math.sin(Math.PI * drive);
    arm.lerp(v(d * 0.213, 0.088, 0.311), tuck);
    arm.lerp(v(d * 0.739, 0.689, 0.095), spread);
    arm.lerp(v(d * 0.476, 0.63, 0.226), landing);
    arm.applyQuaternion(base);
    p.hands[i].lerp(arm, recover);
    p.elbows[i].x += d * (0.61 * tuck + 0.32 * landing * recover);
    // Swung down and back, the arms run straight through the usual elbow
    // target. Point the elbows up and back until the hands come round again.
    p.elbows[i].lerp(v(d * 0.5, 0.2, -0.85), envelope(t, 18.5, 18.63, 19.1, 19.24));
    if (dt < 0.26)
      grasp(p, i, recover, 0, Math.max(0.37 * leap * recover, compress) * (1 - smooth(dt, 0.08, 0.26)));
    const stepGoal = v((d * 0.084) / scale.x, pad / y + soleDepth - p.y, -corner - 3.288 - p.x);
    const flightGoal = v(
      d * (0.188 + 0.072 * tuck),
      -0.911 + 0.424 * tuck,
      -0.062 - 0.132 * tuck,
    ).applyQuaternion(base);
    flightGoal.lerp(v(d * 0.255, -0.854, 0.151).applyQuaternion(base), landing);
    stepGoal.lerp(flightGoal, smooth(air, 0, 0.158));
    p.feet[i].lerp(stepGoal, recover);
    p.knees[i].x += d * (0.236 + 0.532 * tuck) * recover;
    p.shoe[i] = mix(p.shoe[i], -p.pitch + smooth(air, 0, 0.218) * (p.pitch + 0.84 + 0.19 * landing), recover);
  }
}

export function positions(m, side, track, t, M, member = 0, scale = { x: 1, y: 1 }, corner = {}) {
  // Partners wait on the apron. Inside a cage there is no room out there.
  if (m.tags && !m.cage) return partnered(m, side, track, t, M, member, scale, corner);
  return stood(m, side, track, t, M, member, scale);
}

// One of a tag team, on whichever side of the ropes the tag leaves them.
// `since` is seconds from the tag on the match's own clock, which keeps going
// while the choreography clock waits through a long run of exchanges.
function partnered(m, side, track, t, M, member, scale, { since = t - M.tagAt, clock = t, target }) {
  const wear = (m.teams?.[side]?.[member]?.fatigue ?? 20) / 100;
  const wait = (along, more) =>
    waiting(stance(), side, scale, { clock, along, target, tired: wear, ...more });
  const at = (span, sec) => Math.max(0, Math.min(1, (sec - span.start) / span.length));
  const cross = (way, q, along) => through(way, stance(), side, scale, q, along);
  const normal = () => stood(m, side, track, t, M, member, scale, true);
  if (track.finale) {
    // Back through the ropes to join in, then walk the planned route.
    if (!track.gate) return stood(m, side, track, t, M, member, scale);
    const sec = t - M.closing;
    const q = at(track.gate, sec);
    if (!q) return wait(gate.spent);
    const w = smooth(sec - track.gate.start - track.gate.length, -0.12, 0.3);
    return regrip(cross(1, q, gate.spent), w && normal(), w, scale);
  }
  if (member) {
    // The fresh partner waits for the tag, then comes in running.
    const ready = 1 - smooth(since, enter.start, 0.2);
    const waits = ready && wait(gate.fresh, { since, tired: 0 });
    if (ready === 1) return waits;
    // Two strides to join the run, one with each boot.
    const w = smooth(since - enter.start - enter.length, -0.12, 0.42);
    if (w === 1) return normal();
    const p = cross(1, at(enter, since), gate.fresh);
    return ready ? regrip(waits, p, 1 - ready, scale) : regrip(p, w && normal(), w, scale);
  }
  // The tired one makes the tag, goes out, and works back to the corner.
  if (since < 0.2) {
    const p = normal();
    reachOut(p, side, scale, side, since, envelope(since, -0.62, -0.12, 0.03, 0.2));
    const w = smooth(since, 0, 0.2);
    return regrip(p, w && withdraw(stance(), side, scale, since), w, scale);
  }
  const start = smooth(since, leave.start - 0.05, leave.start + 0.25);
  if (start < 1) {
    const p = withdraw(stance(), side, scale, since);
    return regrip(p, start && cross(-1, 1 - at(leave, since), gate.out), start, scale);
  }
  const done = smooth(since - leave.start - leave.length, -0.2, 0.15);
  const rests = done && wait(back(since), { from: gate.out });
  if (done === 1) return rests;
  return regrip(cross(-1, 1 - at(leave, since), gate.out), rests, done, scale);
}

// Change from one of these poses to the next, holds included.
function regrip(p, q, w, scale) {
  if (!w) return p;
  const [a, b] = [p.grips, q.grips];
  const brace = mix(p.brace ?? 0, q.brace ?? 0, w);
  for (const key of ["grips", "brace"]) for (const pose of [p, q]) delete pose[key];
  blendPose(p, q, w, scale);
  if (brace) p.brace = brace;
  for (const i of [0, 1]) {
    const kept = [
      [a?.[i], 1 - w],
      [b?.[i], w],
    ].filter(([grip, share]) => grip?.weight * share > 0.02);
    if (!kept.length) continue;
    const [grip, share] = kept.sort((x, y) => y[0].weight * y[1] - x[0].weight * x[1])[0];
    (p.grips ??= [])[i] = { ...grip, weight: grip.weight * share };
  }
  return p;
}

function stood(m, side, track, t, M, member, scale, active = !m.tags || member === +(t >= M.tagAt)) {
  const lead = m.winner === side,
    fin = !M.decision(m);
  const normal = (at) => M.pose(track, at);
  // Give partners separate paths via opposite sides of the tag corner.
  // After the bell everyone walks their own route. See ringside-finale.mjs.
  const party = track.finale;
  const tagged = m.tags && m.cage && !party;
  const at = tagged
    ? (time) => {
        const a = normal(time);
        const waiting = member ? 1 - smooth(time, 13.08, 14.08) : smooth(time, 12.87, 13.83);
        const target = { x: -2.22 - ring.corner, y: 0.95, z: -0.858, yaw: -0.42, pitch: 0, spine: 0.045 };
        for (const k in a) a[k] = mix(a[k], target[k], waiting);
        a.z += pulse(time, M.tagAt, 0.61) * 0.31 * (member ? -1 : 1);
        return a;
      }
    : normal;
  const p = { ...stance(), ...at(t) };
  p.look = 0.06 * Math.sin(3.1 * t + side);
  p.twist = -0.19 + 0.047 * Math.sin(4.13 * t + side);
  p.y += 0.008 * Math.sin(5.48 * t + side);
  // Longer walks than any in the match, so shorter, quicker steps for them.
  const gait = party && { step: 0.26, swing: 0.89 };
  footwork(p, at, t, scale, { phase: side * 0.075, sway: 0.021, gait });
  for (let i = 0; i < 2; i++) p.hands[i].y += 0.023 * Math.sin(4 * t + 2 * i + side);
  if (tagged) {
    const reach = envelope(t, 12.87, 13.31, 13.43, 13.81);
    p.hands[member ? 1 : 0].lerp(v(member ? -0.402 : 0.4, 0.55, 0.03), reach);
  }
  if (!active) return p;
  const wear = (m.teams?.[side]?.[member]?.fatigue ?? 20) / 100;
  travel(p, at, t, (t + side * 0.075) / 0.305, wear, envelope(t, 1.58, 2.15, 4.1, 4.61));
  const tie = envelope(t, 4.64, 5.18, 6.15, 6.73);
  if (tie) {
    p.hands[0].lerp(v(0.125, 0.535, 0.635), tie);
    p.hands[1].lerp(v(-0.14, 0.392, 0.445), tie);
    p.elbows[0].lerp(v(0.65, 0.23, -0.5), tie);
    for (const i of [0, 1]) grasp(p, i, tie, envelope(t, 5.08, 5.39, 6.04, 6.38));
    p.twist += 0.24 * tie;
  }
  for (const [when, attacker, type] of M.events(m)) {
    const dt = t - when;
    if (side === attacker) {
      attack(p, clips[type], dt, type);
      if (Math.abs(dt) < 0.41) plant(p, at(when), dt, type, scale);
    } else {
      const w = envelope(dt, 0, 0.135, 0.165, 0.51);
      const body = type === "kick";
      recoil(p, dt, type, body);
      p.spine += w * (body ? 0.357 : -0.29);
      p.nod += w * (body ? 0.31 : -0.42);
      p.twist += w * (type === "jab" ? 0.44 : -0.41);
      for (const [i, d] of [
        [0, 1],
        [1, -1],
      ])
        p.hands[i].lerp(v(d * 0.32, body ? 0.18 : 0.344, 0.185), w);
    }
  }
  const ground = fin
    ? lead
      ? // A winner who takes a hold stays up for it. See ringside-submission.mjs.
        +M.pin(m) * envelope(t, 20.18, 20.68, 22.97, 23.94)
      : smooth(t, m.move === "aerial" ? 16.17 : 19.78, m.move === "aerial" ? 16.67 : 20.25)
    : 0;
  const lifting = fin && m.move === "power" ? envelope(t, 17.06, 17.95, 19.59, 20.02) : 0;
  const jump = fin && lead && m.move === "aerial";
  const victory = lead ? smooth(t, 23.54, 24.58) * (party ? 1 - party.lower(t) : 1) : 0;
  const press = fin && m.move === "power";
  if (press) {
    pressPose(p, lead, t, scale);
    if (!lead && t >= 20.25 && t < 20.56) {
      const elapsed = t - 20.25;
      p.y =
        0.142 -
        0.009 * envelope(elapsed, 0, 0.021, 0.025, 0.067) +
        0.041 * envelope(elapsed, 0.025, 0.11, 0.119, 0.31);
    }
  }
  const base = rot(p.pitch);
  if (ground || lifting) p.twist *= 1 - Math.max(ground, lifting);
  if (press && !lead) pressLimbs(p, lead, t, scale);
  for (const [i, d] of [
    [0, 1],
    [1, -1],
  ]) {
    const hand = p.hands[i],
      foot = p.feet[i];
    if (lifting) {
      grasp(p, i, lifting, envelope(t, 17.2, 17.6, 19.5, 19.68), lead ? lifting : 0.38 * lifting);
      if (lead) hand.lerp(v(0.24 * d, mix(0.3, 0.98, smooth(t, 17.9, 18.52)), 0.3), lifting);
    }
    // Let go upwards and follow through, then reach down into the cover.
    if (press && lead) {
      hand.lerp(v(0.45 * d, 0.76, 0.24), envelope(t, 19.62, 19.84, 20, 20.25));
      hand.lerp(v(0.367 * d, 0.02, 0.615), envelope(t, 20.08, 20.32, 20.34, 20.66));
      p.elbows[i].x += d * 0.39 * envelope(t, 19.54, 19.89, 20.25, 20.68);
    }
    if (ground) {
      grasp(p, i, ground, 0);
      if (lead) {
        hand.lerp(v(d * 0.324, 0.45, 0.255), ground);
        p.elbows[i].x += d * ground * 0.55;
        const rise = smooth(t, 22.91, 23.42);
        const support = envelope(t, 20.13, 20.66, 22.93, 23.47);
        const planted = v(d * 0.235, -p.y + 0.09, -0.53 + 0.55 * rise + d * 0.14);
        foot.lerp(v(d * 0.22, -0.82, 0.21), ground);
        foot.lerp(planted.applyQuaternion(base.clone().invert()), ground * (1 - support));
        p.knees[i].x += d * ground * 0.46;
        // Sweep the trailing boot around the hip when dropping into a cover.
        // Going directly underneath it forces the fully flexed knee to flip.
        if (m.move === "power") foot.x += d * 0.193 * envelope(t, 20.25, 20.382, 20.416, 20.58);
        p.shoe[i] += 1.05 * ground;
      } else {
        hand.lerp(v(d * 0.453, 0.092, -0.054), ground);
        foot.lerp(v(d * 0.17, -0.907, -0.052), ground);
        p.elbows[i].x += d * ground * 0.9;
        p.nod += ground * 0.067;
        p.shoe[i] = mix(p.shoe[i], 0.18, ground);
      }
    }
    if (Math.abs(p.pitch) > 0.001) {
      local(hand, base);
      local(foot, base);
    }
    if (press && !lead) {
      const rebound = envelope(t, 20.149, 20.337 + 0.036 * i, 20.389, 20.673);
      foot.y += rebound * (i ? 0.218 : 0.297);
      foot.z -= 0.11 * rebound;
    }
    // The first heel kicks up under the splash. Let the other leg lag
    // and settle before the cover takes over the knee.
    if (fin && !lead && m.move === "aerial" && t > 20.25 && t < 20.71) {
      const kick = i
        ? envelope(t, 20.25, 20.35, 20.38, 20.63)
        : 0.73 * envelope(t, 20.29, 20.42, 20.45, 20.71);
      foot.y += 0.254 * kick;
      foot.z -= 0.092 * kick;
      p.knees[i].x += d * 0.14 * kick;
    }
    p.curl[i] = mix(p.curl[i], 0.98, victory);
    if (victory) hand.lerp(v(d * 0.383, 1.038, 0.03), victory);
  }
  if (jump) splash(p, t, scale, M.pin(m) ? M.cover : null);
  if (press && lead) pressLimbs(p, lead, t, scale);
  return p;
}

// Between the opening and finish, return to a moving neutral stance at
// exchange boundaries. No dependency on the previous rendered frame.
function blendPose(p, q, w, scale) {
  // Equivalent whole turns must not unwind on the way back to guard.
  for (const key of ["yaw", "pitch"]) q[key] -= Math.round((q[key] - p[key]) / (2 * Math.PI)) * 2 * Math.PI;
  if (w < 1) transitionSteps(p, q, w, scale);
  for (const key of Object.keys(p)) {
    if (w < 1 && (key === "feet" || key === "toe" || key === "shoe")) continue;
    if (typeof p[key] === "number") p[key] = mix(p[key], q[key], w);
    else
      for (const i of [0, 1]) {
        if (typeof p[key][i] === "number") p[key][i] = mix(p[key][i], q[key][i], w);
        else p[key][i].lerp(q[key][i], w);
      }
  }
  return p;
}
// Pelvis and ankle heights for a kneel on tucked toes, rig metres.
const kneelHeight = 0.525,
  kneelAnkle = 0.16;
// Pop-up powerbomb, on the classic clock from throwPhase. The opponent backs
// off two steps and runs in. The attacker steps up once, sets, and stays on
// the spot. The opponent plants, is popped above the shoulders, and settles
// on them. From the high seat both follow the classic drop and recovery,
// moved with the attacker, who drives them down from a squat and stays up.
const popAttacker = [
  [0, -0.94, 0.92],
  [0.08, -0.92, 0.915],
  [0.17, -0.7, 0.885, 0, 0.17],
  [0.22, -0.63, 0.848, 0, 0.2],
  [0.25, -0.62, 0.835, 0, 0.18],
  // Absorb the arrival, then drive up through the legs and arms.
  [0.285, -0.615, 0.772, 0, 0.2],
  [0.33, -0.61, 0.84, 0, 0.1],
  [0.385, -0.615, 0.94, 0, -0.07],
  [0.42, -0.62, 0.905, 0, -0.14],
  [0.44, -0.62, 0.915, 0, -0.12],
  [0.471, -0.625, 0.905, 0, -0.146],
  [0.49, -0.62, 0.932, 0, -0.112],
  [0.55, -0.71, 0.865, 0, 0.36],
  [0.62, -0.813, 0.59, 0, 0.61],
  [0.69, -0.92, 0.615, 0, 0.47],
  [0.77, -0.95, 0.784, 0, 0.34],
  [0.85, -0.95, 0.913, 0, 0.176],
  [0.94, -0.945, 0.913],
  [1, -0.94, 0.92],
];
const popReceiver = [
  [0, -0.94, 0.92],
  [0.04, -0.95, 0.92],
  [0.12, -1.38, 0.91, -0.04, 0.12],
  [0.155, -1.43, 0.885, 0.12, 0.2],
  [0.2, -0.96, 0.9, 0.2, 0.22],
  [0.235, -0.42, 0.905, 0.14, 0.16],
  // Plant both boots at arm's length and sink. The toss sends the hips up
  // in front of the attacker, who lets go at the top. The knees tuck high,
  // pass over the shoulders, and the hips come down on to them.
  [0.255, -0.17, 0.86, 0, 0.06],
  [0.27, -0.13, 0.8, -0.02, 0.08],
  [0.285, -0.11, 0.79, -0.02, 0.06],
  [0.32, -0.04, 1.06, -0.04, 0.04],
  [0.34, 0.04, 1.32, -0.06, 0.04],
  [0.358, 0.1, 1.56, -0.07, 0.04],
  [0.38, 0.14, 1.77, -0.05, 0.05],
  [0.4, 0.2, 1.84, -0.02, 0.07],
  [0.42, 0.29, 1.76, 0.04, 0.1],
  [0.44, 0.345, 1.594, 0.071, 0.12],
  [0.471, 0.335, 1.542, 0.098, 0.088],
  [0.49, 0.342, 1.586, 0.05, 0.079],
  [0.55, 0.06, 1.273, -0.72, 0],
  [0.598, -0.05, 0.66, -1.38, 0],
  [0.62, -0.077, 0.149, -1.571, 0],
  [0.636, -0.077, 0.195, -1.571, 0],
  [0.69, -0.077, 0.151, -1.571, 0],
  [0.77, -0.263, 0.265, -0.943, 0.426],
  [0.88, -0.46, 0.565, -0.191, 0.51],
  [0.964, -0.52, 0.91, 0, 0.16],
  [1, -0.56, 0.92, 0, 0.12],
];
// Standing pop-up, shown only in the opt-in viewer. Matches never choose it.
// Authored from written descriptions of the technique, not from video. The
// opponent walks in at a stroll, with no back-off and no run. The attacker
// takes them at the waist, tosses them straight up and catches them on the
// shoulders, then goes on with the same toss, seat and drive as the run-in.
const standReceiver = [
  [0, -0.94, 0.92],
  [0.06, -0.93, 0.92, 0.04, 0.14],
  [0.17, -0.55, 0.915, 0.08, 0.18],
  [0.215, -0.24, 0.91, 0.06, 0.14],
  [0.24, -0.18, 0.895, 0.02, 0.1],
  ...popReceiver.filter(([at]) => at >= 0.255),
];
// The pop-up attacker's hands are off the opponent at the top of the toss.
export const popFree = (t) => envelope(t, 0.35, 0.372, 0.405, 0.432);
// Classic powerbomb from a standing headscissors. The lifter stands with the
// feet wide and bends over the receiver's back, whose head is between the
// lifter's thighs. The lifter drives up with the legs and the receiver turns
// upside down, back against the lifter's chest, as in a piledriver. The
// lifter keeps pulling and the receiver flips the legs over the shoulders,
// then sits up on them facing the lifter. That flip is a forward roll, so
// the receiver's pitch finishes one whole turn on from where it started.
const turn = 2 * Math.PI;
const bombLifter = [
  [0, -0.94, 0.92],
  // Stay tall while the receiver ducks, then bend over the back.
  [0.16, -0.52, 0.92, 0.04, 0.16],
  [0.205, -0.46, 0.88, 0.1, 0.24],
  [0.25, -0.3, 0.8, 0.4, 0.55],
  [0.295, -0.29, 0.775, 0.46, 0.58],
  [0.325, -0.28, 0.75, 0.5, 0.6],
  // Drive with the legs first. Straighten as the receiver turns over.
  [0.357, -0.25, 0.83, 0.22, 0.3],
  [0.387, -0.2, 0.93, 0.02, 0.04],
  [0.415, -0.18, 0.95, 0, -0.06],
  [0.445, -0.17, 0.947, 0, -0.08],
  [0.471, -0.155, 0.904, 0, -0.146],
  [0.49, -0.15, 0.932, 0, -0.112],
  [0.55, -0.24, 0.84, 0, 0.42],
  // Follow the slam all the way down onto both knees.
  [0.62, -0.37, kneelHeight, 0.12, 0.5],
  [0.69, -0.4, kneelHeight + 0.01, 0.06, 0.4],
  [0.77, -0.47, 0.64, 0, 0.36],
  [0.85, -0.72, 0.89, 0, 0.176],
  [0.94, -0.95, 0.913],
  [1, -0.94, 0.92],
];
const bombReceiver = [
  [0, -0.94, 0.92],
  // Duck the head low first, then step it in between the lifter's thighs.
  [0.16, -0.64, 0.93, 0.35, 0.16],
  [0.205, -0.58, 0.9, 1.75, 0.34],
  [0.25, -0.36, 0.92, 1.95, 0.36],
  [0.295, -0.365, 0.915, 1.98, 0.38],
  [0.325, -0.36, 0.93, 2.02, 0.34],
  // The hips rise first. The legs swing up behind and the body turns
  // upside down with the back against the lifter's chest.
  [0.357, -0.27, 1.2, 2.45, 0.16],
  [0.387, -0.1, 1.5, 3.08, 0.04],
  // The trunk swings out and up while the legs come over the shoulders.
  [0.415, -0.12, 1.66, 4.05, 0.1],
  [0.445, -0.125, 1.594, turn + 0.071, 0.12],
  [0.471, -0.135, 1.542, turn + 0.098, 0.088],
  [0.49, -0.128, 1.586, turn + 0.05, 0.079],
  [0.55, -0.41, 1.273, turn - 0.72, 0],
  [0.598, -0.52, 0.66, turn - 1.38, 0],
  [0.62, -0.547, 0.149, turn - 1.571, 0],
  [0.636, -0.547, 0.195, turn - 1.571, 0],
  [0.69, -0.547, 0.151, turn - 1.571, 0],
  [0.77, -0.733, 0.265, turn - 0.943, 0.426],
  [0.88, -0.93, 0.565, turn - 0.191, 0.51],
  [0.964, -0.965, 0.91, turn, 0.16],
  [1, -0.94, 0.92, turn, 0.12],
];
function carry(beat, lead, u, pose, scale, line) {
  const { key: kind, length, variant, landing, form } = beat;
  const suplex = kind === "suplex",
    bomb = kind === "powerbomb";
  // Only the classic powerbomb finishes on the knees. The standing pop-up
  // differs from the run-in only until the toss.
  const standing = bomb && form === "standing",
    pop = bomb && (form === "popup" || standing),
    kneels = bomb && !pop;
  const plan = pop
    ? lead
      ? popAttacker
      : standing
        ? standReceiver
        : popReceiver
    : kneels
      ? lead
        ? bombLifter
        : bombReceiver
      : suplex
        ? suplexRoots[lead ? "lead" : "receiver"]
        : lead
          ? [
              // The chokeslam up to the mat is in ringside-chokeslam.mjs.
              // These are the drive's last strides and the recovery.
              [0.49, -0.15, 0.932, 0, -0.112],
              [0.55, -0.24, 0.865, 0, 0.36],
              [0.62, -0.343, 0.59, 0, 0.61],
              [0.69, -0.46, 0.615, 0, 0.47],
              [0.77, -0.536, 0.784, 0, 0.34],
              [0.85, -0.779, 0.913, 0, 0.176],
              [0.94, -0.95, 0.913],
              [1, -0.94, 0.92],
            ]
          : [
              [0.49, -0.286, 1.459, -0.16, 0.079],
              [0.55, -0.41, 1.273, -0.72, 0],
              [0.598, -0.52, 0.66, -1.38, 0],
              [0.62, -0.547, 0.149, -1.571, 0],
              [0.636, -0.547, 0.195, -1.571, 0],
              [0.69, -0.547, 0.151, -1.571, 0],
              [0.77, -0.733, 0.265, -0.943, 0.426],
              [0.88, -0.93, 0.565, -0.191, 0.51],
              [0.964, -0.965, 0.91, 0, 0.16],
              [1, -0.94, 0.92, 0, 0.12],
            ];
  // The suplex changes ends. Both wrestlers circle back around one
  // another during recovery so they cannot pass through each other.
  const t = throwPhase(kind, u, length, form);
  const track = plan.map(([at, x, y, pitch = 0, spine = 0.11]) => [
    at,
    x,
    y,
    // Step to the side before the heads pass. Both powerbombs stay in
    // line: the head goes between the thighs and the legs over the shoulders.
    suplex ? 0.188 * envelope(at, 0.135, 0.235, 0.88, 1) : 0,
    pitch,
    spine,
    0,
  ]);
  const at = (r) => {
    const a = pose(track, throwPhase(kind, r, length, form));
    if (suplex) {
      // Rise on opposite lanes. Both turn toward the other wrestler,
      // then follow the arc back to their corners without crossing at centre.
      const around = smooth(r, 0.687, 0.968);
      const arc = Math.sin(around * Math.PI);
      const stand = smooth(r, 0.54, 0.745) * (1 - around);
      a.x += lead ? 0.48 * stand : 0.212 * stand - 2.1 * around;
      a.z += 0.17 * stand + (lead ? 0.43 : 0.74) * arc;
      a.yaw = 2.49 * smooth(r, 0.545, 0.726) * (1 - smooth(r, 0.707, 0.946));
    }
    // A slam that turned before the drop gets up along its own line.
    line?.(a, r);
    return a;
  };
  const p = { ...stance(), ...at(u) };
  // The runner takes quicker steps and swings both arms against the legs.
  const sprint = pop && !lead && !standing;
  footwork(
    p,
    (sec) => at(sec / length),
    length * u,
    scale,
    sprint ? { gait: { step: 0.23, swing: 0.89 } } : {},
  );
  if (sprint)
    travel(
      p,
      (sec) => at(sec / length),
      length * u,
      (length * u) / 0.23,
      0,
      envelope(t, 0.15, 0.18, 0.24, 0.262),
    );
  const elapsed = (u - landing) * length;
  const onBack = !lead || suplex;
  // The mat interrupts the descent. A spline through the resting pose
  // would brake before contact. Keep the rotation and horizontal arc,
  // but let the pelvis accelerate until its first compression.
  if (onBack && t >= 0.49 && t < 0.62) {
    const r = (t - 0.49) / 0.13;
    const high = lead ? 0.932 : suplex ? 2.009 : bomb ? 1.586 : 1.459;
    const fall = mix(high, lead ? 0.16 : 0.149, r * (0.16 + 0.84 * r));
    p.y = mix(p.y, fall, smooth(r, 0, 0.19));
  }
  // The attacker drops with the opponent. Their knees meet the canvas
  // on the same frame as the opponent's back, never ahead of it.
  if (lead && kneels && t >= 0.49 && t < 0.62) {
    const r = (t - 0.49) / 0.13;
    p.y = mix(p.y, mix(0.932, kneelHeight, r * (0.16 + 0.84 * r)), smooth(r, 0, 0.25));
  }
  if (!onBack) p.y -= (kneels ? 0.022 : 0.049) * envelope(elapsed, -0.051, 0.057, 0.072, 0.342);
  const hit = envelope(elapsed, -0.03, 0.019, 0.026, 0.096);
  const rebound = envelope(elapsed, 0.028, 0.123, 0.139, 0.322);
  if (onBack && t >= 0.62 && t < 0.69) {
    const rest = lead ? 0.16 : 0.149;
    const compression = envelope(elapsed, 0, 0.023, 0.027, 0.078);
    p.y = mix(rest - 0.012 * compression + (lead ? 0.023 : 0.041) * rebound, p.y, smooth(t, 0.668, 0.69));
  }
  const lift = envelope(t, 0.22, 0.319, 0.49, 0.592);
  const down = onBack ? envelope(t, 0.55, 0.619, 0.716, 0.841) : 0;
  // A powerbomb ends with the lifter between the legs that were on the
  // shoulders, so they land astride. The pop-up receiver keeps the legs
  // splayed until just before the mat.
  const astride =
    suplex || lead || !bomb ? 0 : envelope(t, pop ? 0.585 : 0.56, pop ? 0.625 : 0.619, 0.716, 0.841);
  // A chokeslam receiver keeps the legs together and long, so they fall
  // between the crouching lifter's knees.
  const fly = suplex || bomb || lead ? 0 : envelope(t, 0.47, 0.52, 0.6, 0.64);
  const rise = onBack ? envelope(t, 0.681, 0.765, 0.82, 0.941) : 0;
  const drive = lead && !suplex ? envelope(t, 0.525, 0.617, 0.675, 0.801) : 0;
  // The pop-up attacker is set before the runner arrives.
  const plant = pop ? smooth(t, 0.215, 0.25) : smooth(suplex ? u / 0.79 : u, 0.2, 0.319);
  const load = lead
    ? plant * (1 - smooth(t, suplex ? 0.49 : kneels ? 0.548 : 0.672, suplex ? 0.573 : kneels ? 0.603 : 0.755))
    : 0;
  // Knees reach the canvas with the opponent's back. The front boot comes
  // through first to rise from a half kneel, the other knee stays down.
  const kneel = lead && kneels ? envelope(t, 0.565, 0.619, 0.7, 0.79) : 0;
  const halfKneel = lead && kneels ? envelope(t, 0.68, 0.755, 0.79, 0.86) : 0;
  const base = rot(p.pitch);
  p.twist *= 1 - Math.max(lift, down);
  p.nod = 0.24 * down + 0.126 * rise + (onBack ? 0.139 * hit - 0.062 * rebound : 0);
  // After the shoulders stop, the trunk folds on a powerbomb, turns
  // away from the high hand on a chokeslam, or rolls out of the suplex.
  const side = lead ? -variant : variant;
  // Let the impact response finish before rolling onto the support arm.
  const gather = onBack ? smooth(elapsed, 0.602, 0.834) : 0;
  const post = gather * envelope(t, 0.686, 0.735, 0.759, 0.823);
  const squat = gather * envelope(t, 0.703, 0.756, 0.866, 0.943);
  if (onBack) {
    const recoil = envelope(elapsed, 0.024, 0.205, 0.252, 0.576);
    const turn = envelope(t, 0.623, 0.69, 0.769, 0.877);
    p.spine += (bomb ? 0.269 : suplex ? 0.068 : 0.137) * recoil;
    p.twist += side * (bomb ? 0.122 : suplex ? 0.282 : 0.207) * turn;
    p.look += side * (suplex ? 0.45 : 0.28) * turn;
    p.nod += (bomb ? 0.121 : 0.056) * recoil;
    p.twist += side * (0.283 * post + 0.139 * squat);
    p.spine += 0.237 * squat + 0.137 * envelope(t, 0.782, 0.831, 0.861, 0.935);
    p.nod -= 0.129 * squat;
  }
  // Convert a support point at the time of planting back into the
  // moving rig, including the change of heading during a suplex.
  function support(phase, width, forward, height) {
    const anchor = at(phase * (suplex ? 0.79 : 1));
    const across = side * width * scale.x;
    const x = anchor.x - Math.sin(anchor.yaw) * across + Math.cos(anchor.yaw) * forward - p.x;
    const z = anchor.z - Math.cos(anchor.yaw) * across - Math.sin(anchor.yaw) * forward - p.z;
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    return v((-s * x - c * z) / scale.x, height - p.y, c * x - s * z);
  }
  for (let i = 0; i < 2; i++) {
    const d = i ? -1 : 1,
      hand = p.hands[i],
      shoe = p.feet[i];
    const catchWeight = pop ? envelope(t, 0.24, 0.27, 0.553, 0.612) : envelope(t, 0.219, 0.285, 0.503, 0.577);
    grasp(p, i, envelope(t, 0.124, 0.2, 0.681, 0.85), catchWeight, lead ? lift : 0.43 * catchWeight);
    if (lead) {
      // Brace through the lift. The hips drive upwards between planted boots.
      const lane = bomb ? 0 : suplex ? 0.188 : chokeLane.lead * (mirrored(beat) ? -1 : 1);
      // The classic powerbomb stands wide so the head fits between the thighs.
      const across = d * (suplex ? 0.247 : kneels ? 0.36 : 0.285) + (p.z - lane) / scale.x;
      const planted = v(across, soleDepth - p.y, (pop ? -0.625 : -0.155) - p.x + d * 0.063);
      // The headscissors lifter leans from the hips. Hold the boots flat in
      // ring space against that pitch, which is applied to these goals later.
      if (kneels) planted.applyQuaternion(base.clone().invert());
      shoe.lerp(planted, load);
      p.shoe[i] = kneels ? mix(p.shoe[i], -p.pitch, load) : p.shoe[i] * (1 - load);
      p.toe[i] = mix(p.toe[i], d * 0.21, load);
      if (pop) {
        // Hands open in front of the hips while the runner comes in.
        const ready = envelope(t, 0.1, 0.19, 0.25, 0.3);
        hand.lerp(v(d * 0.245, 0.27, 0.37), ready);
        grasp(p, i, ready, 0, p.tension[i]);
      }
      const extension = smooth(t, 0.32, 0.44);
      const height = suplex ? 0.834 : bomb ? 0.688 : i ? 0.996 : 0.522;
      hand.lerp(
        v(
          d * (bomb ? 0.255 : 0.18),
          mix(0.285, height, extension),
          mix(0.498, bomb ? 0.225 : 0.41, extension),
        ),
        lift,
      );
      hand.z += 0.19 * envelope(t, 0.486, 0.55, 0.59, 0.64);
      if (pop) {
        // Let go at the top of the toss and open the arms wide so the legs
        // can come over the shoulders. The thighs are caught on landing.
        const open = popFree(t);
        hand.lerp(v(d * 0.62, 0.48, 0.12), open);
        grasp(p, i, open, 0, p.tension[i] * (1 - open));
      }
      // Follow the throw down outside the falling legs, then return to guard.
      if (drive) {
        // The pop-up hands let go under the thighs and lift clear inside
        // the splayed legs as they fall away.
        const release = pop
          ? v(d * 0.34, 0.24, 0.4)
          : bomb
            ? v(d * 0.394, -0.023, 0.605 + d * 0.047)
            : i
              ? v(-0.239, -0.041, 0.742)
              : v(0.482, 0.125, 0.367);
        hand.lerp(release, drive);
      }
      p.elbows[i].x += d * (0.45 * lift + 0.35 * drive);
      // The chokeslam crouch opens the knees wide around the falling legs.
      if (!bomb && !suplex) p.knees[i].x += d * 0.6 * drive;
      // The headscissors turns the knees out around the receiver's head.
      // The elbows ride high over the receiver's back so the forearms come
      // down around the flanks to the belly instead of through the waist.
      if (kneels) {
        p.knees[i].x += d * 0.55 * envelope(t, 0.18, 0.25, 0.34, 0.39);
        p.elbows[i].lerp(v(d * 0.85, 0.35, -0.1), envelope(t, 0.2, 0.26, 0.37, 0.41));
      }
      // While the arms are open the elbows point out and back, under the
      // knees as they pass over the shoulders. Holding the thighs and on the
      // drive they tuck down inside the splayed legs.
      if (pop) {
        p.elbows[i].lerp(v(d * 0.75, -0.3, -0.3), envelope(t, 0.33, 0.38, 0.41, 0.45));
        p.elbows[i].lerp(v(d * 0.3, -0.9, 0.45), envelope(t, 0.41, 0.46, 0.7, 0.8));
      }
      if (!bomb && !suplex && i) hand.x += 0.138 * lift;
      if (kneel || halfKneel) {
        // Tuck the toes under and keep both hands pressing the thighs down.
        const front = d === -variant;
        const tucked = v(d * 0.168, kneelAnkle - p.y, -0.42 - 0.03 * d * variant);
        const step = v(d * 0.2, soleDepth - p.y, 0.36);
        shoe.lerp(tucked, kneel);
        if (front) {
          // Round the outside. Straight through would fold the knee flat.
          const r = smooth(t, 0.68, 0.755);
          shoe.lerp(step, halfKneel);
          shoe.x += d * 0.72 * r * (1 - r);
        }
        p.shoe[i] = mix(p.shoe[i], front ? mix(1.45, 0, halfKneel) : 1.45, kneel);
        p.toe[i] = mix(p.toe[i], 0, kneel);
        p.knees[i].lerp(v(d * 0.12, 0, 1), kneel);
        hand.lerp(v(d * 0.3, -0.19, 0.5), kneel * (1 - smooth(t, 0.66, 0.74)));
      }
    } else if (pop) {
      // Legs trail close together under the hips on the way up, inside
      // the attacker's arms. Past the shoulder line they come up between
      // the arms, either side of the head, and fold over the shoulders.
      const flight = smooth(t, 0.29, 0.335);
      const over = smooth(t, 0.357, 0.398);
      // On the drive the knees splay round the attacker's arms.
      const splay = smooth(t, 0.47, 0.56);
      shoe.lerp(v(d * 0.1, -0.78, -0.24), flight * (1 - over));
      shoe.lerp(v(d * 0.28, -0.45, 0.52), flight * over);
      // Heels tuck under the thighs while the knees pass over the shoulders,
      // then the shins unfold down the attacker's back.
      shoe.lerp(v(d * 0.2, -0.36, 0.16), flight * envelope(t, 0.355, 0.378, 0.405, 0.44));
      // The shins swing back over the arms before they hang down the back.
      shoe.lerp(v(d * 0.3, -0.12, 0.72), flight * envelope(t, 0.395, 0.425, 0.44, 0.475));
      // Pump the arms harder against the legs on the run in.
      const run = standing ? 0 : envelope(t, 0.16, 0.185, 0.232, 0.252);
      const pump = d * Math.cos((Math.PI * length * u) / 0.23) * run;
      hand.z += 0.13 * pump;
      hand.y += 0.045 * pump;
      // Arms swing back into the sink and up with the jump. They come down
      // on to the shoulders only once the hips are above them.
      hand.lerp(v(d * 0.32, 0.02, -0.18), envelope(t, 0.248, 0.272, 0.28, 0.312));
      hand.lerp(v(d * 0.38, 0.68, 0.22), envelope(t, 0.28, 0.345, 0.37, 0.43));
      p.elbows[i].x += d * 0.3 * envelope(t, 0.26, 0.3, 0.36, 0.42);
      hand.lerp(v(d * 0.283, 0.251, 0.377), envelope(t, 0.39, 0.44, 0.49, 0.592));
      shoe.x += d * 0.2 * splay;
      p.knees[i].x += d * (flight * 0.14 * over + 0.3 * splay);
      p.knees[i].lerp(v(d * 0.2, 0.45, 1), flight * 4 * over * (1 - over));
    } else if (bomb) {
      // The legs leave the mat straight and swing up behind while the body
      // turns upside down. On the flip they fold over the lifter's shoulders,
      // knees wide either side of the head, and close again before the drive
      // down, clear of the kneeling lifter's thighs.
      // Leaving the mat they hang straight down, then swing up through an
      // arc until they line up with the trunk. Lerping straight to the
      // trunk line would fold the knees through the hips in a few frames.
      const kick = envelope(t, 0.324, 0.342, 0.395, 0.435);
      const follow = smooth(t, 0.33, 0.385);
      const seat = envelope(t, 0.392, 0.44, 0.565, 0.622);
      const wide = envelope(t, 0.375, 0.41, 0.5, 0.56);
      shoe.lerp(v(d * 0.15, -0.84, 0.08).applyQuaternion(rot(-(1 - follow) * p.pitch)), kick);
      shoe.lerp(v(d * 0.317, -0.422, 0.496), seat);
      hand.lerp(v(d * 0.283, 0.251, 0.377), lift);
      p.knees[i].x += d * (0.12 * kick + 0.39 * seat + 0.61 * wide);
    } else {
      const airborne = envelope(t, 0.31, 0.415, 0.565, 0.622);
      shoe.lerp(
        suplex ? v(d * 0.158, -0.905, 0.012) : v(d * 0.19, i ? -0.693 : -0.775, i ? -0.238 : -0.156),
        airborne,
      );
      hand.lerp(v(d * 0.283, 0.251, 0.377), lift);
      p.knees[i].x += d * airborne * 0.39;
    }
    if (down || rise || astride || fly) {
      // The first heel kicks high. The other leg follows later and
      // unwinds more slowly. Mirror the sequence on seeded variants.
      const first = d === side;
      const lag = first ? 0 : 0.064;
      const bounce = envelope(elapsed, bomb ? -0.166 : -0.102, 0.121 + lag, 0.167 + lag, 0.574 + 2 * lag);
      // Under the chokeslam lifter's crouch the knee bends up and the heel
      // draws in towards the hips instead of swinging up straight.
      const tuck = lead ? 0.088 : bomb ? 0.352 : suplex ? 0.19 : 0.5;
      const swing = lead ? 0.218 : bomb ? 0.638 : suplex ? 0.379 : 0.25;
      const kick =
        bounce * (first ? 1 : bomb ? 0.794 : 0.637) * (lead || bomb || suplex ? 1 : first ? 0.8 : 0.3);
      const width = (lead || bomb || suplex ? 0.182 : 0.07) + (bomb ? 0.069 : 0.034) * kick;
      if (bomb && !lead)
        shoe.lerp(v(d * (0.5 + 0.03 * kick), -0.52 + 0.08 * kick, -0.03 + 0.2 * kick), astride);
      else shoe.lerp(v(width * d, -0.895 + tuck * kick, -0.05 + swing * kick), down);
      if (fly) shoe.lerp(v(d * 0.06, -0.86, -0.1), fly);
      p.shoe[i] += down * kick * 0.26;
      p.knees[i].x += d * (bomb ? 0.352 : 0.207) * down * kick;

      // Both palms slap wide on the powerbomb. One arm floats out
      // after a suplex or draws across the chest after a chokeslam.
      // The suplex receiver's inner arm falls close along the body,
      // past the lifter's head, instead of sweeping out across it.
      const palm = envelope(elapsed, 0.026 + lag, 0.165 + lag, 0.2 + lag, 0.43 + lag);
      const reach = envelope(elapsed, -0.046, 0.234, 0.388, 0.829);
      const inner = suplex && !lead && !i;
      hand.lerp(
        v(
          (inner ? 0.197 : 0.492) * d,
          inner ? 0.036 : 0.156,
          -0.058 + 0.074 * palm - 0.031 * envelope(elapsed, -0.101, 0.01, 0.044, 0.143),
        ),
        down,
      );
      if (bomb) hand.x += d * 0.131 * down * envelope(elapsed, -0.098, 0.022, 0.049, 0.499);
      else if (suplex && first) hand.lerp(v(d * 0.583, lead ? 0.136 : 0.204, 0.097), reach);
      else if (!suplex && !first) hand.lerp(v(d * 0.109, 0.402, 0.306), reach);
      p.curl[i] += 0.24 * down * palm;

      // Push up on one palm. Reach forward to balance the turn on a
      // suplex, clutch the ribs on a powerbomb, or guard the upper chest.
      if (first) hand.lerp(v(d * 0.34, -0.082, -0.271), rise);
      else if (suplex) hand.lerp(v(d * 0.271, 0.148, 0.396), rise);
      else if (bomb) hand.lerp(v(d * 0.153, 0.17, 0.281), rise);
      else hand.lerp(v(d * 0.153, 0.376 - 0.102 * gather, 0.281 + 0.117 * gather), rise);
      shoe.lerp(v(d * 0.228, -0.48, first ? 0.485 : 0.105), rise);
      p.elbows[i].x += d * (down + 0.59 * rise);
    }
    local(hand, base);
    local(shoe, base);
    if (post && d === side) {
      hand.lerp(support(0.748, 0.374, -0.16, 0.062), post);
      p.curl[i] = mix(p.curl[i], 0.072, post);
      p.tension[i] += 0.417 * post;
    }
    if (squat) {
      // The forward boot comes down first. Sweep the other heel outside
      // the hip before bringing its knee under the body's weight.
      const front = d === side;
      const fold = smooth(t, 0.74, 0.85);
      const arc = front ? 0 : 4 * fold * (1 - fold);
      const stride = front ? mix(0.53, 0.244, fold) : mix(0.389, -0.397, fold);
      shoe.lerp(v(d * (0.214 + 0.283 * arc), soleDepth - p.y + 0.061 * arc, stride), squat);
      if (front) {
        const brace = suplex
          ? envelope(t, 0.771, 0.801, 0.829, 0.865)
          : envelope(t, 0.752, 0.804, 0.872, 0.937);
        if (brace) shoe.lerp(support(suplex ? 0.815 : 0.832, 0.227, 0.418, soleDepth), brace);
      }
      const tilt = Math.atan2(Math.sin(p.pitch), Math.cos(p.pitch));
      p.shoe[i] = mix(p.shoe[i], -tilt + (front ? 0 : 0.764 * fold), squat);
      p.knees[i].x += d * 0.28 * squat;
      if (!front) p.knees[i].lerp(v(d * 0.226, -1.438, 0.82), fold * squat);
    }
    if (!lead && pop) {
      // Both boots stay planted through the sink until the legs extend.
      const brace = envelope(t, 0.248, 0.262, 0.298, 0.318);
      const goal = v(d * 0.15 + p.z / scale.x, soleDepth - p.y, -0.11 - p.x + d * 0.04);
      shoe.lerp(goal, brace);
      p.shoe[i] = mix(p.shoe[i], -p.pitch, brace);
      p.toe[i] = mix(p.toe[i], 0.12 * d, brace);
    } else if (!lead) {
      // A bent torso must not pull the receiver's boots off the mat.
      // Hold both soles in ring space until the actual upward drive. The
      // headscissors receiver jumps as the lifter drives. Bent that far
      // over, the soles stand back from the hips, side by side, so the
      // knees bend forwards without passing the hip's flexion range.
      const brace = kneels
        ? envelope(t, 0.141, 0.247, 0.325, 0.352)
        : envelope(t, 0.141, 0.247, 0.325, 0.392);
      const lane = suplex ? 0.188 : 0;
      const goal = v(
        d * 0.196 + (p.z - lane) / scale.x,
        soleDepth - p.y,
        (kneels ? -0.6 : -0.56) - p.x + (kneels ? 0 : d * 0.073),
      );
      shoe.lerp(goal, brace);
      p.shoe[i] = mix(p.shoe[i], -p.pitch, brace);
      p.toe[i] = mix(p.toe[i], 0.148 * d, brace);
    }
  }
  return p;
}

// A shared wrist target in ring space. The free hand settles on the top
// strand before the official calls for the break, then both release.
function wristlock(lead, { beat, u }, scale) {
  const { escape } = beat.attempt;
  const travel = (x) => envelope(x, 0.278, escape - 0.022, 0.711, 0.951);
  // The ropes are further off in a bigger ring.
  const more = ring.corner / 2;
  const at = (x) => {
    const drive = travel(x);
    const lock = envelope(x, 0.09, 0.22, 0.684, 0.805);
    const recoil = envelope(x, 0.65, 0.741, 0.772, 0.917);
    return {
      x: -0.79 + 0.314 * lock + (lead ? 1 : -1) * drive * (1.306 + more) - (lead ? 0.32 : -0.04) * recoil,
      z: (lead ? -1 : 1) * (1.178 + more) * drive,
      y: 0.92 - (lead ? 0.109 : 0.124) * lock + 0.04 * lock * Math.sin(31 * x),
      yaw: 0,
    };
  };
  const p = { ...stance(), ...at(u) };
  footwork(p, (t) => at(t / beat.length), u * beat.length, scale);
  const lock = envelope(u, 0.114, 0.221, escape + 0.015, 0.722);
  const crank = envelope(u, 0.218, 0.307, 0.576, 0.676);
  p.spine += (lead ? 0.162 : 0.25) * lock + (lead ? 0 : 0.243) * crank;
  p.twist += (lead ? 0.29 : -0.18) * lock;
  p.nod += 0.24 * crank;
  const height = 1.342 - 0.305 * crank + Math.sin(u * 27) * 0.037;
  const across = 0.17 + 0.074 * crank;
  const wrist = v(((lead ? -1 : 1) * across) / scale.x, height / scale.y - p.y, 0.476);
  p.hands[lead ? 1 : 0].lerp(wrist, lock);
  const hold = envelope(u, 0.193, 0.26, escape, escape + 0.048);
  grasp(p, lead ? 1 : 0, lock, lead ? hold : 0.3 * hold, crank);
  if (lead) grasp(p, 0, lock, hold, crank);
  if (lead) {
    p.hands[0].lerp(wrist.clone().add(v(0.113, 0.03, 0.056)), lock);
    p.elbows[0].x += 0.42 * lock;
  } else {
    const reach = envelope(u, 0.366, escape, 0.69, 0.777);
    grasp(p, 1, reach, envelope(u, escape - 0.042, escape, escape + 0.018, 0.713));
    p.look -= 1.017 * envelope(u, 0.28, 0.43, 0.673, 0.81);
    // x = -1.80 and z = 1.65 lie on the 2.44 m diagonal, with 18 mm sag. In
    // a bigger ring the body and the rope are both further out.
    const rope = v((1.178 - (2.44 * Math.SQRT2 - 1.8)) / scale.x, 1.243 / scale.y - p.y, -0.018);
    p.hands[1].lerp(v(-0.486, 0.269, 0.071), lock);
    p.hands[1].lerp(rope, reach);
    p.elbows[1].x -= 0.47 * lock;
  }
  return p;
}

// The defender lands first. Slide across the chest, gather the near leg,
// then peel off to the side as the near shoulder comes off the canvas.
function nearFall(lead, { beat, u }, M, scale) {
  const { escape, impact } = beat.attempt;
  const dir = beat.offense ? -1 : 1;
  const { cover, pose } = M;
  const flat = [-0.327, 0.146, 0, -Math.PI / 2, 0, 0];
  const track = lead
    ? [
        [0, -0.79, 0.91, 0, 0, 0.08, 0],
        [0.13, -0.442, 0.738, 0.068, 0, 0.494, 0],
        [0.2, -0.247, 0.681, 0.185, 0.27, 0.48, 0.16],
        [impact, -0.12, 0.563, 0.416, 0.501, 0.426, 0.394],
        [0.354, ...cover],
        [escape - 0.018, ...cover],
        [escape + 0.036, 0.215, 0.562, 0.715, 0.946, 0.179, 1.04],
        [escape + 0.096, -0.137, 0.419, 0.883, 0.27, 0.414, 0.865],
        [0.81, -0.576, 0.567, 0.735, 0, 0.291, 0.58],
        [0.936, -0.927, 0.923, 0.251, 0, 0.152, 0.193],
      ]
    : [
        [0, -0.78, 0.915, 0, 0, 0.1, 0],
        [0.13, -0.321, 0.885, 0, 0, 0.274, 0],
        [0.187, -0.285, 0.83, 0, -0.33, 0.057, 0],
        [0.232, -0.319, 0.443, 0, -1.251, 0, 0],
        [impact, ...flat],
        [0.272, -0.327, 0.178, 0, -1.54, 0.023, 0],
        [0.318, ...flat],
        [escape - 0.021, ...flat],
        [escape + 0.018, -0.343, 0.231, 0.064, -1.54, 0.088, 0],
        [escape + 0.074, -0.489, 0.164, 0.241, -1.49, 0.167, 0.139],
        [0.779, -0.806, 0.302, 0.419, -0.687, 0.562, 0.269],
        [0.851, -0.973, 0.539, 0.407, 0, 0.54, 0.251],
        [0.949, -0.98, 0.913, 0.188, 0, 0.161, 0.126],
      ];
  function at(s) {
    const a = pose(track, s);
    a.yaw *= dir;
    a.z *= dir;
    return a;
  }
  const p = { ...stance(), ...at(u) };
  footwork(p, (t) => at(t / beat.length), u * beat.length, scale);
  const tackle = envelope(u, 0.06, 0.157, 0.205, 0.302);
  const flatWeight = envelope(u, 0.16, lead ? 0.337 : impact, escape, escape + 0.139);
  const hook = envelope(u, 0.309, 0.414, escape - 0.031, escape + 0.041);
  const push = envelope(u, escape - 0.014, escape + 0.018, escape + 0.053, 0.777);
  const strain = hook * Math.sin((u - 0.392) * beat.length * 5.5);
  p.y += (lead ? 0.011 : 0.006) * strain;
  p.look += lead ? -dir * 0.52 * hook : 0.25 * strain;
  const rise = envelope(u, escape + 0.033, 0.771, 0.836, 0.939);
  const base = rot(p.pitch);
  p.twist *= 1 - flatWeight;
  if (!lead) p.twist -= 0.714 * push * dir;
  p.nod += 0.154 * flatWeight + 0.189 * rise;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const hand = p.hands[i],
      foot = p.feet[i];
    hand.lerp(lead ? v(d * 0.215, 0.193, 0.521) : v(d * 0.278, 0.285, 0.367), tackle);
    p.elbows[i].x += d * 0.85 * flatWeight;
    p.knees[i].x += d * 0.12 * flatWeight;
    if (lead) {
      foot.lerp(v(d * 0.229, -0.837, 0.214), flatWeight);
      hand.lerp(v(d * 0.294, 0.536, 0.299), flatWeight);
      p.shoe[i] = mix(p.shoe[i], 1.13, flatWeight);
    } else {
      foot.lerp(v(d * 0.187, -0.905 + 0.058 * strain, -0.043 + 0.087 * strain), flatWeight);
      foot.lerp(d === dir ? v(d * 0.26, -0.815, 0.359) : v(d * 0.21, -0.58, 0.071), push);
      hand.lerp(v(d * 0.435, 0.177, -0.053), flatWeight);
      hand.lerp(d === dir ? v(d * 0.297, 0.436, 0.576) : v(d * 0.496, 0.128, 0), push);
    }
    local(hand, base);
    local(foot, base);
    grasp(p, i, Math.max(tackle, flatWeight, rise), 0, lead ? flatWeight : push);
    if (!lead) {
      const sitting = envelope(u, escape + 0.047, escape + 0.102, 0.779, 0.866);
      foot.lerp(v(d * 0.22, 0.09 - p.y, 0.593), sitting);
      hand.x += d * 0.26 * sitting;
      hand.z += 0.34 * sitting;
    }
    hand.lerp(v(d * 0.318, 0.094 - p.y, lead ? 0.485 : 0.257), rise);
    foot.lerp(v(d * 0.244, 0.089 - p.y, 0.074 + d * dir * 0.37), rise * (lead ? 1 : smooth(u, 0.77, 0.858)));
  }
  return p;
}

function shortArmKnee(lead, { beat, u }, scale) {
  const hit = beat.hits[0][0];
  const drive = (s) => envelope(s, hit - 0.11, hit, hit + 0.009, hit + 0.102);
  const at = (s) => {
    const meet = envelope(s, 0.058, 0.255, 0.546, 0.799);
    const stagger = envelope(s, hit, hit + 0.092, 0.77, 0.934);
    const root = -0.807 + 0.324 * meet;
    return {
      x: root + drive(s) * (lead ? 0.174 : 0.197) - (lead ? 0 : 0.274 * stagger),
      y: 0.937 - (lead ? 0.059 : 0.023) * meet + (lead ? 0.043 * drive(s) : -0.104 * stagger),
      z: 0,
      yaw: 0,
    };
  };
  const p = { ...stance(), ...at(u) };
  footwork(p, (s) => at(s / beat.length), u * beat.length, scale);
  const hold = envelope(u, 0.171, 0.261, hit - 0.036, hit + 0.033);
  const wind = envelope(u, 0.25, hit - 0.09, hit - 0.062, hit + 0.005);
  const lift = envelope(u, hit - 0.067, hit, hit + 0.013, hit + 0.088);
  const grip = v(
    ((lead ? 1 : -1) * (0.188 + 0.13 * lift)) / scale.x,
    (1.154 + wind * 0.118 + lift * 0.152) / scale.y - p.y,
    -p.x - (lead ? 1 : -1) * drive(u) * 0.073,
  );
  p.hands[lead ? 0 : 1].lerp(grip, hold);
  grasp(p, lead ? 0 : 1, envelope(u, 0.125, 0.208, hit + 0.048, 0.69), lead ? hold : 0.4 * hold, hold);
  if (lead) {
    const planted = envelope(u, hit - 0.159, hit - 0.086, hit + 0.091, hit + 0.156);
    p.feet[0].lerp(v(0.111, soleDepth - p.y, -0.378 - p.x), planted);
    p.shoe[0] *= 1 - planted;
    p.toe[0] = mix(p.toe[0], 0.23, planted);
    p.feet[1].lerp(v(-0.19, -0.756, -0.321), wind);
    p.feet[1].lerp(v(-0.055, -0.234, 0.487), lift);
    p.knees[1].lerp(v(0.107, 1, 0.39), lift);
    p.shoe[1] += 0.591 * lift;
    p.twist += 0.337 * wind - 0.294 * lift;
    p.spine -= 0.163 * lift;
    p.hands[1].lerp(v(-0.441, 0.604, 0.191), wind + lift * (1 - wind));
  } else {
    const fold = envelope(u, hit, hit + 0.063, 0.679, 0.901);
    p.spine += 0.074 * hold + 0.616 * fold;
    p.twist += 0.19 * hold + 0.319 * fold;
    p.nod += 0.3 * fold;
    for (const i of [0, 1]) p.hands[i].lerp(v(i ? -0.039 : 0.088, i ? 0.097 : 0.013, 0.266), fold);
  }
  return p;
}

// The move on its own clock, before the handover at either end.
// The spinebuster lands where a classic powerbomb does, astride and on the
// knees, so both get up with the same recovery from there.
function slam(beat, lead, u, pose, scale) {
  const p = slamPose(stance(), beat, lead, u, scale);
  const w = slamSettle(beat, lead, u);
  if (!w) return p;
  const up = carry({ ...beat, form: undefined }, lead, u, pose, scale, (root, r) =>
    slamLine(beat, lead, r, root),
  );
  return handOver(p, up, w);
}

// The same for the chokeslam.
function choke(beat, lead, u, pose, scale) {
  const p = chokePose(stance(), beat, lead, u, scale);
  const w = chokeSettle(beat, lead, u);
  if (!w) return p;
  const up = carry(beat, lead, u, pose, scale, (root, r) => chokeLine(beat, lead, r, root));
  return handOver(p, up, w, p);
}

// From one pose to the next, limb by limb.
function handOver(p, up, w, into = up) {
  // The two may count the same lie a whole turn apart. Take the short way.
  for (const key of ["yaw", "pitch"]) up[key] -= Math.round((up[key] - p[key]) / (2 * Math.PI)) * 2 * Math.PI;
  for (const key of Object.keys(up)) {
    if (typeof up[key] === "number") into[key] = mix(p[key] ?? up[key], up[key], w);
    else if (typeof up[key][0] === "number")
      for (const i of [0, 1]) into[key][i] = mix(p[key][i], up[key][i], w);
    else for (const i of [0, 1]) into[key][i].copy(p[key][i].clone().lerp(up[key][i], w));
  }
  return into;
}

function perform(side, frame, M, scale) {
  const { beat: b, u } = frame;
  const { offense, key, hits, fatigue, variant, length } = b;
  const lead = side === offense,
    sign = lead ? 1 : -1;
  const tired = fatigue[side],
    blown = worn(tired);
  if (isChase(b)) return chasePose(stance, b, side, u, scale, { slump, blown, blend: blendPose });
  if (isCharge(b)) return chargePose(stance, b, side, u, scale, { slump, blown, blend: blendPose });
  const paired = key === "drag" || key === "turn";
  // Keep the shared grip inside the shorter arm span. Convert it from
  // ring coordinates into each wrestler's scaled local coordinates.
  const halfSpan = (gap) => (key === "turn" ? Math.min(0.558, gap * 0.414) : gap * 0.394);
  if (key === "wristlock") return wristlock(lead, frame, scale);
  if (key === "hold") return headlock(stance(), lead, frame, scale);
  if (isFlip(b)) return flipPose(stance(), b, lead, u, scale);
  if (key === "cover") return nearFall(lead, frame, M, scale);
  if (key === "knee") return shortArmKnee(lead, frame, scale);
  if (key === "dropkick") return dropkick(stance(), lead, frame, scale);
  if (isSlam(b)) return slam(b, lead, u, M.pose, scale);
  if (isOutside(b)) return outsidePose(stance, b, lead, u, scale, side);
  if (key === "chokeslam") return choke(b, lead, u, M.pose, scale);
  if (["suplex", "powerbomb"].includes(key)) return carry(b, lead, u, M.pose, scale);
  if (isTrade(b)) {
    const p = tradePose(stance, b, side, u, scale, { attack, clips, slump, blown, pair: frame.pair });
    if (frame.still) return p;
    let weight = 1;
    for (const [f] of hits) weight = Math.min(weight, 1 - envelope((u - f) * length, -0.5, -0.12, 0.3, 1));
    if (weight) poise(p, frame.time ?? 0, scale, { side, tired: blown, weight });
    return p;
  }
  const phase = (r) => smooth(r, 0.154, 0.805);
  // Tied up, the hips stay back and each puts their weight on the other.
  const leaning = (r) => envelope(r, 0.125, 0.25, 0.75, 0.875);
  function at(r) {
    const x = phase(r);
    if (paired) {
      const [gap, angle, a, h, mx, mz] = sample(clips[key], x);
      const turn = key === "turn";
      const yaw = turn ? angle + (-Math.PI * 2 - clips.turn.at(-1)[1]) * x : angle;
      const radius = halfSpan(gap);
      return {
        x: -radius * Math.cos(yaw) + sign * (turn ? mx * 0.74 : 0.45 - mz * 0.68),
        y: (lead ? a : h) - 0.092,
        z: radius * Math.sin(yaw) + sign * (turn ? mz * 0.79 : mx * 0.56),
        yaw,
      };
    }
    if (key === "rebound") return linePath(lead, b, r);
    const tie = key === "clinch";
    const sway = variant * Math.sin(2 * Math.PI * r) * (tie ? 0.19 : 0.3);
    let gap = tie ? 0.419 + 0.115 * leaning(r) : 0.585;
    for (const [f, s, type] of hits) {
      const dt = (r - f) * length;
      const step = type === "kick" ? 0.066 : type === "high" ? 0.147 : key === "body" ? 0.164 : 0.077;
      gap -= step * envelope(dt, -0.54, -0.04, 0.033, 0.41);
      if (s !== side) gap += 0.13 * envelope(dt, 0, 0.24, 0.3, 0.57);
    }
    // Lock up ear to ear. Each steps to the side away from their collar
    // arm so the heads pass beside each other instead of meeting.
    const ear = tie ? -0.1 * envelope(r, 0.079, 0.21, 0.787, 0.89) : 0;
    return {
      x: -gap * Math.cos(sway) + sign * 0.126 * Math.sin(3 * Math.PI * r),
      y: 0.937 - 0.052 * blown - 0.012 * heft(scale) - (tie ? 0.063 : 0),
      z: gap * Math.sin(sway) + ear,
      yaw: sway,
    };
  }
  const p = { ...stance(), ...at(u) };
  // Enter and leave the exchange with both feet down. Holding the
  // boundary footprints lets the transition finish its second step
  // before the in-move rhythm lifts the other boot.
  const from = 0.12 * length,
    to = 0.88 * length;
  const runner = key === "rebound" && lead;
  const rhythm = runner ? 0.23 + 0.041 * tired : 0.305;
  const step = (to - from) / Math.max(1, Math.round((to - from) / rhythm));
  const clock = Math.min(to, Math.max(from, u * length));
  footwork(p, (t) => at(t / length), clock, scale, { phase: -from, gait: { step, swing: 0.89 } });
  slump(p, blown);
  if (runner) {
    // Give the striking arm back to the clothesline before the wind-up.
    const motion = envelope(u, 0.14, 0.22, 0.4, 0.46) + envelope(u, 0.773, 0.803, 0.835, 0.879);
    travel(p, (t) => at(t / length), clock, (clock - from) / step, tired, motion);
    const share = runShare(b, u);
    if (share) blendPose(p, runUp(stance(), at, b, u, scale, tired), share, scale);
  }
  const grip = envelope(u, 0.079, 0.21, 0.787, 0.89);
  if (paired) {
    const [gap, , a, h, , , along, height, across] = sample(clips[key], phase(u));
    const arm = key === "drag" && !lead ? 0 : 1;
    const target = v(
      (-sign * across) / scale.x,
      ((a + h) * 0.5 + height - 0.092) / scale.y - p.y,
      halfSpan(gap) + sign * along * (key === "turn" ? 0.82 : 0.53),
    );
    p.hands[arm].lerp(target, grip);
    grasp(p, arm, grip, envelope(u, 0.19, 0.267, 0.754, 0.838));
    p.spine += 0.12 * grip;
    // The free hand rests out in front of the hip. Held behind the hip with
    // the elbow at the side, the forearm would point out and back, which
    // needs more outward turn than a shoulder has.
    p.hands[1 - arm].lerp(v((arm ? 1 : -1) * 0.438, 0.208, 0.08), grip);
  } else if (key === "clinch") {
    for (const i of [0, 1]) grasp(p, i, grip, envelope(u, 0.193, 0.26, 0.738, 0.84));
    const weight = 0.27 * leaning(u);
    p.pitch += weight;
    for (const i of [0, 1]) p.shoe[i] -= weight;
    p.spine += grip * 0.21;
    p.nod -= 0.55 * weight;
    p.hands[0].lerp(v(0.165, 0.516 - 0.1 * weight, 0.578 + 0.4 * weight), grip);
    p.hands[1].lerp(v(-0.176, 0.389 - 0.1 * weight, 0.49 + 0.4 * weight), grip);
    p.twist += 0.246 * grip;
  } else if (key === "rebound" && lead) {
    // Arms out along the top rope, chest open, as the ropes take the weight.
    const rebound = envelope(u, 0.27, 0.4, 0.468, 0.535);
    p.spine -= 0.34 * rebound;
    for (const i of [0, 1]) p.hands[i].lerp(v(i ? -0.56 : 0.56, 0.347, -0.268), rebound);
  }
  if (key === "rebound") clothesline(p, lead, frame, scale);
  for (const [f, s, type, miss] of hits) {
    if (type === "clothesline") continue;
    const dt = (u - f) * length;
    if (side === s) {
      attack(p, clips[type], dt, type);
      if (Math.abs(dt) < 0.41) plant(p, at(f), dt, type, scale);
    } else {
      const duck = miss;
      const effect = envelope(dt, duck ? -0.42 : 0, duck ? -0.02 : 0.113, 0.176, 0.513);
      const bodyHit = type === "kick" || key === "body";
      if (!duck) recoil(p, dt, type, bodyHit);
      p.nod += effect * (bodyHit ? 0.3 : -0.348);
      p.twist += effect * (duck ? 0.62 : type === "jab" ? 0.395 : -0.371);
      p.spine += effect * (duck ? 0.66 : bodyHit ? 0.438 : -0.332);
      if (bodyHit) for (const hand of p.hands) hand.lerp(v(hand.x * 0.54, 0.122, 0.31), effect);
      if (duck) {
        for (const hand of p.hands) hand.z += 0.29 * effect;
        p.y -= effect * 0.228;
        for (const foot of p.feet) foot.y += effect * 0.228;
      }
    }
  }
  if (!frame.still) {
    // Still on both feet and not in the middle of a strike or a run.
    let weight = smooth(p.y, 0.7, 0.84) * (1 - smooth(Math.abs(p.pitch), 0.3, 0.6));
    for (const [f] of hits) weight *= 1 - envelope((u - f) * length, -0.55, -0.16, 0.2, 0.7);
    if (runner) weight *= 1 - envelope(u, 0.14, 0.22, 0.86, 0.93);
    else if (paired || key === "clinch") weight *= 1 - 0.65 * grip;
    if (weight) poise(p, frame.time ?? 0, scale, { side, tired: blown, weight });
  }
  p.exertion = tired;
  return p;
}

// Each exchange fades in from, and back out to, a guard over this share
// of its length. Contacts and grips all fall inside the remainder.
// Fatigue in the posture of a wrestler on guard: the back rounds, the head
// drops and the hands come down from the chin.
function slump(p, blown) {
  p.spine += 0.012 + 0.125 * blown;
  p.nod += 0.02 + 0.1 * blown;
  p.hands[0].y -= 0.012 + 0.11 * blown;
  p.hands[1].y -= 0.01 + 0.1 * blown;
}
const edgeOf = (beat) => beat.edge ?? 0.12;

// Back-to-back exchanges never return to the shared opening stance. Walk
// from where the last move's action left this wrestler to where the next
// one's begins, skipping each move's own trip out to a neutral corner.
// The route and its footfalls are measured from the boundary itself, so
// both sides of it, and any seek, reconstruct the same guard.
function handover(side, frame, M, scale) {
  const { beat, u, prev, next } = frame;
  const leaving = u > 0.5;
  const other = leaving ? next : prev;
  if (!other?.key) return null;
  const [a, b] = leaving ? [beat, other] : [other, beat];
  const sec = leaving ? (u - 1) * beat.length : u * beat.length;
  const before = edgeOf(a) * a.length,
    after = edgeOf(b) * b.length;
  // The footprints are measured from where the two exchanges stand, without
  // the shifting of weight on top.
  const settled = (of, at) =>
    perform(side, { ...frame, beat: of, u: at, prev: null, next: null, still: true }, M, scale);
  const from = settled(a, 1 - edgeOf(a)),
    to = settled(b, edgeOf(b));
  const turn = to.yaw - Math.round((to.yaw - from.yaw) / (2 * Math.PI)) * 2 * Math.PI;
  const route = (r) => ({
    x: mix(from.x, to.x, r),
    z: mix(from.z, to.z, r),
    yaw: mix(from.yaw, turn, r),
  });
  const at = (sec + before) / (before + after);
  const progress = smooth(at, 0, 1);
  const tired = mix(a.fatigue[side], b.fatigue[side], progress);
  // Keep breathing and shifting weight through the boundary. A guard that
  // holds one sample of the opening reads as a reset between moves.
  const clock = b.start + sec;
  const p = { ...stance(), ...route(progress) };
  const blown = worn(tired);
  p.y = 0.937 - 0.052 * blown - 0.012 * heft(scale);
  // Take one deliberate step with each boot for every 45 cm, starting
  // with the boot nearer the way of travel. Each print is fixed in the
  // ring, so the pelvis passes over a planted boot, not a sliding one.
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const heading = (from.yaw + turn) / 2;
  const forward = dx * Math.cos(heading) - dz * Math.sin(heading),
    lateral = -dx * Math.sin(heading) - dz * Math.cos(heading);
  const first = forward + lateral >= 0 ? 0 : 1;
  const travel = Math.hypot(dx, dz) + 0.3 * Math.abs(turn - from.yaw);
  const strides = Math.max(1, Math.ceil(travel / 0.45));
  const slot = 0.76 / (2 * strides);
  const swing = Math.min(slot, 0.5 / (before + after));
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const print = (r) => {
      const { x, z, yaw } = route(r);
      const across = d * 0.175 * scale.x,
        lead = d * 0.158;
      return {
        x: x - Math.sin(yaw) * across + Math.cos(yaw) * lead,
        z: z - Math.cos(yaw) * across - Math.sin(yaw) * lead,
        yaw,
      };
    };
    // Which of this boot's steps is under way, and how far through it.
    const order = i === first ? 0 : 1;
    let done = 0,
      phase = 0;
    for (let k = 0; k < strides; k++) {
      const middle = 0.12 + (2 * k + order + 0.5) * slot;
      const r = (at - middle) / swing + 0.5;
      if (r >= 1) done = k + 1;
      else if (r > 0) {
        done = k;
        phase = r;
      }
    }
    const here = print(done / strides),
      there = print(Math.min(1, (done + 1) / strides));
    const glide = phase * phase * (3 - 2 * phase);
    const reach = Math.hypot(there.x - here.x, there.z - here.z) + 0.3 * Math.abs(there.yaw - here.yaw);
    const arc = Math.sin(Math.PI * phase) ** 2 * smooth(reach, 0.012, 0.06);
    const x = mix(here.x, there.x, glide) - p.x,
      z = mix(here.z, there.z, glide) - p.z;
    const angle = mix(here.yaw, there.yaw, glide) - p.yaw;
    p.feet[i].set(
      (-sin * x - cos * z) / scale.x,
      soleDepth + arc * (0.034 + 0.05 * Math.min(1, reach / 0.4)),
      cos * x - sin * z,
    );
    p.toe[i] = d * 0.12 + Math.atan2(Math.sin(angle) / scale.x, Math.cos(angle));
    p.shoe[i] = 0.3 * arc * Math.cos(Math.PI * phase) * Math.sign(forward || 1);
    p.twist += d * arc * 0.05;
  }
  // Let the pelvis give on a long stride before a knee runs out of reach.
  for (const [i, f] of p.feet.entries()) {
    const limit = f.y + Math.sqrt(Math.max(0, 0.914 ** 2 - (f.x - (i ? -0.13 : 0.13)) ** 2 - f.z ** 2));
    p.y -= Math.max(0, p.y - limit);
  }
  for (const foot of p.feet) foot.y -= p.y;
  slump(p, blown);
  poise(p, clock, scale, { side, tired: blown });
  return { pose: p, effort: tired };
}

// Who goes down in each move and how hard, for the attacker and the
// receiver, on a scale where a powerbomb is one. The last entry is what
// the wrestler favours once back on their feet.
const bumps = {
  powerbomb: [0, 1, "back"],
  chokeslam: [0, 0.95, "back"],
  suplex: [0.4, 0.9, "back"],
  rebound: [0, 0.8, "chest"],
  dropkick: [0.2, 0.75, "chest"],
  cover: [0, 0.55, "back"],
  knee: [0, 0.5, "ribs"],
  outside: [0, 0.8, "back"],
};
function bump(beat, side) {
  const entry = bumps[beat.key];
  const level = entry?.[side === beat.offense ? 0 : 1];
  if (!level) return null;
  // A near fall is felt from the kickout. The knee doubles its target over
  // on its own clock, so favour the ribs from where that fold lets go.
  // After a fight at ringside it shows once they are back inside.
  const at =
    beat.key === "cover"
      ? beat.attempt.escape
      : beat.key === "knee"
        ? 0.68
        : beat.key === "outside"
          ? 1 - 2 / beat.length
          : beat.landing;
  return { level, at, favour: entry[2] };
}

// How much of the last landing this wrestler still shows, from zero to
// one. It lasts longer on a tired wrestler, applies only once they are
// upright again and leaves both hands free before the next move's grips.
// The match clock alone decides it, so a seek shows the same wrestler.
export function selling(p, side, frame, weight = 1) {
  const { beat, u, prev } = frame;
  let source = beat,
    hurt = bump(beat, side),
    since,
    share = 1;
  if (hurt && u >= hurt.at) {
    since = (u - hurt.at) * beat.length;
    // With no exchange to hand over to, straighten up with the fade into
    // the shared tag or finish, which has its own choreography.
    if (u > 0.5 && !frame.next?.key) share = weight;
  } else {
    hurt = prev?.key && weight < 1 ? bump(prev, side) : null;
    if (!hurt) return null;
    source = prev;
    since = (1 - hurt.at) * prev.length + u * beat.length;
    share = 1 - weight;
  }
  // Shaken off in a few seconds early on. Late in a hard match it stays.
  const wear = worn(source.fatigue[side]);
  const hold = 2.8 + 2.6 * wear,
    fade = 2.4 + 2.6 * wear;
  const upright = smooth(p.y, 0.68, 0.86) * (1 - smooth(Math.abs(Math.sin(p.pitch)), 0.1, 0.42));
  const felt = smooth(since, 0, 0.5) * (1 - smooth(since, hold, hold + fade));
  const peak = hurt.level * (0.62 + 0.38 * wear);
  const level = peak * felt * share * upright;
  if (!(level >= 0.001)) return null;
  // Favour the side away from the arm that pushed up off the canvas.
  const d = (source.variant || 1) * (side === source.offense ? 1 : -1);
  return { level, peak, favour: hurt.favour, d, since };
}

function sell(p, { level, peak, favour, d, since }) {
  const i = d > 0 ? 0 : 1;
  const breath = Math.sin(since * 5.2);
  // Hunch over the planted boots. Lowering the pelvis alone would lift them.
  const sink = 0.03 * level;
  p.y -= sink;
  for (const foot of p.feet) foot.y += sink;
  p.spine += (0.25 + 0.022 * breath) * level;
  p.nod += 0.16 * level;
  p.twist += d * 0.09 * level;
  p.look -= d * 0.07 * level;
  // A light knock only drops the guard. A heavy one brings a hand to the
  // small of the back, the collarbone or the ribs while the other hangs.
  // How hard the landing was picks the spot, so the hand travels there
  // once as the hurt comes on and never swaps targets on the way.
  const clutch = smooth(peak, 0.22, 0.52);
  // Rest the palm on the skin of the hunched trunk. A spot fixed to the
  // upright body would end up inside the chest once it bends forward.
  const lean = rot(0.9 * p.spine, 0.9 * p.twist);
  const pivot = v(0, 0.17, 0);
  const hold = (
    favour === "back"
      ? v(d * 0.168, 0.165, -0.118)
      : favour === "chest"
        ? v(d * 0.052, 0.462, 0.235)
        : v(-d * 0.045, 0.268, 0.215)
  )
    .sub(pivot)
    .applyQuaternion(lean)
    .add(pivot);
  const share = level / peak;
  const travel = share * mix(peak, 1, clutch);
  p.hands[i].lerp(v(d * 0.2, 0.3, 0.36).lerp(hold, clutch), travel);
  // The hand swings wide of the hip on its way to the back. Straight across,
  // it would pass through the waist and spin the folded arm round.
  if (favour === "back") p.hands[i].add(v(d * 0.5, -0.1, 0.5).multiplyScalar(travel * (1 - travel)));
  p.hands[1 - i].lerp(v(-d * 0.218, 0.168, 0.262), 0.85 * level);
  p.elbows[i].lerp(favour === "back" ? v(d, -0.22, -0.6) : v(d * 0.8, -0.8, 0.1), share * clutch);
  for (const j of [0, 1]) p.curl[j] = mix(p.curl[j], j === i ? 0.2 : 0.34, level);
  p.exertion = Math.max(p.exertion || 0, level);
  p.sell = level;
}

export function exchange(rest, side, frame, M, scale = { x: 1, y: 1 }) {
  const edge = edgeOf(frame.beat);
  const weight = envelope(frame.u, 0, edge, 1 - edge, 1);
  const link = weight < 1 ? handover(side, frame, M, scale) : null;
  let p = link ? link.pose : rest;
  if (weight) {
    const move = perform(side, frame, M, scale);
    p = blendPose(p, move, weight, scale);
    if (move.exertion != null) p.exertion = move.exertion * weight;
    if (isOutside(frame.beat)) {
      p.brace = weight;
      p.grips = move.grips;
      outsideFloor(p, side, frame.beat.offense, scale);
    }
  }
  if (link) p.exertion = (p.exertion || 0) + link.effort * (1 - weight);
  const hurt = selling(p, side, frame, weight);
  if (hurt) sell(p, hurt);
  return p;
}

// The ramp is pitched down towards the near end. The model's +Z is forward.
export function entrance(frame, offset, scale = { x: 1, y: 1 }) {
  const { u, beat } = frame;
  const t = u * beat.length;
  const { gait } = beat;
  const at = (time) => ({ x: offset, z: walkPosition(time - gait.start), yaw: -Math.PI / 2 });
  const p = { ...stance(), ...at(t) };
  const pace = smooth(t, gait.start, gait.start + 0.72);
  p.floor = rampHeight(p.z) / scale.y;
  p.rampScale = scale.y;
  p.y = 1.01 + p.floor;
  p.spine = 0.035 + 0.03 * pace;
  for (const knee of p.knees) knee.x *= 0.45;
  // Tall and easy, heel to toe, with the shoulders going against the hips.
  const { lead, amount } = stride(p, at, t, scale, { gait });
  settleHips(p, scale);
  for (const foot of p.feet) foot.y -= p.y;
  const broad = 0.062 + 0.02 * heft(scale);
  swingArms(p, walk, lead, amount, { scale, wide: broad, swing: 1.1 });
  const pose = envelope(u, 0.015, 0.185, 0.299, 0.455);
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const target =
      beat.pose === 0
        ? v(0.45 * d, 0.98, 0)
        : beat.pose === 1
          ? v(d * 0.716, 0.53, 0.12)
          : v(d * 0.22, i ? 0.986 : 0.221, 0.17);
    p.hands[i].lerp(target, pose);
    p.curl[i] = mix(0.36, beat.pose === 1 ? 0.05 : 0.97, pose);
    // Clear the shoulder as the arm sweeps up and back down.
    const arc = Math.sin(Math.PI * pose);
    p.hands[i].x += d * 0.343 * arc;
    p.hands[i].z += 0.36 * arc;
    p.elbows[i].z -= 0.67 * arc;
  }
  p.look = 0.48 * Math.sin(u * 8);
  p.nod = -0.18 * pose;
  return p;
}

// Walk along the far side of the ring, facing the action. Exchanges use
// the same continuous clock at both edges, including the footwork solver's
// look-ahead for the next landing. Step clear of a runner or a falling body.
export function officialRoute(sec, clock, t, sample, sign, decision) {
  const beat = sample?.beat;
  const phase = 0.72 * sec;
  let x = 0.74 * Math.sin(phase),
    z = -1.874 + 0.11 * Math.cos(1.23 * sec);
  let aim = 0;
  // Use the same shoulder-side approach for a kickout and a finish.
  function approach(w) {
    // Kneel outside the spread arms. Face straight down the counting
    // lane so the hand and elbow can swing clear of either wrestler.
    const lane = sign * 1.6;
    x = mix(x, lane, w);
    z = mix(z, -1.48, w);
    aim = lane * w;
  }
  if (beat?.key) {
    const r = sample.u + later(sample, sec - clock) / beat.length;
    if (beat.attempt?.counts) {
      // Stay clear of a sunset flip until the opponent is down.
      const wait = beat.attempt.impact - 0.255;
      approach(envelope(r, 0.096 + wait, 0.327 + wait, 0.733, 0.909));
      // Rock back as the shoulder rises. The far hand sweeps through
      // the counting lane when the defender rolls onto their side.
      const back = envelope(r, beat.attempt.escape, beat.attempt.escape + 0.044, 0.708, 0.878);
      x += sign * 0.148 * back;
      z -= 0.18 * back;
    } else if (beat.key === "wristlock") {
      // The escape can be at the far or near rope. Approach from the
      // inside of the ring without standing in the wrestlers' path.
      const w = envelope(r, 0.241, 0.548, 0.707, 0.896);
      x = mix(x, sign > 0 ? -0.266 : -0.866, w);
      z = mix(z, sign > 0 ? -1.976 : -1.242, w);
      aim = sign * 1.28 * w;
    } else if (isChase(beat)) {
      // Clear of the whole run, on the side of it with nobody in the far ropes.
      const { x: away } = chaseRopes(beat).find((side) => side.z < 0);
      const w = envelope(r, 0.1, 0.24, 0.8, 0.94);
      x = mix(x, -away * 0.95, w);
      z = mix(z, -1.86, w);
    } else if (isCharge(beat)) {
      // On the other side of the ring from that corner, looking across at it.
      const w = envelope(r, 0.1, 0.24, 0.8, 0.94);
      x = mix(x, -chargeCorner(beat).x * 0.55, w);
      z = mix(z, -1.92, w);
    } else if (beat.landing != null) {
      const lane = beat.key === "rebound" || beat.key === "dropkick";
      const w = envelope(r, 0.118, 0.34, beat.landing + 0.018, 0.92);
      // Leave the far ropes to an opponent who is sent into them.
      const side = beat.form === "spinebuster" ? -0.62 : lane ? 0.232 : 0.767;
      x = mix(x, sign * side, w);
      z = mix(z, -2.094, w);
    } else if (isTrade(beat) && beat.trade.to !== "middle") {
      // Out of the line of a fight that is heading for the ropes or a corner.
      const [far, away] = officialTrade(beat);
      const w = envelope(r, beat.trade.wall - 1.3 / beat.length, beat.trade.wall, 0.88, 1);
      x = mix(x, far, w);
      z = mix(z, away, w);
    } else if (isOutside(beat)) {
      // Over to the near ropes to count the pair outside, and out of the way
      // again before they slide in.
      const near = officialOutside(beat, r);
      if (near) {
        const yaw = Math.atan2(-x, -z) - Math.PI / 2;
        return { x: mix(x, near.x, near.w), z: mix(z, near.z, near.w), yaw: mix(yaw, near.yaw, near.w) };
      }
    }
  } else {
    const time = t + sec - clock;
    const w = envelope(time, 18.47, 20.41, 23.39, 25.32);
    if (decision) {
      x = mix(x, 0, w);
      z = mix(z, -1.34, w);
    } else approach(w);
  }
  return { x, z, yaw: Math.atan2(aim - x, -z) - Math.PI / 2 };
}

// The head tracks the active pair after contact corrections. Reading their
// current positions here leaves the referee's planted ankles independent
// of the speed of a strike or a tag change.
function watchPair(p, pair, low, sign, height) {
  const x = pair ? (pair[0].x - pair[1].x) * 0.5 : 0;
  const z = pair ? (pair[0].z - pair[1].z) * 0.5 : 0;
  const y = pair ? (pair[0].y + pair[1].y) * 0.5 + 0.31 : 1.26;
  const dx = x - p.x,
    dz = Math.max(0.31, z - p.z);
  const turn = Math.atan2(dx, dz) - (p.yaw + Math.PI / 2);
  const track = Math.max(-0.8, Math.min(0.8, turn));
  p.look = track;
  p.twist += 0.32 * track * (1 - low);
  const sight = Math.atan2(p.y + 0.71 - y, Math.hypot(dx, dz));
  p.gaze = Math.max(-0.38, Math.min(0.56, sight)) - 0.14;
  if (!low) return;
  // Follow the near shoulder, including its rise on a kickout. Work
  // from the eyes in the kneeling stance, undoing the hip pitch before
  // measuring the remaining head turn. The planted limbs stay fixed.
  const defender = pair?.[sign > 0 ? 1 : 0];
  const raised = 0.15 * Math.abs(Math.sin(defender?.twist || 0));
  const aim = v(
    sign * (0.49 - (defender?.x ?? -0.33)) - p.x,
    (defender?.y ?? 0.14) + 0.02 + raised - 0.48 * height,
    -sign * (defender?.z || 0) - 0.14 - p.z - 0.63,
  ).applyQuaternion(rot(-p.pitch));
  p.look = mix(track, Math.max(-0.8, Math.min(0.8, Math.atan2(aim.x, aim.z))), low);
  const tilt = Math.atan2(-aim.y, Math.hypot(aim.x, aim.z)) - 0.095 - 0.1 * p.spine - p.nod;
  p.gaze = mix(p.gaze, Math.max(-0.49, Math.min(0.25, tilt)), low);
}

export function official(m, t, M, sample, scale = { x: 1, y: 1 }, pair) {
  const b = sample?.beat;
  const attempt = b?.attempt;
  const u = sample?.u;
  const clock = sample?.time ?? (b?.key ? (b.start ?? t) + u * b.length : t);
  const s = (b?.key ? b.offense : m.winner) === 1 ? -1 : 1;
  const decision = M.decision(m);
  const count = attempt
    ? attempt.counts
      ? envelope(u, attempt.impact - 0.006, attempt.impact + 0.119, attempt.escape + 0.036, 0.763)
      : 0
    : !decision
      ? envelope(t, 20.01, 20.88, 23.05, 23.97)
      : 0;
  const route = sample?.route ?? ((sec) => officialRoute(sec, clock, t, sample, s, decision));
  const p = { ...stance(), ...route(clock) };
  const before = route(clock - 0.09),
    after = route(clock + 0.09);
  const pace = Math.min(1, Math.hypot(after.x - before.x, after.z - before.z) / 0.17);
  const dt = b?.landing != null ? (u - b.landing) * b.length : t - 20.25;
  const react = b?.landing != null || (!b && !decision) ? envelope(dt, -0.16, 0.1, 0.21, 0.68) : 0;
  p.y = 0.957 - 0.061 * react;
  p.twist = 0.015;
  footwork(p, route, clock, scale, { spacing: 0.134, lead: 0.042, sway: 0.013 });
  // Fold at both the hip and spine. Keep the toes on the floor as each
  // knee takes weight, with the supporting palm posted beside the cover.
  const standing = p.y;
  p.y = mix(standing, 0.364, count);
  p.pitch = 0.49 * count;
  p.spine = mix(0.117 + 0.169 * react, 1.09, count);
  p.nod = 0.035 + 0.058 * react;
  watchPair(p, pair, count, s, scale.y);
  const warn = attempt
    ? envelope(u, attempt.escape, attempt.escape + 0.086, 0.802, 0.907)
    : decision
      ? envelope(t, 20, 20.8, 22.97, 23.4)
      : 0;
  const strike = (dt) => envelope(dt, -0.235, -0.008, 0.056, 0.344);
  const mark = attempt?.counts
    ? Math.max(...attempt.counts.map((f) => strike((u - f) * b.length)))
    : M.pin(m)
      ? Math.max(...M.count.map((q) => strike(t - q)))
      : 1;
  const sweep = Math.sin(Math.PI * mark);
  for (const [i, d] of [
    [0, 1],
    [1, -1],
  ]) {
    const swing = 0.169 * Math.cos((Math.PI * clock) / 0.305) * d * pace;
    p.hands[i].set(d * (0.31 + 0.066 * react), -0.035 + 0.199 * react, 0.147 + swing + 0.215 * react);
    // The near-fall camera faces the head end. Count with the visible hand.
    const slap = d === (attempt?.counts ? s : -s);
    p.curl[i] = 0.19 * (1 - Math.max(count, warn));
    p.hands[i].lerp(
      slap ? v(d * 0.282, 0.715 - 1.05 * mark, 0.55 + 0.185 * sweep) : v(d * 0.27, -0.336, 0.577),
      count,
    );
    p.hands[i].z += 0.237 * Math.sin(Math.PI * count);
    p.elbows[i].x += d * 0.57 * count;
    p.feet[i].y += standing - p.y;
    const plant = slap ? smooth(count, 0.18, 1) : smooth(count, 0, 0.83);
    p.feet[i].lerp(v(d * 0.3, soleDepth - p.y, slap ? -0.168 : -0.252), plant);
    p.knees[i].lerp(v(d * 0.27, -0.99, 1), plant);
    p.shoe[i] = mix(p.shoe[i], 1.8, plant);
    p.hands[i].lerp(v(d * 0.76, 0.51, 0), warn);
    if (d === s) p.hands[i].lerp(v(d * 0.6, 0.897, 0.225), envelope(t, 23.7, 24.36, 25.34, 26.1));
  }
  if (isOutside(b)) countOutside(p, b, u);
  return p;
}

// Solve a two-link chain in the pole plane, constraining extension at both ends.
// The law of cosines keeps the wrist/ankle attached through the full motion.
// Flexion measured from straight. Preserve bone lengths, including when a
// requested target is too close to the socket or lies beneath the canvas.
export const flexion = { elbow: 145, knee: 135 };
// Hip and shoulder rotation: the turn of the thigh or upper arm about its
// own length, in degrees, inward and outward of a neutral reference. The
// reference is carried by the shortest swing from a centre direction that
// every reachable pose stays well away from the opposite of. The hip uses
// the clinical 45° each way. The shoulder centre lies in front of the
// scapular plane, where the window spans both the overhead and the arm-at-
// the-side ranges while still blocking a reversed elbow. Fade is how far
// from the middle of the range, in degrees, the pull back lets go; it sits
// short of half a turn so a limb bent exactly backwards turns back outward.
// See docs/RINGSIDE.md.
export const rotation = {
  hip: { centre: [0, -1, 0], inward: 45, outward: 45, fade: 150 },
  shoulder: { centre: [0.5, -0.5, 0.7], inward: 155, outward: 95, fade: 160 },
};
// How far the thigh swings, in the pelvis frame: flexion and extension in
// the side view, abduction and adduction out of that plane. Measured out
// of the plane, the abduction limit also covers a straddle with the hip bent.
export const hipSwing = { flexion: 130, extension: 30, abduction: 50, adduction: 30 };
const radians = (x) => (x * Math.PI) / 180;
// Radians beyond the hip's swing range for a unit thigh direction.
export function hipExcess(thigh, d) {
  const flex = Math.atan2(thigh.z, -thigh.y);
  const out = Math.asin(Math.max(-1, Math.min(1, thigh.x * d)));
  return (
    Math.max(0, flex - radians(hipSwing.flexion), -radians(hipSwing.extension) - flex) +
    Math.max(0, out - radians(hipSwing.abduction), -radians(hipSwing.adduction) - out)
  );
}

// A boot raised past the hip's flexion range: a kicker leans the pelvis
// back to reach head height. The capture keeps the spine bend but not
// this tilt. Lean by the shortfall, on a standing leg only, assuming the
// knee rises above the hip-to-boot line as it does in a chambered kick.
const leanCap = 0.8;
function kickLean(b, p) {
  // Fade each condition in over a short band, so the lean never pops on.
  const upright = 1 - smooth(Math.abs(p.pitch), 0.25, 0.35);
  if (!upright) return 0;
  let lean = 0;
  for (const i of [0, 1]) {
    const hip = b[8 + i * 6];
    const standing = smooth(hip.y - p.feet[1 - i].y, 0.5, 0.6);
    const reach = p.feet[i].clone().sub(hip);
    const raised = smooth(reach.y, -0.35, -0.25);
    // A leg held out to the side needs no lean, and has no forward angle.
    const front = smooth(reach.z / Math.max(1e-6, Math.hypot(reach.x, reach.z)), 0.25, 0.6);
    if (!standing || !raised || !front) continue;
    const u = b[9 + i * 6].distanceTo(hip),
      l = b[10 + i * 6].distanceTo(b[9 + i * 6]);
    const length = Math.min(reach.length(), u + l);
    const above = Math.acos(Math.max(-1, Math.min(1, (length * length + u * u - l * l) / (2 * length * u))));
    const flex = Math.atan2(reach.z, -reach.y) + above;
    lean = Math.max(lean, standing * raised * front * (flex - radians(hipSwing.flexion - 4)));
  }
  return upright * Math.min(leanCap, lean);
}
function hinge(a, target, pole, u, l, reach, leg, floor, sign, limit, lying) {
  const axis = target.clone();
  axis.y = Math.max(axis.y, floor + (leg ? 0.043 : 0.055));
  axis.sub(a);
  if (axis.lengthSq() < 1e-10) axis.set(0.1 * sign, -0.25, 0.12);
  const length = Math.max(reach, Math.min(axis.length(), u + l - 0.00045));
  axis.normalize();
  const offset = (length * length + u * u - l * l) / (2 * length);
  const perp = pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const mid = a.clone().addScaledVector(axis, offset);
  const radius = Math.sqrt(Math.max(0, u * u - offset * offset));
  const clear = floor + (leg ? 0.078 : 0.061) - mid.y;
  // The allowable bends lie on a circle perpendicular to the limb. Rotate
  // along this circle to clear the floor rather than moving the joint alone.
  if (perp.lengthSq() < 1e-9)
    perp
      .set(sign, 0, 0)
      .addScaledVector(axis, -sign * axis.x)
      .normalize();
  if (radius * perp.y < clear) {
    const up = v(0, 1, 0).addScaledVector(axis, -axis.y);
    const side = v(axis.z, 0, -axis.x).normalize();
    const c = Math.min(1, clear / Math.max(1e-7, radius * up.length()));
    up.normalize();
    const around = (angle) =>
      up.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    const rest = Math.acos(Math.max(-1, c));
    const outward = side.x * sign < 0 ? -rest : rest;
    if (lying) {
      // Somebody flat on the mat has room on both sides of the arm. It lies on the
      // side it is on already, and goes over the top to get to the other one.
      const angle = Math.atan2(perp.dot(side), perp.dot(up));
      const over = smooth(Math.abs(angle), rest + 0.35 * (Math.PI - rest), Math.PI);
      const turn = Math.sign(angle) * rest * (1 - over);
      perp.copy(around(outward + (turn - outward) * lying));
    } else {
      if (side.x * sign < 0) side.negate();
      perp
        .copy(up)
        .multiplyScalar(c)
        .addScaledVector(side, Math.sqrt(1 - c * c));
    }
  }
  // The same circle holds every anatomical choice too: turning the bend
  // about the limb keeps the hand or foot exactly on its target.
  if (limit) limit(perp, axis, offset / u, radius / u, (q) => Math.max(0, clear - radius * q.y));
  mid.addScaledVector(perp, radius);
  return [mid, a.clone().addScaledVector(axis, length), perp, axis];
}

// Rest frames for the joint layer. Each knee or elbow is a hinge whose axis
// is fixed in both of its bones, so the kneecap and the point of the elbow
// always face the way the joint bends.
const anatomy = new WeakMap();
const frame = (along, across) => {
  const y = across.clone().addScaledVector(along, -across.dot(along)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, y, along.clone().cross(y)));
};
function joints(b) {
  let rig = anatomy.get(b);
  if (rig) return rig;
  rig = [];
  for (const i of [0, 1])
    for (const leg of [false, true]) {
      const j = 5 + i * 6 + (leg ? 3 : 0),
        d = i ? -1 : 1;
      const upper = b[j + 1].clone().sub(b[j]).normalize();
      const lower = b[j + 2]
        .clone()
        .sub(b[j + 1])
        .normalize();
      const axis = b[j + 2].clone().sub(b[j]).normalize();
      // The kneecap faces forward. The rest arm is bent, so its own bend
      // gives the point of the elbow.
      const front = leg ? v(0, 0, 1) : b[j + 1].clone().sub(b[j]);
      const hingeAxis = front.addScaledVector(axis, -front.dot(axis)).normalize().cross(axis).normalize();
      const { centre, inward, outward, fade } = rotation[leg ? "hip" : "shoulder"];
      const c = v(centre[0] * d, centre[1], centre[2]).normalize();
      // The neutral hinge at the centre: an upright thigh with the kneecap
      // forward, or a hanging arm with the forearm forward, carried there.
      const neutral = v(leg ? 1 : -1, 0, 0).applyQuaternion(
        new Quaternion().setFromUnitVectors(v(0, -1, 0), c),
      );
      rig.push({
        upper: frame(upper, hingeAxis).invert(),
        lower: frame(lower, hingeAxis).invert(),
        centre: c,
        neutral,
        inward: radians(inward),
        outward: radians(outward),
        middle: radians((inward - outward) / 2),
        half: radians((inward + outward) / 2),
        fade: radians(fade),
        d,
        leg,
      });
    }
  anatomy.set(b, rig);
  return rig;
}

// Twist of a hinge axis about the bone, inward positive, in the parent frame.
const swing = new Quaternion();
function twist(joint, bone, hingeAxis) {
  swing.setFromUnitVectors(joint.centre, bone);
  const reference = joint.neutral.clone().applyQuaternion(swing);
  reference.addScaledVector(bone, -reference.dot(bone)).normalize();
  const cross = reference.clone().cross(hingeAxis);
  return joint.d * Math.atan2(cross.dot(bone), reference.dot(hingeAxis));
}

// Turn the bend about the limb into the hip or shoulder's range. A legal
// pose is left untouched. Otherwise take a few damped Gauss-Newton steps
// from the requested turn, weighing the twist past the range, the thigh
// past its swing cone and any sinking into the mat against how far the bend
// moves. Every step is a smooth function of the pose, so the bend glides
// with the animation instead of jumping to a distant legal turn, and where
// turning barely changes the twist the requested bend is kept.
const turnSteps = 10,
  turnDamping = 0.15,
  turnCost = { leg: 0.02, arm: 1 };
// The twist past the range, signed by the shorter way back. Half a turn
// from the range neither way is shorter, so the pull fades to nothing
// there instead of flipping sides between frames. The fade point is set
// off the exact reverse, where a flipped pole puts a limb, so that a limb
// bent exactly backwards still turns back consistently one way.
function twistPull(t, joint) {
  let x = t - joint.middle;
  // Bring x into (fade - 2pi, fade], then measure the excess on its side.
  x -= 2 * Math.PI * (Math.floor((x - joint.fade) / (2 * Math.PI)) + 1);
  const over = Math.abs(x) - joint.half;
  if (over <= 0) return 0;
  const room = (x > 0 ? joint.fade : 2 * Math.PI - joint.fade) - joint.half;
  const s = Math.min(1, over / room);
  // Slope 1 at the edge of the range, easing to 0 at the fade point: a
  // quarter cosine for the hip, its square for the shoulder, whose poses
  // reach the fade point more often and so let go of it sooner.
  const shape = joint.leg
    ? (2 / Math.PI) * Math.sin((Math.PI * s) / 2)
    : s / 2 + Math.sin(Math.PI * s) / (2 * Math.PI);
  return Math.sign(x) * room * shape;
}
function limitTurn(joint, parent) {
  const inverse = parent.clone().invert();
  return (perp, axis, cosine, sine, sunk) => {
    const side = axis.clone().cross(perp);
    const start = perp.clone();
    const trial = new Vector3(),
      bone = new Vector3(),
      bend = new Vector3();
    const floor = sunk(start) + 1e-4;
    const residual = (angle, out) => {
      trial.copy(start).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
      bone.copy(axis).multiplyScalar(cosine).addScaledVector(trial, sine).applyQuaternion(inverse);
      bend.copy(trial).cross(axis).normalize().applyQuaternion(inverse);
      out[0] = twistPull(twist(joint, bone, bend), joint);
      out[1] = joint.leg ? hipExcess(bone.normalize(), joint.d) : 0;
      out[2] = 4 * Math.max(0, sunk(trial) - floor);
      return out;
    };
    const r = [0, 0, 0],
      ahead = [0, 0, 0],
      behind = [0, 0, 0];
    if (!residual(0, r).some((x) => x)) return;
    const h = 0.01,
      cost = joint.leg ? turnCost.leg : turnCost.arm;
    let angle = 0;
    for (let n = 0; n < turnSteps; n++) {
      residual(angle, r);
      residual(angle + h, ahead);
      residual(angle - h, behind);
      let jr = cost * angle,
        jj = cost + turnDamping;
      for (let k = 0; k < 3; k++) {
        const slope = (ahead[k] - behind[k]) / (2 * h);
        jr += slope * r[k];
        jj += slope * slope;
      }
      angle -= Math.max(-0.35, Math.min(0.35, jr / jj));
    }
    perp.copy(start).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
  };
}

// When no turn of the knee keeps the thigh inside the hip's range, the
// boot target itself is out of reach: swing the whole leg, bent as solved,
// about the hip to the edge of the range. The boot falls short of the
// target instead of the hip dislocating. Updates perp and axis in place.
const hipCentre = v(0, -0.64, 0.77);
function reachable(joint, base, start, mid, tip, perp, axis) {
  const inverse = base.clone().invert();
  const thigh = mid.clone().sub(start).normalize().applyQuaternion(inverse);
  if (!hipExcess(thigh, joint.d)) return [mid, tip];
  const centre = hipCentre
    .clone()
    .setX(0.17 * joint.d)
    .normalize();
  const pivot = thigh.clone().cross(centre);
  if (pivot.lengthSq() < 1e-10) return [mid, tip];
  pivot.normalize();
  const span = thigh.angleTo(centre);
  const turn = new Quaternion();
  let lo = 0,
    hi = span;
  for (let n = 0; n < 16; n++) {
    const angle = (lo + hi) / 2;
    turn.setFromAxisAngle(pivot, angle);
    if (hipExcess(thigh.clone().applyQuaternion(turn), joint.d)) lo = angle;
    else hi = angle;
  }
  // Back to the rig frame: the pivot was found in the pelvis frame.
  turn.setFromAxisAngle(pivot.applyQuaternion(base), hi);
  perp.applyQuaternion(turn);
  axis.applyQuaternion(turn);
  return [
    mid.sub(start).applyQuaternion(turn).add(start),
    tip.sub(start).applyQuaternion(turn).add(start),
    true,
  ];
}

// The collarbone and shoulder blade carry the joint with the arm, up and in as
// the elbow rises past the ribs. An arm that hangs, guards or reaches straight
// ahead leaves the shoulder where it was.
const shoulderTravel = { up: 0.052, inward: 0.02 };
function girdle(arm, chest, d) {
  arm.normalize().applyQuaternion(chest.clone().invert());
  const raised = smooth(arm.y, 0.3, 0.97);
  const { up, inward } = shoulderTravel;
  return v(-d * inward * raised, up * raised, 0).applyQuaternion(chest);
}
export function poseRig(m, b, p, torsoOnly = false, legsOnly = false) {
  const place = (i, at, q) => {
    const shift = b[i].clone().applyQuaternion(q).negate().add(at);
    m[i].makeRotationFromQuaternion(q).setPosition(shift);
  };
  const follow = (i, j, q) => place(i, b[i].clone().applyMatrix4(m[j]), q);
  const lean = torsoOnly ? 0 : kickLean(b, p) * (1 - (p.brace ?? 0));
  const base = rot(p.pitch - lean);
  // The hips turn and tip with the legs. Up the spine that gives way to the
  // chest's own turn and tilt, so a walk winds the trunk up and lets it go.
  const { hipYaw = 0, hipRoll = 0, chestRoll = 0 } = p;
  const turn = (f) =>
    base
      .clone()
      .multiply(rot(f * p.spine, f * p.twist + (1 - f) * hipYaw, f * chestRoll + (1 - f) * hipRoll));
  const pelvis = turn(0);
  place(0, v(0, 0, 0), pelvis);
  follow(1, 0, turn(0.55));
  follow(2, 1, turn(1));
  // The neck takes out what is left, so the eyes stay level.
  follow(3, 2, base.clone().multiply(rot(0.66 * p.spine, 0.66 * p.twist, 0.4 * chestRoll)));
  follow(4, 3, base.clone().multiply(rot(0.095 + p.spine * 0.1 + p.nod + (p.gaze || 0), p.look)));
  if (torsoOnly) return tumble(m, p, trunk);
  const rig = joints(b);
  const chest = turn(1);
  for (const [i, d] of [
    [0, 1],
    [1, -1],
  ]) {
    for (const leg of [false, true]) {
      if (legsOnly && !leg) continue;
      const j = 5 + i * 6 + (leg ? 3 : 0);
      const joint = rig[i * 2 + (leg ? 1 : 0)];
      const upper = b[j + 1].clone().sub(b[j]),
        lower = b[j + 2].clone().sub(b[j + 1]);
      const start = b[j].clone().applyMatrix4(m[leg ? 0 : 2]);
      // A kicker's lean tilts the pelvis, not the authored sole angle.
      const desired = leg && (lean ? rot(p.pitch) : base).clone().multiply(rot(p.shoe[i], p.toe[i]));
      const target = leg ? p.feet[i].clone() : p.hands[i].clone();
      // The guard follows the leaning trunk part of the way: the arms
      // reach forward for balance as the kicker sits back.
      if (!leg && lean) target.applyAxisAngle(v(1, 0, 0), -0.5 * lean);
      const floor = (p.canvasFloor?.(target.x, target.z) ?? p.floor ?? 0) - p.y;
      if (leg) target.y = Math.max(target.y, bootFloor(p, target, d, desired));
      const u = upper.length(),
        l = lower.length();
      const limit = ((leg ? flexion.knee : flexion.elbow) * Math.PI) / 180;
      const reach = Math.sqrt(u * u + l * l + 2 * u * l * Math.cos(limit));
      const turnLimit = limitTurn(joint, leg ? pelvis : chest);
      const solve = () =>
        hinge(
          start,
          target,
          local((leg ? p.knees[i] : p.elbows[i]).clone(), base),
          u,
          l,
          reach,
          leg,
          floor,
          d,
          turnLimit,
          p.floored ?? 0,
        );
      let [mid, tip, perp, axis] = solve();
      if (!leg) {
        start.add(girdle(mid.clone().sub(start), chest, d));
        [mid, tip, perp, axis] = solve();
      }
      // A boot out of the hip's reach falls short. Aim at where it fell and
      // solve again, so the knee's turn is limited about the new line too.
      const settle = () => {
        if (!reachable(joint, pelvis, start, mid, tip, perp, axis)[2]) return;
        target.copy(tip);
        [mid, tip, perp, axis] = solve();
        [mid, tip] = reachable(joint, pelvis, start, mid, tip, perp, axis);
      };
      if (leg) settle();
      // Both bones turn with the hinge, so neither can bend sideways or
      // backwards against the other.
      const bone = (from, to, rest) =>
        frame(to.clone().sub(from).normalize(), perp.clone().cross(axis)).multiply(rest);
      let lowerRot, end;
      if (leg) {
        // Bound rotation relative to the shin. If that constraint tips a
        // sole into the mat, solve the leg again rather than stretching it.
        const iterations = 10;
        for (let pass = 0; pass < iterations; pass++) {
          lowerRot = bone(mid, tip, joint.lower);
          const delta = lowerRot.angleTo(desired);
          end = lowerRot.clone().slerp(desired, Math.min(1, 0.87 / Math.max(0.0001, delta)));
          const clear = bootFloor(p, tip, d, end) - tip.y;
          if (clear < 0.00005 || pass === iterations - 1) break;
          // At maximum knee flexion, raising the requested ankle alone
          // shortens the leg. Slide the boot out along the same bearing
          // to preserve the minimum hip-to-ankle distance.
          target.copy(tip);
          target.y += clear;
          if (target.distanceToSquared(start) < reach * reach) {
            const radius = Math.sqrt(Math.max(0, reach ** 2 - (target.y - start.y) ** 2));
            const dx = target.x - start.x,
              dz = target.z - start.z;
            const factor = radius / Math.max(1e-6, Math.hypot(dx, dz));
            target.x = start.x + factor * dx;
            target.z = start.z + factor * dz;
          }
          [mid, tip, perp, axis] = solve();
          settle();
        }
      } else {
        lowerRot = bone(mid, tip, joint.lower);
        end = lowerRot;
      }
      place(j, start, bone(start, mid, joint.upper));
      place(j + 1, mid, lowerRot);
      place(j + 2, tip, end);
    }
  }
  if (!legsOnly) poseHands(m, b, p);
  tumble(m, p, legsOnly ? lowerBody : m.keys());
}

// A wrestler can only pitch forwards and back, because the build's width is a
// scale along the hips. Someone carried across an opponent is turned as a
// whole instead, after the limbs are solved in the pitched frame.
const trunk = [0, 1, 2, 3, 4],
  lowerBody = [...trunk, 8, 9, 10, 14, 15, 16];
function tumble(m, p, parts) {
  if (p.tumble) for (const i of parts) m[i].premultiply(p.tumble);
}
