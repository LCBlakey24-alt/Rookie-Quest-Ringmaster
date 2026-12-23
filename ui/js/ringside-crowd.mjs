import * as T from "../vendor/three/three.module.min.js";
import { barricade, bayLength, bayPoint, bays } from "./hall-plan.mjs";

// Steps and seats share this layout. Big rooms put `floor` rows of
// chairs on the flat arena floor, then the bowl rises behind a front wall.
// Every ninth row of the bowl starts a new tier with a concourse and
// fascia below it.
export function standRow(row, floor = 0) {
  if (row < floor) return { radius: 7.05 + row * 0.66, y: -1.03, flat: true };
  const step = row - floor,
    tier = Math.floor(step / 9);
  const front = floor ? floor * 0.66 + 1.1 : 0;
  return {
    radius: 7.05 + front + step * 0.795 + tier * 1.18,
    y: -1.03 + (floor ? 1 : 0) + step * 0.473 + tier * 1.03,
  };
}

export function inSection(x, z) {
  return z >= 0 || Math.abs(x) >= (z < -10 ? 10.2 : 2.06);
}

// Where everybody sits: a list of stands, each with its bays and rows, laid
// out round the shape of the barricade. `out` moves every row away from the
// ring, for a hall with more space at ringside. `open` says where a seat may
// stand, clear of the ramp and the stage.
export function seating({
  rows = 18,
  floor = 0,
  shape = barricade("circle"),
  out = 0,
  open = inSection,
  run = 0,
} = {}) {
  // The floor and the first rows of the bowl use the detailed figure.
  const split = Math.min(rows, Math.max(4, floor + 2));
  const list = Array.from({ length: rows }, (_, row) => {
    const { radius, ...rest } = standRow(row, floor);
    return { ...rest, row, distance: radius + out, near: row < split };
  });
  const stands = [{ shape, bays: bays(shape), rows: list }];
  // With the stage further off, there is floor in front of it for more chairs,
  // close up on both sides of a walkway over their heads. Blocks of eight rows.
  if (run) {
    const lines = [];
    for (let row = 0; ; row++) {
      const distance = 10.1 + out + row * 0.72 + Math.floor(row / 8) * 1.5;
      if (distance > 12.2 + run) break;
      lines.push({ row: rows + row, distance, y: -1.03, flat: true, near: false });
    }
    stands.push({
      shape,
      bays: bays(shape),
      rows: lines,
      open: (x, z) => z < -10.05 && z > -(12.6 + run) && Math.abs(x) > 2.35 && Math.abs(x) < 9.7,
    });
  }
  return { open, stands };
}

// The seats of one row in one bay, each facing the ring. The crowd and the
// floor chairs read the same list.
export function baySeats(bay, { distance, y }, open = inSection) {
  // Arena seats are about half a metre wide.
  const total = Math.floor((bayLength(bay, distance) - 0.39) / 0.52);
  const seats = [];
  for (let k = 0; k < total; k++) {
    const { x, z, angle } = bayPoint(bay, distance, ((k + 0.5) / total) * 0.86 + 0.07);
    if (open(x, z)) seats.push({ x, y, z, angle, k, total });
  }
  return seats;
}

// Every seat of a stand with the row it belongs to.
export function eachSeat({ bays, rows, open }, visit) {
  for (const bay of bays)
    for (const line of rows) for (const seat of baySeats(bay, line, open)) visit(seat, line);
}

// A spectator is one mesh. Tag each vertex by material and moving body part,
// then instance it by seating section so whole off-camera blocks can be culled.
function fan(distant) {
  const vertices = [],
    normals = [],
    tags = [],
    indices = [];
  function form(part, material, profiles, sides = 6) {
    // Distant figures share one trouser silhouette and a single tapered
    // shape per arm. Keep their feet grounded even at the edge of an aisle.
    if (distant) {
      if (part && material === 0) return;
      profiles = [profiles[0], profiles.at(-1)];
      if (material === 0 && !part) profiles[1] = [0, 1.397, 0, 0.228, 0.124];
      if (material === 1 && !part) profiles[0] = [0, 1.426, 0.027, 0.086, 0.074];
      if (material === 1 && part) {
        profiles[0] = [part * 0.246, 0.84, 0.32, 0.055, 0.055];
        profiles[1] = [part * 0.195, 1.347, 0.01, 0.081, 0.077];
      }
      sides = Math.abs(part) === 1 ? 3 : 4;
    }
    const start = vertices.length / 3;
    for (const [r, [cx, cy, cz, w, d]] of profiles.entries())
      for (let j = 0; j < sides; j++) {
        const a = ((j + 0.5) * 2 * Math.PI) / sides,
          x = Math.sin(a),
          z = Math.cos(a);
        vertices.push(cx + w * x, cy, cz + d * z);
        normals.push(x, r === 0 ? -0.45 : r === profiles.length - 1 ? 0.65 : 0, z);
        tags.push(part, material);
        if (!r) continue;
        const i = start + (r - 1) * sides + j,
          next = start + (r - 1) * sides + ((j + 1) % sides);
        indices.push(i, next, i + sides);
        if (w || d) indices.push(next, next + sides, i + sides);
      }
  }
  form(
    0,
    0,
    [
      [0, 0.75, 0, 0.164, 0.14],
      [0, 1.219, 0, 0.213, 0.144],
      [0, 1.235, 0, 0.217, 0.144],
      [0, 1.271, 0, 0.223, 0.143],
      [0, 1.287, 0, 0.227, 0.143],
      [0, 1.35, 0, 0.242, 0.14],
      [0, 1.43, 0, 0.078, 0.066],
    ],
    8,
  );
  form(
    0,
    1,
    [
      [0, 1.36, 0, 0.075, 0.069],
      [0, 1.47, 0.036, 0.072, 0.086],
      [0, 1.56, 0.034, 0.104, 0.109],
      [0, 1.68, 0.02, 0.09, 0.104],
    ],
    8,
  );
  form(
    0,
    2,
    [
      [0, 1.56, -0.048, 0.1, 0.08],
      [0, 1.66, 0.021, 0.113, 0.134],
      [0, 1.725, 0, 0.079, 0.086],
      [0, 1.744, 0, 0, 0],
    ],
    8,
  );
  if (distant) {
    form(3, 3, [
      [0, 0.004, 0.032, 0.182, 0.106],
      [0, 0.773, 0, 0.223, 0.134],
    ]);
  } else {
    // Cap bill (folded into the hair when absent), brows and mouth.
    for (const d of [-1, 1])
      form(
        0,
        4,
        [
          [0.036 * d, 1.59, 0.135, 0.026, 0.009],
          [0.036 * d, 1.608, 0.13, 0.023, 0.012],
        ],
        4,
      );
    form(
      0,
      4,
      [
        [0, 1.498, 0.131, 0.028, 0.012],
        [0, 1.518, 0.134, 0.03, 0.012],
      ],
      4,
    );
    form(
      0,
      5,
      [
        [0, 1.654, 0.126, 0.111, 0.109],
        [0, 1.667, 0.127, 0.11, 0.106],
        [0, 1.68, 0.124, 0, 0],
      ],
      6,
    );
  }
  for (const d of [-1, 1]) {
    form(
      d,
      0,
      [
        [d * 0.22, 1.18, 0.048, 0.068, 0.07],
        [d * 0.2, 1.345, 0, 0.079, 0.075],
        [d * 0.169, 1.38, 0, 0.041, 0.05],
      ],
      5,
    );
    form(
      d,
      1,
      [
        [d * 0.249, 0.805, 0.344, 0.013, 0.02],
        [d * 0.246, 0.852, 0.308, 0.048, 0.06],
        [d * 0.246, 0.89, 0.265, 0.035, 0.045],
        [d * 0.26, 0.96, 0.229, 0.049, 0.048],
        [d * 0.24, 1.092, 0.074, 0.051, 0.055],
        [d * 0.22, 1.22, 0.021, 0.055, 0.053],
      ],
      5,
    );
    if (!distant)
      form(
        3,
        3,
        [
          [d * 0.099, 0.004, 0.042, 0.075, 0.133],
          [d * 0.104, 0.46, 0.064, 0.076, 0.075],
          [d * 0.088, 0.766, 0.0, 0.095, 0.11],
        ],
        5,
      );
  }
  const g = new T.InstancedBufferGeometry();
  for (const [name, data, n] of [
    ["position", vertices, 3],
    ["normal", normals, 3],
    ["part", tags, 2],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(data, n));
  g.setIndex(indices);
  return g;
}

// One clock per seat drives both hands and its optional paper sign. The
// depth and height of the lower edge come from the rotated wrist.
const vertexShader = `
attribute vec4 seat;
attribute vec4 tint;
uniform float time, roar, motion, level, dusk;
#ifdef PIT
uniform vec3 stage;
#endif
#ifdef POSTER
varying vec2 cardUV;
#else
attribute vec2 part;
#endif
varying vec3 col;
mat2 turn(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,-s,s,c);
}
void main(){
 vec3 p=position;
 float wave=fract(tint.w);
 float seed=wave*72.;
 float mood=fract(seed*5.385);
 float energy=smoothstep(.13,1.04,.22+.33*sin(seed)+roar*(.56+.66*mood));
#ifdef STAFF
 energy*=.12;
#endif
#ifdef PIT
 energy=max(energy,.34+.3*mood);
#endif
 float beat=time*(3.8+wave*2.9)+seed;
 float jump=max(0.,sin(beat))*.097*energy*motion;
 float stand=smoothstep(.04,.59,energy+.27*mood);
#ifdef STAFF
 stand=STAFF;
#endif
#ifdef PIT
 stand=1.;
#endif
 float nod=.056*sin(time*2.3+seed)*motion;
 float sit=(1.-stand)*.366;
 float boardAngle=2.157+.138*energy+.076*sin(beat*.73)*motion;
 float build=.9+.19*fract(24.7*seed);
 float scale=.9+fract(seed*11.4)*.154;
 float a=seat.w;
#ifdef POSTER
  // Atlas rows run from top to bottom in the canvas.
  float tile=floor(tint.w)-1.;
  cardUV=(uv+vec2(mod(tile,4.),1.-floor(tile/4.)))*vec2(.25,.5);
  vec2 hand=turn(boardAngle)*vec2(-.47,.32);
  p.xy=turn(.046*sin(beat*.75)*motion)*p.xy;
  p.yz+=vec2(1.31,0.)+hand+vec2(.165,-.014);
  col=vec3(.76);
#else
 vec3 n=normal;
 float style=fract(seed*19.35);
 bool cap=style<.24;
 if(part.y==4. && p.y<1.53) p.y=1.508+(p.y-1.508)*(.3+1.07*energy);
 if(part.y==5. && !cap) p=vec3(0.,1.68,0.);
 if(part.y==2.){
   if(style>.71) {
     p.x*=1.18;
     if(p.y<1.60) p.y-=.22;
   } else if(style>.48) p.y-=(p.y-1.56)*.237;
 }
 if(abs(part.x)==1.){
   // Elbows flex before a fist pump. On a clap, keep the shoulders
   // wide while the hands come together in front of the chest.
   float hand=part.x;
   float gesture=fract(seed*2.84);
   float swing=.18+energy*(1.73+.48*sin(beat+hand)*motion);
   float bend=.12*energy;
   if(tint.w>1.) {
     swing=boardAngle;
     bend=0.;
   } else if(gesture<.3){
     float clap=.5+.5*sin(2.*beat)*motion;
     swing=.16+.76*energy;
     bend=.19+.49*energy;
     p.x-=hand*smoothstep(.135,.496,1.31-p.y)*(.128+.076*clap)*smoothstep(.1,.72,energy);
   } else if(gesture<.7){
     float side=mood>.5 ? -1. : 1.;
     swing*=side==hand ? 1.13 : .23;
     bend+=energy*(.3+.26*sin(beat-.42)*motion);
   }
   if(p.y<1.092){
     p.yz=turn(bend)*(p.yz-vec2(1.092,.074))+vec2(1.092,.074);
     n.yz=turn(bend)*n.yz;
   }
   p.yz=turn(swing)*(p.yz-vec2(1.31,0.))+vec2(1.31,0.);
   n.yz=turn(swing)*n.yz;
 }
 if(part.x==3.){
    p.z+=sit*smoothstep(.01,.44,p.y)*(1.-smoothstep(.46,.81,p.y));
    p.y-=sit*smoothstep(.4,.76,p.y);
 } else
#endif
 {
    p.x+=nod*(p.y-.7);
    p.y-=sit;
    p.z+=sit*.29;
 }
 p.y+=jump;
 p.x*=build;
 p*=scale;
 p.xz=turn(a)*p.xz;
 p+=seat.xyz;
#ifndef POSTER
 n.xz=turn(a)*n.xz;
 vec3 skin=mix(vec3(.34,.173,.123),vec3(.968,.731,.541),fract(seed*7.63));
 vec3 hair=mix(vec3(.062,.053,.064),vec3(.57,.398,.251),pow(fract(seed*16.),3.));
 vec3 cloth=vec3(.066,.084,.128);
 if(part.y==0.){
   cloth=tint.rgb;
   if(position.y>=1.23 && position.y<1.28 && mood<.44) cloth=mix(cloth,vec3(.96,.88,.73),.68);
 } else if(part.y==1.) cloth=skin;
 else if(part.y==2.||part.y==5.) cloth=cap ? tint.rgb : hair;
 else if(part.y==4.) cloth=skin*.19;
 vec3 N=normalize(n);
 float far=length(seat.xz);
 vec2 away=seat.xz/far;
 // Light off the ring falls on faces and chests, and thins with distance.
 float key=max(0.,dot(N,normalize(vec3(-seat.x,7.-.6*seat.y,-seat.z))));
 key*=mix(1.,.62,smoothstep(7.,26.,far));
 // Lamps behind each block catch hair and shoulders, so a row stands clear
 // of the row above it.
 float rim=max(0.,dot(N,vec3(.42*away.x,.9,.42*away.y)));
 col=cloth*(.26+.62*key+.3*dusk*(1.-key))+mix(cloth,vec3(.8),part.y==2. ? .1 : .4)*rim*rim*.42;
 // Knees and seats sit in the shade of the row in front.
 col*=.34+.66*smoothstep(.1,1.31,position.y);
 col=mix(col,vec3(.09,.105,.14),smoothstep(9.,34.,far)*.4*(1.-dusk));
#ifdef PIT
 // Close to the stage: its light picks them out from the seats behind, and
 // takes the entrance colour on the side toward the ramp.
 col=col*1.15+cloth*stage*(.16+.5*max(0.,dot(N,normalize(vec3(-seat.x,3.,-2.5)))));
#endif
#endif
 col*=level;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragmentShader = `varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}`;

// These are handmade supporter cards, separate from promotion banners.
// An atlas and one instanced draw serve every section of the house.
function placards() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d");
  const messages = [
    ["1 2 3", "#f8c444"],
    ["FIGHT!", "#d0f8ed"],
    ["OH!", "#fbb9c4"],
    ["LET’S GO", "#f3f0df"],
    ["ONE MORE", "#f3ef85"],
    ["BOO!", "#f2f2f2"],
    ["TWO!", "#fbd198"],
    ["YEAH!", "#afecff"],
  ];
  messages.forEach(([text, paper], i) => {
    g.save();
    g.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 128 + 64);
    g.fillStyle = paper;
    g.fillRect(-128, -64, 256, 128);
    g.rotate(i % 2 === 0 ? -0.043 : 0.035);
    g.fillStyle = i % 3 === 2 ? "#792838" : "#0b1324";
    g.font = "italic 900 69px Inter, Arial, sans-serif";
    g.textAlign = "center";
    g.fillText(text, 0, 19, 218);
    g.fillRect(-100, 29, 194, 5);
    g.fillRect(-67, 37, 167, 3);
    g.restore();
  });
  return new T.CanvasTexture(c);
}

function signs(scene, uniforms, cards) {
  if (!cards.length) return;
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(0.69, 0.346));
  g.setAttribute("seat", new T.InstancedBufferAttribute(new Float32Array(cards.flatMap((x) => x.seat)), 4));
  g.setAttribute("tint", new T.InstancedBufferAttribute(new Float32Array(cards.flatMap((x) => x.tint)), 4));
  g.instanceCount = cards.length;
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { ...uniforms, atlas: { value: placards() } },
      defines: { POSTER: 1 },
      side: T.DoubleSide,
      vertexShader,
      fragmentShader: `uniform sampler2D atlas; varying vec2 cardUV; varying vec3 col;
        void main(){
          vec3 paper=texture2D(atlas,cardUV).rgb;
          if(!gl_FrontFacing) paper=vec3(.39,.35,.3);
          gl_FragColor=vec4(col*paper,1.);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
}

// Sample the same contact clock as the wrestlers. Build the cheer from
// the impact itself so a pause, rewind or camera cut gives the same pose.
function response(heat, sample) {
  const beat = sample?.beat;
  if (!beat?.key) return heat;
  const rise = (t) => Math.min(1, Math.max(0, t));
  function pop(at, strength) {
    const dt = (sample.u - at) * beat.length;
    const w = rise((dt - 0.064) / 0.315) * rise((1.51 - dt) / 1.06);
    return strength * w * w * (3 - 2 * w);
  }
  for (const [at, , , miss] of beat.hits ?? []) if (!miss) heat = Math.max(heat, pop(at, 0.54));
  if (beat.landing != null) heat = Math.max(heat, pop(beat.landing, 0.86));
  if (beat.attempt) heat = Math.max(heat, pop(beat.attempt.escape, beat.attempt.counts ? 1 : 0.8));
  return heat;
}

export function spectators(scene, { seats: plan, colour = "#d4af37", ...layout } = {}) {
  const {
    open: clear,
    stands,
    outdoors = false,
    detail = ({ near }) => (near ? "near" : "mid"),
  } = plan ?? seating(layout);
  let seed = 19;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const front = fan(false),
    rear = fan(true);
  const motion = globalThis.window?.RingmasterMotion?.enabled() ?? false;
  const uniforms = {
    time: { value: 0 },
    roar: { value: 0 },
    motion: { value: +motion },
    stage: { value: new T.Color(0, 0, 0) },
    phones: { value: 0 },
    level: { value: 1 },
    // Under an open sky the light comes from all round, not only off the ring.
    dusk: { value: +outdoors },
  };
  const mat = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: T.DoubleSide });
  // Whole figures close to the ring, lighter ones behind them, and flat ones in
  // the far stands of a hall large enough to have any.
  const kinds = [
    ["near", front, mat],
    ["mid", rear, mat],
  ];
  if (plan?.detail)
    kinds.push([
      "far",
      masses(),
      new T.ShaderMaterial({ uniforms, vertexShader: massVertex, fragmentShader: massFragment }),
    ]);
  const shirts = [
    0x293c69,
    0x172135,
    0x131524,
    0x555869,
    0xb8bbbe,
    0xc3372c,
    0x253248,
    0xe7b744,
    0x1a6862,
    0x20489d,
    0x393542,
    0x874896,
    0xd66e23,
    0x0f121b,
    colour,
  ].map((c) => new T.Color(c).convertLinearToSRGB());
  const phoneLights = [],
    times = [],
    cards = [];
  let count = 0;
  for (const [kind, geo, material] of kinds)
    for (const [sector, { bay, rows, open }] of stands
      .flatMap(({ bays, rows, open = clear }) => bays.map((bay) => ({ bay, rows, open })))
      .entries()) {
      const seats = [],
        colors = [],
        bounds = new T.Box3();
      for (const line of rows) {
        const r = line.row;
        for (const { x, y, z, angle, k, total } of baySeats(bay, line, open)) {
          if (detail(line, x, z) !== kind) continue;
          const shirt = shirts[Math.floor(random() * shirts.length)];
          const seat = [x, y, z, angle + 0.2 * (random() - 0.5) + Math.PI];
          // One board to a group, avoiding the aisles and front barrier.
          const board = sector % 3 !== 1 && k === Math.floor(total / 2) && r % 9 === 1 + (sector % 3);
          const tile = board ? 1 + ((sector * 5 + Math.floor(r / 9) * 3) % 8) : 0;
          const tint = [shirt.r, shirt.g, shirt.b, tile + random() * 0.9999];
          if (board) cards.push({ seat, tint });
          seats.push(...seat);
          colors.push(...tint);
          bounds.expandByPoint(new T.Vector3(x, y + 0.8, z));
          if (random() < 0.12) {
            phoneLights.push(x * 0.979, y + 1.58, z * 0.979);
            times.push(random() * 71);
          }
        }
      }
      if (!seats.length) continue;
      const g = new T.InstancedBufferGeometry();
      g.setIndex(geo.index);
      for (const key of Object.keys(geo.attributes)) g.setAttribute(key, geo.attributes[key]);
      g.setAttribute("seat", new T.InstancedBufferAttribute(new Float32Array(seats), 4));
      g.setAttribute("tint", new T.InstancedBufferAttribute(new Float32Array(colors), 4));
      g.instanceCount = seats.length / 4;
      count += g.instanceCount;
      g.boundingSphere = bounds.expandByScalar(1.52).getBoundingSphere(new T.Sphere());
      scene.add(new T.Mesh(g, material));
    }
  signs(scene, uniforms, cards);
  if (motion) {
    // Steady phone lights. More are held up through an entrance, and they
    // come up and go down with the stage wash. No simulated camera flashes.
    const points = new T.BufferGeometry();
    points.setAttribute("position", new T.Float32BufferAttribute(phoneLights, 3));
    points.setAttribute("seed", new T.Float32BufferAttribute(times, 1));
    scene.add(
      new T.Points(
        points,
        new T.ShaderMaterial({
          uniforms,
          vertexShader: `attribute float seed; uniform float phones; varying float light;
      void main(){
        light=.2+.14*fract(seed)+phones*(.16+.42*fract(seed*3.7));
        // Held up over the heads in front.
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,.46*phones,0.),1.);
        gl_PointSize=clamp((13.+light*52.)/max(.1,gl_Position.w),1.,7.);
      }`,
          // A small lamp of its own. The spare channel of the feed marks it, so
          // the house lights leave it alone, as they do a video wall.
          fragmentShader: `varying float light;void main(){
        float r=length(gl_PointCoord-.5);
        if(r>.5) discard;
        gl_FragColor=vec4(vec3(.72,.9,1.)*light*(1.35-1.1*r),.5);
      }`,
        }),
      ),
    );
  }
  return {
    count,
    figure: front,
    material: mat,
    // The colour of the light off the stage, for anyone standing beside it.
    stage: uniforms.stage.value,
    // How many phones are up, from nought to one.
    phones: uniforms.phones,
    // The house light on the crowd when no display pass will dim the hall.
    level: uniforms.level,
    animate(t, heat, sample) {
      if (!motion) return;
      uniforms.time.value = t;
      uniforms.roar.value = response(heat, sample);
    },
  };
}

// Somebody in the far stands: a flat figure turned to the camera, with its head,
// arms and clothes drawn in the shader. It keeps the same clock, seat and shirt
// as a full figure, and shows its back to a camera behind it.
const masses = () => new T.PlaneGeometry(1.1, 1.75);
const massVertex = `
attribute vec4 seat;
attribute vec4 tint;
uniform float time, roar, motion, level;
varying vec2 at, left, right;
varying vec3 shirt, skin, hair;
varying vec4 who;
varying float far;
void main(){
  float seed=fract(tint.w)*72., mood=fract(seed*5.385), wave=fract(tint.w);
  float energy=smoothstep(.13,1.04,.3+.33*sin(seed)+roar*(.56+.66*mood));
  float beat=time*(3.8+wave*2.9)+seed;
  float stand=smoothstep(.04,.59,energy+.27*mood);
  float lift=max(0.,sin(beat))*.09*energy*motion-(1.-stand)*.366;
  // Hands on the lap, clapping, or in the air.
  float gesture=fract(seed*2.84), up=smoothstep(.34,.8,energy)*step(.36,gesture);
  float clap=.5+.5*sin(2.*beat)*motion, sway=.07*sin(beat)*motion;
  left=mix(vec2(-.1-.05*clap,1.08),vec2(-.33+sway,1.78),up);
  right=mix(vec2(.1+.05*clap,1.08),vec2(.33+sway,1.78),up*step(.55,gesture));
  if(tint.w>1.){ left=vec2(-.27,1.7); right=vec2(.27,1.7); }
  at=vec2(position.x,position.y+1.18);
  vec4 world=modelMatrix*vec4(seat.xyz,1.);
  vec3 toward=cameraPosition-world.xyz;
  vec3 side=normalize(vec3(toward.z,0.,-toward.x));
  far=smoothstep(20.,120.,length(toward));
  float size=.9+fract(seed*11.4)*.154;
  world.xyz+=side*at.x*size;
  world.y+=(at.y+lift)*size;
  vec3 ahead=mat3(modelMatrix)*vec3(sin(seat.w),0.,cos(seat.w));
  who=vec4(fract(seed*19.35),step(0.,dot(ahead,toward)),dot(ahead,normalize(side)),level);
  shirt=tint.rgb;
  skin=mix(vec3(.34,.173,.123),vec3(.968,.731,.541),fract(seed*7.63));
  hair=mix(vec3(.062,.053,.064),vec3(.57,.398,.251),pow(fract(seed*16.),3.));
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const massFragment = `
varying vec2 at, left, right;
varying vec3 shirt, skin, hair;
varying vec4 who;
varying float far;
float limb(vec2 p,vec2 a,vec2 b,float r){
  vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.))-r;}
void main(){
  vec2 p=at;
  float y=p.y, head=length((p-vec2(.02*who.z,1.6))/vec2(.1,.128))-1.;
  float wide=mix(.155,.225,smoothstep(.78,1.34,y))*(1.-.55*smoothstep(1.34,1.47,y));
  float body=max(abs(p.x)-wide,max(y-1.47,.72-y));
  float legs=max(abs(p.x)-.165,max(y-.76,.3-y));
  vec2 la=vec2(-.2,1.33),ra=vec2(.2,1.33);
  float arms=min(limb(p,la,mix(la,left,.5)+vec2(-.07,-.05),.048),limb(p,mix(la,left,.5)+vec2(-.07,-.05),left,.042));
  arms=min(arms,min(limb(p,ra,mix(ra,right,.5)+vec2(.07,-.05),.048),limb(p,mix(ra,right,.5)+vec2(.07,-.05),right,.042)));
  float hands=min(length(p-left),length(p-right))-.055;
  float d=min(min(head*.1,body),min(legs,min(arms,hands)));
  if(d>.008) discard;
  // Lit from the roof: tops of heads and shoulders catch it, laps do not.
  float lamp=.5+.62*smoothstep(.75,1.7,y)+.16*p.x*who.z;
  vec3 c=shirt*.92;
  if(legs<0.&&body>0.) c=vec3(.07,.085,.125);
  if(arms<.004&&arms<body) c=mix(shirt*.84,skin,step(.45,who.x));
  if(hands<.004) c=skin;
  if(head<.06){
    bool cap=who.x<.24;
    float brow=who.y>.5?1.64:1.47;
    c=y>brow?(cap?shirt:hair):skin;
    if(who.x>.71&&abs(p.x)>.062&&y>1.5) c=hair;
    lamp+=.12*smoothstep(1.62,1.74,y);
  }
  // Colours run together across the evening air.
  c*=lamp;
  c=mix(c,mix(vec3(dot(c,vec3(.3,.59,.11))),vec3(.2,.16,.3),.45),.22+.5*far);
  gl_FragColor=vec4(c*who.w,1.);
}`;

// Commentators and ringside crew use the crowd's figure and light, but stay
// in place: seated behind a desk or standing at their post. Each person is
// { x, y, z, facing, shirt, look } with look a fraction that picks the face.
export function staff(scene, crowd, people, standing) {
  const name = standing ? "Ringside crew" : "Commentary team";
  return group(scene, crowd, people, { STAFF: standing ? "1." : "0." }, name);
}

// Fans in a standing area: on their feet all night and livelier than a seat.
export function standers(scene, crowd, people) {
  return group(scene, crowd, people, { PIT: 1 }, "Standing fans");
}

function group(scene, crowd, people, defines, name) {
  if (!people.length) return null;
  const g = new T.InstancedBufferGeometry();
  g.setIndex(crowd.figure.index);
  for (const key of Object.keys(crowd.figure.attributes)) g.setAttribute(key, crowd.figure.attributes[key]);
  const seats = people.flatMap((p) => [p.x, p.y, p.z, p.facing]);
  const tints = people.flatMap((p) => {
    const c = new T.Color(p.shirt).convertLinearToSRGB();
    return [c.r, c.g, c.b, p.look];
  });
  g.setAttribute("seat", new T.InstancedBufferAttribute(new Float32Array(seats), 4));
  g.setAttribute("tint", new T.InstancedBufferAttribute(new Float32Array(tints), 4));
  g.instanceCount = people.length;
  const bounds = new T.Box3();
  for (const p of people) bounds.expandByPoint(new T.Vector3(p.x, p.y + 0.9, p.z));
  g.boundingSphere = bounds.expandByScalar(1.2).getBoundingSphere(new T.Sphere());
  const material = crowd.material.clone();
  material.uniforms = crowd.material.uniforms;
  material.defines = defines;
  const mesh = new T.Mesh(g, material);
  mesh.name = name;
  scene.add(mesh);
  return mesh;
}
