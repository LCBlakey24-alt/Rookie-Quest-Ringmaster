// The championship belt. The plates come from the same pictures as the belt in
// the office, so the title a promotion has paid for is the one its champion
// wears to the ring, and the one held up at the end of the night.
//
// A worn belt follows the hips on the wearer's own skeleton. A held belt is a
// strip of leather bent between two hands, worked out again on every frame.
import * as T from "../vendor/three/three.module.min.js";
import { castLayer, keyLight } from "./ringside-keylight.mjs";

const art = { width: 480, height: 286, centre: 242 };
// Metres to a picture pixel, half the length of the leather, and how far from
// the centre each hand takes hold: just outside the last side plate.
export const beltSize = { scale: 0.00108, half: 0.56, grip: 0.285, thick: 0.009 };

// The outline of each grade's plates and leather in its picture, from the
// centre to one end in 24 even steps: half the width, then the top edge and
// the bottom edge. All ten belts are symmetrical.
const outlines = [
  [
    216,
    "94 94 94 94 94 95 96 96 99 102 106 108 108 108 108 109 109 110 110 110 112 112 114 115 117",
    "203 203 203 203 202 202 202 202 201 198 195 193 192 191 191 191 191 191 190 190 190 191 191 192 193",
  ],
  [
    226,
    "44 45 46 50 54 58 62 65 66 66 68 71 81 86 88 90 91 93 95 96 98 100 102 104 105",
    "232 232 231 228 225 220 215 213 211 211 212 210 206 201 198 194 193 192 191 191 190 189 189 190 190",
  ],
  [
    225,
    "33 33 34 38 41 46 51 56 58 60 61 67 75 80 83 84 86 88 90 91 92 94 97 100 99",
    "243 243 242 240 238 235 232 231 230 230 229 227 221 215 211 208 206 205 204 204 203 203 203 202 202",
  ],
  [
    230,
    "18 19 21 24 29 34 40 44 47 48 50 57 64 69 72 74 77 79 82 84 86 90 92 92 97",
    "250 249 248 246 244 241 237 234 231 231 230 227 222 216 212 209 208 207 206 206 205 205 204 202 201",
  ],
  [
    230,
    "23 23 23 24 24 27 34 43 50 56 56 56 59 62 64 66 68 71 74 77 80 82 84 88 89",
    "240 240 240 240 239 236 231 223 218 215 213 211 209 206 204 202 200 198 196 194 192 190 189 188 187",
  ],
  [
    230,
    "7 8 11 14 20 26 31 34 36 38 42 52 59 64 67 68 70 73 76 79 82 85 88 91 94",
    "248 247 245 243 241 238 235 233 232 230 226 217 212 207 206 204 201 198 196 195 193 192 191 191 190",
  ],
  [
    232,
    "1 1 2 4 8 12 16 20 24 28 35 42 48 51 54 56 59 61 63 67 70 72 76 78 82",
    "232 231 230 229 227 225 223 221 218 215 209 204 199 193 189 186 184 182 181 180 180 179 179 180 180",
  ],
  [
    230,
    "1 1 1 3 10 12 9 12 16 19 23 29 36 45 50 54 57 59 62 65 68 72 76 79 88",
    "230 229 228 226 225 223 221 220 219 217 213 209 203 197 192 189 187 185 183 182 180 179 178 177 176",
  ],
  [
    232,
    "1 1 1 1 1 5 5 5 8 11 17 26 35 41 45 47 49 51 54 57 59 62 67 69 74",
    "243 242 242 241 240 240 239 239 238 236 230 223 215 209 205 202 200 200 199 198 197 196 195 195 194",
  ],
  [
    240,
    "1 1 1 1 1 1 1 1 3 15 24 30 32 34 38 42 43 50 62 64 66 68 71 75 79",
    "254 251 247 243 237 237 238 238 241 244 246 245 244 240 237 236 235 208 206 204 202 200 199 198 197",
  ],
].map(([width, top, bottom]) => ({
  width,
  top: top.split(" ").map(Number),
  bottom: bottom.split(" ").map(Number),
}));

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// How a held belt bends: stiff across the plates, then loose behind the hands.
// On a table the ends are folded underneath. The angle is measured from the
// plane of the main plate at each distance along the leather.
const bends = {
  held: (a) =>
    0.3 * (a / beltSize.grip) ** 2 * (a < beltSize.grip ? 1 : 0) +
    (a < beltSize.grip ? 0 : 0.3 + 1.5 * smooth(a, beltSize.grip, beltSize.grip + 0.13)),
  folded: (a) => Math.PI * smooth(a, 0.286, 0.336),
};
const steps = 140;
const curves = Object.fromEntries(
  Object.entries(bends).map(([name, bend]) => {
    const ds = beltSize.half / steps;
    const rows = [[0, 0]];
    for (let i = 1; i <= steps; i++) {
      const angle = bend((i - 0.5) * ds),
        [x, z] = rows[i - 1];
      rows.push([x + ds * Math.cos(angle), z - ds * Math.sin(angle)]);
    }
    return [name, { bend, rows }];
  }),
);
function along(curve, a) {
  const u = clamp((Math.abs(a) / beltSize.half) * steps, 0, steps),
    i = Math.min(steps - 1, Math.floor(u)),
    [p, q] = [curve.rows[i], curve.rows[i + 1]];
  return [p[0] + (q[0] - p[0]) * (u - i), p[1] + (q[1] - p[1]) * (u - i), curve.bend(Math.abs(a))];
}

// The three directions of a belt: along the leather, up the plates and out
// through their face. A positive tilt turns the face up.
export function beltAxes({ heading, tilt, flat }) {
  const forward = new T.Vector3(Math.sin(heading), 0, Math.cos(heading));
  const up = new T.Vector3(0, 1, 0);
  if (flat) {
    // Face up on a table, to be read from the ring side of it.
    return { across: new T.Vector3().crossVectors(forward, up), rise: forward, face: up };
  }
  const across = new T.Vector3(Math.cos(heading), 0, -Math.sin(heading));
  const face = forward.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt));
  const rise = up.multiplyScalar(Math.cos(tilt)).addScaledVector(forward, -Math.sin(tilt));
  return { across, rise, face };
}
// One point on the centre line, `a` metres from the middle, with the
// directions there. Loose ends sag under their own weight.
function sample(belt, axes, a) {
  const [x, z, angle] = along(curves[belt.flat ? "folded" : "held"], a);
  const d = a < 0 ? -1 : 1;
  const loose = belt.flat ? 0 : Math.max(0, Math.abs(a) - beltSize.grip);
  const at = belt.at
    .clone()
    .addScaledVector(axes.across, d * x)
    .addScaledVector(axes.face, z);
  at.y -= 0.9 * loose * loose;
  const normal = axes.face
    .clone()
    .multiplyScalar(Math.cos(angle))
    .addScaledVector(axes.across, d * Math.sin(angle));
  return { at, normal, rise: axes.rise };
}
// Where a hand closes on a held belt, `spread` metres either side of centre.
export function beltGrips(belt, spread = beltSize.grip) {
  const axes = beltAxes(belt);
  return [1, -1].map((d) => sample(belt, axes, d * spread).at);
}

const front = 5;
const ring = front + 6;
const plates = 24;
const strap = 12;
const count = 2 * (plates + strap) + 1;

// Columns along the leather: how far from the centre, the height of both
// edges there, the picture coordinates, and how much is plain leather.
function columns(level, half, worn) {
  const { width, top, bottom } = outlines[level - 1];
  const s = beltSize.scale;
  // The leather runs level through the middle of the last side plate.
  const middle = (top[plates] + bottom[plates]) / 2;
  const list = [];
  for (let k = -(plates + strap); k <= plates + strap; k++) {
    const d = k < 0 ? -1 : 1,
      i = Math.abs(k);
    if (i <= plates) {
      const x = (i / plates) * width;
      list.push({
        a: d * x * s,
        top: (middle - top[i]) * s,
        bottom: (middle - bottom[i]) * s,
        u: (art.centre + d * (i === plates ? width - 2 : x)) / art.width,
        rows: [top[i], bottom[i]].map((y) => 1 - y / art.height),
        plain: 0,
      });
      continue;
    }
    // Plain leather runs on from the last plate, a little narrower.
    const w = (i - plates) / strap,
      a = width * s + w * (half - width * s);
    const edge = ((bottom[plates] - top[plates]) / 2) * s;
    let h = edge + (Math.min(edge, 0.049) - edge) * smooth(w, 0, 0.3);
    // A round end on a loose belt. A worn one laps over behind the back.
    if (!worn) h *= Math.sqrt(1 - clamp((a - half + 0.045) / 0.046, 0, 1) ** 2);
    list.push({ a: d * a, top: h, bottom: -h, u: d * a, rows: [h, -h], plain: 1 });
  }
  return list;
}

function build(list) {
  const g = new T.BufferGeometry();
  const n = list.length;
  const uv = new Float32Array(3 * ring * n),
    index = [];
  list.forEach(({ u, rows, plain }, k) => {
    for (let r = 0; r < ring; r++) {
      const v = r < front ? r / (front - 1) : [0, 1, 0, 0, 1, 1][r - front];
      const back = r >= front;
      const o = 3 * (k * ring + r);
      // Edges and back are always leather, laid out in metres.
      uv[o] = back ? list[k].a : u;
      uv[o + 1] = back ? 0.05 - 0.1 * v : rows[0] + (rows[1] - rows[0]) * v;
      uv[o + 2] = back ? 1 : plain;
    }
    if (!k) return;
    const a = (k - 1) * ring,
      b = k * ring;
    const quad = (i, j) => index.push(a + i, a + j, b + i, b + i, a + j, b + j);
    for (let r = 0; r < front - 1; r++) quad(r, r + 1);
    quad(front + 1, front);
    quad(front + 2, front + 3);
    quad(front + 4, front + 5);
  });
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * ring * n), 3));
  g.setAttribute("normal", new T.BufferAttribute(new Float32Array(3 * ring * n), 3));
  g.setAttribute("belt", new T.BufferAttribute(uv, 3));
  g.setIndex(index);
  return g;
}

// Lay the leather along a curve. The plates bow out a few millimetres.
const p = new T.Vector3(),
  q = new T.Vector3();
function lay(g, list, place) {
  const { position, normal } = g.attributes;
  list.forEach((column, k) => {
    const { at, normal: face, rise } = place(column.a);
    const set = (r, h, depth, n) => {
      p.copy(at).addScaledVector(rise, h).addScaledVector(face, depth);
      position.setXYZ(k * ring + r, p.x, p.y, p.z);
      normal.setXYZ(k * ring + r, n.x, n.y, n.z);
    };
    const { top, bottom } = column;
    for (let r = 0; r < front; r++) {
      const v = r / (front - 1),
        bow = 1 - (2 * v - 1) ** 2;
      q.copy(face)
        .addScaledVector(rise, 0.22 * (1 - 2 * v))
        .normalize();
      set(r, top + (bottom - top) * v, 0.004 * bow, q);
    }
    q.copy(face).negate();
    set(front, top, -beltSize.thick, q);
    set(front + 1, bottom, -beltSize.thick, q);
    set(front + 2, top, 0, rise);
    set(front + 3, top, -beltSize.thick, rise);
    q.copy(rise).negate();
    set(front + 4, bottom, 0, q);
    set(front + 5, bottom, -beltSize.thick, q);
  });
  position.needsUpdate = normal.needsUpdate = true;
}

const vertexShader = `
#ifdef WORN
uniform mat4 bones[BONES];
attribute vec4 weights, joints;
#endif
attribute vec3 belt;
varying vec3 n, world, tag;
void main(){
  mat4 bone=mat4(1.);
  #ifdef WORN
  bone=bones[int(joints.x)]*weights.x+bones[int(joints.y)]*weights.y+
       bones[int(joints.z)]*weights.z+bones[int(joints.w)]*weights.w;
  #endif
  tag=belt;
  vec4 here=modelMatrix*bone*vec4(position,1.);
  n=(normalMatrix*mat3(bone)*normal)*mat3(viewMatrix);
  world=here.xyz;
  gl_Position=projectionMatrix*viewMatrix*here;
}`;

// The same lamps as the wrestlers. The picture already holds the relief of the
// plates, so its light and dark tip the surface: raised metal catches the key
// as the belt turns, instead of looking like a flat print.
const fragmentShader = `
uniform sampler2D plate;
uniform vec3 stage;
uniform sampler2D shadowMap;
uniform mat4 toLight;
varying vec3 n, world, tag;
${keyLight}
float grey(vec2 at){return dot(texture2D(plate,at).rgb,vec3(.3,.59,.11));}
void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-world);
  vec3 c;
  float metal=0.;
  if(tag.z<.5){
    c=texture2D(plate,tag.xy).rgb;
    float light=dot(c,vec3(.3,.59,.11));
    // The studio backdrop behind the art is deep blue. Read it as leather.
    float backdrop=smoothstep(.02,.07,c.b-max(c.r,c.g))*(1.-smoothstep(.12,.2,light));
    c=mix(c,vec3(.042,.036,.034),backdrop);
    metal=smoothstep(.17,.46,light)*(1.-backdrop);
    vec2 px=vec2(1.6/480.,1.6/286.);
    vec2 slope=vec2(grey(tag.xy-vec2(px.x,0.))-grey(tag.xy+vec2(px.x,0.)),
                    grey(tag.xy-vec2(0.,px.y))-grey(tag.xy+vec2(0.,px.y)));
    vec3 u=cross(dFdy(world),N),v=cross(N,dFdx(world));
    vec3 T=u*dFdx(tag.x)+v*dFdy(tag.x), B=u*dFdx(tag.y)+v*dFdy(tag.y);
    float size=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-18));
    N=normalize(N+(T*slope.x+B*slope.y)*size*.9*metal);
  }else{
    // Black leather with a pale line of stitching inside each edge.
    float grain=sin(tag.x*913.)*sin(tag.y*1207.+3.*sin(tag.x*311.));
    c=vec3(.05,.043,.041)*(1.+.16*grain);
  }
  vec3 L=normalize(vec3(-.43,.82,.58)), K=normalize(vec3(.29,.55,-.9));
  float k=dot(N,L), reached=1.;
  if(stage.z>0.){
    float facing=smoothstep(-.06,.22,k);
    if(facing>0.)reached=mix(1.,keyLight(world+N*.022),stage.z*facing);
  }
  float house=1.-.4*stage.x, truss=(1.+.3*stage.x)*reached, bounce=.03*stage.x;
  vec3 lit=c*(vec3(.60,.62,.68)*house+vec3(.66,.62,.56)*truss*max(k,0.)+(.12+bounce)*N.y);
  // Polished metal shows the hall: a bright truss above, a dark crowd level
  // with the eye and the pale canvas below.
  vec3 R=reflect(-V,N);
  float hall=.16+.95*smoothstep(.12,.62,R.y)+.34*smoothstep(-.1,-.7,R.y);
  lit=mix(lit,c*hall*(1.02*house+.3*truss)+.1*c,.42*metal);
  vec3 tint=mix(vec3(1.),c/max(max(c.r,c.g),max(c.b,.01)),.55);
  lit+=tint*(.62*metal+.05)*pow(max(dot(N,normalize(L+V)),0.),mix(16.,46.,metal))*reached;
  float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
  lit+=vec3(.5,.76,1.)*(.03+.2*fres)*max(dot(N,K),0.)*(.4+.6*metal);
  float peak=max(max(lit.r,lit.g),lit.b), high=max(peak-.8,0.);
  lit*=(min(peak,.8)+high/(1.+high*3.4))/max(peak,.0001);
  gl_FragColor=vec4(lit,1.);
}`;
const castShader = "void main(){gl_FragColor=vec4(1.);}";

const pictures = new Map();
const loader = new T.TextureLoader();
// The picture for one grade. A belt whose picture is missing is left out.
export function beltArt(level) {
  if (!pictures.has(level))
    pictures.set(
      level,
      loader.loadAsync("../assets/quality/belt-" + level + ".webp").then(
        (map) => {
          map.generateMipmaps = true;
          map.minFilter = T.LinearMipmapLinearFilter;
          map.anisotropy = 4;
          return map;
        },
        () => {
          pictures.delete(level);
          return null;
        },
      ),
    );
  return pictures.get(level);
}

function finish(geometry, map, light, defines = {}, extra = {}) {
  const uniforms = { plate: { value: map }, ...light, ...extra };
  const lit = new T.ShaderMaterial({ defines, uniforms, vertexShader, fragmentShader, side: T.DoubleSide });
  const cast = new T.ShaderMaterial({
    defines,
    uniforms,
    vertexShader,
    fragmentShader: castShader,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(geometry, lit);
  mesh.name = "Championship belt";
  mesh.frustumCulled = false;
  mesh.layers.enable(castLayer);
  mesh.userData = { lit, cast };
  return mesh;
}
function shared(actor) {
  const { stage, shadowMap, toLight, bones } = actor.body.children[0].material.uniforms;
  return { light: { stage, shadowMap, toLight }, bones };
}
function dispose(mesh) {
  mesh.geometry.dispose();
  mesh.userData.lit.dispose();
  mesh.userData.cast.dispose();
}

// The path of a belt round one waist, seen from above, and what moves it.
// Take the outside of the body between the ribs and the hips, so the leather
// lies over the hollow of the back and never sinks into the stomach.
export function waistline(geometry, scale, level = 1) {
  const { position, joints, weights } = geometry.attributes;
  const seat = 0.104 / scale.y;
  const near = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i) - seat,
      z = position.getZ(i);
    if (Math.abs(x) > 0.25 || y < -0.1 || y > 0.12) continue;
    const w = [0, 0, 0];
    let arm = 0;
    for (let j = 0; j < 4; j++) {
      const joint = joints.getComponent(i, j),
        share = weights.getComponent(i, j);
      if (joint < 3) w[joint] += share;
      else if (joint < 8 || (joint > 10 && joint < 14) || joint > 16) arm += share;
    }
    if (arm > 0.1) continue;
    near.push({ x: x * scale.x, y, z, w });
  }
  // The plates are tall in front. The leather at the sides is not. Pick the
  // skin it can touch once, then take the outside of that from every angle:
  // the curve round a fixed set of points never folds back on itself.
  const { top, bottom } = outlines[level - 1];
  const tall = (bottom[0] - top[0]) * beltSize.scale * 0.5;
  const reach = 72;
  const pivot = 0.045;
  const skin = near.filter((s) => Math.abs(s.y) <= (s.z > pivot && Math.abs(s.x) < 0.13 ? tall : 0.05));
  let radius = Array.from({ length: reach + 1 }, (_, i) => {
    const angle = (i / reach) * Math.PI,
      nx = Math.sin(angle),
      nz = Math.cos(angle);
    return skin.reduce((far, q) => Math.max(far, Math.abs(q.x) * nx + (q.z - pivot) * nz), 0);
  });
  // Stiff leather rounds off the corners. An average is never inside.
  for (let pass = 0; pass < 12; pass++)
    radius = radius.map((h, i) => (radius[Math.abs(i - 1)] + 2 * h + radius[i < reach ? i + 1 : i - 1]) / 4);
  radius = radius.map((h) => h + beltSize.thick + 0.004);
  // From the support distances back to points on the curve.
  const points = radius.map((h, i) => {
    const angle = (i / reach) * Math.PI,
      step = Math.PI / reach;
    const slope = i === 0 || i === reach ? 0 : (radius[i + 1] - radius[i - 1]) / (2 * step);
    return [
      h * Math.sin(angle) + slope * Math.cos(angle),
      h * Math.cos(angle) - slope * Math.sin(angle) + pivot,
      angle,
    ];
  });
  const run = [0];
  for (let i = 1; i <= reach; i++)
    run.push(run[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  function at(a) {
    const s = Math.min(Math.abs(a), run[reach]),
      d = a < 0 ? -1 : 1;
    let i = 1;
    while (i < reach && run[i] < s) i++;
    const u = clamp((s - run[i - 1]) / Math.max(1e-6, run[i] - run[i - 1]), 0, 1);
    const [x, z, angle] = [0, 1, 2].map((k) => points[i - 1][k] + (points[i][k] - points[i - 1][k]) * u);
    // The ends lap over each other at the back.
    const lap = 0.006 * smooth(s, run[reach] - 0.09, run[reach]) * d;
    return {
      at: new T.Vector3((d * x) / scale.x, seat, z - lap),
      normal: new T.Vector3(d * Math.sin(angle), 0, Math.cos(angle)),
      rise: new T.Vector3(0, 1 / scale.y, 0),
    };
  }
  // The plates are one piece of metal, so they move with the middle of the
  // stomach. The leather takes over from them round the hips.
  function follow(a) {
    const s = Math.max(0, Math.abs(a) - 0.1);
    const spot = at(s * Math.sign(a)).at;
    const total = [0, 0, 0];
    for (const v of near) {
      if (Math.abs(v.y) > 0.045) continue;
      const share = Math.exp(-((v.x - spot.x * scale.x) ** 2 + (v.z - spot.z) ** 2) / 0.0024);
      for (let j = 0; j < 3; j++) total[j] += share * v.w[j];
    }
    const sum = total[0] + total[1] + total[2];
    return sum ? total.map((x) => x / sum) : [0, 1, 0];
  }
  return { at, follow, half: run[reach] };
}

// Fasten a belt round a wrestler's waist. It is part of the body from then on.
export function wearBelt(actor, level, map) {
  const { geometry } = actor.body.children[0];
  if (!geometry.attributes.joints) return null;
  const line = waistline(geometry, actor.body.scale, level);
  const list = columns(level, line.half, true);
  const g = build(list);
  lay(g, list, line.at);
  const joints = new Uint8Array(4 * ring * list.length),
    weights = new Float32Array(4 * ring * list.length);
  list.forEach(({ a }, k) => {
    const w = line.follow(a);
    for (let r = 0; r < ring; r++)
      for (let j = 0; j < 3; j++) {
        joints[4 * (k * ring + r) + j] = j;
        weights[4 * (k * ring + r) + j] = w[j];
      }
  });
  g.setAttribute("joints", new T.BufferAttribute(joints, 4));
  g.setAttribute("weights", new T.BufferAttribute(weights, 4));
  const { light, bones } = shared(actor);
  const mesh = finish(g, map, light, { WORN: 1, BONES: bones.value.length }, { bones });
  actor.body.add(mesh);
  return mesh;
}

// A belt in somebody's hands, or folded on the timekeeper's table.
export function looseBelt(level, map, actor) {
  const list = columns(level, beltSize.half, false);
  const g = build(list);
  g.attributes.position.setUsage(T.DynamicDrawUsage);
  g.attributes.normal.setUsage(T.DynamicDrawUsage);
  const mesh = finish(g, map, shared(actor).light);
  // The shadow pass takes a cast of bodies, so give it one.
  const body = new T.Group();
  body.add(mesh);
  return {
    body,
    place(belt) {
      const axes = beltAxes(belt);
      lay(g, list, (a) => sample(belt, axes, a));
    },
    dispose: () => dispose(mesh),
  };
}
