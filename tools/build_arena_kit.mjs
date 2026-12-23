// Cuts the free stage models into separate pieces, sets them to a common size
// and packs them into ui/js/ringside-kit-models.mjs.
//
//   node tools/build_arena_kit.mjs <concert.gltf> <folder of .glb files>
//
// The first is glTF/concert.gltf from "LowPoly Concert Props" by iPoly3D; the
// second holds line-array-speaker-cabinet.glb and camera-crane.glb from
// 3dassets.dev. All are CC0. docs/ARENA_ASSETS.md says where each came from.
//
// Every piece is in metres. A piece that stands has its origin on the floor
// under its middle; one that hangs has it at the clamp, and a frame section
// starts at the origin and runs up +Y. Fronts face +Z.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [concert, folder] = process.argv.slice(2);
if (!concert || !folder) throw Error("Give the concert.gltf file and the folder of .glb files");

const kinds = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const top = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

// Every mesh in the file as { node, material, points, normals, triangles } in
// the scene's own axes, or in the node's when `own`.
function load(file, own) {
  const data = readFileSync(file);
  const at = data.buffer.slice(data.byteOffset, data.byteOffset + data.length);
  let json, bin;
  if (file.endsWith(".glb")) {
    const view = new DataView(at);
    if (view.getUint32(0, true) !== 0x46546c67) throw Error(file + " is not a GLB");
    const length = view.getUint32(12, true);
    json = JSON.parse(new TextDecoder().decode(new Uint8Array(at, 20, length)));
    bin = at.slice(28 + length);
  } else {
    json = JSON.parse(data.toString("utf8"));
    const raw = Buffer.from(json.buffers[0].uri.split(",", 2)[1], "base64");
    bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
  }
  const read = (i) => {
    const a = json.accessors[i],
      b = json.bufferViews[a.bufferView],
      Kind = kinds[a.componentType],
      wide = width[a.type];
    const step = (b.byteStride ?? wide * Kind.BYTES_PER_ELEMENT) / Kind.BYTES_PER_ELEMENT;
    const from = (b.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const source = new Kind(bin.slice(from, from + ((a.count - 1) * step + wide) * Kind.BYTES_PER_ELEMENT));
    return Array.from({ length: a.count }, (_, k) =>
      Array.from({ length: wide }, (_, j) =>
        a.normalized ? Math.max(-1, source[k * step + j] / top[a.componentType]) : source[k * step + j],
      ),
    );
  };
  const turn = ([a, b, c, w], [x, y, z]) => {
    const ix = w * x + b * z - c * y,
      iy = w * y + c * x - a * z,
      iz = w * z + a * y - b * x,
      iw = -a * x - b * y - c * z;
    return [
      ix * w - iw * a - iy * c + iz * b,
      iy * w - iw * b - iz * a + ix * c,
      iz * w - iw * c - ix * b + iy * a,
    ];
  };
  const out = [];
  const walk = (index, up) => {
    const node = json.nodes[index],
      s = node.scale ?? [1, 1, 1],
      t = own ? [0, 0, 0] : (node.translation ?? [0, 0, 0]),
      q = node.rotation ?? [0, 0, 0, 1];
    const move = (v) => up(turn(q, [v[0] * s[0], v[1] * s[1], v[2] * s[2]]).map((n, i) => n + t[i]));
    if (node.mesh !== undefined)
      for (const part of json.meshes[node.mesh].primitives) {
        const points = read(part.attributes.POSITION).map(move);
        out.push({
          node: node.name,
          material: json.materials[part.material].name,
          points,
          triangles: (part.indices === undefined ? points.map((_, i) => i) : read(part.indices).flat()).reduce(
            (list, v, i) => (i % 3 ? list.at(-1).push(v) : list.push([v]), list),
            [],
          ),
        });
      }
    for (const child of node.children ?? []) walk(child, move);
  };
  for (const root of json.scenes[json.scene ?? 0].nodes) walk(root, (v) => v);
  return out;
}

// The separate solid pieces of a mesh, each a list of triangles of points with
// its own bounds.
function pieces({ material, points, triangles }) {
  const ids = new Map();
  const weld = points.map((p) => {
    const key = p.map((v) => Math.round(v * 2000)).join();
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key);
  });
  const up = Array.from({ length: ids.size }, (_, i) => i);
  const find = (a) => {
    while (up[a] !== a) a = up[a] = up[up[a]];
    return a;
  };
  for (const [a, b, c] of triangles) {
    up[find(weld[a])] = find(weld[b]);
    up[find(weld[b])] = find(weld[c]);
  }
  const groups = new Map();
  for (const t of triangles) {
    const root = find(weld[t[0]]);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(t.map((i) => [...points[i]]));
  }
  return [...groups.values()].map((faces) => solid(material, faces));
}
function solid(material, faces) {
  const all = faces.flat(),
    low = [0, 1, 2].map((k) => Math.min(...all.map((p) => p[k]))),
    high = [0, 1, 2].map((k) => Math.max(...all.map((p) => p[k])));
  return { material, faces, low, high, size: high.map((v, k) => v - low[k]) };
}

// What each source material becomes. The match has a colour and a finish for
// every one of these names.
const paints = {
  MetalStruss: "alloy",
  Metal: "alloy",
  BlackStruss: "dark",
  Black: "dark",
  LightGrey: "grey",
  Material: "grey",
  Glow: "lens",
  "Material.003": "lens",
  "Material.010": "lens",
  "Material.004": "dark",
  "Material.007": "grey",
  "Material.008": "dark",
  "Material.013": "dark",
  "Material.014": "pale",
  "Material.001": "alloy",
  black: "dark",
  grille: "cone",
  metal: "grey",
  ironDark: "dark",
  vinyl: "dark",
  chrome: "grey",
  steel: "grey",
};
export const materials = ["alloy", "dark", "grey", "lens", "pale", "cone"];

// Merge pieces into one packed model. `move` takes a source point to its place.
function pack(list, move, { paint = {} } = {}) {
  const corners = [],
    index = [],
    seen = new Map();
  const flip = (() => {
    const o = move([0, 0, 0]),
      [a, b, c] = [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ].map((v) => move(v).map((n, i) => n - o[i]));
    return (
      a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) < 0
    );
  })();
  // Faces that meet at less than about 35 degrees share a smooth edge.
  const crease = Math.cos((36 * Math.PI) / 180);
  for (const { material, faces } of list) {
    const which = materials.indexOf(paint[material] ?? paints[material]);
    if (which < 0) throw Error("No paint for " + material);
    const moved = faces
      .map((f) => {
        const t = f.map(move);
        return flip ? [t[0], t[2], t[1]] : t;
      })
      .map((points) => {
        const [a, b, c] = points,
          u = b.map((v, i) => v - a[i]),
          w = c.map((v, i) => v - a[i]);
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        const area = Math.hypot(...n);
        return { points, n: n.map((v) => v / (area || 1)), area };
      })
      .filter(({ area }) => area > 1e-9);
    const round = new Map();
    const key = (p) => p.map((v) => Math.round(v * 4000)).join();
    for (const f of moved)
      for (const p of f.points) {
        const k = key(p);
        if (!round.has(k)) round.set(k, []);
        round.get(k).push(f);
      }
    for (const f of moved)
      for (const p of f.points) {
        const sum = [0, 0, 0];
        for (const o of round.get(key(p)))
          if (o.n[0] * f.n[0] + o.n[1] * f.n[1] + o.n[2] * f.n[2] > crease)
            for (let i = 0; i < 3; i++) sum[i] += o.n[i] * o.area;
        const long = Math.hypot(...sum) || 1;
        const corner = [
          ...p.map((v) => Math.round(v * 4000)),
          ...sum.map((v) => Math.round((v / long) * 127)),
          which,
        ];
        const name = corner.join();
        if (!seen.has(name)) {
          seen.set(name, corners.length);
          corners.push(corner);
        }
        index.push(seen.get(name));
      }
  }
  // Ten bytes a corner: three shorts for the place, three bytes for the
  // direction it faces and one for its paint. Then the triangles.
  const data = Buffer.alloc(corners.length * 10 + index.length * 2);
  corners.forEach((c, i) => {
    for (let k = 0; k < 3; k++) data.writeInt16LE(c[k], i * 10 + k * 2);
    for (let k = 0; k < 3; k++) data.writeInt8(c[3 + k], i * 10 + 6 + k);
    data.writeUInt8(c[6], i * 10 + 9);
  });
  index.forEach((v, i) => data.writeUInt16LE(v, corners.length * 10 + i * 2));
  const bounds = [0, 1, 2].map((k) => [
    Math.min(...corners.map((c) => c[k])) / 4000,
    Math.max(...corners.map((c) => c[k])) / 4000,
  ]);
  return { corners: corners.length, triangles: index.length / 3, bounds, data: data.toString("base64") };
}

const source = load(concert, true);
const parts = (name) => source.filter(({ node }) => node === name).flatMap(pieces);
const models = {};
const add = (name, list, move, o) => {
  if (!list.length) throw Error("Nothing found for " + name);
  models[name] = pack(list, move, o);
};
const middle = (p, k) => (p.low[k] + p.high[k]) / 2;

// The lighting frames. The pack has whole ones, thirty metres across, so a
// section between two of its uprights becomes one bay half a metre long and
// 0.4 m square. Bays, blocks, feet and caps then build a frame of any size.
{
  const frame = parts("truss structure.001");
  const steel = frame.filter((p) => p.material === "MetalStruss" && middle(p, 2) > 8.5 && middle(p, 1) > 13);
  // Two neighbouring uprights in the front beam, and what lies between them.
  const posts = [...new Set(steel.filter((p) => p.size[0] < 0.1).map((p) => Math.round(middle(p, 0) * 50) / 50))]
    .sort((a, b) => a - b)
    .filter((x, i, all) => !i || x - all[i - 1] > 0.5);
  const from = posts[8],
    to = posts[9],
    long = to - from;
  const between = steel.filter((p) => {
    const x = middle(p, 0);
    if (p.size[0] < 0.1) return Math.abs(x - from) < 0.1;
    return p.size[0] > 3 || (x > from && x < to);
  });
  const bay = between.map((p) => {
    if (p.size[0] < 3) return p;
    // The long bars are cut off at each end of the bay.
    const faces = p.faces
      .map((f) => f.map(([x, y, z]) => [x < middle(p, 0) ? from : to, y, z]))
      .filter((f) => new Set(f.map(([x]) => x)).size > 1);
    return solid(p.material, faces);
  });
  const y = (Math.min(...bay.map((p) => p.low[1])) + Math.max(...bay.map((p) => p.high[1]))) / 2,
    z = (Math.min(...bay.map((p) => p.low[2])) + Math.max(...bay.map((p) => p.high[2]))) / 2;
  const size = 0.4 / 0.88;
  add("truss-bay", bay, (p) => [(p[2] - z) * size, ((p[0] - from) / long) * 0.5, (p[1] - y) * size]);

  const black = frame.filter((p) => p.material === "BlackStruss" && middle(p, 0) < 0 && middle(p, 2) > 0);
  const centred = (p, foot) => (v) => [
    (v[0] - middle(p, 0)) * size,
    (v[1] - (foot ? p.low[1] : middle(p, 1))) * size,
    (v[2] - middle(p, 2)) * size,
  ];
  const [foot, block, cap] = black.sort((a, b) => a.low[1] - b.low[1]);
  add("truss-foot", [foot], centred(foot, true));
  add("truss-block", [block], centred(block, false));
  add("truss-cap", [cap], centred(cap, true));
}

const sized = (scale, [x, y, z] = [0, 0, 0]) => (v) => [
  (v[0] - x) * scale,
  (v[1] - y) * scale,
  (v[2] - z) * scale,
];
// Lamps that hang, in up to three pieces so that each can be turned and
// coloured alone: what is clamped, what tips, and the glass.
const lamp = (name, node, scale, still, pivot, down = 0) => {
  const all = parts(node);
  // The glass faces straight ahead when the lamp is level.
  const c = Math.cos(down),
    s = Math.sin(down);
  const level = (v) => {
    const [x, y, z] = v.map((n, i) => (n - pivot[i]) * scale);
    return [x, y * c + z * s, z * c - y * s];
  };
  const glass = all.filter((p) => paints[p.material] === "lens");
  const fixed = all.filter((p) => !glass.includes(p) && still(p));
  add(name + "-yoke", fixed, sized(scale));
  add(name + "-head", all.filter((p) => !glass.includes(p) && !still(p)), level);
  add(name + "-glass", glass, level);
  models[name + "-yoke"].pivot = pivot.map((v) => Math.round(v * scale * 1000) / 1000);
};
// The yoke is a hoop round the lamp, its bolt through the middle, and a stud.
const hoop = (p) => p.size[2] < 0.17 && p.high[1] > -0.16;
lamp("can", "spotlight.002", 0.6, hoop, [0, -0.6, 0]);
lamp("barn", "spotlight.001", 0.6, hoop, [0, -0.59, 0]);
lamp("bank", "spotlight.004", 0.62, (p) => p.high[1] > -0.05, [0, -0.6, 0], Math.atan2(3, 4));
{
  // The moving head stands on its base in the pack. It hangs in a show.
  const all = parts("spotlight.005"),
    scale = 0.8;
  const place = (y) => (v) => [v[0] * scale, (v[1] - y) * scale, v[2] * scale];
  const base = all.filter((p) => p.high[1] < 0.28),
    arms = all.filter((p) => p.high[1] >= 0.28 && p.size[1] > 0.3 && p.size[2] < 0.2),
    glass = all.filter((p) => paints[p.material] === "lens");
  const head = all.filter((p) => ![...base, ...arms, ...glass].includes(p));
  add("mover-base", base, place(0));
  add("mover-yoke", arms, place(0));
  add("mover-head", head, place(0.52));
  add("mover-glass", glass, place(0.52));
  models["mover-yoke"].pivot = [0, Math.round(0.52 * scale * 1000) / 1000, 0];
}

const whole = (name, node, scale, o) => add(name, parts(node), sized(scale), o);
whole("speaker-sub", "speaker.002", 1);
whole("speaker-pole", "speaker.001", 1);
whole("speaker-top", "speaker.003", 1);
whole("speaker-wide", "speaker.004", 0.82);
whole("speaker-tall", "speaker.005", 0.72);
whole("speaker-left", "speaker.006", 0.86);
whole("speaker-right", "speaker.007", 0.86);
whole("barrier", "barricade", 0.79);
whole("microphone", "mic.001", 1);

// The pack's steps climb towards +X. These climb towards -Z, up to a deck
// that ends at the origin.
{
  const steps = parts("stairs.001"),
    high = Math.max(...steps.map((p) => p.high[1])),
    back = Math.max(...steps.map((p) => p.high[0])),
    side = steps.reduce((sum, p) => sum + middle(p, 2), 0) / steps.length;
  add("steps", steps, ([x, y, z]) => [(z - side) * 0.5, (y / high) * 1.3, (back - x) * 0.62]);
}

// Gaps in the pack: a speaker for a flown line and a camera crane.
const from = (name, scale, choose = () => true) => {
  const list = load(path.join(folder, name + ".glb")).flatMap(pieces).filter(choose);
  return { list, move: sized(scale) };
};
{
  const { list, move } = from("line-array-speaker-cabinet", 1, (p) => !(p.material === "metal" && middle(p, 2) < 0));
  add("speaker-line", list, move);
}
{
  // Turned round, so that the arm reaches out to the front.
  const { list } = from("camera-crane", 1);
  add("camera-crane", list, ([x, y, z]) => [-x, y, -z]);
}

// Pieces drawn here, to the real sizes of rental equipment. No file was used
// for these; docs/ARENA_ASSETS.md says where the sizes come from.
{
  const faceList = [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
  ];
  const box = (paint, [x, y, z], [w, h, d]) => {
    const p = Array.from({ length: 8 }, (_, i) => [
      x + (i & 1 ? w : -w) / 2,
      y + (i & 2 ? h : -h) / 2,
      z + (i & 4 ? d : -d) / 2,
    ]);
    return solid(
      paint,
      faceList.flatMap(([a, b, c, e]) => [
        [p[a], p[b], p[c]],
        [p[a], p[c], p[e]],
      ]),
    );
  };
  // Round, from one point to another along one axis, `r` and `r2` at its ends.
  const rod = (paint, a, b, r, { r2 = r, seg = 12, caps = true } = {}) => {
    const along = b.map((v, i) => v - a[i]),
      axis = along.findIndex((v) => Math.abs(v) > 1e-9),
      way = Math.sign(along[axis]),
      u = (axis + 1) % 3,
      w = (axis + 2) % 3;
    const ring = (c, rad) =>
      Array.from({ length: seg }, (_, i) => {
        const t = (way * 2 * Math.PI * i) / seg,
          p = [...c];
        p[u] += rad * Math.cos(t);
        p[w] += rad * Math.sin(t);
        return p;
      });
    const low = ring(a, r),
      high = ring(b, r2),
      faces = [];
    for (let i = 0; i < seg; i++) {
      const k = (i + 1) % seg;
      faces.push([low[i], low[k], high[k]], [low[i], high[k], high[i]]);
      if (caps) faces.push([a, low[k], low[i]], [b, high[i], high[k]]);
    }
    return solid(paint, faces);
  };
  const drawn = (name, list) => {
    models[name] = pack(list, (v) => v, { paint: Object.fromEntries(materials.map((m) => [m, m])) });
  };
  const sides = [-1, 1];

  // A screen cabinet half a metre square and 80 mm deep, its face at the origin:
  // a cast frame with ribs, a control box, two handles and side locks behind.
  // The tall one is two of those in one frame, 85 mm deep.
  for (const [name, h] of [
    ["panel", 0.5],
    ["panel-tall", 1],
  ]) {
    const list = [box("dark", [0, 0, -0.012], [0.498, h - 0.002, 0.02])];
    for (const d of sides) {
      list.push(box("grey", [d * 0.236, 0, -0.05], [0.026, h - 0.004, 0.06]));
      list.push(box("grey", [0, d * (h / 2 - 0.015), -0.05], [0.448, 0.026, 0.06]));
      list.push(box("alloy", [d * 0.252, h * 0.28, -0.05], [0.008, 0.07, 0.03]));
      list.push(box("alloy", [d * 0.252, -h * 0.28, -0.05], [0.008, 0.07, 0.03]));
      list.push(box("dark", [d * 0.12, h / 2 - 0.09, -0.115], [0.022, 0.022, 0.05]));
    }
    list.push(box("dark", [0, h / 2 - 0.09, -0.138], [0.26, 0.022, 0.012]));
    list.push(box("grey", [0, h * 0.17, -0.04], [0.448, 0.018, 0.04]));
    list.push(box("grey", [0, -h * 0.25, -0.04], [0.448, 0.018, 0.04]));
    list.push(box("dark", [0, -h * 0.04, -0.075], [0.2, 0.17, 0.05]));
    drawn(name, list);
    // The same outline for the middle of a big wall, where the back is hidden.
    drawn(name + "-plain", [box("dark", [0, 0, -0.045], [0.498, h - 0.002, 0.086])]);
  }
  // What a flown wall hangs by: a bar over each pair of cabinets with a shackle
  // to the frame above, and a chain hoist under the roof.
  drawn("hang-bar", [
    box("grey", [0, 0.03, -0.045], [0.92, 0.05, 0.05]),
    ...sides.map((d) => box("alloy", [d * 0.3, -0.005, -0.045], [0.05, 0.03, 0.07])),
    rod("alloy", [-0.03, 0.055, -0.045], [-0.03, 0.17, -0.045], 0.008, { seg: 6 }),
    rod("alloy", [0.03, 0.055, -0.045], [0.03, 0.17, -0.045], 0.008, { seg: 6 }),
    rod("alloy", [-0.045, 0.17, -0.045], [0.045, 0.17, -0.045], 0.011, { seg: 6 }),
  ]);
  drawn("hoist", [
    rod("dark", [-0.2, 0, 0], [0.2, 0, 0], 0.105, { seg: 14 }),
    box("grey", [0, 0, 0], [0.13, 0.25, 0.24]),
    rod("alloy", [0.2, 0, 0], [0.23, 0, 0], 0.08, { seg: 14 }),
    box("alloy", [0, 0.16, 0], [0.05, 0.08, 0.03]),
    box("dark", [0.05, -0.23, 0.02], [0.17, 0.22, 0.15]),
  ]);

  // Two larger moving lamps, standing on their bases, with the glass to +Z.
  const mover = (name, { base: [w, h, d], up, reach, thick, head, handles }) => {
    const clamp = (x) => [
      box("alloy", [x, -0.012, 0], [0.05, 0.016, d * 0.8]),
      rod("alloy", [x, -0.06, 0.03], [x, -0.06, -0.03], 0.038, { seg: 10 }),
      box("dark", [x, -0.05, 0], [0.028, 0.07, 0.036]),
    ];
    drawn(name + "-clamp", sides.flatMap((s) => clamp(s * w * 0.3)));
    drawn(name + "-base", [
      box("dark", [0, h * 0.46, 0], [w, h * 0.92, d]),
      box("grey", [0, h * 0.5, d / 2 + 0.004], [w * 0.42, h * 0.44, 0.01]),
      ...(handles
        ? sides.flatMap((s) => [
            box("dark", [s * (w / 2 + 0.03), h * 0.72, d * 0.28], [0.06, 0.022, 0.022]),
            box("dark", [s * (w / 2 + 0.03), h * 0.72, -d * 0.28], [0.06, 0.022, 0.022]),
            box("dark", [s * (w / 2 + 0.06), h * 0.72, 0], [0.022, 0.024, d * 0.62]),
          ])
        : []),
      rod("grey", [0, h * 0.92, 0], [0, h * 1.08, 0], min(w, d) * 0.34, { seg: 16 }),
    ]);
    drawn(name + "-yoke", [
      box("dark", [0, h * 1.08 + thick / 2, 0], [2 * reach + thick, thick, 0.15]),
      ...sides.flatMap((s) => [
        box("dark", [s * reach, (h * 1.08 + up) / 2 + 0.02, 0], [thick, up - h * 1.08 + 0.04, 0.13]),
        rod("dark", [s * (reach - thick / 2), up, 0], [s * (reach + thick / 2), up, 0], 0.085, { seg: 14 }),
        box("grey", [s * (reach + thick / 2 + 0.002), (h * 1.08 + up) / 2, 0], [0.006, (up - h) * 0.5, 0.05]),
      ]),
    ]);
    models[name + "-yoke"].pivot = [0, up, 0];
    drawn(name + "-head", head.body.map((make) => make({ box, rod })));
    drawn(name + "-glass", head.glass.map((make) => make({ box, rod })));
  };
  const { min } = Math;
  mover("spot", {
    base: [0.44, 0.16, 0.34],
    up: 0.47,
    reach: 0.205,
    thick: 0.07,
    handles: true,
    head: {
      body: [
        ({ rod }) => rod("dark", [0, 0, -0.17], [0, 0, 0.14], 0.15, { seg: 20 }),
        ({ rod }) => rod("dark", [0, 0, -0.27], [0, 0, -0.17], 0.105, { r2: 0.15, seg: 20 }),
        ({ rod }) => rod("dark", [0, 0, 0.14], [0, 0, 0.24], 0.135, { r2: 0.125, seg: 20 }),
        ({ rod }) => rod("grey", [0, 0, 0.225], [0, 0, 0.262], 0.138, { seg: 20 }),
        // Cooling ribs round the back.
        ...[-0.15, -0.11, -0.07].map(
          (z) =>
            ({ rod }) =>
              rod("grey", [0, 0, z], [0, 0, z + 0.014], 0.158, { seg: 20 }),
        ),
        ({ rod }) => rod("dark", [-0.17, 0, 0], [0.17, 0, 0], 0.06, { seg: 12 }),
      ],
      glass: [({ rod }) => rod("lens", [0, 0, 0.255], [0, 0, 0.274], 0.115, { r2: 0.095, seg: 20 })],
    },
  });
  mover("beam", {
    base: [0.36, 0.13, 0.28],
    up: 0.39,
    reach: 0.15,
    thick: 0.055,
    handles: false,
    head: {
      body: [
        ({ rod }) => rod("dark", [0, 0, -0.16], [0, 0, 0.1], 0.105, { seg: 18 }),
        ({ rod }) => rod("dark", [0, 0, 0.1], [0, 0, 0.26], 0.1, { r2: 0.088, seg: 18 }),
        ({ rod }) => rod("grey", [0, 0, 0.25], [0, 0, 0.285], 0.094, { seg: 18 }),
        ({ rod }) => rod("dark", [0, 0, -0.21], [0, 0, -0.16], 0.07, { r2: 0.105, seg: 18 }),
        ({ rod }) => rod("grey", [0, 0, -0.12], [0, 0, -0.105], 0.111, { seg: 18 }),
        ({ rod }) => rod("dark", [-0.125, 0, 0], [0.125, 0, 0], 0.05, { seg: 12 }),
      ],
      glass: [
        ({ rod }) => rod("lens", [0, 0, 0.28], [0, 0, 0.3], 0.082, { r2: 0.066, seg: 18 }),
        ({ rod }) => rod("lens", [0, 0, 0.3], [0, 0, 0.312], 0.066, { r2: 0.03, seg: 18 }),
      ],
    },
  });
}

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../ui/js/ringside-kit-models.mjs");
const trimmed = Object.entries(models).map(
  ([name, { data, bounds, ...rest }]) =>
    `  ${JSON.stringify(name)}: ${JSON.stringify({ ...rest, bounds: bounds.map((b) => b.map((v) => Math.round(v * 1000) / 1000)), data })},`,
);
writeFileSync(
  out,
  `// Made by tools/build_arena_kit.mjs from CC0 models. Do not edit by hand.
// docs/ARENA_ASSETS.md has every source, author and licence.
export const materials = ${JSON.stringify(materials)};
export const models = {
${trimmed.join("\n")}
};
`,
);
for (const [name, m] of Object.entries(models))
  console.log(name.padEnd(16), String(m.triangles).padStart(5), "triangles", String(m.corners).padStart(5), "corners", m.bounds.map((b) => b.map((v) => v.toFixed(2)).join("..")).join("  "), m.pivot ?? "");
console.log(readFileSync(out).length, "bytes");
