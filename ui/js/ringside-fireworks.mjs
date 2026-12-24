// The fireworks that open a show in the 3D arena, and the cameras on them.
// What is fired and how each spark flies comes from show-pyro.mjs. Every spark
// is placed by the graphics card from the time alone, so the whole display is
// one draw call and a seek shows the same sparks as playback.
import * as T from "../vendor/three/three.module.min.js";
import { ramp, wayHeight } from "./ringside-footwork.mjs";
import { clearance } from "./hall-plan.mjs";
import { displaySize, glows, pyroGlow, pyroPlan, sparks } from "./show-pyro.mjs";
import { shotAt } from "./show-opening.mjs";

const smooth = (x, a, b) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// Where things can be fired from in this hall, measured down its middle line
// with the ring at the centre.
export function firingPoints(room, screenTop) {
  const deck = ramp.top + room.rise,
    edge = ramp.edge - room.run;
  const r = 3.54 * Math.SQRT1_2;
  return {
    deck,
    front: edge - 0.4,
    half: room.stageWidth / 2,
    back: edge - 1.9,
    top: screenTop + room.rise,
    roof: room.outdoors ? 90 : room.roof,
    ramp: wayHeight(room),
    end: room.rampEnd,
    posts: [
      [r, 1.5, r],
      [r, 1.5, -r],
      [-r, 1.5, r],
      [-r, 1.5, -r],
    ],
  };
}

const streak = 0.06;
function sparkMesh(list) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const put = (name, size, of) =>
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  put("origin", 3, (one) => one.origin);
  put("speed", 3, (one) => one.speed);
  put("burn", 4, (one) => [one.at, one.life, one.drag, one.fall]);
  put("tone", 4, (one) => [...one.tone, one.wide]);
  geometry.instanceCount = list.length;
  // A streak is a ribbon turned to the camera, white hot along the middle. Like
  // the entrance pyro it lowers the picture's spare alpha, which tells the
  // display pass that it makes its own light.
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 origin,speed;attribute vec4 burn,tone;uniform float time;
      varying vec3 c;varying vec2 q;
      vec3 flight(float age){float e=(1.-exp(-burn.z*age))/burn.z;
        return origin+speed*e-vec3(0.,burn.w*(age-e)/burn.z,0.);}
      void main(){
        float age=time-burn.x,u=age/burn.y;
        if(u<=0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        c=tone.rgb*smoothstep(0.,.05,u)*(1.-u*u*u)*(1.-.35*u);q=position.xy;
        vec3 a=(modelViewMatrix*vec4(flight(max(0.,age-${streak.toFixed(3)})),1.)).xyz;
        vec3 b=(modelViewMatrix*vec4(flight(age),1.)).xyz;
        vec2 run=b.xy-a.xy;float far=length(run);vec2 along=far>1e-4?run/far:vec2(0.,1.);
        float w=max(tone.w,.0021*-b.z);
        vec3 eye=mix(a,b,q.y);
        eye.xy+=vec2(-along.y,along.x)*q.x*w*(.35+.65*q.y)+along*(q.y*2.-1.)*w;
        gl_Position=projectionMatrix*vec4(eye,1.);}`,
    fragmentShader: `varying vec3 c;varying vec2 q;void main(){
      float body=1.-q.x*q.x,heat=body*body*q.y,most=max(c.r,max(c.g,c.b));
      float a=body*(.15+.85*q.y);
      gl_FragColor=vec4((c*(.9+.6*heat)+vec3(.38*heat*heat)*most)*a,.6*a*most);}`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = "Opening fireworks";
  mesh.visible = false;
  return mesh;
}

// The soft light round them, on cards that stand up and face the camera. It only
// adds to the picture, and marks itself as its own light in the same way.
function glowMesh(list) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const put = (name, size, of) =>
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  put("place", 4, (one) => [one.x, one.y, one.z, one.shape]);
  put("burn", 4, (one) => [one.at, one.stay, one.w, one.h]);
  put("tone", 3, (one) => one.tone);
  geometry.instanceCount = list.length;
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 place,burn;attribute vec3 tone;uniform float time;
      varying vec3 c;varying vec2 q;varying float shape;
      void main(){
        float s=time-burn.x,lit=smoothstep(0.,.5,s)*(1.-smoothstep(burn.y+.1,burn.y+1.3,s));
        if(lit<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        c=tone*lit;q=vec2(position.x*2.,position.y);shape=place.w;
        // A fountain climbs to its height. The curtain hangs from its top.
        vec2 at=position.xy*burn.zw;
        if(shape<.5)at.y*=smoothstep(-.1,.6,s);
        else if(shape<1.5)at.y=(position.y-1.)*burn.w*smoothstep(-.1,.8,s);
        else at.y=(position.y-.5)*burn.w;
        vec4 eye=modelViewMatrix*vec4(place.xyz+(shape>.5&&shape<1.5?vec3(at,0.):vec3(0.,shape<.5?at.y:0.,0.)),1.);
        if(shape<.5)eye.x+=at.x;else if(shape>1.5)eye.xy+=at;
        gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `varying vec3 c;varying vec2 q;varying float shape;
      void main(){
        float a;
        if(shape<.5){float across=max(0.,1.-abs(q.x)/(.35+.65*q.y));
          a=across*across*(.75-.55*q.y)*smoothstep(0.,.03,q.y)*(1.-smoothstep(.55,1.,q.y))*1.3;}
        else if(shape<1.5)a=.42*q.y*q.y*(1.-smoothstep(.86,1.,abs(q.x)));
        else{float r=length(vec2(q.x,q.y*2.-1.));a=.42*pow(max(0.,1.-r),2.);}
        gl_FragColor=vec4(c*a,.5*a);}`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = "Opening fireworks glow";
  mesh.visible = false;
  return mesh;
}

// `arena` is the show's set-up, which says what display it has paid for.
export function fireworks(hall, room, screenTop, colour, arena) {
  const size = displaySize({ venueTier: room.tier, arena });
  const plan = pyroPlan(size, firingPoints(room, screenTop), colour);
  const list = sparks(plan);
  const parts = list.length ? [glowMesh(glows(plan)), sparkMesh(list)] : [];
  if (parts.length) hall.add(...parts);
  return {
    size,
    plan,
    count: list.length,
    // Show the sparks `s` seconds in. Returns how much of the hall they light.
    fire(s) {
      for (const part of parts) {
        part.visible = true;
        part.material.uniforms.time.value = s;
      }
      return pyroGlow(plan, s);
    },
    hide() {
      for (const part of parts) part.visible = false;
    },
  };
}

// The cameras: in over the crowd from the back of the building, the stage from
// the ramp, the ring with the stage behind it, and out over the crowd again for
// the finale. `light` is how much further the lens is opened for a shot that
// takes in the far stands.
export function openingView(room, screenTop, size, s, motion = true) {
  const { shot, since, length } = shotAt(size, s);
  const u = motion ? smooth(since, -0.15 * length, 1.1 * length) : 0.75;
  const { last, roof, rows, run, rise, outdoors } = room;
  const deck = ramp.top + rise,
    edge = ramp.edge - run,
    top = screenTop + rise;
  const mix = (a, b) => a + (b - a) * u;
  const finale = size > 2 && shot === 3;
  // Over the lighting truss in the open air, with the sky in the picture.
  if (outdoors && shot === 0)
    return { from: [mix(8, 3), mix(15.5, 13.8), mix(37, 21)], aim: [0, 13, -36], lens: 56, light: 1.3 };
  if (outdoors && finale)
    return { from: [mix(-2, -4.5), mix(13.4, 15.6), mix(16, 29)], aim: [0, 15, -36], lens: 58, light: 1.3 };
  // Low behind the ring, between its posts and under the truss.
  if (finale)
    return {
      // Rows close to the ring rise sooner behind it.
      from: [mix(-0.7, -2.3), mix(2.8, 4.3 + 0.6 * Math.max(0, -room.out)), mix(8.2, 12.4)],
      aim: [0, 4.5, -15],
      lens: 58,
      light: 1.2,
    };
  if (shot === 0) {
    const far = last.radius - 1,
      high = Math.min(last.y + 2.9, roof - 2.2);
    // A tall hall is taken from above its truss all the way in.
    const over = high > 10;
    const near = Math.min(far - 1.6, over ? 25 : 17);
    // The way in is straight, and passes over everyone's raised hands and signs.
    let low = Math.min(high, over ? 10.6 : 7);
    for (const { rows } of room.stands)
      for (const { distance, y } of rows) {
        const along = (far - distance + 0.8) / (far - near);
        if (along > 0.05 && distance > near - 1)
          low = Math.max(low, high - (high - y - 2.9) / Math.min(1, along));
      }
    const y = mix(high, low);
    return {
      from: [mix(3.6, 1.8), y, mix(far, near)],
      aim: [0, Math.min(5.2, y - 0.4), -15],
      lens: 50,
      light: rows > 20 ? 1.7 - 0.2 * u : 1.25,
    };
  }
  // From over the ramp, in front of the ring, with the whole of the stage in.
  if (shot === 1) {
    const z = outdoors ? edge + 15 : Math.min(-3.7, edge + 6.4 + 0.42 * room.stageWidth);
    return {
      from: [mix(1.5, 0.7), wayHeight(room)(z) + 2.4, z - 0.9 * u],
      aim: [0, deck + (top - deck) * (outdoors ? 1.25 : 0.56), edge - 2.5],
      lens: outdoors ? 66 : 62,
      light: 1.1,
    };
  }
  // Low at ringside, across the ring to the stage. A round barricade, or one
  // close to the ring, cuts the corner, so the camera stands further in.
  let inside = 1;
  while (inside > 0.7 && clearance(room.shape, room.wall, 4.3 * inside, 5.6 * inside) > -0.55) inside -= 0.01;
  return {
    from: [mix(4.3, 3.7) * inside, mix(0.6, 0.85), mix(5.6, 5) * inside],
    aim: [-1.1, outdoors ? 4.8 : 2.9, -9],
    lens: 60,
    light: 1.2,
  };
}
