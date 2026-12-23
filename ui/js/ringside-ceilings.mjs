// What makes each building its own: its ceiling, and what hangs from it. All of
// it is out of the way of the cameras over the ring, and none of it moves or
// changes with the action.
import * as T from "../vendor/three/three.module.min.js";
import { wallSpots } from "./ringside-bowl.mjs";

const tau = 2 * Math.PI;
// The overhead camera looks down through a clear well this wide.
const well = 4;

const solid = (color, more) => new T.MeshBasicMaterial({ color, ...more });
const lit = (color, more) => {
  const material = new T.MeshBasicMaterial({ color, ...more });
  material.userData.selfLit = true;
  return material;
};

// A ceiling turned about the middle of the hall, from (distance, height) at the
// wall to the middle, seen only from below.
function turned(points, sides, { map, color = 0xffffff, name }) {
  const profile = points.map(([d, y]) => new T.Vector2(d, y));
  const g = new T.LatheGeometry(profile, sides, tau / sides / 2);
  const mesh = new T.Mesh(g, solid(color, { map, side: T.DoubleSide }));
  mesh.name = name;
  return mesh;
}

// Flat members between two points of the frame.
function members(name, list, material) {
  const at = new T.Object3D();
  const set = new T.InstancedMesh(new T.BoxGeometry(), material, list.length);
  list.forEach(([a, b, w, h], i) => {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b);
    at.position.copy(from).add(to).multiplyScalar(0.5);
    at.up.set(0, 1, 0);
    at.lookAt(to);
    at.scale.set(w, h, from.distanceTo(to));
    at.updateMatrix();
    set.setMatrixAt(i, at.matrix);
  });
  set.name = name;
  return set;
}

const noise = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// Even points over a disc, the same every time.
const scattered = (count, from, to) =>
  Array.from({ length: count }, (_, k) => {
    const r = Math.sqrt(from ** 2 + ((k + 0.5) / count) * (to ** 2 - from ** 2)),
      a = k * 2.39996;
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, a, r, k };
  });

const ceilings = {
  // Square tiles in a metal grid, long tube lights, and sheets painted by hand
  // hung on the walls.
  "tiled ceiling"(group, room, set, { surface }) {
    const { roof, radius } = room;
    const map = surface(256, 256, (c, w) => {
      c.fillStyle = "#b9b8ad";
      c.fillRect(0, 0, w, w);
      const next = noise(7);
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 4; k++) {
          const v = 168 + Math.round(22 * next());
          c.fillStyle = `rgb(${v},${v - 1},${v - 12})`;
          c.fillRect(i * 64 + 2, k * 64 + 2, 60, 60);
          c.fillStyle = "#83827866";
          for (let j = 0; j < 26; j++)
            c.fillRect(i * 64 + 4 + 56 * next(), k * 64 + 4 + 56 * next(), 1.5, 1.5);
        }
      // A damp patch.
      c.fillStyle = "#8a744466";
      c.beginPath();
      c.ellipse(150, 86, 22, 15, 0.4, 0, 7);
      c.fill();
    });
    lining(group, room, map, 2.4, "Tiled ceiling");
    for (let x = -12; x <= 12; x += 3)
      for (let z = -13.5; z <= 13.5; z += 2.7) {
        const r = Math.hypot(x, z);
        if (r < well || r > radius - 0.8) continue;
        set.box(x, roof - 0.07, z, 0.36, 0.1, 1.5, 0x6d7176);
        set.glow(x, roof - 0.13, z, 0.27, 0.03, 1.4, 0xf1fff6);
      }
    const words = ["OUR HOUSE", "STAND UP!", "LOUDER!", "WE CAME TO FIGHT"];
    const spots = wallSpots(room, 9, radius - 0.18).filter((_, i) => i % 2 === 0);
    spots.slice(0, words.length).forEach(({ x, z, angle }, i) => {
      const art = surface(512, 176, (c, w, h) => {
        c.fillStyle = ["#e8e2d2", "#d9dde0", "#e6d9b8", "#dfe3d8"][i];
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#00000012";
        for (let k = 0; k < 7; k++) c.fillRect(k * 78 + 16, 0, 12, h);
        c.fillStyle = ["#9d1f2a", "#17315c", "#1a1a1c", "#1c5a38"][i];
        c.font = "900 92px Inter, Arial, sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.save();
        c.translate(w / 2, h / 2 + 4);
        c.rotate(i % 2 ? 0.02 : -0.025);
        c.fillText(words[i], 0, 0, w - 40);
        c.restore();
      });
      const sheet = new T.Mesh(new T.PlaneGeometry(3.6, 1.24), solid(0xffffff, { map: art }));
      sheet.position.set(x, roof - 1.6, z);
      sheet.rotation.y = angle + Math.PI;
      sheet.name = "Painted sheet";
      group.add(sheet);
    });
  },

  // One arched roof of boards from side to side on steel ribs, with a strip of
  // evening sky along the top.
  "barrel vault"(group, room, set, { surface }) {
    const { roof, radius } = room;
    const half = radius + 0.6,
      rise = 6.2,
      R = (half ** 2 + rise ** 2) / (2 * rise),
      wide = Math.asin(half / R);
    const back = -20,
      front = radius + 0.6,
      length = front - back;
    const map = surface(1024, 256, (c, w, h) => {
      const next = noise(31);
      for (let k = 0; k < 64; k++) {
        const t = 0.7 + 0.5 * next();
        c.fillStyle = `rgb(${92 * t},${66 * t},${42 * t})`;
        c.fillRect((k * w) / 64, 0, w / 64 + 1, h);
        c.fillStyle = "#1c120a";
        c.fillRect((k * w) / 64, 0, 1.5, h);
      }
      // Panes along the ridge.
      const g = c.createLinearGradient(w * 0.44, 0, w * 0.56, 0);
      g.addColorStop(0, "#38507a");
      g.addColorStop(0.5, "#6f86ae");
      g.addColorStop(1, "#38507a");
      c.fillStyle = g;
      c.fillRect(w * 0.45, 0, w * 0.1, h);
      c.fillStyle = "#1a1d24";
      for (let k = 0; k <= 4; k++) c.fillRect(w * 0.45 + (k * w * 0.1) / 4 - 2, 0, 4, h);
      for (let k = 0; k < 4; k++) c.fillRect(w * 0.45, k * 64, w * 0.1, 4);
    });
    map.wrapT = T.RepeatWrapping;
    map.repeat.set(1, length / 6);
    const vault = new T.Mesh(
      new T.CylinderGeometry(R, R, length, 40, 1, true, -wide, 2 * wide),
      solid(0xffffff, { map, side: T.BackSide }),
    );
    // Lay it down with its crown up, along the hall.
    vault.rotation.x = -Math.PI / 2;
    vault.position.set(0, roof - 0.15 + rise - R, (front + back) / 2);
    vault.name = "Barrel vault";
    group.add(vault);
    // Brick closes both ends, with a fan of evening light over the stage.
    const gable = surface(1024, 256, (c, w, h) => {
      const next = noise(13);
      for (let y = 0; y < h; y += 8)
        for (let x = -((y / 8) % 2) * 10; x < w; x += 20) {
          const t = 0.8 + 0.34 * next();
          c.fillStyle = `rgb(${104 * t},${66 * t},${46 * t})`;
          c.fillRect(x + 1, y + 1, 18, 6);
        }
      const [cx, cy] = [w / 2, h * 0.97];
      for (const [rx, ry, colour] of [
        [330, 214, "#4b3526"],
        [306, 198, "#1b1e26"],
      ]) {
        c.fillStyle = colour;
        c.beginPath();
        c.ellipse(cx, cy, rx, ry, 0, Math.PI, 0);
        c.fill();
      }
      for (let k = 0; k < 9; k++) {
        const g = c.createRadialGradient(cx, cy, 60, cx, cy, 300);
        g.addColorStop(0, "#c98d62");
        g.addColorStop(1, "#4f5f8c");
        c.fillStyle = g;
        c.beginPath();
        const a = Math.PI * (1 + (k + 0.06) / 9),
          b = Math.PI * (1 + (k + 0.94) / 9);
        c.ellipse(cx, cy, 296, 190, 0, a, b);
        c.ellipse(cx, cy, 96, 62, 0, b, a, true);
        c.fill();
      }
      c.fillStyle = "#c98d62";
      c.beginPath();
      c.ellipse(cx, cy, 84, 54, 0, Math.PI, 0);
      c.fill();
    });
    const end = new T.Shape();
    end.moveTo(-half, 0);
    for (let k = 0; k <= 40; k++) {
      const u = (k / 20 - 1) * wide;
      end.lineTo(Math.sin(u) * R, rise - R + Math.cos(u) * R);
    }
    const flat = new T.ShapeGeometry(end);
    const { position, uv } = flat.attributes;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (position.getX(i) + half) / (2 * half), position.getY(i) / rise);
    for (const [z, turn] of [
      [back + 0.1, 0],
      [front - 0.05, Math.PI],
    ]) {
      const wall = new T.Mesh(flat, solid(0xffffff, { map: gable }));
      wall.position.set(0, roof - 0.2, z);
      wall.rotation.y = turn;
      wall.name = "Vault end";
      group.add(wall);
    }
    const over = (u) => [Math.sin(u * wide) * R, roof - 0.15 + rise - R + Math.cos(u * wide) * R];
    const steel = [],
      ties = [];
    for (let z = front - 1.2; z > back; z -= 3.1) {
      for (let k = 0; k < 14; k++) {
        const [x, y] = over((k - 7) / 7),
          [u, w] = over((k - 6) / 7);
        steel.push([[x * 0.985, y - 0.22, z], [u * 0.985, w - 0.22, z], 0.16, 0.34]);
      }
      if (Math.abs(z) < well + 1.4) continue;
      // A tie rod and its hangers.
      ties.push([[-half, roof + 0.5, z], [half, roof + 0.5, z], 0.06, 0.06]);
      for (const u of [-0.5, 0, 0.5]) {
        const [x, y] = over(u);
        ties.push([[x, roof + 0.5, z], [x, y - 0.3, z + 0.001], 0.04, 0.04]);
        // Works lamps under the rods.
        set.box(x, roof + 0.22, z, 0.5, 0.18, 0.5, 0x2f3a33);
        set.glow(x, roof + 0.11, z, 0.4, 0.03, 0.4, 0xfff0cf);
        set.flare(x, roof + 0.04, z, 1.9);
      }
    }
    group.add(members("Vault ribs", steel, solid(0x3b3a38)), members("Vault ties", ties, solid(0x4a4a48)));
  },

  // A fluted dome over a ring of lit arches, with pale discs hung under it to
  // soften the echo.
  "hanging discs"(group, room, set, { surface }) {
    const { roof, radius } = room;
    const map = surface(1024, 128, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#5a5268");
      g.addColorStop(1, "#8d7c74");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let k = 0; k < 64; k++) {
        const x = (k * w) / 64;
        c.fillStyle = "#00000038";
        c.fillRect(x, 0, 5, h);
        c.fillStyle = "#ffffff20";
        c.fillRect(x + 5, 0, 4, h);
      }
    });
    const dome = [0, 0.25, 0.5, 0.72, 0.88, 1].map((u) => [
      (radius + 0.3) * u + 0.001,
      roof - 0.3 + 5.6 * (1 - u * u),
    ]);
    group.add(turned(dome.reverse(), 48, { map, name: "Fluted dome" }));
    // The arches of the gallery at the top of the wall.
    const spots = wallSpots(room, 40, radius - 0.12);
    for (const { x, z, angle } of spots) {
      const s = Math.sin(angle),
        c = Math.cos(angle);
      for (const [y, h, w] of [
        [roof - 2.6, 2.4, 1.5],
        [roof - 1.28, 0.3, 1.24],
        [roof - 1.02, 0.24, 0.8],
      ])
        set.glow(x, y, z, w, h, 0.05, y < roof - 2 ? 0x8a5a30 : 0x7a4c28, angle);
      for (const d of [-1, 1])
        set.box(x + c * d * 1.0, roof - 2.3, z - s * d * 1.0, 0.24, 3.2, 0.24, 0xc7b083, angle);
      // Somebody leaning on the rail.
      set.box(x - s * 0.05, roof - 3.3, z - c * 0.05, 1.9, 0.5, 0.2, 0x8a7349, angle);
      set.flare(x - s * 0.2, roof - 1.9, z - c * 0.2, 0.9);
    }
    // Discs of three sizes at slightly different heights, lit blue from the rig.
    const discs = scattered(54, well + 0.6, radius - 3);
    const disc = new T.SphereGeometry(1, 20, 8, 0, tau, 0, Math.PI / 2).scale(1, 0.3, 1).rotateX(Math.PI);
    const shells = new T.InstancedMesh(disc, solid(0xffffff), discs.length);
    const holder = new T.Object3D(),
      tone = new T.Color();
    discs.forEach(({ x, z, r, k }, i) => {
      const size = [0.95, 1.25, 0.75][k % 3],
        y = roof + 1.3 + 1.7 * (1 - (r / radius) ** 2) + 0.5 * ((k * 0.37) % 1);
      holder.position.set(x, y, z);
      holder.scale.setScalar(size);
      holder.updateMatrix();
      shells.setMatrixAt(i, holder.matrix);
      shells.setColorAt(i, tone.setHex([0x7d8fc4, 0x96a3cc, 0x6b7cb4][k % 3]));
    });
    shells.name = "Hanging discs";
    group.add(shells);
  },

  // Coffers with gilded edges, tall mirrors in arches and a double row of
  // chandeliers.
  chandeliers(group, room, set, { surface }) {
    const { roof, radius } = room;
    const map = surface(256, 256, (c, w) => {
      c.fillStyle = "#a18d68";
      c.fillRect(0, 0, w, w);
      for (const [inset, colour] of [
        [14, "#d1b57a"],
        [24, "#6d5c42"],
        [38, "#c6ac77"],
        [44, "#8b7a5a"],
      ]) {
        c.fillStyle = colour;
        c.fillRect(inset, inset, w - 2 * inset, w - 2 * inset);
      }
      c.fillStyle = "#d9bf85";
      for (let k = 0; k < 8; k++) {
        c.save();
        c.translate(w / 2, w / 2);
        c.rotate((k * tau) / 8);
        c.beginPath();
        c.ellipse(0, -28, 9, 24, 0, 0, 7);
        c.fill();
        c.restore();
      }
    });
    lining(group, room, map, 2.6, "Coffered ceiling");
    for (const { x, z, angle } of wallSpots(room, 26, radius - 0.14)) {
      const s = Math.sin(angle),
        c = Math.cos(angle);
      const y = (room.last.y + roof) / 2 + 0.5,
        h = roof - room.last.y - 3.2;
      set.box(x, y, z, 1.5, h, 0.05, 0x39424e, angle);
      set.box(x - s * 0.01, y + h * 0.1, z - c * 0.01, 1.1, h * 0.7, 0.06, 0x56626f, angle);
      for (const d of [-1, 1])
        set.box(x + c * d * 0.82, y, z - s * d * 0.82, 0.14, h + 0.2, 0.14, 0xcfae62, angle);
      set.box(x, y + h / 2 + 0.12, z, 1.9, 0.18, 0.18, 0xcfae62, angle);
      set.box(x, y + h / 2 + 0.32, z, 0.9, 0.24, 0.14, 0xb8954e, angle);
      set.flare(x - s * 0.25, y + 0.3, z - c * 0.25, 1);
    }
    for (const [x, z, size] of [
      [-6.4, 7.4, 1],
      [6.4, 7.4, 1],
      [-8.2, 0, 1.15],
      [8.2, 0, 1.15],
      [-6.4, -7.4, 1],
      [6.4, -7.4, 1],
    ]) {
      const y = roof - 2.3;
      set.box(x, (roof + y + 0.7) / 2, z, 0.035, roof - y - 0.7, 0.035, 0xb8954e);
      for (const [r, up, count] of [
        [1.05, 0, 14],
        [0.7, 0.42, 10],
        [0.36, 0.8, 6],
      ]) {
        const ring = new T.Mesh(new T.TorusGeometry(r * size, 0.035, 6, 28), solid(0xc9a55a));
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x, y + up * size, z);
        ring.name = "Chandelier";
        group.add(ring);
        for (let k = 0; k < count; k++) {
          const a = (k * tau) / count,
            px = x + Math.sin(a) * r * size,
            pz = z + Math.cos(a) * r * size;
          set.glow(px, y + up * size + 0.1, pz, 0.05, 0.15, 0.05, 0xffe9bd);
          set.flare(px, y + up * size + 0.14, pz, 0.62);
        }
      }
    }
  },

  // The four-sided board over the ring, under open roof steel.
  scoreboard(group, room, set, { board }) {
    const { roof, radius, accent } = room;
    const steel = [];
    for (let k = -5; k <= 5; k++) {
      const x = k * radius * 0.17,
        run = Math.sqrt(Math.max(0, (radius + 0.3) ** 2 - x * x));
      if (Math.abs(x) < well - 1) continue;
      for (const y of [roof - 0.3, roof - 1.5]) steel.push([[x, y, -run], [x, y, run], 0.16, 0.16]);
      const bays = Math.round(run / 2);
      for (let i = 0; i < 2 * bays; i++) {
        const a = -run + (i * run) / bays,
          b = a + run / bays;
        steel.push([
          [x, i % 2 ? roof - 1.5 : roof - 0.3, a],
          [x, i % 2 ? roof - 0.3 : roof - 1.5, b],
          0.08,
          0.08,
        ]);
      }
    }
    group.add(members("Roof steel", steel, solid(0x3d4d6a)));
    // Two halos of light hang under the steel.
    for (const [u, drop, tone] of [
      [0.28, 1.4, 0xdcebff],
      [0.5, 1, accent],
    ]) {
      const r = u * radius;
      const frame = new T.Mesh(new T.TorusGeometry(r, 0.24, 6, 72), solid(0x1a2230));
      const halo = new T.Mesh(new T.TorusGeometry(r, 0.13, 6, 96), lit(tone));
      for (const ring of [frame, halo]) {
        ring.rotation.x = Math.PI / 2;
        ring.position.y = roof - drop - (ring === halo ? 0.2 : 0);
        ring.name = "Halo";
        group.add(ring);
      }
      for (let k = 0; k < 12; k++) {
        const a = ((k + 0.5) * tau) / 12;
        set.box(Math.sin(a) * r, roof - drop / 2, Math.cos(a) * r, 0.04, drop, 0.04, 0x39465a);
      }
    }
    cube(group, room, set, board, 12.5, accent);
  },

  // Panels of warm light between cables that run from the walls down to a ring
  // over the middle.
  "slung ceiling"(group, room, set, { surface, board }) {
    const { roof, radius, accent } = room;
    const map = surface(1024, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#b98a4a");
      g.addColorStop(0.45, "#8a6233");
      g.addColorStop(1, "#4b3520");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let k = 0; k < 48; k++) {
        const x = (k * w) / 48;
        c.fillStyle = k % 2 ? "#ffffff0e" : "#0000001c";
        c.fillRect(x, 0, w / 48, h);
        c.fillStyle = "#1a120b";
        c.fillRect(x - 1.5, 0, 3, h);
      }
      c.fillStyle = "#1a120b99";
      for (const y of [0.3, 0.55, 0.78]) c.fillRect(0, y * h, w, 3);
    });
    const edge = roof + 0.8,
      dip = 3.1;
    const at = (d) => edge - dip * (1 - (d / (radius + 0.4)) ** 2);
    const profile = [1, 0.8, 0.6, 0.4, 0.24].map((u) => [u * (radius + 0.4), at(u * (radius + 0.4))]);
    group.add(turned(profile, 48, { map, name: "Slung ceiling" }));
    const inner = 0.24 * (radius + 0.4);
    const hub = new T.Mesh(
      new T.CylinderGeometry(inner, inner, 1.5, 48, 1, true),
      solid(0x2a2019, { side: T.DoubleSide }),
    );
    hub.position.y = at(inner) + 0.2;
    const cap = new T.Mesh(new T.CircleGeometry(inner, 48), solid(0x15100d));
    cap.rotation.x = Math.PI / 2;
    cap.position.y = at(inner) + 0.95;
    cap.name = "Ceiling hub";
    group.add(hub, cap);
    for (let k = 0; k < 24; k++) {
      const a = (k * tau) / 24;
      const x = Math.sin(a) * (inner + 0.1),
        z = Math.cos(a) * (inner + 0.1);
      set.glow(x, at(inner) - 0.42, z, 0.5, 0.12, 0.12, 0xffe6b4, a);
      set.flare(x, at(inner) - 0.5, z, 1.5);
    }
    cube(group, room, set, board, 12.5, accent);
  },

  // Eight slopes of boards climb to a lantern on heavy rafters.
  "timber roof"(group, room, set, { surface }) {
    const { roof, radius } = room;
    const map = surface(1024, 512, (c, w, h) => {
      const next = noise(17);
      for (let k = 0; k < 40; k++) {
        const t = 0.72 + 0.5 * next();
        c.fillStyle = `rgb(${112 * t},${78 * t},${46 * t})`;
        c.fillRect(0, (k * h) / 40, w, h / 40 + 1);
        c.fillStyle = "#20140a";
        c.fillRect(0, (k * h) / 40, w, 2);
      }
    });
    const foot = roof - 1.4,
      apex = roof + 7.4,
      out = (radius + 1) / Math.cos(Math.PI / 8),
      top = 3.8;
    const slope = [
      [out, foot],
      [top, apex],
    ];
    group.add(turned(slope, 8, { map, name: "Timber roof" }));
    const rafters = [],
      purlins = [];
    const point = (corner, u) => {
      const r = out + (top - out) * u,
        a = tau / 16 + (corner * tau) / 8;
      return [Math.sin(a) * r, foot + (apex - foot) * u - 0.3, Math.cos(a) * r];
    };
    for (let k = 0; k < 8; k++) {
      rafters.push([point(k, 0), point(k, 1), 0.5, 0.62]);
      const mix = (u, v) => point(k, u).map((n, i) => n + (point(k + 1, u)[i] - n) * v);
      for (const v of [0.25, 0.5, 0.75]) rafters.push([mix(0, v), mix(1, v), 0.2, 0.34]);
      for (const u of [0.02, 0.26, 0.5, 0.74, 0.98]) purlins.push([point(k, u), point(k + 1, u), 0.24, 0.3]);
      // Lamps along the purlins.
      for (const v of [0.2, 0.4, 0.6, 0.8]) {
        const [x, y, z] = mix(0.26, v);
        set.box(x, y - 0.42, z, 0.34, 0.5, 0.34, 0x2b1d10);
        set.glow(x, y - 0.68, z, 0.26, 0.04, 0.26, 0xfff2d8);
        set.flare(x, y - 0.74, z, 2.2);
      }
    }
    group.add(members("Rafters", rafters, solid(0x2f1f12)), members("Purlins", purlins, solid(0x3a2716)));
    const lantern = new T.Mesh(new T.CircleGeometry(top, 8, tau / 16), lit(0x7d8db0));
    lantern.rotation.x = Math.PI / 2;
    lantern.position.y = apex;
    lantern.name = "Roof lantern";
    group.add(lantern);
  },
};

// Four screens back to back showing what the main screen shows, a strip round the foot
// and the cables that carry it.
function cube(group, { roof }, { box, glow }, board, y, accent) {
  const wide = 5,
    tall = 2.8,
    middle = y + 0.55 + tall / 2;
  const art = board("wall", [wide, tall], 0.026);
  const holder = new T.Group();
  holder.name = "Scoreboard";
  for (let k = 0; k < 4; k++) {
    const a = (k * tau) / 4,
      s = Math.sin(a),
      c = Math.cos(a);
    const face = new T.Mesh(new T.PlaneGeometry(wide, tall), art);
    face.position.set(s * (wide / 2 + 0.24), middle, c * (wide / 2 + 0.24));
    face.rotation.y = a;
    face.name = "Scoreboard screen";
    holder.add(face);
    const bar = (up, h, d, colour) =>
      box(s * (wide / 2 + d), up, c * (wide / 2 + d), wide + 2 * d, h, 0.16, colour, a);
    bar(middle - tall / 2 - 0.1, 0.2, 0.18, 0x1b2432);
    bar(middle + tall / 2 + 0.1, 0.2, 0.18, 0x1b2432);
    bar(y + 0.2, 0.36, -0.1, 0x101722);
    glow(s * (wide / 2), y + 0.2, c * (wide / 2), wide - 0.2, 0.14, 0.04, accent, a);
    for (const d of [-1, 1])
      box(
        s * 2 + c * d * 2,
        (roof + middle + 1.6) / 2,
        c * 2 - s * d * 2,
        0.05,
        roof - middle - 1.6,
        0.05,
        0x39465a,
      );
  }
  group.add(holder);
}

// The bars of a flat truss from one side of the hall to the other at `z`,
// parted over the ring.
function trusses(list, { roof, radius }, z, { deep, bay, thick, drop = 0.2 }) {
  const run = Math.sqrt(Math.max(0, (radius + 0.3) ** 2 - z * z)),
    clear = Math.abs(z) < well ? well : 0;
  const top = roof - drop,
    low = top - deep;
  for (const d of clear ? [-1, 1] : [1]) {
    const from = clear ? d * clear : -run,
      to = d * run,
      count = Math.max(2, 2 * Math.round(Math.abs(to - from) / bay / 2));
    if (Math.abs(to) <= clear) continue;
    for (const y of [top, low]) list.push([[from, y, z], [to, y, z + 0.001], thick, thick]);
    for (let i = 0; i < count; i++) {
      const a = from + ((to - from) * i) / count,
        b = from + ((to - from) * (i + 1)) / count;
      list.push([[a, i % 2 ? low : top, z], [b, i % 2 ? top : low, z + 0.001], thick * 0.6, thick * 0.6]);
    }
  }
}

// A flat lining under the roof, seen only from below.
function lining(group, { roof, radius }, map, size, name) {
  const span = Math.max(42, 2 * radius + 12);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(span / size, span / size);
  const mesh = new T.Mesh(new T.PlaneGeometry(span, span), solid(0xffffff, { map }));
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = roof - 0.02;
  mesh.name = name;
  group.add(mesh);
}

// The roofs of the rooms whose feature is something else.
const roofs = {
  // Folded steel sheet on white bar joists.
  "steel deck"(group, room, set, { surface }) {
    const map = surface(128, 128, (c, w) => {
      for (let k = 0; k < 8; k++) {
        const g = c.createLinearGradient(0, k * 16, 0, k * 16 + 16);
        g.addColorStop(0, "#5d6872");
        g.addColorStop(0.45, "#77838e");
        g.addColorStop(0.55, "#4a545d");
        g.addColorStop(1, "#5d6872");
        c.fillStyle = g;
        c.fillRect(0, k * 16, w, 16);
      }
    });
    lining(group, room, map, 2.4, "Steel deck");
    const list = [];
    for (let z = -18; z < room.radius; z += 2.4)
      trusses(list, room, z, { deep: 0.5, bay: 0.8, thick: 0.08, drop: 0.1 });
    group.add(members("Bar joists", list, solid(0xaab2b8)));
  },

  // Boards on heavy beams, with a brace to the wall at both ends.
  "timber beams"(group, room, set, { surface }) {
    const { roof, radius } = room;
    const map = surface(256, 256, (c, w) => {
      const next = noise(23);
      for (let k = 0; k < 16; k++) {
        const t = 0.72 + 0.5 * next();
        c.fillStyle = `rgb(${108 * t},${74 * t},${46 * t})`;
        c.fillRect(k * 16, 0, 16, w);
        c.fillStyle = "#23160c";
        c.fillRect(k * 16, 0, 1.5, w);
      }
    });
    lining(group, room, map, 2.8, "Boarded ceiling");
    const list = [];
    // None over the stage, where a brace would cross the screen.
    for (let z = -9.9; z < radius; z += 2.7) {
      const run = Math.sqrt(Math.max(0, (radius + 0.3) ** 2 - z * z)),
        clear = Math.abs(z) < well ? well : 0;
      for (const d of [-1, 1]) {
        if (run <= clear + 1) continue;
        list.push([[d * clear, roof - 0.24, z], [d * run, roof - 0.24, z + 0.001], 0.32, 0.42]);
        list.push([[d * (run - 1.7), roof - 0.44, z], [d * run, roof - 1.9, z + 0.001], 0.2, 0.24]);
      }
    }
    group.add(members("Timber beams", list, solid(0x4e341f)));
  },

  // Deep steel trusses under dark sheeting, with strips of roof lights showing
  // the evening between them.
  "roof lights"(group, room, set, { surface }) {
    const map = surface(256, 256, (c, w) => {
      c.fillStyle = "#39424e";
      c.fillRect(0, 0, w, w);
      c.fillStyle = "#2c343f";
      for (let k = 0; k < 16; k++) c.fillRect(0, k * 16, w, 7);
      for (const x of [58]) {
        const g = c.createLinearGradient(x, 0, x + 76, 0);
        g.addColorStop(0, "#5e78a8");
        g.addColorStop(0.5, "#93abd4");
        g.addColorStop(1, "#5e78a8");
        c.fillStyle = g;
        c.fillRect(x, 0, 76, w);
        c.fillStyle = "#1c222b";
        for (let k = 0; k <= 4; k++) c.fillRect(x, k * 64 - 2, 76, 4);
        for (let k = 0; k <= 2; k++) c.fillRect(x + k * 38 - 2, 0, 4, w);
      }
    });
    lining(group, room, map, 5.2, "Roof lights");
    const list = [];
    // Shallower towards the stage, and none over it: a video wall needs the height.
    for (let z = -9.2; z < room.radius; z += 4.6)
      trusses(list, room, z, { deep: z < 0 ? 0.45 : 0.95, bay: 1.3, thick: 0.14, drop: 0.12 });
    group.add(members("Roof trusses", list, solid(0x8e4a34)));
  },

  // A shallow painted dome with gilded ribs, sprung from a cornice.
  "painted dome"(group, room, set, { surface }) {
    const { roof, radius } = room;
    const map = surface(1024, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#5a7aa6");
      g.addColorStop(0.6, "#8a7d9c");
      g.addColorStop(1, "#b0745c");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      // Clouds, brushed on.
      const next = noise(41);
      for (let k = 0; k < 150; k++) {
        c.fillStyle = `rgba(236,214,196,${0.05 + 0.09 * next()})`;
        c.beginPath();
        c.ellipse(next() * w, h * (0.25 + 0.6 * next()), 24 + 40 * next(), 6 + 12 * next(), 0, 0, 7);
        c.fill();
      }
      c.fillStyle = "#c9a052";
      for (let k = 0; k < 16; k++) c.fillRect((k * w) / 16 - 6, 0, 12, h);
      c.fillStyle = "#7a5a26";
      for (let k = 0; k < 16; k++) c.fillRect((k * w) / 16 - 1.5, 0, 3, h);
      c.fillStyle = "#c9a052";
      for (const y of [0, 0.3, 0.86]) c.fillRect(0, y * h, w, 9);
      c.fillStyle = "#6e1c26";
      c.fillRect(0, h * 0.9, w, h * 0.1);
      c.fillStyle = "#c9a052";
      for (let k = 0; k < 64; k++) c.fillRect((k * w) / 64 + 4, h * 0.915, 8, h * 0.05);
    });
    // The profile runs from the middle to the wall; the picture's top is the
    // middle.
    const points = [0.14, 0.35, 0.58, 0.78, 0.92, 1].map((u) => [
      (radius + 0.3) * u,
      roof - 0.3 + 3 * (1 - u ** 2.2),
    ]);
    group.add(turned(points.reverse(), 48, { map, name: "Painted dome" }));
    const inner = 0.14 * (radius + 0.3),
      top = roof - 0.3 + 3 * (1 - 0.14 ** 2.2);
    const rose = new T.Mesh(new T.CircleGeometry(inner, 32), solid(0x6e5226));
    rose.rotation.x = Math.PI / 2;
    rose.position.y = top + 0.02;
    rose.name = "Ceiling rose";
    group.add(rose);
    for (let k = 0; k < 20; k++) {
      const a = (k * tau) / 20,
        x = Math.sin(a) * (inner + 0.2),
        z = Math.cos(a) * (inner + 0.2);
      set.glow(x, top - 0.12, z, 0.16, 0.16, 0.16, 0xffe7b8, a);
      set.flare(x, top - 0.2, z, 0.9);
    }
  },
};

export const ceilingNames = Object.keys(ceilings),
  roofNames = Object.keys(roofs);
const builder = (kinds, key) => (scene, room, set, tools) => {
  const name = room.look[key],
    build = kinds[name];
  if (!build) return null;
  const group = new T.Group();
  group.name = name;
  scene.add(group);
  build(group, room, set, tools);
  return group;
};
// Builds what the room's feature hangs from the roof, if it has one of these,
// or the roof itself. Returns the group, or nothing.
export const ceiling = builder(ceilings, "feature");
export const roofing = builder(roofs, "roofing");
