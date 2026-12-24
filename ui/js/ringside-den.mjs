// The underground halls, built from the numbers in den-plan.mjs: bare walls, a
// concrete floor, a ramp out of a doorway, rusty fence round everything and the
// crowd up against it. No stage, screens or truss, because nobody here can pay
// for one. It answers to the same calls as venue() in ringside-venue.mjs.
//
// Nothing here moves but the crowd and the glow of the lamps, so the light of
// the bare bulbs is worked out once, for every corner of every piece, and kept in
// its colour. All that shares a material is one mesh.
import * as T from "../vendor/three/three.module.min.js";
import { bellTable, bays, chords, crossing, openings, slice, timekeeper, around } from "./hall-plan.mjs";
import { place as beside } from "./hall-desks.mjs";
import { chair } from "./hall-plan.mjs";
import { crowd, denTier, dens, fence, standingRoom } from "./den-plan.mjs";
import { spectators, staff, standers } from "./ringside-crowd.mjs";
import { ramp } from "./ringside-footwork.mjs";
import { brandOf } from "./show-brands.mjs";
import { matchGraphics } from "./match-graphics.mjs";
import { halos, surface } from "./ringside-venue.mjs";

const tau = Math.PI * 2;
const ground = -1.03;
const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

// ---- What things are made of -------------------------------------------------
// Each is one square of cloth, brick or concrete that repeats every so many
// metres. All of it is drawn here.
function dice(seed) {
  let n = seed;
  return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
}
// Soft patches that carry on over the edge of the square.
function patches(c, w, h, next, count, size, colours) {
  for (let i = 0; i < count; i++) {
    const x = next() * w,
      y = next() * h,
      r = size * (0.4 + next());
    const colour = colours[Math.floor(next() * colours.length)];
    for (const dx of [-w, 0, w])
      for (const dy of [-h, 0, h]) {
        if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue;
        const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, colour);
        g.addColorStop(1, colour.slice(0, 7) + "00");
        c.fillStyle = g;
        c.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
  }
}
function crack(c, w, h, next, colour, width) {
  let x = next() * w,
    y = next() * h,
    a = next() * tau;
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 0; i < 26; i++) {
    a += (next() - 0.5) * 1.1;
    x += Math.cos(a) * 11;
    y += Math.sin(a) * 11;
    c.lineTo(x, y);
  }
  c.stroke();
}
const grain = (c, w, h, next, many, dark, light) => {
  for (let i = 0; i < many; i++) {
    c.fillStyle = next() < 0.5 ? dark : light;
    c.fillRect(next() * w, next() * h, 1.6, 1.6);
  }
};
const cloths = {
  concrete: {
    every: 4,
    draw(c, w, h, next) {
      c.fillStyle = "#8b8882";
      c.fillRect(0, 0, w, h);
      patches(c, w, h, next, 46, 120, ["#6f6c6630", "#a5a29b30", "#5c595430", "#7d776a34"]);
      patches(c, w, h, next, 9, 60, ["#3b383466", "#46402f55"]);
      grain(c, w, h, next, 5200, "#54524e55", "#b7b4ad4a");
      for (let i = 0; i < 5; i++) crack(c, w, h, next, "#3c3a3799", 1.4);
    },
  },
  // Poured against boards, with the holes of the ties.
  wall: {
    every: 4,
    draw(c, w, h, next) {
      cloths.concrete.draw(c, w, h, next);
      for (let y = 0; y < h; y += h / 4) {
        c.fillStyle = "#43413d70";
        c.fillRect(0, y, w, 3);
        for (let x = w / 8; x < w; x += w / 4) {
          c.beginPath();
          c.arc(x, y + h / 8, 4.5, 0, tau);
          c.fillStyle = "#35332f";
          c.fill();
        }
      }
      for (let i = 0; i < 12; i++) {
        const x = next() * w,
          g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#3a342a48");
        g.addColorStop(0.4 + 0.5 * next(), "#3a342a00");
        c.fillStyle = g;
        c.fillRect(x, 0, 8 + 26 * next(), h);
      }
    },
  },
  brick: {
    every: 2.4,
    draw(c, w, h, next) {
      c.fillStyle = "#4b4238";
      c.fillRect(0, 0, w, h);
      const rows = 32,
        across = 10;
      for (let r = 0; r < rows; r++)
        for (let k = -1; k < across; k++) {
          // The one over the edge is the same as the first.
          const tone = dice(1 + r * 97 + ((k + across) % across) * 7919);
          tone();
          const v = 0.72 + 0.42 * tone(),
            soot = tone() < 0.12 ? 0.55 : 1;
          c.fillStyle = `rgb(${118 * v * soot},${74 * v * soot},${60 * v * soot})`;
          c.fillRect(
            ((k + (r % 2) / 2) * w) / across + 1.4,
            (r * h) / rows + 1.4,
            w / across - 2.8,
            h / rows - 2.8,
          );
        }
      patches(c, w, h, next, 16, 90, ["#1c171436", "#c9bfae22"]);
      grain(c, w, h, next, 2600, "#1e191655", "#d3bfa72c");
    },
  },
  planks: {
    every: 2.4,
    draw(c, w, h, next) {
      const across = 12;
      for (let k = 0; k < across; k++) {
        const v = 0.72 + 0.4 * next(),
          x = (k * w) / across;
        c.fillStyle = `rgb(${128 * v},${98 * v},${68 * v})`;
        c.fillRect(x, 0, w / across, h);
        for (let i = 0; i < 9; i++) {
          c.fillStyle = next() < 0.6 ? "#3b2a1a3c" : "#d2b18c26";
          c.fillRect(x + (next() * w) / across, 0, 0.8 + next(), h);
        }
        if (next() < 0.7) {
          c.beginPath();
          c.ellipse(x + (0.2 + 0.6 * next()) * (w / across), next() * h, 3.2, 6, 0, 0, tau);
          c.fillStyle = "#36241580";
          c.fill();
        }
        c.fillStyle = "#17100ad0";
        c.fillRect(x, 0, 2.6, h);
        const joint = next() * h;
        c.fillRect(x, joint, w / across, 2.2);
      }
    },
  },
  // Corrugated iron, more rust than paint.
  iron: {
    every: 2.2,
    draw(c, w, h, next) {
      c.fillStyle = "#8c8f8d";
      c.fillRect(0, 0, w, h);
      patches(c, w, h, next, 34, 90, ["#7a4a2a80", "#8f562c70", "#5b3a2680", "#a3a5a240"]);
      patches(c, w, h, next, 60, 18, ["#5a3018a0", "#8a4d2690"]);
      const waves = 28;
      for (let k = 0; k < waves; k++) {
        const g = c.createLinearGradient((k * w) / waves, 0, ((k + 1) * w) / waves, 0);
        g.addColorStop(0, "#00000078");
        g.addColorStop(0.45, "#ffffff2e");
        g.addColorStop(0.7, "#00000010");
        g.addColorStop(1, "#00000078");
        c.fillStyle = g;
        c.fillRect((k * w) / waves, 0, w / waves + 0.6, h);
      }
      c.fillStyle = "#1a14108c";
      c.fillRect(0, 0, w, 3);
    },
  },
  // The side of a container, which takes any colour.
  ribs: {
    every: 1.2,
    draw(c, w, h, next) {
      c.fillStyle = "#c9c9c9";
      c.fillRect(0, 0, w, h);
      const waves = 4;
      for (let k = 0; k < waves; k++) {
        const x = (k * w) / waves,
          one = w / waves;
        c.fillStyle = "#00000062";
        c.fillRect(x, 0, one * 0.1, h);
        c.fillStyle = "#00000034";
        c.fillRect(x + one * 0.1, 0, one * 0.34, h);
        c.fillStyle = "#ffffff34";
        c.fillRect(x + one * 0.44, 0, one * 0.1, h);
      }
      patches(c, w, h, next, 9, 50, ["#4a2c1a70", "#6d402466", "#00000030"]);
    },
  },
  plate: {
    every: 2.4,
    draw(c, w, h, next) {
      c.fillStyle = "#6e6a66";
      c.fillRect(0, 0, w, h);
      patches(c, w, h, next, 30, 90, ["#6b402560", "#4a464370", "#8a868040"]);
      for (let y = 0; y < h; y += h / 2)
        for (let x = 0; x < w; x += w / 2) {
          c.strokeStyle = "#221e1bd0";
          c.lineWidth = 3;
          c.strokeRect(x + 1, y + 1, w / 2, h / 2);
          for (let i = 0; i < 10; i++)
            for (const [px, py] of [
              [x + 14, y + 14 + (i * (h / 2 - 28)) / 9],
              [x + 14 + (i * (w / 2 - 28)) / 9, y + 14],
            ]) {
              c.fillStyle = "#2a2623";
              c.fillRect(px - 2, py - 1, 5, 5);
              c.fillStyle = "#a39d96";
              c.fillRect(px - 2, py - 2, 3, 3);
            }
        }
    },
  },
  tiles: {
    every: 1.2,
    draw(c, w, h, next) {
      c.fillStyle = "#5f6b69";
      c.fillRect(0, 0, w, h);
      const many = 8;
      for (let r = 0; r < many; r++)
        for (let k = 0; k < many; k++) {
          const v = 0.86 + 0.16 * next(),
            lost = next() < 0.05;
          c.fillStyle = lost ? "#7d7a70" : `rgb(${188 * v},${214 * v},${214 * v})`;
          c.fillRect((k * w) / many + 1.6, (r * h) / many + 1.6, w / many - 3.2, h / many - 3.2);
          if (!lost) {
            c.fillStyle = "#ffffff2e";
            c.fillRect((k * w) / many + 5, (r * h) / many + 5, w / many - 22, 4);
          }
        }
      patches(c, w, h, next, 9, 90, ["#4a4a322e", "#2c332a30"]);
    },
  },
  straw: {
    every: 1,
    draw(c, w, h, next) {
      c.fillStyle = "#a5833f";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        c.strokeStyle = ["#6f5320a0", "#d9b766a0", "#c39b4aa0", "#4f3a1690"][Math.floor(next() * 4)];
        c.lineWidth = 1.5;
        const x = next() * w,
          y = next() * h,
          a = (next() - 0.5) * 0.9,
          l = 12 + 22 * next();
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
    },
  },
  // Painted steel, rubber, timber in small pieces: plain, with some dirt on it.
  plain: {
    every: 1.6,
    draw(c, w, h, next) {
      c.fillStyle = "#e6e4e0";
      c.fillRect(0, 0, w, h);
      patches(c, w, h, next, 26, 70, ["#5a4a3a30", "#ffffff40", "#2c2a2830"]);
      grain(c, w, h, next, 1800, "#4a403840", "#ffffff40");
    },
  },
  // Yellow and black, long worn.
  hazard: {
    every: 0.6,
    draw(c, w, h, next) {
      c.fillStyle = "#c79a24";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#1d1b18";
      for (const x of [-w, -w / 2, 0, w / 2, w]) {
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x + w / 4, h);
        c.lineTo(x + w / 4 + h, 0);
        c.lineTo(x + h, 0);
        c.fill();
      }
      patches(c, w, h, next, 24, 40, ["#6b675f70", "#3a332a60"]);
    },
  },
};

// ---- Putting pieces together --------------------------------------------------
// `lamps` light every corner of what is added. Pieces are cut into cells no
// larger than `cell`, so a pool of light under a bulb has somewhere to show.
function yardstick({ lamps, tone, level }) {
  const lots = new Map();
  const n = new T.Vector3(),
    to = new T.Vector3(),
    at = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3();
  function light(point, normal, out) {
    let sum = level;
    for (const [x, y, z, strength] of lamps) {
      to.set(x, y, z).sub(point);
      const far = to.length();
      const face = Math.max(0, to.dot(normal) / far) * 0.85 + 0.15;
      sum += (strength * face * 1.5) / (1 + (far / 4.6) ** 2);
    }
    // It is darker down where the wall meets the floor.
    if (Math.abs(normal.y) < 0.5) sum *= 0.62 + 0.38 * clamp((point.y - ground) / 0.8);
    // Bright spots level off, or a pale floor under a bulb would burn out.
    out.setRGB(...tone).multiplyScalar(1.12 * (1 - Math.exp(-0.95 * sum)));
    return out;
  }
  const lot = (name) => {
    if (!lots.has(name)) lots.set(name, { position: [], uv: [], color: [], index: [] });
    return lots.get(name);
  };
  const paint = new T.Color(),
    glow = new T.Color();
  // Four corners as somebody facing it sees them: bottom left, bottom right,
  // top right, top left. `every` is the size of the cloth, where it is not the usual.
  function quad(
    name,
    [a, b, c, d],
    tint = 0xffffff,
    { cell = 1.3, shade = 1, every = cloths[name]?.every ?? 1, shift = 0, fit = false } = {},
  ) {
    const { position, uv, color, index } = lot(name);
    side.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    up.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const wide = side.length(),
      tall = up.length();
    n.crossVectors(side, up).normalize();
    const across = Math.max(1, Math.ceil(wide / cell)),
      high = Math.max(1, Math.ceil(tall / cell)),
      from = position.length / 3;
    paint.set(tint);
    for (let j = 0; j <= high; j++)
      for (let i = 0; i <= across; i++) {
        const u = i / across,
          v = j / high;
        const p = [0, 1, 2].map(
          (k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v,
        );
        at.set(...p);
        light(at, n, glow).multiply(paint).multiplyScalar(shade);
        position.push(...p);
        uv.push(fit ? u : (u * wide) / every + shift, fit ? v : (v * tall) / every + shift);
        color.push(glow.r, glow.g, glow.b);
      }
    for (let j = 0; j < high; j++)
      for (let i = 0; i < across; i++) {
        const k = from + j * (across + 1) + i;
        index.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
      }
  }
  // A box by its middle. `faces` leaves out sides that nobody can see.
  const turn = new T.Euler(),
    q = new T.Quaternion();
  function box(
    name,
    x,
    y,
    z,
    w,
    h,
    d,
    { yaw = 0, pitch = 0, roll = 0, tint = 0xffffff, cell = 1.6, shade = 1, faces = "xXyYzZ" } = {},
  ) {
    q.setFromEuler(turn.set(pitch, yaw, roll, "YXZ"));
    const spot = (i, j, k) => {
      at.set((i * w) / 2, (j * h) / 2, (k * d) / 2).applyQuaternion(q);
      return [x + at.x, y + at.y, z + at.z];
    };
    const sides = {
      Z: [
        [-1, -1, 1],
        [1, -1, 1],
        [1, 1, 1],
        [-1, 1, 1],
      ],
      z: [
        [1, -1, -1],
        [-1, -1, -1],
        [-1, 1, -1],
        [1, 1, -1],
      ],
      X: [
        [1, -1, 1],
        [1, -1, -1],
        [1, 1, -1],
        [1, 1, 1],
      ],
      x: [
        [-1, -1, -1],
        [-1, -1, 1],
        [-1, 1, 1],
        [-1, 1, -1],
      ],
      Y: [
        [-1, 1, 1],
        [1, 1, 1],
        [1, 1, -1],
        [-1, 1, -1],
      ],
      y: [
        [-1, -1, -1],
        [1, -1, -1],
        [1, -1, 1],
        [-1, -1, 1],
      ],
    };
    for (const face of faces)
      quad(
        name,
        sides[face].map((s) => spot(...s)),
        tint,
        { cell, shade, shift: 0.37 * (x + z) },
      );
  }
  // A round bar from one place to another.
  function bar(name, a, b, r, tint = 0xffffff, { sides = 6, shade = 1, cell = 2.5 } = {}) {
    const along = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const one = new T.Vector3(0, 1, 0);
    if (Math.abs(along.y) > 0.9) one.set(1, 0, 0);
    const u = new T.Vector3().crossVectors(along, one).normalize(),
      v = new T.Vector3().crossVectors(along, u);
    const rim = (from, i) => {
      const t = (i / sides) * tau;
      return [0, 1, 2].map(
        (k) => from[k] + r * (Math.cos(t) * u.getComponent(k) + Math.sin(t) * v.getComponent(k)),
      );
    };
    for (let i = 0; i < sides; i++)
      quad(name, [rim(a, i), rim(a, i + 1), rim(b, i + 1), rim(b, i)], tint, { cell, shade });
  }
  function drum(name, x, y, z, r, h, tint, sides = 14) {
    bar(name, [x, y, z], [x, y + h, z], r, tint, { sides, cell: 0.6 });
    for (let i = 0; i < sides; i++) {
      const [p, s] = [i, i + 1].map((k) => (k / sides) * tau);
      const top = [x, y + h, z];
      quad(
        name,
        [
          [x + r * Math.sin(p), y + h, z + r * Math.cos(p)],
          [x + r * Math.sin(s), y + h, z + r * Math.cos(s)],
          top,
          top,
        ],
        tint,
        { shade: 0.8 },
      );
    }
  }
  function finish(scene, extra = {}) {
    for (const [name, { position, uv, color, index }] of lots) {
      let options = extra[name];
      if (!options) {
        const { draw } = cloths[name];
        const map = surface(512, 512, (c, w, h) => draw(c, w, h, dice(11 + name.length * 7)));
        map.wrapS = map.wrapT = T.RepeatWrapping;
        map.anisotropy = 4;
        options = { map };
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
      g.setIndex(index);
      const built = new T.Mesh(
        g,
        options.isMaterial ? options : new T.MeshBasicMaterial({ vertexColors: true, ...options }),
      );
      built.name = "Underground " + name;
      scene.add(built);
    }
  }
  return { quad, box, bar, drum, finish };
}

// ---- The fence ------------------------------------------------------------------
// Rusty wire on posts, with old boards along the bottom. It goes all the way
// round the ring and up both sides of the ramp.
const rusty = [0x7a5038, 0x5f4030, 0x86634a, 0x5a4a40];
function caging({ quad, box, bar }, { shape, wall, pitch }, boards) {
  const inner = wall + 0.1,
    wire = wall + fence.behind,
    top = ground + fence.top;
  const clear = (x, z) => z > 0 || Math.abs(x) > fence.lane;
  const panels = (distance) => {
    const out = [];
    for (const bay of bays(shape, { wide: 2.1 }))
      for (const [a, b] of openings(bay, distance, clear))
        out.push(...chords(slice(bay, a, b), distance, tau / 24));
    return out;
  };
  // What a wrestler is thrown against: planks, plate or iron on a frame, with a
  // tube along the top.
  panels(inner).forEach(({ x, z, angle, width }, i) => {
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const tint = rusty[i % 4];
    box(boards, x, ground + fence.boards / 2 - 0.03, z, width - 0.02, fence.boards - 0.1, 0.1, {
      yaw: angle,
      tint: boards === "planks" ? 0xb9a890 : 0xffffff,
      cell: 0.7,
    });
    const end = (d) => [x + c * d * (width / 2), ground + fence.boards - 0.045, z - s * d * (width / 2)];
    bar("plain", end(-1), end(1), 0.034, tint, { sides: 8 });
    for (const d of [-0.46, 0.46])
      box(
        "plain",
        x + c * d * width - s * 0.07,
        ground + 0.45,
        z - s * d * width - c * 0.07,
        0.06,
        0.86,
        0.03,
        {
          yaw: angle,
          tint,
        },
      );
  });
  const upright = (x, z, foot, head, i) => {
    bar("plain", [x, foot, z], [x, head, z], 0.031, rusty[i % 4], { sides: 7, cell: 1 });
  };
  const rail = (a, b, i) => bar("plain", a, b, 0.022, rusty[i % 4], { sides: 6 });
  panels(wire).forEach(({ x, z, angle, width }, i) => {
    const [s, c] = [Math.sin(angle), Math.cos(angle)];
    const end = (d, y) => [x + c * d * (width / 2), y, z - s * d * (width / 2)];
    // Seen from the ring its left end is the far one along the panel.
    quad("wire", [end(1, ground), end(-1, ground), end(-1, top), end(1, top)], 0xffffff, {
      cell: 1.1,
      every: 0.2,
    });
    upright(...[0, 2].map((k) => end(-1, 0)[k]), ground, top + 0.06, i);
    rail(end(-1, top), end(1, top), i + 1);
    rail(end(-1, ground + 1.45), end(1, ground + 1.45), i + 2);
  });
  // Up beside the ramp, following its slope.
  const front = crossing(shape, inner, fence.lane),
    slope = Math.tan(pitch);
  const from = -front,
    to = fence.back;
  const rise = (z) => Math.max(0, ramp.top - ground - (z - ramp.edge) * slope) * 0.72;
  const many = Math.round((from - to) / 1.75);
  for (const d of [-1, 1]) {
    const x = d * (fence.lane + 0.02);
    for (let i = 0; i <= many; i++) {
      const z = from + ((to - from) * i) / many;
      upright(x, z, ground, top + rise(z) + 0.06, i + d + 1);
      if (i === many) continue;
      const on = from + ((to - from) * (i + 1)) / many;
      const [a, b] = [rise(z), rise(on)];
      const corners = (low, high) =>
        d < 0
          ? [
              [x, low[0], z],
              [x, low[1], on],
              [x, high[1], on],
              [x, high[0], z],
            ]
          : [
              [x, low[1], on],
              [x, low[0], z],
              [x, high[0], z],
              [x, high[1], on],
            ];
      quad("wire", corners([ground, ground], [top + a, top + b]), 0xffffff, { cell: 1.1, every: 0.2 });
      quad(
        boards,
        corners([ground, ground], [ground + 0.8 + a, ground + 0.8 + b]),
        boards === "planks" ? 0xb9a890 : 0xffffff,
        { cell: 0.7 },
      );
      for (const y of [ground + 0.82, ground + 1.45, top]) rail([x, y + a, z], [x, y + b, on], i + 1);
    }
  }
}
// Chain link. From further off than a hand's width of it can be made out, it is a
// thin grey veil. From outside it all but goes, so the main camera sees through it.
function wireMaterial(fog) {
  const map = surface(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (const [colour, width, shift] of [
      ["#15100d", 12, 2],
      ["#8d7a6a", 7, 0],
    ]) {
      c.strokeStyle = colour;
      c.lineWidth = width;
      for (const at of [-w, -w / 2, 0, w / 2, w, 1.5 * w]) {
        c.beginPath();
        c.moveTo(at + shift, 0);
        c.lineTo(at + h + shift, h);
        c.moveTo(at + shift, h);
        c.lineTo(at + h + shift, 0);
        c.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  const material = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "void main() {",
      "varying float inward;\nvoid main() {\n  vec3 stands=(modelMatrix*vec4(position,1.)).xyz;\n  inward=dot(mat3(modelMatrix)*normal,cameraPosition-stands);",
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "varying float inward;\nvoid main() {")
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n  diffuseColor.a*=mix(.16,.9,smoothstep(-.4,.4,inward));",
      );
  };
  return material;
}

// ---- The places -------------------------------------------------------------------
const wallFrom = ({ quad }, name, x0, z0, x1, z1, low, high, tint, options) =>
  quad(
    name,
    [
      [x0, low, z0],
      [x1, low, z1],
      [x1, high, z1],
      [x0, high, z0],
    ],
    tint,
    options,
  );

// Four walls, a floor and a ceiling, seen from inside only. `door` is the way in
// at the top of the ramp, half its width and its height above the dock.
const door = { half: 1.9, high: 3.3 };
function shell(
  set,
  { half, front, back, roof, open },
  { wall, ceiling, floor = "concrete", tint = 0xffffff, over = 0xffffff, under = 0xffffff },
) {
  const { quad } = set;
  const low = ground;
  const deck = ramp.top;
  quad(
    floor,
    [
      [-half, low, back],
      [half, low, back],
      [half, low, front],
      [-half, low, front],
    ],
    under,
    { cell: 1 },
  );
  wallFrom(set, wall, -half, back, -half, front, low, roof, tint);
  wallFrom(set, wall, half, front, half, back, low, roof, tint);
  wallFrom(set, wall, half, back, -half, back, low, roof, tint);
  wallFrom(set, wall, -half, front, -door.half, front, low, roof, tint);
  wallFrom(set, wall, door.half, front, half, front, low, roof, tint);
  wallFrom(set, wall, -door.half, front, door.half, front, deck + door.high, roof, tint);
  if (!open)
    quad(
      ceiling ?? wall,
      [
        [-half, roof, front],
        [half, roof, front],
        [half, roof, back],
        [-half, roof, back],
      ],
      over,
      { cell: 1.6 },
    );
}

// A stack of anything square, a little out of line.
function pallets({ box }, x, z, many, yaw = 0) {
  for (let i = 0; i < many; i++) {
    const y = ground + 0.07 + i * 0.145,
      a = yaw + 0.07 * Math.sin(i * 2.3);
    for (const s of [-0.5, 0, 0.5])
      box("planks", x + s * Math.cos(a), y - 0.025, z - s * Math.sin(a), 0.1, 0.08, 1.1, {
        yaw: a,
        tint: 0x9d8a70,
      });
    box("planks", x, y + 0.028, z, 1.15, 0.022, 1.1, { yaw: a, tint: 0xc9b392 });
  }
}
// A lamp in a tin shade on its flex, and the light that hangs under it.
function pendant({ bar, box }, [x, y, z], roof, colour = 0x3c4a44) {
  bar("plain", [x, y + 0.24, z], [x, roof, z], 0.012, 0x1c1a18, { sides: 4 });
  for (let i = 0; i < 4; i++)
    box("plain", x, y + 0.23 - i * 0.05, z, 0.14 + 0.14 * i, 0.05, 0.14 + 0.14 * i, {
      yaw: i * 0.4,
      tint: colour,
      faces: "xXzZY",
    });
}
function vehicle({ box, bar }, x, z, yaw, colour, lit, flare) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const put = (name, ahead, y, across, w, h, d, tint, pitch = 0) =>
    box(name, x + s * ahead + c * across, ground + y, z + c * ahead - s * across, w, h, d, {
      yaw,
      pitch,
      tint,
    });
  put("plain", 0, 0.52, 0, 1.76, 0.44, 4.2, colour);
  put("plain", -0.25, 0.92, 0, 1.6, 0.42, 2.1, colour);
  put("plain", 0.78, 0.9, 0, 1.44, 0.04, 0.62, 0x1b2226, 0.6);
  for (const d of [-1, 1]) {
    put("plain", -0.25, 0.94, d * 0.805, 0.01, 0.3, 1.9, 0x1b2226);
    for (const w of [-1.3, 1.32]) {
      const at = [x + s * w + c * d * 0.8, ground + 0.33, z + c * w - s * d * 0.8];
      bar("plain", at, [at[0] + c * d * 0.12, at[1], at[2] - s * d * 0.12], 0.33, 0x15151a, { sides: 14 });
    }
    put("plain", 2.105, 0.58, d * 0.62, 0.3, 0.14, 0.02, lit ? 0xffffff : 0x8a8a86);
    if (lit) flare(x + s * 2.2 + c * d * 0.62, ground + 0.58, z + c * 2.2 - s * d * 0.62, 1.5);
  }
  put("plain", 2.12, 0.4, 0, 1.1, 0.12, 0.02, 0x222222);
}
// A crushed car: a slab of folded colour.
function wreck({ box }, x, y, z, yaw, colour) {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const put = (name, ahead, up, across, w, h, d, tint, pitch = 0, roll = 0) =>
    box(name, x + s * ahead + c * across, y + up, z + c * ahead - s * across, w, h, d, {
      yaw,
      pitch,
      roll,
      tint,
    });
  // Bonnet and boot pushed up at the ends, the cabin flat between them.
  put("plain", 0, 0.17, 0, 1.76, 0.26, 4, colour, 0, 0.03);
  put("iron", 1.32, 0.35, 0, 1.6, 0.05, 1.15, colour, 0.13);
  put("iron", -1.4, 0.36, 0, 1.6, 0.05, 1, colour, -0.16);
  put("iron", -0.1, 0.45, 0, 1.45, 0.05, 1.5, colour, 0.04, -0.05);
  put("plain", -0.1, 0.36, 0, 1.5, 0.13, 1.6, 0x14171a);
  for (const d of [-1, 1]) {
    for (const w of [-1.25, 1.3]) put("plain", w, 0.13, d * 0.86, 0.1, 0.3, 0.62, 0x100f0f);
    put("plain", 2.02, 0.22, d * 0.6, 0.26, 0.12, 0.02, 0x6f6a60);
  }
}

const places = {
  warehouse(set, plan, flare) {
    const { box, bar } = set;
    const { half, front, back, roof } = plan;
    shell(set, plan, { wall: "brick", ceiling: "iron", over: 0x6a6a6a });
    // High windows, painted over long ago, with some of the night in them.
    for (const d of [-1, 1])
      for (let z = -14; z < back - 2; z += 4.4) {
        box("plain", d * (half - 0.02), 4.7, z, 0.05, 1.5, 2.5, { tint: 0x24221f, faces: d > 0 ? "x" : "X" });
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 2; j++)
            box("plain", d * (half - 0.05), 4.36 + j * 0.69, z - 0.92 + i * 0.61, 0.02, 0.6, 0.54, {
              tint: (i * 3 + j + Math.round(z)) % 4 ? 0x36454f : 0x5d7480,
              faces: d > 0 ? "x" : "X",
              shade: 1.5,
            });
      }
    // Brick piers and light steel trusses, with nothing hung from them but lamps.
    for (let z = -14.6; z < back; z += 4.4) {
      for (const d of [-1, 1])
        box("brick", d * (half - 0.16), (ground + roof) / 2, z + 2.2, 0.34, roof - ground, 0.55, {
          tint: 0xd8d0c8,
        });
      bar("plain", [-half, roof - 0.18, z], [half, roof - 0.18, z], 0.05, 0x4a4038);
      bar("plain", [-half, roof - 0.85, z], [half, roof - 0.85, z], 0.05, 0x4a4038);
      for (let i = 0; i < 12; i++) {
        const [a, b] = [i, i + 1].map((k) => -half + (k * 2 * half) / 12);
        bar(
          "plain",
          [a, roof - (i % 2 ? 0.85 : 0.18), z],
          [b, roof - (i % 2 ? 0.18 : 0.85), z],
          0.028,
          0x4a4038,
          { sides: 4 },
        );
      }
    }
    for (const lamp of plan.lamps.slice(0, 6)) pendant(set, lamp, roof - 0.85);
    // A roller shutter, up as far as it goes.
    shutter(set, front, 0x8c9490);
    for (const [x, z, many, yaw] of [
      [-9.6, -12.6, 9, 0.1],
      [-8.2, -13.4, 6, 0.4],
      [9.5, -13, 11, 0],
      [8.3, -12.2, 4, 0.7],
      [-9.7, 10.4, 8, 0.2],
      [9.6, 10.8, 7, 0],
    ])
      pallets(set, x, z, many, yaw);
    for (const [x, z, tint] of [
      [-5.2, -16.9, 0x3f6b86],
      [-4.4, -17.2, 0x9a4b2e],
      [5.4, -17, 0x4d5a4a],
      [9.8, 1.6, 0x9a4b2e],
      [9.9, 2.4, 0x3f6b86],
    ])
      set.drum("plain", x, ground, z, 0.3, 0.88, tint);
  },
  carpark(set, plan, flare) {
    const { box } = set;
    const { half, front, back, roof } = plan;
    shell(set, plan, { wall: "wall", ceiling: "wall", over: 0xb9b9b4 });
    // The painted band that says which level this is.
    for (const d of [-1, 1])
      box("plain", d * (half - 0.01), 0.35, (front + back) / 2, 0.02, 0.5, back - front, {
        tint: 0x9a8a3a,
        faces: d > 0 ? "x" : "X",
      });
    for (const d of [-1, 1])
      box("plain", (d * (half + door.half)) / 2, 0.35, front + 0.01, half - door.half, 0.5, 0.02, {
        tint: 0x9a8a3a,
        faces: "Z",
      });
    for (const d of [-1, 1])
      for (const z of [-15.2, -8.6, -1.6, 5.4, 11.8]) {
        box("wall", d * 9.4, (ground + roof) / 2, z, 0.62, roof - ground, 0.62, { tint: 0xe0ded8 });
        box("hazard", d * 9.4, ground + 0.65, z, 0.65, 1.3, 0.65);
      }
    // Beams across the ceiling and strip lights between them.
    for (const z of [-15.2, -8.6, -1.6, 5.4, 11.8])
      box("wall", 0, roof - 0.24, z, half * 2, 0.5, 0.6, { tint: 0xa9a7a1, faces: "yzZ" });
    // Bays on the floor, and whose cars are still in them.
    for (const d of [-1, 1]) {
      for (let z = -13; z < back; z += 2.75)
        box("plain", d * (half - 2.4), ground + 0.004, z, 4.6, 0.004, 0.09, { tint: 0xd8d4c4, faces: "Y" });
    }
    for (const [x, z, yaw, colour, lit] of [
      [-10.2, -11.7, 1.35, 0x59616a, true],
      [10.2, -12, -1.4, 0x6b2622, true],
      [-10.4, 9.4, 2.2, 0x9a9688, false],
      [10.5, 1.9, -1.57, 0x2f4a57, false],
      [10.3, 9.6, -2.3, 0x3b4637, true],
    ])
      vehicle(set, x, z, yaw, colour, lit, flare);
    box("hazard", 0, ramp.top + door.high + 0.16, front + 0.12, 4.6, 0.32, 0.24);
  },
  pool(set, plan, flare) {
    const { quad, box, bar } = set;
    const { half, front, back, roof, basin } = plan;
    const blue = 0x4d86a0;
    // The room: old plaster round a tiled basin.
    shell(set, plan, { wall: "wall", ceiling: "iron", floor: "tiles", tint: 0xa9c0b8, over: 0x8a9698 });
    // The basin in the middle of it. The floor of the hall is its deep end, and
    // the ramp is the way down from the shallow one.
    const { half: w, back: far, edge } = basin;
    const near = front + 0.02;
    wallFrom(set, "tiles", -w, far, -w, near, ground, edge, 0xffffff, { cell: 0.9 });
    wallFrom(set, "tiles", w, near, w, far, ground, edge, 0xffffff, { cell: 0.9 });
    wallFrom(set, "tiles", w, far, -w, far, ground, edge, 0xffffff, { cell: 0.9 });
    const flat = (x0, z0, x1, z1) =>
      quad(
        "concrete",
        [
          [x0, edge, z1],
          [x1, edge, z1],
          [x1, edge, z0],
          [x0, edge, z0],
        ],
        0xd9e0dc,
      );
    flat(-half, front, -w, back);
    flat(w, front, half, back);
    flat(-w, far, w, back);
    // Dark blue along the edge, black lanes down the floor.
    for (const d of [-1, 1]) {
      box("tiles", d * w, edge + 0.03, (near + far) / 2, 0.36, 0.08, far - near, { tint: blue });
      box("plain", d * (w - 0.012), edge - 0.32, (near + far) / 2, 0.02, 0.16, far - near, {
        tint: 0x1f4660,
        faces: d > 0 ? "x" : "X",
      });
    }
    box("tiles", 0, edge + 0.03, far, 2 * w, 0.08, 0.36, { tint: blue });
    for (const x of [-7.9, -5.4, 5.4, 7.9])
      box("plain", x, ground + 0.004, (near + far) / 2, 0.24, 0.004, far - near, {
        tint: 0x23323a,
        faces: "Y",
      });
    // Ladders, and a board nobody has dived from in years.
    for (const [d, z] of [
      [-1, -7.6],
      [1, -7.6],
      [-1, 7.4],
      [1, 7.4],
    ]) {
      for (const s of [-0.26, 0.26]) {
        bar(
          "plain",
          [d * (w - 0.1), ground + 0.5, z + s],
          [d * (w - 0.1), edge + 0.75, z + s],
          0.022,
          0xc3cacb,
        );
        bar(
          "plain",
          [d * (w - 0.1), edge + 0.75, z + s],
          [d * (w + 0.45), edge + 0.7, z + s],
          0.022,
          0xc3cacb,
        );
        bar("plain", [d * (w + 0.45), edge + 0.7, z + s], [d * (w + 0.45), edge, z + s], 0.022, 0xc3cacb);
      }
      for (let i = 0; i < 4; i++)
        bar(
          "plain",
          [d * (w - 0.1), ground + 0.7 + i * 0.3, z - 0.26],
          [d * (w - 0.1), ground + 0.7 + i * 0.3, z + 0.26],
          0.02,
          0xc3cacb,
        );
    }
    // Tall windows down both sides.
    for (const d of [-1, 1])
      for (let z = -14.5; z < back - 1.5; z += 3.6) {
        box("plain", d * (half - 0.02), 4, z, 0.04, 3, 1.7, { tint: 0x2a3a42, faces: d > 0 ? "x" : "X" });
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 5; j++)
            box("plain", d * (half - 0.05), 2.82 + j * 0.59, z - 0.54 + i * 0.54, 0.02, 0.53, 0.48, {
              tint: (i + 2 * j + Math.round(z)) % 5 ? 0x4f6d7c : 0x7f9fae,
              faces: d > 0 ? "x" : "X",
              shade: 1.5,
            });
        box("wall", d * (half - 0.14), (roof + edge) / 2, z + 1.8, 0.3, roof - edge, 0.5, { tint: 0xe6ecea });
      }
    for (const lamp of plan.lamps.slice(0, 6)) pendant(set, lamp, roof, 0x52686c);
  },
  yard(set, plan, flare) {
    const { quad, box, bar } = set;
    const { half, front, back, lamps, fires } = plan;
    quad(
      "concrete",
      [
        [-26, ground, 24],
        [26, ground, 24],
        [26, ground, -30],
        [-26, ground, -30],
      ],
      0xb3a694,
      { cell: 1.4 },
    );
    // Iron sheets round the yard, with the heaps standing over them.
    const paints = [0x7a3b2c, 0x3f5a6b, 0x8a7a3c, 0x59604f, 0x6d6a66, 0x84503a, 0x31444f];
    let k = 0;
    const heap = (x, z, yaw, many, base = ground) => {
      for (let i = 0; i < many; i++)
        wreck(
          set,
          x + 0.12 * Math.sin(k),
          base + i * 0.57,
          z + 0.1 * Math.cos(2 * k),
          yaw + 0.13 * Math.sin(k * 1.7),
          paints[k++ % 7],
        );
    };
    for (const d of [-1, 1]) {
      wallFrom(
        set,
        "iron",
        d * half,
        d < 0 ? back : front,
        d * half,
        d < 0 ? front : back,
        ground,
        ground + 2.5,
        0xffffff,
      );
      for (let z = front + 1.6; z < back - 1; z += 4.3) heap(d * (half + 1.5), z, 0.06, 5 + (k % 4));
      for (let z = front + 3; z < back - 1; z += 4.3) heap(d * (half + 3.6), z, 0.1, 8 + (k % 3));
    }
    for (let x = -half + 2; x < half; x += 4.1) heap(x, back + 1.6, tau / 4, 3 + (k % 3));
    wallFrom(set, "iron", half, back, -half, back, ground, ground + 2.5, 0xffffff);
    // The way in runs between containers.
    const crate = (x, y, z, w, d, tint) => {
      box("ribs", x, y + 1.3, z, w, 2.59, d, { tint });
      for (const s of [-1, 1])
        for (const e of [-1, 1])
          box("plain", x + (s * w) / 2, y + 1.3, z + (e * d) / 2, 0.12, 2.6, 0.12, { tint: 0x3a3532 });
    };
    // Two high on either side, and one laid across the top for a gate.
    for (const [x, low, high] of [
      [5.05, 0x9a4630, 0x3d5560],
      [11.25, 0x5f6b4a, 0x7b3a2c],
    ])
      for (const d of [-1, 1]) {
        crate(d * x, ground, front - 1.2, 6.1, 2.44, d > 0 ? low : high);
        crate(d * (x + 0.12), ground + 2.6, front - 1.3, 6.1, 2.44, d > 0 ? high : low);
      }
    crate(0, ramp.top + door.high + 0.02, front - 1.2, 6.1, 2.44, 0x4d565c);
    crate(-8, ground + 5.2, front - 1.4, 6.1, 2.44, 0x8c7434);
    // The crane that does the stacking, against the sky.
    const [mast, arm] = [7.5, 12.5];
    for (const [a, b] of [
      [-0.6, -0.6],
      [0.6, -0.6],
      [0.6, 0.6],
      [-0.6, 0.6],
    ])
      bar("plain", [mast + a, ground, -25 + b], [mast + a * 0.6, arm, -25 + b * 0.6], 0.09, 0x8a6a2a, {
        sides: 5,
      });
    for (let k = 0; k < 9; k++) {
      const [a, b] = [ground + k * 1.5, ground + (k + 1) * 1.5];
      bar(
        "plain",
        [mast + (k % 2 ? 0.5 : -0.5), a, -24.5],
        [mast - (k % 2 ? 0.5 : -0.5), b, -24.5],
        0.05,
        0x8a6a2a,
        { sides: 4 },
      );
    }
    for (const y of [0, 0.9])
      bar("plain", [mast + 4, arm + y, -25], [mast - 14, arm + y * 0.4, -25], 0.08, 0x8a6a2a, { sides: 5 });
    bar("plain", [mast - 12.4, arm, -25], [mast - 12.4, 7.6, -25], 0.03, 0x2a2622, { sides: 4 });
    set.drum("plain", mast - 12.4, 7.2, -25, 0.95, 0.42, 0x3b3835);
    // Work lights on poles.
    for (const [x, y, z] of lamps) {
      bar("plain", [x * 1.12, ground, z * 1.12], [x * 1.12, y + 0.2, z * 1.12], 0.06, 0x5b5148, { sides: 7 });
      const yaw = Math.atan2(-x, -z);
      box("plain", x * 1.05, y, z * 1.05, 0.9, 0.34, 0.14, { yaw, pitch: 0.6, tint: 0x2b2a29 });
    }
    for (const [x, z] of fires) set.drum("iron", x, ground, z, 0.3, 0.86, 0x9c6a4a);
    for (const [x, z, r] of [
      [-11, -9, 5],
      [-10.4, -8.6, 3],
      [11.3, -4, 5],
      [10.6, 10.9, 4],
      [-11.2, 3.2, 4],
    ])
      for (let i = 0; i < r; i++)
        bar(
          "plain",
          [x + 0.05 * Math.sin(i * 2), ground + 0.02 + i * 0.22, z],
          [x + 0.05 * Math.sin(i * 2), ground + 0.22 + i * 0.22, z],
          0.36,
          0x1b1a1a,
          { sides: 14 },
        );
  },
  barn(set, plan, flare) {
    const { quad, box, bar } = set;
    const { half, front, back, roof } = plan;
    // The walls stop at the eaves. The roof goes up from there to the ridge.
    const eaves = 4.2;
    shell(set, { ...plan, roof: eaves, open: true }, { wall: "planks", tint: 0xcbb296, under: 0xc9b79c });
    for (const z of [front, back]) {
      const s = z === front ? 1 : -1;
      quad(
        "planks",
        [
          [-half * s, eaves, z],
          [half * s, eaves, z],
          [0, roof, z],
          [0, roof, z],
        ],
        0xb79f84,
      );
    }
    quad(
      "planks",
      [
        [half, eaves, front],
        [half, eaves, back],
        [0, roof, back],
        [0, roof, front],
      ],
      0x8d7860,
    );
    quad(
      "planks",
      [
        [-half, eaves, back],
        [-half, eaves, front],
        [0, roof, front],
        [0, roof, back],
      ],
      0x8d7860,
    );
    const timber = 0x8e7358;
    for (let z = front + 2.4; z < back; z += 3.9) {
      for (const d of [-1, 1]) {
        box("planks", d * (half - 0.2), (ground + eaves) / 2, z, 0.26, eaves - ground, 0.26, {
          tint: timber,
        });
        bar("planks", [d * (half - 0.2), eaves - 0.1, z], [0, roof - 0.12, z], 0.12, timber, { sides: 4 });
        bar("planks", [d * (half - 0.3), eaves - 1.3, z], [d * (half - 1.7), eaves + 0.02, z], 0.08, timber, {
          sides: 4,
        });
      }
      box("planks", 0, eaves + 0.06, z, 2 * half, 0.24, 0.2, { tint: timber });
      bar("planks", [0, eaves + 0.1, z], [0, roof - 0.1, z], 0.09, timber, { sides: 4 });
    }
    // The board across the top of the way in. Any higher and a beam hides it.
    box("planks", 0, 3.66, front + 0.1, 4, 0.8, 0.08, { tint: 0x4a3626 });
    // Bulbs on a wire from beam to beam.
    for (const x of [-5.4, 5.4])
      for (let z = front + 2.4; z < back - 4; z += 3.9) {
        let last = null;
        for (let i = 0; i <= 8; i++) {
          const u = i / 8,
            at = [x, eaves - 0.1 - 1.3 * u * (1 - u), z + 3.9 * u];
          if (last) bar("plain", last, at, 0.008, 0x1a1512, { sides: 3 });
          if (i % 2) flare(at[0], at[1] - 0.06, at[2], 0.42);
          last = at;
        }
      }
    for (const lamp of plan.lamps.slice(0, 6)) pendant(set, lamp, eaves, 0x5a3d2a);
    // Bales, stacked where nobody stands.
    const bale = (x, y, z, yaw) => {
      box("straw", x, ground + 0.22 + y * 0.44, z, 1.05, 0.43, 0.52, { yaw, cell: 0.6 });
    };
    for (const d of [-1, 1])
      for (let r = 0; r < 5; r++)
        for (let i = 0; i < 4 - (r >> 1); i++)
          for (const row of [0, 1])
            bale(
              d * (half - 1 - row * 0.56),
              r,
              front + 1.4 + i * 1.08 + (r % 2) * 0.4,
              tau / 4 + 0.04 * Math.sin(i * 5 + r),
            );
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 5 - r; i++)
        for (const d of [-1, 1]) bale(d * (3.2 + i * 1.08 + r * 0.5), r, back - 0.6, 0.05 * Math.sin(i + r));
    // Both doors swung back against the end wall, crossed with boards.
    for (const d of [-1, 1]) {
      const x = d * (door.half + 1.3),
        y = ramp.top + door.high / 2;
      box("planks", x, y, front + 0.12, 2.3, door.high, 0.08, { tint: 0x9a4a34 });
      const at = (u, v) => [x + u * 1.05, y + v * (door.high / 2 - 0.12), front + 0.19];
      for (const [a, b] of [
        [
          [-1, -1],
          [1, 1],
        ],
        [
          [-1, 1],
          [1, -1],
        ],
        [
          [-1, -1],
          [1, -1],
        ],
        [
          [-1, 1],
          [1, 1],
        ],
        [
          [-1, -1],
          [-1, 1],
        ],
        [
          [1, -1],
          [1, 1],
        ],
      ])
        bar("plain", at(...a), at(...b), 0.07, 0xc9bfa9, { sides: 4 });
    }
  },
  boiler(set, plan, flare) {
    const { box, bar } = set;
    const { half, front, back, roof } = plan;
    shell(set, plan, { wall: "plate", ceiling: "iron", over: 0x57504a });
    // Two boilers on their sides at the far end, and pipes from them all round.
    for (const d of [-1, 1]) {
      const x = d * (half - 2.6),
        y = ground + 1.75;
      bar("plate", [x, y, front + 0.4], [x, y, front + 4.6], 1.5, 0xc7a489, { sides: 22, cell: 0.9 });
      for (let r = 0; r < 5; r++) {
        // The end of it, in rings from the rim to the middle.
        const size = 1.5 - r * 0.3;
        bar(
          "plate",
          [x, y, front + 4.6 + r * 0.045],
          [x, y, front + 4.66 + r * 0.045],
          size,
          r % 2 ? 0x9a7c66 : 0xb7967c,
          { sides: 22 },
        );
      }
      box("plain", x, y - 0.35, front + 4.92, 0.62, 0.5, 0.06, { tint: 0x2c2420 });
      flare(x, y - 0.35, front + 5.02, 1.5);
      for (const [h, r, tint] of [
        [4.9, 0.2, 0x9a5a38],
        [4.35, 0.13, 0x6d7a70],
        [4.02, 0.09, 0xa9853f],
        [0.4, 0.11, 0x6e5a4a],
      ]) {
        const w = half - 0.1 - r;
        bar("plain", [d * w, h, front + 0.3], [d * w, h, back], r, tint, { sides: 9, cell: 1.2 });
        for (let z = front + 2; z < back; z += 3.1)
          bar("plain", [d * w, h, z], [d * w, h, z + 0.12], r + 0.05, 0x4c433c, { sides: 9 });
      }
      bar("plain", [x, y + 1.4, front + 2.2], [x, roof, front + 2.2], 0.34, 0x8c5a3c, {
        sides: 12,
        cell: 0.9,
      });
      for (const z of [-7.4, -1, 5.6, 11]) {
        box("plain", d * (half - 0.35), (ground + roof) / 2, z, 0.3, roof - ground, 0.36, { tint: 0x6b4a36 });
        bar("plain", [d * (half - 0.5), 3.1, z + 1.3], [d * (half - 0.72), 3.1, z + 1.3], 0.27, 0xb03a26, {
          sides: 14,
        });
      }
    }
    for (let z = -14; z < back; z += 4.6)
      box("plain", 0, roof - 0.2, z, 2 * half, 0.38, 0.2, { tint: 0x5d4536, faces: "yzZ" });
    for (const lamp of plan.lamps.slice(0, 6)) pendant(set, lamp, roof, 0x5b3423);
    shutter(set, front, 0x9a7d68);
  },
};
function shutter({ box }, front, tint) {
  const y = ramp.top + door.high;
  box("plain", 0, y + 0.3, front + 0.22, door.half * 2 + 0.5, 0.6, 0.44, { tint: 0x4a4f4d });
  for (let i = 0; i < 4; i++)
    box("ribs", 0, y - 0.03 - i * 0.09, front + 0.1, door.half * 2, 0.085, 0.03, { tint });
  for (const d of [-1, 1])
    box("hazard", d * (door.half + 0.1), ramp.top + door.high / 2, front + 0.08, 0.2, door.high, 0.16);
}

// The dock the wrestlers come out on, and the ramp down from it.
function way({ quad, box }, { rampEnd: end, pitch }, { front, deck }) {
  const { edge, top } = ramp;
  const side = 3.4,
    tint = { concrete: 0xffffff, tiles: 0xffffff, planks: 0xd2bb9d, steel: 0xffffff }[deck],
    name = deck === "steel" ? "plate" : deck,
    trim = deck === "planks" ? "planks" : "concrete";
  quad(
    name,
    [
      [-side, top, edge],
      [side, top, edge],
      [side, top, front - 3],
      [-side, top, front - 3],
    ],
    tint,
    { cell: 0.8 },
  );
  quad(
    trim,
    [
      [-side, ground, edge],
      [side, ground, edge],
      [side, top, edge],
      [-side, top, edge],
    ],
    0xd8d4cc,
  );
  for (const d of [-1, 1])
    quad(
      trim,
      d < 0
        ? [
            [-side, ground, front],
            [-side, ground, edge],
            [-side, top, edge],
            [-side, top, front],
          ]
        : [
            [side, ground, edge],
            [side, ground, front],
            [side, top, front],
            [side, top, edge],
          ],
      0xc8c4bc,
    );
  const low = top - (end - edge) * Math.tan(pitch);
  quad(
    name,
    [
      [-1.8, low, end],
      [1.8, low, end],
      [1.8, top, edge],
      [-1.8, top, edge],
    ],
    tint,
    { cell: 0.7 },
  );
  for (const d of [-1, 1]) {
    const x = d * 1.8;
    const a = [x, ground, edge],
      b = [x, ground, end],
      c = [x, low, end],
      e = [x, top, edge];
    quad(trim, d < 0 ? [a, b, c, e] : [b, a, e, c], 0xbab6ae);
    // A worn yellow edge to walk by.
    for (const [from, to, y0, y1] of [
      [edge, end, top, low],
      [front, edge, top, top],
    ])
      quad(
        "plain",
        [
          [x - 0.05, y1 + 0.004, to],
          [x + 0.05, y1 + 0.004, to],
          [x + 0.05, y0 + 0.004, from],
          [x - 0.05, y0 + 0.004, from],
        ],
        0xb08a2c,
        { cell: 0.7 },
      );
  }
  // The passage behind the door.
  for (const d of [-1, 1]) {
    const x = d * door.half;
    quad(
      "wall",
      d < 0
        ? [
            [x, top, front],
            [x, top, front - 3],
            [x, top + door.high, front - 3],
            [x, top + door.high, front],
          ]
        : [
            [x, top, front - 3],
            [x, top, front],
            [x, top + door.high, front],
            [x, top + door.high, front - 3],
          ],
      0x8c8a86,
      { shade: 0.7 },
    );
  }
  quad(
    "wall",
    [
      [-door.half, top + door.high, front - 3],
      [door.half, top + door.high, front - 3],
      [door.half, top + door.high, front],
      [-door.half, top + door.high, front],
    ],
    0x6c6a66,
    { shade: 0.6 },
  );
  box("hazard", 0, top + 0.004, edge - 0.06, 2 * side, 0.008, 0.12, { faces: "Y" });
}

// A folding table for whoever rings the bell. Two people, one of them with a
// microphone, and that is the whole crew.
function table({ box }, room) {
  const { length } = timekeeper;
  const spot = { x: bellTable(room.shape, room.wall), z: 0, heading: timekeeper.heading };
  const at = (more, along) => beside(spot, more, along);
  const yaw = spot.heading;
  const [x, z] = at(0, 0);
  box("planks", x, -0.24, z, length + 0.06, 0.04, 0.76, { yaw, tint: 0xb79a78 });
  for (const a of [-0.6, 0.6])
    for (const b of [-0.3, 0.3]) {
      const [u, w] = at(b, a);
      box("plain", u, -0.64, w, 0.05, 0.78, 0.05, { yaw, tint: 0x5e5a55 });
    }
  const [bx, bz] = at(-0.1, length / 2 - 0.22);
  box("plain", bx, -0.2, bz, 0.2, 0.05, 0.2, { yaw, tint: 0x3a2c20 });
  box("plain", bx, -0.12, bz, 0.13, 0.11, 0.13, { yaw, tint: 0xd2a43c });
  return [-1, 1].map((d) => {
    const [px, pz] = at(chair, d * 0.36);
    box("plain", px, ground + 0.42, pz, 0.42, 0.04, 0.4, { yaw, tint: 0x3c4045 });
    return {
      x: px,
      y: ground,
      z: pz,
      facing: yaw + Math.PI,
      shirt: d > 0 ? 0x1b1c1f : 0x4a2f28,
      look: d > 0 ? 0.781 : 0.187,
    };
  });
}

// The league's name on the wall over the door, through a stencil.
function stencil(scene, show, brand, front, y, size = 1) {
  const wide = 5 * size,
    tall = 1.25 * size;
  const map = surface(1024, 256, (c, w, h) => {
    const colour = show.colour || "#d8d2c4";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = colour;
    let size = 168;
    c.font = brand.font(size);
    const name = brand.short;
    size = Math.min(size, (size * w * 0.62) / Math.max(1, c.measureText(name).width));
    c.font = brand.font(size);
    c.fillText(name, w / 2, h / 2 + size * 0.04);
    // Spray that missed, and paint that has come away.
    const next = dice(23);
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 900; i++) {
      c.globalAlpha = 0.25 + 0.6 * next();
      c.beginPath();
      c.arc(next() * w, next() * h, 0.8 + 3.2 * next() ** 3, 0, tau);
      c.fill();
    }
    c.globalAlpha = 1;
  });
  const sign = new T.Mesh(
    new T.PlaneGeometry(wide, tall),
    new T.MeshBasicMaterial({ map, transparent: true, color: 0xb8b2a8 }),
  );
  sign.name = "Stencilled name";
  sign.position.set(0, y, front);
  scene.add(sign);
}

// Over a yard: the glow of a town behind the heaps, and darkness above it.
function night(scene) {
  const sky = new T.Mesh(
    new T.CylinderGeometry(46, 46, 34, 40, 1, true),
    new T.MeshBasicMaterial({
      map: surface(64, 512, (c, w, h) => {
        const g = c.createLinearGradient(0, h, 0, 0);
        for (const [at, colour] of [
          [0, "#4a2c1c"],
          [0.16, "#3b2a2a"],
          [0.34, "#1c1f33"],
          [0.62, "#0b1022"],
          [1, "#050814"],
        ])
          g.addColorStop(at, colour);
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
      }),
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  sky.name = "Night sky";
  sky.position.y = 15;
  scene.add(sky);
}

// ---- The whole of it -----------------------------------------------------------------
export function den(scene, show, room) {
  const plan = dens[room.place];
  const { look } = room;
  const motion = globalThis.window?.RingmasterMotion?.enabled() ?? false;
  scene.background = new T.Color(look.air[0]);
  scene.fog = new T.FogExp2(look.air[1], look.haze);
  const audience = spectators(scene, { seats: { stands: [], open: () => true }, colour: show.colour });
  const spots = (distance, step) => around(room.shape, distance, step);
  const coats = [
    0x24272e, 0x1b2436, 0x3a3f46, 0x4a2b26, 0x2f3a2c, 0x5b5f63, 0x141519, 0x6b5a45, 0x37424f, 0x7a2f28,
  ];
  const people = standingRoom(plan, room.wall, { spots }).map(({ coat, y, ...one }) => ({
    ...one,
    y: y || ground,
    shirt: coats[Math.floor(coat * coats.length)],
  }));
  standers(scene, audience, people);

  const set = yardstick(plan);
  const lights = [];
  const flare = (x, y, z, size) => lights.push(x, y, z, size);
  places[room.place](set, plan, flare);
  way(set, room, plan);
  if (plan.open) night(scene);
  caging(set, room, { pool: "plate", barn: "planks", carpark: "plate" }[room.place] ?? "iron");
  staff(scene, audience, table(set, room), false);
  for (const [x, y, z, strength] of plan.lamps)
    if (strength > 0.5 || !plan.open) flare(x, y, z, 1.1 + 1.3 * strength);
  set.finish(scene, { wire: wireMaterial(true) });
  const brand = brandOf(show);
  stencil(scene, show, brand, plan.front + plan.sign[0], ...plan.sign.slice(1));
  const glow = halos(scene, lights);
  glow.base.value.setRGB(...plan.tone);
  // The light in the passage, which takes the colour of whoever is walking in.
  const passage = new T.Mesh(
    new T.PlaneGeometry(door.half * 2, door.high),
    new T.MeshBasicMaterial({
      map: surface(256, 256, (c, w, h) => {
        const g = c.createRadialGradient(w / 2, h * 0.56, 4, w / 2, h * 0.56, w * 0.62);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.35, "#b9b9b9");
        g.addColorStop(1, "#1a1a1a");
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
      }),
      fog: false,
    }),
  );
  passage.material.userData.selfLit = true;
  passage.name = "Light in the passage";
  passage.position.set(0, ramp.top + door.high / 2, plan.front - 2.98);
  scene.add(passage);
  const flames = plan.fires ? fires(scene, plan.fires) : null;
  const rest = new T.Color(...plan.tone).multiplyScalar(0.34),
    tinted = new T.Color();
  let art = null;
  return {
    tier: denTier,
    brand,
    barrier: "fence",
    restage() {},
    places: [],
    look,
    rows: crowd.deep,
    room,
    productionModules: [],
    count: people.length,
    screenTop: room.screenTop,
    screens: [],
    faces: [],
    // There is nothing down here to show them on, but the cards before and after
    // the match are the same as anywhere.
    art: () => art,
    load: async (match, shoot) => {
      const next = await matchGraphics(show, match, { shoot, motion });
      return () => {
        art = next;
      };
    },
    display: () => new T.MeshBasicMaterial({ color: 0x0a0d12 }),
    dimmed(full) {
      audience.level.value = full ? 1 : 0.58;
    },
    animate(t, heat, sample, cue) {
      const wash = cue?.colour ? cue.wash : 0;
      audience.animate(t, heat, sample);
      audience.stage.setRGB(...(cue?.colour ?? [0, 0, 0])).multiplyScalar(0.5 * wash);
      audience.phones.value = 0;
      passage.material.color.copy(rest);
      if (wash) passage.material.color.lerp(tinted.setRGB(...cue.colour), clamp(0.8 * wash));
      flames?.(motion ? t : 0);
    },
  };
}

// Fires in oil drums. They sway slowly and never flicker.
function fires(scene, spots) {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(0.9, 1.3).translate(0, 0.5, 0));
  g.setAttribute(
    "source",
    new T.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, z]) => [x, ground + 0.84, z])), 3),
  );
  g.instanceCount = spots.length;
  const time = { value: 0 };
  const flames = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { time },
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      vertexShader: `attribute vec3 source; varying vec2 p; varying float own;
        void main(){
          p=uv; own=source.x*1.7+source.z;
          vec4 w=modelMatrix*vec4(source,1.);
          vec3 toward=cameraPosition-w.xyz;
          vec3 side=normalize(vec3(toward.z,0.,-toward.x));
          w.xyz+=side*position.x; w.y+=position.y;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: `uniform float time; varying vec2 p; varying float own;
        void main(){
          float x=(p.x-.5)*2., y=p.y;
          x+=.34*y*sin(2.1*y+1.1*time+own)+.12*y*sin(4.3*y-1.7*time+2.*own);
          float wide=.62*(1.-pow(y,1.4))*smoothstep(-.05,.18,y);
          float body=smoothstep(wide,wide*.15,abs(x))*(1.-smoothstep(.55,1.,y));
          vec3 hot=mix(vec3(1.,.72,.3),vec3(.86,.24,.05),smoothstep(.1,.75,y+.5*abs(x)));
          float round=exp(-5.*dot(vec2(x,(y-.3)*1.3),vec2(x,(y-.3)*1.3)));
          gl_FragColor=vec4(hot*body*.85+vec3(.5,.19,.05)*round*.4,1.);
        }`,
    }),
  );
  flames.frustumCulled = false;
  flames.name = "Fires in drums";
  scene.add(flames);
  return (t) => {
    time.value = t;
  };
}
