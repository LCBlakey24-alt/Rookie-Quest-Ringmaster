// The parts that dress a stage: light tubes, lamps, lasers, fire, screens and
// struts, each beside the ramp, on the stage, overhead or at all three. They
// keep clear of the walk, the cameras on it and the main screen. Light eases
// with the entrance and moves slowly. Nothing here flashes, and with reduced
// motion it all holds still.
import * as T from "../vendor/three/three.module.min.js";
import { ramp, wayHeight } from "./ringside-footwork.mjs";
import { artwork, solids } from "./ringside-solids.mjs";
import { rampBeams } from "./ringside-ramplights.mjs";
import { isAt } from "./stage-plan.mjs";

const { PI, sin, cos, min, max, round, abs } = Math;
const sides = [-1, 1];
const alloy = 0x9aa7b8,
  dark = 0x141a24;
const row = (from, to, gap) => {
  const count = max(1, round(abs(to - from) / gap));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
};
// Beside the ramp: outside the rails and short of the front seats.
export const verge = 2.2;

// Panels of light set in the floor of the ramp, dim enough to walk on.
export function litFloor(light) {
  const material = new T.ShaderMaterial({
    uniforms: light,
    vertexShader: `varying vec2 at;varying float deep;void main(){
      at=(modelMatrix*vec4(position,1.)).xz;
      vec4 eye=modelViewMatrix*vec4(position,1.);deep=-eye.z;
      gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `uniform vec3 tint,rest,air;uniform float wash,time,design,haze;
      varying vec2 at;varying float deep;
      ${artwork}
      void main(){
        vec2 cell=at/.6, f=.5-abs(fract(cell)-.5);
        float px=max(fwidth(cell.x),fwidth(cell.y));
        float frame=1.-smoothstep(.02,.02+max(px,.012),min(f.x,f.y));
        float picture=art(vec2(at.x*.8,1.6+.45*sin(.35*at.y)));
        vec3 hue=mix(rest*vec3(.35,.5,.8),tint,wash);
        vec3 c=hue*(.13+.42*picture)*(.6+.4*wash);
        c*=.88+.12*smoothstep(.0,.5,min(f.x,f.y));
        c=mix(c,vec3(.02,.03,.05),frame*.75*(1.-smoothstep(.25,.8,px)));
        float thick=1.-exp(-haze*haze*deep*deep*.6);
        gl_FragColor=vec4(mix(c,air,thick),.5);}`,
  });
  material.userData.selfLit = true;
  return material;
}

// Thin beams, always turned to face the camera, soft at the edges and fading
// along their length. `aim(i, t)` gives the direction of each.
function lasers(beams, light) {
  const n = beams.length;
  const from = new Float32Array(n * 12),
    to = new Float32Array(n * 12),
    corner = new Float32Array(n * 8),
    index = [];
  beams.forEach(({ at }, i) => {
    for (let j = 0; j < 4; j++) {
      from.set(at, i * 12 + j * 3);
      corner.set([j % 2 ? 1 : -1, j > 1 ? 1 : 0], i * 8 + j * 2);
    }
    index.push(...[0, 1, 2, 1, 3, 2].map((k) => 4 * i + k));
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(from, 3));
  geometry.setAttribute("tip", new T.BufferAttribute(to, 3));
  geometry.setAttribute("corner", new T.BufferAttribute(corner, 2));
  geometry.setIndex(index);
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: light,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 tip;attribute vec2 corner;
        varying vec2 c;varying float deep,thin;
        void main(){
          vec4 a=modelViewMatrix*vec4(position,1.), b=modelViewMatrix*vec4(tip,1.);
          vec3 along=normalize(b.xyz-a.xyz);
          vec4 eye=mix(a,b,corner.y);
          vec3 across=cross(along,normalize(eye.xyz));
          across/=max(length(across),.05);
          // Never thinner than a pixel or so, and dimmer instead.
          float wide=.05, least=-eye.z*.0032;
          thin=min(1.,wide/max(least,1e-4));
          eye.xyz+=across*corner.x*max(wide,least);
          c=corner;deep=-eye.z;
          gl_Position=projectionMatrix*eye;}`,
      fragmentShader: `uniform vec3 tint,rest;uniform float wash;
        varying vec2 c;varying float deep,thin;
        void main(){
          float x=abs(c.x), glow=exp(-7.*x*x)*(1.-x);
          vec3 hue=mix(rest*vec3(.4,.65,1.),tint,wash);
          hue=mix(hue,vec3(1.),(.25+.3*wash)*exp(-30.*x*x));
          float a=glow*pow(1.-c.y,.7)*(.16+.84*wash)*mix(.6,1.,thin)*smoothstep(.6,2.5,deep);
          gl_FragColor=vec4(hue,a);}`,
    }),
  );
  mesh.name = "Lasers";
  mesh.frustumCulled = false;
  const tip = geometry.attributes.tip;
  let last = null;
  return {
    mesh,
    animate(t) {
      if (t === last) return;
      last = t;
      beams.forEach(({ at, turn, lift, long, sway, pace, phase }, i) => {
        // `lift` is the angle up from the floor, `turn` the heading from +Z.
        const a = turn + sway * sin(pace * t + phase),
          b = lift + 0.35 * sway * sin(0.7 * pace * t + 1.3 * phase);
        const end = [at[0] + long * cos(b) * sin(a), at[1] + long * sin(b), at[2] + long * cos(b) * cos(a)];
        for (let j = 0; j < 4; j++) to.set(end, i * 12 + j * 3);
      });
      tip.needsUpdate = true;
    },
  };
}

// Flames that lick upwards. Their brightness is steady: only the shape moves.
function flames(spots, light) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attribute = (name, size, get) =>
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(spots.flatMap(get)), size));
  attribute("foot", 3, ({ at }) => at);
  attribute("size", 3, ({ wide, tall }, i) => [wide, tall, (i * 0.61803) % 1]);
  geometry.instanceCount = spots.length;
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: light,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 foot,size;varying vec2 q;varying float seed;
        void main(){
          vec4 eye=modelViewMatrix*vec4(foot,1.);
          vec3 up=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz);
          vec3 across=normalize(cross(up,-normalize(eye.xyz)));
          eye.xyz+=across*position.x*size.x*2.6+up*(1.9*position.y-.42)*size.y;
          q=vec2(position.x*5.2,1.9*position.y-.36);seed=size.z;
          gl_Position=projectionMatrix*eye;}`,
      fragmentShader: `uniform float time,wash;varying vec2 q;varying float seed;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        float smoke(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
        void main(){
          float y=max(q.y,0.), s=seed*37., t=time*1.15;
          vec2 far=vec2(q.x*.42,(q.y-.3)*.82);
          float halo=pow(max(0.,1.-length(far)/.95),2.2);
          float bend=(smoke(vec2(s,y*2.-t))-.5)*.75*y+(smoke(vec2(s+q.x*1.6,y*4.2-1.7*t))-.5)*.42*y;
          float x=q.x+bend;
          // Wide at the bowl, drawn to several points above it.
          float tongue=.62+.3*smoke(vec2(s+q.x*2.3+3.,.6*t))+.1*sin(s);
          float body=sqrt(max(0.,min(1.,y*7.)))*pow(max(0.,1.-y/tongue),.62);
          float d=abs(x)/max(.02,.82*body);
          float core=smoothstep(1.,.15,d)*smoothstep(tongue,tongue*.55,y)*smoothstep(-.01,.05,q.y);
          vec3 c=mix(vec3(1.,.24,.03),vec3(1.,.62,.14),smoothstep(.15,.7,core));
          c=mix(c,vec3(1.,.9,.6),smoothstep(.55,1.,core)*smoothstep(.6,.05,y));
          vec3 warm=vec3(1.,.42,.1)*.3*halo;
          gl_FragColor=vec4(c*core*(.78+.17*wash)+warm*(1.-.6*core),1.);}`,
    }),
  );
  mesh.name = "Flames";
  mesh.frustumCulled = false;
  return mesh;
}

// Where every chosen part stands. All of it comes from the room's own size, so
// the same choice fits a school gym and a stadium.
export function stageParts({
  scene,
  stage,
  room,
  set,
  light,
  screen,
  screenBase,
  shaft,
  standing,
  floors = [],
}) {
  const { design, stageWidth, portalWidth, roof, pitch, rampEnd, outdoors, trim } = room;
  const on = (part, place) => isAt(design, part, place);
  const edge = ramp.edge - room.run,
    crest = ramp.top + room.rise;
  const height = wayHeight(room);
  const floor = -1.03;
  const wide = stageWidth / 2,
    portal = portalWidth / 2,
    half = screen.width / 2,
    top = screenBase + screen.height,
    // The height parts hang from, in the stage's axes.
    grid = min(outdoors ? 99 : roof - room.rise - 0.4, top + 0.75);
  const beside = solids(light, (x, y, z, size) => set.flare(x, y, z, size)),
    above = solids(light, (x, y, z, size) =>
      set.flare(x + stage.position.x, y + stage.position.y, z + stage.position.z, size),
    );
  // The front of the deck, or in front of the building's own wings where those
  // reach out past it. There a stand on the floor brings a part up to the deck.
  const front = (x) => {
    if (design.id !== "house") return -14.72;
    const wing = max(-14.72, -14.95 + 0.584 * (x - portal - 0.4));
    // A hired standing area ends at -13.86, 7.4 m out.
    return standing && x < 7.75 ? min(wing, -14.15) : wing;
  };
  const stand = (x, z, size) => {
    if (z <= -14.6) return;
    const foot = floor - room.rise;
    above.box(x, (foot + 0.27) / 2, z, size, 0.27 - foot, size, dark, { finish: "steel" });
  };
  // Along the ramp from the stage towards the ring.
  const reach = (share) => edge + (rampEnd - edge) * share;
  const flat = pitch === 0;

  // Struts first: other parts may hang from them.
  if (on("struts", "ramp")) {
    const gates = outdoors ? row(edge + 1, reach(0.62), 3.6) : row(edge + 0.95, edge + 5.35, 2.2);
    gates.forEach((z, i) => {
      // Room to walk under, and no higher than the line of sight from the far
      // side of the ring to the foot of the screen. Where there isn't room for
      // both, the pillars stand without a bar across.
      // The stage, and so its screen, may be down on the floor.
      const foot = screenBase + room.rise,
        sight = foot + ((2.3 - foot) * (z + 16.7)) / (room.run + 3 + 16.7);
      const least = height(z) + 2.75,
        most = min(sight - 0.2, roof - 0.5),
        open = most < least;
      const head = open ? least + 0.5 : min(height(z) + (outdoors ? 4 : 3.95 + 0.42 * i), most);
      for (const d of sides) {
        beside.truss([d * 2.24, floor, z], [d * 2.24, head, z], 0.26, alloy, { finish: "steel" });
        beside.box(d * 2.22, floor + 0.05, z, 0.34, 0.1, 0.5, dark, { finish: "steel" });
        beside.beam([d * 2.09, floor + 0.3, z], [d * 2.09, head - 0.2, z], 0.045, trim, {
          finish: "tube",
          tinted: 1,
          seg: 8,
        });
      }
      if (open) return;
      beside.truss([-2.37, head, z], [2.37, head, z], 0.26, alloy, { finish: "steel" });
      beside.beam([-2.05, head - 0.17, z], [2.05, head - 0.17, z], 0.045, trim, {
        finish: "tube",
        tinted: 1,
        seg: 8,
      });
    });
  }
  if (on("struts", "stage")) {
    const x = wide - 0.2,
      z = front(x) - 0.1;
    for (const d of sides) {
      stand(d * x, z, 0.6);
      above.truss([d * x, 0.27, z], [d * x, grid, z], 0.4, alloy, { finish: "steel" });
      above.box(d * x, 0.33, z, 0.75, 0.12, 0.6, dark, { finish: "steel" });
      above.truss([d * x, grid, z], [d * x, grid - 1.1, -17.2], 0.3, alloy, { finish: "steel" });
    }
    above.truss([-x - 0.2, grid, z], [x + 0.2, grid, z], 0.4, alloy, { finish: "steel" });
  }
  if (on("struts", "overhead")) {
    const x = wide - 0.7,
      far = -16.8,
      near = -11.2;
    for (const d of sides) {
      above.truss([d * x, grid + 0.1, far], [d * x, grid + 0.1, near], 0.36, alloy, { finish: "steel" });
      for (const z of [-15.4, -13.3]) {
        above.truss([d * (half + 0.15), grid + 0.1, z], [d * x, grid + 0.1, z], 0.26, alloy, {
          finish: "steel",
        });
        if (!outdoors) above.beam([d * x, grid + 0.2, z], [d * x, roof - room.rise, z], 0.025, dark);
      }
    }
    above.truss([-x, grid + 0.1, near], [x, grid + 0.1, near], 0.36, alloy, { finish: "steel" });
  }

  // Light tubes.
  const glass = { finish: "tube", tinted: 1, seg: 8 };
  if (on("tubes", "ramp"))
    for (const z of row(edge + 0.55, reach(outdoors ? 0.8 : 0.74), outdoors ? 1.7 : 0.92)) {
      const share = (z - edge) / (rampEnd - edge);
      for (const d of sides) {
        const head = height(z) + 1.9 - 0.95 * share;
        beside.beam([d * (verge + 0.02), floor, z], [d * (verge + 0.02), height(z) + 0.05, z], 0.1, dark);
        beside.beam([d * verge, height(z) + 0.05, z], [d * verge, head, z], 0.06, trim, glass);
      }
    }
  if (on("tubes", "stage"))
    for (const d of sides)
      row(portal + 0.15, wide - 0.2, 0.42).forEach((x, i) => {
        const tall = 1 + 1.15 * (0.5 + 0.5 * sin(i * 1.35 + 0.4));
        const z = front(x);
        stand(d * x, z, 0.12);
        above.box(d * x, 0.32, z, 0.16, 0.1, 0.16, dark);
        above.beam([d * x, 0.37, z], [d * x, 0.37 + tall, z], 0.08, trim, glass);
      });
  if (on("tubes", "overhead")) {
    for (const d of sides)
      row(half + 0.35, wide - 0.15, 0.45).forEach((x, i) => {
        const long = min(grid - 4.2, 1.1 + 1.5 * (0.5 + 0.5 * sin(i * 1.7 + 1)));
        const z = front(x) + 0.35 * (i % 2);
        above.beam([d * x, grid, z], [d * x, grid - long, z], 0.08, trim, glass);
        above.beam([d * x, grid, z], [d * x, grid + (outdoors ? 0.3 : 0.4), z], 0.015, dark);
      });
    above.beam([-wide, grid + 0.06, -14.42], [wide, grid + 0.06, -14.42], 0.07, dark);
  }

  // Lamps: a box on the floor or a bar, and a soft beam that leans slowly.
  const movers = [];
  const air = { tint: { value: new T.Color() }, glow: { value: 0 } };
  const beam = shaft(air, 2.2);
  const lamp = (kit, parent, at, { up, out, lean = 0, swing = 0.1, long = 6, size = 1.2 }) => {
    const [x, y, z] = at,
      d = Math.sign(x) || 1;
    kit.box(x, y - up * 0.06, z, 0.34, 0.14, 0.34, dark, { finish: "steel" });
    kit.column(x, y + up * 0.07, z, 0.13, 0.14, 0x1c2430, { seg: 14 });
    kit.column(x, y + up * 0.15, z, 0.105, 0.03, 0xfff4e0, { seg: 14, glow: 1, tinted: 0.55 });
    kit.flare(x, y + up * 0.2, z, size);
    const cone = new T.Mesh(
      new T.CylinderGeometry(0.62, 0.09, long, 18, 1, true).translate(0, long / 2, 0),
      beam,
    );
    // The shaft is brightest where its texture ends, at the lamp.
    const { uv } = cone.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    cone.position.set(x, y + up * 0.16, z);
    cone.name = "Lamp beam";
    parent.add(cone);
    movers.push({ cone, up, out: -d * out, lean, swing, phase: movers.length * 1.9 });
  };
  if (on("lamps", "ramp"))
    for (const z of row(edge + 0.9, reach(outdoors ? 0.75 : 0.6), outdoors ? 3.4 : 1.55))
      for (const d of sides) {
        beside.box(d * verge, (floor + height(z)) / 2, z, 0.3, height(z) - floor, 0.3, dark, {
          finish: "steel",
        });
        lamp(beside, scene, [d * verge, height(z) + 0.1, z], { up: 1, out: 0.34, long: 5.2, size: 0.95 });
      }
  if (on("lamps", "stage"))
    for (const d of sides)
      row(portal + 0.3, wide - 0.3, 1.05).forEach((x, i) => {
        stand(d * x, front(x), 0.3);
        lamp(above, stage, [d * x, 0.4, front(x)], {
          up: 1,
          out: 0.16 + 0.16 * i,
          lean: -0.05,
          long: 6.4,
          swing: 0.13,
        });
      });
  if (on("lamps", "overhead")) {
    above.truss([-wide + 0.1, grid, -14.5], [wide - 0.1, grid, -14.5], 0.3, alloy, { finish: "steel" });
    for (const d of sides)
      row(half + 0.45, wide - 0.4, 0.95).forEach((x, i) =>
        lamp(above, stage, [d * x, grid - 0.28, -14.5], {
          up: -1,
          out: -0.1 - 0.05 * i,
          lean: 0.1,
          long: grid - 0.6,
        }),
      );
    for (const x of row(-half + 0.35, half - 0.35, 1.1)) {
      above.box(x, grid - 0.24, -14.5, 0.3, 0.2, 0.3, dark, { finish: "steel" });
      above.column(x, grid - 0.35, -14.5, 0.1, 0.03, 0xfff4e0, { seg: 12, glow: 1, tinted: 0.55 });
      above.flare(x, grid - 0.38, -14.42, 0.95);
    }
  }

  // Lasers fan up and out, over the seats and never along the walk.
  const beams = [];
  // Side by side like the ribs of a fan, from `low` to `high` above the floor,
  // out to side `d` and a little towards the ring. `long(angle)` stops each one.
  const fan = (at, d, count, { low, high, long, forward = 0.2, sway = 0.1 }) => {
    const group = beams.length;
    for (let k = 0; k < count; k++) {
      const lift = low + ((high - low) * k) / (count - 1);
      beams.push({
        at,
        turn: d * (PI / 2 - forward),
        lift,
        long: long(lift),
        sway,
        // Slow, and a fan swings as one.
        pace: 0.23,
        phase: group * 0.7,
      });
    }
  };
  const projector = (kit, x, y, z, yaw = 0) => {
    kit.box(x, y, z, 0.34, 0.2, 0.3, dark, { finish: "steel", yaw });
    kit.box(x, y + 0.11, z, 0.24, 0.02, 0.16, trim, { glow: 0.9, tinted: 1, yaw });
  };
  const roofline = outdoors ? 40 : roof - 0.6;
  if (on("lasers", "ramp"))
    for (const z of row(edge + 1.5, reach(outdoors ? 0.7 : 0.55), outdoors ? 5 : 2.4))
      for (const d of sides) {
        const y = height(z) + 0.05;
        beside.box(d * verge, (floor + y) / 2, z, 0.24, y - floor, 0.24, dark, { finish: "steel" });
        projector(beside, d * verge, y + 0.1, z);
        fan([d * verge, y + 0.22, z], d, 5, {
          low: 0.95,
          high: 1.45,
          long: (lift) => min(11, (roofline - y) / sin(lift)),
        });
      }
  const shift = (at) => [at[0], at[1] + room.rise, at[2] - room.run];
  const up = (lift) => min(14, (roofline - room.rise - 0.55) / sin(lift));
  if (on("lasers", "stage"))
    for (const d of sides) {
      for (const [x, count, low, high] of [
        [portal + 0.35, 9, 0.55, 1.5],
        [wide - 0.25, 7, 0.5, 1.75],
      ]) {
        const z = front(x);
        stand(d * x, z, 0.3);
        projector(above, d * x, 0.42, z);
        fan(shift([d * x, 0.55, z]), d, count, { low, high, long: up });
      }
    }
  if (on("lasers", "overhead"))
    for (const d of sides) {
      const x = half + 0.4,
        y = grid - 0.2;
      projector(above, d * x, y + 0.12, -14.4);
      above.beam([d * x, y + 0.2, -14.4], [d * x, grid + 0.4, -14.4], 0.03, dark);
      // Down over the wings as far as the deck or the end of the stage.
      fan(shift([d * x, y, -14.4]), d, 9, {
        low: -1.5,
        high: -0.35,
        forward: 0,
        sway: 0.05,
        long: (lift) => min((y - 0.35) / -sin(lift), (wide + 0.9 - x) / cos(lift)),
      });
      // And out over the seats, well above everybody.
      fan(shift([d * x, y, -14.4]), d, 5, {
        low: 0.02,
        high: 0.3,
        forward: 0.7,
        long: (lift) => min(outdoors ? 26 : 15, (roofline - room.rise - y) / sin(lift)),
      });
    }
  const rays = beams.length ? lasers(beams, light) : null;
  if (rays) scene.add(rays.mesh);

  // Fire in bowls. Nobody sits or walks within reach of one.
  const spots = [];
  const bowl = (kit, move, x, y, z, size, tall, foot) => {
    kit.column(x, y - 0.09 * size, z, 0.12 * size, 0.2 * size, 0x2a2320, {
      top: 0.3 * size,
      seg: 16,
      finish: "rust",
    });
    kit.arc(x, y + 0.01, z, 0.3 * size, 0.04, 0x8a5a2c, { pitch: PI / 2, seg: 20, glow: 0.35 });
    if (foot != null) kit.beam([x, foot, z], [x, y - 0.15 * size, z], 0.09, 0x2a2320, { seg: 8 });
    spots.push({ at: move([x, y, z]), wide: 0.62 * size, tall });
  };
  if (on("fire", "ramp"))
    for (const z of outdoors ? row(edge + 0.9, edge + 16, 3) : row(edge + 0.8, -11, 1.35))
      for (const d of sides) bowl(beside, (p) => p, d * verge, height(z) + 0.62, z, 0.8, 0.85, floor);
  if (on("fire", "stage"))
    for (const d of sides)
      for (const x of row(portal + 0.45, wide - 0.45, 1.7)) {
        stand(d * x, front(x) - 0.06, 0.4);
        bowl(above, shift, d * x, 0.72, front(x) - 0.06, 1.15, 1.8, 0.27);
      }
  if (on("fire", "overhead"))
    for (const d of sides) {
      const x = d * min(half + 0.55, wide - 0.4),
        y = min(grid - 1.7, top - 0.2);
      bowl(above, shift, x, y, -15.1, 1, 1.15);
      for (const [a, b] of [
        [-0.25, 0.1],
        [0.25, 0.1],
        [0, -0.25],
      ])
        above.beam([x + a, y, -15.1 + b], [x + a * 0.2, grid + 0.3, -15.1], 0.02, 0x4a4038);
    }
  if (spots.length) scene.add(flames(spots, light));

  // Screens: low boards down the ramp, panels on the deck, banners overhead.
  const picture = (kit, x, y, z, w, h, o = {}) => {
    kit.box(x, y, z, w, h, 0.09, 0x0c1018, o);
    kit.at(x, y, z, o.yaw ?? 0, () => {
      kit.box(0, 0, 0.05, w - 0.05, h - 0.05, 0.02, trim, { finish: "screen" });
      kit.box(0, 0, -0.05, w - 0.05, h - 0.05, 0.02, trim, { finish: "screen" });
    });
  };
  if (on("screens", "ramp")) {
    // Down the sides of a raised runway; standing along the edge of the others.
    const hung = flat && crest > -0.3;
    const cuts = row(edge + 0.1, rampEnd - (hung ? 0.1 : 0.3), 1);
    for (let i = 1; i < cuts.length; i++) {
      const z = (cuts[i - 1] + cuts[i]) / 2,
        long = (cuts[i] - cuts[i - 1]) / cos(pitch) - 0.02;
      const y = height(z) + (hung ? -0.42 : 0.3),
        tall = hung ? 0.62 : 0.46;
      for (const d of sides) {
        beside.box(d * (hung ? 1.86 : 1.835), y, z, 0.05, tall, long, 0x0c1018, { pitch });
        for (const face of [-1, 1])
          beside.box(d * (hung ? 1.86 : 1.835) + face * 0.028, y, z, 0.012, tall - 0.05, long - 0.02, trim, {
            finish: "screen",
            pitch,
          });
      }
    }
  }
  if (on("screens", "stage"))
    for (const d of sides) {
      const free = wide - portal - 0.2,
        count = max(1, round(free / 1.25)),
        w = min(1.15, free / count - 0.12);
      for (let i = 0; i < count; i++) {
        const x = portal + 0.15 + (free * (i + 0.5)) / count,
          z = front(x) - 0.04,
          tall = 1.55 + 0.35 * (i % 2);
        stand(d * x, z, 0.36);
        above.box(d * x, 0.32, z, w * 0.8, 0.1, 0.4, dark, { finish: "steel" });
        picture(above, d * x, 0.37 + tall / 2, z, w, tall, { yaw: -d * 0.12 });
      }
    }
  if (on("screens", "overhead"))
    for (const d of sides) {
      const free = wide - half - 0.25,
        count = max(1, round(free / 1.3)),
        w = min(1.25, free / count - 0.1);
      for (let i = 0; i < count; i++) {
        const x = half + 0.25 + (free * (i + 0.5)) / count,
          tall = min(1.6, grid - 4.4) - 0.3 * (i % 2);
        picture(above, d * x, grid - 0.1 - tall / 2, front(x) - 0.2, w, tall, { yaw: -d * 0.2 });
        for (const v of [-0.35, 0.35])
          above.beam(
            [d * x + v * w, grid - 0.1, front(x) - 0.2],
            [d * x + v * w, grid + 0.4, front(x) - 0.2],
            0.02,
            dark,
          );
      }
    }
  // Moving lights on posts, wherever nothing else stands beside the ramp.
  let heads = null;
  if (design.beams !== "off") {
    const taken = [
      ...(on("tubes", "ramp") ? row(edge + 0.55, reach(outdoors ? 0.8 : 0.74), outdoors ? 1.7 : 0.92) : []),
      ...(on("lamps", "ramp") ? row(edge + 0.9, reach(outdoors ? 0.75 : 0.6), outdoors ? 3.4 : 1.55) : []),
      ...(on("lasers", "ramp") ? row(edge + 1.5, reach(outdoors ? 0.7 : 0.55), outdoors ? 5 : 2.4) : []),
      ...(on("fire", "ramp") ? (outdoors ? row(edge + 0.9, edge + 16, 3) : row(edge + 0.8, -11, 1.35)) : []),
    ];
    const free = (z) => taken.every((other) => abs(other - z) > 0.34);
    const rows = row(edge + 1, reach(outdoors ? 0.84 : 0.72), outdoors ? 3.1 : 1.7).flatMap((z) => {
      const near = [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45, 0.6, -0.6].map((by) => z + by).find(free);
      return near === undefined ? [] : [near];
    });
    heads = rampBeams({
      design,
      floors,
      rows,
      height,
      side: verge,
      light,
      high: roofline,
      post: (x, y, z) => beside.box(x, (floor + y) / 2, z, 0.3, y - floor, 0.3, dark, { finish: "steel" }),
    });
    heads.meshes.forEach((part) => scene.add(part));
  }
  if (beside.size()) scene.add(beside.mesh("Ramp dressing"));
  if (above.size()) stage.add(above.mesh("Stage dressing"));

  const warm = new T.Color(1, 0.9, 0.72);
  // Everything follows the clock in the light's uniforms, which stays at nought
  // with reduced motion.
  return function animate(t, cue, motion) {
    heads?.animate(t, cue, motion);
    const wash = light.wash.value;
    air.tint.value.copy(warm).lerp(light.tint.value, wash);
    air.glow.value = 0.1 + 0.34 * wash;
    for (const { cone, up, out, lean, swing, phase } of movers) {
      const sway = swing * sin(0.31 * t + phase);
      cone.rotation.set(
        lean * up + (up < 0 ? PI : 0) + 0.5 * swing * sin(0.23 * t + 2 * phase),
        0,
        up * out + sway,
      );
    }
    rays?.animate(t);
  };
}
