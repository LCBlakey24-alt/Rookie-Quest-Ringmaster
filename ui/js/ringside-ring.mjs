// The four sides share one set of printed surfaces and hardware. Decals
// on the deck use its own UVs so they follow every canvas deformation.
import * as T from "../vendor/three/three.module.min.js";
import { surface } from "./ringside-venue.mjs";
import { canvasWidth } from "./ringside-canvas.mjs";
import { skirt } from "./ringside-apron.mjs";
import { lookFor } from "./ringside-rooms.mjs";

const tau = 2 * Math.PI;
const navy = "#0b1324";

function disc(c, x, y, radius, colour) {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fill();
}

function hem(c, w, h, inset, colour, width) {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
}

function chevrons(c, x, y, h, accent) {
  for (const colour of [accent, "#ebf4fc", accent]) {
    c.strokeStyle = colour;
    c.lineWidth = h * 0.17;
    c.beginPath();
    c.moveTo(x, y - h / 2);
    c.lineTo(x + h * 0.39, y);
    c.lineTo(x, y + h / 2);
    c.stroke();
    x += h * 0.31;
  }
}

function deck(name, accent) {
  const mat = surface(1536, 1536, (c, w) => {
    const r = w / 2;
    const wash = c.createRadialGradient(r, r, 35, r, r, 1000);
    wash.addColorStop(0, "#b6c1d1");
    wash.addColorStop(0.72, "#a6b1bf");
    wash.addColorStop(1, "#7b8ca1");
    c.fillStyle = wash;
    c.fillRect(0, 0, w, w);
    hem(c, w, w, 9, navy, 18);
    hem(c, w, w, 24, accent, 6);
    hem(c, w, w, 75, "#1e3557ad", 6);
    c.setLineDash([7, 5]);
    hem(c, w, w, 36, "#233d5975", 2);
    hem(c, w, w, 40, "#e6f3ff7a", 2);
    c.setLineDash([]);
    c.save();
    c.translate(r, r);
    for (let i = 0; i < 4; i++) {
      // Diffuse contact shadows under each post and the adjacent cables.
      const shade = c.createRadialGradient(-r + 57, -r + 57, 11, -r + 57, -r + 57, 198);
      shade.addColorStop(0, "#06132999");
      shade.addColorStop(1, "#06132900");
      disc(c, -r + 57, -r + 57, 198, shade);
      c.fillStyle = "#284067b0";
      c.fillRect(-344, -r + 51, 688, 9);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        chevrons(c, 532, -r + 53, 25, "#152a45");
        c.restore();
      }
      c.rotate(tau / 4);
    }
    // The ring stands diagonally. Face the ink towards the hard camera.
    c.rotate(tau / 8);
    for (const [radius, width] of [
      [336, 3],
      [320, 12],
      [289, 2],
    ]) {
      c.strokeStyle = "#20416530";
      c.lineWidth = width;
      const gap = Math.asin(60 / radius);
      for (const start of [0, Math.PI]) {
        c.beginPath();
        c.arc(0, 0, radius, start + gap, start + Math.PI - gap);
        c.stroke();
      }
    }
    c.fillStyle = "#18345b3a";
    c.font = "italic 900 106px Arial";
    c.textAlign = "center";
    c.fillText(name, 0, 33, 823);
    for (const side of [-1, 1]) {
      c.fillRect(-189, side * 72, 378, 4);
      for (let i = -1; i <= 1; i++) disc(c, i * 31, side * 106, 6, "#20416546");
    }
    // The linen overlay arrives asynchronously in deck space.
    c.restore();
  });
  mat.anisotropy = 4;
  return mat;
}

// Furthest a baked pleat stands off the skirt's plane, in metres.
export const pleatDepth = 0.016;

function apron(name, accent) {
  const map = surface(1536, 224, (c, w, h) => {
    const fill = c.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, "#050c18");
    fill.addColorStop(0.35, "#1d3051");
    fill.addColorStop(1, navy);
    c.fillStyle = fill;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      c.fillStyle = "#42587966";
      for (let x = -60; x < 420; x += 36) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + 19, 0);
        c.lineTo(x - 90, h);
        c.lineTo(x - 109, h);
        c.fill();
      }
      chevrons(c, 53, h / 2, 160, accent);
      c.restore();
    }
    c.fillStyle = accent;
    for (const y of [16, h - 22]) c.fillRect(0, y, w, 6);
    for (let x = 24; x < w; x += 62) {
      disc(c, x, 9, 5, "#879ab3");
      disc(c, x, 9, 3, "#071123");
    }
    c.textAlign = "center";
    c.fillStyle = "#f5f7ff";
    c.font = "italic 900 100px Arial";
    c.shadowColor = "#010614";
    c.shadowOffsetY = 5;
    c.fillText(name, w / 2, 132, 1040);
    c.font = "bold 25px Arial";
    c.fillStyle = accent;
    c.fillText("P R O   W R E S T L I N G", w / 2, 174);
  });
  // Pleats widen below the line of eyelets, keeping the header taut.
  const geometry = new T.PlaneGeometry(5.39, skirt.drop, 120, 16);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = uv.getX(i),
      free = 1 - uv.getY(i);
    const fold = 0.52 * Math.cos(x * tau * 24 + free * 0.26) + 0.48 * Math.sin(x * tau * 11 - free * 0.68);
    position.setZ(i, pleatDepth * fold * (0.15 + 0.85 * free));
    position.setY(i, position.getY(i) + 0.011 * free * fold);
  }
  geometry.computeVertexNormals();
  return [geometry, new T.MeshPhongMaterial({ map, shininess: 10, specular: 0x111a2c })];
}

// Clamp each face to an inset box and offset along the curved normal.
// Keep the centremost part of the pad flat for the planted soles.
function cushion(accent) {
  const geo = new T.BoxGeometry(0.308, 0.192, 0.342, 10, 8, 10);
  const { position, normal } = geo.attributes;
  const p = new T.Vector3(),
    base = new T.Vector3();
  const max = new T.Vector3(0.154, 0.096, 0.171).addScalar(-0.043),
    min = max.clone().negate();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    base.copy(p).clamp(min, max);
    p.sub(base).normalize();
    normal.setXYZ(i, p.x, p.y, p.z);
    base.addScaledVector(p, 0.043);
    position.setXYZ(i, base.x, base.y, base.z);
  }
  const map = surface(256, 160, (c, w, h) => {
    c.fillStyle = navy;
    c.fillRect(0, 0, w, h);
    hem(c, w, h, 14, accent, 9);
    c.setLineDash([5, 4]);
    hem(c, w, h, 23, "#75869b", 2);
    c.setLineDash([]);
    chevrons(c, 86, 80, 75, accent);
  });
  return [geo, new T.MeshPhongMaterial({ map, shininess: 24, specular: 0x394255 })];
}

function cable(colour) {
  const map = surface(64, 1024, (c, w, h) => {
    c.fillStyle = colour;
    c.fillRect(0, 0, w, h);
    for (let i = -10; i < h; i += 9) {
      c.fillStyle = "#070c1e32";
      c.beginPath();
      c.moveTo(0, i);
      c.lineTo(w, i + 9);
      c.lineTo(w, i + 10.5);
      c.lineTo(0, i + 1.5);
      c.fill();
    }
    c.fillStyle = navy;
    for (const y of [30, 48, h - 38, h - 56]) c.fillRect(0, y, w, 8);
  });
  return new T.MeshPhongMaterial({ map, shininess: 27, specular: 0x605759 });
}

// Merge the fixed pieces in local space once. All of a corner's hardware
// disappears with its post when it sits between the lens and the action.
function assembly(build) {
  const positions = [],
    normals = [],
    colours = [],
    indices = [];
  function piece(geo, colour, x, y, z) {
    const { position, normal } = geo.attributes;
    const offset = positions.length / 3;
    const c = new T.Color(colour);
    for (let i = 0; i < position.count; i++) {
      positions.push(x + position.getX(i), y + position.getY(i), z + position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colours.push(c.r, c.g, c.b);
    }
    for (const j of geo.index.array) indices.push(offset + j);
  }
  build(piece);
  const geometry = new T.BufferGeometry();
  for (const [key, values] of [
    ["position", positions],
    ["normal", normals],
    ["color", colours],
  ])
    geometry.setAttribute(key, new T.Float32BufferAttribute(values, 3));
  geometry.setIndex(indices);
  return [geometry, new T.MeshPhongMaterial({ vertexColors: true, shininess: 42, specular: 0x7886a2 })];
}

const steel = 0x8996a8,
  enamel = 0x303d54;

function post(accent, levels) {
  return assembly((add) => {
    const collar = (radius, height, y, col) =>
      add(new T.CylinderGeometry(radius, radius, height, 24), col, 0, y, 0);
    collar(0.078, 2.405, 0.319, enamel);
    collar(0.094, 0.056, 1.516, steel);
    collar(0.096, 0.025, 1.485, accent);
    collar(0.11, 0.068, 0.043, enamel);
    collar(0.109, 0.017, 0.087, steel);
    for (const y of levels) {
      collar(0.094, 0.127, y, steel);
      collar(0.097, 0.076, y, navy);
      add(new T.BoxGeometry(0.092, 0.089, 0.064), enamel, 0, y, -0.088);
      for (const side of [-1, 1])
        add(new T.CylinderGeometry(0.026, 0.026, 0.014, 6).rotateZ(tau / 4), steel, 0.1 * side, y, 0);
    }
  });
}

function stairs(accent) {
  return assembly((add) => {
    for (let i = 0; i < 3; i++) {
      const x = 0.32 * i,
        h = 0.216 * (i + 1);
      add(new T.BoxGeometry(0.314, h - 0.02, 0.91), enamel, x, h / 2, 0);
      add(new T.BoxGeometry(0.327, 0.024, 0.94), steel, x, h - 0.012, 0);
      add(new T.BoxGeometry(0.008, 0.036, 0.89), accent, x - 0.16, h - 0.053, 0);
      for (let k = -2; k <= 2; k++)
        add(new T.BoxGeometry(0.013, 0.005, 0.845), navy, x + 0.05 * k, h + 0.002, 0);
      for (const side of [-1, 1]) {
        add(new T.BoxGeometry(0.167, 0.046, 0.009), navy, x, h - 0.103, 0.457 * side);
        for (const end of [-1, 1])
          add(
            new T.CylinderGeometry(0.015, 0.015, 0.01, 6).rotateX(tau / 4),
            steel,
            x + 0.115 * end,
            h - 0.103,
            0.457 * side,
          );
      }
    }
  });
}

// The hall floor is painted concrete. The checked mats it used to imitate
// are now padded panels of their own, so keep it plain and dark.
// The floor inside the barricade, 12.52 m across, in the room's finish:
// painted concrete, a maple court, parquet, dark stage boards or mown turf. The dark
// square under the ring is the same in every room.
export const floorStyles = ["concrete", "court", "parquet", "boards", "turf"];
function floor(style = "concrete", accent = "#d4af37") {
  const map = surface(1024, 1024, (c, w, h) => {
    let seed = 7;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const metre = w / 12.52;
    if (style === "court" || style === "boards") {
      // Long boards with staggered joints. Maple for a court, dark stained
      // pine for a stage.
      const board = (style === "court" ? 0.057 : 0.14) * metre;
      for (let x = 0, k = 0; x < w; x += board, k++) {
        let y = -next() * 2.4 * metre;
        while (y < h) {
          const length = (1.4 + 1.2 * next()) * metre;
          const tone = 0.86 + 0.24 * next();
          c.fillStyle =
            style === "court"
              ? `rgb(${138 * tone}, ${92 * tone}, ${52 * tone})`
              : `rgb(${40 * tone}, ${28 * tone}, ${21 * tone})`;
          c.fillRect(x, y, board + 0.5, length);
          c.fillStyle = style === "court" ? "#3a24138c" : "#0a0604b0";
          c.fillRect(x, y, board, 1);
          y += length;
        }
        c.fillStyle = style === "court" ? "#4a2e1a59" : "#06030280";
        c.fillRect(x, 0, 1, h);
      }
      for (let i = 0; i < 1400; i++) {
        c.fillStyle = next() < 0.5 ? "#00000022" : "#ffffff10";
        disc(c, next() * w, next() * h, 1 + 5 * next() ** 3, c.fillStyle);
      }
      if (style === "court") {
        // A painted line round the floor in the show's colour, outside the mats.
        c.strokeStyle = accent;
        c.globalAlpha = 0.8;
        c.lineWidth = 0.05 * metre;
        c.beginPath();
        c.arc(w / 2, h / 2, 5.55 * metre, 0, tau);
        c.stroke();
        c.globalAlpha = 1;
      }
    } else if (style === "parquet") {
      // Basket-weave blocks: four strips to a square, alternating direction.
      const block = 0.28 * metre,
        strip = block / 4;
      for (let row = 0; row * block < h; row++)
        for (let col = 0; col * block < w; col++) {
          const across = (row + col) % 2 === 0;
          for (let k = 0; k < 4; k++) {
            const tone = 0.84 + 0.28 * next();
            c.fillStyle = `rgb(${104 * tone}, ${66 * tone}, ${38 * tone})`;
            const x = col * block + (across ? 0 : k * strip),
              y = row * block + (across ? k * strip : 0);
            const width = across ? block : strip,
              height = across ? strip : block;
            c.fillRect(x, y, width, height);
            c.fillStyle = "#1e120a80";
            c.fillRect(x, y, width, 1);
            c.fillRect(x, y, 1, height);
          }
        }
    } else if (style === "turf") {
      // A football pitch: mown in bands, with its white centre circle.
      const band = 1.565 * metre;
      for (let k = 0; k * band < w; k++) {
        c.fillStyle = k % 2 ? "#24401f" : "#305229";
        c.fillRect(k * band, 0, band + 1, h);
      }
      for (let i = 0; i < 26000; i++) {
        c.fillStyle = next() < 0.5 ? "#16290f59" : "#4d773f4d";
        c.fillRect(next() * w, next() * h, 1, 2 + 3 * next());
      }
      c.strokeStyle = "#d9e2d2";
      c.globalAlpha = 0.85;
      c.lineWidth = 0.1 * metre;
      c.beginPath();
      c.arc(w / 2, h / 2, 5.55 * metre, 0, tau);
      c.moveTo(0, h / 2);
      c.lineTo(w, h / 2);
      c.stroke();
      c.globalAlpha = 1;
    } else {
      c.fillStyle = "#121821";
      c.fillRect(0, 0, w, h);
      // Scuffs and a little unevenness in the paint, fixed by a seed.
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = next() < 0.5 ? "#0c1118" : "#18202b";
        c.globalAlpha = 0.18 + 0.3 * next();
        const r = 1 + 7 * next() ** 3;
        disc(c, next() * w, next() * h, r, c.fillStyle);
      }
      c.globalAlpha = 1;
    }
    c.translate(w / 2, h / 2);
    c.rotate(tau / 8);
    const radius = (2.71 * w) / 12.52;
    c.fillStyle = navy;
    c.shadowColor = "#01040c";
    c.shadowBlur = 31;
    c.fillRect(-radius, -radius, radius * 2, radius * 2);
  });
  const material = new T.MeshLambertMaterial({ map });
  material.userData.style = style;
  return [new T.CircleGeometry(6.26, 48).rotateX(-tau / 4), material];
}

// The canvas wraps over a padded lip at the edge of the deck, and the skirt
// hangs from under it. Sweep the lip's profile along each side and turn it
// on the spot at each corner. Distances are from the deck's edge, in metres.
export const lipProfile = (() => {
  const round = 0.03,
    profile = [[-0.008, 0.0012]];
  for (let k = 0; k <= 12; k++) {
    const phi = (k / 12) * 0.85 * Math.PI;
    profile.push([round * Math.sin(phi), 0.0012 - round * (1 - Math.cos(phi))]);
  }
  profile.push([0.007, -0.075], [0.007, -0.134]);
  return profile;
})();

function lip(half) {
  const ring = [];
  for (let i = 0; i < 4; i++) {
    const corner = [i === 0 || i === 3 ? half : -half, i < 2 ? half : -half];
    const start = (i * tau) / 4;
    for (let k = 0; k <= 8; k++) {
      const a = start + (k / 8) * (tau / 4);
      ring.push([corner[0], corner[1], Math.cos(a), Math.sin(a)]);
    }
  }
  const positions = [],
    indices = [];
  for (const [x, z, nx, nz] of ring)
    for (const [out, y] of lipProfile) positions.push(x + nx * out, y, z + nz * out);
  const n = lipProfile.length;
  for (let s = 0; s < ring.length; s++) {
    const a = s * n,
      b = ((s + 1) % ring.length) * n;
    for (let k = 0; k < n - 1; k++) indices.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return [geometry, new T.MeshPhongMaterial({ color: 0x14213a, shininess: 16, specular: 0x1b2638 })];
}

// Ringside mats in metres: from just outside the skirt's widest swing to
// beyond the stairs, four panels a side and a square at each corner. A
// panel gives way where the ramp meets the floor.
export const matting = { inner: 2.79, outer: 4.11, thick: 0.025, seam: 0.008, floor: -1.02 };
export const rampFoot = { half: 1.85, end: -4.74 };
export function matLayout() {
  const { inner, outer } = matting;
  const onRamp = ([x, z]) => Math.abs(x) < rampFoot.half && z < rampFoot.end;
  const panels = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4 + tau / 8,
      u = Math.sin(a),
      v = Math.cos(a);
    // Out from the ring along this side's normal, then along the side.
    const at = (out, along) => [u * out + v * along, v * out - u * along];
    const spans = [0, 1, 2, 3].map((k) => [-inner + (k * inner) / 2, -inner + ((k + 1) * inner) / 2]);
    spans.push([inner, outer]);
    for (let [from, to] of spans) {
      for (;;) {
        const far = onRamp(at(inner, to)) || onRamp(at(outer, to));
        if (!far && !onRamp(at(inner, from)) && !onRamp(at(outer, from))) break;
        if (far) to -= 0.02;
        else from += 0.02;
        if (to - from < 0.4) break;
      }
      if (to - from < 0.4) continue;
      const [x, z] = at((inner + outer) / 2, (from + to) / 2);
      panels.push({ x, z, a, width: to - from, depth: outer - inner });
    }
  }
  return panels;
}

// One padded panel: a flat top that rolls over a quarter round to a low
// wall. Grid lines crowd towards the edges so the roll stays smooth.
function pad(width, depth, thick) {
  const roll = 0.045;
  const lines = (size) => {
    const edge = [0, 0.004, 0.01, 0.018, 0.028, 0.045];
    const inner = Math.max(1, Math.round((size - 2 * roll) / 0.22));
    const out = edge.map((e) => -size / 2 + e);
    for (let k = 1; k < inner; k++) out.push(-size / 2 + roll + (k * (size - 2 * roll)) / inner);
    for (const e of [...edge].reverse()) out.push(size / 2 - e);
    return out;
  };
  const xs = lines(width),
    zs = lines(depth);
  const height = (x, z) => {
    const e = Math.min(width / 2 - Math.abs(x), depth / 2 - Math.abs(z));
    return thick * (0.42 + 0.58 * Math.sin((Math.min(1, e / roll) * tau) / 4));
  };
  const positions = [],
    uvs = [],
    indices = [];
  for (const z of zs)
    for (const x of xs) {
      positions.push(x, height(x, z), z);
      uvs.push(x / width + 0.5, 0.5 - z / depth);
    }
  const row = xs.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < row - 1; i++) {
      const a = j * row + i;
      indices.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  // A wall round the outside, from the rolled edge down to the floor.
  const rim = [];
  for (let i = 0; i < row; i++) rim.push(i);
  for (let j = 1; j < zs.length; j++) rim.push(j * row + row - 1);
  for (let i = row - 2; i >= 0; i--) rim.push((zs.length - 1) * row + i);
  for (let j = zs.length - 2; j > 0; j--) rim.push(j * row);
  const base = positions.length / 3;
  for (const k of rim) {
    positions.push(positions[k * 3], 0, positions[k * 3 + 2]);
    uvs.push(uvs[k * 2], uvs[k * 2 + 1]);
  }
  rim.forEach((k, r) => {
    const next = (r + 1) % rim.length;
    indices.push(k, rim[next], base + r, base + r, rim[next], base + next);
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function mats() {
  const { thick, seam, floor: ground } = matting;
  const map = surface(512, 512, (c, w, h) => {
    c.fillStyle = "#1a2846";
    c.fillRect(0, 0, w, h);
    let seed = 11;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = next() < 0.5 ? "#141f38" : "#22304e";
      c.fillRect(next() * w, next() * h, 2, 2);
    }
    // Vinyl welt along every edge and a stitched line just inside it.
    hem(c, w, h, 3, "#0d1424", 6);
    c.setLineDash([9, 6]);
    hem(c, w, h, 19, "#46587a", 2);
    c.setLineDash([]);
  });
  map.anisotropy = 4;
  const positions = [],
    normals = [],
    uvs = [],
    indices = [];
  const turn = new T.Matrix4();
  for (const { x, z, a, width, depth } of matLayout()) {
    const g = pad(width - seam, depth - seam, thick);
    turn.makeRotationY(a).setPosition(x, ground, z);
    g.applyMatrix4(turn);
    const offset = positions.length / 3;
    positions.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
    uvs.push(...g.attributes.uv.array);
    for (const k of g.index.array) indices.push(offset + k);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return [geometry, new T.MeshPhongMaterial({ map, shininess: 24, specular: 0x1c2436 })];
}

export function ringKit(show, levels) {
  const accent = show.colour || "#d4af37";
  const look = lookFor(show);
  const name = show.name.toUpperCase();
  return {
    mat: deck(name, accent),
    apron: apron(name, accent),
    pad: cushion(accent),
    trim: cable(accent),
    white: cable("#ede5d6"),
    post: post(accent, levels),
    stairs: stairs(accent),
    floor: floor(look.floor, accent),
    lip: lip(canvasWidth / 2),
    mats: mats(),
  };
}
