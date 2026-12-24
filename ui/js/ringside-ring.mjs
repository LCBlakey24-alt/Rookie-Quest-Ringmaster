// The four sides share one set of printed surfaces and hardware. Decals
// on the deck use its own UVs so they follow every canvas deformation.
import * as T from "../vendor/three/three.module.min.js";
import { surface } from "./ringside-venue.mjs";
import { canvasWidth } from "./ringside-canvas.mjs";
import { partFaces } from "./ring-parts.mjs";
import { skirt } from "./ringside-apron.mjs";
import { denOf } from "./den-plan.mjs";
import { lookFor } from "./ringside-rooms.mjs";
import { around, barricade, barricadeFor, wall as usualWall, wallFor } from "./hall-plan.mjs";
import { blend, ringLook } from "./ring-looks.mjs";
import { cage, floorLevel, frameOf, pads, post as upright, ring, ringSize, useRing } from "./ring-plan.mjs";
import {
  hasArt,
  panel,
  printMatLogo,
  printPad,
  printPost,
  printPromotion,
  printSponsor,
} from "./ring-art.mjs";
import { brandOf } from "./show-brands.mjs";
import { matPlan, ringShape } from "./ring-spots.mjs";
import { printMat, printPadSponsor, printPostSponsor } from "./sponsor-prints.mjs";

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

// The mat: plain cloth with its seams, and whatever the show has round the edge.
// The middle is bare unless the show asks for its logo there, or has sold it.
// `brands` are the sponsors on it, by their spots on this shape of ring.
function deck(look, design, logo, shape, brands, worn) {
  const eight = ring.frame === "cage";
  const mat = surface(1536, 1536, (c, w) => {
    const r = w / 2;
    const wash = c.createRadialGradient(r, r, 35, r, r, 1000);
    [0, 0.72, 1].forEach((at, i) => wash.addColorStop(at, look.canvas[i]));
    c.fillStyle = wash;
    c.fillRect(0, 0, w, w);
    c.translate(r, r);
    look.print(c, r, eight);
    if (worn) wear(c, r);
    // Upright from the side of the ring where the main camera stands.
    c.save();
    c.rotate(tau / 4);
    printMat(c, shape, brands, look.canvas[0]);
    if (logo) printMatLogo(c, 0, 0, 560, design, look.ink);
    c.restore();
    if (eight) {
      // Shade round the foot of each padded post.
      const out = (r * cage.post) / cage.deck;
      for (let i = 0; i < 8; i++) {
        const x = out * Math.cos((i * tau) / 8),
          y = out * Math.sin((i * tau) / 8),
          shade = c.createRadialGradient(x, y, 24, x, y, 120);
        shade.addColorStop(0, "#06080c99");
        shade.addColorStop(1, "#06080c00");
        disc(c, x, y, 120, shade);
      }
      return;
    }
    c.translate(-r, -r);
    hem(c, w, w, 9, navy, 18);
    c.setLineDash([7, 5]);
    hem(c, w, w, 28, look.ink + "80", 2);
    hem(c, w, w, 33, look.ink + "40", 2);
    c.setLineDash([]);
    c.translate(r, r);
    for (let i = 0; i < 4 && ring.frame === "ropes"; i++) {
      // Diffuse contact shadows round the foot of each post, on the corner itself,
      // and under the turnbuckles that reach in from it.
      const shade = c.createRadialGradient(-r + 20, -r + 20, 11, -r + 20, -r + 20, 210);
      shade.addColorStop(0, "#06132999");
      shade.addColorStop(1, "#06132900");
      disc(c, -r + 20, -r + 20, 210, shade);
      c.rotate(tau / 4);
    }
    c.translate(-r, -r);
  });
  mat.anisotropy = 4;
  return mat;
}

// The part of the mat that can be printed on, in the pixels of its picture. In a
// cage it stops at the pads on the posts, and a corner is towards the stage.
export function matShape() {
  if (ring.frame !== "cage") return ringShape(4, 768);
  const out = (768 * (cage.post - cage.radius)) / cage.deck;
  return ringShape(8, out * Math.cos(tau / 16), true);
}

// A canvas nobody has washed or replaced for years: grey in the middle where they
// all land, scuffed by boots, stained, and patched with tape.
function wear(c, r) {
  let seed = 41;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const spot = (reach) => {
    const a = next() * tau,
      out = reach * r * Math.sqrt(next());
    return [out * Math.cos(a), out * Math.sin(a)];
  };
  const smudge = (x, y, size, colour, strength) => {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, colour + strength);
    g.addColorStop(1, colour + "00");
    disc(c, x, y, size, g);
  };
  smudge(0, 0, 0.7 * r, "#4a4339", "4c");
  for (let i = 0; i < 46; i++)
    smudge(...spot(0.95), 40 + 130 * next(), next() < 0.7 ? "#4a4236" : "#231f1b", "30");
  c.lineCap = "round";
  for (let i = 0; i < 170; i++) {
    const [x, y] = spot(0.86),
      a = next() * tau,
      long = 14 + 60 * next();
    c.strokeStyle = next() < 0.75 ? "#17151334" : "#e8e2d62c";
    c.lineWidth = 2 + 6 * next();
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x + long * Math.cos(a),
      y + long * Math.sin(a),
      x + long * Math.cos(a + 0.5),
      y + long * Math.sin(a + 0.5),
    );
    c.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const [x, y] = spot(0.78),
      long = 60 + 210 * next() ** 2;
    c.save();
    c.translate(x, y);
    c.rotate(next() * tau);
    c.fillStyle = "#6b6b69b0";
    c.fillRect(-long / 2, -15, long, 30);
    // A long tear takes a second strip beside the first.
    if (long > 150) c.fillRect(-long / 3, -41, long * 0.8, 28);
    c.fillStyle = "#00000020";
    c.fillRect(-long / 2, 11, long, 4);
    c.restore();
  }
}

// Furthest a baked pleat stands off the skirt's plane, in metres.
export const pleatDepth = 0.016;

// One pleated cloth, and the print that hangs on each side of the ring.
function apron(promotion, faces) {
  // A longer side has more cloth to print on, not larger letters.
  const wide = Math.round(panel.width * skirt.longer);
  const print = (draw, design) =>
    new T.MeshPhongMaterial({
      map: surface(wide, panel.height, (c, w, h) => draw(c, w, h, design)),
      shininess: 10,
      specular: 0x111a2c,
    });
  // A side that is a screen has the promotion's cloth behind it, where nobody sees it.
  const prints = new Map();
  const hung = ({ face, brand }) => {
    const sponsor = face === "cloth" ? brand : null,
      id = sponsor?.id ?? "";
    if (!prints.has(id))
      prints.set(id, sponsor ? print(printSponsor, sponsor) : print(printPromotion, promotion));
    return prints.get(id);
  };
  // Pleats widen below the line of eyelets, keeping the header taut.
  const geometry = new T.PlaneGeometry(skirt.width, skirt.drop, 120, 16);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = uv.getX(i),
      free = 1 - uv.getY(i);
    const fold = 0.52 * Math.cos(x * tau * 24 + free * 0.26) + 0.48 * Math.sin(x * tau * 11 - free * 0.68);
    position.setZ(i, pleatDepth * fold * (0.15 + 0.85 * free));
    position.setY(i, position.getY(i) + 0.011 * free * fold);
  }
  geometry.computeVertexNormals();
  return [geometry, faces.map(hung)];
}

// Clamp each face to an inset box and offset along the curved normal.
// Keep the centremost part of the pad flat for the planted soles.
function cushion() {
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
  return geo;
}
function cover(cloth, accent, design, sponsor) {
  const map = surface(256, 160, (c, w, h) => {
    if (sponsor) return printPadSponsor(c, w, h, sponsor);
    c.fillStyle = cloth;
    c.fillRect(0, 0, w, h);
    hem(c, w, h, 14, accent, 9);
    c.setLineDash([5, 4]);
    hem(c, w, h, 23, "#75869b", 2);
    c.setLineDash([]);
    printPad(c, w, h, design, accent);
  });
  return new T.MeshPhongMaterial({ map, shininess: 24, specular: 0x394255 });
}

function postCover(design, sponsor) {
  const map = surface(2048, 208, (c, w, h) =>
    sponsor ? printPostSponsor(c, w, h, sponsor) : printPost(c, w, h, design),
  );
  map.anisotropy = 4;
  return map;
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
  function piece(geo, colour, x = 0, y = 0, z = 0) {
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

// One steel tube from a plate on the floor to above the top rope, at the corner
// of the ring. The frame is bolted to it under the mat, and a turnbuckle at each
// rope runs in to the pad: an eye on the post, the two bars of the body, and the
// screws at either end that take up the slack.
function post(accent, levels, paint) {
  const { radius, top } = upright,
    // Pads face outwards along +Z here, so the ring is towards -Z.
    inner = pads.out + pads.depth / 2 - upright.out,
    eye = -radius - 0.05;
  return assembly((add) => {
    const collar = (r, height, y, col) => add(new T.CylinderGeometry(r, r, height, 24), col, 0, y, 0);
    const rod = (r, from, to, y, col) =>
      add(new T.CylinderGeometry(r, r, to - from, 10).rotateX(tau / 4), col, 0, y, (from + to) / 2);
    collar(radius, top - floorLevel, (top + floorLevel) / 2, paint);
    collar(radius + 0.016, 0.056, top - 0.006, steel);
    collar(radius + 0.018, 0.025, top - 0.047, accent);
    // The plate it stands on, with its bolts, and the frame's bracket.
    collar(0.13, 0.05, floorLevel + 0.025, steel);
    collar(radius + 0.02, 0.09, floorLevel + 0.09, paint);
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4;
      add(
        new T.CylinderGeometry(0.014, 0.014, 0.02, 6),
        paint,
        0.107 * Math.sin(a),
        floorLevel + 0.06,
        0.107 * Math.cos(a),
      );
    }
    collar(radius + 0.014, 0.11, -0.2, steel);
    for (const y of levels) {
      collar(radius + 0.015, 0.1, y, steel);
      collar(radius + 0.018, 0.05, y, navy);
      add(new T.BoxGeometry(0.05, 0.062, 0.07), paint, 0, y, -radius - 0.02);
      add(new T.TorusGeometry(0.024, 0.009, 6, 14).rotateY(tau / 4), steel, 0, y, eye - 0.012);
      rod(0.0085, inner - 0.02, eye - 0.02, y, steel);
      const from = inner + 0.03,
        to = eye - 0.05;
      for (const d of [-1, 1])
        add(new T.BoxGeometry(0.009, 0.013, to - from), steel, 0.021 * d, y, (from + to) / 2);
      for (const z of [from, to]) add(new T.BoxGeometry(0.056, 0.024, 0.022), enamel, 0, y, z);
    }
  });
}

// Two sets of steps, square to the ring: the top one flat against the skirt
// and the outside edge just clear of the corner post. One set is on the ramp's
// side for whoever has just walked in, the other at the corner across the
// ring, on the timekeeper's side. Neither is where a fight spills out.
export const flight = { deep: 0.805, wide: 0.94 };
export function stairSpots() {
  const out = matting.inner + 0.01 + flight.deep,
    along = canvasWidth / 2 - 0.15 - flight.wide / 2;
  return [
    [(-3 * tau) / 8, 1],
    [(3 * tau) / 8, -1],
  ].map(([side, d]) => {
    const u = Math.sin(side),
      v = Math.cos(side);
    return { x: u * out + v * along * d, z: v * out - u * along * d, a: side + tau / 4 };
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
// The floor inside the barricade, cut to its shape, in the room's finish:
// painted concrete, a maple court, parquet, dark stage boards or mown turf. The dark
// square under the ring is the same in every room.
export const floorStyles = ["concrete", "court", "parquet", "boards", "turf"];
function floor(style = "concrete", accent = "#d4af37", shape = barricade("circle"), wall = usualWall) {
  // The paint covers a square just wide enough for the shape.
  const edge = around(shape, wall - 0.02, 0.25);
  const across = 2 * Math.max(...edge.map(({ x, z }) => Math.max(Math.abs(x), Math.abs(z))));
  const map = surface(1024, 1024, (c, w, h) => {
    let seed = 7;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const metre = w / across;
    // The barricade's own shape painted smaller, about this far in from it.
    const line = (inset) => {
      const scale = metre * (1 - inset / wall);
      around(shape, wall, 0.1).forEach(({ x, z }, i) =>
        c[i ? "lineTo" : "moveTo"](w / 2 + x * scale, h / 2 + z * scale),
      );
      c.closePath();
    };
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
        line(0.73);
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
      line(0.73);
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
    const radius = (2.71 + ring.grow) * metre;
    c.fillStyle = navy;
    c.shadowColor = "#01040c";
    c.shadowBlur = 31;
    c.fillRect(-radius, -radius, radius * 2, radius * 2);
  });
  const material = new T.MeshLambertMaterial({ map });
  material.userData.style = style;
  const plate = new T.ShapeGeometry(new T.Shape(edge.map(({ x, z }) => new T.Vector2(x, -z))));
  const { position, uv } = plate.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / across, 0.5 + position.getY(i) / across);
  return [plate.rotateX(-tau / 4), material];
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
  const edge = [];
  for (let i = 0; i < 4; i++) {
    const corner = [i === 0 || i === 3 ? half : -half, i < 2 ? half : -half];
    const start = (i * tau) / 4;
    for (let k = 0; k <= 8; k++) {
      const a = start + (k / 8) * (tau / 4);
      edge.push([corner[0], corner[1], Math.cos(a), Math.sin(a)]);
    }
  }
  return swept(edge);
}
const eightLip = () =>
  swept(
    Array.from({ length: 40 }, (_, n) => {
      const at = (Math.floor(n / 5) * tau) / 8,
        a = at + (((n % 5) / 4 - 0.5) * tau) / 8;
      return [cage.deck * Math.cos(at), cage.deck * Math.sin(at), Math.cos(a), Math.sin(a)];
    }),
  );
function swept(edge) {
  const positions = [],
    indices = [];
  for (const [x, z, nx, nz] of edge)
    for (const [out, y] of lipProfile) positions.push(x + nx * out, y, z + nz * out);
  const n = lipProfile.length;
  for (let s = 0; s < edge.length; s++) {
    const a = s * n,
      b = ((s + 1) % edge.length) * n;
    for (let k = 0; k < n - 1; k++) indices.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return [geometry, new T.MeshPhongMaterial({ color: 0x14213a, shininess: 16, specular: 0x1b2638 })];
}

// Ringside mats in metres: from just outside the skirt's widest swing to
// beyond the stairs, four panels a side and a square at each corner. The
// ramp stops short of them.
export const matting = {
  get inner() {
    return 2.79 + ring.grow;
  },
  get outer() {
    return 4.11 + ring.grow;
  },
  thick: 0.025,
  seam: 0.008,
  floor: floorLevel,
};
export function matLayout() {
  const { inner, outer } = matting;
  const panels = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4 + tau / 8,
      u = Math.sin(a),
      v = Math.cos(a);
    // Out from the ring along this side's normal, then along the side.
    const at = (out, along) => [u * out + v * along, v * out - u * along];
    const spans = [0, 1, 2, 3].map((k) => [-inner + (k * inner) / 2, -inner + ((k + 1) * inner) / 2]);
    spans.push([inner, outer]);
    for (const [from, to] of spans) {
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

function mats(tint, bare = false) {
  const { thick, seam, floor: ground } = matting;
  const map = surface(512, 512, (c, w, h) => {
    c.fillStyle = tint;
    c.fillRect(0, 0, w, h);
    let seed = 11;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = next() < 0.5 ? blend(tint, "#05070d", 0.22) : blend(tint, "#6f7f9b", 0.12);
      c.fillRect(next() * w, next() * h, 2, 2);
    }
    if (bare) {
      // A slab of concrete: stains, a crack or two and a chipped edge.
      for (let i = 0; i < 26; i++) {
        const at = [next() * w, next() * h],
          size = 30 + 90 * next(),
          stain = c.createRadialGradient(...at, 0, ...at, size);
        const colour = next() < 0.6 ? "#3d3a35" : "#b3aea4";
        stain.addColorStop(0, colour + "48");
        stain.addColorStop(1, colour + "00");
        c.fillStyle = stain;
        c.fillRect(0, 0, w, h);
      }
      for (let i = 0; i < 3; i++) {
        let [x, y, a] = [next() * w, next() * h, next() * tau];
        c.strokeStyle = "#2b2926b0";
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 24; k++) {
          a += next() - 0.5;
          c.lineTo((x += 11 * Math.cos(a)), (y += 11 * Math.sin(a)));
        }
        c.stroke();
      }
      hem(c, w, h, 2, "#24221f", 5);
      return;
    }
    // Vinyl welt along every edge and a stitched line just inside it.
    hem(c, w, h, 3, "#0d1424", 6);
    c.setLineDash([9, 6]);
    hem(c, w, h, 19, blend(tint, "#8fa0bd", 0.42), 2);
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
  return [geometry, new T.MeshPhongMaterial({ map, shininess: bare ? 2 : 24, specular: 0x1c2436 })];
}

// `electronic` is the equipment this ring has: "led-apron" for screens on its sides
// and "led-posts" for its posts.
export function ringKit(show, levels, electronic = []) {
  useRing(ringSize(show), frameOf(show));
  const accent = show.colour || "#d4af37";
  const style = ringLook(show.arena?.ring, accent, show.second, show.arena);
  const poor = Boolean(denOf(show));
  const each = (colours, make) => {
    const made = new Map(colours.map((colour) => [colour, make(colour)]));
    return colours.map((colour) => made.get(colour));
  };
  const look = lookFor(show),
    wall = wallFor(show),
    shape = barricade(barricadeFor(show), wall);
  const name = show.name.toUpperCase();
  const sponsor = hasArt(show.ringSponsor) ? show.ringSponsor : null;
  const design = { name, accent, second: show.second, brand: brandOf(show) };
  const faces = partFaces("ring", show, electronic.includes("led-apron")),
    posts = partFaces("posts", show, electronic.includes("led-posts"));
  // What else has been sold, by its place at ringside.
  const sold = Object.fromEntries(Object.entries(show.sponsors ?? {}).filter(([, one]) => hasArt(one)));
  const mat = matShape(),
    plan = matPlan(mat, sold, show.arena?.spots),
    logo = show.arena?.logo === true && !plan.middle;
  const brands = Object.fromEntries(Object.entries(plan).map(([spot, deal]) => [spot, sold[deal]]));
  return {
    mat: deck(style, design, logo, mat, brands, poor),
    // Who is where on it.
    spots: Object.entries(plan).map(([spot, deal]) => `${spot}:${sold[deal].id}`),
    // The cloth, its edge and whether the logo is on it.
    look: [style.mat, style.edge, ...(logo ? ["logo"] : [])],
    weave: style.weave,
    // Boards are nailed over the sides of a ring without ropes.
    apron: ring.frame === "ropes" ? apron(design, faces) : null,
    faces: ring.frame === "ropes" ? faces : [],
    cage: { pads: style.pads, trim: style.trim ?? accent },
    sponsor: sponsor?.id || "",
    // Each post, in the ring's own order. The smallest companies leave the steel bare
    // where they haven't sold it, and `cover` is null for that.
    posts,
    cover: ({ brand }) => (design.brand.level === "local" && !brand ? null : postCover(design, brand)),
    pad: cushion(),
    // From the lowest rope up.
    pads: each(style.pads, (cloth) => cover(cloth, style.stitch(cloth), design, sold.pads)),
    ropes: each(style.ropes, cable),
    post: post(style.band, levels, style.post),
    stairs: stairs(style.band),
    // An underground place has its own bare floor all the way to the walls.
    floor: poor ? null : floor(look.floor, accent, shape, wall),
    lip: ring.frame === "cage" ? eightLip() : lip(canvasWidth / 2),
    // A dark shade of the show's colour. Navy goes with the house gold. Nobody
    // pads the floor of an underground place: slabs of concrete lie there instead.
    mats: poor
      ? mats("#7d7a73", true)
      : mats(show.colour && show.second ? blend("#12161f", accent, 0.2) : "#1a2846"),
  };
}
