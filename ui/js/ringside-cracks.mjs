// Broken glass on the electronic boards at ringside. ringside-breaks.js says which
// sections are marked and since when. Here each gets a second face just in front of
// the screen, which carries the same picture through the cracks and is clear
// everywhere else, and the pieces that come off it lie on the floor until the next
// match. Everything follows from the time since the blow, so any moment can be
// drawn on its own.
import * as T from "../vendor/three/three.module.min.js";
import { ring, floorLevel, post as upright } from "./ring-plan.mjs";
import { skirt } from "./ringside-apron.mjs";
import { postScreen } from "./ringside-ledring.mjs";
import { barricade, ground, toRing } from "./ringside-outside.mjs";

// How far the cracks run from the blow, in metres, once a section has cracked and
// once it has given out, and how much of the middle has gone dead by then.
export const spread = {
  barricade: [0.4, 0.86],
  apron: [0.38, 0.8],
  post: [0.3, 0.66],
};
const dead = [0.1, 0.42];
// Seconds for the cracks to run out, and for the pieces to come to rest.
export const run = 0.16,
  rest = 1.6;
const pieces = 16,
  sparks = 18;
const ease = (x) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};
const mix = (a, b, w) => a + (b - a) * w;
// The same few numbers for the same section every time.
const chance = (seed, n) => {
  const x = Math.sin((seed + 1) * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// Where the blows land on the ring's own sides and corners, in ring axes. `y` is the
// height of the middle of the damage.
export const spots = {
  barricade: (side) => ({ ...toRing(side, barricade.x, 0.13), y: -0.42 }),
  apron: (side) => ({ ...toRing(side, skirt.offset - ring.grow, 0.12), y: -0.42 }),
  post: (side) => ({ x: side ? -upright.out : upright.out, z: 0, y: 0.92 }),
};

// `scale` is how much of the picture there is to a metre of the board.
// A running picture is at the same place behind the cracks as beside them.
function shattered(map, { level, pitch, scale, run = { value: new T.Vector2(0, 1) } }) {
  const material = new T.ShaderMaterial({
    uniforms: {
      map: { value: map },
      run,
      level: { value: level },
      pitch: { value: pitch },
      scale: { value: new T.Vector2(...scale) },
      spot: { value: new T.Vector2() },
      seed: { value: 0 },
      // How far the cracks have run, how far the dead middle reaches, and how
      // much of that has fallen out.
      reach: { value: new T.Vector3() },
    },
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: `attribute vec2 metres;varying vec2 at,on;void main(){at=uv;on=metres;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D map;uniform float level,pitch,seed;uniform vec2 scale,spot,run;uniform vec3 reach;
      varying vec2 at,on;
      const float spokes=11.,rings=1.45;
      vec2 toss(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)))+seed;return fract(sin(p)*43758.5453);}
      // Glass breaks in long spokes from the blow and in rings across them, so the
      // pieces are cells laid out by angle and by the logarithm of the distance.
      vec2 wrap(vec2 cell){return vec2(mod(cell.x,spokes),cell.y);}
      vec2 corner(vec2 cell){vec2 h=toss(wrap(cell)),k=toss(vec2(wrap(cell).x,57.));
        return cell+vec2(.5+.62*(k.x-.5)+.2*(h.x-.5),.08+.84*h.y);}
      // Metres from the blow to the middle of a piece.
      float out_(vec2 cell){return .035*(exp2((corner(cell).y)/rings)-1.);}
      bool missing(vec2 cell){vec2 h=toss(wrap(cell)+7.);return out_(cell)<reach.z*(.55+.9*h.y);}
      vec3 picture(vec2 p){vec3 c=texture2D(map,vec2(run.x+p.x*run.y,p.y)).rgb;vec2 lamp=on/pitch;
        float px=max(fwidth(lamp.x),fwidth(lamp.y));
        return c*mix(1.12-1.1*dot(fract(lamp)-.5,fract(lamp)-.5),1.,smoothstep(.22,.6,px))*level;}
      void main(){
        vec2 d=on-spot;float r=length(d);
        float px=max(length(dFdx(on)),length(dFdy(on)));
        // A line of lamps that has stuck on one colour runs the height of the board.
        vec3 stuck=vec3(0.);
        for(int i=0;i<4;i++){vec2 h=toss(vec2(float(i),91.));
          float x=(h.x-.5)*1.5*reach.x,wide=.0035+.004*h.y;
          if(float(i)>=reach.x*4.6)break;
          float w=(1.-smoothstep(wide,wide+px,abs(d.x-x)))*min(1.,2.*wide/px);
          vec3 tone=h.y<.33?vec3(.15,.95,.5):h.y<.66?vec3(.95,.2,.55):vec3(.3,.6,1.);
          stuck=max(stuck,tone*w);}
        float line=max(stuck.r,max(stuck.g,stuck.b));
        if(r>reach.x*1.5&&line<=.02)discard;
        vec2 q=vec2(atan(d.y,d.x)/6.2831853*spokes,rings*log2(r/.035+1.));
        vec2 home=floor(q),mine=vec2(0.),to=vec2(0.);float near=9.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 cell=home+vec2(i,j),v=corner(cell)-q;
          float far=dot(v,v);if(far<near){near=far;mine=cell;to=v;}}
        bool gone=missing(mine);
        float edge=9.;
        for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 cell=mine+vec2(i,j),v=corner(cell)-q;
          // Two missing pieces side by side leave one hole.
          if(dot(v-to,v-to)>1e-4&&!(gone&&missing(cell))){
            // Across a spoke a step is part of the way round, along it part of the way out.
            vec2 n=normalize(v-to);
            edge=min(edge,dot(.5*(to+v),n)/length(n*vec2(spokes/(6.2831853*max(r,.004)),rings*1.4427/(r+.035))));}}
        vec2 key=wrap(mine),h=toss(key+7.),k=toss(key+31.);
        float broken=step(out_(mine),reach.x*(.66+.5*toss(vec2(key.x,3.)).x));
        // Each piece sits at its own angle and shows the picture a little askew.
        vec3 c=picture(at+broken*(h-.5)*.05*scale);
        c*=1.+broken*(k.x-.5)*.85;
        c+=broken*.05*smoothstep(.62,1.,k.x);
        // Tiles of lamps go out round the blow.
        vec2 tile=floor(on/.082);float dark=step(toss(tile+13.).x,1.25-1.35*length((tile+.5)*.082-spot)/max(reach.y,1e-3));
        dark*=step(1e-3,reach.y);
        c*=1.-.93*dark;
        c=mix(c,stuck*level*.8,line*(1.-dark)*.9);
        // The glass is crushed to white where the blow landed.
        float crushed=broken*smoothstep(.055,.012,r)*step(1e-3,reach.x);
        c=mix(c,vec3(.5,.55,.6)*(.55+.6*toss(floor(on/.006)).x),crushed*.75);
        // Whole pieces are missing, down to the boards and cables behind.
        if(gone){vec2 grid=abs(fract(on/.041)-.5);
          c=vec3(.016,.02,.026)+vec3(.012,.03,.022)*smoothstep(.4,.46,max(grid.x,grid.y))
            +vec3(.2,.13,.05)*step(.9,toss(floor(on/.0205)).x)*step(.6,toss(floor(on/.0205)).y);
          c*=.35+.65*smoothstep(0.,.03,edge);}
        float wide=.0011+.0012*k.x;
        float crack=broken*(1.-smoothstep(wide,wide+max(px,.0009),edge))*min(1.,3.4*wide/px);
        float rim=broken*(1.-smoothstep(wide+.0015,wide+.0045+px,edge))*min(1.,.009/px);
        c=mix(c,vec3(.7,.76,.82)*(.45+.55*k.y),rim*(gone?.75:.42));
        if(!gone)c=mix(c,vec3(.012,.014,.02),crack);
        if(broken+line+dark<=.02)discard;
        gl_FragColor=vec4(c,.5);}`,
  });
  material.userData.selfLit = true;
  return material;
}

// A second face over a flat stretch of screen. `u` runs along the board and `v` up
// it, in metres, and `uv` are the picture's own corners there.
function pane(width, height, uv, metres, material, name) {
  const geometry = new T.PlaneGeometry(width, height);
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv.flat(), 2));
  geometry.setAttribute("metres", new T.Float32BufferAttribute(metres.flat(), 2));
  geometry.setDrawRange(0, 0);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}
// The corners of a plane in the order three.js has them.
const corners = [
  [0, 1],
  [1, 1],
  [0, 0],
  [1, 0],
];

// The bits that come off: small tiles with a dark back, thrown out from the board and
// left where they stop.
function rubble(parent, name) {
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshPhongMaterial({ color: 0xffffff, shininess: 60, specular: 0x445566 }),
    pieces,
  );
  mesh.name = name;
  mesh.count = 0;
  mesh.frustumCulled = false;
  for (let i = 0; i < pieces; i++) mesh.setColorAt(i, new T.Color(i % 3 ? 0x141a24 : 0x5b6b80));
  parent.add(mesh);
  const at = new T.Object3D();
  const lay = (since, { x, y, z }, out, floor, seed, most) => {
    mesh.count = since == null ? 0 : most;
    for (let i = 0; i < mesh.count; i++) {
      const r = (n) => chance(seed + 17 * i, n);
      const side = i % 2 ? 1 : -1;
      const along = side * (0.1 + 0.38 * r(1)),
        up = 0.5 * (r(2) - 0.5);
      const go = 0.35 + 1.5 * r(3) ** 2,
        lift = 0.2 + 1.7 * r(4),
        drift = side * 0.7 * r(5);
      const size = 0.018 + 0.045 * r(6) ** 2,
        thick = 0.007;
      const high = y + up - floor - thick / 2;
      const down = (lift + Math.sqrt(lift * lift + 2 * 9.81 * high)) / 9.81;
      const t = Math.min(since, down),
        slid = 0.09 * (1 - (1 - Math.max(0, Math.min(1, (since - down) / 0.4))) ** 2);
      const e = 0.03 + go * (t + slid),
        a = along + drift * (t + slid);
      at.position.set(
        x + Math.cos(out) * e + Math.sin(out) * a,
        Math.max(floor + thick / 2, y + up + lift * t - 4.905 * t * t),
        z - Math.sin(out) * e + Math.cos(out) * a,
      );
      const tumble = 1 - Math.min(1, t / down);
      at.rotation.set(9 * tumble * (r(7) - 0.5), 6.28 * r(8) + 5 * tumble, 9 * tumble * (r(9) - 0.5));
      at.scale.set(size, thick, size * (0.5 + 0.8 * r(10)));
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return Object.assign(lay, { mesh });
}

// A few small sparks as a section gives out. Each is a point that falls and dies
// down, at its own moment, and there are none when motion is reduced.
function shower(parent) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * sparks), 3));
  geometry.setAttribute("heat", new T.BufferAttribute(new Float32Array(sparks), 1));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader: `attribute float heat;varying float h;void main(){h=heat;
      vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(14./-p.z,1.5,5.);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying float h;void main(){if(h<=0.)discard;float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(vec3(1.,.66,.3)*h*smoothstep(.5,.1,r),0.);}`,
  });
  const points = new T.Points(geometry, material);
  points.name = "Sparks";
  points.frustumCulled = false;
  points.visible = false;
  parent.add(points);
  const { position, heat } = geometry.attributes;
  return (since, { x, y, z }, out, floor, seed) => {
    points.visible = since != null && since < 1.3;
    if (!points.visible) return;
    for (let i = 0; i < sparks; i++) {
      const r = (n) => chance(seed + 31 * i, n);
      const t = since - 0.5 * r(1) ** 2,
        life = 0.3 + 0.5 * r(2);
      const go = 0.4 + 1.5 * r(3),
        along = 0.5 * (r(4) - 0.5) + 1.6 * (r(5) - 0.5) * Math.max(0, t);
      const e = 0.03 + go * Math.max(0, t);
      position.setXYZ(
        i,
        x + Math.cos(out) * e + Math.sin(out) * along,
        Math.max(floor, y + 0.3 * (r(6) - 0.5) + (0.3 + 1.6 * r(7)) * t - 4.905 * t * t),
        z - Math.sin(out) * e + Math.cos(out) * along,
      );
      heat.setX(i, t > 0 && t < life ? 0.85 * (1 - t / life) : 0);
    }
    position.needsUpdate = heat.needsUpdate = true;
  };
}

// The boards this show has. `faces` are the lit panels of the barricade in the hall's
// axes, and the hall stands turned by `turn` from the ring. `sides` says what each side
// of the ring is (ring-parts.mjs), for a ring that isn't the same all round, and `postFaces` the posts. `posts` are the groups the
// post screens are in, so that their cracks fade with them.
export function breakage({
  hall,
  platform,
  display,
  faces = [],
  apron = false,
  sides = null,
  sideDisplay,
  posts = null,
  postFaces = null,
  turn,
}) {
  const boards = new Map();
  const add = (kind, side, meshes, material, spot, away, floor) => {
    const { x, z } = spots[kind](side);
    boards.set(kind + ":" + side, {
      kind,
      meshes,
      material,
      place: { ...spots[kind](side) },
      out: Math.atan2(-z, x) + (away ? 0 : Math.PI),
      floor,
      spot,
      litter: rubble(platform, "Broken " + kind),
    });
  };
  const picture = (shape, size) => display(shape, size).uniforms.map.value;

  if (faces.length) {
    const map = picture("ribbon", [1, 1]);
    for (const side of [0, 1]) {
      const { x, z, y } = spots.barricade(side);
      const px = x * Math.cos(-turn) + z * Math.sin(-turn),
        pz = z * Math.cos(-turn) - x * Math.sin(-turn);
      const { height } = faces[0];
      const material = shattered(map, {
        level: 0.72,
        pitch: 0.014,
        scale: [1 / (16 * height), 1 / height],
      });
      // The panel nearest the blow, and where on it.
      let best = null;
      for (const face of faces) {
        const along = (px - face.x) * Math.cos(face.angle) - (pz - face.z) * Math.sin(face.angle);
        const u = Math.max(-face.width / 2, Math.min(face.width / 2, along));
        const far = Math.hypot(
          px - face.x - Math.cos(face.angle) * u,
          pz - face.z + Math.sin(face.angle) * u,
        );
        if (!best || far < best.far) best = { far, run: face.along + u + face.width / 2, y: face.y };
      }
      const wide = 1.5 * spread.barricade[1];
      const near = faces.filter(
        (face) =>
          face.along < best.run + wide &&
          face.along + face.width > best.run - wide &&
          Math.hypot(face.x - px, face.z - pz) < wide + 2,
      );
      const meshes = near.map((face) => {
        const m = corners.map(([u, v]) => [face.along + u * face.width, v * height]);
        const mesh = pane(
          face.width,
          height,
          m.map(([u, v]) => [u / (16 * height), v / height]),
          m,
          material,
          "Cracked barricade",
        );
        mesh.position.set(
          face.x + 0.004 * Math.sin(face.angle),
          face.y,
          face.z + 0.004 * Math.cos(face.angle),
        );
        mesh.rotation.y = face.angle;
        hall.add(mesh);
        return mesh;
      });
      add("barricade", side, meshes, material, [best.run, y - best.y + height / 2], false, floorLevel);
    }
  }

  if (apron) {
    const { width, drop } = skirt;
    for (const side of [0, 1]) {
      const own = sides?.[side ? 3 : 0];
      // Cloth doesn't crack.
      if (own?.face === "cloth") continue;
      const { map, run } = (
        !own || own.face === "programme" ? display("apron", [width, drop]) : sideDisplay(own, [width, drop])
      ).uniforms;
      const { x, z, y } = spots.apron(side);
      const a = side ? -Math.PI / 4 : Math.PI / 4;
      const material = shattered(map.value, { level: 0.86, pitch: 0.012, scale: [1 / width, 1 / drop], run });
      const mesh = pane(
        width,
        drop,
        corners,
        corners.map(([u, v]) => [u * width, v * drop]),
        material,
        "Cracked apron",
      );
      const out = skirt.offset + 0.007;
      mesh.position.set(Math.sin(a) * out, skirt.top - drop / 2, Math.cos(a) * out);
      mesh.rotation.y = a;
      platform.add(mesh);
      const along = x * Math.cos(a) - z * Math.sin(a);
      add("apron", side, [mesh], material, [along + width / 2, y - skirt.top + drop], true, ground.mat);
    }
  }

  if (posts) {
    const { wide, floor } = postScreen;
    const size = [10 * wide, wide];
    for (const side of [0, 1]) {
      const post = posts[side ? 3 : 1],
        own = postFaces?.[side ? 3 : 1];
      // Padding doesn't crack.
      if (own?.face === "cloth") continue;
      const { map, run } = (
        !own || own.face === "programme" ? display("post", size) : sideDisplay(own, size, 0.01, "post")
      ).uniforms;
      const material = shattered(map.value, {
        level: 0.86,
        pitch: 0.01,
        scale: [1 / (10 * wide), 1 / wide],
        run,
      });
      const meshes = [];
      // One pattern goes round all three faces, laid out flat from the front one.
      post.updateMatrix();
      for (const screen of post.children.filter(({ name }) => name === "Electronic post screen")) {
        const { width, height } = screen.geometry.parameters;
        const round = Math.sin(screen.rotation.y) * (wide / 2 + width / 2);
        const uv = screen.geometry.attributes.uv;
        const mesh = pane(
          width,
          height,
          corners.map((_, i) => [uv.getX(i), uv.getY(i)]),
          corners.map(([u, v]) => [round + (u - 0.5) * width, v * height]),
          material,
          "Cracked post",
        );
        mesh.position.copy(screen.position);
        mesh.position.x += Math.sin(screen.rotation.y) * 0.003;
        mesh.position.z += Math.cos(screen.rotation.y) * 0.003;
        mesh.rotation.y = screen.rotation.y;
        meshes.push(mesh);
      }
      post.add(...meshes);
      add("post", side, meshes, material, [0, spots.post(side).y - floor], true, ground.mat);
    }
  }
  const shine = boards.size ? shower(platform) : null;

  return {
    boards,
    // Put the marks up, as RingsideBreaks.night(…).at(…) lists them.
    show(marks = [], motion = true) {
      let sparking = null;
      for (const [id, board] of boards) {
        const mark = marks.find((one) => one.id === id);
        for (const { geometry } of board.meshes) geometry.setDrawRange(0, mark ? 6 : 0);
        if (!mark) {
          board.material.uniforms.reach.value.set(0, 0, 0);
          board.litter(null, board.place);
          continue;
        }
        // From nothing to cracked to broken, each step from when it happened.
        // One hard blow can do both at once.
        const [first, second] = [1, 2].map((stage) => {
          if (mark.stage < stage) return 0;
          const now = mark.was < stage && mark.marks.find((one) => one.stage >= stage);
          return now && motion ? ease(now.since / run) : 1;
        });
        const [small, large] = spread[board.kind];
        const wild = 0.9 + 0.2 * chance(mark.seed, 3);
        board.material.uniforms.reach.value.set(
          wild * mix(small * first, large, second),
          wild * mix(dead[0] * first, dead[1], second) * (large / 0.86),
          wild * 0.21 * second * (large / 0.86),
        );
        const { uniforms } = board.material;
        uniforms.spot.value.set(
          board.spot[0] + (board.kind === "post" ? 0 : 0.24 * (chance(mark.seed, 1) - 0.5)),
          board.spot[1] + (board.kind === "post" ? 0.5 : 0.12) * (chance(mark.seed, 2) - 0.5),
        );
        uniforms.seed.value = mark.seed % 61;
        const last = mark.marks.at(-1);
        const since = last && (motion ? last.since : rest + 1);
        board.litter(since, board.place, board.out, board.floor, mark.seed, mark.stage > 1 ? pieces : 5);
        if (last?.stage > 1 && motion && last.since < 1.3) sparking = [last.since, board, mark.seed];
      }
      if (sparking) shine(sparking[0], sparking[1].place, sparking[1].out, sparking[1].floor, sparking[2]);
      else shine?.(null, { x: 0, y: 0, z: 0 });
    },
  };
}
