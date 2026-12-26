// The body and finger matrices carry bind-space vertices into the wrestler's local space.
// Each wrestler owns one palette. Geometry and texture uploads are shared by the cast.
import * as T from "../vendor/three/three.module.min.js";
import { stance, poseRig } from "./ringside-pose.mjs";
import { waistGear } from "./ringside-gear.mjs";
import { bodyDetail, refine } from "./ringside-detail.mjs";
import { castLayer, gelLight, keyLight } from "./ringside-keylight.mjs";
import { boots } from "./ringside-boots.mjs";
import { jointCount } from "./ringside-hands.mjs";
import { flesh, fleshUniforms, restJoints } from "./ringside-flesh.mjs";
import { bodyKey, girth, measured, physique, reshade, stature, unpackShapes } from "./ringside-physique.mjs";
import { skinFor } from "./ringside-skin.mjs";
import { sculptFor } from "./ringside-sculpt.mjs";
import { hairFall, hairUniforms, hairVertex } from "./ringside-hair.mjs";
import {
  bootFragment,
  clothFragment,
  prints,
  raisedFragment,
  wears,
  wearUniforms,
  wearVertex,
} from "./ringside-wear.mjs";
import { dressUp, waistline } from "./ringside-outfit.mjs";
import { marksFragment, markSheet } from "./ringside-marks.mjs";
import { blend, carry, faceFor, follow, hairFor, heads, unpackHeads } from "./ringside-face.mjs";
import { cover, grow, scalp, strandPicture, styles } from "./ringside-locks.mjs";

const base = "../assets/ringside/";
const loader = new T.TextureLoader();
const cache = new Map();
function asset(key, load) {
  if (!cache.has(key))
    cache.set(
      key,
      load().catch((e) => {
        cache.delete(key);
        throw e;
      }),
    );
  return cache.get(key);
}
// The bodies and the clothes of the last few wrestlers. Each has a size of their
// own, so a career's worth of them cannot all be kept.
const fitted = new Map();
function lately(key, load, keep = 24) {
  const had = fitted.get(key) ?? load();
  fitted.delete(key);
  fitted.set(key, had);
  if (fitted.size > keep) {
    const [oldest, old] = fitted.entries().next().value;
    fitted.delete(oldest);
    old.then((made) => made.geometry?.dispose()).catch(() => {});
  }
  had.catch(() => fitted.delete(key));
  return had;
}
export function texture(name) {
  return asset(name + ".webp", () => loader.loadAsync(base + name + ".webp"));
}
function read(file) {
  return fetch(base + file).then((response) => {
    if (!response.ok) throw Error("Unavailable ringside asset " + file);
    return response;
  });
}
function geometry(name, body) {
  return asset(name + ".bin", async () => {
    const data = await (await read(name + ".bin")).arrayBuffer();
    const n = new DataView(data).getUint32(0, true);
    const stride = body ? 24 : 16;
    const raw = new Int16Array(data, 4, (n * stride) / 2);
    const bytes = new Uint8Array(data, 4, n * stride);
    const g = new T.BufferGeometry();
    function attribute(key, offset, count, isByte = false) {
      const arr = isByte ? new Uint8Array(n * count) : new Float32Array(n * count);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < count; j++)
          arr[count * i + j] = isByte
            ? bytes[i * stride + offset + j]
            : raw[(i * stride) / 2 + offset + j] / 12000;
      g.setAttribute(key, new T.BufferAttribute(arr, count, key === "weights"));
    }
    attribute("position", 0, 3);
    attribute("normal", 3, 3);
    attribute("uv", 6, 2);
    if (body) {
      attribute("joints", 16, 4, true);
      attribute("weights", 20, 4, true);
    }
    g.setIndex(new T.BufferAttribute(new Uint16Array(data, 4 + n * stride), 1));
    return g;
  });
}

// Tile in UV space so the skin detail stays registered during a turn.
// Signed slopes (RG), cavity depth (B) and coarse colour variation (A)
// share one small, deterministic texture for every wrestler and official.
// Mipmaps average the pores out when they become smaller than a pixel.
function microSurface() {
  const size = 128;
  const count = size * size;
  const rgba = new Uint8Array(4 * count);
  const height = new Float32Array(count);
  let seed = 0x6af141;
  for (let i = 0; i < count; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = seed / 4294967296;
    height[i] = v < 0.096 ? -0.42 : v * 0.58;
    rgba[4 * i + 2] = 255 * (height[i] + 0.42);
    rgba[4 * i + 3] = (seed >>> 8) & 255;
  }
  const at = (x, y) => height[(y & (size - 1)) * size + (x & (size - 1))];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = 4 * (y * size + x);
      rgba[offset] = 128 + 127 * (at(x - 1, y) - at(x + 1, y));
      rgba[offset + 1] = 128 + 127 * (at(x, y - 1) - at(x, y + 1));
    }
  }
  const tile = new T.DataTexture(rgba, size, size);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;
  return tile;
}

const vertexShader = `
${fleshUniforms}
uniform vec3 expression;
uniform vec3 effort;
uniform vec2 load;
uniform float eyeLine, kind, mask;
uniform vec3 skull, skullAt;
#if defined(BODY) || defined(BOOTS)
attribute vec4 weights, joints;
#endif
#ifdef BOOTS
attribute vec3 fold;
uniform vec2 toes;
#endif
#if defined(BODY) && !defined(SCULPT)
// Where each point sits on the packed body, before the build shapes it.
attribute vec3 rest;
${wearUniforms}
#ifdef CLOTH
attribute vec3 cloth;
varying vec3 cut;
#else
// Metres in from the edge of whatever covers this skin, less than nothing
// where it is bare.
attribute float under, crown;
varying float covered, haired;
#endif
#endif
#if !defined(BODY) && !defined(BOOTS) && !defined(GEAR)
#define HAIR
${hairUniforms}
#endif
varying vec3 bind, n, world;
varying vec2 tc;
#ifdef LOCKS
// Out from the middle of the skull: which way the hair faces as a whole.
varying vec3 mass;
#endif
void main(){
  #if defined(BODY) || defined(BOOTS)
  mat4 bone=jointed(joints,weights);
  #elif defined(GEAR)
  mat4 bone=mat4(1.);
  #else
  mat4 bone=jointed(4.);
  #endif
  #if defined(BODY) && !defined(SCULPT)
  vec3 origin=rest;
  #ifdef CLOTH
  cut=cloth;
  #else
  covered=under;
  haired=crown;
  #endif
  #else
  vec3 origin=position;
  #endif
  bind=origin;
  tc=uv;
  vec3 shaped=position,facing=normal;
  #ifdef BOOTS
  // Bend the toes up across the ball of the foot as the heel comes off the
  // floor. The upper creases there, so it is drawn back less than the sole.
  float crease=fold.x*(origin.x>0.?toes.x:toes.y);
  float cr=cos(crease), sr=sin(crease);
  shaped.y+=fold.y*(cr-1.)+fold.z*sr;
  shaped.z+=fold.z*(cr-1.)-.5*fold.y*sr;
  facing.yz=vec2(facing.y*cr+facing.z*sr,facing.z*cr-facing.y*sr);
  #endif
  #ifdef BODY
    // Rib motion, upper arm contraction and a moving brow. Limit deformation
    // to the body in rest space so expressions survive the skinning step.
    float chest=smoothstep(.16,.36,origin.y)*(1.-smoothstep(.43,.56,origin.y))*
                (1.-smoothstep(.145,.254,abs(origin.x)));
    shaped+=normal*(effort.x*chest);
    float flex=origin.x>0.?effort.y:effort.z;
    float bicep=(1.-smoothstep(.044,.114,length(vec2(abs(origin.x)-.327,origin.y-.405))));
    shaped+=normal*(flex*bicep*.011);
    // Tension follows grip force, even when the elbow is extended.
    float squeeze=origin.x>0.?load.x:load.y;
    float muscle=1.-smoothstep(.04,.122,length(vec3(abs(origin.x),origin.yz)-vec3(.48,.26,.123)));
    shaped+=normal*(squeeze*(.005*muscle+.003*bicep));
    #ifndef SCULPT
    ${wearVertex}
    #endif
  #else
    if(kind==4.){
      float ends=1.-smoothstep(-.29,-.068,origin.y-eyeLine);
      shaped.z+=ends*effort.x*3.;
    }
  #endif
  float face=origin.y-eyeLine;
  #ifndef SCULPT
  if(face>-.13&&origin.z>.078){
    float x=abs(origin.x);
    float eye=1.-smoothstep(.011,.027,abs(x-.035));
    float wince=expression.z;
    // Keep the eyebrow cards on the skin as the inner corners draw in.
    float pinch=1.-smoothstep(.018,.054,x);
    float furrow=wince*(.001+.003*pinch);
    #ifdef BODY
      float brow=eye*(1.-smoothstep(.006,.022,abs(face-.028)));
      shaped.y-=brow*(.005*expression.y+.002*expression.x+furrow);
      shaped.x-=origin.x*brow*pinch*.085*wince;
      // Close both lids towards a common seam, keeping their order.
      float eyelid=eye*(1.-smoothstep(.005,.021,abs(face)));
      shaped.y-=eyelid*(face+.002)*.99*expression.x;
      float cheek=1.-smoothstep(.006,.029,length(vec2(x-.052,face+.028)));
      shaped.y+=cheek*wince*.003;
      // Rotate the lower lip and chin slightly down and back from the jaw hinge.
      float mouth=eyeLine>.8?.070:.075;
      float jaw=wince*(1.-smoothstep(.058,.088,x))*smoothstep(.08,.16,origin.z)*
                (1.-smoothstep(-.006,.004,face+mouth))*smoothstep(-.13,-.112,face);
      shaped.y-=(origin.z-.079)*.069*jaw;
      shaped.z+=(face+.032)*.069*jaw;
      shaped.y-=.006*expression.y*(1.-smoothstep(.008,.036,abs(face+.082)))*(1.-smoothstep(.032,.061,x));
    #else
      // Leave the globe just behind the closed lids. The inner end of
      // each brow travels forward over the sloped bridge of the nose.
      if(kind==3.)shaped.z-=.004*eye*expression.x;
      // Lashes ride on the lids.
      if(kind==7.)shaped.y-=eye*(1.-smoothstep(.005,.021,abs(face)))*(face+.002)*.99*expression.x;
      if(kind==6.){
        // Down with the skin on a blink and with effort, and just clear of it.
        shaped.y-=.005*expression.y+.002*expression.x+furrow;
        shaped.z+=.0012*max(expression.x,expression.y);
        shaped.x-=origin.x*pinch*.085*wince;
        shaped.z+=pinch*.003*wince;
      }
    #endif
  }
  #endif
  #ifdef HAIR
  // On a head of this wearer's own size.
  shaped=shaped*skull+skullAt;
  ${hairVertex}
  #endif
  mat4 whole=modelMatrix*bone;
  vec4 here=whole*vec4(shaped,1.);
  #ifdef HAIR
  // Lay what reaches the mat along it.
  if(strands>0.)here.y=max(here.y,fall.w+.02*(eyeLine-origin.y));
  #endif
  // In world space, for the arena lights do not orbit with the camera.
  n=faced(whole,facing);
  #ifdef LOCKS
  mass=faced(whole,shaped-vec3(0.,eyeLine+.02,.02));
  #endif
  world=here.xyz;
  gl_Position=projectionMatrix*viewMatrix*here;
}`;

// Stadium key, cool backlight and warm kicker. Suit lines use rest coordinates
// so they stay sewn to the fabric as elbows, hips and shoulders rotate.
const fragmentShader = `
uniform sampler2D albedo, surfaceTile;
uniform vec3 expression;
uniform vec3 primary, accent, tape, complexion;
uniform float mask, beard, eyeLine, kind, costume, attire;
uniform vec3 wrist, forearm;
// The share of show lighting, how wet the skin is, then how much of the
// key a cast shadow takes away.
uniform vec3 stage;
// The colour of the stage behind them on the way to the ring, and its strength.
uniform vec4 gel;
uniform sampler2D shadowMap;
uniform mat4 toLight;
varying vec3 bind,n,world;
varying vec2 tc;
uniform vec3 hairTone, browTone, beardTone;
uniform float hairLevel, hairFade, lash;
#if !defined(BODY) && !defined(BOOTS) && !defined(GEAR)
#define HAIR
varying float tucked;
#endif
#ifdef LOCKS
uniform float plaited;
varying vec3 mass;
#endif
#if defined(BODY) && !defined(SCULPT)
uniform vec4 warpaint;
uniform sampler2D form;
uniform float shaggy;
uniform vec3 elbow;
${wearUniforms}
#ifndef CLOTH
varying float covered, haired;
#endif
#endif
#ifdef BOOTS
uniform float wear;
#endif
${keyLight}
${gelLight}
#ifdef BODY
// Reconstruct tangent directions on the deformed skin. Mirrored UV
// islands and bent limbs can use the same pore tile without a seam.
vec3 relief(vec3 N, vec2 slope) {
  vec3 u=cross(dFdy(world),N),v=cross(N,dFdx(world));
  vec3 T=u*dFdx(tc.x)+v*dFdy(tc.x);
  vec3 B=u*dFdx(tc.y)+v*dFdy(tc.y);
  float scale=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-18));
  return normalize(N+(T*slope.x+B*slope.y)*scale);
}
#endif
${raisedFragment}
#if defined(BOOTS) || defined(CLOTH)
// The other colour of the gear. Without one it is near black.
uniform vec3 second;
${bootFragment}
#endif
#ifdef CLOTH
${marksFragment}
${clothFragment}
#endif
void main(){
  vec4 tex=texture2D(albedo,tc);
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-world);
  vec3 c=tex.rgb;
  #ifdef BOOTS
  vec4 tile=texture2D(surfaceTile,bind.xz*3.5+bind.y*1.73);
  #else
  vec4 tile=texture2D(surfaceTile,tc*9.);
  #endif
  #ifdef HAIR
  if(tucked>0.)discard;
  #endif
  float sheen=.36, detail=tile.a;
  // The overhead lamps also show in the eyes, hair and the stitched trim.
  // Keep the reflection independent of the pigment beneath it.
  float cornea=0.;
  float strands=0.;
  float eyeLamp=0.;
  float skin=0.;
  vec3 soft=N;
  #ifdef GEAR
  float u=attire==2.?fract(tc.x):tc.x;
  float v=tc.y;
  vec3 piping=vec3(.055,.061,.082);
  sheen=.61;
  c=primary;
  if(attire==2.){
    c=mix(primary,accent,mod(floor(tc.x),2.));
    if(v>.92)c=piping;
    if(v>.83&&v<.88)c=mix(accent,primary,mod(floor(tc.x),2.));
  }else{
    float peak=v+.44*abs(u-.50);
    c=mix(primary,piping,band(peak-.82,.117));
    c=mix(c,accent,band(peak-.84,.051));
    c=mix(c,accent,band(abs(u-.50)-.43,.026));
    c=mix(c,piping,band(v-.99,.032));
  }
  c*=.94+.046*sin(261.*v+19.*u)+.075*detail;
  #elif defined(BOOTS)
  // The boots' UV channels carry the fabric and piping mix. The ribbed
  // rubber underfoot and tongue stay fixed to the bind-space silhouette.
  vec3 leather=vec3(.065,.072,.092);
  float h=0.;
  c=mix(leather,leatherwork(bind,h,sheen),smoothstep(0.,.5,tc.x));
  c=mix(c,kind==5.?vec3(.16,.17,.19):accent,tc.y);
  N=raised(N,h);
  if(tc.x<0.){
    c=leather*(1.+tc.x);
    c*=1.-.48*band(sin(192.*bind.z+114.*abs(bind.x)),.24);
  }
  sheen=tc.x<0.?.13:.54;
  #elif defined(SCULPT)
  // Everything is painted on one map. Skin is told from cloth by its hue, so
  // only skin takes the softer light and the sweat.
  float ruddy=c.g/max(c.r,.004), sallow=c.b/max(c.g,.004);
  skin=smoothstep(.42,.54,ruddy)*(1.-smoothstep(.9,.97,ruddy))*smoothstep(.56,.68,sallow)*
       (1.-smoothstep(.94,1.,sallow))*smoothstep(.1,.2,c.r);
  N=relief(N,(tile.rg*2.-1.)*mix(.07,.12,skin));
  c*=1.+.05*skin*(tile.b-.675);
  sheen=mix(.3,.12,skin);
  detail=.5;
  #elif defined(CLOTH)
  float h=0.;
  // Derive the garment atlas footprint before cloth selects a piece or
  // markAt can return early. Derivatives inside divergent branches are undefined.
  clothBindDx=dFdx(bind); clothBindDy=dFdy(bind);
  c=cloth(bind,vec3(.055,.061,.082),h,sheen,detail);
  N=raised(N,h);
  // The turned edge, and the inside of an open sleeve or leg, lie in shadow.
  c*=.55+.45*smoothstep(-.002,.0015,cut.y);
  if(!gl_FrontFacing)c*=.4;
  #elif defined(BODY)
  float x=abs(bind.x), y=bind.y,z=bind.z;
  float face=y-eyeLine;
  // Nothing is drawn far under the cloth, so it can never show through.
  if(covered>.009)discard;
  c=tex.rgb*complexion;
  // The sculpted form of the body, apart from the pores and creases over it.
  vec3 fine=texture2D(form,tc).rgb,broad=texture2D(form,tc,4.).rgb;
  // Keep the exposed skin and its response separate from the ring gear.
  skin=1.;
  float lid=0.;
  if(face>-.132&&z>.095){
    lid=(1.-smoothstep(.005,.012,abs(face)))*(1.-smoothstep(.011,.019,abs(x-.035)));
    c*=1.-.49*lid*smoothstep(.38,1.,expression.x);
  }
    if(beard>.0&&z>.067&&face<-.02){
      // Break up the cheek line and leave the lips and throat clear.
      vec2 q=vec2(x,face+.064);
      float grain=texture2D(surfaceTile,tc*vec2(11.,4.)).a-.5;
      float hairline=-face-.073+min(.049,x*.57)+.009*grain;
      float moustache=1.-smoothstep(.004,.011,length((q-vec2(.016,.009))*vec2(.58,1.)));
      float jaw=max(moustache*.82,smoothstep(-.009,.016,hairline));
      jaw*=smoothstep(.008,.014,length((q+vec2(0.,.005))*vec2(.39,1.)))*smoothstep(.068,.103,z);
      jaw*=smoothstep(-.159,-.122,face);
      if(hairLevel>0.){
        // Lay separate hairs over a thinner, uneven edge.
        float strand=texture2D(surfaceTile,bind.xy*vec2(7.3,1.5)+bind.z*vec2(6.1,.4)).a;
        float fine=texture2D(surfaceTile,bind.xy*vec2(17.,3.7)+bind.z*vec2(13.,1.1)).a;
        float cover=smoothstep(-.016,.021,hairline-.012*x/.07+.016*(strand-.5));
        cover=max(cover,moustache*.9)*smoothstep(.008,.014,length((q+vec2(0.,.005))*vec2(.39,1.)));
        cover*=smoothstep(.062,.108,z)*smoothstep(-.166,-.126,face);
        float body=mix(.42+.3*fine,.8+.45*(strand-.5),beard*beard*beard);
        c=mix(c,beardTone*(.2+.86*strand+.72*fine),clamp(cover*body*(.55+.45*beard)*1.12,0.,1.));
      }else c=mix(c,beardTone,clamp(jaw*(.79+.68*grain),0.,1.));
    }

  if(warpaint.a>.5&&skin>.5&&z>.06&&face>-.12&&face<.075){
    // Greasepaint: a ragged band across the eyes, or three slashes on a cheek.
    float rough=.35*(texture2D(surfaceTile,tc*vec2(5.,1.3)).a-.5);
    float smear=warpaint.a<1.5
      ?1.-smoothstep(-.12,.12,abs(face-.006)/(.023+.012*smoothstep(.02,.06,x))-1.+rough)
      :span(bind.x,.026,.066,.004)*(1.-smoothstep(.16,.24,abs(fract((face+.36*bind.x)*62.)-.5)+rough*.2))*span(face,-.062,-.018,.004);
    c=mix(c,warpaint.rgb*(.75+.4*detail),.86*smear*step(.0,z-.06));
  }
  // The atlas gives the face more texels than the arms. Let broad
  // variations in blood tone survive the close-up grain fading away.
  float tone=texture2D(surfaceTile,tc*.73).a-.5;
  float pigment=texture2D(surfaceTile,tc*2.63).a-.5;
  float pores=tile.b-.675;
  vec3 mottled=vec3(.045,.079,.097)*tone+vec3(.070*pigment+.097*pores);
  c*=1.+skin*mottled;
  // Under and between the hair the scalp is dark with it, and the edge of the
  // hairline breaks up into single hairs.
  if(haired>0.){
    float fuzz=texture2D(surfaceTile,bind.xy*vec2(9.,2.1)+bind.z*vec2(2.7,6.3)).a;
    float shadowed=smoothstep(.12,.9,haired+.5*(fuzz-.5));
    c=mix(c,hairTone*(.3+.4*fuzz),shadowed*min(1.,haired*1.4)*.93);
    skin*=1.-.6*shadowed;
    strands=.9*shadowed;
  }
  // Soften the throat shadow below the chin.
  float underChin=(1.-smoothstep(.065,.114,x))*smoothstep(-.267,-.147,face)
              *(1.-smoothstep(-.133,-.095,face))*smoothstep(.0,.115,z);
  c*=1.-.25*underChin;
  N=relief(N,(tile.rg*2.-1.)*mix(.084,.05,skin));
  // Muscles stand out by how lean somebody is. Skin has pores on anybody.
  vec2 shape=(broad.rg*2.-1.)*brawn+(fine.rg-broad.rg)*2.*skin;
  soft=relief(N,shape*skin*.55);
  N=relief(N,shape*skin);
  c=mix(c,beardTone*.5,fine.b*shaggy*skin*.8);
  // Elastic presses into the skin and shades it.
  float edge=smoothstep(-.024,.002,covered);
  N=raised(N,-.0022*smoothstep(-.016,.001,covered));
  c*=1.-.55*edge*edge;
  sheen=mix(sheen,(.119+.068*tone+.049*pigment+.034*pores)*(1.-.72*lid*expression.x),skin);
  detail=mix(detail,.5,skin);
  #else
    #if !defined(LOCKS) || defined(RIBBONS)
    #ifdef RIBBONS
    tex=texture2D(albedo,vec2(tc.x,fract(tc.y)),-.7);
    #endif
    // Hairs thinner than a pixel cover only part of it.
    float solid=clamp((tex.a-.32)/max(fwidth(tex.a),.02)+.5,0.,1.);
    if(kind==6.)solid=smoothstep(.02,.8,tex.a)*.94;
    if(kind==7.)solid=smoothstep(.1,.95,tex.a)*lash;
    if(solid<.05)discard;
    #endif
    if(kind==7.){
      c=vec3(.018,.015,.014);
      sheen=.05;
    }
    if(kind==3.){
      // Both eyes share the same atlas. Keep the painted radial fibres
      // while blending the dark ring at each iris boundary.
      vec2 q=tc-(bind.x>0.?vec2(.707,.703):vec2(.293,.293));
      float r=length(q);
      float iris=1.-smoothstep(.096,.114,r);
      float pupil=1.-smoothstep(.032,.042,r);
      float lower=1.-smoothstep(-.09,.046,q.y);
      vec3 brown=vec3(.83,.60,.43)*tex.r*(.72+.59*lower);
      c=mix(tex.rgb,brown,iris)*(1.-.88*pupil);
      c*=1.-.46*smoothstep(.015,.124,q.y);
      c*=1.-.89*smoothstep(.49,1.,expression.x);
      cornea=(1.-expression.x)*(1.-smoothstep(.103,.146,r));
      eyeLamp=(1.-expression.x)*(1.-smoothstep(.006,.031,length(q-vec2(-.035,.037))));
      sheen=.04;
    }
    if(kind==6.){
      if(hairLevel>0.)c=mix(browTone*(.45+.5*detail),tex.rgb,.2);
      else c=mix(vec3(.17,.114,.084),tex.rgb,.59+.17*detail);
      sheen=.03;
    }
    #ifdef LOCKS
    // Each lock is a bundle of hairs a little lighter or darker than the next.
    // The roots lie in the shade of the rest.
    float lock=floor(tc.y),round_=fract(tc.y);
    float own=fract(sin(lock*12.9898)*4375.85453);
    float hairs=texture2D(surfaceTile,vec2(round_*.11+own,tc.x*mix(.05,.02,plaited)+own*.7)).a;
    float deep=mix(.3+.7*smoothstep(0.,.42,tc.x),.82,plaited);
    c=hairTone*(.42+.5*hairs+.34*own)*deep*1.05;
    if(plaited>.5){
      // Strands cross over one another down a plait.
      float cross_=abs(fract(tc.x+abs(round_-.48)*1.1)-.5)*2.;
      c*=.42+.75*smoothstep(.05,.5,cross_);
    }
    #ifdef RIBBONS
    c=hairTone*(.26+.86*tex.r+.2*own)*mix(mix(.4,.72,dot(hairTone,vec3(.5))),1.,smoothstep(0.,.3,tc.x));
    hairs=tex.r;
    #endif
    strands=.6+.4*hairs;
    sheen=.1+.1*hairs;
    // From across the ring a lock is narrower than a pixel. Light the hair as one
    // shape there, or every glint on every lock sparkles as it moves.
    float pixel=length(vec2(length(dFdx(world)),length(dFdy(world))))*.7;
    float far=smoothstep(.0012,.0048,pixel);
    N=normalize(mix(N,normalize(mass),.9*far));
    c=mix(c,hairTone*(.76+.14*own)*mix(.6,1.,deep),.75*far);
    #else
    if(kind==4.){
      if(hairLevel<=0.){
        if(costume==1.)c=vec3(1.,.073,.16)*(.095+1.3*tex.r);
        else if(costume==2.)c=vec3(1.,.94,.71)*(.36+1.7*tex.r);
        else c*=vec3(.65,.59,.57);
      }else{
        // Keep the painted strands and give them the wrestler's own colour.
        // The long sheet is painted from pale at the crown to black at the
        // ends. Take out most of that fade, or blonde hair ends up black.
        float ends=mix(.026,.165,smoothstep(.1,.74,tc.y))+.1*smoothstep(.09,.04,tc.y);
        float painted=mix(hairLevel,ends,hairFade);
        float strand=dot(tex.rgb,vec3(.3,.59,.11))/painted;
        vec3 dye=mix(vec3(dot(hairTone,vec3(.3,.59,.11))),hairTone,.96)*.66;
        c=dye*(.34+.66*min(strand,2.4));
      }
      float grain=texture2D(surfaceTile,tc*vec2(4.,.46)).a;
      c*=.84+.32*grain;
      strands=.52+.48*grain;
      sheen=.09;
    }
    #endif
  #endif
  vec3 L=normalize(vec3(-.43,.82,.58));
  vec3 B=normalize(vec3(.29,.55,-.9));
  float k=dot(N,L), b=max(dot(N,B),.0);
  // With the house lights down there is less fill and a harder key from
  // the truss. The pale canvas still bounces some of it back up.
  float house=1.-.4*stage.x, truss=1.+.3*stage.x, bounce=.03*stage.x;
  // What stands between this point and the key. Step off the surface
  // along its normal so a smooth limb does not stripe itself, and leave
  // the soft terminator to the wrapped diffuse term below.
  float reached=1.;
  #if defined(BODY) || defined(BOOTS) || defined(GEAR)
  if(stage.z>0.){
    float facing=smoothstep(-.06,.22,k);
    if(facing>0.)reached=mix(1.,keyLight(world+N*(.014+.02*(1.-clamp(k,0.,1.)))),stage.z*facing);
  }
  #endif
  truss*=reached;
  // Wet skin is a shade darker under a film that catches every lamp.
  float wet=stage.y*skin;
  c*=1.-.07*wet;
  vec3 lit=c*(vec3(.49,.54,.65)*house+vec3(.74,.68,.60)*truss*max(k,0.)+(.12+bounce)*N.y);
  // A softer terminator and broad, faint reflection keep the contours
  // legible on dark and fair skin without clipping the nose or forehead.
  // Red light travels furthest under the skin, so it sees less of the relief
  // and carries further round into the shade.
  float ks=dot(soft,L);
  vec3 wrap=max(vec3(0.),(vec3(mix(k,ks,.85),mix(k,ks,.35),k)+vec3(.36,.26,.22))/vec3(1.36,1.26,1.22));
  vec3 diffuse=c*(vec3(.48,.495,.52)*house+vec3(.63,.60,.56)*truss*wrap+(.082+bounce)*N.y);
  diffuse+=c*vec3(.08,.018,.008)*(1.-wrap.g);
  // Light also passes into hair, so its far side is not black.
  lit=mix(lit,diffuse,max(skin,strands));
  float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float glint=max(dot(N,normalize(L+V)),.0);
  float spec=pow(glint,mix(36.,14.,skin));
  lit+=vec3(1.,.91,.8)*(.46*spec+.12*max(k,0.))*(sheen+.27*wet)*reached;
  // A tight highlight on the film and a coarser one where it beads. The
  // pore tile fades with distance, so the beads never shimmer in a wide shot.
  float beads=smoothstep(.71,.9,tile.b);
  lit+=vec3(1.,.96,.9)*wet*(.34*pow(glint,52.)+.2*beads*pow(glint,14.))*reached;
  lit+=vec3(.6,.8,1.)*wet*.2*pow(max(dot(N,normalize(B+V)),0.),34.);
  float rim=1.-.57*skin-.48*strands+.3*wet;
  // Two banks of lights across the cornea. Their reflections move
  // with the viewing angle and vanish with the small lamp on a blink.
  #if !defined(BODY) && !defined(BOOTS) && !defined(GEAR)
  lit+=eyeLamp*vec3(.76,.79,.82);
  float catchlight=pow(max(dot(N,normalize(L+V)),0.),168.);
  float fill=pow(max(dot(N,normalize(vec3(.89,.41,.54)+V)),0.),257.);
  lit+=cornea*(vec3(1.,.95,.84)*catchlight+vec3(.46,.64,.91)*fill*.65);
  lit+=strands*vec3(.92,.85,.84)*.086*pow(max(dot(N,normalize(B+V)),0.),8.);
  #endif
  lit+=vec3(.5,.76,1.)*(.18+.78*fres)*b*rim;
  lit+=vec3(1.,.68,.39)*fres*max(dot(N,normalize(vec3(.85,.55,-.15))),.0)*.65*rim*(1.-.8*gel.a);
  lit+=stageGel(N,c,fres);
  // Fold the brightest highlights back into range so coloured fabrics
  // keep their hue even when a shoulder catches the key light.
  float peak=max(max(lit.r,lit.g),lit.b);
  float high=max(peak-.78,0.);
  lit*=(min(peak,.78)+high/(1.+high*3.4))/max(peak,.0001);
  lit*=.74+.26*smoothstep(0.,.51,world.y);
  lit*=.96+.08*detail;
  gl_FragColor=vec4(lit,1.);
  #if !defined(BODY) && !defined(BOOTS) && !defined(GEAR) && (!defined(LOCKS) || defined(RIBBONS))
  if(kind!=3.)gl_FragColor.a=solid;
  #endif
}`;

// The lamp's view only needs the silhouette, with hair cards cut out.
const castShader = `
uniform sampler2D albedo;
varying vec2 tc;
#if !defined(BODY) && !defined(BOOTS) && !defined(GEAR)
#define HAIR
varying float tucked;
#endif
void main(){
  #ifdef HAIR
  if(tucked>0.)discard;
  #endif
  #if !defined(BODY) && !defined(BOOTS) && !defined(GEAR) && !defined(LOCKS)
  if(texture2D(albedo,tc).a<.32)discard;
  #endif
  #ifdef RIBBONS
  if(texture2D(albedo,vec2(tc.x,fract(tc.y))).a<.3)discard;
  #endif
  gl_FragColor=vec4(1.);
}`;

// The edges of single hairs fade by how many of a pixel's samples they fill. What
// is drawn stays solid, so the picture behind the page never shows through.
const softEdges = {
  alphaToCoverage: true,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.ZeroFactor,
  blendSrcAlpha: T.OneFactor,
  blendDstAlpha: T.OneMinusSrcAlphaFactor,
};
// Brows and lashes are finer still: they are laid over the skin like ink.
const inked = {
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.SrcAlphaFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
  blendSrcAlpha: T.OneFactor,
  blendDstAlpha: T.OneMinusSrcAlphaFactor,
  // Both lie on the skin. Never let it take a bite out of them.
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -24,
};
const rgb = (code) => new T.Color(code).convertLinearToSRGB();
const women = new Set([2, 6, 8, 10, 14, 18, 22, 25, 30, 32, 36, 37, 38, 41, 42]);

// What is steady about one person: the head, the skin and the hair on the body.
export function likeness(actor) {
  const a = actor.look;
  // A face picked in the creation form comes with everything else about the
  // person, so the wrestler who walks out is the one in the preview.
  const made = a.head && [a.frame, a.head, a.build, a.skin].join();
  const key = a.photo || made || actor.uid || actor.name || "official";
  let seed = 2166136261;
  for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  function pick() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // The first numbers of this generator follow the last letter of the name.
  for (let i = 0; i < 5; i++) pick();
  const id = Number(actor.uid?.slice(2));
  const model = a.frame || (women.has(id) || a.photo === "rush" ? "female" : "male");
  return {
    key,
    model,
    phase: pick() * 6.28,
    // About half the men have hair on the chest, and some of them plenty.
    hairy: Math.max(0, pick() * 1.7 - 0.75),
    face: faceFor(a.head || key, model, a.skin, a.build, pick),
    ...hairFor(key, model, a, pick),
  };
}
// A haircut: one of the packed ones, or one grown lock by lock.
function haircut(model, cut, pack, eyeLine) {
  if (!styles[cut]) return geometry(model + "-" + cut);
  return asset([model, cut, "locks"].join(), async () => {
    const g = new T.BufferGeometry();
    const grown = grow(cut, pack, model, eyeLine);
    for (const [name, size] of Object.entries({ position: 3, normal: 3, uv: 2 }))
      g.setAttribute(name, new T.BufferAttribute(grown[name], size));
    g.setIndex(new T.BufferAttribute(grown.index, 1));
    return g;
  });
}
// How much hair stands on each point of the head, so the scalp under it is dark.
async function crowned(model, cut, pack, eyeLine) {
  return asset([model, cut, "crown"].join(), async () => {
    const n = pack.position.length / 3;
    if (!cut) return new Float32Array(n);
    // Hair cut close to the skin, which also shows between rows and locs.
    const scalped = Float32Array.from({ length: n }, (_, i) => {
      const at = [0, 1, 2].map((j) => pack.position[3 * i + j]);
      const low = at[1] < eyeLine - 0.1;
      return low ? 0 : T.MathUtils.smoothstep(scalp(...at, model, eyeLine), -0.004, 0.014);
    });
    if (cut === "buzz") return scalped.map((v) => 0.78 * v);
    const { position } = (await haircut(model, cut, pack, eyeLine)).attributes;
    const covered = cover(pack.position, position.array, eyeLine);
    if (styles[cut]?.plait) return covered.map((v, i) => Math.max(v, 0.62 * scalped[i]));
    // A packed cut is made of large cards that are clear at the edges.
    // The finest hairs of the hairline are drawn on the skin past them.
    return styles[cut] ? covered : covered.map((v, i) => Math.max(v, 0.55) * scalped[i]);
  });
}
function strandSheet() {
  return asset("strandSheet", async () => {
    const { data, size } = strandPicture();
    const tile = new T.DataTexture(data, size, size);
    tile.magFilter = T.LinearFilter;
    tile.minFilter = T.LinearMipmapLinearFilter;
    tile.generateMipmaps = true;
    tile.anisotropy = 4;
    tile.needsUpdate = true;
    return tile;
  });
}
async function headsOf(model) {
  const file = model + "-heads.bin";
  return asset(file, async () => unpackHeads(await (await read(file)).arrayBuffer()));
}
// The body of one size, before it has a face.
function figureOf(geo, model, build, size, pivots) {
  const { attributes: packed, index } = geo;
  return lately([model, bodyKey(build, size)].join(), async () =>
    physique(
      {
        position: packed.position.array,
        normal: packed.normal.array,
        joints: packed.joints.array,
        weights: packed.weights.array,
        index: index.array,
        form: await asset(
          "body-form.bin",
          async () => new Int8Array(await (await read("body-form.bin")).arrayBuffer()),
        ),
        shapes: await asset(model + "-shapes.bin", async () =>
          unpackShapes(new Uint8Array(await (await read(model + "-shapes.bin")).arrayBuffer())),
        ),
      },
      pivots.map((v) => v.toArray()),
      model === "female",
      build,
      size,
    ),
  );
}
async function sculpt(geo, model, moved, figure) {
  const { attributes: packed, index } = geo;
  const shape = geo.clone();
  // Paint, beards and blinking are placed by where the packed body has them.
  shape.setAttribute("rest", packed.position);
  const { point } = await headsOf(model);
  const position = figure.position.slice();
  point.forEach((p, k) => {
    for (let j = 0; j < 3; j++) position[3 * p + j] += figure.skull[j] * moved[3 * k + j];
  });
  shape.setAttribute("position", new T.BufferAttribute(position, 3));
  const normal = reshade(figure.position, position, figure.normal, index.array);
  shape.setAttribute("normal", new T.BufferAttribute(normal, 3));
  const { joints, weights } = await finerJoints(packed.position.count);
  shape.setAttribute("joints", joints);
  shape.setAttribute("weights", weights);
  return shape;
}
// The skin is drawn on more joints than the rig has. Both bodies share them.
async function finerJoints(count) {
  return asset("body-joints.bin", async () => {
    const bytes = new Uint8Array(await (await read("body-joints.bin")).arrayBuffer());
    const four = (from) =>
      Uint8Array.from({ length: 4 * count }, (_, k) => bytes[8 * (k >> 2) + from + (k & 3)]);
    return {
      joints: new T.BufferAttribute(four(0), 4),
      weights: new T.BufferAttribute(four(4), 4, true),
    };
  });
}

// The clothes for one body, shared by everybody of that size who is dressed alike.
// A mask is fitted to the wearer's own face, so that outfit is theirs alone.
async function tailored(shape, plain, fit, setup, pivots, eyeLine) {
  const own = !setup.mask;
  const make = async () => {
    const from = shape.clone();
    if (own) {
      from.setAttribute("position", new T.BufferAttribute(plain.position, 3));
      from.setAttribute("normal", new T.BufferAttribute(plain.normal, 3));
    }
    const { geometry, under } = dressUp(
      refine(from),
      shape.attributes.position.count,
      setup,
      pivots,
      eyeLine,
    );
    return { geometry, under: new T.BufferAttribute(under, 1) };
  };
  return own ? lately("outfit," + fit, make) : make();
}

export function buildWidth({ build }) {
  return girth[build] ?? girth.Athletic;
}

export async function wrestler(actor) {
  const { key: who, model, phase, hairy, face, cut, brow: browShape } = likeness(actor);
  const surfaceTile = await asset("surfaceTile", async () => microSurface());
  const expression = new T.Vector3(),
    effort = new T.Vector3(),
    load = new T.Vector2(),
    toes = new T.Vector2(),
    stage = new T.Vector3(),
    // Off until somebody walks out. A new Vector4 would start fully on.
    gel = new T.Vector4(0, 0, 0, 0),
    fall = new T.Vector4(1, 0, 0, -9),
    nape = new T.Vector3(),
    toLight = new T.Matrix4(),
    flexed = new T.Vector4();
  const a = actor.look,
    id = Number(actor.uid?.slice(2));
  // Every cut but the shaved ones is a mesh of its own.
  const hair = cut && cut !== "buzz" ? cut : "";
  const palette = Array.from({ length: jointCount }, () => new T.Matrix4());
  const body = new T.Group();
  const gold = "#ebba5f",
    black = "#18161e";
  const outfits = {
    1: [black, "#dd2b28", black, 1],
    3: [black, gold, black, 1],
    4: ["#81162b", gold, black, 2],
    5: ["#453f40", "#f4b534", "#f4b534", 1],
    6: ["#492077", "#f7e4d7", black, 2],
    8: ["#0d7d89", "#eb9036", "#0d7d89", 0],
  };
  const costume = ["rush", "frost", "summit"].indexOf(a.photo) + 1;
  const chosen = a.official ? 0 : Math.max(0, wears.indexOf(a.wear));
  // The female body always wears a singlet or a top.
  const wear = model === "female" && chosen ? wears.indexOf("Top and tights") : chosen;
  // How dark each hair sheet is painted, so any colour can be laid over it.
  const levels = {
    short01: 0.105,
    short04: 0.139,
    bob01: 0.132,
    ponytail01: 0.253,
    long01: 0.131,
  };
  const dyed = /^#[0-9a-f]{6}$/i.test(a.hairColour || "");
  // Studio photo sets and looks from before facial hair had a setting.
  const legacy = id === 7 ? 0.34 : id === 3 ? 0.29 : id === 4 || costume === 3 ? 0.06 : 0;
  const shadow = ["None", "Stubble", "Full"].indexOf(a.beard);
  const brow = rgb(dyed ? a.brow || a.hairColour : "#2b1d15");
  const [stripe, stripeColour] = a.paint || [];
  const [primary, accent, tape, kind] = outfits[id] || [
    a.gear,
    a.accent || "#f6f3e3",
    costume === 3 ? black : "#eadfce",
    [1, 2].includes(a.pattern) ? a.pattern : 0,
  ];
  const { name: skin, tint } = skinFor(a, model, phase / 6.28);
  const eyeLine = model === "male" ? 0.757 : 0.824;
  const kit = {
    wear,
    kind: a.official ? 0 : kind,
    pads: a.pads ?? 0,
    official: Boolean(a.official),
    mask: a.hair === "Mask",
    costume,
  };
  const printed = await markSheet(
    { ...a, gear: primary, accent, ...(a.official && { lettering: "Plain" }) },
    actor.name,
    wears[wear],
    model === "female",
    kit.kind > 0 || wear !== 0,
  );
  const lashes = model === "male" ? "eyelashes01" : "eyelashes02";
  const parts = ["", "low-poly", lashes, ...(kit.mask ? [] : [browShape]), ...(hair ? [hair] : [])];
  // Cuts that reach past the nape and hang on their own.
  const hangs = ["long01", "ponytail01", "bob01", "waves", "ringlets", "shag", "braids", "locs"];
  const joints = asset(model + ".json", async () =>
    (await (await read(model + ".json")).json()).map((p) => new T.Vector3(...p)),
  );
  const sculpted = await sculptFor(actor, await joints);
  const form = sculpted ? null : await texture("skin-relief");
  const head = sculpted ? null : await headsOf(model);
  const moved = head && blend(head, heads[model], face);
  const build = a.build in girth ? a.build : "Athletic";
  const size = measured(who, a, model === "female");
  // A sculpt is already as broad as it should be, and hangs on the rig itself.
  body.scale.set(sculpted ? 1 : girth[build], stature(model === "female"), 1);
  const rigged = await joints;
  const drawn = flesh(
    rigged,
    sculpted ? rigged : restJoints(rigged, model === "female", build, body.scale),
    body.scale,
  );
  const plain = head && (await geometry(model, true));
  const pack = head && {
    position: plain.attributes.position.array,
    normal: plain.attributes.normal.array,
    index: plain.index.array,
  };
  const figure = head && (await figureOf(plain, model, build, size, rigged));
  // Muscle shows less through fat, and on a woman only at the midriff and thighs.
  const brawn = (0.15 + 0.85 * (figure?.cut ?? 1)) * (model === "female" ? 0.55 : 1);
  const [skull, skullAt] = [figure?.skull ?? [1, 1, 1], figure?.skullAt ?? [0, 0, 0]].map(
    (list) => new T.Vector3(...list),
  );
  // Holds are handed the scale of a rig, so what its body adds to it goes there.
  if (figure) Object.assign(body.scale, { chest: figure.chest, knee: figure.knee });
  const crown = head && (await crowned(model, a.official || kit.mask ? hair : cut, pack, eyeLine));
  const meshes = await Promise.all(
    (sculpted ? [""] : parts).map(async (part) => {
      const [geo, map, pivots] = sculpted
        ? [sculpted.geometry, sculpted.map, await joints]
        : await Promise.all([
            part && part === hair
              ? haircut(model, hair, pack, eyeLine)
              : geometry(model + (part ? "-" + part : ""), !part),
            styles[part] ? strandSheet() : texture(part || "skin-" + skin),
            joints,
          ]);
      const wrist = pivots[7],
        forearm = wrist.clone().sub(pivots[6]).normalize();
      const uniforms = {
        bones: drawn.rows,
        expression,
        effort,
        load,
        toes,
        stage,
        gel,
        fall,
        strands: Number(part === hair && hangs.includes(part)),
        collar: new T.Vector2(-9, 0),
        plaited: styles[part]?.plait ? 1 : 0,
        lash: model === "male" ? 0.55 : 0.8,
        shadowMap: null,
        toLight,
        wrist,
        forearm,
        albedo: map,
        surfaceTile,
        primary: rgb(primary),
        second: a.second ? rgb(a.second) : new T.Vector3(0.055, 0.061, 0.082),
        pattern: a.official ? 0 : 1 + prints.indexOf(a.print),
        marks: printed.map,
        marked: Number(printed.marks.length > 0),
        accent: rgb(accent),
        tape: rgb(tape),
        complexion: new T.Vector3(...tint),
        form,
        shaggy: model === "male" && !a.official ? hairy : 0,
        eyeLine,
        skull,
        skullAt,
        mask: Number(a.hair === "Mask"),
        costume,
        attire: a.official ? 0 : ["Sash", "Fringe"].indexOf(a.attire) + 1,
        beard: shadow < 0 ? Number(legacy > 0) : model === "male" ? [0, 0.62, 1][shadow] : 0,
        beardTone: shadow < 0 ? new T.Color(legacy * 1.26, legacy * 0.74, legacy * 0.48) : brow,
        whiskers: shadow === 2 && model === "male" && a.hair !== "Mask" ? 1 : 0,
        hairTone: rgb(dyed ? a.hairColour : "#2b1d15"),
        browTone: brow,
        hairLevel: dyed ? levels[hair] || 0.1 : 0,
        hairFade: Number(dyed && part === "long01"),
        warpaint: new T.Vector4(...rgb(stripeColour || "#000000"), ["band", "slash"].indexOf(stripe) + 1),
        wear,
        brawn,
        flexed,
        elbow: pivots[6],
        kind: part
          ? part === hair
            ? 4
            : part === browShape
              ? 6
              : part === lashes
                ? 7
                : 3
          : a.official
            ? 5
            : kind,
      };
      const mat = new T.ShaderMaterial({
        defines: sculpted
          ? { BODY: 1, SCULPT: 1 }
          : part
            ? { ...(styles[part] && { LOCKS: 1 }), ...(styles[part]?.ribbon && { RIBBONS: 1 }) }
            : { BODY: 1 },
        uniforms: Object.fromEntries(Object.entries(uniforms).map(([key, value]) => [key, { value }])),
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
        ...(part === browShape || part === lashes ? inked : {}),
        ...(part && part === hair && !styles[part]?.thick ? softEdges : {}),
      });
      let shape = geo;
      if (!part && !sculpted) {
        shape = await sculpt(geo, model, moved, figure);
        shape.setAttribute("crown", new T.BufferAttribute(crown, 1));
      } else if (part) {
        // What is on the head goes where this head has taken the skin.
        shape = geo.clone();
        const at = shape.attributes.position.array;
        if (part === "low-poly")
          for (let i = 0; i < at.length; i++) at[i] += moved[3 * head.point.length + i];
        else
          carry(
            at,
            await asset([model, part, "follow"].join(), async () =>
              follow(geo.attributes.position.array, pack.position, head.point),
            ),
            moved,
          );
      }
      const mesh = new T.Mesh(shape, mat);
      mesh.frustumCulled = false;
      return mesh;
    }),
  );
  const pivots = await joints;
  const fit = [model, bodyKey(build, size), JSON.stringify(kit)].join();
  const outfit = !sculpted && (await tailored(meshes[0].geometry, figure, fit, kit, pivots, eyeLine));
  if (outfit) meshes[0].geometry.setAttribute("under", outfit.under);
  meshes[0].geometry.userData.waist = waistline(eyeLine);
  const detail = sculpted ? { set() {}, dispose() {} } : bodyDetail(meshes[0], model);
  const gear = !sculpted && !a.official && waistGear(a.attire, model, meshes[0].geometry, drawn.joints);
  const bootsMaterial = new T.ShaderMaterial({
    defines: { BOOTS: 1 },
    uniforms: meshes[0].material.uniforms,
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
  });
  const pair = new T.Mesh(
    await asset([model, sculpted ? "" : build, "boots"].join(), async () => boots(pivots, body.scale)),
    bootsMaterial,
  );
  pair.frustumCulled = false;
  body.add(...meshes);
  // A sculpt brings its own boots.
  if (!sculpted) body.add(pair);
  if (outfit) {
    const clothes = new T.Mesh(
      outfit.geometry,
      new T.ShaderMaterial({
        defines: { BODY: 1, CLOTH: 1 },
        uniforms: meshes[0].material.uniforms,
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
      }),
    );
    clothes.name = "Ring gear";
    // Whatever goes on over it can be shared by everybody it fits alike.
    clothes.userData.fit = fit;
    clothes.frustumCulled = false;
    body.add(clothes);
  }
  if (gear) {
    const fabric = new T.Mesh(
      gear.geometry,
      new T.ShaderMaterial({
        defines: { GEAR: 1 },
        uniforms: meshes[0].material.uniforms,
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
      }),
    );
    fabric.frustumCulled = false;
    body.add(fabric);
  }
  // Each part can also be drawn from the key light, as a silhouette.
  for (const part of body.children) {
    const { defines, uniforms } = part.material;
    part.layers.enable(castLayer);
    part.userData.lit = part.material;
    part.userData.cast = new T.ShaderMaterial({
      defines,
      uniforms,
      vertexShader,
      fragmentShader: castShader,
      side: T.DoubleSide,
    });
  }
  function drape(pose, t, opponent) {
    if (gear) gear.update(drawn.matrices, drawn.joints, pose, t, body, opponent);
  }
  return {
    drape,
    setDetail: detail.set,
    body,
    rig: { scale: body.scale, joints: pivots, bones: palette },
    // What is printed on the gear, for the coat that goes over it.
    printed,
    // What the skin and everything sewn to it is drawn on.
    drawn,
    joint(index, out = new T.Vector3()) {
      return out.copy(pivots[index]).applyMatrix4(palette[index]);
    },
    // The arena turns on its show lighting and wets the skin as a match
    // goes on. The creation form keeps its even studio light.
    // Pass the lamp's depth map and matrix to add cast shadows.
    light(share, wet, shadow) {
      stage.set(share, wet, shadow ? 0.78 : 0);
      meshes[0].material.uniforms.shadowMap.value = shadow ? shadow.map : null;
      if (shadow) toLight.copy(shadow.matrix);
    },
    // The stage lights and follow spot on somebody walking out. `near` is how
    // much of the stage's colour still reaches them.
    tint(colour, amount, near = 1) {
      gel.set(...(colour ?? [0, 0, 0]).map((n) => n * near), colour ? amount : 0);
    },
    dispose() {
      if (gear) gear.geometry.dispose();
      if (kit.mask) outfit?.geometry.dispose();
      // The body itself is let go below, at both distances.
      if (!sculpted) for (const { geometry } of meshes.slice(1)) geometry.dispose();
      detail.dispose();
      printed.dispose();
      for (const part of body.children) {
        part.userData.lit.dispose();
        part.userData.cast.dispose();
      }
    },
    update(pose, side, t = 0, paired = false) {
      const blink = Math.pow(Math.max(0, Math.cos(1.79 * t + phase)), 370);
      // Lids close quickly and reopen before the brow and jaw relax.
      // Sample the contact envelope directly so paused seeks are repeatable.
      const reaction = T.MathUtils.clamp(pose.hitReaction || 0, 0, 1);
      expression.set(
        Math.max(
          Math.min(1, blink + Math.abs(pose.nod) * 1.72),
          T.MathUtils.smoothstep(reaction, 0.24, 0.75),
        ),
        0.33 + 0.21 * Math.sin(5 * t + phase) + Math.abs(pose.nod),
        reaction,
      );
      const exertion = pose.exertion || 0;
      load.fromArray(pose.tension);
      expression.y += 0.27 * exertion + Math.max(load.x, load.y) * 0.24;
      const contract = (i) =>
        Math.min(
          1,
          Math.max(0, (0.61 - pose.hands[i].distanceTo(new T.Vector3(i ? -0.22 : 0.22, 0.51, 0))) * 2.7),
        );
      effort.set(
        (0.006 + 0.005 * exertion) * Math.sin(t * (4.24 + exertion) + phase) + 0.002,
        contract(0),
        contract(1),
      );
      body.position.set(pose.x * (side ? -1 : 1), pose.y * body.scale.y, pose.z * (side ? -1 : 1));
      body.rotation.y = ((side ? -1 : 1) * Math.PI) / 2 + pose.yaw;
      poseRig(palette, pivots, pose);
      toes.fromArray(pose.flex ?? [0, 0]);
      drawn.update(palette);
      // How far each hip and knee is bent, which is what gathers the cloth.
      const bent = (i, j) => {
        const [p, q] = [palette[i].elements, palette[j].elements];
        return T.MathUtils.clamp(0.9 * (1 - p[4] * q[4] - p[5] * q[5] - p[6] * q[6]), 0, 1.3);
      };
      flexed.set(bent(0, 8), bent(0, 14), bent(8, 9), bent(14, 15));
      if (hair === "long01") {
        nape.copy(pivots[3]).applyMatrix4(palette[3]);
        fall.fromArray(hairFall(palette[2], body.position.y + nape.y * body.scale.y));
      }
      if (paired) body.updateMatrix();
      else drape(pose, t);
    },
  };
}

// A single front-facing camera for the creation form. Use the same fit, material
// and skeleton as in the broadcast, without creating the arena or playing sound.
export function studioCamera() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) throw Error("WebGL2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setSize(720, 710, false);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 720 / 710, 0.1, 10);
  camera.position.set(0.03, 1.15, 3.94);
  camera.lookAt(0, 0.94, 0);
  const preview = stance();
  return async (look, current, turned = false) => {
    const actor = await wrestler({ look, name: look.name });
    if (!current()) {
      actor.dispose();
      return;
    }
    actor.setDetail(true);
    actor.update(preview, 0);
    actor.body.rotation.y = 0.32 + (turned ? Math.PI : 0);
    scene.add(actor.body);
    renderer.render(scene, camera);
    scene.remove(actor.body);
    actor.dispose();
    return canvas;
  };
}
