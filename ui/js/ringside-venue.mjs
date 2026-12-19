import * as T from "../vendor/three/three.module.min.js";
import { ramp, rampHeight } from "./ringside-footwork.mjs";
import { inSection, sectorSeats, spectators, staff, standRow } from "./ringside-crowd.mjs";
const tau = 2 * Math.PI;
export function surface(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function mesh(scene, g, m, x, y, z, a = 0) {
  const obj = new T.Mesh(g, m);
  obj.position.set(x, y, z);
  obj.rotation.y = a;
  scene.add(obj);
  return obj;
}
function board(show, banner) {
  const map = surface(2048, banner ? 256 : 896, (c, w, h) => {
    c.fillStyle = "#07101e";
    c.fillRect(0, 0, w, h);
    for (const d of [-1, 1]) {
      c.save();
      c.translate(d < 0 ? 0 : w, 0);
      c.scale(-d, 1);
      const g = c.createLinearGradient(0, 0, w * 0.52, 0);
      g.addColorStop(0, show.colour || "#d4af37");
      g.addColorStop(1, "#101d3400");
      c.fillStyle = g;
      c.fillRect(0, 0, w * 0.5, h);
      for (let j = -2; j < 6; j++) {
        const x = j * w * 0.059;
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + h * 0.32, h / 2);
        c.lineTo(x, h);
        c.strokeStyle = ["#fff5c6", "#ce9923", "#101d34"][Math.abs(j) % 3];
        c.lineWidth = j % 2 ? 14 : 42;
        c.stroke();
      }
      c.restore();
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "italic 1000 " + (banner ? 161 : 218) + "px Arial, sans-serif";
    c.fillStyle = "#fff3d7";
    c.shadowColor = "#020612";
    c.shadowBlur = 16;
    c.shadowOffsetY = 8;
    c.fillText(show.name.toUpperCase(), w / 2, h / 2, w * 0.7);
    if (!banner) {
      c.font = "bold 42px Arial";
      c.fillStyle = "#fbd47c";
      c.fillText("P R O    W R E S T L I N G", w / 2, h * 0.255);
      c.fillText("•    W E E K    " + show.week + "    •", w / 2, h * 0.761);
      for (const y of [h * 0.345, h * 0.649]) c.fillRect(w * 0.245, y, w * 0.51, 5);
    }
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.fillStyle = "#04091b4a";
    for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2);
  });
  // Video walls emit their own light, so lettering stays legible from the far stands
  // and the display pass keeps them lit when the house lights go down.
  const wall = new T.MeshBasicMaterial({ map, fog: false, color: banner ? 0x98a9c0 : 0xd6ddec });
  wall.userData.selfLit = true;
  return wall;
}

// Ballistic sparks share a single draw call. Re-evaluate their positions from
// the clock on every seek so a paused entrance is completely stationary.
function fountains(scene) {
  const count = 464,
    points = new Float32Array(count * 3),
    colors = new Float32Array(count * 3);
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(points, 3);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  const spray = new T.Points(
    geo,
    new T.PointsMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      size: 0.052,
      depthWrite: false,
    }),
  );
  spray.frustumCulled = false;
  const light = new T.PointLight(0xffb864, 0, 7);
  light.position.set(0, 2, -14.3);
  scene.add(spray, light);
  return function animate(frame) {
    const time = frame?.beat?.walk != null ? frame.u * 7 - 1.28 : -1;
    spray.visible = time >= 0 && time < 2.35;
    light.intensity = spray.visible ? 20 * Math.exp(-time * 1.97) : 0;
    if (!spray.visible) return;
    for (let i = 0; i < count; i++) {
      const r = (i * 0.61933) % 1,
        d = i % 2 ? 1 : -1;
      const t = time - ((i * 0.1377) % 1) * 0.85;
      const y = t * (4.4 + 3.7 * r) - 4.905 * t * t;
      const x = d * (2.22 + 0.47 * (i % 3) + t * (r * 2 - 0.61));
      pos.setXYZ(i, x, t < 0 || y < 0 ? -4 : 0.29 + y, -14.98 + Math.sin(i * 123) * 0.88 * t);
      colors.set([1, 0.27 + r * 0.68, 0.055 + r * 0.45], i * 3);
    }
    pos.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };
}

// Cabinet sizes, truss height and lighting follow the booked room. Legacy
// shows can still identify the room by their built-in artwork preset.
const rooms = {
  school: { rows: 3, wings: 1, rig: 5.7, trim: 0xd8ad7c },
  hall: { rows: 6, wings: 2, rig: 6.1, trim: 0xc59d75 },
  fieldhouse: { rows: 9, wings: 3, rig: 6.65, trim: 0x69a2c6 },
  theatre: { rows: 12, wings: 4, rig: 7.2, trim: 0xdd9858 },
  arena: { rows: 30, floor: 4, wings: 5, rig: 7.8, trim: 0x4291bc },
  stadium: { rows: 40, floor: 6, wings: 6, rig: 9.2, trim: 0x549fcf },
};

function drape(theatre) {
  const map = surface(512, 512, (c, w, h) => {
    // Paired folds catch the side lights while the centre stays in shadow.
    for (let x = 0; x < w; x++) {
      const a = x * 0.157 + Math.sin(x * 0.077);
      const falloff = 0.13 + 0.87 * Math.abs((2 * x) / w - 1);
      const light = (0.54 + 0.34 * Math.sin(a) + 0.12 * Math.cos(2 * a)) * falloff;
      c.fillStyle = theatre
        ? `rgb(${6 + 109 * light}, ${5 + 14 * light}, ${10 + 29 * light})`
        : `rgb(${3 + 35 * light}, ${6 + 45 * light}, ${13 + 62 * light})`;
      c.fillRect(x, 0, 1, h);
    }
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#060913e0");
    g.addColorStop(0.65, "#06091300");
    g.addColorStop(1, "#050710a0");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  return new T.MeshBasicMaterial({ map });
}

function decking() {
  const map = surface(512, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [x, color] of [
      [0, "#1e324a"],
      [0.08, "#8a9db2"],
      [0.29, "#48576b"],
      [0.51, "#647284"],
      [0.78, "#415067"],
      [0.94, "#8195af"],
      [1, "#233751"],
    ])
      g.addColorStop(x, color);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // Diamond plate, with different bright/dark edges on alternating stamps.
    for (let row = 0; row < 64; row++) {
      for (let col = 0; col < 32; col++) {
        const x = col * 16 + (row % 2) * 8;
        for (let k = 0; k < 6; k++) {
          const y = row * 8 + (row % 2 ? k : 5 - k);
          c.fillStyle = "#0b132469";
          c.fillRect(x + k, y + 2, 2, 2);
          c.fillStyle = "#ebf7ff61";
          c.fillRect(x + k, y, 2, 1);
        }
      }
    }
    for (let y = 0; y < h; y += 128) {
      c.fillStyle = "#121b28";
      c.fillRect(0, y, w, 2);
      c.fillStyle = "#b1bdcc";
      c.fillRect(0, y + 2, w, 1);
      for (let x = 25; x < w; x += 42) {
        c.fillStyle = "#101721";
        c.fillRect(x, y + 5, 4, 4);
        c.fillStyle = "#899cb0";
        c.fillRect(x + 1, y + 6, 2, 2);
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(1, (ramp.end - ramp.edge) / 3.6);
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, metalness: 0.17, roughness: 0.47 });
}

// The rig can have hundreds of lamps. Expand all their halos toward the
// camera in a single draw, with normal depth testing against opaque scenery.
function halos(scene, lamps) {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  g.setAttribute("source", new T.InstancedBufferAttribute(new Float32Array(lamps), 4));
  g.instanceCount = lamps.length / 4;
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `attribute vec4 source; varying vec2 p;
      void main(){
        p=position.xy*2.;
        vec4 eye=modelViewMatrix*vec4(source.xyz,1.);
        eye.xy+=position.xy*source.w;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `varying vec2 p;void main(){
      float r=length(p);
      float core=1.-smoothstep(.048,.122,r);
      float halo=pow(max(0.,1.-r),4.);
      gl_FragColor=vec4(mix(vec3(.36,.69,1.),vec3(1.),core),core+.7*halo);
    }`,
  });
  const glows = mesh(scene, g, mat, 0, 0, 0);
  glows.frustumCulled = false;
}

const white = 0xe6f6ff,
  steel = 0x344051;

function roomFor(show) {
  const tier = Object.hasOwn(rooms, show.venueTier)
    ? show.venueTier
    : Object.hasOwn(rooms, show.image)
      ? show.image
      : "arena";
  const { rows, floor = 0, wings, rig, trim } = rooms[tier];
  const last = standRow(rows - 1, floor);
  const radius = last.radius + 2.08;
  const roof = Math.max(rig + 1.74, last.y + 5.31);
  const portalWidth = 6.38 + wings * 0.61;
  const stageWidth = portalWidth + wings * 1.71;
  return {
    tier,
    rows,
    floor,
    wings,
    rig,
    trim,
    accent: show.colour || "#d4af37",
    last,
    radius,
    roof,
    portalWidth,
    stageWidth,
  };
}

// Share each material across its entire set, including the curved banners.
function scenery(scene) {
  const chase = [];
  const batch = [],
    panels = [],
    curtains = [],
    walls = [],
    lamps = [];
  const matrix = new T.Object3D();
  function place(list, x, y, z, w, h, d, col, angle = 0, pitch = 0, roll = 0) {
    matrix.position.set(x, y, z);
    matrix.scale.set(w, h, d);
    matrix.rotation.set(pitch, angle, roll, "YXZ");
    matrix.updateMatrix();
    list.push([matrix.matrix.clone(), new T.Color(col)]);
  }
  function instances(list, geometry, material) {
    const set = new T.InstancedMesh(geometry, material, list.length);
    list.forEach(([m, c], i) => {
      set.setMatrixAt(i, m);
      set.setColorAt(i, c);
    });
    scene.add(set);
    return set;
  }
  const box = (...args) => place(batch, ...args);
  const flare = (...args) => lamps.push(...args);
  // The wide camera sits outside the school walls. Only their inner faces
  // should be visible when the replay pans through the building.
  const wall = (x, y, z, width, height, color, angle) =>
    place(walls, x, y, z, width, height, 1, color, angle + Math.PI);
  const panel = (x, y, z, width, height, angle) => place(panels, x, y, z, width, height, 1, white, angle);
  const curtain = (x, y, z, width, height, angle) =>
    place(curtains, x, y, z, width, height, 1, 0xffffff, angle);
  const edgeLight = (x, y, z, color) => place(chase, x, y, z, 0.217, 0.021, 0.113, color, 0, ramp.pitch);
  function finish(show, tier) {
    instances(batch, new T.BoxGeometry(), new T.MeshBasicMaterial());
    instances(walls, new T.PlaneGeometry(), new T.MeshBasicMaterial());
    instances(panels, new T.PlaneGeometry(), board(show, true));
    instances(curtains, new T.PlaneGeometry(), drape(tier === "theatre"));
    halos(scene, lamps);

    const strip = new T.MeshBasicMaterial();
    strip.userData.selfLit = true;
    const lights = instances(chase, new T.BoxGeometry(), strip);
    lights.name = "Entrance edge lights";
    return lights;
  }
  return { box, wall, panel, curtain, flare, edgeLight, finish };
}

// Trim the last two arc segments to the sides of the ramp, instead of
// letting their padded corners and the edge lights occupy the same space.
function barricades({ box }, accent) {
  const step = tau / 24,
    radius = 6.38 / Math.cos(step / 2),
    lane = 1.95;
  const cut = Math.asin(lane / radius);
  for (let j = 0; j < 24; j++) {
    if (j === 11 || j === 12) continue;
    const start = j === 13 ? Math.PI + cut : j * step;
    const end = j === 10 ? Math.PI - cut : (j + 1) * step;
    const a = (start + end) / 2,
      x = Math.sin(a),
      z = Math.cos(a);
    const half = (end - start) / 2,
      width = 2 * radius * Math.sin(half),
      r = radius * Math.cos(half);
    box(x * r, -0.594, z * r, width, 0.89, 0.21, 0x121b2d, a);
    box(x * r, -0.126, z * r, width - 0.022, 0.097, 0.263, 0x40495a, a);
    box(x * (r - 0.109), -0.452, z * (r - 0.109), width - 0.09, 0.51, 0.049, 0x1c273b, a);
    box(x * (r - 0.12), -0.76, z * (r - 0.12), width - 0.07, 0.035, 0.03, accent, a);
    box(x * (r - 0.12), -0.883, z * (r - 0.12), width - 0.18, 0.084, 0.038, steel, a);
  }
  const front = radius * Math.cos(cut);
  const slope = 0.19,
    length = (10 - front) / Math.cos(slope);
  const top = -0.126 + (length * Math.sin(slope)) / 2,
    mid = -(front + 10) / 2;
  for (const d of [-1, 1]) {
    box(lane * d, top - Math.cos(slope), mid - Math.sin(slope), 0.13, 2, length, 0x121b2d, 0, slope);
    box(lane * d, top, mid, 0.193, 0.097, length, 0x40495a, 0, slope);
    box((lane - 0.07) * d, top - 0.19, mid - 0.036, 0.019, 0.037, length, accent, 0, slope);
    for (let i = 0; i <= 4; i++) {
      const at = ((10 - front) * i) / 4,
        height = 0.95 + at * Math.tan(slope);
      box(lane * d, height / 2 - 1.03, -front - at, 0.19, height, 0.084, steel);
    }
  }
}

function grandstands(scene, room, set) {
  const { tier, rows, floor, trim, accent, last, radius, roof } = room;
  const { box, wall, panel, curtain, flare } = set;
  const span = Math.max(42, radius * 2 + 1);
  box(0, -1.18, 0, span, 0.29, span, 0x151d2c);
  // One-sided ceiling keeps the overhead replay camera clear in low halls.
  mesh(
    scene,
    new T.PlaneGeometry(span, span),
    new T.MeshBasicMaterial({ color: 0x040711 }),
    0,
    roof,
    0,
  ).rotation.x = Math.PI / 2;

  // Stepped grandstands share exact rise, run and aisle clearance with the seats.
  for (let r = 0; r < rows; r++) {
    const { radius: rad, y, flat } = standRow(r, floor);
    if (flat) {
      // A folding chair under each fan on the arena floor, set back a
      // little so a seated fan's hips land on it.
      for (let sector = 0; sector < 24; sector++)
        for (const { x, z, angle } of sectorSeats(sector, r, floor)) {
          const out = [Math.sin(angle), Math.cos(angle)];
          box(x - out[0] * 0.08, y + 0.4, z - out[1] * 0.08, 0.44, 0.05, 0.42, 0x262b35, angle);
          box(x + out[0] * 0.17, y + 0.64, z + out[1] * 0.17, 0.42, 0.4, 0.035, 0x1d222b, angle);
        }
      continue;
    }
    for (let k = 0; k < 48; k++) {
      const a = ((k + 0.5) * tau) / 48,
        x = Math.sin(a),
        z = Math.cos(a);
      if (!inSection(x * rad, z * rad)) continue;
      box(rad * x, y - 0.31, rad * z, 0.132 * rad, 0.61, 0.8, r % 2 ? 0x17233a : 0x121a2b, a);
      if (k % 2 === 0) {
        const b = (k * tau) / 48;
        box(Math.sin(b) * (rad - 0.32), y, Math.cos(b) * (rad - 0.32), 0.144, 0.06, 0.16, 0xbb7947, b);
      }
    }
  }
  if (floor) {
    // The lower bowl rises behind a padded wall with an LED ribbon board.
    const { radius: front, y: base } = standRow(floor, floor);
    const r = front - 0.5,
      height = base + 1.15;
    for (let k = 0; k < 32; k++) {
      const a = ((k + 0.5) * tau) / 32,
        x = Math.sin(a),
        z = Math.cos(a);
      if (!inSection(x * r, z * r)) continue;
      const w = 2 * r * Math.sin(Math.PI / 32) + 0.02;
      box(x * r, height / 2 - 1.03, z * r, w, height, 0.16, 0x0d1626, a);
      panel(x * (r - 0.09), height - 1.36, z * (r - 0.09), w - 0.02, 0.46, a + Math.PI);
      box(x * (r - 0.02), height - 1.01, z * (r - 0.02), w, 0.05, 0.24, steel, a);
    }
  }
  for (let j = 0; j < 24; j++) {
    const a = ((j + 0.5) * tau) / 24,
      x = Math.sin(a),
      z = Math.cos(a);
    // Tiers meet at the concourse. Do not build any balcony over the runway.
    for (let start = floor; start < rows; start += 9) {
      const edge = standRow(Math.min(rows, start + 9) - 1, floor),
        r = edge.radius + 1.04,
        y = edge.y + 0.61;
      if (z >= 0 || Math.abs(x * r) > 10.2) {
        box(x * r, y, z * r, r * 0.267, 1.09, 0.52, 0x091422, a);
        for (const d of [-1, 1])
          box(
            x * (r - 0.282),
            y + d * 0.52,
            z * (r - 0.282),
            r * 0.264,
            0.06,
            0.066,
            d > 0 ? accent : trim,
            a,
          );
        if (rows > 6 || j % 3 === 0) panel(x * (r - 0.275), y, z * (r - 0.275), r * 0.258, 0.86, a + Math.PI);
        if (rows >= 9 && j % 2 === 0) flare(x * (r - 0.31), y + 0.45, z * (r - 0.31), 1.57);
      }
    }
    if (z < 0 && Math.abs(x * radius) < Math.min(radius * 0.87, 10.2)) continue;
    const height = roof - last.y;
    if (tier === "theatre") {
      curtain(x * radius, last.y + height / 2, z * radius, radius * 0.265, height, a + Math.PI);
    } else {
      wall(x * radius, last.y + height / 2, z * radius, radius * 0.266, height, 0x101929, a);
      const suite = rows >= 18;
      for (let i = -2; i <= 2; i++) {
        const shift = radius * 0.048 * i;
        const px = x * (radius - 0.12) + z * shift,
          pz = z * (radius - 0.12) - x * shift;
        wall(
          px,
          last.y + 2.56,
          pz,
          radius * 0.041,
          suite ? 1.11 : 1.64,
          (i + j) % 4 ? 0x253446 : 0x38465b,
          a,
        );
        wall(px - x * 0.04, last.y + (suite ? 3.04 : 3.31), pz - z * 0.04, radius * 0.04, 0.045, trim, a);
      }
    }
    wall(x * (radius - 0.31), roof - 0.75, z * (radius - 0.31), radius * 0.266, 0.074, trim, a);
    wall(x * (radius - 0.32), last.y + height / 2, z * (radius - 0.32), 0.125, height, steel, a);
  }

  // Close the backstage gap in smaller venues. Join the curved perimeter
  // beyond the last seat so these walls cannot pass through occupied rows.
  wall(0, roof / 2 - 1.03, -19.81, 20.4, roof + 2.06, 0x101929, Math.PI);
  if (radius < 20) {
    for (const d of [-1, 1]) {
      const start = Math.max(4.98, Math.sqrt(radius * radius - 10.18 ** 2));
      wall(d * 10.18, roof / 2, -(19.81 + start) / 2, 19.81 - start, roof + 2, 0x101929, (d * Math.PI) / 2);
      for (let z = -start - 0.45; z > -18.02; z -= 2) {
        wall(d * 10.08, roof / 2, z, 0.15, roof + 2, steel, (d * Math.PI) / 2);
        wall(d * 10.05, 3.12, z - 1, 1.74, 0.17, trim, (d * Math.PI) / 2);
      }
    }
  }
}

function runway(scene, room, set) {
  const { trim, accent, stageWidth } = room;
  const { box, edgeLight } = set;
  // Use the exact slope sampled by the boots and shadows. The raised rails
  // sit outside both walk lanes. Gaps under the ramp get steel kick plates.
  const centre = (ramp.edge + ramp.end) / 2;
  const length = (ramp.end - ramp.edge) / Math.cos(ramp.pitch);
  const top = rampHeight(centre);
  box(0, ramp.top - 0.97, ramp.edge - 2.7, stageWidth, 1.91, 5.4, 0x121723);
  box(
    0,
    top - 0.18 * Math.cos(ramp.pitch),
    centre - 0.18 * Math.sin(ramp.pitch),
    3.61,
    0.33,
    length,
    0x293649,
    0,
    ramp.pitch,
  );
  const tread = decking();
  mesh(scene, new T.PlaneGeometry(3.6, length), tread, 0, top + 0.001, centre).rotation.x =
    -Math.PI / 2 + ramp.pitch;
  const landing = new T.PlaneGeometry(3.6, 3.6);
  const uv = landing.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / tread.map.repeat.y);
  mesh(scene, landing, tread, 0, ramp.top + 0.001, ramp.edge - 1.8).rotation.x = -Math.PI / 2;

  for (const d of [-1, 1]) {
    box(1.6 * d, top + 0.005, centre, 0.405, 0.034, length, 0x091222, 0, ramp.pitch);
    for (const x of [1.41, 1.77]) {
      const color = x > 1.6 ? trim : accent;
      box(x * d, top + 0.011, centre, 0.033, 0.042, length, color, 0, ramp.pitch);
      box(x * d, 0.292, ramp.edge - 1.1, 0.033, 0.042, 2.2, color);
    }
    for (let i = 0; i < 32; i++) {
      const z = ramp.edge + ((i + 0.5) * (ramp.end - ramp.edge)) / 32;
      edgeLight(1.594 * d, rampHeight(z) + 0.029, z, trim);
      if (i % 2 === 0) {
        const size = rampHeight(z) + 1;
        box(1.67 * d, size / 2 - 1.07, z, 0.24, size, 0.61, 0x141e2e);
      }
    }
  }
}

function entrance(scene, room, set, show) {
  const { wings, trim, accent, portalWidth, stageWidth } = room;
  const { box, panel, curtain, flare } = set;
  // A recessed drape and nested steel portal frame the opening close-up.
  const screenHeight = portalWidth * 0.436;
  const peak = 3.71 + screenHeight;
  curtain(0, 2.09, -17.63, 4.5, 3.66);
  box(0, 2.07, -17.74, portalWidth, 3.72, 0.16, 0x060913);
  box(0, 3.55, -16.81, portalWidth, 0.29, 0.76, steel);
  box(0, 3.57, -16.41, 4.26, 0.054, 0.043, accent);
  box(0, 3.71 + screenHeight / 2, -16.93, portalWidth + 0.19, screenHeight + 0.15, 0.48, 0x070915);
  mesh(
    scene,
    new T.PlaneGeometry(portalWidth, screenHeight),
    board(show, false),
    0,
    3.71 + screenHeight / 2,
    -16.668,
  ).name = "Main screen";
  for (const d of [-1, 1]) {
    const side = portalWidth / 2 - 1.77;
    const edge = stageWidth / 2 - 1.8;
    const mid = d * (1.8 + edge / 2);
    for (const y of [-0.83, 0.18]) box(mid, y, ramp.edge + 0.04, edge, 0.074, 0.15, steel);
    box(mid, 0.08, ramp.edge + 0.04, edge, 0.028, 0.056, trim);
    const cells = Math.ceil(edge / 0.84);
    for (let i = 0; i < cells; i++) {
      const x = d * (1.8 + (edge * (i + 0.5)) / cells);
      box(x, -0.41, ramp.edge + 0.033, 0.057, 0.77, 0.057, steel);
      box(x, -0.07, ramp.edge + 0.076, 0.154, 0.062, 0.074, accent);
    }
    box((1.77 + side / 2) * d, 1.87, -17.05, side, 3.19, 0.67, 0x0b1324);
    box(2.02 * d, 1.87, -16.58, 0.49, 3.2, 0.44, steel);
    box(2.02 * d, 1.87, -16.33, 0.346, 3.2, 0.085, 0x081222);
    for (const x of [1.81, 2.23]) box(x * d, 1.87, -16.29, 0.044, 3.2, 0.106, accent);
    for (let i = 0; i < 7; i++) {
      const y = 0.57 + i * 0.44;
      box(d * 2.02, y, -16.23, 0.259, 0.244, 0.128, 0x192538);
      box(d * 2.02, y, -16.15, 0.155, 0.147, 0.074, white);
      flare(d * 2.02, y, -16.087, 1.53);
      for (const v of [-1, 1])
        box(
          d * (2.26 + side * 0.44),
          y + v * 0.1,
          -16.64,
          side - 0.58,
          0.046,
          0.09,
          i % 3 ? trim : accent,
          0,
          0,
          d * v * 0.16,
        );
    }
    // Splayed pylons step down from the main wall toward the crowd.
    for (let i = 0; i < wings; i++) {
      const x = d * (portalWidth / 2 + 0.4 + i * 0.866),
        z = -16 + i * 0.506;
      const height = peak - 0.54 - i * 0.46,
        yaw = -d * 0.52;
      box(x, height / 2 - 0.37, z, 0.94, height + 1.32, 0.65, 0x101b30, yaw);
      for (const v of [-1, 1])
        box(
          x + d * v * 0.345,
          height / 2 + 0.286,
          z + 0.44 + v * 0.2,
          0.05,
          height,
          0.071,
          v > 0 ? trim : accent,
          yaw,
        );
      for (let k = 0; k < 19; k++) {
        const y = 0.46 + ((height - 0.32) * k) / 19;
        box(
          x,
          y,
          z + 0.413,
          0.548,
          height * 0.027,
          0.085,
          k % 5 === i ? white : (i + k) % 4 ? 0x2b4867 : accent,
          yaw,
        );
      }
      flare(x, height + 0.14, z + 0.51, 2.34);
    }
    if (wings > 2) {
      const x = d * ((portalWidth + (wings - 1) * 0.866) / 2);
      const z = -15.22 + (wings - 1) * 0.253;
      box(x, 2.49, z, wings * 0.96, 1.14, 0.12, steel, -d * 0.52);
      panel(x, 2.49, z + 0.106, wings * 0.94, 1.034, -d * 0.52);
    }
    for (let j = 0; j < 3; j++) {
      const x = d * (2.22 + j * 0.47);
      box(x, 0.386, -14.98, 0.36, 0.202, 0.37, 0x222a35);
      box(x, 0.42, -14.78, 0.228, 0.082, 0.058, white);
      flare(x, 0.42, -14.735, 1.31);
    }
  }
}

function truss(scene, room, set) {
  const { rig, roof, wings, rows } = room;
  const { box, flare } = set;
  // The truss hangs from paired cables. Brace ends and spot fixtures
  // share the same sector transform, including the smaller local halls.
  const beams = [];
  const cone = new T.ConeGeometry(1.64, 10, 14, 1, true);
  const haze = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying float h;varying vec3 n,v;void main(){
      h=uv.y;n=normalMatrix*normal; vec4 eye=modelViewMatrix*vec4(position,1.);
      v=eye.xyz;gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `varying float h;varying vec3 n,v;void main(){
     float f=abs(dot(normalize(n),normalize(v)));
     gl_FragColor=vec4(.41,.68,1.,f*h*h*.304);}`,
  });
  const sectors = 10 + 2 * wings,
    ringRadius = 6.1 + wings * 0.86;
  const width = ringRadius * 2 * Math.tan(Math.PI / sectors);
  for (let j = 0; j < sectors; j++) {
    const a = (tau * j) / sectors,
      x = Math.sin(a),
      z = Math.cos(a);
    // Low rooms have side banks instead of a closed truss in the wide shot.
    if (rows <= 12 && Math.abs(z) > 0.65) continue;
    for (const y of [rig - 0.49, rig]) box(x * ringRadius, y, z * ringRadius, width, 0.093, 0.26, steel, a);
    if (j % 2 === 0) {
      const drop = roof - rig;
      for (const d of [-1, 1]) {
        box(x * ringRadius + z * d, rig + drop / 2, z * ringRadius - x * d, 0.035, drop, 0.035, steel, a);
      }
    }
    for (let i = -2; i <= 2; i++) {
      const offset = (i * width) / 5;
      const px = x * ringRadius + z * offset,
        pz = z * ringRadius - x * offset;
      box(
        px,
        rig - 0.25,
        pz,
        0.065,
        Math.hypot(width / 5, 0.5),
        0.111,
        0x435268,
        a,
        0,
        (i % 2 ? 1 : -1) * Math.atan(width / 2.5),
      );
      if (z > -0.91 && (i === 0 || (rows >= 9 && i % 2 === 0))) {
        box(px, rig - 0.773, pz, 0.43, 0.42, 0.43, 0x1e2938, a, 0.61);
        box(px - x * 0.204, rig - 0.92, pz - z * 0.204, 0.29, 0.19, 0.22, white, a, 0.61);
        flare(px - x * 0.39, rig - 1.07, pz - z * 0.39, 2.83);
      }
    }
    if (j % 2 === 0 && z > -0.91 && rows >= 9) {
      const pivot = new T.Group();
      pivot.position.set(x * (ringRadius - 0.39), rig - 1.07, z * (ringRadius - 0.39));
      scene.add(pivot);
      mesh(pivot, cone, haze, 0, -5, 0);
      beams.push([pivot, a]);
    }
  }
  return beams;
}

// The commentary desk and the timekeeper's table sit at ringside on the two
// far sides, clear of the ramp, the steps and the action. A camera crew
// works the foot of the ramp and security faces the crowd at the barricade.
function ringside(scene, set, audience) {
  const { box, panel } = set;
  const seated = [],
    standing = [];
  // Seeds the crowd shader turns into a bare head and a shirt collar.
  const looks = [0.061, 0.187, 0.326, 0.452, 0.633, 0.781, 0.904];
  const suits = [0x1a1f2b, 0x272e3c, 0x14171e];
  function table(heading, length, crew, bell) {
    // Out from the ring, then along the table.
    const at = (out, along) => [
      Math.sin(heading) * out + Math.cos(heading) * along,
      Math.cos(heading) * out - Math.sin(heading) * along,
    ];
    const [cx, cz] = at(5, 0);
    box(cx, -0.64, cz, length, 0.78, 0.7, 0x0b111c, heading);
    box(cx, -0.24, cz, length + 0.06, 0.04, 0.76, 0x2a3240, heading);
    const [px, pz] = at(4.64, 0);
    panel(px, -0.66, pz, length - 0.1, 0.56, heading + Math.PI);
    for (let i = 0; i < crew; i++) {
      const along = (i - (crew - 1) / 2) * (length / crew);
      const [mx, mz] = at(5.08, along);
      box(mx, -0.09, mz, 0.42, 0.27, 0.035, 0x1b2230, heading);
      const [gx, gz] = at(5.1, along);
      box(gx, -0.09, gz, 0.38, 0.23, 0.01, 0x79a7d8, heading);
      const [sx, sz] = at(5.66, along);
      seated.push({
        x: sx,
        y: -1.03,
        z: sz,
        facing: heading + Math.PI,
        shirt: suits[i % 3],
        look: looks[(i * 3 + crew) % looks.length],
      });
    }
    if (bell) {
      const [bx, bz] = at(4.9, length / 2 - 0.22);
      box(bx, -0.2, bz, 0.2, 0.05, 0.2, 0x2a3240, heading);
      box(bx, -0.12, bz, 0.13, 0.11, 0.13, 0xd2a43c, heading);
    }
  }
  table((-3 * Math.PI) / 4, 2.5, 3, false);
  table((3 * Math.PI) / 4, 1.5, 2, true);
  // Shoulder cameras either side of the foot of the ramp.
  for (const d of [-1, 1]) {
    const x = d * 2.55,
      z = -5.35;
    const facing = Math.atan2(-x, -z);
    standing.push({ x, y: -1.03, z, facing, shirt: 0x111318, look: looks[d > 0 ? 1 : 4] });
    const fx = Math.sin(facing),
      fz = Math.cos(facing);
    box(x + fz * 0.21 + fx * 0.12, 0.5, z - fx * 0.21 + fz * 0.12, 0.17, 0.21, 0.52, 0x15181e, facing);
    box(x + fz * 0.21 + fx * 0.4, 0.5, z - fx * 0.21 + fz * 0.4, 0.1, 0.1, 0.06, 0x3c4656, facing);
  }
  // Security at the barricade, backs to the ring.
  for (const d of [-1, 1])
    standing.push({
      x: d * 5.92,
      y: -1.03,
      z: 0.9,
      facing: Math.atan2(d, 0.15),
      shirt: 0x0f1013,
      look: looks[5 + (d > 0)],
    });
  staff(scene, audience, seated, false);
  staff(scene, audience, standing, true);
}

export function venue(scene, show) {
  const room = roomFor(show);
  const { tier, rows, floor, trim } = room;
  const motion = globalThis.window?.RingmasterMotion?.enabled() ?? false;
  const audience = spectators(scene, { rows, floor, colour: show.colour });
  scene.background = new T.Color(0x050913);
  // Thin the haze as the bowl grows so the far stands still read.
  scene.fog = new T.FogExp2(0x061126, 0.036 * Math.min(1, 23.8 / room.radius));

  const set = scenery(scene);
  grandstands(scene, room, set);
  barricades(set, room.accent);
  runway(scene, room, set);
  entrance(scene, room, set, show);
  const beams = truss(scene, room, set);
  ringside(scene, set, audience);
  const lights = set.finish(show, tier);
  const pyro = motion ? fountains(scene) : null;
  const dim = new T.Color(trim),
    lit = new T.Color(0xffdd93),
    lamp = new T.Color();
  let chasing = false;
  return {
    tier,
    rows,
    count: audience.count,
    animate(t, heat, sample) {
      pyro?.(sample);
      audience.animate(t, heat, sample);
      if (!motion) t = 0;
      const walking = motion && sample?.beat?.walk != null;
      if (walking || chasing) {
        for (let i = 0; i < 32; i++) {
          const pulse = walking ? Math.pow((1 + Math.cos(i * 0.56 - t * 6.4)) * 0.5, 5) : 0;
          lamp.copy(dim).lerp(lit, pulse);
          lights.setColorAt(i, lamp);
          lights.setColorAt(i + 32, lamp);
        }
        lights.instanceColor.needsUpdate = true;
        chasing = walking;
      }
      for (const [pivot, angle] of beams)
        pivot.rotation.set(
          0.65 + Math.sin(t * 0.62 + angle) * 0.233,
          angle + 0.39 * Math.cos(t * 0.52 + angle),
          0,
          "YXZ",
        );
    },
  };
}
