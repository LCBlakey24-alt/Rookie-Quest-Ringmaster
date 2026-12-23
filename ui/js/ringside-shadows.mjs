// Directional contact shadows for the solved skeleton. Each patch projects a
// body segment onto the receiving surface. Endpoints can lift independently.
import * as T from "../vendor/three/three.module.min.js";
import { canvasWidth } from "./ringside-canvas.mjs";
import { ramp, rampHeight } from "./ringside-footwork.mjs";
import { soleDepth } from "./ringside-boots.mjs";

const capacity = 6 * 15; // Four wrestlers and the referee, or three on two levels.
const steps = 12;
const points = (steps + 1) ** 2;
const flat = () => 0;
const slope = (_, z) => rampHeight(z);

// A soft capsule is sharpest and darkest against the deck. Pull a foot
// clear of the canvas and the penumbra broadens as the shadow weakens.
const vertexShader = `
  attribute vec4 ends, penumbra;
  varying vec3 ground;
  varying vec4 segment, edge;
  void main(){
    ground=position;
    segment=ends;
    edge=penumbra;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader = `
  uniform float extent;
  varying vec3 ground;
  varying vec4 segment, edge;
  void main(){
    // The floor round the ring lies a metre below the canvas.
    if(ground.y>-.5&&abs(ground.x)+abs(ground.z)>extent) discard;
    vec2 axis=segment.zw-segment.xy;
    vec2 delta=ground.xz-segment.xy;
    // A segment pointing directly into the light projects to a disc.
    // Blend to its midpoint before the gradient can flip direction.
    float t=clamp(.5+dot(delta-.5*axis,axis)/max(dot(axis,axis),.01),0.,1.);
    vec2 weights=mix(edge.xy,edge.zw,t);
    vec2 d=(delta-t*axis)/weights.x;
    float f=max(0.,1.-dot(d,d));
    gl_FragColor=vec4(.028,.047,.087,weights.y*f*f*f);
  }`;

export function contactShadows(scene) {
  // Keep every projected limb in one transparent draw. This mesh stays
  // in world space even when a camera changes or the resolution drops.
  const geometry = new T.BufferGeometry();
  function attribute(name, size) {
    const a = new T.BufferAttribute(new Float32Array(capacity * points * size), size);
    geometry.setAttribute(name, a.setUsage(T.DynamicDrawUsage));
    return a;
  }
  const positions = attribute("position", 3);
  const ends = attribute("ends", 4);
  const penumbra = attribute("penumbra", 4);
  // Flat decks need only four vertices per patch. Reserve the dense
  // grid for the ripple and the join where the entrance ramp starts.
  const indices = [];
  for (let i = 0; i < capacity * 4; i += 4) indices.push(i, i + 2, i + 1, i + 2, i + 3, i + 1);
  const gridStart = indices.length;
  for (let k = 0; k < capacity; k++) {
    for (let row = 0; row < steps; row++) {
      for (let col = 0; col < steps; col++) {
        const i = k * points + row * (steps + 1) + col;
        const j = i + steps + 1;
        indices.push(i, j, i + 1, j, j + 1, i + 1);
      }
    }
  }
  geometry.setIndex(indices);
  const extent = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { extent },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  scene.add(mesh);
  let count, floor, divisions, stride, below;
  // `outside` is the height of the mats, for a fight that has left the ring.
  function begin(walk, height, outside = null) {
    count = 0;
    below = outside;
    floor = walk ? slope : height || flat;
    divisions = floor === flat ? 1 : steps;
    stride = (divisions + 1) ** 2;
    // The ring is rotated 45 degrees. Clip at the actual apron edge.
    extent.value = walk ? 32 : canvasWidth * Math.SQRT1_2;
  }

  // Project away from the key light at (-1, 5, 2). Use clearance from
  // the local mat below each joint, including a depression after a fall.
  const a = new T.Vector4(),
    b = new T.Vector4();
  function project(out, p, radius, strength, above, level) {
    const h = Math.max(0, p.y - (level ?? floor(p.x, p.z)) - above);
    const blur = Math.min(1.12, 2 * radius + 0.038 + h * 0.5);
    return out.set(p.x + h * 0.2, p.z - h * 0.4, blur, strength / (1 + h * (2.6 + h * 3)));
  }

  function cast(from, to, radius, strength, above = radius, level = null) {
    // Someone over the edge can shade the canvas and the mats.
    if (below != null && level == null) cast(from, to, radius, strength, above, below);
    if (below != null && level == null && Math.max(from.y, to.y) < -0.1) return;
    project(a, from, radius, strength, above, level);
    project(b, to, radius, strength, above, level);
    let i = count++ * stride;
    const x0 = Math.min(a.x - a.z, b.x - b.z),
      x1 = Math.max(a.x + a.z, b.x + b.z);
    const z0 = Math.min(a.y - a.z, b.y - b.z),
      z1 = Math.max(a.y + a.z, b.y + b.z);
    for (let row = 0; row <= divisions; row++) {
      let z = z0 + ((z1 - z0) * row) / divisions;
      if (floor === slope) z = Math.min(ramp.end, z);
      for (let col = 0; col <= divisions; col++, i++) {
        let x = x0 + ((x1 - x0) * col) / divisions;
        if (floor === slope) x = Math.max(-1.8, Math.min(1.8, x));
        positions.setXYZ(i, x, (level ?? floor(x, z)) + 0.005, z);
        ends.setXYZW(i, a.x, a.y, b.x, b.y);
        penumbra.setXYZW(i, a.z, a.w, b.z, b.w);
      }
    }
  }

  const joints = Array.from({ length: 17 }, () => new T.Vector3());
  const chest = new T.Vector3(),
    heel = new T.Vector3(),
    toe = new T.Vector3(),
    palm = new T.Vector3();
  function add(actor) {
    const { body, rig } = actor;
    const world = (v) => v.multiply(body.scale).applyQuaternion(body.quaternion).add(body.position);
    const width = Math.sqrt(body.scale.x);
    for (let i = 0; i < joints.length; i++) world(actor.joint(i, joints[i]));
    chest.lerpVectors(joints[5], joints[11], 0.5);
    cast(joints[0], chest, 0.21 * width, 0.54);
    cast(joints[5], joints[11], 0.134 * width, 0.32);
    cast(joints[3], joints[4], 0.125, 0.42);
    for (let side = 0; side < 2; side++) {
      const i = 5 + side * 6;
      world(actor.joint(23 + side * 15, palm));
      cast(joints[i], joints[i + 1], 0.078 * width, 0.29);
      cast(joints[i + 1], joints[i + 2], 0.058 * width, 0.34);
      cast(joints[i + 2], palm, 0.045 * width, 0.49);
      cast(joints[i + 3], joints[i + 4], 0.113 * width, 0.32);
      cast(joints[i + 4], joints[i + 5], 0.077 * width, 0.28);
      // Use the final foot rotation after knee and ankle limits. A lifted
      // heel should cast a softer shadow than a toe still on the mat.
      const ankle = i + 5;
      const sole = (v, z) =>
        world(v.set(0, -soleDepth, z).add(rig.joints[ankle]).applyMatrix4(rig.bones[ankle]));
      cast(sole(heel, -0.03), sole(toe, 0.19), 0.07, 0.68, 0);
    }
  }

  function end() {
    geometry.setDrawRange(floor === flat ? 0 : gridStart, count * divisions * divisions * 6);
    mesh.visible = count > 0;
    if (!count) return;
    for (const a of [positions, ends, penumbra]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, count * stride * a.itemSize);
      a.needsUpdate = true;
    }
  }
  return { begin, add, end };
}
