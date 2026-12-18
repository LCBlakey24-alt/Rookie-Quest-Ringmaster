// The four sides share one set of printed surfaces and hardware. Decals
// on the deck use its own UVs so they follow every canvas deformation.
import * as T from "../vendor/three/three.module.min.js";
import { surface } from "./ringside-venue.mjs";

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
  const geometry = new T.PlaneGeometry(5.39, 0.86, 96, 8);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = uv.getX(i),
      free = 1 - uv.getY(i);
    const fold = 0.52 * Math.cos(x * tau * 24 + free * 0.26) + 0.48 * Math.sin(x * tau * 11 - free * 0.68);
    position.setZ(i, 0.016 * fold * (0.15 + 0.85 * free));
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

function floor() {
  const map = surface(1536, 1536, (c, w, h) => {
    const cell = w / 12;
    c.fillStyle = navy;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 12; j++) {
        c.save();
        c.translate(i * cell, j * cell);
        c.fillStyle = (i + j) % 2 ? "#25354a" : "#27374e";
        c.fillRect(1, 1, cell - 2, cell - 2);
        hem(c, cell, cell, 3, "#415167", 2);
        c.restore();
      }
    c.translate(w / 2, h / 2);
    c.rotate(tau / 8);
    const radius = (2.71 * w) / 12.52;
    c.fillStyle = navy;
    c.shadowColor = "#01040c";
    c.shadowBlur = 47;
    c.fillRect(-radius, -radius, radius * 2, radius * 2);
  });
  return [new T.CircleGeometry(6.26, 48).rotateX(-tau / 4), new T.MeshLambertMaterial({ map })];
}

export function ringKit(show, levels) {
  const accent = show.colour || "#d4af37";
  const name = show.name.toUpperCase();
  return {
    mat: deck(name, accent),
    apron: apron(name, accent),
    pad: cushion(accent),
    trim: cable(accent),
    white: cable("#ede5d6"),
    post: post(accent, levels),
    stairs: stairs(accent),
    floor: floor(),
  };
}
