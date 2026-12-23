// How each build is shaped. The two packed bodies are one physique each, and a
// build used to be nothing but a stretch across the hips, head included: from
// the side a flyer and a giant were the same person. Here every build gets its
// own neck, shoulders, trunk and limbs, worked out once from the packed mesh.
//
// The skeleton is untouched, so no move, hold or landing changes. A limb only
// grows or shrinks round its own bone and the trunk round the spine. Paint, trim
// and faces stay registered to the packed positions, kept as `rest`.

import { Quaternion } from "../vendor/three/three.module.min.js";

const turn = new Quaternion();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
// A smooth line through [position, value] pairs, flat beyond both ends.
function curve(knots, x) {
  if (x <= knots[0][0]) return knots[0][1];
  for (let k = 1; k < knots.length; k++)
    if (x < knots[k][0]) {
      const [a, from] = knots[k - 1],
        [b, to] = knots[k];
      return from + (to - from) * smooth(x, a, b);
    }
  return knots.at(-1)[1];
}

// The width of the whole figure, across the hips. Contacts and floor marks are
// worked out from it, so it stays as it always was.
export const girth = { Lean: 0.92, Athletic: 1.01, Heavy: 1.14 };
// How much of that width a head, its hair and its eyes take back.
export const skullWidth = ({ build }) =>
  (builds[build] ?? builds.Athletic).head / (girth[build] ?? girth.Athletic);

// Trunk: height above the hips, then width, front and back of the spine.
// Limbs: share of the way down the bone, then thickness.
const frames = {
  male: {
    spine: 0.035,
    trunk: [
      [-0.14, 0.94, 0.95, 0.94],
      [-0.02, 0.94, 0.94, 0.94],
      [0.08, 0.93, 0.92, 0.97],
      [0.17, 0.94, 0.93, 1],
      [0.27, 0.98, 0.98, 1.02],
      [0.4, 1.02, 1.03, 1.02],
      [0.52, 1.05, 1.02, 1],
    ],
    arm: [
      [0, 1.02],
      [0.3, 0.98],
      [0.55, 1.02],
      [0.84, 0.93],
      [1, 0.94],
    ],
    fore: [
      [0, 0.95],
      [0.2, 1.04],
      [0.55, 0.98],
      [1, 0.96],
    ],
    thigh: [
      [0, 0.92],
      [0.35, 0.92],
      [0.7, 0.96],
      [0.9, 0.97],
      [1, 0.98],
    ],
    shin: [
      [0, 0.95],
      [0.24, 1.03],
      [0.62, 0.92],
      [1, 0.96],
    ],
    neck: 1.08,
    cut: 1,
  },
  female: {
    spine: 0.018,
    trunk: [
      [-0.14, 0.82, 0.95, 0.9],
      [-0.02, 0.83, 0.95, 0.85],
      [0.08, 0.85, 0.9, 0.86],
      [0.17, 0.92, 0.9, 0.98],
      [0.27, 0.98, 0.95, 1.04],
      [0.4, 0.97, 0.98, 1.02],
      [0.52, 0.95, 1, 1],
    ],
    arm: [
      [0, 0.92],
      [0.3, 0.9],
      [0.55, 0.92],
      [0.84, 0.87],
      [1, 0.88],
    ],
    fore: [
      [0, 0.9],
      [0.2, 0.98],
      [0.55, 0.93],
      [1, 0.94],
    ],
    thigh: [
      [0, 0.8],
      [0.35, 0.82],
      [0.7, 0.88],
      [0.9, 0.94],
      [1, 0.95],
    ],
    shin: [
      [0, 0.93],
      [0.24, 0.99],
      [0.62, 0.92],
      [1, 0.95],
    ],
    neck: 0.97,
    cut: 0.5,
  },
};
// On top of the frame. `cut` is how far the muscles stand out.
const builds = {
  Lean: {
    trunk: [
      [-0.14, 0.97, 0.93, 0.98],
      [0.02, 0.97, 0.88, 0.97],
      [0.14, 0.95, 0.86, 0.97],
      [0.27, 0.98, 0.9, 0.98],
      [0.42, 1.03, 0.9, 0.98],
      [0.54, 1.05, 0.92, 0.98],
    ],
    arm: 0.87,
    fore: 0.91,
    thigh: 0.9,
    shin: 0.93,
    neck: 0.96,
    cut: 0.85,
    head: 0.985,
  },
  Athletic: { trunk: [[0, 1, 1, 1]], arm: 1, fore: 1, thigh: 1, shin: 1, neck: 1, cut: 1, head: 1 },
  Heavy: {
    trunk: [
      [-0.14, 0.98, 1.08, 1.05],
      [-0.01, 1.03, 1.3, 1.02],
      [0.09, 1.13, 1.52, 1],
      [0.18, 1.18, 1.48, 1.01],
      [0.3, 1.09, 1.18, 1.01],
      [0.42, 1.01, 1.09, 1],
      [0.54, 1, 1.08, 1],
    ],
    arm: 1.13,
    fore: 1.11,
    thigh: 1.06,
    shin: 1.03,
    neck: 1.17,
    cut: 0.7,
    head: 1.04,
  },
};

// A shoulder is round. Averaging two matrices pulls the skin between them
// towards the joint, and on a raised arm that leaves a hole where the deltoid
// should be. Between the chest and the upper arm, and the upper arm and the
// forearm, turn each point about the joint instead. `turns` holds the first 17
// joints as quaternions. `cap` eases each arm back to the average before it is
// turned right round from rest, where there would be two ways to go.
export const roundUniforms = `
uniform vec4 turns[17];
uniform vec2 cap;
mat4 rounded(mat4 flat_){
  vec4 left=vec4(equal(joints,vec4(5.))),right=vec4(equal(joints,vec4(11.)));
  float l=dot(left,weights),r=dot(right,weights);
  float share=l*cap.x+r*cap.y;
  if(l+r<.004||l+r>.996||share<.001||any(greaterThan(joints*sign(weights),vec4(16.))))return flat_;
  vec4 q=vec4(0.),d=vec4(0.),first=turns[int(joints.x)];
  for(int k=0;k<4;k++){
    float w=weights[k];
    if(w<=0.)continue;
    int j=int(joints[k]);
    vec4 a=turns[j];
    vec3 t=bones[j][3].xyz;
    if(dot(a,first)<0.)a=-a;
    q+=w*a;
    d+=w*.5*vec4(t*a.w+cross(t,a.xyz),-dot(t,a.xyz));
  }
  float size=inversesqrt(max(dot(q,q),1e-8));
  q*=size;
  d*=size;
  vec3 t=2.*(q.w*d.xyz-d.w*q.xyz+cross(q.xyz,d.xyz));
  vec3 x=q.xyz+q.xyz,a=q.xyz*x,b=vec3(q.x*x.y,q.x*x.z,q.y*x.z),c=q.w*x;
  mat4 whole=mat4(
    1.-a.y-a.z,b.x+c.z,b.y-c.y,0.,
    b.x-c.z,1.-a.x-a.z,b.z+c.x,0.,
    b.y+c.y,b.z-c.x,1.-a.x-a.y,0.,
    t,1.);
  float k=.75*share/(l+r);
  return flat_*(1.-k)+whole*k;
}`;
// The same for a wrestler's current pose, once per update.
export function roundJoints(palette, turns, cap) {
  for (let j = 0; j < turns.length; j++) {
    turn.setFromRotationMatrix(palette[j]);
    turns[j].set(turn.x, turn.y, turn.z, turn.w);
  }
  cap.set(...[5, 11].map((j) => smooth(Math.abs(turns[2].dot(turns[j])), 0.1, 0.32)));
}

// How much further the chest stands out than on the packed body, for whoever is
// laid across it. A rig is known by its scale: the width of its build and the
// height of its frame.
export function chestDepth({ x, y }) {
  if (y < 0.96) return 0;
  return curve(
    [
      [girth.Lean, 0],
      [girth.Athletic, 0.012],
      [girth.Heavy, 0.024],
    ],
    x,
  );
}

// The same for the outside of the knee, in the hands of whoever hooks the leg.
export function kneeDepth({ x, y }) {
  const [lean, athletic, heavy] = y < 0.96 ? [-0.012, -0.009, -0.006] : [-0.005, 0, 0.007];
  return curve(
    [
      [girth.Lean, lean],
      [girth.Athletic, athletic],
      [girth.Heavy, heavy],
    ],
    x,
  );
}

// Copies of a vertex along a UV cut are one point of skin.
function weld(position) {
  const ids = new Map(),
    point = new Uint16Array(position.length / 3);
  for (let i = 0; i < point.length; i++) {
    const key = position[3 * i] + "/" + position[3 * i + 1] + "/" + position[3 * i + 2];
    if (!ids.has(key)) ids.set(key, ids.size);
    point[i] = ids.get(key);
  }
  return { point, count: ids.size };
}
// The plain arrays of a packed body, for tools and tests that work on the skin
// without a canvas.
export function unpack(bytes) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = data.getUint32(0, true),
    end = 4 + 24 * n;
  const three = (from) =>
    Float32Array.from({ length: 3 * n }, (_, k) => {
      const at = 4 + 24 * Math.floor(k / 3) + from + 2 * (k % 3);
      return data.getInt16(at, true) / 12000;
    });
  const four = (from) =>
    Uint8Array.from({ length: 4 * n }, (_, k) => bytes[4 + 24 * (k >> 2) + from + (k & 3)]);
  return {
    position: three(0),
    normal: three(6),
    joints: four(16),
    weights: four(20),
    index: Uint16Array.from({ length: (bytes.byteLength - end) / 2 }, (_, k) =>
      data.getUint16(end + 2 * k, true),
    ),
  };
}
// Area-weighted normals of the welded surface.
function facing(position, index, { point, count }) {
  const sum = new Float32Array(3 * count);
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [3 * index[k], 3 * index[k + 1], 3 * index[k + 2]];
    const [ux, uy, uz] = [0, 1, 2].map((j) => position[b + j] - position[a + j]);
    const [vx, vy, vz] = [0, 1, 2].map((j) => position[c + j] - position[a + j]);
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let e = k; e < k + 3; e++) for (let j = 0; j < 3; j++) sum[3 * point[index[e]] + j] += n[j];
  }
  for (let p = 0; p < count; p++) {
    const l = Math.hypot(sum[3 * p], sum[3 * p + 1], sum[3 * p + 2]) || 1;
    for (let j = 0; j < 3; j++) sum[3 * p + j] /= l;
  }
  return sum;
}

// The shaped positions and normals of one packed body. `mesh` holds its plain
// arrays, weights in bytes, and `pivots` are the joints as [x, y, z].
export function physique({ position, normal, joints, weights, index }, pivots, female, build) {
  const frame = frames[female ? "female" : "male"],
    more = builds[build] ?? builds.Athletic;
  const n = position.length / 3;
  const skin = weld(position);
  const was = facing(position, index, skin);
  const out = Float32Array.from(position);
  const bone = (a, b) => {
    const from = pivots[a],
      axis = pivots[b].map((v, j) => v - from[j]);
    return { from, axis, long: axis.reduce((s, v) => s + v * v, 0) };
  };
  const limbs = [
    [5, bone(5, 6), "arm"],
    [6, bone(6, 7), "fore"],
    [8, bone(8, 9), "thigh"],
    [9, bone(9, 10), "shin"],
  ];
  const [chest, head] = [pivots[3], pivots[4]];
  const at = [0, 0, 0],
    move = [0, 0, 0];
  const cut = frame.cut * more.cut;
  // Everything below is worked out on the left half and mirrored.
  for (let i = 0; i < n; i++) {
    const side = position[3 * i] < 0 ? -1 : 1;
    at[0] = Math.abs(position[3 * i]);
    at[1] = position[3 * i + 1];
    at[2] = position[3 * i + 2];
    const share = new Float32Array(17),
      far = new Float32Array(17);
    for (let k = 4 * i; k < 4 * i + 4; k++) {
      const j = joints[k],
        w = weights[k] / 255;
      // Fingers follow the hand. The far side of a mirrored pair counts too.
      const own = j > 16 ? 7 : j > 10 ? j - 6 : j;
      share[own] += w;
      if (j > 4 && j < 17 && j > 10 === side > 0) far[own] += w;
    }
    move.fill(0);
    const [x, y, z] = at;
    for (const [j, { from, axis, long }, name] of limbs) {
      // Skin between the legs belongs to both, each about its own bone.
      for (const sign of [1, -1]) {
        const w = sign > 0 ? share[j] - far[j] : far[j];
        if (!w) continue;
        const off = [sign * x - from[0], y - from[1], z - from[2]];
        const along = (off[0] * axis[0] + off[1] * axis[1] + off[2] * axis[2]) / long;
        const thick = curve(frame[name], clamp(along)) * more[name] - 1;
        for (let k = 0; k < 3; k++) move[k] += (k ? 1 : sign) * w * thick * (off[k] - along * axis[k]);
      }
    }
    const trunk = share[0] + share[1] + share[2] + share[3];
    if (trunk) {
      const f = [1, 2, 3].map((k) => {
        const line = (rows) =>
          curve(
            rows.map((r) => [r[0], r[k]]),
            y,
          );
        return line(frame.trunk) * line(more.trunk) - 1;
      });
      const deep = z - frame.spine;
      // Ease between the front and the back over the flank.
      const front = smooth(deep, -0.05, 0.05);
      move[0] += trunk * f[0] * x;
      move[2] += trunk * (f[2] + (f[1] - f[2]) * front) * deep;
    }
    // The neck thickens round its own middle and fades out under the jaw.
    const up = (y - chest[1]) / (head[1] - chest[1]);
    // Where it runs out into the shoulder it gives way little by little, or the
    // thicker neck would stand over the slope in a fold.
    const throat =
      smooth(up, -0.55, 0.1) *
      (1 - share[4]) ** 2 *
      (1 - smooth(x, 0.055, 0.135)) *
      (1 - smooth(share[5], 0, 0.15));
    if (throat) {
      const thick = frame.neck * more.neck - 1;
      const middle = chest[2] + (head[2] - chest[2]) * clamp(up, -0.4, 1) - 0.004;
      move[0] += throat * thick * x;
      // Behind and beside the windpipe. The jaw comes down close in front of it.
      move[2] += throat * thick * Math.min(z - middle, 0.02);
    }
    // A skull is not wider on a heavier body, whatever the figure's width.
    move[0] += share[4] * (skullWidth({ build }) - 1) * x;
    // Muscle, along the skin's own normal.
    const p = 3 * skin.point[i];
    const nx = was[p] * side,
      ny = was[p + 1],
      nz = was[p + 2];
    const mound = (cx, cy, cz, rx, ry, rz) =>
      Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2 - ((z - cz) / rz) ** 2);
    const [sx, sy, sz] = pivots[5],
      [ex, ey, ez] = pivots[6];
    const arm = share[5],
      body = trunk + arm;
    const lift =
      // Cap of the shoulder, and the notch under it on the outside of the arm.
      0.011 * mound(sx + 0.052, sy - 0.01, sz + 0.005, 0.06, 0.06, 0.09) * body -
      0.006 * mound(sx + 0.13, sy - 0.1, sz + 0.0, 0.035, 0.035, 0.08) * arm +
      // Front and back of the upper arm.
      0.006 * mound(sx + 0.115, sy - 0.13, sz + 0.06, 0.05, 0.05, 0.04) * arm +
      0.006 * mound(sx + 0.075, sy - 0.12, sz - 0.05, 0.05, 0.05, 0.04) * arm +
      // Chest, and the crease below it.
      (female ? 0 : 0.008 * mound(0.095, sy - 0.085, 0.17, 0.07, 0.045, 0.06) * trunk) -
      0.005 * mound(0.09, sy - 0.162, 0.17, 0.08, 0.018, 0.05) * trunk +
      // Wings of the back.
      0.01 * mound(0.165, sy - 0.13, -0.06, 0.05, 0.08, 0.05) * trunk;
    const width = lift * cut;
    move[0] += nx * width;
    move[1] += ny * width;
    move[2] += nz * width;
    // The slope from the neck to the shoulder.
    const slope = smooth(x, 0.03, 0.075) * (1 - smooth(x, 0.12, 0.21)) * smooth(y, sy + 0.01, sy + 0.05);
    move[1] += slope * (1 - smooth(up, -0.5, 0.75)) * body * (female ? 0.006 : 0.015);
    // Legs: the sweep of the thigh, the drop above the knee and the calf.
    const [hx, hy] = pivots[8],
      [kx, ky, kz] = pivots[9];
    const drop = hy - y;
    if (share[8] + share[9] > 0) {
      const leg =
        0.007 * mound(hx + 0.12, hy - 0.2, 0.05, 0.05, 0.12, 0.08) * share[8] +
        0.006 * mound(kx - 0.05, ky + 0.075, kz + 0.04, 0.04, 0.045, 0.05) * share[8] +
        0.009 * mound(kx + 0.015, ky - 0.13, kz - 0.07, 0.07, 0.08, 0.05) * share[9] -
        0.004 * mound(kx + 0.03, ky - 0.27, kz - 0.05, 0.06, 0.05, 0.05) * share[9];
      const amount = leg * (0.4 + 0.6 * cut) * smooth(drop, 0.02, 0.1);
      move[0] += nx * amount;
      move[1] += ny * amount;
      move[2] += nz * amount;
    }
    out[3 * i] += side * move[0];
    out[3 * i + 1] += move[1];
    out[3 * i + 2] += move[2];
  }
  const held = female ? flatten(out, position, index, skin) : null;
  // Turn the packed normals by as much as the welded surface has turned.
  const now = facing(out, index, skin);
  const turned = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    const p = 3 * skin.point[i];
    // Under the top the packed shading belongs to a shape that is gone.
    const fresh = held?.[skin.point[i]] ?? 0;
    const v = [0, 1, 2].map((j) => (normal[3 * i + j] - was[p + j]) * (1 - fresh) + now[p + j]);
    const l = Math.hypot(...v) || 1;
    for (let j = 0; j < 3; j++) turned[3 * i + j] = v[j] / l;
  }
  return { position: out, normal: turned };
}

// Ring gear holds the chest flat and firm. Relax that part of the surface into
// one even shape under the top. Only its depth: the trim painted on it keeps
// its line. Returns how firmly each point was held.
function flatten(out, rest, index, { point, count }) {
  const links = Array.from({ length: count }, () => new Set());
  for (let k = 0; k < index.length; k += 3)
    for (let j = 0; j < 3; j++) {
      const a = point[index[k + j]],
        b = point[index[k + ((j + 1) % 3)]];
      if (a !== b) (links[a].add(b), links[b].add(a));
    }
  const spot = new Float32Array(3 * count),
    hold = new Float32Array(count);
  for (let i = 0; i < point.length; i++) {
    const p = point[i];
    for (let j = 0; j < 3; j++) spot[3 * p + j] = out[3 * i + j];
    const x = Math.abs(rest[3 * i]),
      y = rest[3 * i + 1],
      z = rest[3 * i + 2];
    hold[p] =
      (1 - smooth(x, 0.18, 0.23)) *
      smooth(y, 0.29, 0.37) *
      (1 - smooth(y, 0.51, 0.57)) *
      smooth(z, 0.04, 0.1);
  }
  const near = [...hold.keys()].filter((p) => hold[p]);
  const depth = Float32Array.from(hold, (_, p) => spot[3 * p + 2]);
  for (let pass = 0; pass < 420; pass++) {
    const from = depth.slice();
    for (const p of near) {
      let mean = 0;
      for (const q of links[p]) mean += from[q];
      depth[p] += 0.8 * hold[p] * (mean / links[p].size - from[p]);
    }
  }
  // Then one broad, even swell across it.
  for (const p of near) {
    const x = Math.abs(spot[3 * p]),
      y = spot[3 * p + 1];
    depth[p] += 0.046 * hold[p] * Math.exp(-(((x - 0.055) / 0.13) ** 2) - ((y - 0.425) / 0.105) ** 2);
  }
  for (let i = 0; i < point.length; i++) out[3 * i + 2] = depth[point[i]];
  return hold;
}
