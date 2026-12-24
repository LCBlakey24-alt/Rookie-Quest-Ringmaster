import * as T from "../vendor/three/three.module.min.js";
import { flatRamps, highWalk, ramp, rampHeight, useRamp, wayHeight } from "./ringside-footwork.mjs";
import { designs, lampAim } from "./ringside-stagefx.mjs";
import { portal } from "./ringside-portal.mjs";
import { productionModuleIds } from "./arena-kit.mjs";
import { inSection, seating, spectators, standers, standRow } from "./ringside-crowd.mjs";
import { barricade, barricadeFor, facing, reach, wall as usualWall, wallFor } from "./hall-plan.mjs";
import { frameOf, ringSize, sizes, useRing } from "./ring-plan.mjs";
import { barricades, ringside } from "./ringside-barricade.mjs";
import { grandstands, wallSpots } from "./ringside-bowl.mjs";
import { hasArt, printBarrier } from "./ring-art.mjs";
import { printBarrierSponsor } from "./sponsor-prints.mjs";
import { brandOf } from "./show-brands.mjs";
import { bowl, longRamp, stadium, stadiumPlan } from "./ringside-stadium.mjs";
import { screenMaterial, videoFeed } from "./ringside-video.mjs";
import { stagePlan } from "./stage-plan.mjs";
import { solids, stageLight } from "./ringside-solids.mjs";
import { kitSet, lampRig } from "./ringside-kit.mjs";
import { buildStage } from "./ringside-stages.mjs";
import { crestSize } from "./event-stages.mjs";
import { fitted } from "./stage-tools.mjs";
import { takenBy } from "./show-reel.mjs";
import { litFloor, stageParts } from "./ringside-stageparts.mjs";
import { squaresFloor, videoFloor } from "./ringside-ramplights.mjs";
import { hallFor, lookFor, tierOf } from "./ringside-rooms.mjs";
import { denOf, denTier, dens } from "./den-plan.mjs";
import { den } from "./ringside-den.mjs";
import { ceiling, roofing } from "./ringside-ceilings.mjs";
import { cloths, local, screenBase, stageSet, walkway } from "./ringside-stageset.mjs";
const tau = 2 * Math.PI;
// Stage fixtures within beamReach[0] m of the walker track them fully, and
// past beamReach[1] they keep their sweep.
export const beamReach = [8.5, 13];
const smooth = (n, lo, hi) => {
  const k = Math.min(1, Math.max(0, (n - lo) / (hi - lo)));
  return k * k * (3 - 2 * k);
};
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
// Ballistic sparks share a single draw call. Re-evaluate their positions from
// the clock on every seek so a paused entrance is completely stationary.
// Entrance pyro, one style per entrance. Every spark's place is worked out
// from the time since the cue, so a seek shows the same sparks. `room`
// gives the stage's width and the top of the main screen.
function pyro(scene, room) {
  const count = 1800;
  // Each spark is a bright head and a short streak back along its path, the
  // way a broadcast camera's shutter smears a spark in flight. Heads keep at
  // least a couple of pixels so the far end of a wide shot still sparkles.
  const heads = new Float32Array(count * 3),
    tails = new Float32Array(count * 3),
    headColour = new Float32Array(count * 3),
    widths = new Float32Array(count);
  const headGeo = new T.BufferGeometry(),
    trailGeo = new T.InstancedBufferGeometry();
  headGeo.setAttribute("position", new T.BufferAttribute(heads, 3));
  headGeo.setAttribute("tone", new T.BufferAttribute(headColour, 3));
  trailGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  trailGeo.setIndex([0, 1, 2, 0, 2, 3]);
  trailGeo.setAttribute("head", new T.InstancedBufferAttribute(heads, 3));
  trailGeo.setAttribute("tail", new T.InstancedBufferAttribute(tails, 3));
  trailGeo.setAttribute("tone", new T.InstancedBufferAttribute(headColour, 3));
  trailGeo.setAttribute("width", new T.InstancedBufferAttribute(widths, 1));
  const spray = new T.Points(
    headGeo,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `attribute vec3 tone;varying vec3 c;void main(){
        c=tone;vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(2.2,26./-eye.z);gl_Position=projectionMatrix*eye;}`,
      fragmentShader: `varying vec3 c;void main(){
        float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c,1.-smoothstep(.25,1.,r));}`,
    }),
  );
  // A streak is a ribbon turned to the camera: white hot along the middle,
  // coloured at the edges and thinning towards the tail. It covers a little of
  // what is behind it, so gold still reads as gold against a bright wall.
  const streaks = new T.Mesh(
    trailGeo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      // A spark makes its own light. Lowering the picture's spare alpha says so,
      // and the house lights then leave it bright against the dark stage.
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 head;attribute vec3 tail;attribute vec3 tone;attribute float width;
        varying vec3 c;varying vec2 q;void main(){
        c=tone;q=position.xy;
        vec3 a=(modelViewMatrix*vec4(tail,1.)).xyz,b=(modelViewMatrix*vec4(head,1.)).xyz;
        vec2 run=b.xy-a.xy;float far=length(run);vec2 along=far>1e-4?run/far:vec2(0.,1.);
        float w=max(width,.0011*-b.z);
        vec3 eye=mix(a,b,q.y);
        eye.xy+=vec2(-along.y,along.x)*q.x*w*(.35+.65*q.y)+along*(q.y*2.-1.)*w;
        gl_Position=projectionMatrix*vec4(eye,1.);}`,
      fragmentShader: `varying vec3 c;varying vec2 q;void main(){
        float body=1.-q.x*q.x;float heat=body*body*q.y;
        float a=body*(.15+.85*q.y)*max(c.r,max(c.g,c.b));
        gl_FragColor=vec4((c*(.9+.6*heat)+vec3(.38*heat*heat)*max(c.r,max(c.g,c.b)))*body*(.15+.85*q.y),.6*a);}`,
    }),
  );
  spray.frustumCulled = streaks.frustumCulled = false;
  spray.name = "Entrance pyro";
  streaks.name = "Entrance pyro trails";
  const light = new T.PointLight(0xffb864, 0, 7);
  light.position.set(0, 2, -14.3);
  scene.add(spray, streaks, light);
  // A gerb's spray is too dense to count: each column also gets a soft
  // glowing core, bright at the nozzle and fading towards the top.
  const core = surface(64, 256, (c, w, h) => {
    const across = c.createLinearGradient(0, 0, w, 0);
    for (const [at, a] of [[0, 0], [0.2, 0.06], [0.38, 0.4], [0.5, 1], [0.62, 0.4], [0.8, 0.06], [1, 0]])
      across.addColorStop(at, `rgba(255,255,255,${a})`);
    c.fillStyle = across;
    c.fillRect(0, 0, w, h);
    // Thin it out towards the top and round off the foot.
    const up = c.createLinearGradient(0, h, 0, 0);
    for (const [at, a] of [[0, 0], [0.03, 0.9], [0.35, 0.45], [1, 0]]) up.addColorStop(at, `rgba(255,255,255,${a})`);
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = up;
    c.fillRect(0, 0, w, h);
  });
  // The nearest nozzles stand just clear of the outstretched arms, where the
  // close camera on the pose can see them.
  const inner = 1.46;
  const columns = [];
  for (let k = 0; k < 6; k++) {
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: core,
        color: 0xffb35c,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.center.set(0.5, 0);
    glow.position.set((k % 2 ? 1 : -1) * (inner + 0.47 * Math.floor(k / 2)), 0.29, -14.98);
    glow.visible = false;
    glow.name = "Gerb";
    scene.add(glow);
    columns.push(glow);
  }
  // The waterfall pours from under the portal header, behind the wrestler.
  // It is wider than the doorway, so it runs out of a close shot on both sides.
  const header = 3.38,
    pour = Math.min(2.4, room.portalWidth / 2 - 0.15);
  // So many sparks close together light the smoke between them, which hides
  // some of the wall behind and lets the gold stand out.
  const curtain = new T.Mesh(
    new T.PlaneGeometry(2 * pour, 2.9),
    new T.MeshBasicMaterial({
      map: surface(64, 256, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.35, "rgba(255,255,255,0.72)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
      }),
      color: 0xb8762e,
      transparent: true,
      blending: T.CustomBlending,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      depthWrite: false,
    }),
  );
  curtain.position.set(0, header - 1.45, -16.38);
  curtain.visible = false;
  curtain.name = "Waterfall glow";
  scene.add(curtain);
  const pylon = room.portalWidth / 2 + 0.4;
  // How long each style burns, the colour and height of its local glow, and how
  // long and how wide a streak each spark leaves.
  const styles = {
    fountains: { burn: 2.35, tint: [1, 0.72, 0.39], y: 2, streak: 0.05, width: 0.007 },
    gerbs: { burn: 2.3, tint: [1, 0.62, 0.3], y: 3.2, streak: 0.028, width: 0.01 },
    cascade: { burn: 3.2, tint: [1, 0.9, 0.7], y: header - 0.4, streak: 0.09, width: 0.007 },
    comets: { burn: 2.1, tint: null, y: 1.6, streak: 0.05, width: 0.011 },
  };
  const nozzles = 24;
  // The first of a comet entrance's sparks make up the tails.
  const comets = 720,
    tailOf = (i) => Math.floor(i / 8) / 90;
  // Where spark i is `time` seconds after ignition, and how long it has been
  // alight, or null before it is lit or after it has gone out.
  function spark(style, i, time) {
    const r = (i * 0.61933) % 1,
      d = i % 2 ? 1 : -1;
    if (style === "gerbs") {
      // Six columns straight up from the stage front, five metres high,
      // opening a little as they climb.
      const t = time - ((i * 0.1377) % 1) * 1.5;
      const column = Math.floor(i / 2) % 3;
      const h = t * (9.4 + 1.1 * r) - 4.905 * t * t;
      if (t < 0 || h < 0) return null;
      const spread = t * (0.35 + 0.25 * ((i * 0.29) % 1));
      return [
        d * (inner + 0.47 * column) + spread * Math.cos(i * 2.39),
        0.29 + h,
        -14.98 + spread * Math.sin(i * 2.39) * 0.6,
        t,
      ];
    }
    if (style === "cascade") {
      // A waterfall across the entrance. Sparks fall slowly in the air's
      // drag and go out before they reach the stage.
      const t = time - ((i * 0.1377) % 1) ** 1.5 * 2.3;
      const h = header - (0.9 + 0.6 * r) * t - 0.9 * t * t;
      if (t < 0 || h < 0.35 + 1.2 * r) return null;
      // They pour from a row of nozzles as strands that fray on the way down.
      const strand = ((i % nozzles) + 0.5) / nozzles;
      return [
        (strand * 2 - 1) * pour + (0.012 + 0.085 * t) * Math.sin(i * 1.7),
        h,
        -16.36 + 0.3 * t * ((i * 0.37) % 1),
        t,
      ];
    }
    if (style === "comets") {
      // Eight comets cross from the side pylons, each with a fading tail, and
      // shed embers that hang and sink behind them.
      const comet = i % 8,
        side = comet % 2 ? 1 : -1;
      const path = (t) => [
        side * (pylon - t * (2.9 + 0.3 * (comet % 4))),
        0.6 + t * (5.2 + 0.4 * (comet % 3)) - 4.905 * t * t,
        -15.6 + t * 1.1,
      ];
      if (i < comets) {
        const t = time - comet * 0.17 - tailOf(i) * 0.34;
        const at = path(t);
        return t < 0 || at[1] < 0.3 ? null : [...at, 0];
      }
      const shed = ((i * 0.1377) % 1) * 1.05;
      const t = time - comet * 0.17 - shed;
      const at = path(shed);
      const h = at[1] - 0.35 * t - 0.9 * t * t;
      if (t < 0 || t > 0.35 + 0.4 * r || h < 0.3) return null;
      return [at[0] - side * 0.5 * t + 0.35 * t * Math.sin(i * 2.39), h, at[2] + 0.3 * t * Math.cos(i * 2.39), 0.6 + 1.6 * t];
    }
    const t = time - ((i * 0.1377) % 1) * 0.85;
    const h = t * (4.4 + 3.7 * r) - 4.905 * t * t;
    if (t < 0 || h < 0) return null;
    return [
      d * (inner + 0.47 * (i % 3) + t * (r * 2 - 0.61)),
      0.29 + h,
      -14.98 + Math.sin(i * 123) * 0.88 * t,
      t,
    ];
  }
  function colour(style, i, tint) {
    const r = (i * 0.61933) % 1;
    if (style === "gerbs") return [1, 0.52 + r * 0.33, 0.12 + r * 0.3];
    if (style === "cascade") return [1, 0.68 + 0.2 * r, 0.26 + 0.3 * r];
    if (style === "comets") {
      const glow = i < comets ? (1 - tailOf(i)) ** 1.4 : 0.8;
      const [cr, cg, cb] = tint ?? [1, 0.72, 0.39];
      return [glow * (0.35 + 0.65 * cr), glow * (0.35 + 0.65 * cg), glow * (0.35 + 0.65 * cb)];
    }
    return [1, 0.27 + r * 0.68, 0.055 + r * 0.45];
  }
  return function animate({ style, time }, tint) {
    const { burn, tint: lampTint, y, streak, width } = styles[style] ?? styles.fountains;
    spray.visible = streaks.visible = time >= 0 && time < burn;
    // Ease the local glow up/down. Never change the whole-scene exposure.
    const envelope = smooth(time, 0, 0.4) * (1 - smooth(time, burn - 0.7, burn));
    light.intensity = spray.visible ? 4 * envelope : 0;
    for (const glow of columns) {
      glow.visible = spray.visible && style === "gerbs";
      if (!glow.visible) continue;
      // The core climbs with the first sparks and fades as the gerb dies.
      const reach = time < 1 ? Math.max(0.05, 9.9 * time - 4.905 * time * time) : 5;
      glow.scale.set(0.6, reach, 1);
      glow.material.opacity = 0.9 * envelope;
    }
    curtain.visible = spray.visible && style === "cascade";
    curtain.material.opacity = 0.72 * envelope * smooth(time, 0.25, 1);
    if (!spray.visible) return;
    light.color.setRGB(...(lampTint ?? tint ?? [1, 0.72, 0.39]));
    light.position.y = y;
    for (let i = 0; i < count; i++) {
      const head = spark(style, i, time);
      if (!head) {
        heads.set([0, -4, 0], i * 3);
        tails.set([0, -4, 0], i * 3);
        widths[i] = 0;
        continue;
      }
      // A spark lit less than a streak ago trails back only to where it lit.
      const back = spark(style, i, time - streak) ?? spark(style, i, time - streak / 3) ?? head;
      // Sparks cool as they fly. Fade their shared envelope, not flicker.
      const cool = 0.3 + 0.7 * Math.exp(-1.3 * head[3]);
      const c = colour(style, i, tint).map((v) => v * cool * envelope);
      heads.set(head.slice(0, 3), i * 3);
      headColour.set(c, i * 3);
      tails.set(back.slice(0, 3), i * 3);
      widths[i] = style === "comets" && i < comets ? 0.01 + 0.032 * (1 - tailOf(i)) ** 2 : width;
    }
    for (const a of [headGeo.attributes, trailGeo.attributes])
      for (const name of ["position", "head", "tail", "tone", "width"])
        if (a[name] && a[name].count >= count) a[name].needsUpdate = true;
  };
}

// One puff of haze, turned to the camera. An upright picture cut by the sloping
// ramp left a hard line across it, so a puff thins out over the last half metre
// above the stage and the ramp and is gone where it meets them.
function puffMaterial(map, slope) {
  return new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      map: { value: map },
      tint: { value: new T.Color() },
      density: { value: 0 },
      // Where the stage stands in the picture's own axes.
      stand: { value: new T.Vector3() },
    },
    fog: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `varying vec2 at,spot;uniform vec3 stand;
      #include <fog_pars_vertex>
      void main(){
        at=uv;
        vec2 size=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        vec4 mvPosition=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec2 corner=position.xy*size;
        mvPosition.xy+=corner;
        // The same corner in the room, for its height over the walkway.
        vec3 across=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        vec3 room=modelMatrix[3].xyz+across*corner.x+up*corner.y;
        spot=room.yz-stand.yz;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D map;uniform vec3 tint;uniform float density;
      varying vec2 at,spot;
      #include <fog_pars_fragment>
      void main(){
        float floorAt=${ramp.top.toFixed(4)}-max(0.,spot.y-(${ramp.edge.toFixed(4)}))*${slope};
        gl_FragColor=sRGBTransferOETF(vec4(tint,texture2D(map,at).a*density*smoothstep(0.,.5,spot.x-floorAt)));
        #include <fog_fragment>
      }`,
  });
}

// Low haze hangs over the stage and the ramp through the entrances. It is
// lit air: brightest where the follow spot and the wash pass through it.
function haze(scene, slope) {
  const map = surface(256, 256, (c, w, h) => {
    let seed = 5;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 26; i++) {
      const x = w * (0.3 + 0.4 * next()),
        y = h * (0.3 + 0.4 * next()),
        r = w * (0.16 + 0.18 * next());
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.22)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
  });
  const puffs = [];
  for (let k = 0; k < 11; k++) {
    const puff = new T.Sprite(puffMaterial(map, slope.toFixed(6)));
    puff.name = "Haze";
    const along = (k * 0.6180339) % 1;
    const z = -16.2 + along * 10.6;
    const x = ((k * 0.414) % 1) * 6.4 - 3.2;
    const size = 2.6 + 1.6 * ((k * 0.732) % 1);
    puff.scale.set(size * 1.6, size * 0.55, 1);
    puff.position.set(x, rampHeight(Math.min(z, ramp.end)) + 0.32 + 0.3 * ((k * 0.29) % 1), z);
    puff.visible = false;
    puff.userData.home = [x, z];
    scene.add(puff);
    puffs.push(puff);
  }
  const plain = new T.Color(0x8fa7c8);
  return function animate(t, amount, tint, wash, motion) {
    puffs.forEach((puff, k) => {
      puff.visible = amount > 0.01;
      if (!puff.visible) return;
      const [x, z] = puff.userData.home;
      // A slow drift towards the ring, only with motion allowed.
      puff.position.x = x + (motion ? 0.35 * Math.sin(0.21 * t + k * 1.7) : 0);
      puff.position.z = z + (motion ? 0.25 * Math.sin(0.13 * t + k) : 0);
      scene.getWorldPosition(puff.material.uniforms.stand.value);
      const { density, tint: colour } = puff.material.uniforms;
      density.value = 0.22 * amount;
      colour.value.copy(plain);
      if (tint) colour.value.lerp(lamp.setRGB(...tint), 0.75 * wash);
    });
  };
}
const lamp = new T.Color();

// Cabinet sizes, truss height and lighting follow the booked room. Legacy
// shows can still identify the room by their built-in artwork preset.
const rooms = {
  school: { rows: 3, wings: 1, rig: 5.7, trim: 0xd8ad7c },
  hall: { rows: 6, wings: 2, rig: 6.1, trim: 0xc59d75 },
  fieldhouse: { rows: 9, wings: 3, rig: 6.65, trim: 0x69a2c6 },
  theatre: { rows: 12, wings: 4, rig: 7.2, trim: 0xdd9858 },
  arena: { rows: 30, floor: 4, wings: 5, rig: 7.8, trim: 0x4291bc },
  // An open-air ground: its chairs, two tiers and long ramp have a plan of their own.
  stadium: { wings: 6, rig: 9.2, trim: 0x549fcf, open: true },
};

function drape(cloth) {
  const [r, g, b, red, green, blue] = cloths[cloth];
  const map = surface(512, 512, (c, w, h) => {
    // Paired folds catch the side lights while the centre stays in shadow.
    for (let x = 0; x < w; x++) {
      const a = x * 0.157 + Math.sin(x * 0.077);
      const falloff = 0.13 + 0.87 * Math.abs((2 * x) / w - 1);
      const light = (0.54 + 0.34 * Math.sin(a) + 0.12 * Math.cos(2 * a)) * falloff;
      c.fillStyle = `rgb(${r + red * light}, ${g + green * light}, ${b + blue * light})`;
      c.fillRect(x, 0, 1, h);
    }
    const fall = c.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, "#060913e0");
    fall.addColorStop(0.65, "#06091300");
    fall.addColorStop(1, "#050710a0");
    c.fillStyle = fall;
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
export function halos(scene, lamps) {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry());
  g.setAttribute("source", new T.InstancedBufferAttribute(new Float32Array(lamps), 4));
  g.instanceCount = lamps.length / 4;
  // `tint` and `wash` colour the lamps' steady glow.
  const uniforms = {
    base: { value: new T.Color(0.36, 0.69, 1) },
    tint: { value: new T.Color(0x5cb0ff) },
    wash: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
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
    fragmentShader: `uniform vec3 base,tint;uniform float wash;varying vec2 p;void main(){
      float r=length(p);
      float core=1.-smoothstep(.048,.122,r);
      float halo=pow(max(0.,1.-r),4.);
      vec3 glow=mix(base,tint,wash);
      gl_FragColor=vec4(mix(glow,vec3(1.),core),core+.7*halo);
    }`,
  });
  const glows = mesh(scene, g, mat, 0, 0, 0);
  glows.frustumCulled = false;
  return uniforms;
}

const white = 0xe6f6ff,
  steel = 0x344051;

export function roomFor(show) {
  const tier = tierOf(show);
  if (denOf(show)) return denRoom(show);
  const { rows: deep, floor = 0, wings, rig, trim, open: outdoors = false } = rooms[tier];
  // The rows follow the barricade's shape, and move out with it.
  const kind = barricadeFor(show),
    wall = wallFor(show),
    out = wall - usualWall;
  const shape = barricade(kind, wall);
  const look = lookFor(show),
    hall = hallFor(show);
  const { ramp: way } = stagePlan(show, tier);
  const plan = outdoors
    ? stadiumPlan({ shape, out, kind: hall, high: way === "high" })
    : seating({ rows: deep, floor, shape, out, run: way === "high" ? highWalk.run : 0 });
  // Chairs in front of a stage that stands further off are no part of the bowl.
  const rows = (outdoors ? plan.stands : plan.stands.slice(0, 1)).reduce((sum, stand) => sum + stand.rows.length, 0);
  const last = outdoors ? { radius: bowl.back, y: plan.stands.at(-1).rows.at(-1).y } : standRow(rows - 1, floor);
  if (!outdoors) last.radius += out;
  const radius = last.radius + 2.08;
  const roof = Math.max(rig + 1.74, last.y + 5.31) + (look.lift ?? 0);
  const portalWidth = 6.38 + wings * 0.61;
  const design = stagePlan(show, tier),
    high = design.ramp === "high",
    level = flatRamps[design.ramp];
  const stageWidth = portalWidth + wings * 1.71;
  return {
    tier,
    hall,
    look,
    rows,
    floor,
    barricade: kind,
    shape,
    wall,
    out,
    ...plan,
    outdoors,
    // How much further away and higher than usual the stage stands, the slope of
    // the way to it, and where that ends: a runway goes right up to the ring.
    run: outdoors ? longRamp.run : high ? highWalk.run : 0,
    rise: high ? highWalk.crest - ramp.top : level === undefined ? (outdoors ? longRamp.rise : 0) : level - ramp.top,
    pitch: high ? Math.atan(highWalk.fall) : level === undefined ? ramp.pitch : 0,
    rampEnd: design.ramp === "runway" ? -2.72 - sizes[ringSize(show)] : ramp.end,
    wings,
    rig,
    trim,
    accent: show.colour || "#d4af37",
    last,
    radius,
    roof,
    portalWidth,
    stageWidth,
    design,
  };
}

// Share each material across its entire set, including the curved banners.
function scenery(scene) {
  const chase = [],
    steps = [],
    glows = [];
  const batch = [],
    panels = [],
    curtains = [],
    walls = [],
    lamps = [];
  const matrix = new T.Object3D(),
    origin = new T.Vector3();
  function place(list, x, y, z, w, h, d, col, angle = 0, pitch = 0, roll = 0) {
    matrix.position.set(x, y, z).add(origin);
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
  const flare = (x, y, z, size) => lamps.push(x + origin.x, y + origin.y, z + origin.z, size);
  // Build something with its measurements taken from another point of the hall.
  function from({ x, y, z }, build) {
    origin.set(x, y, z);
    build();
    origin.set(0, 0, 0);
  }
  // The wide camera sits outside the school walls. Only their inner faces
  // should be visible when the replay pans through the building.
  const wall = (x, y, z, width, height, color, angle) =>
    place(walls, x, y, z, width, height, 1, color, angle + Math.PI);
  // One stretch of a ribbon, with the metres of the ribbon that run before it.
  const runs = [];
  const panel = (x, y, z, width, height, angle, along = 0, roll = 0) => {
    place(panels, x, y, z, width, height, 1, white, angle, 0, roll);
    runs.push(along);
  };
  // Printed cloth or vinyl, by the name of its artwork. A narrow piece is cut
  // from the middle of the print, never squeezed.
  const prints = new Map(),
    banners = {};
  const print = (name, x, y, z, width, height, angle) => {
    if (!prints.has(name)) prints.set(name, []);
    prints.get(name).push([x + origin.x, y + origin.y, z + origin.z, width, height, angle]);
  };
  // A board that stands alone and shows one line at a time.
  const boards = [];
  const plate = (x, y, z, width, height, angle) =>
    boards.push([new T.Vector3(x, y, z).add(origin), width, height, angle]);
  const curtain = (x, y, z, width, height, angle) =>
    place(curtains, x, y, z, width, height, 1, 0xffffff, angle);
  // Anything with its own light: the house lights leave it alone.
  const glow = (x, y, z, w, h, d, color, angle = 0) => place(glows, x, y, z, w, h, d, color, angle);
  const stepLight = (x, y, z, angle) => place(steps, x, y, z, 0.13, 0.05, 0.03, 0xb98a55, angle);
  const edgeLight = (x, y, z, color, pitch) => place(chase, x, y, z, 0.217, 0.021, 0.113, color, 0, pitch);
  function finish(ribbon, cloth, sign, artwork) {
    instances(batch, new T.BoxGeometry(), new T.MeshBasicMaterial());
    instances(walls, new T.PlaneGeometry(), new T.MeshBasicMaterial());
    const row = new T.PlaneGeometry();
    row.setAttribute("along", new T.InstancedBufferAttribute(Float32Array.from(runs), 1));
    instances(panels, row, ribbon).name = "Ribbon boards";
    for (const [name, list] of prints) {
      const { map, shape } = artwork(name);
      const at = [], uv = [], index = [];
      list.forEach(([x, y, z, width, height, angle], i) => {
        const half = Math.min(0.5, width / height / shape / 2);
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          at.push(x + Math.cos(angle) * u * width / 2, y + v * height / 2, z - Math.sin(angle) * u * width / 2);
          uv.push(0.5 + u * half, 0.5 + v / 2);
        }
        index.push(...[0, 1, 2, 0, 2, 3].map((k) => 4 * i + k));
      });
      const cloths = new T.BufferGeometry();
      cloths.setAttribute("position", new T.Float32BufferAttribute(at, 3));
      cloths.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      cloths.setIndex(index);
      const hung = new T.Mesh(cloths, new T.MeshBasicMaterial({ map, color: 0xb4b4b4 }));
      hung.name = "Printed barricade " + name;
      // Nothing hangs in a place that nobody has.
      hung.visible = Boolean(map);
      banners[name] = hung;
      scene.add(hung);
    }
    for (const [at, width, height, angle] of boards) {
      const face = new T.Mesh(new T.PlaneGeometry(width, height), sign(width, height));
      face.name = "Message board";
      face.position.copy(at);
      face.rotation.y = angle;
      scene.add(face);
    }
    instances(curtains, new T.PlaneGeometry(), drape(cloth));
    const halo = halos(scene, lamps);

    const strip = new T.MeshBasicMaterial();
    strip.userData.selfLit = true;
    const lights = instances(chase, new T.BoxGeometry(), strip);
    lights.name = "Entrance edge lights";
    if (steps.length) instances(steps, new T.BoxGeometry(), strip).name = "Aisle lights";
    if (glows.length) instances(glows, new T.BoxGeometry(), strip).name = "House lamps";
    return { lights, glow: halo, banners };
  }
  return { box, wall, panel, print, plate, curtain, flare, glow, edgeLight, stepLight, finish, from };
}

// A fieldhouse hangs pennant banners from the top of its walls, cut to a
// point. Each takes its colour from the instance: the show's colour or trim.
function pennant() {
  const map = surface(128, 320, (c, w, h) => {
    c.fillStyle = "#d8d8d8";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.lineTo(w, h * 0.8);
    c.lineTo(w / 2, h);
    c.lineTo(0, h * 0.8);
    c.closePath();
    c.fill();
    c.fillStyle = "#ffffff";
    c.fillRect(0, h * 0.06, w, h * 0.035);
    c.fillRect(0, h * 0.62, w, h * 0.035);
    // A five-pointed star between the stripes.
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? w * 0.13 : w * 0.32,
        a = (k * Math.PI) / 5 - Math.PI / 2;
      c.lineTo(w / 2 + r * Math.cos(a), h * 0.36 + r * Math.sin(a));
    }
    c.closePath();
    c.fill();
  });
  return new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, side: T.DoubleSide });
}

// What only this room has. Each feature stays out of the wide camera's view
// of the ring and the screen, and away from the middle of the overhead shot.
function feature(scene, room, set) {
  const { look, radius, roof, last, accent, trim, rows } = room;
  const { box, flare } = set;
  // Wall positions round the room, leaving out the stage end.
  const around = (count, r) => wallSpots(room, count, r).map(({ x, z, angle }) => ({ a: angle, x, z }));
  if (!look.feature) return;
  const group = new T.Group();
  group.name = look.feature;
  scene.add(group);
  if (look.feature === "dome lamps") {
    // High-bay domes on drop cables over the first rows of a school gym.
    const dome = new T.CylinderGeometry(0.11, 0.4, 0.3, 18, 1, true);
    const shells = new T.InstancedMesh(dome, new T.MeshBasicMaterial({ color: 0x3a424c, side: T.DoubleSide }), 6);
    shells.name = "Dome lamps";
    const holder = new T.Object3D();
    [50, 90, 130, -50, -90, -130].forEach((degrees, i) => {
      const a = (degrees * Math.PI) / 180,
        x = Math.sin(a) * 7.6,
        z = Math.cos(a) * 7.6,
        y = roof - 1.25;
      holder.position.set(x, y, z);
      holder.updateMatrix();
      shells.setMatrixAt(i, holder.matrix);
      box(x, (roof + y + 0.15) / 2, z, 0.02, roof - y - 0.15, 0.02, 0x15181c);
      box(x, y - 0.14, z, 0.52, 0.02, 0.52, 0xfff1d6);
      flare(x, y - 0.22, z, 2.1);
    });
    group.add(shells);
  } else if (look.feature === "string lights") {
    // Festoon loops of bulbs round the walls of a community hall, and three
    // strands across the room, kept clear of the space over the ring.
    const points = [];
    const strand = (from, to, sag, step = 0.5) => {
      const length = from.distanceTo(to),
        count = Math.max(2, Math.round(length / step));
      let prev = null;
      for (let k = 0; k <= count; k++) {
        const u = k / count;
        const p = from.clone().lerp(to, u);
        p.y -= sag * 4 * u * (1 - u);
        if (prev) points.push(prev, p);
        if (k > 0 && k < count) flare(p.x, p.y - 0.06, p.z, 0.34);
        prev = p;
      }
    };
    const r = radius - 0.6,
      y = roof - 0.5;
    const posts = around(24, r);
    for (let i = 0; i < posts.length; i++) {
      const p = posts[i],
        q = posts[(i + 1) % posts.length];
      if (Math.hypot(p.x - q.x, p.z - q.z) > r) continue;
      strand(new T.Vector3(p.x, y, p.z), new T.Vector3(q.x, y, q.z), 0.55);
    }
    for (const z of [-7, 6.5, 9.5]) {
      const half = Math.sqrt(r * r - z * z);
      strand(new T.Vector3(-half, y + 0.2, z), new T.Vector3(half, y + 0.2, z), 1.1);
    }
    const wire = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({ color: 0x1a1410 }),
    );
    wire.name = "String lights";
    group.add(wire);
  } else if (look.feature === "pennants") {
    // Pennants hang from the top of a fieldhouse's walls.
    const spots = around(24, radius - 0.25);
    const flags = new T.InstancedMesh(new T.PlaneGeometry(1.15, 2.85), pennant(), spots.length);
    flags.name = "Pennants";
    const holder = new T.Object3D();
    spots.forEach(({ a, x, z }, i) => {
      holder.position.set(x, roof - 1.9, z);
      holder.rotation.set(0, a + Math.PI, 0);
      holder.updateMatrix();
      flags.setMatrixAt(i, holder.matrix);
      flags.setColorAt(i, new T.Color(i % 2 ? trim : accent));
    });
    group.add(flags);
    // Steel joists run round the edge of the roof, over the top rows.
    for (const { a, x, z } of around(20, radius - 1.6)) {
      box(x, roof - 0.32, z, radius * 0.31, 0.07, 0.07, steel, a);
      box(x, roof - 0.86, z, radius * 0.31, 0.07, 0.07, steel, a);
      for (let k = -2; k <= 2; k++) {
        const shift = k * radius * 0.06;
        box(x + Math.cos(a) * shift, roof - 0.59, z - Math.sin(a) * shift, 0.04, 0.6, 0.04, steel, a, 0, 0.6 * (k % 2 ? 1 : -1));
      }
    }
  } else if (look.feature === "sconces") {
    // Warm wall lamps between the curtains of a theatre, under each tier.
    for (let start = 0; start < rows; start += 6)
      for (const { a, x, z } of around(24, radius - 0.35)) {
        const y = Math.min(roof - 1, standRow(Math.min(rows - 1, start + 5)).y + 2.1);
        box(x, y - 0.08, z, 0.14, 0.26, 0.09, 0xc9a24a, a);
        flare(x - Math.sin(a) * 0.12, y + 0.08, z - Math.cos(a) * 0.12, 1.05);
      }
  }
}

// The floor of the ramp, `long` metres from the stage to the ring.
function treadOf(style, light, feed, long) {
  if (style === "lit") return litFloor(light);
  if (style === "squares") return squaresFloor(light);
  if (style === "screen") return videoFloor(feed.screen("banner"), light, long);
  return style === "steel" ? decking() : walkway(style, surface);
}

// Both kinds of ramp give back the meshes of their floor.
function runway(scene, room, set, light, feed) {
  const { look, trim, accent, stageWidth } = room;
  const { box, edgeLight } = set;
  // Use the exact slope sampled by the boots and shadows. The raised rails
  // sit outside both walk lanes. Gaps under the ramp get steel kick plates.
  // A long ramp carries the same slope on up to a stage further away.
  const { pitch, rampEnd: end } = room;
  const edge = ramp.edge - room.run,
    crest = ramp.top + room.rise,
    height = (z) => crest - (z - edge) * Math.tan(pitch);
  const centre = (edge + end) / 2;
  const length = (end - edge) / Math.cos(pitch);
  const top = height(centre);
  box(0, (crest - 1.045) / 2 - 0.01, edge - 2.7, stageWidth, crest + 1.025, 5.4, look.deck);
  box(
    0,
    top - 0.18 * Math.cos(pitch),
    centre - 0.18 * Math.sin(pitch),
    3.61,
    0.33,
    length,
    0x293649,
    0,
    pitch,
  );
  const style = room.design.floor ?? look.ramp;
  const tread = treadOf(style, light, feed, length);
  if (tread.map) tread.map.repeat.y *= (end - edge) / (ramp.end - ramp.edge);
  const way = mesh(scene, new T.PlaneGeometry(3.6, length), tread, 0, top + 0.001, centre);
  way.name = "Ramp floor";
  way.rotation.x = -Math.PI / 2 + pitch;
  const landing = new T.PlaneGeometry(3.6, 3.6);
  const uv = landing.attributes.uv;
  if (tread.map) for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / tread.map.repeat.y);
  // The video carries straight on over the top.
  if (style === "screen") for (let i = 0; i < uv.count; i++) uv.setY(i, 1 + (uv.getY(i) * 3.6) / length);
  mesh(scene, landing, tread, 0, crest + 0.001, edge - 1.8).rotation.x = -Math.PI / 2;
  const steps = Math.round((32 * (end - edge)) / (ramp.end - ramp.edge));
  // A runway is closed in down both sides, with a lit line along the top.
  if (crest > -0.5 && !pitch)
    for (const d of [-1, 1]) {
      box(1.79 * d, crest / 2 - 0.58, centre, 0.06, crest + 0.9, length, 0x141e2e);
      box(1.83 * d, crest - 0.2, centre, 0.03, 0.05, length, accent);
    }

  for (const d of [-1, 1]) {
    box(1.6 * d, top + 0.005, centre, 0.405, 0.034, length, 0x091222, 0, pitch);
    for (const x of [1.41, 1.77]) {
      const color = x > 1.6 ? trim : accent;
      box(x * d, top + 0.011, centre, 0.033, 0.042, length, color, 0, pitch);
      box(x * d, crest + 0.007, edge - 1.1, 0.033, 0.042, 2.2, color);
    }
    for (let i = 0; i < steps; i++) {
      const z = edge + ((i + 0.5) * (end - edge)) / steps;
      edgeLight(1.594 * d, height(z) + 0.029, z, trim, pitch);
      if (i % 2 === 0 && height(z) > -0.95) {
        const size = height(z) + 1;
        box(1.67 * d, size / 2 - 1.07, z, 0.24, size, 0.61, 0x141e2e);
      }
    }
  }
  return [way];
}

// A walkway above the heads of the crowd, on a frame of its own, that comes
// down to the floor by the ring. One strip of floor follows the height the
// boots walk on, over the rounded edge as well.
function raisedWalk(scene, room, set, light, feed) {
  const { look, trim, accent, stageWidth, rampEnd: end } = room;
  const { box, edgeLight } = set;
  const way = wayHeight(room),
    edge = ramp.edge - room.run,
    { crest, brow, soft } = highWalk;
  box(0, (crest - 1.045) / 2 - 0.01, edge - 2.7, stageWidth, crest + 1.025, 5.4, look.deck);
  const style = room.design.floor ?? look.ramp;
  const tread = treadOf(style, light, feed, end - edge);
  // Straight pieces, short ones over the edge.
  const at = [edge - 3.6, edge];
  const lay = (to, gap) => {
    const from = at.at(-1),
      count = Math.max(1, Math.round((to - from) / gap));
    for (let i = 1; i <= count; i++) at.push(from + ((to - from) * i) / count);
  };
  lay(brow - soft, 1.6);
  lay(brow + soft, 0.16);
  lay(end, 1.6);
  const long = at.at(-1) - edge;
  const floor = new T.PlaneGeometry(3.6, 1, 1, at.length - 1);
  const { position, uv, normal } = floor.attributes;
  at.forEach((z, i) => {
    const tip = way(z - 0.05) - way(z + 0.05),
      size = Math.hypot(tip, 0.1);
    for (const j of [2 * i, 2 * i + 1]) {
      position.setXYZ(j, position.getX(j), way(z) + 0.001, z);
      normal.setXYZ(j, 0, 0.1 / size, tip / size);
      uv.setY(j, 1 - (z - edge) / long);
    }
  });
  floor.computeBoundingSphere();
  if (tread.map) tread.map.repeat.y *= long / (ramp.end - ramp.edge);
  const whole = mesh(scene, floor, tread, 0, 0, 0);
  whole.name = "Raised walkway";
  const cells = Math.round((32 * long) / (ramp.end - ramp.edge));
  for (let i = 2; i < at.length; i++) {
    const [a, b] = [at[i - 1], at[i]],
      z = (a + b) / 2,
      y = (way(a) + way(b)) / 2,
      pitch = Math.atan((way(a) - way(b)) / (b - a)),
      length = (b - a) / Math.cos(pitch) + 0.004;
    box(0, y - 0.13 * Math.cos(pitch), z - 0.13 * Math.sin(pitch), 3.61, 0.24, length, 0x293649, 0, pitch);
    for (const d of [-1, 1]) {
      box(1.6 * d, y + 0.005, z, 0.405, 0.034, length, 0x091222, 0, pitch);
      for (const x of [1.41, 1.77]) box(x * d, y + 0.011, z, 0.033, 0.042, length, x > 1.6 ? trim : accent, 0, pitch);
      // A lit line down each side, seen from among the fans.
      box(1.83 * d, y - 0.14, z, 0.03, 0.055, length, accent, 0, pitch);
    }
  }
  for (const d of [-1, 1]) {
    for (const x of [1.41, 1.77]) box(x * d, crest + 0.007, edge - 1.1, 0.033, 0.042, 2.2, x > 1.6 ? trim : accent);
    for (let i = 0; i < cells; i++) {
      const z = edge + ((i + 0.5) * long) / cells;
      edgeLight(1.594 * d, way(z) + 0.029, z, trim, Math.atan((way(z - 0.1) - way(z + 0.1)) / 0.2));
    }
  }
  // Lighting frame under both edges, and legs in pairs for as long as there is
  // room to stand under it. The last stretch is closed in.
  const kit = kitSet(light);
  const under = (z) => way(z) - 0.43,
    foot = -1.03;
  const low = end - (1.02 - (way(end) - foot)) / highWalk.fall;
  const beams = [edge + 0.1, brow, low];
  for (const d of [-1, 1])
    for (let i = 1; i < beams.length; i++)
      kit.frame([1.52 * d, under(beams[i - 1]), beams[i - 1]], [1.52 * d, under(beams[i]), beams[i]], { size: 0.3 });
  const legs = Math.round((low - edge - 1) / 3);
  for (let i = 0; i <= legs; i++) {
    const z = edge + 0.9 + ((low - 0.35 - edge - 0.9) * i) / legs;
    for (const d of [-1, 1]) kit.tower(1.52 * d, z, foot, under(z) - 0.15, { size: 0.3, cap: false });
    if (under(z) - 0.15 > 0.2) kit.frame([-1.37, under(z), z], [1.37, under(z), z], { size: 0.24 });
  }
  scene.add(...kit.meshes("Walkway frame"));
  const last = end - low;
  for (const d of [-1, 1])
    for (let i = 0; i < 10; i++) {
      const z = low + ((i + 0.5) * last) / 10,
        tall = way(z) - 0.2 - foot;
      if (tall > 0.03) box(1.74 * d, foot + tall / 2, z, 0.08, tall, last / 10 + 0.004, 0x141e2e);
    }
  return [whole];
}

// The stage's own board is a wide strip over the portal showing the event. A
// hired video wall takes its place: a true 16:9 screen, as wide as the portal
// or as tall as the roof allows, that can carry an entrance picture whole.
export function screenFor(room, hired) {
  const width = room.portalWidth;
  // A big event has its emblem there, and its screens to either side.
  if (room.design.crest) {
    const size = 2 * crestSize(room.outdoors ? 60 : room.roof - Math.max(0, room.rise) - 0.3, room.stageWidth / 2);
    return { hired, crest: true, width: size, height: size };
  }
  // Some stages keep it smaller, for what goes round it.
  const share = room.design.share ?? 1;
  if (!hired) return { hired, width: width * share, height: width * 0.436 * share };
  const height = Math.min((width * 9) / 16, room.roof - screenBase - 0.25) * share;
  return { hired, width: (height * 16) / 9, height };
}

function entrance(scene, room, set, show, screen, feed) {
  const { trim, accent, portalWidth, stageWidth } = room;
  const { box, curtain, flare } = set;
  // A recessed drape and nested steel portal frame the opening close-up.
  curtain(0, 2.09, -17.63, 4.5, 3.66);
  box(0, 2.07, -17.74, portalWidth, 3.72, 0.16, 0x060913);
  box(0, 3.55, -16.81, portalWidth, 0.29, 0.76, steel);
  box(0, 3.57, -16.41, 4.26, 0.054, 0.043, accent);
  const { width, height } = screen;
  const centre = screenBase + height / 2;
  if (!screen.crest) {
  box(0, centre, -16.93, width + 0.19, height + 0.15, 0.48, 0x070915);
  const map = feed.screen(screen.hired ? "wall" : "strip");
  mesh(
    scene,
    new T.PlaneGeometry(width, height),
    screenMaterial(map, { level: screen.hired ? 1.3 : 1.2, size: [width, height], pitch: 0.024 }),
    0,
    centre,
    -16.668,
  ).name = "Main screen";
  if (screen.hired) {
    // Cabinet edge and the two braces that stand the taller wall on the header.
    for (const d of [-1, 1]) {
      box(d * (width / 2 + 0.06), centre, -16.68, 0.07, height + 0.15, 0.09, steel);
      box(d * width * 0.36, centre - 0.3, -17.32, 0.22, height, 0.3, 0x1c2738);
    }
    for (const y of [screenBase - 0.05, screenBase + height + 0.05])
      box(0, y, -16.68, width + 0.19, 0.07, 0.09, y > centre ? accent : steel);
  }
  }
  if (room.design.id === "house") stageSet(set, room, screen);
  for (const d of [-1, 1]) {
    const edge = room.design.round ? 0 : stageWidth / 2 - 1.8;
    const mid = d * (1.8 + edge / 2);
    if (edge) for (const y of [-0.83, 0.18]) box(mid, y, ramp.edge + 0.04, edge, 0.074, 0.15, steel);
    if (edge) box(mid, 0.08, ramp.edge + 0.04, edge, 0.028, 0.056, trim);
    const cells = Math.ceil(edge / 0.84);
    for (let i = 0; i < cells; i++) {
      const x = d * (1.8 + (edge * (i + 0.5)) / cells);
      box(x, -0.41, ramp.edge + 0.033, 0.057, 0.77, 0.057, steel);
      box(x, -0.07, ramp.edge + 0.076, 0.154, 0.062, 0.074, accent);
    }
    for (let j = 0; j < 3; j++) {
      const x = d * (2.22 + j * 0.47);
      box(x, 0.386, -14.98, 0.36, 0.202, 0.37, 0x222a35);
      box(x, 0.42, -14.78, 0.228, 0.082, 0.058, white);
      flare(x, 0.42, -14.735, 1.31);
    }
  }
}

// A shaft of lit air, brightest at the lamp and along its own axis. A higher
// `falloff` dies away sooner.
function shaft(uniforms, falloff = 2) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying float h;varying vec3 n,v;void main(){
      h=uv.y;n=normalMatrix*normal; vec4 eye=modelViewMatrix*vec4(position,1.);
      v=eye.xyz;gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `uniform vec3 tint;uniform float glow;varying float h;varying vec3 n,v;void main(){
     float f=abs(dot(normalize(n),normalize(v)));
     gl_FragColor=vec4(tint,f*pow(h,${falloff.toFixed(1)})*glow);}`,
  });
}

// Two moving heads hang from the ends of the portal header, above the side
// banners and inside the wings. They take the entrance colour and follow the
// walk. Brightness only ever eases with the stage wash.
function stageLamps(scene, room, box, metal, dark) {
  const rack = new T.Group();
  rack.name = "Supplemental stage lights";
  const warm = new T.Color(1, 0.9, 0.72);
  const beam = { tint: { value: warm.clone() }, glow: { value: 0 } };
  const air = shaft(beam);
  const cone = new T.CylinderGeometry(0.1, 0.92, 11, 20, 1, true).translate(0, -5.5, 0);
  const glass = new T.MeshBasicMaterial({ color: 0xffffff });
  glass.userData.selfLit = true;
  const heads = [];
  for (const side of [-1, 1]) {
    const fixture = new T.Group();
    fixture.name = "Supplemental stage light " + (side < 0 ? "left" : "right");
    fixture.position.set(side * (room.portalWidth / 2 - 0.42), 3.22, -16.12);
    // The arm runs back into the header, the base hangs from the arm and the
    // yoke holds the head on both sides.
    box(fixture, [0, 0.33, -0.17], [0.14, 0.1, 0.46], dark);
    box(fixture, [0, 0.25, 0], [0.32, 0.1, 0.3], metal);
    const yoke = new T.Group();
    for (const d of [-1, 1]) box(yoke, [d * 0.17, 0.08, 0], [0.04, 0.28, 0.12], metal);
    fixture.add(yoke);
    const head = new T.Group();
    head.name = "Moving head";
    box(head, [0, 0, 0], [0.26, 0.34, 0.26], dark);
    box(head, [0, -0.18, 0], [0.22, 0.03, 0.22], glass).name = "Steady stage light lens";
    const light = new T.Mesh(cone, air);
    light.name = "Stage light beam";
    light.position.y = -0.2;
    head.add(light);
    fixture.add(head);
    rack.add(fixture);
    heads.push({ fixture, yoke, head });
  }
  scene.add(rack);
  const colour = new T.Color();
  return (t, cue, motion) => {
    const wash = cue.colour ? cue.wash : 0;
    // The walker's place as seen from the stage.
    const aim = cue.aim && { ...cue.aim, y: cue.aim.y - room.rise, z: cue.aim.z + room.run };
    beam.tint.value.copy(warm);
    if (cue.colour) beam.tint.value.lerp(colour.setRGB(...cue.colour), wash);
    beam.glow.value = 0.1 + 0.27 * wash;
    glass.color.copy(beam.tint.value).lerp(colour.setRGB(1, 1, 1), 0.35).multiplyScalar(0.55 + 0.45 * wash);
    for (const { fixture, yoke, head } of heads) {
      const { yaw, pitch } = lampAim(fixture.position, aim, t, motion);
      yoke.rotation.y = yaw;
      head.rotation.set(pitch, yaw, 0, "YXZ");
    }
  };
}

// Supplemental modules are steady-lit and share their catalog IDs with
// Arena Workshop. Each body is mounted to the existing ramp or stage, outside
// the walk lane. This is art, not physical rigging guidance. Returns the
// update for parts that move, if any are in use.
function supplementalProduction(scene, stage, room, show, ids, audience, feed) {
  if (!ids.length) return null;
  const metal = new T.MeshBasicMaterial({color: 0x334054});
  const dark = new T.MeshBasicMaterial({color: 0x101722});
  const gold = new T.MeshBasicMaterial({color: 0xcdb579});
  gold.userData.selfLit = true;
  const boxGeo = new T.BoxGeometry(1,1,1);
  const box = (parent, at, size, mat) => {
    const obj = new T.Mesh(boxGeo, mat);
    obj.position.set(...at); obj.scale.set(...size); parent.add(obj);
    return obj;
  };
  if (ids.includes("ramp-lights")) {
    const rack = new T.Group();rack.name = "Supplemental ramp lights";
    // Spaced the same on a long ramp, which takes more of them.
    const way = wayHeight(room);
    const span = ramp.end-ramp.edge+room.run, count = Math.round(3*span/(ramp.end-ramp.edge));
    for (const side of [-1,1]) for (let i=0;i<count;i++) {
      const position = ramp.end - span*(1-(i+0.5)/count);
      const bar = new T.Group();
      bar.name = "Supplemental ramp light "+(side<0?"left ":"right ")+(i+1);
      bar.position.set(side*1.59,way(position)+0.075,position);
      bar.rotation.x=Math.atan(way(position-0.1)-way(position+0.1)>1e-6?(way(position-0.1)-way(position+0.1))/0.2:0);
      box(bar,[0,0,0],[.27,.10,.68],metal);
      box(bar,[0,.061,0],[.18,.022,.60],gold).name = "Steady ramp light lens";
      rack.add(bar);
    }
    scene.add(rack);
  }
  if (ids.includes("side-banners")) {
    const rack = new T.Group();rack.name = "Supplemental portrait banners";
    // A genuine 9:16 picture of their own, not a crop of the main screen's.
    const art = screenMaterial(feed.screen("banner"), { level: 0.86, size: [0.81, 1.44], pitch: 0.012 });
    for (const side of [-1,1]){
      // Mount on each side flat between the central portal column and outer
      // pylon. The banner stays inside the entrance close-up rather than
      // being hidden above the camera or covering the outer wing display.
      const banner=new T.Group();banner.name="Supplemental portrait banner "+(side<0?"left":"right");
      banner.position.set(side*(1.77+room.portalWidth/2)/2,1.99,-16.32);
      box(banner,[0,0,0],[.91,1.60,.14],metal);
      for(const y of [-.48,.48])box(banner,[0,y,-.25],[.17,.13,.40],dark);
      const panel=new T.Mesh(new T.PlaneGeometry(.81,1.44),art);
      panel.name="Steady portrait display";panel.position.z=.074;banner.add(panel);
      rack.add(banner);
    }
    stage.add(rack);
  }
  if (ids.includes("fence")) standingArea(scene, room, audience);
  const moving = [];
  if (ids.includes("stage-lamps")) moving.push(stageLamps(stage, room, box, metal, dark));
  if (ids.includes("over-ring")) moving.push(overRing(scene, room, show));
  return (...frame) => moving.forEach((update) => update(...frame));
}

// Bars of one material in a single draw. Each is [x, y, z, w, h, d] with an
// optional turn about the vertical and tilt.
function bars(name, list, material) {
  const at = new T.Object3D();
  const set = new T.InstancedMesh(new T.BoxGeometry(), material, list.length);
  list.forEach(([x, y, z, w, h, d, yaw = 0, roll = 0], i) => {
    at.position.set(x, y, z);
    at.scale.set(w, h, d);
    at.rotation.set(0, yaw, roll, "YXZ");
    at.updateMatrix();
    set.setMatrixAt(i, at.matrix);
  });
  set.name = name;
  return set;
}

// A standing area either side of the ramp, on the open floor between the
// stands and the stage. Two steel barriers a side keep it off the ramp and
// the stage front. The fans inside are extra to the seats.
export const pit = { inner: 2.42, front: -10.5, back: -13.86 };
function standingArea(scene, room, audience) {
  const rack = new T.Group();
  rack.name = "Standing-area fence";
  // Stay inside the stage's own width and clear of the end seats.
  const outer = Math.min(7.4, room.stageWidth / 2);
  const rails = [];
  const floor = -1.03,
    height = 1.08;
  function barrier(x, z, length, yaw) {
    const along = [Math.cos(yaw), -Math.sin(yaw)];
    const bar = (out, y, w, h, d) =>
      rails.push([x + along[0] * out, floor + y, z + along[1] * out, w, h, d, yaw]);
    for (const y of [0.17, height]) bar(0, y, length, 0.045, 0.045);
    const count = Math.round(length / 0.17);
    for (let i = 1; i < count; i++) bar((i / count - 0.5) * length, height / 2 + 0.08, 0.02, height - 0.17, 0.02);
    for (const d of [-1, 1]) {
      bar((d * length) / 2, height / 2, 0.05, height, 0.05);
      bar(d * (length / 2 - 0.3), 0.025, 0.06, 0.05, 0.52);
    }
  }
  const people = [];
  let seed = 41;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const shirts = [0x293c69, 0x172135, 0x555869, 0xb8bbbe, 0xc3372c, 0xe7b744, 0x1a6862, 0x874896, 0xd66e23, room.accent];
  const front = pit.front - room.run,
    back = pit.back - room.run,
    deep = front - back;
  for (const side of [-1, 1]) {
    barrier(side * pit.inner, (front + back) / 2, deep, Math.PI / 2);
    barrier(side * (pit.inner + outer) * 0.5, back, outer - pit.inner - 0.12, 0);
    for (let x = pit.inner + 0.42; x < outer - 0.15; x += 0.56)
      for (let z = back + 0.45; z < front - 0.1; z += 0.6) {
        const px = side * (x + 0.16 * (random() - 0.5)),
          pz = z + 0.18 * (random() - 0.5);
        // Everyone faces the ramp, turned a little toward the stage door.
        const facing = Math.atan2(-side * (x + 0.6), -1.1 - random());
        people.push({
          x: px,
          y: floor,
          z: pz,
          facing,
          shirt: shirts[Math.floor(random() * shirts.length)],
          look: 0.02 + 0.96 * random(),
        });
      }
  }
  rack.add(bars("Standing-area barriers", rails, new T.MeshBasicMaterial({ color: 0x5a6779 })));
  scene.add(rack);
  standers(scene, audience, people);
}

// The over-ring frame: a square truss flown level above the ring, its sides
// parallel to the ropes, on two cables a corner. A lamp at the middle of each
// side throws a steady shaft on to the canvas, and a strip under the truss
// takes the show's colour, then the winner's. It hangs above every camera
// that shoots the ring.
export const frame = { reach: 4.3, bottom: 8.35, depth: 0.46 };
function overRing(scene, room, show) {
  const { reach, bottom, depth } = frame;
  const rig = new T.Group();
  rig.name = "Over-ring lighting frame";
  const steelwork = [],
    dark = [],
    strips = [];
  const length = 2 * reach;
  const bays = 9;
  for (let k = 0; k < 4; k++) {
    const yaw = (k * Math.PI) / 2;
    const out = [Math.sin(yaw), Math.cos(yaw)],
      along = [Math.cos(yaw), -Math.sin(yaw)];
    const place = (list, across, offset, y, w, h, d, roll = 0) =>
      list.push([
        out[0] * (reach + across) + along[0] * offset,
        bottom + y,
        out[1] * (reach + across) + along[1] * offset,
        w,
        h,
        d,
        yaw,
        roll,
      ]);
    // Two chords top and bottom, with a zig-zag brace on each face.
    for (const across of [-0.2, 0.2])
      for (const y of [0, depth]) place(steelwork, across, 0, y, length + 0.46, 0.07, 0.07);
    for (let i = 0; i < bays; i++) {
      const run = length / bays,
        lean = Math.atan2(depth, run);
      for (const across of [-0.2, 0.2])
        place(
          steelwork,
          across,
          (i + 0.5) * run - reach,
          depth / 2,
          Math.hypot(run, depth),
          0.035,
          0.035,
          i % 2 ? lean : -lean,
        );
    }
    // Corner block and its pair of cables up to the roof.
    place(dark, 0, reach, depth / 2, 0.5, depth + 0.1, 0.5);
    // With no roof to hang from, the cables stop at the beams between the masts.
    const drop = (room.outdoors ? room.rig + 0.55 : room.roof) - bottom - depth;
    for (const d of [-1, 1]) place(steelwork, d * 0.16, reach, depth + drop / 2, 0.03, drop, 0.03);
    place(strips, 0, 0, -0.06, length - 0.7, 0.035, 0.09);
  }
  rig.add(bars("Over-ring truss", steelwork, new T.MeshBasicMaterial({ color: 0x46546a })));
  rig.add(bars("Over-ring corners", dark, new T.MeshBasicMaterial({ color: 0x141c29 })));
  const glow = new T.MeshBasicMaterial();
  glow.userData.selfLit = true;
  rig.add(bars("Over-ring light strip", strips, glow));

  const white = new T.Color(1, 0.96, 0.88);
  const beam = { tint: { value: white.clone() }, glow: { value: 0.22 } };
  const air = shaft(beam, 1.4);
  // The shaft fades out above head height, so it never veils the action.
  const throwTo = 6.1;
  const cone = new T.CylinderGeometry(0.13, 1.25, throwTo, 22, 1, true).translate(0, -throwTo / 2, 0);
  const glass = new T.MeshBasicMaterial({ color: 0xffffff });
  glass.userData.selfLit = true;
  const housing = new T.MeshBasicMaterial({ color: 0x1a2332 });
  for (let k = 0; k < 4; k++) {
    const yaw = (k * Math.PI) / 2;
    const lamp = new T.Group();
    lamp.name = "Over-ring lamp " + (k + 1);
    lamp.position.set(Math.sin(yaw) * reach, bottom - 0.22, Math.cos(yaw) * reach);
    // Tip each head in toward the middle of the canvas.
    lamp.rotation.set(Math.atan2(reach, bottom), yaw, 0, "YXZ");
    lamp.add(
      bars("Over-ring lamp body", [[0, 0, 0, 0.42, 0.36, 0.42], [0, 0.24, 0, 0.1, 0.2, 0.1]], housing),
      bars("Steady over-ring lens", [[0, -0.19, 0, 0.32, 0.03, 0.32]], glass),
    );
    const light = new T.Mesh(cone, air);
    light.name = "Over-ring beam";
    light.position.y = -0.2;
    lamp.add(light);
    rig.add(lamp);
  }
  scene.add(rig);
  const own = new T.Color(show.colour || "#d4af37"),
    colour = new T.Color();
  return (t, cue) => {
    // Brightness is fixed. Only the colour eases, with the stage wash.
    const wash = cue.colour ? cue.wash : 0;
    glow.color.copy(own);
    beam.tint.value.copy(white);
    if (!wash) return;
    colour.setRGB(...cue.colour);
    glow.color.lerp(colour, wash);
    beam.tint.value.lerp(colour, 0.7 * wash);
  };
}

function truss(scene, room, set, screen) {
  const { rig, roof, wings, rows } = room;
  const { box, flare } = set;
  // The truss hangs from paired cables. Brace ends and spot fixtures
  // share the same sector transform, including the smaller local halls.
  const beams = [];
  const cone = new T.ConeGeometry(1.64, 10, 14, 1, true);
  const haze = shaft({ tint: { value: new T.Color(0.41, 0.68, 1) }, glow: { value: 0.304 } });
  // Every other beam can take a second colour.
  const every = shaft({ tint: { value: new T.Color(0.41, 0.68, 1) }, glow: haze.uniforms.glow });
  const sectors = 10 + 2 * wings,
    ringRadius = 6.1 + wings * 0.86;
  const width = ringRadius * 2 * Math.tan(Math.PI / sectors);
  for (let j = 0; j < sectors; j++) {
    const a = (tau * j) / sectors,
      x = Math.sin(a),
      z = Math.cos(a);
    // Low rooms have side banks instead of a closed truss in the wide shot.
    if (rows <= 12 && Math.abs(z) > 0.65) continue;
    // Nor does it close in front of a hired video wall, or hang lamps between
    // the wall and the wide camera.
    if (screen.hired && z < -0.91) continue;
    // A low bank beside the wide camera is seen end on, its lamps in one glare.
    const clear = (screen.hired && z > 0.75 && x > -0.4 && x < 0.65) || (rows <= 12 && x > 0 && z > 0.2);
    for (const y of [rig - 0.49, rig]) box(x * ringRadius, y, z * ringRadius, width, 0.093, 0.26, steel, a);
    if (j % 2 === 0 && !room.outdoors) {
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
      if (!clear && z > -0.91 && (i === 0 || (rows >= 9 && i % 2 === 0))) {
        box(px, rig - 0.773, pz, 0.43, 0.42, 0.43, 0x1e2938, a, 0.61);
        box(px - x * 0.204, rig - 0.92, pz - z * 0.204, 0.29, 0.19, 0.22, white, a, 0.61);
        flare(px - x * 0.39, rig - 1.07, pz - z * 0.39, 2.83);
      }
    }
    if (!clear && j % 2 === 0 && z > -0.91 && rows >= 9) {
      const pivot = new T.Group();
      pivot.position.set(x * (ringRadius - 0.39), rig - 1.07, z * (ringRadius - 0.39));
      scene.add(pivot);
      mesh(pivot, cone, beams.length % 2 ? every : haze, 0, -5, 0);
      beams.push([pivot, a]);
    }
  }
  return { beams, haze: haze.uniforms, others: every.uniforms };
}

// The room there is for a ready-made stage or one of your own: the width of the
// deck and the height up to the ceiling. Over the ring there is only room in the
// taller buildings.
export function stagePlaces(room, screen) {
  const top = screenBase + screen.height;
  // Open-air rigging hangs from the beams between the masts.
  const under = room.outdoors ? room.rig + 0.55 : room.roof;
  return {
    stage: {
      wide: room.stageWidth / 2,
      portal: room.portalWidth / 2,
      screen: screen.width / 2,
      hired: screen.hired,
      top,
      high: Math.min(room.outdoors ? 60 : room.roof - Math.max(0, room.rise) - 0.3, top + 3.2),
      ground: -1.03 - room.rise,
      // What there is overhead to hang from. An open-air stage brings its own.
      grid: room.outdoors ? null : room.roof - room.rise - 0.05,
    },
    ring:
      under < 9.6
        ? null
        : { ring: true, reach: Math.min(8, room.radius - 3), high: Math.min(under - 0.2, 14), grid: under },
  };
}

// Draws a ready-made stage or one of your own, and whatever hangs over the ring.
// `scenes` has the group each goes in. Gives back what to call for every frame.
// `built` says how much of the scenery is screens cut to shape: "all", only the
// "crest" over the doorway, or none.
function readyStage(scenes, room, light, screen, standing, feed, flare = () => {}, second, built = null, letters = "") {
  const { design, trim } = room;
  if (design.id === "house") return null;
  const places = stagePlaces(room, screen);
  const number = (colour, other) => parseInt(String(colour).replace("#", ""), 16) || other;
  const accent = number(room.accent, 0xd4af37);
  // The show's two colours, for what is painted in them.
  const colours = { trim, accent, a: accent, b: number(second, trim) };
  // The builder shows a design as it stands, with whatever is wrong with it.
  const all = design.build ? (design.exact ? design.build.pieces : fitted(design.build, places)) : null;
  const draw = (stage, place, name, pieces) => {
    const screened = stage === scenes.ring ? null : built;
    // Which pieces are, by the middle of each. `at` is where its mesh stands.
    const screens = (at = [0, 0, 0]) =>
      screened === "crest"
        ? ({ x, y }) => y + at[1] > 3.8 && Math.abs(x + at[0]) < 0.6 * place.screen
        : screened && (() => true);
    if (screened) {
      const across = 2 * place.wide + 2;
      light.film.value = feed.screen("stage");
      light.home.value = feed.screen("home");
      const up = (across * 9) / 16;
      light.span.value.set(-across / 2, 0.27, across, up);
      if (!design.crest) {
        const head = Math.min(place.high, place.top + 0.7) - design.faces;
        feed.stand(Math.max(0.04, 1.03 - (head - 0.27) / up));
      }
    }
    const kit = solids(light, flare, screens());
    const equipment = kitSet(light),
      lamps = lampRig(light);
    const animate = buildStage(
      kit,
      design.id,
      {
        ...place,
        ...colours,
        built: screened,
        letters,
        kit: equipment,
        lamps,
        standing,
        // Where this lot is in the hall, for the lights that follow somebody.
        origin: stage === scenes.ring ? [0, 0, 0] : [0, room.rise, -room.run],
        picture(shape, x, y, z, w, h, cabinets, { yaw = 0, pitch = 0, roll = 0 } = {}) {
          const panel = new T.Mesh(
            new T.PlaneGeometry(w, h),
            screenMaterial(feed.screen(shape), { level: 0.95, size: [w, h], pitch: 0.016, cabinets }),
          );
          panel.position.set(x, y, z);
          panel.rotation.set(pitch, yaw, roll, "YXZ");
          panel.name = "Stage video";
          stage.add(panel);
        },
        // Everything built round one hub, as separate meshes that turn together.
        wheel(at, build) {
          const part = solids(light, undefined, screens(at)),
            more = kitSet(light);
          build(part, more);
          const turning = [part.mesh("Wheel"), ...(more.count() ? more.meshes("Wheel equipment") : [])];
          for (const one of turning) one.position.set(...at);
          stage.add(...turning);
          return turning;
        },
      },
      (part, build, at) => {
        const shape = solids(light, undefined, screens(at));
        build(shape);
        const mesh = shape.mesh(part);
        stage.add(mesh);
        return mesh;
      },
      pieces,
    );
    stage.add(kit.mesh(name));
    if (equipment.count()) stage.add(...equipment.meshes("Stage equipment"));
    if (lamps.count()) stage.add(...lamps.meshes("Stage lamps"));
    return animate;
  };
  if (!all) return draw(scenes.stage, places.stage, "Ready-made stage");
  const [low, over] = [false, true].map((ring) => all.filter((piece) => Boolean(piece.over) === ring));
  const lots = [];
  if (low.length) lots.push(draw(scenes.stage, places.stage, "Ready-made stage", low));
  if (over.length) lots.push(draw(scenes.ring, places.ring, "Rig over the ring", over));
  return (...frame) => lots.forEach((update) => update(...frame));
}

// An underground place in the same terms, for the cameras and for whoever walks in.
function denRoom(show) {
  const place = denOf(show),
    plan = dens[place],
    wall = wallFor(show),
    kind = barricadeFor(show);
  const { ramp: way } = stagePlan({ venueTier: denTier }, denTier);
  return {
    place,
    tier: denTier,
    hall: place,
    look: lookFor(show),
    rows: 0,
    floor: 0,
    barricade: kind,
    shape: barricade(kind, wall),
    wall,
    out: wall - usualWall,
    stands: [],
    open: () => true,
    outdoors: false,
    run: 0,
    rise: 0,
    pitch: ramp.pitch,
    rampEnd: ramp.end,
    wings: 0,
    rig: plan.roof,
    trim: 0x4a4036,
    accent: show.colour || "#d4af37",
    last: { radius: plan.back - 0.6, y: 0.4 },
    radius: plan.back,
    roof: plan.roof + (plan.open ? 3 : 0),
    portalWidth: 4,
    stageWidth: 6.8,
    screenTop: 5.2,
    design: { ...stagePlan({ venueTier: denTier }, denTier), id: "none", ramp: way, floor: null, beams: "off" },
  };
}

export function venue(scene, show) {
  useRing(ringSize(show), frameOf(show));
  const room = roomFor(show);
  if (room.place) return den(scene, show, room);
  const { tier, rows, trim } = room;
  const motion = globalThis.window?.RingmasterMotion?.enabled() ?? false;
  const audience = spectators(scene, { seats: room, colour: show.colour });
  const { look } = room;
  scene.background = new T.Color(look.air[0]);
  // Thin the haze as the bowl grows so the far stands still read.
  scene.fog = new T.FogExp2(look.air[1], look.haze ?? 0.036 * Math.min(1, 23.8 / room.radius));

  const set = scenery(scene);
  const productionModules = productionModuleIds(show, tier);
  const feed = videoFeed(show, { motion });
  const board = (shape, size, pitch = 0.03) =>
    screenMaterial(feed.screen(shape), { level: shape === "ribbon" ? 0.72 : 0.86, size, pitch });
  let sky = null;
  if (room.outdoors) sky = stadium(scene, room, set, { surface, shaft, board });
  else grandstands(scene, room, set);
  const brand = brandOf(show);
  const barrier = productionModules.includes("led-barricade")
    ? "screens"
    : { local: "rails", touring: "printed", national: "printed" }[brand.level];
  const faces = barricades(set, room, barrier);
  const light = stageLight(scene, look);
  const floors = (room.design.ramp === "high" ? raisedWalk : runway)(scene, room, set, light, feed);
  // What stands on the stage takes its height from there.
  useRamp(room.design.ramp, { y: -room.rise, z: room.run });
  // The stage and everything on it stand together, however long the ramp is.
  const stage = new T.Group();
  stage.name = "Stage";
  stage.position.set(0, room.rise, -room.run);
  scene.add(stage);
  const main = screenFor(room, productionModules.includes("main-screen"));
  set.from(stage.position, () => entrance(stage, room, set, show, main, feed));
  const spot = new T.Vector3();
  const standing = productionModules.includes("fence");
  // A stage of your own stands in groups of its own, so that the Arena Workshop
  // can draw it again after every change.
  const own = { stage: new T.Group(), ring: new T.Group() };
  const built = productionModules.includes("led-scenery")
    ? "all"
    : productionModules.includes("led-crest")
      ? "crest"
      : null;
  if (room.design.build) {
    stage.add(own.stage);
    scene.add(own.ring);
  }
  let parts = readyStage(room.design.build ? own : { stage, ring: scene }, room, light, main, standing, feed, (x, y, z, size) => {
    spot.set(x, y, z).add(stage.position);
    set.flare(spot.x, spot.y, spot.z, size);
  }, show.second, built, brand.short);
  const dressing = stageParts({
    scene,
    stage,
    room,
    set,
    light,
    screen: main,
    screenBase,
    shaft,
    standing,
    floors,
  });
  const doorway = portal(stage, look, cloths[look.cloth], show.colour);
  const lamps = supplementalProduction(scene, stage, room, show, productionModules, audience, feed);
  const { beams, haze: beam, others } = truss(scene, room, set, main);
  ringside(scene, set, audience, room);
  if (!ceiling(scene, room, set, { surface, board })) feature(scene, room, set);
  roofing(scene, room, set, { surface });
  const front = screenMaterial(feed.screen("ribbon"), { level: 0.72, pitch: 0.014, ribbon: true });
  // Printed panels of the barricade, or the banners on its rails: the company's logo
  // and initials, the barricade's sponsor and whoever presents the match.
  const design = { name: show.name.toUpperCase(), accent: show.colour || "#d4af37", second: show.second, brand };
  const printed = (paint) => {
    const map = surface(1024, 416, paint);
    map.anisotropy = 4;
    return map;
  };
  const signed = (sponsor) => printed((c, w, h) => printBarrierSponsor(c, w, h, sponsor));
  let words = null;
  const usual = () => (barrier === "rails" ? null : (words ??= printed((c, w, h) => printBarrier(c, w, h, design, false))));
  const prints = {
    logo: () => printed((c, w, h) => printBarrier(c, w, h, design, true)),
    sponsor: () => (hasArt(show.sponsors?.barricade) ? signed(show.sponsors.barricade) : usual()),
    match: usual,
  };
  const { lights, glow, banners } = set.finish(front, look.cloth, (width, height) =>
    screenMaterial(feed.screen(width / height), { level: 0.78, size: [width, height], pitch: 0.012 }),
    (name) => ({ map: prints[name](), shape: 1024 / 416 }),
  );
  const guests = new Map();
  // Hangs the banners of a match's presenter, or takes the last one's down.
  const present = (sponsor) => {
    const { match: hung } = banners;
    if (!hung) return;
    if (sponsor && !guests.has(sponsor.id)) guests.set(sponsor.id, signed(sponsor));
    hung.material.map = sponsor ? guests.get(sponsor.id) : usual();
    hung.material.needsUpdate = true;
    hung.visible = Boolean(hung.material.map);
  };
  glow.base.value.setRGB(...look.lamp);
  // Without fireworks there are no sparks at the entrances either.
  const fire = motion && show.arena?.fireworks !== "none" ? pyro(stage, room) : null;
  const air = haze(stage, room.pitch && room.design.ramp !== "high" ? Math.tan(ramp.pitch) : 0);
  useRamp(room.design.ramp);
  const dim = new T.Color(trim),
    gold = new T.Color(0xffdd93),
    lit = new T.Color(),
    lamp = new T.Color(),
    blue = new T.Color(...look.beam);
  const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  let edgeWash = false;
  const restage = (build) => {
    for (const lot of Object.values(own)) {
      lot.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      lot.clear();
    }
    const design = { ...room.design, id: "custom", build, exact: true };
    parts = build ? readyStage(own, { ...room, design }, light, main, standing, feed, undefined, show.second, built) : null;
  };
  return {
    tier,
    brand,
    barrier,
    restage,
    places: stagePlaces(room, main),
    look,
    rows,
    room,
    productionModules,
    count: audience.count,
    // The top edge of the main screen, for the cameras that show all of it.
    screenTop: screenBase + main.height + 0.08,
    screens: feed.shapes,
    // Prepares a match's graphics. `shoot` photographs the wrestlers. Resolves
    // to the function that puts it all on the screens.
    art: () => feed.art,
    load: async (match, shoot) => {
      const screens = await feed.load(match, shoot);
      return () => {
        screens();
        present(hasArt(match.presenter) ? match.presenter : null);
      };
    },
    // The screens on the ring itself, for whoever builds the ring.
    display: board,
    // The same for one side of the ring, or a post, with a picture of its own (ring-parts.mjs).
    sideDisplay(face, size, pitch, shape = "apron") {
      const { map, run } = feed.side(face, shape);
      return screenMaterial(map, { level: 0.86, size, pitch, run });
    },
    // The lit panels of the barricade.
    faces,
    // The small picture has no display pass to bring the house lights down, so
    // there the crowd is drawn dimmer instead.
    dimmed(full) {
      audience.level.value = full ? 1 : 0.58;
    },
    // `cue` comes from stageCue and `reel` from the screens' programme. Without
    // a cue, the entrance keeps the original fountains and blue rig.
    animate(t, heat, sample, cue, reel) {
      const walk = sample?.beat?.walk != null;
      const fx = cue ?? {
        pyro: walk ? { style: "fountains", time: (sample.u ?? 0) * 7 - 1.28 } : null,
        colour: null,
        wash: motion && walk ? smooth(sample.u ?? 0, 0, 0.12) * (1 - smooth(sample.u ?? 0, 0.84, 1)) : 0,
        haze: 0,
        aim: null,
      };
      const tint = fx.colour;
      fire?.(fx.pyro ?? { time: -1 }, tint);
      air(t, fx.haze, tint, fx.wash, motion);
      audience.animate(t, heat, sample);
      audience.stage.setRGB(...(tint ?? [0, 0, 0])).multiplyScalar(fx.wash);
      audience.phones.value = walk ? fx.wash : (fx.phones ?? 0);
      glow.tint.value.setRGB(...(tint ?? look.lamp));
      glow.wash.value = tint ? fx.wash : 0;
      beam.tint.value.copy(blue);
      if (tint) beam.tint.value.lerp(lamp.setRGB(...tint), fx.wash);
      others.tint.value.copy(blue);
      if (tint) others.tint.value.lerp(lamp.setRGB(...(fx.second ?? tint)), fx.wash);
      beam.glow.value = 0.304 * (1 + 0.35 * fx.haze);
      feed.move(t);
      if (reel) feed.animate(reel);
      if (!motion) t = 0;
      if (tint) light.tint.value.setRGB(...tint);
      if (tint) light.other.value.setRGB(...(fx.second ?? tint));
      if (fx.design) light.design.value = designs.indexOf(fx.design);
      light.wash.value = tint ? fx.wash : 0;
      light.taken.value = takenBy(reel);
      light.time.value = t;
      parts?.(t, fx, motion);
      dressing(t, fx, motion);
      doorway(t, tint, fx.wash, fx.design);
      sky?.(t, tint, fx.wash);
      lamps?.(t, fx, motion);
      const litEdges = walk && fx.wash > 0;
      if (litEdges || edgeWash) {
        lit.copy(gold);
        if (tint) lit.lerp(lamp.setRGB(...tint), 0.7 * fx.wash);
        lamp.copy(dim).lerp(lit, litEdges ? fx.wash * 0.35 : 0);
        for (let i = 0; i < lights.count; i++) lights.setColorAt(i, lamp);
        lights.instanceColor.needsUpdate = true;
        edgeWash = litEdges;
      }
      const aim = motion ? fx.aim : null;
      for (const [pivot, angle] of beams) {
        let pitch = 0.65 + Math.sin(t * 0.62 + angle) * 0.233;
        let yaw = angle + 0.39 * Math.cos(t * 0.52 + angle);
        if (aim?.weight > 0) {
          // The rig nearest the stage swings in on whoever is on the ramp,
          // with a little life left in. Far fixtures keep sweeping: aimed
          // from across the hall their beams would lie flat over the lens.
          const dx = aim.x - pivot.position.x,
            dz = aim.z - pivot.position.z,
            reach = Math.hypot(dx, dz);
          const weight = aim.weight * (1 - smooth(reach, beamReach[0], beamReach[1]));
          const toward = Math.atan2(-dx, -dz) + 0.06 * Math.sin(t * 1.7 + angle);
          const down = Math.atan2(reach, pivot.position.y - aim.y) + 0.04 * Math.sin(t * 1.3 + 2 * angle);
          pitch += (down - pitch) * weight;
          yaw += wrap(toward - yaw) * weight;
        }
        pivot.rotation.set(pitch, yaw, 0, "YXZ");
      }
    },
  };
}
