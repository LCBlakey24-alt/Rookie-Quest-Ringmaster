// One curved subdivision for close shots. The source vertices stay at their
// original indices, so the facial targets, cloth anchors and rig agree at both
// distances. Both source bodies use identical indices, UVs and skin weights.
import { BufferAttribute, BufferGeometry, Vector3 } from "../vendor/three/three.module.min.js";

let sharedLayout;

function layout(base) {
  const { position, uv, weights, joints } = base.attributes;
  const n = position.count;
  const corners = base.index.array;
  const indices = new Uint16Array(corners.length * 4);
  const edges = [],
    seen = new Map();

  // Key by vertex ID, not spatial proximity. At a UV cut the separate
  // copies get matching positions and normals but keep their own texels.
  function split(a, b) {
    const key = Math.min(a, b) * n + Math.max(a, b);
    let id = seen.get(key);
    if (id === undefined) {
      id = n + edges.length / 2;
      if (id >= 65535) throw new RangeError("Ringside detail exceeds the 16-bit mesh budget");
      seen.set(key, id);
      edges.push(a, b);
    }
    return id;
  }
  for (let k = 0; k < corners.length; k += 3) {
    const a = corners[k],
      b = corners[k + 1],
      c = corners[k + 2];
    const ab = split(a, b),
      bc = split(b, c),
      ca = split(c, a);
    indices.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], k * 4);
  }

  const count = n + edges.length / 2;
  const coords = new Float32Array(2 * count);
  const bones = new Uint8Array(4 * count);
  const skin = new Float32Array(4 * count);
  coords.set(uv.array);
  bones.set(joints.array);
  for (let k = 0; k < 4 * n; k++) skin[k] = weights.array[k] / 255;

  // Adjacent vertices can use different bones or list them in a different
  // order. Sum by joint first. Keep the strongest four with a stable tie
  // break, then renormalise to avoid any translation drift across UV seams.
  const combined = new Uint16Array(256),
    active = new Uint8Array(8);
  for (let i = n, k = 0; i < count; i++, k += 2) {
    const a = edges[k],
      b = edges[k + 1];
    coords[2 * i] = (coords[2 * a] + coords[2 * b]) * 0.5;
    coords[2 * i + 1] = (coords[2 * a + 1] + coords[2 * b + 1]) * 0.5;
    let size = 0;
    for (let e = k; e < k + 2; e++) {
      const v = edges[e];
      for (let j = 4 * v; j < 4 * v + 4; j++) {
        const weight = weights.array[j],
          joint = bones[j];
        if (!weight) continue;
        if (!combined[joint]) active[size++] = joint;
        combined[joint] += weight;
      }
    }
    let total = 0;
    for (let j = 0; j < 4 && size; j++) {
      let best = 0;
      for (let m = 1; m < size; m++) {
        const candidate = active[m],
          current = active[best];
        const delta = combined[candidate] - combined[current];
        if (delta > 0 || (delta === 0 && candidate < current)) best = m;
      }
      const joint = active[best];
      bones[i * 4 + j] = joint;
      skin[i * 4 + j] = combined[joint];
      total += combined[joint];
      combined[joint] = 0;
      active[best] = active[--size];
    }
    while (size) combined[active[--size]] = 0;
    for (let j = i * 4; j < i * 4 + 4; j++) skin[j] /= total;
  }
  return { indices, count, edges: Uint16Array.from(edges), coords, bones, skin };
}

export function refine(base) {
  sharedLayout ??= layout(base);
  const { count, edges, indices, coords, bones, skin } = sharedLayout;
  const { position, normal } = base.attributes;
  const points = new Float32Array(3 * count),
    normals = new Float32Array(3 * count);
  points.set(position.array);
  normals.set(normal.array);

  // Fit a cubic between each pair of endpoints using its tangent planes.
  // Limit curvature to 1.5 mm and six percent of the edge length. Keep the
  // toe and sole outlines flat under the separate fitted boots.
  const a = new Vector3(),
    b = new Vector3(),
    na = new Vector3(),
    nb = new Vector3();
  const edge = new Vector3(),
    bend = new Vector3();
  for (let i = position.count, k = 0; i < count; i++, k += 2) {
    a.fromArray(position.array, 3 * edges[k]);
    b.fromArray(position.array, 3 * edges[k + 1]);
    na.fromArray(normal.array, 3 * edges[k]);
    nb.fromArray(normal.array, 3 * edges[k + 1]);
    edge.subVectors(b, a);
    const limit = Math.min(a.y, b.y) < -0.86 ? 0 : Math.min(0.0015, 0.06 * edge.length());
    bend.copy(nb).multiplyScalar(edge.dot(nb)).addScaledVector(na, -edge.dot(na)).multiplyScalar(0.125);
    if (bend.lengthSq() > limit * limit) bend.setLength(limit);
    a.lerp(b, 0.5)
      .add(bend)
      .toArray(points, 3 * i);
    na.add(nb)
      .normalize()
      .toArray(normals, 3 * i);
  }
  const g = new BufferGeometry();
  // Where the waist sits, for whatever is fastened round it.
  Object.assign(g.userData, base.userData);
  g.setIndex(new BufferAttribute(indices, 1));
  g.setAttribute("position", new BufferAttribute(points, 3));
  g.setAttribute("normal", new BufferAttribute(normals, 3));
  g.setAttribute("uv", new BufferAttribute(coords, 2));
  g.setAttribute("joints", new BufferAttribute(bones, 4));
  g.setAttribute("weights", new BufferAttribute(skin, 4));
  const { rest } = base.attributes;
  if (rest) {
    const origin = new Float32Array(3 * count);
    origin.set(rest.array);
    for (let i = position.count, k = 0; i < count; i++, k += 2)
      for (let j = 0; j < 3; j++)
        origin[3 * i + j] = (rest.array[3 * edges[k] + j] + rest.array[3 * edges[k + 1] + j]) / 2;
    g.setAttribute("rest", new BufferAttribute(origin, 3));
  }
  for (const name of ["under", "crown"]) {
    const plain = base.attributes[name]?.array;
    if (!plain) continue;
    const between = new Float32Array(count);
    between.set(plain);
    for (let i = position.count, k = 0; i < count; i++, k += 2)
      between[i] = (plain[edges[k]] + plain[edges[k + 1]]) / 2;
    g.setAttribute(name, new BufferAttribute(between, 1));
  }
  return g;
}

export function bodyDetail(mesh) {
  const base = mesh.geometry;
  // Build topology with the other assets, before playback starts. The
  // curved surface is specific to the actor's face, and stays lazy.
  sharedLayout ??= layout(base);
  let close;
  return {
    set(high) {
      mesh.geometry = high ? (close ??= refine(base)) : base;
    },
    dispose() {
      close?.dispose();
      base.dispose();
    },
  };
}
