// The floors of the ramp that light up, and the moving lights down both sides
// of it. The lamps are the ones that hang on the stage's frames, standing on
// posts by the ramp: they shine on its floor, up over the crowd, or both in
// turn. Every change is seconds long, and with reduced motion it all holds still.
import * as T from "../vendor/three/three.module.min.js";
import { lampRig } from "./ringside-kit.mjs";
import { aimAt, lampAt } from "./lamp-plan.mjs";

const { PI, sin, cos, min, max, abs, round } = Math;
const glass = `
  float thick=1.-exp(-haze*haze*deep*deep*.6);
  gl_FragColor=vec4(mix(c,air,thick),.5);`;
const vertexShader = `varying vec2 at,on;varying float deep;void main(){
  at=(modelMatrix*vec4(position,1.)).xz;on=uv;
  vec4 eye=modelViewMatrix*vec4(position,1.);deep=-eye.z;
  gl_Position=projectionMatrix*eye;}`;
const lit = (material) => Object.assign(material, { userData: { selfLit: true } });

// Between the lit rails there is this much floor to see.
export const clear = 2.79;
const across = 3.6;

// The show's video down the whole ramp. The picture is an upright one, sixteen
// high to nine across, and repeats as many times as it fits, so that nothing is
// cut off or drawn out. Its top is towards the stage.
export const pictures = (long) => max(1, round((long * 9) / (clear * 16)));
export function videoFloor(map, light, long) {
  return lit(
    new T.ShaderMaterial({
      uniforms: { ...light, map: { value: map }, times: { value: pictures(long) }, reach: { value: long } },
      vertexShader,
      fragmentShader: `uniform sampler2D map;uniform vec3 air;uniform float haze,times,reach;
        varying vec2 at,on;varying float deep;
        void main(){
          vec2 p=vec2((on.x-.5)*${(across / clear).toFixed(4)}+.5,on.y*times);
          vec3 c=textureGrad(map,vec2(clamp(p.x,0.,1.),fract(p.y)),dFdx(p),dFdy(p)).rgb;
          // Close to, the lamps in it, and the joints of its half-metre panels.
          vec2 m=vec2(on.x*${across.toFixed(1)},on.y*reach), cell=m/.025, panel=m/.5;
          float px=max(fwidth(m.x),fwidth(m.y));
          float lamp=1.12-1.1*dot(fract(cell)-.5,fract(cell)-.5);
          c*=mix(lamp,1.,smoothstep(.22,.6,px/.025));
          vec2 near=(.5-abs(fract(panel)-.5))*.5;
          c*=1.-.35*(1.-smoothstep(.002,.004+px,min(near.x,near.y)))*min(1.,.012/max(px,1e-4));
          c*=.62*step(abs(p.x-.5),.5);
          ${glass}}`,
    }),
  );
}

// Squares of light. Each has a colour and a pace of its own, eight seconds or
// more from dark to dark: the wrestler's colour, and others that go with it.
export function squaresFloor(light) {
  return lit(
    new T.ShaderMaterial({
      uniforms: light,
      vertexShader,
      fragmentShader: `uniform vec3 tint,rest,air;uniform float wash,time,haze;
        varying vec2 at,on;varying float deep;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          vec2 cell=at/.7, f=.5-abs(fract(cell)-.5), id=floor(cell);
          float px=max(fwidth(cell.x),fwidth(cell.y)), pick=hash(id+3.7);
          vec3 own=mix(rest,tint,wash);
          vec3 other=mix(vec3(.95,.62,.16),tint.gbr,wash), third=mix(vec3(.2,.5,1.),tint.brg,wash);
          vec3 hue=pick<.4?own:pick<.62?other:pick<.84?third:mix(own,vec3(1.),.6);
          float pace=mix(.3,.75,hash(id+9.1));
          float on=smoothstep(.1,.95,.5+.5*sin(pace*time+6.2832*hash(id)));
          float edge=1.-smoothstep(.03,.03+max(px,.02),min(f.x,f.y));
          float middle=smoothstep(0.,.5,min(f.x,f.y));
          vec3 c=hue*(.05+.62*on*(.72+.28*middle))*(.7+.3*wash);
          c=mix(c,vec3(.02,.025,.04),edge*(1.-smoothstep(.3,.9,px)));
          ${glass}}`,
    }),
  );
}

// Pools of light over any floor. `pools` are [x, z, reach, level] in the hall.
function poolMaterial(count) {
  return new T.ShaderMaterial({
    uniforms: {
      pools: { value: Array.from({ length: count }, () => new T.Vector4()) },
      hues: { value: Array.from({ length: count }, () => new T.Color()) },
      local: { value: new T.Matrix4() },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `uniform mat4 local;varying vec2 at;varying float side;void main(){
      at=(local*vec4(position,1.)).xz;side=uv.x;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec4 pools[${count}];uniform vec3 hues[${count}];varying vec2 at;varying float side;
      void main(){
        vec3 c=vec3(0.);
        for(int i=0;i<${count};i++){
          vec2 d=(at-pools[i].xy)/(pools[i].z*vec2(1.35,1.));
          float r=dot(d,d);
          c+=hues[i]*pools[i].w*(.8*exp(-2.6*r)+.35*(1.-smoothstep(.55,.9,r)));
        }
        gl_FragColor=vec4(min(c,vec3(.8))*smoothstep(.0,.05,side)*smoothstep(1.,.95,side),1.);}`,
  });
}

// Where the pool of one lamp is on the ramp. It stands at `z` on side `d`.
export function poolAt(look, { d, z, share, order }, t, aim) {
  const pace = 0.42 * t;
  let x = -0.15 * d,
    along = z + 0.35;
  if (look === "sweep") x += 0.75 * sin(pace + 0.9 * order);
  else if (look === "nod") along += 1.05 * sin(pace + 0.9 * order);
  else if (look === "circle") [x, along] = [x + 0.7 * sin(pace + order), along + 0.75 * cos(pace + order)];
  else if (look === "fan") along += 1.2 * share * sin(pace);
  else if (look === "cross") x += 0.85 * (order % 2 ? 1 : -1) * sin(pace);
  else if (look === "wave") x += 0.8 * sin(pace + 3 * share);
  else if (look === "follow" && aim?.weight > 0) {
    // As far along as this lamp can turn, and no further.
    const near = max(0, 1 - abs(aim.z - z) / 5) * aim.weight;
    x += (aim.x - x) * near;
    along += (min(z + 3, max(z - 3, aim.z)) - along) * near;
  }
  return [x, along];
}

// `floors` are the meshes of the ramp, `rows` where along it a post can stand,
// and `height` the ramp's height there.
export function rampBeams({ design, floors, rows, height, side, light, high, post }) {
  const rig = lampRig(light),
    all = [];
  // A floor with a light of its own needs less on top of it, or it turns white.
  const strength = ["screen", "squares", "lit"].includes(design.floor) ? 0.34 : 0.75;
  rows.forEach((z, order) => {
    const share = rows.length > 1 ? (2 * order) / (rows.length - 1) - 1 : 0;
    for (const d of [-1, 1]) {
      const sky = design.beams === "sky" || (design.beams === "both" && order % 2 === 1);
      const y = height(z) + (sky ? 0.1 : 0.32);
      post(d * side, y, z);
      const at = [d * side, y, z];
      const own = { d, z, share, order, sky, at };
      own.lamp = rig.add(
        sky
          ? { kind: "beam", at, hang: false, size: 0.9, beam: min(11, high - y), spread: 0.055 }
          : { kind: "mover", at, hang: false, size: 0.9, beam: 2.3, spread: 0.12 },
      );
      all.push(own);
    }
  });
  const lights = rig.meshes("Ramp lights");
  const down = all.filter(({ sky }) => !sky);
  const pool = down.length ? poolMaterial(down.length) : null;
  const over = pool
    ? floors.map((floor) => {
        const copy = new T.Mesh(floor.geometry, pool.clone());
        copy.position.copy(floor.position);
        copy.rotation.copy(floor.rotation);
        copy.updateMatrix();
        copy.material.uniforms.local.value.copy(copy.matrix);
        // One list of pools for every part of the floor.
        copy.material.uniforms.pools = pool.uniforms.pools;
        copy.material.uniforms.hues = pool.uniforms.hues;
        copy.name = "Light on the ramp";
        copy.renderOrder = 1;
        return copy;
      })
    : [];
  function animate(t, cue = {}, motion = true) {
    if (!motion) t = 0;
    const aim = motion ? cue.aim : null;
    for (const one of all) {
      const { d, order, share, at, sky, lamp } = one;
      if (sky) {
        // Out over the crowd; or in, to cross high above the walk.
        const cross = design.moves === "cross";
        const look = design.moves === "follow" ? "wave" : design.moves;
        const rest = {
          share,
          order,
          pan: d * (cross ? -PI / 2 : 1.25),
          tilt: cross ? 0.34 : 0.44,
          swing: 0.3,
        };
        rig.set(lamp, lampAt(look, rest, t, cue));
        continue;
      }
      const state = lampAt("still", { share, order }, t, cue);
      const [x, along] = poolAt(design.moves, one, t, aim),
        head = [at[0], at[1] + 0.36, at[2]];
      rig.set(lamp, { ...state, ...aimAt(head, [x, height(along), along], false) });
      const i = down.indexOf(one);
      pool.uniforms.pools.value[i].set(x, along, 0.85, strength * state.level);
      pool.uniforms.hues.value[i].setRGB(...state.colour);
    }
  }
  animate(0);
  return { meshes: [...lights, ...over], animate, count: all.length };
}
