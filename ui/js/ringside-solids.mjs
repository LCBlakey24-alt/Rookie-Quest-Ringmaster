// Solid pieces for the stage: boxes, columns, beams, arches and cut-out shapes
// gathered into one mesh, with a finish drawn on them (stone, planks, steel,
// windows, cloth) and the light of the stage falling across them. Measurements
// are in metres in the stage's own axes, with the ring towards +Z.
import * as T from "../vendor/three/three.module.min.js";

export const finishes = [
  "plain",
  "stone",
  "planks",
  "steel",
  "rust",
  "windows",
  "cloth",
  "screen",
  "tube",
  "crystal",
  "brick",
  "bulbs",
  // A wall of screens behind the scenery, with the show's own artwork on it.
  "backing",
];

export const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((n) => n / 255);
// The same spread of tones every time, so stones and planks are not all alike.
const spread = (i) => (i * 0.61803) % 1;

// Added to a piece's finish when it is built of screens.
const screened = 32;
// Lights stay lights, whatever they are fixed to.
const lights = new Set(["tube", "bulbs"]);

const vertexShader = `
attribute vec3 tone;
attribute vec4 kind;
uniform mat4 local;
varying vec3 paint, facing, turned, at, look;
varying vec2 m;
varying vec4 k;
varying float deep;
void main(){
  paint=tone; k=kind; m=uv;
  mat4 inStage=local, inHall=modelMatrix;
  #ifdef USE_INSTANCING
  inStage=inStage*instanceMatrix; inHall=inHall*instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
  paint*=instanceColor;
  #endif
  vec4 here=inStage*vec4(position,1.);
  at=here.xyz;
  facing=mat3(inStage)*normal;
  vec4 w=inHall*vec4(position,1.);
  turned=mat3(inHall)*normal;
  look=cameraPosition-w.xyz;
  vec4 eye=viewMatrix*w;
  deep=-eye.z;
  gl_Position=projectionMatrix*eye;
}`;

// The designs on the screens are the same as on the wall of light in the
// doorway, spread over the whole stage as one picture.
export const artwork = `
float wave(float x){ return .5+.5*sin(x); }
// Every design is soft and broad, so none of them reads as stripes.
float art(vec2 p){
  float x=abs(p.x), y=p.y;
  if(design<.5){ // Arches, one inside the other
    float r=length(vec2(x,max(0.,y-1.35)*.82))+.12*(1.35-min(y,1.35));
    return pow(wave(4.4*r-.5*time),1.6)*smoothstep(.1,1.1,r);
  }
  if(design<1.5){ // Shafts fanning up from the floor
    float a=atan(p.x,y+.75);
    return (.65*pow(wave(10.*a+.25*time),2.5)+.35*pow(wave(17.*a-.18*time+1.),3.))*exp(-.22*y)*1.25;
  }
  if(design<2.5){ // Columns rising to different heights
    float col=floor(p.x/.3+.5), inside=smoothstep(.5,.34,abs(p.x/.3-col));
    float top=1.5+.55*sin(col*1.9)+.5*sin(col*.83+.45*time)+.22*x*x;
    return (.35+.65*inside)*(.25+.75*smoothstep(top+.35,top-1.5,y));
  }
  if(design<3.5){ // Square frames, one inside the other
    float v=max(x,abs(y-1.4)*.8);
    return pow(wave(5.2*v-.55*time),1.8);
  }
  if(design<4.5){ // Smoke
    vec2 q=p*1.15+vec2(.12*time,-.16*time);
    float n=sin(q.x+1.3*sin(q.y*1.4+.5))+.6*sin(2.1*q.x-1.2*q.y+1.6*sin(q.y-.6*q.x));
    return smoothstep(-1.1,1.5,n);
  }
  // Diamond lattice
  vec2 q=abs(fract(vec2(p.x+y,p.x-y)/.9+vec2(-.04*time,.04*time))-.5);
  float line=max(smoothstep(.36,.5,q.x),smoothstep(.36,.5,q.y));
  return .2+.8*line*(.45+.55*wave(1.7*y-.5*time));
}`;

// Drawn with alpha at a half, the feed's mark for a surface with its own light:
// the light worked out here already allows for the house lights being down.
const fragmentShader = `
uniform vec3 tint, other, rest, air;
uniform float wash, time, design, haze, fold;
#ifdef SCREENS
uniform sampler2D film, home;
uniform vec4 span;
uniform float taken;
#endif
varying vec3 paint, facing, turned, at, look;
varying vec2 m;
varying vec4 k;
varying float deep;
${artwork}
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float mottle(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
// A joint \`wide\` metres across round every cell, no thinner than a pixel.
float joint(vec2 cell, vec2 size, float wide, float px){
  vec2 near=(.5-abs(fract(cell)-.5))*size;
  float w=max(wide,px*.7);
  return (1.-smoothstep(w*.4,w,min(near.x,near.y)))*min(1.,wide/w);
}
void main(){
  float finish=floor(k.x+.5), glow=k.y, own=k.z, seed=k.w;
  #ifdef SCREENS
  float panel=step(${screened - 0.5},finish);
  finish-=${screened}.*panel;
  #endif
  // A show with a second colour has it at both ends of the stage.
  vec3 tone=mix(tint,other,smoothstep(3.,5.6,abs(at.x)));
  vec3 c=paint;
  vec3 n=normalize(facing), v=normalize(look), w=normalize(turned);
  float px=max(fwidth(m.x),fwidth(m.y));
  float square=abs(dot(w,v));
  float shine=0.;
  if(finish==1.||finish==10.){ // Stone blocks, or bricks
    vec2 size=finish==1.?vec2(.64,.32):vec2(.24,.08);
    vec2 cell=m/size; cell.x+=.5*mod(floor(cell.y),2.);
    float keep=1.-smoothstep(.3,.9,px/size.y);
    c*=mix(1.,.76+.42*hash(floor(cell)+seed*17.),keep);
    c*=.84+.3*mottle(m*2.3+seed*9.);
    c*=1.-.5*joint(cell,size,finish==1.?.018:.01,px)*keep;
  }else if(finish==2.){ // Planks along the piece
    vec2 size=vec2(.21,2.6);
    vec2 cell=m/size; cell.y+=hash(vec2(floor(cell.x),seed));
    float keep=1.-smoothstep(.3,.9,px/size.x);
    c*=mix(1.,.74+.46*hash(floor(cell)+seed*13.),keep);
    c*=1.+.16*(mottle(vec2(m.x*46.,m.y*2.2)+seed)-.5)*(1.-smoothstep(.01,.04,px));
    c*=1.-.6*joint(cell,size,.012,px)*keep;
  }else if(finish==3.){ // Plate steel in panels
    vec2 size=vec2(.9,.9);
    float keep=1.-smoothstep(.2,.7,px/size.x);
    c*=.9+.2*mottle(vec2(m.x*1.3,m.y*7.)+seed*5.);
    c*=1.-.45*joint(m/size,size,.014,px)*keep;
    shine=.5;
  }else if(finish==4.){ // Rust over old paint, in corrugations
    float r=mottle(m*2.1+seed*11.)*.6+mottle(m*6.3+seed*3.)*.4;
    c=mix(c,vec3(.42,.2,.09),smoothstep(.38,.7,r));
    c*=.82+.3*sin(m.x*41.)*(1.-smoothstep(.02,.07,px));
  }else if(finish==5.){ // A building at night, some rooms lit
    vec2 size=vec2(.34,.42);
    vec2 cell=m/size, f=abs(fract(cell)-.5);
    float pane=smoothstep(.33,.29,f.x)*smoothstep(.31,.27,f.y);
    float on=hash(floor(cell)+floor(seed*97.));
    float keep=1.-smoothstep(.35,1.,px/size.x);
    float lit=step(.52,on)*mix(.3,pane,keep);
    vec3 lamp=on>.86?vec3(.62,.8,1.):on>.68?vec3(1.,.66,.32):vec3(1.,.83,.55);
    c=mix(c*(1.-.35*pane*keep),lamp*(.45+.5*hash(floor(cell)+3.1)),lit);
    glow=max(glow,lit*.92);
  }else if(finish==6.){ // Cloth in two stripes, hanging in folds
    float stripe=smoothstep(-.06,.06,sin(m.x*3.14159/max(fold,.05)));
    c=mix(c,vec3(.93,.9,.83),own>0.?stripe*own:0.);
    own=0.;
    c*=.72+.34*sin(m.x*9.+1.3*sin(m.x*3.1+seed*6.)+.4*sin(m.y*.9));
  }else if(finish==7.){ // Screens
    vec2 lamp=(floor(m/.03)+.5)*.03;
    float close=1.-smoothstep(.2,.55,px/.03);
    float picture=art(vec2(at.x,at.y)*.62);
    vec3 hue=mix(c,tone,wash);
    c=hue*(.16+.72*picture)*(.5+.5*wash)+.12*hue*hue*picture;
    #ifdef SCREENS
    // Scenery made of screens keeps its colours up between entrances too.
    c=mix(c,hue*(.52+.85*picture)+.12*hue*hue*picture,panel);
    #endif
    c*=mix(1.,.7+.55*smoothstep(.6,.25,length((m-lamp)/.03)),close);
    c*=1.-.35*joint(m/.5,vec2(.5),.006,px)*(1.-smoothstep(.03,.12,px));
    glow=1.; own=0.;
  }else if(finish==8.){ // Light tubes, white along the middle
    vec3 hue=mix(c,mix(c,tone,wash),own);
    c=hue*(.5+.5*square)+vec3(.55)*pow(square,5.);
    // A slow change of its own: 2 breathes, 3 and 4 run along it, 5 passes from
    // one tube to the next across the stage.
    if(k.y>1.5){
      float s=k.y<2.5?.85*time+6.2832*seed:k.y<4.5?2.4*(k.y<3.5?m.y:m.x)-1.25*time+6.2832*seed:1.1*abs(at.x)+.5*at.y-1.05*time;
      c*=.22+.78*smoothstep(0.,1.,.5+.5*sin(s));
    }
    c*=.52+.48*wash;
    glow=1.; own=0.;
  }else if(finish==9.){ // Crystal: bright edges, light inside
    vec3 hue=mix(c,mix(c,tone,.85*wash),own);
    float edge=pow(1.-square,2.2);
    float facet=.55+.45*dot(n,normalize(vec3(.35*sign(at.x+.01),.5,.8)));
    c=hue*(.2+.5*facet+.35*mottle(m*1.2+seed*7.))*(.55+.45*wash)+(hue*.5+.4)*edge*(.5+.5*wash);
    glow=.92; own=0.;
  }else if(finish==11.){ // Rows of small bulbs
    vec2 cell=m/.16, q=fract(cell)-.5;
    float on=smoothstep(.34,.2,length(q)), keep=1.-smoothstep(.35,1.,px/.16);
    float run=.82+.18*sin(6.2832*(floor(cell.x)+floor(cell.y))/9.-.7*time);
    c=mix(c*.6,mix(c,vec3(1.,.93,.78),.55)*run,mix(.33,on,keep));
    glow=max(glow,mix(.33,on,keep));
  }else{
    // Wear in the paint, which light from inside washes out.
    c*=mix(.93+.14*mottle(m*3.+seed*5.),1.,min(1.,glow*1.3));
  }
  // Light from the lamps at the front of the stage, stronger low down, from the
  // house above, and along the edges from behind.
  float low=exp(-.17*max(0.,at.y));
  float foot=.5+.5*dot(n,normalize(vec3(0.,-.32,.95)));
  float pools=.8+.2*cos(at.x*1.7+.7);
  vec3 lamps=mix(rest*.62,tone*1.05+.1,wash);
  vec3 lit=rest*(.17+.3*max(n.z,0.)+.24*max(n.y,0.)+.06*abs(n.x));
  lit+=lamps*foot*foot*(.24+.6*low)*pools*(.62+.38*wash);
  lit+=mix(rest*.2,tone*.5,wash)*max(dot(n,normalize(vec3(sign(at.x+.001)*.45,.6,-.55))),0.);
  vec3 shown=c*lit;
  if(shine>0.) shown+=shine*lamps*.35*pow(max(dot(reflect(-v,w),normalize(vec3(0.,-.1,1.))),0.),6.);
  vec3 self=mix(c,mix(c,tone,wash),own)*(.6+.4*wash);
  if(finish>=5.&&finish!=6.&&finish!=10.) self=c;
  shown=mix(shown,self,clamp(glow,0.,1.));
  #ifdef SCREENS
  if(panel>.5){
    // The piece as a picture of itself, with a broad light drifting over it.
    float drift=.5+.5*sin(.62*at.x+.44*at.y-.55*time);
    vec3 picture=c*(.66+.4*drift)+.1*c*c;
    // During an entrance one picture covers every piece, each a window on it.
    // It opens out from the doorway.
    vec2 q=(at.xy-span.xy)/span.zw;
    float away=length(vec2((q.x-.5)*1.5,q.y-.16));
    float over=smoothstep(0.,.42,taken*1.42-away);
    vec3 theirs=texture2D(film,clamp(q,0.,1.)).rgb;
    // The wall behind stays darker than what stands in front of it.
    if(finish==12.) picture=texture2D(home,clamp(q,0.,1.)).rgb*(.42+.26*drift), theirs*=.42;
    picture=mix(picture,theirs,over);
    // Close to it breaks up into lamps, and into cabinets half a metre across.
    vec2 cell=m/.028;
    float dot2=dot(fract(cell)-.5,fract(cell)-.5);
    picture*=mix(1.1-1.05*dot2,1.,smoothstep(.22,.6,px/.028));
    picture*=1.-.3*joint(m/.5,vec2(.5),.008,px)*(1.-smoothstep(.04,.14,px));
    // The sides and the top are plain black casing.
    shown=mix(vec3(.022,.026,.036)+.05*lamps*foot*foot,picture,smoothstep(.12,.34,n.z));
    glow=1.;
  }
  #endif
  float thick=1.-exp(-haze*haze*deep*deep*mix(1.,.3,clamp(glow,0.,1.)));
  shown=mix(shown,air,thick);
  gl_FragColor=vec4(min(shown,vec3(.97)),.5);
}`;

// The light on every solid piece of a stage. `look` is the room's.
export function stageLight(scene, look) {
  const lamp = new T.Color(...look.lamp).lerp(new T.Color(1, 1, 1), 0.5);
  const air = new T.Color(look.air[1]).convertLinearToSRGB();
  return {
    tint: { value: new T.Color(...look.lamp) },
    other: { value: new T.Color(...look.lamp) },
    rest: { value: lamp },
    air: { value: air },
    haze: { value: 0.62 * (scene.fog?.density ?? 0.02) },
    wash: { value: 0 },
    time: { value: 0 },
    design: { value: 0 },
    // For scenery built of screens: the show's own artwork, the picture that
    // takes it all over, where they lie on the stage, and how far the second has
    // come.
    home: { value: null },
    film: { value: null },
    span: { value: new T.Vector4(-9, 0, 18, 10) },
    taken: { value: 0 },
  };
}

// The one material of everything on a stage. A piece that turns carries its own
// place in `local`, so the light stays put.
export function stageMaterial(light, local, fold = 0.4, screens = false) {
  const material = new T.ShaderMaterial({
    uniforms: { ...light, local: { value: local }, fold: { value: fold } },
    defines: screens ? { SCREENS: 1 } : {},
    vertexShader,
    fragmentShader,
  });
  material.userData.selfLit = true;
  return material;
}

// `flare` puts a lamp's halo in the hall, given in the piece's own axes.
// `screens` says which pieces are built of screens instead of being painted:
// a test of the middle of the piece, in the piece's own axes. One marked `real`
// never is.
export function solids(light, flare = () => {}, screens = null) {
  const position = [],
    normal = [],
    uv = [],
    tone = [],
    kind = [],
    index = [];
  const frames = [new T.Matrix4()];
  const at = new T.Matrix4(),
    turn = new T.Euler(),
    q = new T.Quaternion(),
    p = new T.Vector3(),
    n = new T.Vector3(),
    one = new T.Vector3(1, 1, 1);
  let piece = 0,
    fold = 0.4,
    lit = false;
  const twist = new T.Matrix3();

  // Add faces given in the piece's own axes. `m` is the finish's place, in metres.
  function put(faces, matrix, colour, { finish = "plain", glow = 0, tinted = 0, seed, real = false } = {}) {
    const full = frames.at(-1).clone().multiply(matrix);
    twist.getNormalMatrix(full);
    const [r, g, b] = rgb(colour);
    let which = finishes.indexOf(finish);
    if (which < 0) throw Error("No finish called " + finish);
    if (screens && !real && !lights.has(finish) && screens(p.setFromMatrixPosition(full))) {
      which += screened;
      lit = true;
    }
    const grain = seed ?? spread(++piece);
    for (const { points, normals, places, triangles } of faces) {
      const from = position.length / 3;
      points.forEach((point, i) => {
        p.set(...point).applyMatrix4(full);
        n.set(...(normals.length === 1 ? normals[0] : normals[i]))
          .applyMatrix3(twist)
          .normalize();
        position.push(p.x, p.y, p.z);
        normal.push(n.x, n.y, n.z);
        uv.push(...places[i]);
        tone.push(r, g, b);
        kind.push(which, glow, tinted, grain);
      });
      for (const t of triangles) index.push(from + t);
    }
  }
  const place = (x, y, z, { yaw = 0, pitch = 0, roll = 0 } = {}) =>
    at.compose(p.set(x, y, z), q.setFromEuler(turn.set(pitch, yaw, roll, "YXZ")), one).clone();
  const quad = [0, 1, 2, 0, 2, 3];

  function block(w, h, d) {
    const [x, y, z] = [w / 2, h / 2, d / 2];
    const face = (normals, points, a, b) => ({
      points,
      normals: [normals],
      places: [
        [-a / 2, -b / 2],
        [a / 2, -b / 2],
        [a / 2, b / 2],
        [-a / 2, b / 2],
      ],
      triangles: quad,
    });
    return [
      face(
        [0, 0, 1],
        [
          [-x, -y, z],
          [x, -y, z],
          [x, y, z],
          [-x, y, z],
        ],
        w,
        h,
      ),
      face(
        [0, 0, -1],
        [
          [x, -y, -z],
          [-x, -y, -z],
          [-x, y, -z],
          [x, y, -z],
        ],
        w,
        h,
      ),
      face(
        [1, 0, 0],
        [
          [x, -y, z],
          [x, -y, -z],
          [x, y, -z],
          [x, y, z],
        ],
        d,
        h,
      ),
      face(
        [-1, 0, 0],
        [
          [-x, -y, -z],
          [-x, -y, z],
          [-x, y, z],
          [-x, y, -z],
        ],
        d,
        h,
      ),
      face(
        [0, 1, 0],
        [
          [-x, y, z],
          [x, y, z],
          [x, y, -z],
          [-x, y, -z],
        ],
        w,
        d,
      ),
      face(
        [0, -1, 0],
        [
          [-x, -y, -z],
          [x, -y, -z],
          [x, -y, z],
          [-x, -y, z],
        ],
        w,
        d,
      ),
    ];
  }

  // Along Y, `r` at the foot and `top` at the head. `from` and `to` cut it.
  function round(r, h, { top = r, seg = 14, caps = true, from = 0, to = 2 * Math.PI } = {}) {
    const side = { points: [], normals: [], places: [], triangles: [] };
    const lean = (r - top) / h;
    for (let i = 0; i <= seg; i++) {
      const a = from + ((to - from) * i) / seg,
        s = Math.sin(a),
        c = Math.cos(a);
      for (const [end, y] of [
        [r, -h / 2],
        [top, h / 2],
      ]) {
        side.points.push([s * end, y, c * end]);
        side.normals.push([s, lean, c]);
        side.places.push([a * Math.max(r, top), y]);
      }
      if (i) side.triangles.push(2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i - 1);
    }
    const out = [side];
    if (caps)
      for (const [end, y, up] of [
        [top, h / 2, 1],
        [r, -h / 2, -1],
      ]) {
        if (end < 1e-3) continue;
        const cap = { points: [[0, y, 0]], normals: [[0, up, 0]], places: [[0, 0]], triangles: [] };
        for (let i = 0; i <= seg; i++) {
          const a = from + ((to - from) * i) / seg;
          cap.points.push([Math.sin(a) * end, y, Math.cos(a) * end]);
          cap.places.push([Math.sin(a) * end, Math.cos(a) * end]);
          if (i) cap.triangles.push(0, up > 0 ? i : i + 1, up > 0 ? i + 1 : i);
        }
        out.push(cap);
      }
    return out;
  }

  const kit = {
    // Work in the axes of another place: moved, and turned about the vertical.
    at(x, y, z, yaw, build) {
      frames.push(
        frames
          .at(-1)
          .clone()
          .multiply(place(x, y, z, { yaw })),
      );
      build(kit);
      frames.pop();
    },
    flare(x, y, z, size) {
      p.set(x, y, z).applyMatrix4(frames.at(-1));
      flare(p.x, p.y, p.z, size);
    },
    // How wide the stripes of a striped cloth are. One to a set.
    stripes(wide) {
      fold = wide;
    },
    box: (x, y, z, w, h, d, colour, o) => put(block(w, h, d), place(x, y, z, o), colour, o),
    column: (x, y, z, r, h, colour, o) => put(round(r, h, o), place(x, y, z, o), colour, o),
    // A bar from one point to another: square, or round with `seg`.
    beam(a, b, thick, colour, o = {}) {
      const from = new T.Vector3(...a),
        to = new T.Vector3(...b);
      const along = to.clone().sub(from),
        length = along.length();
      q.setFromUnitVectors(n.set(0, 1, 0), along.normalize());
      const matrix = new T.Matrix4().compose(from.add(to).multiplyScalar(0.5), q, one);
      put(
        o.seg ? round(thick / 2, length, { caps: false, ...o }) : block(thick, length, thick),
        matrix,
        colour,
        o,
      );
    },
    // A flat shape cut from a sheet, facing the ring: [x, y] corners in order.
    // One that is `bare` has only its front, for what is laid on another.
    plate(outline, z, depth, colour, o = {}) {
      const flat = outline.map(([x, y]) => new T.Vector2(x, y));
      if (T.ShapeUtils.isClockWise(flat)) flat.reverse();
      const holes = (o.holes ?? []).map((hole) => {
        const ring = hole.map(([x, y]) => new T.Vector2(x, y));
        return T.ShapeUtils.isClockWise(ring) ? ring : ring.reverse();
      });
      const all = [flat, ...holes].flat();
      const cut = T.ShapeUtils.triangulateShape(flat, holes).flat();
      const front = {
        points: all.map(({ x, y }) => [x, y, depth / 2]),
        normals: [[0, 0, 1]],
        places: all.map(({ x, y }) => [x, y]),
        triangles: cut,
      };
      const faces = [front];
      for (const ring of o.bare ? [] : [flat, ...holes])
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length],
            run = a.distanceTo(b);
          if (run < 1e-6) return;
          faces.push({
            points: [
              [a.x, a.y, depth / 2],
              [a.x, a.y, -depth / 2],
              [b.x, b.y, -depth / 2],
              [b.x, b.y, depth / 2],
            ],
            normals: [[(b.y - a.y) / run, (a.x - b.x) / run, 0]],
            places: [
              [0, 0],
              [0, depth],
              [run, depth],
              [run, 0],
            ],
            triangles: quad,
          });
        });
      put(faces, place(o.x ?? 0, o.y ?? 0, z, o), colour, o);
    },
    // A round bar bent to an arc in the plane facing the ring, from `from` to
    // `to` radians anticlockwise from +X.
    arc(x, y, z, radius, thick, colour, { from = 0, to = 2 * Math.PI, seg = 40, tall = 1, ...o } = {}) {
      const sides = o.sides ?? 7;
      const tube = { points: [], normals: [], places: [], triangles: [] };
      for (let i = 0; i <= seg; i++) {
        const a = from + ((to - from) * i) / seg;
        for (let j = 0; j <= sides; j++) {
          const b = (2 * Math.PI * j) / sides,
            out = Math.cos(b);
          const nx = Math.cos(a) * out,
            ny = Math.sin(a) * out,
            nz = Math.sin(b);
          tube.points.push([
            Math.cos(a) * radius + (nx * thick) / 2,
            Math.sin(a) * radius * tall + (ny * thick) / 2,
            (nz * thick) / 2,
          ]);
          tube.normals.push([nx, ny, nz]);
          tube.places.push([a * radius, (b * thick) / 2]);
          if (i && j) {
            const here = i * (sides + 1) + j,
              back = here - sides - 1;
            tube.triangles.push(back - 1, here - 1, here, back - 1, here, back);
          }
        }
      }
      put([tube], place(x, y, z, o), colour, o);
    },
    ball(x, y, z, r, colour, o = {}) {
      const geometry = new T.SphereGeometry(r, o.seg ?? 12, o.rows ?? 8);
      const read = (name, size) => {
        const { array } = geometry.attributes[name];
        return Array.from({ length: array.length / size }, (_, i) => [
          ...array.slice(i * size, (i + 1) * size),
        ]);
      };
      const face = {
        points: read("position", 3).map((v) => [v[0], v[1] * (o.tall ?? 1), v[2]]),
        normals: read("normal", 3),
        places: read("uv", 2).map(([u, v]) => [u * 6.28 * r, v * 3.14 * r]),
        triangles: [...geometry.index.array],
      };
      geometry.dispose();
      put([face], place(x, y, z, o), colour, o);
    },
    // Four chords and their braces between two points. `size` is how deep it is.
    // Whatever the scenery is made of, what holds it up is metal.
    truss(a, b, size, colour, more = {}) {
      const o = { real: true, ...more };
      const from = new T.Vector3(...a),
        to = new T.Vector3(...b);
      const along = to.clone().sub(from),
        length = along.length();
      along.normalize();
      const across = new T.Vector3(0, 0, 1).cross(along);
      if (across.lengthSq() < 1e-4) across.set(1, 0, 0);
      across.normalize();
      const out = along.clone().cross(across);
      const spot = (s, i, j) =>
        from
          .clone()
          .addScaledVector(along, s)
          .addScaledVector(across, (i * size) / 2)
          .addScaledVector(out, (j * size) / 2)
          .toArray();
      const thick = o.thick ?? 0.05,
        thin = thick * 0.6;
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      for (const [i, j] of corners) kit.beam(spot(0, i, j), spot(length, i, j), thick, colour, o);
      const bays = Math.max(1, Math.round(length / (size * 1.25)));
      for (let k = 0; k <= bays; k++) {
        const s = (length * k) / bays,
          e = (length * (k + 1)) / bays;
        corners.forEach(([i, j], c) => {
          const [u, w] = corners[(c + 1) % 4];
          if (k === 0 || k === bays) kit.beam(spot(s, i, j), spot(s, u, w), thick, colour, o);
          if (k < bays)
            kit.beam(
              k % 2 ? spot(s, i, j) : spot(s, u, w),
              k % 2 ? spot(e, u, w) : spot(e, i, j),
              thin,
              colour,
              o,
            );
        });
      }
    },
    size: () => index.length / 3,
    mesh(name) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(position, 3));
      geometry.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.setAttribute("tone", new T.Float32BufferAttribute(tone, 3));
      geometry.setAttribute("kind", new T.Float32BufferAttribute(kind, 4));
      geometry.setIndex(index);
      const mesh = new T.Mesh(geometry);
      mesh.material = stageMaterial(light, mesh.matrix, fold, lit);
      mesh.name = name;
      return mesh;
    },
  };
  return kit;
}
