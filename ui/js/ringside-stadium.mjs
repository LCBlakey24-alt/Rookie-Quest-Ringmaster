// The open-air stadium: a football ground with the ring towards one end, a long
// ramp up to a stage at the other, blocks of chairs over the pitch and a bowl of
// two tiers all the way round under a dusk sky. Everything is in the hall's own
// axes, like the other rooms.
import * as T from "../vendor/three/three.module.min.js";
import { bayPoint, bays, clearance, facing, parts, reach } from "./hall-plan.mjs";
import { eachSeat } from "./ringside-crowd.mjs";
import { ramp } from "./ringside-footwork.mjs";

const ground = -1.03;

// The stage stands this much further from the ring than in a hall, and the ramp
// climbs to it at the same slope all the way.
export const longRamp = { run: 22, rise: 22 * Math.tan(ramp.pitch) };

// The bowl is drawn out from a rectangle on the pitch. Distances run from its
// edge, so `front` is also the corner radius of the wall round the pitch.
const half = 14,
  ends = [-38, 14];
export const bowl = {
  shape: {
    core: [
      [half, ends[1]],
      [half, ends[0]],
      [-half, ends[0]],
      [-half, ends[1]],
    ],
    depth: 0,
  },
  front: 9,
  tiers: [
    { rows: 18, distance: 10, y: 0.5, run: 0.8, rise: 0.42 },
    { rows: 26, distance: 24.2, y: 11.6, run: 0.8, rise: 0.52 },
  ],
  back: 45.4,
  // The roof covers the upper tier and leaves the pitch and the lower tier open
  // to the sky.
  canopy: { inner: 33.5, outer: 47.5, y: 29.6, fall: 0.9 },
};
// An old football ground has four separate stands, one along each side, and
// nothing in the corners but the floodlight pylons.
const corner = (x, z) => Math.abs(x) > half + 1.2 && (z > ends[1] + 1.2 || z < ends[0] - 1.2);
const pylons = [-1, 1].flatMap((d) => [
  { x: d * (half + 19), z: ends[1] + 19 },
  { x: d * (half + 19), z: ends[0] - 19 },
]);
// How close to the middle of the pitch the chairs come at the stage end, and
// how much of the bowl the stage hides.
const floorEnd = -(8.4 + longRamp.run),
  masked = { x: 15, z: -44 };
// The four masts that carry the lighting truss, by their heading from the ring.
export const masts = { headings: [62, 118, -62, -118].map((d) => (d * Math.PI) / 180), out: 1.15 };
const mastSpots = (shape, distance) =>
  masts.headings.map((a) => {
    const far = reach(shape, distance, a);
    return { x: Math.sin(a) * far, z: Math.cos(a) * far, yaw: facing(shape, distance, a) + Math.PI };
  });

// Rows of folding chairs round the barricade in blocks of eight, out to the
// edge of the pitch, then the two tiers.
// `high` is a walkway over their heads, which they can stand close up to.
export function stadiumPlan({ shape, out = 0, kind = "bowl", high = false }) {
  const gaps = kind === "stands";
  const floor = [];
  for (let row = 0; ; row++) {
    const distance = 7.05 + out + row * 0.72 + Math.floor((row + 2) / 8) * 1.5;
    if (distance > -floorEnd) break;
    floor.push({ row, distance, y: ground, flat: true, near: distance < 9.6 + out });
  }
  // The masts stand in the first gangway across the floor.
  const mast = floor[5].distance + masts.out;
  const spots = mastSpots(shape, mast);
  const onFloor = (x, z) =>
    z > floorEnd &&
    clearance(bowl.shape, bowl.front - 1.7, x, z) < 0 &&
    (z > 0 || Math.abs(x) > (z < -11 && !high ? 3.3 : 2.45)) &&
    spots.every((at) => Math.hypot(at.x - x, at.z - z) > 1);
  const inBowl = (tier) => (x, z) =>
    (tier > 0 || z > masked.z || Math.abs(x) > masked.x) && !(gaps && corner(x, z));
  const stands = [{ shape, bays: bays(shape), rows: floor, open: onFloor }];
  const cut = bays(bowl.shape, { wide: 8.4, turn: Math.PI / 14 });
  let row = floor.length;
  bowl.tiers.forEach(({ rows, distance, y, run, rise }, tier) =>
    stands.push({
      shape: bowl.shape,
      bays: cut,
      open: inBowl(tier),
      rows: Array.from({ length: rows }, (_, k) => ({
        row: row++,
        distance: distance + k * run,
        y: y + k * rise,
        tier,
        near: false,
      })),
    }),
  );
  return {
    open: onFloor,
    stands,
    mast,
    // Whole figures near the ring and beside the ramp, where a camera gets close.
    // The rest of the ground is far enough away for a flat one.
    detail: ({ near }, x, z) =>
      near ? "near" : Math.hypot(x, z) < 15.5 || (z < 0 && z > floorEnd && Math.abs(x) < 8) ? "mid" : "far",
  };
}

// Sweep a profile of (distance, height) all the way round a plan, one colour to
// a strip. Returns a single mesh, however many steps the profile has. A strip's
// picture is about `wide` metres long, and goes round a whole number of times.
function sweep(shape, strips, { material, name, turn = Math.PI / 30, keep = () => true }) {
  const spine = [];
  for (const { at, end, from, to } of parts(shape)) {
    if (end) continue;
    const count = Math.max(1, Math.ceil((to - from) / turn));
    for (let k = 0; k <= count; k++) spine.push([...at, from + ((to - from) * k) / count]);
  }
  spine.push(spine[0]);
  const position = [],
    colour = [],
    uv = [],
    index = [];
  const at = ([x, z, a], d) => [x + Math.sin(a) * d, z + Math.cos(a) * d];
  for (const { from, to, tone, wide = 1 } of strips) {
    const c = new T.Color(tone);
    const whole = spine.slice(1).reduce((sum, one, i) => {
      const [a, b] = [at(spine[i], from[0]), at(one, from[0])];
      return sum + Math.hypot(b[0] - a[0], b[1] - a[1]);
    }, 0);
    const length = wide === 1 ? 1 : whole / Math.max(1, Math.round(whole / wide));
    let along = 0;
    for (let i = 0; i + 1 < spine.length; i++) {
      const a = at(spine[i], from[0]),
        b = at(spine[i + 1], from[0]),
        p = at(spine[i], to[0]),
        q = at(spine[i + 1], to[0]);
      const run = Math.hypot(b[0] - a[0], b[1] - a[1]);
      along += run;
      if (run < 1e-6 || !keep((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      const n = position.length / 3;
      position.push(a[0], from[1], a[1], b[0], from[1], b[1], q[0], to[1], q[1], p[0], to[1], p[1]);
      // Reads the right way round from inside.
      uv.push((run - along) / length, 0, -along / length, 0, -along / length, 1, (run - along) / length, 1);
      for (let k = 0; k < 4; k++) colour.push(c.r, c.g, c.b);
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colour, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const mesh = new T.Mesh(g, material);
  mesh.name = name;
  return mesh;
}

// Lit rooms behind glass, one every few metres, with a few left dark.
function windows(surface) {
  const map = surface(1024, 128, (c, w, h) => {
    c.fillStyle = "#0a0e16";
    c.fillRect(0, 0, w, h);
    let seed = 11;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const count = 16,
      wide = w / count;
    for (let i = 0; i < count; i++) {
      const warmth = 0.45 + 0.55 * next();
      if (next() < 0.16) continue;
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, `rgba(255,214,150,${warmth})`);
      g.addColorStop(0.55, `rgba(232,150,70,${0.8 * warmth})`);
      g.addColorStop(1, `rgba(90,50,30,${0.75 * warmth})`);
      c.fillStyle = g;
      c.fillRect(i * wide + 3, 12, wide - 6, h - 26);
      // Somebody at the glass.
      for (let k = 0; k < 3; k++) {
        if (next() < 0.35) continue;
        const x = i * wide + 10 + next() * (wide - 20);
        c.fillStyle = "rgba(20,16,22,0.8)";
        c.beginPath();
        c.arc(x, 68, 4.4, 0, 7);
        c.fill();
        c.fillRect(x - 6, 73, 12, 40);
      }
    }
  });
  map.wrapS = T.RepeatWrapping;
  return map;
}

// Dusk over the open roof: the last of the sun beyond the stage, and thin cloud
// lit from below. Drawn with alpha at a half, the feed's mark for a surface with
// its own light. It never moves.
function sky() {
  const mesh = new T.Mesh(
    new T.SphereGeometry(150, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `varying vec3 way;void main(){way=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 way;
      float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      float cloud(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(7.3,3.1);a*=.5;}return v;}
      void main(){
        vec3 d=normalize(way);
        float up=max(0.,d.y), sun=.5-.5*d.z/max(.05,length(d.xz));
        vec3 low=mix(vec3(.42,.25,.44),vec3(1.,.50,.24),sun*sun);
        vec3 mid=mix(vec3(.21,.17,.38),vec3(.62,.27,.40),sun);
        vec3 c=mix(low,mid,smoothstep(.15,.42,up));
        c=mix(c,vec3(.115,.12,.30),smoothstep(.36,.8,up));
        // Streaks of cloud on a flat layer overhead.
        vec2 at=d.xz/(up+.1);
        float n=cloud(at*vec2(.9,2.1)+vec2(3.,1.));
        float streak=smoothstep(.40,.62,n)*smoothstep(.04,.14,up);
        vec3 lit=mix(vec3(.30,.20,.36),vec3(1.,.62,.36),sun*(1.-smoothstep(.3,.7,up)));
        c=mix(c,mix(vec3(.20,.13,.27),lit,smoothstep(.62,.42,n)),streak*.8);
        gl_FragColor=vec4(c*.82,.5);
      }`,
    }),
  );
  mesh.position.set(0, -6, -12);
  mesh.name = "Dusk sky";
  mesh.renderOrder = -1;
  return mesh;
}

export function stadium(scene, room, set, { surface, board, shaft }) {
  const { trim, accent, mast, shape, stands, hall } = room;
  const gaps = hall === "stands",
    keep = gaps ? (x, z) => !corner(x, z) : undefined;
  const { box, panel, flare, stepLight } = set;
  const { shape: round, front, tiers, back, canopy } = bowl;
  const group = new T.Group();
  group.name = "Stadium";
  const above = hall === "dome" ? dome() : sky();
  scene.add(group, above);

  // The pitch, and the boards laid over it for the chairs.
  const middle = (ends[0] + ends[1]) / 2;
  box(
    0,
    ground - 0.2,
    middle,
    2 * (half + front) + 2,
    0.3,
    ends[1] - ends[0] + 2 * front + 2,
    room.look.ground,
  );
  const cover = 2 * (half + front) - 3.2;
  box(
    0,
    ground - 0.1,
    (ends[1] + front - 1.6 + floorEnd) / 2,
    cover,
    0.13,
    ends[1] + front - 1.6 - floorEnd,
    0x252c36,
  );

  // Chairs under everybody on the floor.
  const plan = stands[0];
  eachSeat(plan, ({ x, z, angle }, line) => {
    if (room.detail(line, x, z) === "far") return;
    const s = Math.sin(angle),
      c = Math.cos(angle);
    box(x - s * 0.08, ground + 0.4, z - c * 0.08, 0.44, 0.05, 0.42, 0x262b35, angle);
    box(x + s * 0.17, ground + 0.64, z + c * 0.17, 0.42, 0.4, 0.035, 0x1d222b, angle);
  });

  // The steps of both tiers, the wall round the pitch, the boxes and the back of
  // the ground, swept round in one piece.
  const strips = [{ from: [front, ground - 0.05], to: [front, 0.36], tone: 0x141d2b }];
  tiers.forEach(({ rows, distance, y, run, rise }, tier) => {
    let last = tier ? [distance - 0.7, y - 1.9] : [front, 0.36];
    if (tier) strips.push({ from: last, to: [distance - 0.7, y + 0.35], tone: 0x101826 });
    if (tier) last = [distance - 0.7, y + 0.35];
    const lip = [distance - 0.46, y];
    strips.push({ from: last, to: lip, tone: 0x2a3548 });
    for (let k = 0; k < rows; k++) {
      const d = distance - 0.46 + k * run,
        h = y + k * rise,
        shade = 1 - (0.35 * k) / rows;
      const paint = (hex) => new T.Color(hex).multiplyScalar(shade).getHex();
      strips.push({ from: [d, h], to: [d + run, h], tone: paint(k % 2 ? 0x323e53 : 0x2b364a) });
      strips.push({ from: [d + run, h], to: [d + run, h + rise], tone: paint(0x1b2434) });
    }
  });
  const [lower, upper] = tiers;
  const top = (t) => [t.distance - 0.46 + t.rows * t.run, t.y + t.rows * t.rise];
  const [ld, ly] = top(lower),
    [ud, uy] = top(upper);
  strips.push({ from: [ld, ly], to: [ld + 1.6, ly], tone: 0x2a3344 });
  // The underside of the upper tier closes over the boxes.
  strips.push({ from: [upper.distance - 0.7, upper.y - 1.9], to: [ld + 1.6, upper.y - 1.7], tone: 0x0c121c });
  strips.push({ from: [ud, uy], to: [back, uy], tone: 0x1d2636 });
  strips.push({ from: [back, uy], to: [back, canopy.y + 0.4], tone: 0x141b29 });
  const flat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  group.add(sweep(round, strips, { material: flat, name: "Stadium bowl", keep }));

  const glass = new T.MeshBasicMaterial({ map: windows(surface), side: T.DoubleSide, fog: false });
  glass.userData.selfLit = true;
  group.add(
    sweep(round, [{ from: [ld + 1.6, ly], to: [ld + 1.6, upper.y - 1.7], tone: 0xffffff, wide: 46 }], {
      material: glass,
      name: "Stadium boxes",
      keep,
    }),
  );
  // Advertising boards run round the pitch wall and the front of the upper tier.
  const strip = (d, y, h, kept) => {
    // One length of the ribbon is sixteen times as long as it is high.
    const wide = 16 * h;
    const material = board("ribbon", [wide, h], 0.05);
    material.side = T.DoubleSide;
    return sweep(round, [{ from: [d, y], to: [d, y + h], tone: 0xffffff, wide }], {
      material,
      name: "Ribbon board",
      keep: kept,
    });
  };
  group.add(strip(front - 0.05, -0.72, 0.86), strip(upper.distance - 0.76, upper.y - 1.45, 1.3, keep));
  if (gaps) corners(group, set, strips);

  // Gangways between the bays, with a steady lamp every few steps.
  for (const { bays: cut, rows, open } of stands.slice(1))
    for (const bay of cut)
      rows.forEach(({ distance, y }, r) => {
        const { x, z, angle } = bayPoint(bay, distance - 0.2, 0);
        if (!open(x, z)) return;
        box(x, y + 0.02, z, 0.62, 0.05, 0.5, 0x56627a, angle);
        if (r % 3 === 1) stepLight(x, y + 0.06, z, angle);
      });
  // The bank of seats behind the stage is covered over.
  const hidden = { x: 0, z: ends[0] - front - 0.6 };
  box(0, (ly + ground) / 2, hidden.z + 0.2, 2 * masked.x, ly - ground, 0.3, 0x0a0f18);

  // Under a dome the lights stop at the cloth.
  const beams = searchlights(group, room, shaft, hall === "dome" ? 40 : 62);
  roof(group, set, { trim, keep });
  masted(set, room, mast, shape, { accent, flare, panel });
  return (t, colour, wash) => {
    beams(t, colour, wash);
    above.userData.light?.(colour, wash);
  };
}

// The ends of the four stands are walled in brick, with a pylon of lamps in
// each open corner and the town beyond.
function corners(group, { box, flare }, strips) {
  // The outline of a stand, from the steps it is made of.
  const outline = strips.map(({ to }) => to);
  const end = new T.Shape();
  end.moveTo(bowl.front, ground);
  end.lineTo(...strips[0].to);
  for (const [d, y] of outline.slice(1)) end.lineTo(d, y);
  end.lineTo(bowl.back, ground);
  const wall = new T.ShapeGeometry(end);
  const brick = new T.MeshBasicMaterial({ color: 0x4a2a26, side: T.DoubleSide });
  for (const x of [-1, 1])
    for (const z of [0, 1]) {
      const out = z ? 1 : -1,
        at = ends[z ? 1 : 0] + 1.2 * out;
      // One end of the stand along the side, and one of the stand behind it.
      const side = new T.Mesh(wall, brick);
      side.position.set(x * half, 0, at);
      side.scale.x = x;
      const behind = new T.Mesh(wall, brick);
      behind.position.set(x * (half + 1.2), 0, ends[z ? 1 : 0]);
      behind.rotation.y = -out * (Math.PI / 2);
      side.name = behind.name = "Stand end";
      group.add(side, behind);
      // A low wall and hoardings close the corner itself.
      box(
        x * (half + 12),
        ground + 1.7,
        ends[z ? 1 : 0] + out * 12,
        34,
        3.4,
        0.4,
        0x3a2422,
        (x * out * Math.PI) / 4,
      );
    }
  const steel = 0x8794a6,
    tall = 40;
  for (const { x, z } of pylons) {
    const yaw = Math.atan2(-x, -12 - z),
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    const count = 13,
      step = tall / count;
    const wide = (y) => 1.7 - (1.05 * y) / tall;
    for (const across of [-1, 1])
      for (const out of [-1, 1])
        for (let k = 0; k < count; k++) {
          const w = wide((k + 0.5) * step);
          box(
            x + c * across * w + s * out * w,
            ground + (k + 0.5) * step,
            z - s * across * w + c * out * w,
            0.2,
            step + 0.05,
            0.2,
            steel,
            yaw,
          );
        }
    for (let k = 0; k < count; k++) {
      const y = ground + (k + 0.5) * step,
        w = wide((k + 0.5) * step),
        lean = Math.atan2(2 * w, step) * (k % 2 ? 1 : -1);
      for (const out of [-1, 1]) {
        box(x + s * out * w, y, z + c * out * w, 0.12, Math.hypot(2 * w, step), 0.12, steel, yaw, 0, lean);
        box(x + s * out * w, y + step / 2, z + c * out * w, 2 * w, 0.14, 0.14, steel, yaw);
        box(x + c * out * w, y + step / 2, z - s * out * w, 0.14, 0.14, 2 * w, steel, yaw);
      }
    }
    const top = ground + tall + 2.6;
    box(x, top, z, 7.4, 6, 0.4, 0x1a222e, yaw, 0.2);
    for (let u = 0; u < 6; u++)
      for (let v = 0; v < 5; v++) {
        const across = (u - 2.5) * 1.16,
          up = (v - 2) * 1.12,
          out = 0.34 - up * 0.2;
        const px = x + c * across + s * out,
          pz = z - s * across + c * out;
        box(px, top + up, pz, 0.92, 0.88, 0.1, 0xfbfdff, yaw, 0.2);
        flare(px + s * 0.2, top + up, pz + c * 0.2, 4.6);
      }
  }
}

// A roof of white cloth over the whole ground, in long panels held by cables.
// Lamps on the canopy light it from below, and it takes the entrance colour.
function dome() {
  const uniforms = { colour: { value: new T.Color(1, 1, 1) }, wash: { value: 0 } };
  const middle = (ends[0] + ends[1]) / 2;
  const mesh = new T.Mesh(
    new T.SphereGeometry(1, 64, 24, 0, 2 * Math.PI, 0, Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      fog: false,
      vertexShader: `varying vec3 way;void main(){way=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 colour;uniform float wash;varying vec3 way;
      // Lines at every whole number, a fixed share of the cell wide.
      float line(float v,float w){float f=abs(fract(v+.5)-.5),e=fwidth(v);return 1.-smoothstep(w,w+1.5*e,f);}
      void main(){
        // Cables cross on the slant and pillow the cloth between them.
        vec2 at=way.xz*7.2;
        vec2 p=vec2(at.x+at.y,at.x-at.y)*.7071;
        vec2 cell=fract(p)-.5;
        float pillow=1.-1.5*dot(cell,cell);
        float cable=max(line(p.x,.028),line(p.y,.028));
        float rim=1.-way.y;
        // Uplights every few degrees round the edge.
        float a=atan(way.x,way.z);
        float lamps=.72+.28*cos(a*24.);
        float light=.30+.44*rim*rim*mix(1.,lamps,rim)+.05*pillow;
        vec3 cloth=mix(vec3(.80,.88,1.),vec3(1.,.97,.90),rim);
        vec3 c=cloth*light*mix(1.,.62,cable);
        c=mix(c,c*(.32+.95*colour),wash*.78);
        gl_FragColor=vec4(c,.5);
      }`,
    }),
  );
  const { outer, y } = bowl.canopy;
  mesh.scale.set(half + outer + 0.5, 19, (ends[1] - ends[0]) / 2 + outer + 0.5);
  mesh.position.set(0, y - 1.5, middle);
  mesh.name = "White dome";
  mesh.userData.light = (colour, wash) => {
    if (colour) uniforms.colour.value.setRGB(...colour);
    uniforms.wash.value = colour ? wash : 0;
  };
  return mesh;
}

// Six searchlights stand behind the stage and cross over it into the dusk. They
// take the entrance colour and swing slowly, only with motion allowed.
function searchlights(group, { run, rise, stageWidth }, shaft, reachUp) {
  const tint = new T.Color(0.62, 0.78, 1),
    uniforms = { tint: { value: tint.clone() }, glow: { value: 0.2 } };
  const air = shaft(uniforms, 1.5);
  const cone = new T.CylinderGeometry(2.7, 0.22, reachUp, 18, 1, true).translate(0, reachUp / 2, 0);
  // The shaft is brightest where its picture ends, so turn it to the lamp.
  const { uv } = cone.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const lamps = [-1, -0.62, -0.3, 0.3, 0.62, 1].map((u) => {
    const lamp = new T.Mesh(cone, air);
    lamp.name = "Searchlight";
    lamp.position.set(u * (stageWidth / 2 + 1.6), rise + 0.4, -run - 20.6);
    group.add(lamp);
    return [lamp, u];
  });
  const theirs = new T.Color();
  return (t, colour, wash) => {
    uniforms.tint.value.copy(tint);
    if (colour) uniforms.tint.value.lerp(theirs.setRGB(...colour), wash);
    for (const [lamp, u] of lamps) {
      lamp.rotation.z = -0.34 * u + 0.13 * Math.sin(0.17 * t + 3 * u);
      lamp.rotation.x = 0.1 + 0.06 * Math.cos(0.13 * t + 5 * u);
    }
  };
}

// A steel roof on trusses round the top of the ground, with banks of floodlights
// along its inner edge.
function roof(group, { box, flare }, { trim, keep }) {
  const { shape, canopy, back } = bowl;
  const { inner, outer, y, fall } = canopy;
  const flat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  group.add(
    sweep(
      shape,
      [
        { from: [inner, y], to: [outer, y - fall], tone: 0x1c2536 },
        { from: [inner, y], to: [inner, y + 1.5], tone: 0x33415a },
        { from: [inner, y + 1.5], to: [outer, y + 1.2], tone: 0x2b3448 },
        { from: [inner - 0.04, y + 0.62], to: [inner - 0.04, y + 0.8], tone: trim },
      ],
      { material: flat, name: "Stadium roof", keep },
    ),
  );
  // Rafters under the skin, and a deep truss from the back wall to the edge.
  const steel = 0x4a5870;
  bays(shape, { wide: 8.4, turn: Math.PI / 10 }).forEach((bay, i) => {
    const a = bayPoint(bay, inner, 0),
      b = bayPoint(bay, back, 0);
    if (keep && !keep(b.x, b.z)) return;
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    const at = (u) => [a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u];
    const beam = (u, w, from, to, thick) => {
      // A straight member between two points of the frame.
      const [px, pz] = at(u),
        [qx, qz] = at(w);
      const flatRun = Math.abs(w - u) * run;
      box(
        (px + qx) / 2,
        (from + to) / 2,
        (pz + qz) / 2,
        thick,
        thick,
        Math.hypot(flatRun, to - from),
        steel,
        a.angle,
        -Math.atan2(to - from, flatRun),
      );
    };
    beam(0, 1, y - 0.25, y - fall - 0.1, 0.24);
    beam(0, 1, y - 0.8, y - 2.6, 0.18);
    for (let k = 0; k < 6; k++) {
      const u = k / 6,
        w = (k + 1) / 6;
      const high = (s) => y - 0.25 - s * (fall - 0.15),
        low = (s) => y - 0.8 - 1.8 * s;
      if (k % 2) beam(u, w, high(u), low(w), 0.12);
      else beam(u, w, low(u), high(w), 0.12);
    }
    // Columns stand on the back of the top tier.
    box(b.x, y - 2.4, b.z, 0.5, 4.4, 0.5, 0x2c3850, b.angle);
    // A bank of lamps on every other bay, tipped down to the pitch.
    if (i % 2 || (keep && !keep(a.x, a.z))) return;
    const mid = bayPoint(bay, inner - 0.35, 0.5),
      s = Math.sin(mid.angle),
      c = Math.cos(mid.angle);
    box(mid.x, y + 1.9, mid.z, 5.4, 2.1, 0.3, 0x151d2a, mid.angle, 0.24);
    for (let u = 0; u < 7; u++)
      for (let v = 0; v < 2; v++) {
        const across = (u - 3) * 0.72,
          high = y + 1.45 + v * 0.9;
        const x = mid.x + c * across - s * (0.22 + 0.2 * v),
          z = mid.z - s * across - c * (0.22 + 0.2 * v);
        box(x, high, z, 0.56, 0.6, 0.06, 0xf6fbff, mid.angle, 0.24);
        flare(x - s * 0.1, high, z - c * 0.1, 3.4);
      }
  });
}

// Four masts in the gangway between the first chairs and the rest carry the
// lighting truss, as there is no roof over the ring to hang it from.
function masted({ box, flare }, room, distance, shape, { accent }) {
  const foot = ground,
    top = room.rig + 0.5,
    count = 8,
    bay = (top - foot) / count,
    lean = Math.atan2(0.72, bay);
  for (const { x, z, yaw } of mastSpots(shape, distance)) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const put = (across, y, out, w, h, d, tone, roll = 0) =>
      box(x + c * across + s * out, y, z - s * across + c * out, w, h, d, tone, yaw, 0, roll);
    for (const across of [-0.36, 0.36])
      for (const out of [-0.36, 0.36]) put(across, (foot + top) / 2, out, 0.09, top - foot, 0.09, 0x7d8b9c);
    for (let k = 0; k < count; k++) {
      const y = foot + (k + 0.5) * bay;
      for (const out of [-0.36, 0.36]) {
        put(0, y + bay / 2, out, 0.72, 0.06, 0.06, 0x66758a);
        put(0, y, out, 0.05, Math.hypot(0.72, bay), 0.05, 0x5b697c, k % 2 ? lean : -lean);
      }
    }
    put(0, foot + 0.12, 0, 1.3, 0.24, 1.3, 0x1a222d);
    // A bank of steady lamps on the side facing the ring.
    put(0, top - 1.2, 0.5, 2.4, 1.3, 0.12, 0x1a2230);
    put(0, top - 0.5, 0.52, 2.5, 0.06, 0.1, accent);
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 2; k++) {
        const across = (i - 1.5) * 0.57,
          y = top - 1.5 + k * 0.6;
        put(across, y, 0.58, 0.46, 0.46, 0.1, 0x0c1119);
        put(across, y, 0.64, 0.36, 0.36, 0.03, 0xf4fbff);
        flare(x + c * across + s * 0.72, y, z - s * across + c * 0.72, 1.7);
      }
  }
}
