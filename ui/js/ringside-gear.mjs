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
// Shared body topology, ordered from back to front on each hip.
const seam = [
  [11848, 11847, 11850, 11849, 11851, 11852],
  [4679, 4678, 4681, 4680, 4682, 4683],
];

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
      // Soften the correction near a centreline crossing. Keep the panel
      // under the grabbing hand even when a fingertip reaches through it.
      const d = Math.sqrt(d2);
      if (p.hand) delta.x = -sign * Math.max(0.46 * r, -sign * delta.x);
      at.addScaledVector(delta, Math.min(0.015, r - d) / Math.max(r * 0.68, d));
    }
    // Allow up to 14 mm of compression against the soft outer thigh.
    return Math.max(0, Math.min(0.014, (initialX - at.x) * sign));
  }
  return { fit, select, push };
}

// The outside of the thigh the panels slide over, from the hip joint.
function outerThigh({ position, rest = position }, packed) {
  let now = 0,
    was = 0;
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(rest.getX(i));
    if (x > 0.3 || Math.abs(rest.getY(i) + 0.15) > 0.03 || x < was) continue;
    was = x;
    now = Math.abs(position.getX(i));
  }
  return packed + now - was;
}

export function waistGear(attire, model, mesh) {
  const fringe = attire === "Fringe";
  if (!fringe && attire !== "Sash") return;
  const uv = [],
    indices = [],
    panels = [];
  const vertex = (i) => {
    const { position, joints, weights } = mesh.attributes;
    const index = i + (model === "female" ? 6 : 0);
    return {
      bind: new Vector3().fromBufferAttribute(position, index),
      weights: Array.from({ length: 4 }, (_, k) => [
        joints.getComponent(index, k),
        weights.getComponent(index, k),
      ]),
      at: new Vector3(),
    };
  };
  for (const [side, ids] of seam.entries()) {
    const sign = side ? -1 : 1;
    const anchors = ids.map(vertex);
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
    leg = new Vector3();
  const constrain = (a, b, length, share) => {
    delta.subVectors(a, b);
    delta.multiplyScalar(1 - length / Math.max(0.00001, delta.length()));
    a.addScaledVector(delta, -share);
    b.addScaledVector(delta, 1 - share);
  };
  const contacts = contactSet();
  const thigh = outerThigh(mesh.attributes, model === "female" ? 0.113 : 0.098);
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
            pt.at.x += sign * (0.05 + 0.016 * sway) * v;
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
                // Slide over the outside of the tapered thigh and the canvas.
                const along = Math.max(0, Math.min(0.43, delta.subVectors(at, pelvis).dot(leg)));
                const radius = thigh - 0.03 * along;
                const clearance = radius - press - (at.x - pelvis.x - leg.x * along) * sign;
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
