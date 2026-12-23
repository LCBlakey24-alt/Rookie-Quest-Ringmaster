import * as T from "../vendor/three/three.module.min.js";
import { ramp, rampHeight } from "./ringside-footwork.mjs";
import { lampAim } from "./ringside-stagefx.mjs";
import { portal } from "./ringside-portal.mjs";
import { OPTIONS, available } from "./arena-kit.mjs";
import { inSection, sectorSeats, spectators, staff, standers, standRow } from "./ringside-crowd.mjs";
import { screenMaterial, videoFeed } from "./ringside-video.mjs";
import { looks, tierOf } from "./ringside-rooms.mjs";
import { cloths, local, screenBase, stageSet, walkway, wallFinish } from "./ringside-stageset.mjs";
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
function boardArt(show, banner, height = banner ? 256 : 896) {
  return surface(2048, height, (c, w, h) => {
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
}
function board(show, banner) {
  const map = boardArt(show, banner);
  // Video walls emit their own light, so lettering stays legible from the far stands
  // and the display pass keeps them lit when the house lights go down.
  const wall = new T.MeshBasicMaterial({ map, fog: false, color: banner ? 0x98a9c0 : 0xd6ddec });
  wall.userData.selfLit = true;
  return wall;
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
function puffMaterial(map) {
  const slope = Math.tan(ramp.pitch).toFixed(6);
  return new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      map: { value: map },
      tint: { value: new T.Color() },
      density: { value: 0 },
    },
    fog: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `varying vec2 at,spot;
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
        spot=room.yz;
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
function haze(scene) {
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
    const puff = new T.Sprite(puffMaterial(map));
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
  stadium: { rows: 40, floor: 6, wings: 6, rig: 9.2, trim: 0x549fcf },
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
function halos(scene, lamps) {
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
  const { rows, floor = 0, wings, rig, trim } = rooms[tier];
  const last = standRow(rows - 1, floor);
  const radius = last.radius + 2.08;
  const roof = Math.max(rig + 1.74, last.y + 5.31);
  const portalWidth = 6.38 + wings * 0.61;
  const stageWidth = portalWidth + wings * 1.71;
  return {
    tier,
    look: looks[tier],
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
  const chase = [],
    steps = [];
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
  const stepLight = (x, y, z, angle) => place(steps, x, y, z, 0.13, 0.05, 0.03, 0xb98a55, angle);
  const edgeLight = (x, y, z, color) => place(chase, x, y, z, 0.217, 0.021, 0.113, color, 0, ramp.pitch);
  function finish(show, cloth) {
    instances(batch, new T.BoxGeometry(), new T.MeshBasicMaterial());
    instances(walls, new T.PlaneGeometry(), new T.MeshBasicMaterial());
    instances(panels, new T.PlaneGeometry(), board(show, true));
    instances(curtains, new T.PlaneGeometry(), drape(cloth));
    const glow = halos(scene, lamps);

    const strip = new T.MeshBasicMaterial();
    strip.userData.selfLit = true;
    const lights = instances(chase, new T.BoxGeometry(), strip);
    lights.name = "Entrance edge lights";
    if (steps.length) instances(steps, new T.BoxGeometry(), strip).name = "Aisle lights";
    return { lights, glow };
  }
  return { box, wall, panel, curtain, flare, edgeLight, stepLight, finish };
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
  const around = (count, r) => {
    const out = [];
    for (let j = 0; j < count; j++) {
      const a = ((j + 0.5) * tau) / count,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      if (z < 0 && Math.abs(x) < Math.min(r * 0.87, 10.2)) continue;
      out.push({ a, x, z });
    }
    return out;
  };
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
  } else if (look.feature === "floodlights") {
    // Four scaffold towers stand on the pitch, in the aisle between the floor
    // seats and the bowl, each with a bank of steady lamps facing the ring.
    const foot = -1.03,
      top = 7,
      bays = 7,
      bay = (top - foot) / bays,
      lean = Math.atan2(0.64, bay);
    for (const degrees of [62, 118, -62, -118]) {
      const a = (degrees * Math.PI) / 180;
      const { put, glow } = local(set, { x: Math.sin(a) * 11.12, z: Math.cos(a) * 11.12, yaw: a + Math.PI });
      for (const across of [-0.32, 0.32])
        for (const out of [-0.2, 0.2]) put(across, (foot + top) / 2, out, 0.07, top - foot, 0.07, 0x7d8b9c);
      for (let k = 0; k < bays; k++) {
        const y = foot + (k + 0.5) * bay;
        put(0, y + bay / 2, 0.2, 0.64, 0.05, 0.05, 0x66758a);
        put(0, y, 0.2, 0.04, Math.hypot(0.64, bay), 0.04, 0x5b697c, k % 2 ? lean : -lean);
      }
      put(0, foot + 0.09, 0, 1, 0.18, 0.62, 0x1a222d);
      put(0, top - 0.7, 0.28, 2.3, 1.3, 0.1, 0x1a2230);
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 2; k++) {
          const across = (i - 1.5) * 0.55,
            y = top - 1 + k * 0.6;
          put(across, y, 0.36, 0.44, 0.44, 0.1, 0x0c1119);
          put(across, y, 0.42, 0.34, 0.34, 0.03, 0xf4fbff);
          glow(across, y, 0.5, 1.7);
        }
    }
  }
}

function grandstands(scene, room, set) {
  const { tier, look, rows, floor, trim, accent, last, radius, roof } = room;
  const { box, wall, panel, curtain, flare, stepLight } = set;
  const [backWall, shade, light] = look.walls;
  const span = Math.max(42, radius * 2 + 1);
  box(0, -1.18, 0, span, 0.29, span, look.ground);
  // One-sided ceiling keeps the overhead replay camera clear in low halls.
  const ceiling = mesh(
    scene,
    new T.PlaneGeometry(span, span),
    new T.MeshBasicMaterial({ color: look.ceiling }),
    0,
    roof,
    0,
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.name = "Ceiling";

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
    // Close the cut ends of the stands beside the stage, up to each row's
    // floor, so nobody sees out of the building between them and the set. The
    // walkway behind each tier is closed as well, back to the next row or wall.
    if (rad > 14.3) {
      const along = (radius) => -Math.sqrt(radius * radius - 10.2 ** 2);
      const next = r + 1 < rows ? standRow(r + 1, floor) : { radius: radius + 0.4, y };
      const top = Math.max(y, next.y - 0.61),
        start = along(rad - 0.4),
        end = along(next.radius - 0.35);
      for (const d of [-1, 1])
        box(d * 10.24, (top - 1.03) / 2, (start + end) / 2, 0.08, top + 1.03, start - end, look.risers[0]);
    }
    for (let k = 0; k < 48; k++) {
      const a = ((k + 0.5) * tau) / 48,
        x = Math.sin(a),
        z = Math.cos(a);
      if (!inSection(x * rad, z * rad)) continue;
      box(rad * x, y - 0.31, rad * z, 0.132 * rad, 0.61, 0.8, look.risers[r % 2], a);
      if (k % 2 === 0) {
        const b = (k * tau) / 48;
        box(Math.sin(b) * (rad - 0.32), y, Math.cos(b) * (rad - 0.32), 0.144, 0.06, 0.16, look.seats, b);
        // Steady lamps in the risers mark both sides of each aisle.
        if (rows >= 9)
          for (const d of [-1, 1]) {
            const c = b + d * 0.0165,
              r = rad - 0.42;
            if (inSection(Math.sin(c) * r, Math.cos(c) * r)) stepLight(Math.sin(c) * r, y - 0.09, Math.cos(c) * r, b);
          }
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
      wall(x * radius, last.y + height / 2, z * radius, radius * 0.266, height, backWall, a);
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
          (i + j) % 4 ? shade : light,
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
  wall(0, roof / 2 - 1.03, -19.81, 20.4, roof + 2.06, backWall, Math.PI);
  if (radius < 20) {
    const start = Math.max(4.98, Math.sqrt(radius * radius - 10.18 ** 2));
    wallFinish(set, room, start);
    for (const d of [-1, 1]) {
      wall(d * 10.18, roof / 2, -(19.81 + start) / 2, 19.81 - start, roof + 2, backWall, (d * Math.PI) / 2);
      for (let z = -start - 0.45; z > -18.02; z -= 2) {
        wall(d * 10.08, roof / 2, z, 0.15, roof + 2, steel, (d * Math.PI) / 2);
        wall(d * 10.05, 3.12, z - 1, 1.74, 0.17, trim, (d * Math.PI) / 2);
      }
    }
  }
}

function runway(scene, room, set) {
  const { look, trim, accent, stageWidth } = room;
  const { box, edgeLight } = set;
  // Use the exact slope sampled by the boots and shadows. The raised rails
  // sit outside both walk lanes. Gaps under the ramp get steel kick plates.
  const centre = (ramp.edge + ramp.end) / 2;
  const length = (ramp.end - ramp.edge) / Math.cos(ramp.pitch);
  const top = rampHeight(centre);
  box(0, ramp.top - 0.97, ramp.edge - 2.7, stageWidth, 1.91, 5.4, look.deck);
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
  const tread = look.ramp === "steel" ? decking() : walkway(look.ramp, surface);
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

// The stage's own board is a wide strip over the portal showing the event. A
// hired video wall takes its place: a true 16:9 screen, as wide as the portal
// or as tall as the roof allows, that can carry an entrance picture whole.
export function screenFor(room, hired) {
  const width = room.portalWidth;
  if (!hired) return { hired, width, height: width * 0.436 };
  const height = Math.min((width * 9) / 16, room.roof - screenBase - 0.25);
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
  box(0, centre, -16.93, width + 0.19, height + 0.15, 0.48, 0x070915);
  mesh(
    scene,
    new T.PlaneGeometry(width, height),
    screen.hired ? feed.add(screenMaterial(boardArt(show, false, 1152)), "wall") : board(show, false),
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
  stageSet(set, room, screen);
  for (const d of [-1, 1]) {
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
    for (let j = 0; j < 3; j++) {
      const x = d * (2.22 + j * 0.47);
      box(x, 0.386, -14.98, 0.36, 0.202, 0.37, 0x222a35);
      box(x, 0.42, -14.78, 0.228, 0.082, 0.058, white);
      flare(x, 0.42, -14.735, 1.31);
    }
  }
}

// The booking/settlement layer owns the manifest. Renderer consumes only
// recognized, eligible IDs for the exact date and booked venue. Old saves
// have no manifest and retain their original venue geometry.
export function productionModuleIds(show, tier) {
  const manifest = show.productionModules;
  if (manifest?.version !== 1 || manifest.venueTier !== tier ||
      !Number.isSafeInteger(manifest.week) || manifest.week !== show.week ||
      !Array.isArray(manifest.items)) return [];
  const ids = new Set(manifest.items.filter(item =>
    item && (item.mode === "owned" || item.mode === "hire")
  ).map(item => item.id));
  return OPTIONS.filter(option => ids.has(option.id) && available(tier, option)).map(option => option.id);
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
    beam.tint.value.copy(warm);
    if (cue.colour) beam.tint.value.lerp(colour.setRGB(...cue.colour), wash);
    beam.glow.value = 0.1 + 0.27 * wash;
    glass.color.copy(beam.tint.value).lerp(colour.setRGB(1, 1, 1), 0.35).multiplyScalar(0.55 + 0.45 * wash);
    for (const { fixture, yoke, head } of heads) {
      const { yaw, pitch } = lampAim(fixture.position, cue.aim, t, motion);
      yoke.rotation.y = yaw;
      head.rotation.set(pitch, yaw, 0, "YXZ");
    }
  };
}

// Supplemental modules are steady-lit and share their catalog IDs with
// Arena Workshop. Each body is mounted to the existing ramp or stage, outside
// the walk lane. This is art, not physical rigging guidance. Returns the
// update for parts that move, if any are in use.
function supplementalProduction(scene, room, show, ids, audience, feed) {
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
    for (const side of [-1,1]) for (let i=0;i<3;i++) {
      const position = ramp.edge + (ramp.end-ramp.edge)*(i+0.5)/3;
      const bar = new T.Group();
      bar.name = "Supplemental ramp light "+(side<0?"left ":"right ")+(i+1);
      bar.position.set(side*1.59,rampHeight(position)+0.075,position);
      bar.rotation.x=ramp.pitch;
      box(bar,[0,0,0],[.27,.10,.68],metal);
      box(bar,[0,.061,0],[.18,.022,.60],gold).name = "Steady ramp light lens";
      rack.add(bar);
    }
    scene.add(rack);
  }
  if (ids.includes("side-banners")) {
    const rack = new T.Group();rack.name = "Supplemental portrait banners";
    // A genuine 9:16 art surface (never stretch/crop the main video feed).
    const map = surface(288,512,(c,w,h)=>{
      c.fillStyle="#111a2b";c.fillRect(0,0,w,h);
      c.fillStyle=show.colour||"#d4af37";c.fillRect(10,8,w-20,9);c.fillRect(10,h-17,w-20,9);
      c.fillStyle="#242e42";c.fillRect(20,32,w-40,h-64);
      c.fillStyle="#f3dfa2";c.textAlign="center";c.textBaseline="middle";
      c.font="bold 27px Arial";c.fillText(String(show.name||"Ringmaster").toUpperCase(),w/2,h*.40,w*.80);
      c.font="bold 52px Arial";c.fillText("LIVE",w/2,h*.59,w*.8);
      c.font="bold 21px Arial";c.fillText("WEEK "+show.week,w/2,h*.74,w*.8);
    });
    // The event's own art until someone makes their entrance, then theirs.
    const art = feed.add(screenMaterial(map, 0.86), "banner");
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
    scene.add(rack);
  }
  if (ids.includes("fence")) standingArea(scene, room, audience);
  const moving = [];
  if (ids.includes("stage-lamps")) moving.push(stageLamps(scene, room, box, metal, dark));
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
  const deep = pit.front - pit.back;
  for (const side of [-1, 1]) {
    barrier(side * pit.inner, (pit.front + pit.back) / 2, deep, Math.PI / 2);
    barrier(side * (pit.inner + outer) * 0.5, pit.back, outer - pit.inner - 0.12, 0);
    for (let x = pit.inner + 0.42; x < outer - 0.15; x += 0.56)
      for (let z = pit.back + 0.45; z < pit.front - 0.1; z += 0.6) {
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
  rig.rotation.y = Math.PI / 4;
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
    const drop = room.roof - bottom - depth;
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
    const clear = screen.hired && z > 0.75 && x > -0.4 && x < 0.65;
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
      mesh(pivot, cone, haze, 0, -5, 0);
      beams.push([pivot, a]);
    }
  }
  return { beams, haze: haze.uniforms };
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
  const { look } = room;
  scene.background = new T.Color(look.air[0]);
  // Thin the haze as the bowl grows so the far stands still read.
  scene.fog = new T.FogExp2(look.air[1], 0.036 * Math.min(1, 23.8 / room.radius));

  const set = scenery(scene);
  grandstands(scene, room, set);
  barricades(set, room.accent);
  runway(scene, room, set);
  const productionModules = productionModuleIds(show, tier);
  const main = screenFor(room, productionModules.includes("main-screen"));
  const feed = videoFeed(show);
  entrance(scene, room, set, show, main, feed);
  const doorway = portal(scene, look, cloths[look.cloth], show.colour);
  const lamps = supplementalProduction(scene, room, show, productionModules, audience, feed);
  const { beams, haze: beam } = truss(scene, room, set, main);
  ringside(scene, set, audience);
  feature(scene, room, set);
  const { lights, glow } = set.finish(show, look.cloth);
  glow.base.value.setRGB(...look.lamp);
  const fire = motion ? pyro(scene, room) : null;
  const air = haze(scene);
  const screen = scene.getObjectByName("Main screen");
  const dim = new T.Color(trim),
    gold = new T.Color(0xffdd93),
    lit = new T.Color(),
    lamp = new T.Color(),
    blue = new T.Color(...look.beam),
    white = new T.Color(1, 1, 1);
  const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  let edgeWash = false;
  return {
    tier,
    look,
    rows,
    productionModules,
    count: audience.count,
    // The top edge of the main screen, for the cameras that show all of it.
    screenTop: screenBase + main.height + 0.08,
    // Draws a match's entrance pictures for the hired screens. Resolves to a
    // function that puts them up, or to nothing without any hired screen.
    load: (match) => feed.load(match),
    // The small picture has no display pass to bring the house lights down, so
    // there the crowd is drawn dimmer instead.
    dimmed(full) {
      audience.level.value = full ? 1 : 0.58;
    },
    // `cue` comes from stageCue and `screens` from screenCue. Without a cue,
    // the entrance keeps the original fountains and blue rig.
    animate(t, heat, sample, cue, screens) {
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
      audience.phones.value = walk ? fx.wash : 0;
      glow.tint.value.setRGB(...(tint ?? look.lamp));
      glow.wash.value = tint ? fx.wash : 0;
      beam.tint.value.copy(blue);
      if (tint) beam.tint.value.lerp(lamp.setRGB(...tint), fx.wash);
      beam.glow.value = 0.304 * (1 + 0.35 * fx.haze);
      feed.animate(screens);
      if (!main.hired) {
        screen.material.color.copy(white);
        if (tint) screen.material.color.lerp(lamp.setRGB(...tint), 0.4 * fx.wash);
      }
      if (!motion) t = 0;
      doorway(t, tint, fx.wash, fx.design);
      lamps?.(t, fx, motion);
      const litEdges = walk && fx.wash > 0;
      if (litEdges || edgeWash) {
        lit.copy(gold);
        if (tint) lit.lerp(lamp.setRGB(...tint), 0.7 * fx.wash);
        for (let i = 0; i < 32; i++) {
          lamp.copy(dim).lerp(lit, litEdges ? fx.wash * 0.35 : 0);
          lights.setColorAt(i, lamp);
          lights.setColorAt(i + 32, lamp);
        }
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
