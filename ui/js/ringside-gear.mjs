// Side panels are solved in the same pelvis space as poseRig. The waist seam is
// part of the body mesh. Reuse its actual skin weights, including the bend at
// the hip, instead of hanging the fabric from a point on the root bone.
import {
  Matrix4,
  BufferGeometry,
  Float32BufferAttribute,
  DynamicDrawUsage,
  Vector3,
} from "../vendor/three/three.module.min.js";

const rows = 9;
const steps = 10;
const columns = 6;
// Points of the body under the waistband on the left hip and on the right, each
// ordered from back to front.
export const seam = {
  male: [
    [11776, 11716, 11717, 11714, 11715, 11713],
    [4591, 4522, 4523, 4520, 4521, 4519],
  ],
  female: [
    [11748, 11747, 11750, 11749, 11751, 11752, 11744],
    [4557, 4556, 4559, 4558, 4560, 4561, 4553],
  ],
};

// Capture both rig poses before fitting the fabric. Each capsule is in the
// wearer's pelvis frame, including on a mirrored or differently scaled rig.
function contactSet() {
  const transform = new Matrix4(),
    delta = new Vector3(),
    centre = new Vector3();
  const parts = [],
    near = [];
  const add = (i, j, width, other, hand = false) =>
    parts.push({ i, j, width, other, hand, start: new Vector3(), axis: new Vector3() });
  for (const other of [false, true]) {
    for (const side of [0, 1]) {
      const elbow = 6 + side * 6,
        wrist = elbow + 1,
        knuckle = 23 + side * 15,
        hip = 8 + side * 6;
      add(elbow - 1, elbow, 0.066, other);
      add(elbow, wrist, 0.049, other);
      add(wrist, knuckle, 0.044, other, true);
      add(knuckle, knuckle + 2, 0.031, other, true);
      if (other) add(hip, hip + 1, 0.097, other);
    }
  }
  function fit(palette, pivots, body, opponent) {
    const ratio = opponent ? Math.sqrt(opponent.body.scale.x / body.scale.x) : 1;
    if (opponent) transform.copy(body.matrix).invert().multiply(opponent.body.matrix);
    for (const p of parts) {
      const { i, j, other, start, axis } = p;
      if (other) {
        if (!opponent) {
          p.radius = 0;
          continue;
        }
        opponent.joint(i, start).applyMatrix4(transform);
        opponent.joint(j, axis).applyMatrix4(transform);
      } else {
        start.copy(pivots[i]).applyMatrix4(palette[i]);
        axis.copy(pivots[j]).applyMatrix4(palette[j]);
      }
      axis.sub(start);
      p.inv = 1 / Math.max(1e-8, axis.lengthSq());
      p.radius = p.width * (other ? ratio : 1);
    }
  }
  function distanceSq(at, { start, axis, inv }) {
    delta.subVectors(at, start);
    delta.addScaledVector(axis, -Math.max(0, Math.min(1, delta.dot(axis) * inv)));
    return delta.lengthSq();
  }
  function select(origin, leg) {
    // Reject distant shapes once per hip before visiting the free vertices.
    near.length = 0;
    centre.copy(origin).addScaledVector(leg, 0.15);
    for (const p of parts) {
      if (p.radius && distanceSq(centre, p) < (0.46 + p.radius) ** 2) near.push(p);
    }
  }
  function push(at, sign) {
    const initialX = at.x;
    for (const p of near) {
      const d2 = distanceSq(at, p),
        r = p.radius;
      if (d2 >= r * r) continue;
      if (p.hand) {
        // A hand is flat and presses from outside. Keep the panel between the
        // palm and the leg, even where a fingertip reaches through it.
        const under = 0.5 * Math.sqrt(Math.max(0, r * r - d2 + delta.x * delta.x));
        at.x -= sign * Math.max(0, under + sign * delta.x);
        continue;
      }
      // Soften the correction near a centreline crossing.
      const d = Math.sqrt(d2);
      at.addScaledVector(delta, Math.min(0.015, r - d) / Math.max(r * 0.68, d));
    }
    // Allow up to 14 mm of compression against the soft outer thigh.
    return Math.max(0, Math.min(0.014, (initialX - at.x) * sign));
  }
  return { fit, select, push };
}

// The outline of the hip and thigh the panels slide over, taken from the body
// itself: how far it stands out to the side of the bone at each height below the
// hip joint, and how deep it is from front to back.
const top = -0.18,
  rung = 0.04;
function outline({ position, rest = position }, hip, knee) {
  const lean = (knee.x - hip.x) / (hip.y - knee.y);
  const wide = new Array(17).fill(0);
  let back = 0,
    front = 0;
  for (let i = 0; i < position.count; i++) {
    if (rest.getX(i) < 0.01 || rest.getX(i) > 0.3) continue;
    const down = hip.y - position.getY(i),
      x = position.getX(i) - hip.x - lean * Math.max(0, down),
      z = position.getZ(i) - hip.z;
    for (let k = 0; k < wide.length; k++)
      if (Math.abs(top + rung * k - down) < 0.025) wide[k] = Math.max(wide[k], x);
    if (Math.abs(down - 0.15) < 0.03) {
      back = Math.min(back, z);
      front = Math.max(front, z);
    }
  }
  const middle = (front + back) / 2,
    half = (front - back) / 2 + slack;
  // Where the cloth lies this far below the joint and in front of it.
  return (down, depth) => {
    const at = Math.max(0, Math.min(wide.length - 1.001, (down - top) / rung)),
      k = Math.floor(at);
    const side = wide[k] + (wide[k + 1] - wide[k]) * (at - k) + slack;
    return side * Math.cbrt(1 - Math.min(1, Math.abs(depth - middle) / half) ** 3);
  };
}
const slack = 0.008;

export function waistGear(attire, model, mesh, joints) {
  const fringe = attire === "Fringe";
  if (!fringe && attire !== "Sash") return;
  const uv = [],
    indices = [],
    panels = [];
  const vertex = (i) => {
    const { position, joints: j, weights } = mesh.attributes;
    return {
      bind: new Vector3().fromBufferAttribute(position, i),
      weights: Array.from({ length: 4 }, (_, k) => [j.getComponent(i, k), weights.getComponent(i, k)]),
      at: new Vector3(),
    };
  };
  for (const side of [0, 1]) {
    const sign = side ? -1 : 1;
    const anchors = seam[model][side].map(vertex);
    const strips = [];
    for (let j = 0; j < (fringe ? columns : 1); j++) {
      const width = fringe ? 1 : columns;
      const grid = [];
      for (let r = 0; r <= rows; r++) {
        const row = [];
        for (let k = 0; k <= width; k++) {
          const i = uv.length / 2;
          uv.push(fringe ? j + 0.01 + k * 0.98 : k / width, r / rows);
          if (r && k) indices.push(i - width - 2, i - 1, i, i, i - width - 1, i - width - 2);
          row.push({ at: new Vector3(), last: new Vector3(), i });
        }
        grid.push(row);
      }
      const length = fringe ? 0.36 - 0.036 * Math.abs(j - 2) : 0.39;
      strips.push({ grid, length, j });
    }
    panels.push({ anchors, strips, sign, hip: side ? 14 : 8 });
  }
  const geometry = new BufferGeometry();
  const position = new Float32BufferAttribute(new Float32Array((uv.length / 2) * 3), 3);
  position.setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const delta = new Vector3(),
    tmp = new Vector3(),
    pelvis = new Vector3(),
    leg = new Vector3(),
    ahead = new Vector3(),
    across = new Vector3(1, 0, 0);
  const constrain = (a, b, length, share) => {
    delta.subVectors(a, b);
    delta.multiplyScalar(1 - length / Math.max(0.00001, delta.length()));
    a.addScaledVector(delta, -share);
    b.addScaledVector(delta, 1 - share);
  };
  const contacts = contactSet();
  const side = outline(mesh.attributes, joints[8], joints[9]);
  function update(palette, pivots, pose, time = 0, body, opponent) {
    contacts.fit(palette, pivots, body, opponent);
    for (const { anchors, strips, sign, hip } of panels) {
      for (const { bind, weights, at } of anchors) {
        at.set(0, 0, 0);
        for (const [joint, weight] of weights)
          at.addScaledVector(tmp.copy(bind).applyMatrix4(palette[joint]), weight);
        at.x += 0.004 * sign;
      }
      pelvis.copy(pivots[hip]).applyMatrix4(palette[hip]);
      leg
        .copy(pivots[hip + 1])
        .applyMatrix4(palette[hip + 1])
        .sub(pelvis)
        .normalize();
      contacts.select(pelvis, leg);
      ahead.crossVectors(leg, across).normalize();
      // How far a point is inside the thigh, or the hip above it.
      const inside = (at) => {
        delta.subVectors(at, pelvis);
        const down = Math.min(0.43, delta.dot(leg));
        let out = side(down, delta.dot(ahead)) + leg.x * sign * Math.max(0, down);
        if (delta.y > 0) out = Math.max(out, side(-delta.y, delta.z));
        return out - delta.x * sign;
      };
      for (const { grid, length, j } of strips) {
        const step = length / rows;
        const width = grid[0].length - 1;
        // Rebuild a short, damped Verlet solve for every sample. The kick,
        // impact and twist at this instant supply the initial displacement
        // and impulse. No previous render is needed for replay or scrubbing.
        const sway = Math.sin(7 * time + 0.73 * j + sign);
        const hit = pose.hitReaction || 0;
        for (let k = 0; k <= width; k++) {
          const u = ((fringe ? j + 0.08 + k * 0.84 : k) * (anchors.length - 1)) / columns;
          const index = Math.min(anchors.length - 2, Math.floor(u));
          const pin = grid[0][k].at.copy(anchors[index].at).lerp(anchors[index + 1].at, u - index);
          const span = k && pin.distanceTo(grid[0][k - 1].at);
          for (let r = 1; r <= rows; r++) {
            const pt = grid[r][k],
              v = r / rows;
            pt.span = span * (1 - (fringe ? 0.05 : 0.23) * v);
            pt.at.copy(pin).addScaledVector(leg, v * length);
            // Laid over the leg to begin with, or it would be thrown off it.
            pt.at.x += sign * (Math.max(0, inside(pt.at)) + (0.02 + 0.016 * sway) * v);
            pt.last.copy(pt.at);
            pt.last.z -= v * (0.0025 * sway + 0.009 * pose.twist * sign - 0.008 * hit);
            pt.last.x -= v * sign * hit * 0.018;
          }
        }
        for (let frame = 0; frame < steps; frame++) {
          for (let r = 1; r <= rows; r++) {
            for (let k = 0; k <= width; k++) {
              const { at, last } = grid[r][k];
              delta.subVectors(at, last);
              last.copy(at);
              at.addScaledVector(delta, 0.89);
              at.y -= 9.81 / (60 * 60);
            }
          }
          for (let pass = 0; pass < 3; pass++) {
            for (let r = 1; r <= rows; r++) {
              for (let k = 0; k <= width; k++) {
                const { at } = grid[r][k];
                if (k) constrain(at, grid[r][k - 1].at, grid[r][k].span, 0.5);
                constrain(at, grid[r - 1][k].at, step, r === 1 ? 1 : 0.5);
                // The contacts describe the current pose. Apply them during
                // the final constraint passes so they cannot add velocity.
                const press = frame + 1 === steps ? contacts.push(at, sign) : 0;
                // Slide over the outside of the thigh and the canvas.
                const clearance = inside(at) - press;
                if (clearance > 0) at.x += sign * clearance * Math.min(1, r * 0.31);
                at.y = Math.max(at.y, (pose.floor || 0) + 0.005 - pose.y);
              }
            }
          }
        }
        // Keep a folded hip from stretching a stitch and account for the
        // actual local height of the dipping mat under the free hem.
        for (const [r, row] of grid.entries()) {
          for (const [k, { at, i }] of row.entries()) {
            if (r) {
              const above = grid[r - 1][k].at;
              if (at.distanceToSquared(above) > step * step) constrain(at, above, step, 1);
              if (pose.canvasFloor && at.y + pose.y < 0.16)
                at.y = Math.max(at.y, pose.canvasFloor(at.x, at.z) + 0.005 - pose.y);
            }
            position.setXYZ(i, at.x, at.y, at.z);
          }
        }
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { geometry, update };
}
