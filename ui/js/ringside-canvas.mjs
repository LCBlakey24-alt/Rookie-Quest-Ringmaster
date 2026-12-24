// A tensioned ring deck. All dimensions are metres and all impulses are
// sampled from the match clock so a paused replay needs no simulation history.
import {
  BufferAttribute,
  DynamicDrawUsage,
  Matrix4,
  PlaneGeometry,
  Vector3,
} from "../vendor/three/three.module.min.js";
import { poseRig } from "./ringside-pose.mjs";
import { flatBack } from "./ringside-slams.mjs";
import { isFlip } from "./ringside-flips.mjs";
import { cage, canvasWidth, octagon, ring } from "./ring-plan.mjs";

export { canvasWidth };
// The furthest the springs under the boards give, however hard the landing.
export const deepest = 0.119;
const segments = 80;
const duration = 0.94;
const up = new Vector3(0, 1, 0);
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// The contact frame is fixed, including on a seek straight into the ripple.
// Resolve the same landing as the audio cue. A decision has no finishing bump.
export function landing(m, frame, M) {
  const { t, beat, u } = frame;
  let dt, receiver, kind;
  if (beat) {
    if (beat.landing == null) return null;
    dt = (u - beat.landing) * beat.length;
    receiver = 1 - beat.offense;
    kind = flatBack(beat) ? beat.key : beat.form;
  } else {
    if (M.decision(m)) return null;
    const first = m.move === "aerial" && t < 20.25;
    dt = t - (first ? 16.71 : 20.25);
    receiver = 1 - m.winner;
    kind = first ? "rebound" : m.move;
  }
  if (dt < 0 || dt >= duration) return null;
  return {
    kind,
    receiver,
    dt,
    frame: { ...frame, time: (frame.time ?? t) - dt, t: beat ? t : t - dt, u: beat?.landing },
  };
}

// Distribute the load from the pelvis towards the shoulder blades. Two backs
// landing in opposite directions push on two separate sections of the mat.
export function footprints(event, poses, rigs) {
  const { kind, receiver } = event;
  const strength = {
    powerbomb: 1.08,
    driver: 0.7,
    cutter: 0.86,
    sunset: 0.5,
    suplex: 0.91,
    chokeslam: 1,
    cover: 0.72,
    rebound: 0.79,
    dropkick: 0.8,
    kick: 0.82,
    aerial: 1.14,
  };
  // A sit-out loads the deck under the attacker's seat as well, a cutter
  // puts both of them down flat and a sunset flip rolls both over it.
  const both = ["suplex", "dropkick", "driver", "cutter", "sunset"].includes(kind);
  const sides = both ? [receiver, 1 - receiver] : [receiver];
  return sides.map((side) => {
    const p = poses[side],
      { joints, scale } = rigs[side];
    const torso = Array.from({ length: 5 }, () => new Matrix4());
    poseRig(torso, joints, p, true);
    const sign = side ? -1 : 1;
    const v = joints[3]
      .clone()
      .applyMatrix4(torso[3])
      .multiply(scale)
      .applyAxisAngle(up, p.yaw + (sign * Math.PI) / 2);
    const weight = (strength[kind] ?? 1) * (0.45 + 0.55 * scale.x) * (side === receiver ? 1 : 0.84);
    return { x: sign * p.x, z: sign * p.z, dx: v.x, dz: v.z, weight };
  });
}

// Short deflection, recoil and a travelling wave in the stretched fabric.
// Nothing moves in advance of the hit. The wave loses energy with distance.
function displacement(x, z, loads, time, press) {
  let height = 0;
  for (const s of loads) {
    const a = x - s.x,
      b = z - s.z;
    const f = Math.max(0, Math.min(1, (a * s.dx + b * s.dz) / Math.max(0.01, s.dx ** 2 + s.dz ** 2)));
    const r2 = (a - s.dx * f) ** 2 + (b - s.dz * f) ** 2;
    const r = Math.sqrt(r2);
    const lag = time - r / 6.4;
    const wave = lag > 0 ? -0.081 * Math.sin(35 * lag) * Math.exp(-lag * 10.5 - 0.56 * r) : 0;
    height += s.weight * (press * Math.exp(-r2 * 3.7) + wave * smooth(r / 0.54));
  }
  return Math.max(-deepest, height);
}

// In a cage it has eight sides: the same grid, with everything that would be over
// the edge drawn in to it.
export function canvasDeck() {
  const eight = ring.frame === "cage";
  const width = eight ? 2 * cage.deck : canvasWidth;
  const geometry = new PlaneGeometry(width, width, segments, segments);
  geometry.rotateX(-Math.PI / 2).rotateY(Math.PI / 4);
  const pos = geometry.attributes.position;
  pos.setUsage(DynamicDrawUsage);
  const light = new BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute("color", light);
  const edge = new Float32Array(pos.count);
  const stride = segments + 1;
  for (let i = 0; i < pos.count; i++) {
    const row = Math.floor(i / stride),
      col = i % stride;
    edge[i] = smooth(Math.min(row, col, segments - row, segments - col) / 6);
    pos.setY(i, 0);
    if (!eight) continue;
    const x = pos.getX(i),
      z = pos.getZ(i),
      far = Math.hypot(x, z),
      reach = octagon(Math.atan2(x, z), cage.deck);
    edge[i] = smooth((reach - far) / 0.55);
    if (far <= reach) continue;
    pos.setX(i, (x * reach) / far);
    pos.setZ(i, (z * reach) / far);
    const k = Math.SQRT1_2 / width;
    geometry.attributes.uv.setXY(
      i,
      0.5 + (pos.getX(i) - pos.getZ(i)) * k,
      0.5 - (pos.getX(i) + pos.getZ(i)) * k,
    );
  }
  let active = false;
  function update(event, loads) {
    if (!event && !active) return;
    active = !!event;
    const time = event?.dt ?? 0;
    const press = -0.139 * Math.sin(time * 24) * Math.exp(-8.8 * time);
    const fade = 1 - smooth((time - 0.68) / (duration - 0.68));
    for (let i = 0; i < pos.count; i++) {
      pos.setY(
        i,
        event && edge[i] ? displacement(pos.getX(i), pos.getZ(i), loads, time, press) * fade * edge[i] : 0,
      );
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    // A low side light catches the ridges. Light the sloping weave from
    // the stage and leave the unflexed fabric at its original brightness.
    const normals = geometry.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const tilt = 0.54 * normals.getX(i) - 0.84 * normals.getZ(i);
      const shade = 1 + 1.48 * tilt + 1.7 * Math.min(0, pos.getY(i));
      light.setXYZ(i, shade, shade, shade);
    }
    light.needsUpdate = true;
  }

  // Same two triangles per cell as PlaneGeometry, including its diagonal.
  function height(x, z) {
    if (!active) return 0;
    const k = (Math.SQRT1_2 * segments) / width;
    const u = segments / 2 + (x - z) * k;
    const v = segments / 2 + (x + z) * k;
    if (u <= 0 || v <= 0 || u >= segments || v >= segments) return 0;
    const col = Math.floor(u),
      row = Math.floor(v),
      i = row * stride + col;
    const a = u - col,
      b = v - row;
    const right = pos.getY(i + 1),
      below = pos.getY(i + stride);
    return a + b < 1
      ? pos.getY(i) * (1 - a - b) + right * a + below * b
      : pos.getY(i + stride + 1) * (a + b - 1) + right * (1 - b) + below * (1 - a);
  }
  return { geometry, height, update };
}

// Move the torso with its support. Solve the hands and boots against the
// local height under each one, leaving limbs clear of the mat free to swing.
// Pass the bind joints as well to seat a limp back on the moving fabric.
export function followCanvas(p, scale, side, height, joints) {
  const sign = side ? -1 : 1;
  const angle = p.yaw + (sign * Math.PI) / 2;
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const floor = (x, z) =>
    height(sign * p.x + x * scale.x * cos + z * sin, sign * p.z - x * scale.x * sin + z * cos) / scale.y;
  const [a, b] = p.feet;
  const feet = (floor(a.x, a.z) + floor(b.x, b.z)) / 2;
  const load = smooth((0.63 - p.y) / 0.36);
  // During the splash the diver rides the same depression as the receiver.
  const support = p.splashSupport;
  const offset = support ? floor(support.x, support.z) : feet + (floor(0, 0) - feet) * load;
  for (const points of [p.feet, p.hands])
    for (const v of points) {
      v.y += (floor(v.x, v.z) - offset) * (1 - smooth((p.y + v.y - 0.125) / 0.22));
    }
  p.y += offset;
  p.floor = offset;
  p.canvasFloor = floor;
  if (p.limp > 0 && joints) {
    seatBack(p, joints, floor);
    liftHands(p, joints, floor);
  }
}

// A limp hand hangs from its wrist at whatever angle the forearm fell, so a
// clear wrist is no promise that the fingers are clear. Pose the fingers and
// lift the wrist by as much as the lowest of them would dig in.
const pads = Array.from({ length: 47 }, () => new Matrix4());
export function liftHands(p, joints, floor = () => 0) {
  const ease = smooth(p.limp / 0.25);
  const at = new Vector3(),
    last = new Vector3();
  for (let pass = 0; pass < 3; pass++) {
    if (Math.min(p.hands[0].y, p.hands[1].y) + p.y > 0.32) return;
    poseRig(pads, joints, p);
    let moved = 0;
    for (const i of [0, 1]) {
      // The heel of the palm first, then every knuckle.
      const wrist = 7 + 6 * i;
      at.copy(joints[wrist]).applyMatrix4(pads[wrist]);
      let deep = Math.max(0, floor(at.x, at.z) + 0.049 - at.y - p.y);
      for (let finger = 0; finger < 5; finger++) {
        for (let part = 0; part < 3; part++) {
          const j = 17 + 15 * i + 3 * finger + part;
          at.copy(joints[j]).applyMatrix4(pads[j]);
          const thick = finger === 0 || part === 0 ? 0.024 : 0.017;
          deep = Math.max(deep, floor(at.x, at.z) + thick - at.y - p.y);
          // The pad reaches on past the last knuckle.
          if (part === 2) {
            at.addScaledVector(last.subVectors(at, last), 0.85);
            deep = Math.max(deep, floor(at.x, at.z) + (finger ? 0.014 : 0.021) - at.y - p.y);
          }
          last.copy(at);
        }
      }
      p.hands[i].y += ease * deep;
      moved = Math.max(moved, deep);
    }
    if (moved < 0.0005) return;
  }
}

// The rearmost skin of each body in its bind pose, over the hips and the
// shoulder blades. The bodies differ by up to 5 cm behind the hips.
const back = [
  [
    [0.071, 0.012, -0.103],
    [0.09, -0.042, -0.097],
    [0.091, 0.47, -0.118],
  ],
  [
    [0.081, 0.013, -0.151],
    [0.07, -0.053, -0.139],
    [0.108, 0.512, -0.136],
  ],
];

// A thrown wrestler falls against a flat deck, but the drawn canvas springs
// back under the shoulder blades before it settles. Rest the hips on it,
// then raise the shoulders about them. Only ever lifts a sunken back.
function seatBack(p, joints, floor) {
  const [hip, seat, blade] = back[joints[1].z > -0.04 ? 0 : 1];
  const torso = Array.from({ length: 5 }, () => new Matrix4());
  const at = new Vector3();
  const sunk = (j, [x, y, z]) => {
    let depth = 0;
    for (const s of [-1, 1]) {
      at.set(s * x, y, z).applyMatrix4(torso[j]);
      depth = Math.max(depth, floor(at.x, at.z) - at.y - p.y);
    }
    return depth;
  };
  for (let pass = 0; pass < 2; pass++) {
    poseRig(torso, joints, p, true);
    const lift = p.limp * Math.max(sunk(0, hip), sunk(0, seat));
    const raise = Math.max(0, p.limp * sunk(2, blade) - lift);
    p.y += lift;
    for (const v of [...p.feet, ...p.hands]) v.y -= lift;
    p.pitch -= (Math.sign(p.pitch) * raise) / blade[1];
  }
}

// A back bump lands on two supports, the pelvis and shoulder blades.
// The two bind meshes differ by nearly 5 cm at the back of the hips.
// Match their measured support heights and remove the standing breathing
// bob once pinned. Keep the landing recoil and the kickout shoulder lift.
export function fitPinSupport(poses, rigs, { beat, u, t }, m, M) {
  const attempt = beat?.key === "cover" && beat.attempt;
  if (isFlip(beat) || (!attempt && (beat || t < 20.1 || !M.pin(m)))) return;
  const lead = attempt ? beat.offense : m.winner;
  const side = 1 - lead;
  const p = poses[side];
  const age = attempt ? (u - attempt.impact) * beat.length : t - 20.25;
  const out = attempt ? u - attempt.escape : -1;
  const top = poses[lead];
  const kneeling = attempt ? 1 - smooth((out - 0.045) / 0.075) : 1 - smooth((t - 23.15) / 0.37);
  top.pinToe = 0.02 * smooth((age - 0.15) / 0.38) * kneeling;
  const release = 1 - smooth((out + 0.024) / 0.027);
  // On the way up the loaded shoulder rolls onto the outer deltoid.
  // Give that pivot room until the free hand can post for the sit-up.
  if (out > 0.024 && out < 0.105) {
    p.y += 0.023 * smooth((out - 0.024) / 0.029) * (1 - smooth((out - 0.065) / 0.04));
  }
  if (age < -0.15 || !release) return;

  const flatter = rigs[side].joints[1].z > -0.04;
  // The upper arms turn with the elbows bent out along the mat, which
  // carries the shoulder-blade skin up. The flatter bind rests lower.
  const support = flatter ? 0.113 : 0.159;
  const weight = smooth(1 + age / 0.15) * release;
  const rebound = Math.max(0, p.y - (attempt ? 0.146 : 0.142)) * (1 - smooth((age - 0.09) / 0.28));
  const delta = (support + rebound - p.y) * weight;
  const carry = attempt
    ? 1
    : (m.move === "aerial" ? smooth(1 + age / 0.075) : smooth(age / 0.41)) * (1 - smooth((t - 22.93) / 0.49));
  p.y += delta;
  p.spine += (flatter ? 0.05 : -0.032) * weight;
  const drop = (-delta * rigs[side].scale.y * carry) / rigs[lead].scale.y;
  top.y -= drop;

  // Lower the cover with the chest, but leave the planted limbs in
  // place. A hand already lifting the knee must travel with the pair.
  if (drop > 0) {
    for (const v of [...top.feet, ...top.hands]) v.y += drop * (1 - smooth((top.y + v.y - 0.14) / 0.1));
  }

  // Preserve the floor goals when the torso moves. Leave a little slack in
  // the free leg so the calf clears the mat even at maximum extension.
  for (const hand of p.hands) {
    const post = 1 - smooth((hand.y + p.y - 0.125) / 0.15);
    hand.y += post * (Math.max(hand.y - delta, 0.096 - p.y) - hand.y) * weight;
  }
  for (const foot of p.feet) {
    const plant = weight * (1 - smooth((foot.y + p.y - 0.145) / 0.19));
    foot.y += Math.max(0, 0.11 - p.y - foot.y) * plant;
    foot.z -= Math.max(0, foot.z - 0.91) * plant;
  }
}
