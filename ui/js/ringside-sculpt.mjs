// Optional sculpted wrestlers. A sculpt is one GLB with a single textured mesh,
// already bound to the game's own 47 joints in the game's own rest pose, so
// every move, hold and landing drives it without retargeting.
//
// No sculpt ships with the game. `window.RingmasterSculpts` maps a permanent
// wrestler ID, or a studio photo set, to a file. A missing, damaged or
// differently rigged file leaves that wrestler with the standard body.
import * as T from "../vendor/three/three.module.min.js";
import { jointCount } from "./ringside-hands.mjs";

const cache = new Map();
const kinds = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function readSculpt(buffer, pivots) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw Error("Not a GLB file");
  if (view.getUint32(8, true) !== buffer.byteLength) throw Error("Incomplete file");
  const length = view.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const start = 28 + length;
  function accessor(index) {
    const a = doc.accessors[index],
      v = doc.bufferViews[a.bufferView],
      Kind = kinds[a.componentType],
      width = widths[a.type];
    if (!Kind || !width) throw Error("Unsupported accessor");
    const offset = start + (v.byteOffset || 0) + (a.byteOffset || 0);
    const stride = v.byteStride || Kind.BYTES_PER_ELEMENT * width;
    const out = new Kind(a.count * width);
    for (let i = 0; i < a.count; i++)
      out.set(
        new Kind(buffer.slice(offset + i * stride, offset + i * stride + Kind.BYTES_PER_ELEMENT * width)),
        i * width,
      );
    return { array: out, width, normalized: !!a.normalized };
  }
  if (doc.meshes?.length !== 1 || doc.meshes[0].primitives.length !== 1) throw Error("Expected one mesh");
  const skin = doc.skins?.[0];
  if (skin?.joints.length !== jointCount) throw Error("Expected the " + jointCount + "-joint rig");
  // Same joints in the same places, or the moves would tear the mesh.
  const inverse = accessor(skin.inverseBindMatrices).array;
  const at = new T.Vector3();
  for (let i = 0; i < jointCount; i++) {
    at.setFromMatrixPosition(new T.Matrix4().fromArray(inverse, 16 * i).invert());
    if (!(at.distanceTo(pivots[i]) < 0.002))
      throw Error("Joint " + i + " is not where the game's rig has it");
  }
  const { attributes, indices, material } = doc.meshes[0].primitives[0];
  const g = new T.BufferGeometry();
  for (const [name, from] of [
    ["position", "POSITION"],
    ["normal", "NORMAL"],
    ["uv", "TEXCOORD_0"],
    ["joints", "JOINTS_0"],
    ["weights", "WEIGHTS_0"],
  ]) {
    const { array, width } = accessor(attributes[from]);
    g.setAttribute(
      name,
      new T.BufferAttribute(array, width, name === "weights" && !(array instanceof Float32Array)),
    );
  }
  if (g.attributes.joints.array.some((j) => j >= jointCount)) throw Error("Unknown joint");
  const order = accessor(indices).array;
  if (order.some((i) => i >= g.attributes.position.count)) throw Error("Unknown vertex");
  g.setIndex(new T.BufferAttribute(order, 1));
  const texture = doc.materials[material].pbrMetallicRoughness.baseColorTexture.index;
  const image = doc.images[doc.textures[texture].source];
  const v = doc.bufferViews[image.bufferView];
  const picture = new Blob([new Uint8Array(buffer, start + (v.byteOffset || 0), v.byteLength)], {
    type: image.mimeType,
  });
  return { geometry: g, picture };
}

// One upload per file, shared by every appearance of that wrestler.
export function sculptFor(actor, pivots) {
  const files = globalThis.RingmasterSculpts;
  const file = !actor.look.official && files && (files[actor.uid] || files[actor.look.photo]);
  if (!file) return null;
  if (!cache.has(file))
    cache.set(
      file,
      (async () => {
        const response = await fetch(file);
        if (!response.ok) throw Error("Unavailable sculpt");
        const { geometry, picture } = readSculpt(await response.arrayBuffer(), pivots);
        const map = new T.Texture(await createImageBitmap(picture));
        map.flipY = false;
        map.anisotropy = 8;
        map.needsUpdate = true;
        return { geometry, map };
      })().catch(() => null),
    );
  return cache.get(file);
}
