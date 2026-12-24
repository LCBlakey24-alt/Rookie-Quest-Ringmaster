// What stands round the canvas in the underground rings: boards nailed over the
// sides of the platform where a real ring has its printed apron, and round the
// octagon a home-built cage, with its padded posts, chain link and two gates.
import * as T from "../vendor/three/three.module.min.js";
import { matting } from "./ringside-ring.mjs";
import { surface } from "./ringside-venue.mjs";
import { cage, floorLevel, octagon } from "./ring-plan.mjs";
import { brandOf } from "./show-brands.mjs";

const tau = 2 * Math.PI;
const eighth = tau / 8;

function dice(seed) {
  let n = seed;
  return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
}

// ---- Boards ------------------------------------------------------------------------
// Old planks on edge, no two alike. On some of them the league has sprayed its
// initials through a stencil.
function boarding(show, metres, seed) {
  const brand = brandOf(show);
  const wide = Math.round(256 * metres);
  return surface(wide, 256, (c, w, h) => {
    const next = dice(seed);
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const y = (r * h) / rows;
      for (let x = -next() * 300; x < w; ) {
        const long = 280 + 420 * next(),
          v = 0.62 + 0.42 * next(),
          grey = next();
        c.fillStyle = `rgb(${(112 + 14 * grey) * v},${(94 + 22 * grey) * v},${(74 + 30 * grey) * v})`;
        c.fillRect(x, y, long, h / rows);
        // The grain, then the gap at the end and the nails that hold it.
        for (let i = 0; i < 26; i++) {
          c.fillStyle = next() < 0.6 ? "#1d150e38" : "#d8c4a222";
          c.fillRect(x + next() * long, y + next() * (h / rows), 40 + 170 * next(), 1 + next());
        }
        c.fillStyle = "#0c0907";
        c.fillRect(x + long - 3, y, 3, h / rows);
        for (const at of [12, long - 16])
          for (const down of [0.26, 0.74]) {
            c.fillStyle = "#2a1c13";
            c.beginPath();
            c.arc(x + at, y + (down * h) / rows, 2.6, 0, tau);
            c.fill();
          }
        x += long;
      }
      c.fillStyle = "#080605";
      c.fillRect(0, y - 2, w, 4);
    }
    // The initials, with the paint gone thin.
    const layer = c.canvas.ownerDocument.createElement("canvas");
    layer.width = w;
    layer.height = h;
    const p = layer.getContext("2d");
    let size = 176;
    p.font = brand.font(size);
    size = Math.min(size, (size * w * 0.7) / Math.max(1, p.measureText(brand.short).width));
    p.font = brand.font(size);
    p.textAlign = "center";
    p.textBaseline = "middle";
    p.fillStyle = show.colour || "#d8d2c4";
    p.fillText(brand.short, w / 2, h / 2 + size * 0.04);
    p.globalCompositeOperation = "destination-out";
    for (let i = 0; i < w * 1.4; i++) {
      p.globalAlpha = 0.2 + 0.6 * next();
      p.beginPath();
      p.arc(next() * w, next() * h, 0.8 + 3.4 * next() ** 3, 0, tau);
      p.fill();
    }
    c.globalAlpha = 0.82;
    c.drawImage(layer, 0, 0);
    c.globalAlpha = 1;
    // Splashes from the floor, and shade under the edge of the canvas.
    const dirt = c.createLinearGradient(0, 0, 0, h);
    dirt.addColorStop(0, "#050403b0");
    dirt.addColorStop(0.22, "#05040300");
    dirt.addColorStop(0.7, "#14100c00");
    dirt.addColorStop(1, "#14100cb8");
    c.fillStyle = dirt;
    c.fillRect(0, 0, w, h);
  });
}
// The same calls as the cloth apron, for something that never moves.
export function boardedSides(show, add, sides) {
  const corner = sides === 8 ? cage.deck : matting.inner * Math.SQRT2 - 0.18;
  const turn = tau / sides,
    out = corner * Math.cos(turn / 2),
    width = 2 * corner * Math.sin(turn / 2),
    top = -0.07,
    high = top - floorLevel;
  const maps = [3, 17].map((seed) => boarding(show, width, seed));
  const boards = maps.map((map) => new T.MeshPhongMaterial({ map, shininess: 4, specular: 0x14110d }));
  const iron = new T.MeshPhongMaterial({ color: 0x3a302a, shininess: 18, specular: 0x3c332c });
  for (let i = 0; i < sides; i++) {
    const a = (i + 0.5) * turn,
      u = Math.sin(a),
      v = Math.cos(a);
    add(new T.PlaneGeometry(width, high), boards[i % 2], u * out, top - high / 2, v * out, a);
    // Angle iron down each corner.
    const b = i * turn;
    add(
      new T.CylinderGeometry(0.035, 0.035, high, 6),
      iron,
      Math.sin(b) * corner,
      top - high / 2,
      Math.cos(b) * corner,
      b,
    );
  }
  return { sides: [], hide() {}, update() {} };
}

// ---- The cage -----------------------------------------------------------------------
// Rusty chain link: the wires are drawn with their dark side, thick enough to
// read from the hard camera and thin enough to see the fight through.
function link(width, height) {
  const map = surface(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (const [colour, thick, shift] of [
      ["#120d0a", 11, 2],
      ["#8f7f72", 6, 0],
    ]) {
      c.strokeStyle = colour;
      c.lineWidth = thick;
      for (const at of [-w, 0, w]) {
        c.beginPath();
        c.moveTo(at + shift, 0);
        c.lineTo(at + w + shift, h);
        c.moveTo(at + w + shift, 0);
        c.lineTo(at + shift, h);
        c.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(Math.round(width / 0.085), Math.round(height / 0.085));
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0.8,
    side: T.DoubleSide,
    depthWrite: false,
  });
}

// `stand(i, mesh)` lets a post fade as one piece, and `wall(material)` does the
// same for the wire in front of somebody. Heights are from the canvas.
export function cageWalls({ add, stand, wall, pads, trim }) {
  const { post: out, radius, top, cap } = cage;
  const half = eighth / 2,
    apart = out * Math.cos(half),
    width = 2 * out * Math.sin(half) - 1.5 * radius;
  const vinyl = (colour) => new T.MeshPhongMaterial({ color: colour, shininess: 34, specular: 0x2c2c2c });
  const rust = new T.MeshPhongMaterial({ color: 0x57402f, shininess: 14, specular: 0x2e241c });
  const bar = (length, thick) => new T.CylinderGeometry(thick, thick, length, 10).rotateZ(tau / 4);
  const wire = wall(link(width, top)),
    rail = wall(rust),
    roll = wall(vinyl(pads[1]));
  const columns = [];
  for (let i = 0; i < 8; i++) {
    const a = i * eighth,
      u = Math.sin(a),
      v = Math.cos(a);
    // Foam round a scaffold pole, taped twice, with a flat cap to stand on.
    const cover = vinyl(pads[i % 2 ? 0 : 2]);
    const column = add(
      new T.CylinderGeometry(radius, radius, cap - 0.03, 22),
      cover,
      u * out,
      cap / 2 - 0.015,
      v * out,
      a,
    );
    columns.push(column);
    stand(i, column);
    for (const y of [0.56, 1.24])
      stand(
        i,
        add(
          new T.CylinderGeometry(radius + 0.004, radius + 0.004, 0.05, 22, 1, true),
          vinyl(trim),
          u * out,
          y,
          v * out,
          a,
        ),
      );
    stand(
      i,
      add(
        new T.CylinderGeometry(radius + 0.015, radius + 0.015, 0.06, 22),
        cover,
        u * out,
        cap - 0.03,
        v * out,
        a,
      ),
    );

    const b = a + half,
      x = Math.sin(b) * apart,
      z = Math.cos(b) * apart;
    const face = (geometry, material, y, push = 0) =>
      add(geometry, material, x + Math.sin(b) * push, y, z + Math.cos(b) * push, b);
    face(new T.PlaneGeometry(width, top - 0.05), wire, top / 2);
    // A padded roll along the top, two scaffold tubes outside the wire that
    // somebody can get a boot on, and foam along the bottom.
    face(bar(width, 0.058), roll, top);
    for (const y of [0.58, 1.15]) face(bar(width, 0.024), rail, y);
    face(new T.BoxGeometry(width, 0.13, 0.07), roll, 0.065);
    if (i !== gates[0] && i !== gates[1]) continue;
    // A gate is the same wire in a frame of its own, with a bolt across it.
    const high = 1.62;
    for (const d of [-1, 1]) {
      const post = new T.CylinderGeometry(0.021, 0.021, high, 8);
      post.translate(d * 0.46, 0, 0);
      face(post, rail, 0.13 + high / 2, 0.05);
    }
    for (const y of [0.16, 0.13 + high]) face(bar(0.94, 0.021), rail, y, 0.05);
    const bolt = new T.BoxGeometry(0.24, 0.05, 0.03);
    bolt.translate(0.46, 0, 0);
    face(bolt, rail, 0.98, 0.085);
  }
  return columns;
}
// Which of the eight panels open: the one the ramp comes down to, and the one
// across from it. Numbered from the post before them.
export const gates = [4, 0];
// Steps up to each gate, square to it. `deep` is from the foot of the flight to
// the top step's back.
export const gateSteps = (deep) =>
  gates.map((i) => {
    const heading = (i + 0.5) * eighth,
      out = octagon(heading, cage.deck) + 0.04 + deep;
    return { x: Math.sin(heading) * out, z: Math.cos(heading) * out, a: heading + tau / 4 };
  });
