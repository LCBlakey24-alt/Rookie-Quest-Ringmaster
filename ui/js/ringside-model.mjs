// The body and finger matrices carry bind-space vertices into the wrestler's local space.
// Each wrestler owns one palette. Geometry and texture uploads are shared by the cast.
import * as T from "../vendor/three/three.module.min.js";
import { stance, poseRig } from "./ringside-pose.mjs";
import { waistGear } from "./ringside-gear.mjs";
import { bodyDetail } from "./ringside-detail.mjs";
import { castLayer, gelLight, keyLight } from "./ringside-keylight.mjs";
import { boots } from "./ringside-boots.mjs";
import { jointCount } from "./ringside-hands.mjs";
import { girth, physique, roundJoints, roundUniforms, skullWidth } from "./ringside-physique.mjs";
import { skinPixels, spreadSkin } from "./ringside-skin.mjs";
import { sculptFor } from "./ringside-sculpt.mjs";
import { hairFall, hairUniforms, hairVertex } from "./ringside-hair.mjs";
import { wearFragment, wears, wearUniforms, wearVertex } from "./ringside-wear.mjs";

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
uniform mat4 bones[${jointCount}];
uniform vec3 expression;
uniform vec3 effort;
uniform vec2 load;
uniform float eyeLine, kind, mask, skull;
#if defined(BODY) || defined(BOOTS)
attribute vec4 weights, joints;
#endif
#ifdef BOOTS
attribute vec3 fold;
uniform vec2 toes;
#endif
#ifdef BODY
${roundUniforms}
#endif
#if defined(BODY) && !defined(SCULPT)
attribute vec4 tone;
// Where each point sits on the packed body, before the build shapes it.
attribute vec3 rest;
varying vec4 hue;
${wearUniforms}
#endif
#if !defined(BODY) && !defined(BOOTS) && !defined(GEAR)
#define HAIR
${hairUniforms}
#endif
varying vec3 bind, n, world;
varying vec2 tc;
void main(){
  #if defined(BODY) || defined(BOOTS)
  mat4 bone=bones[int(joints.x)]*weights.x+bones[int(joints.y)]*weights.y+
           bones[int(joints.z)]*weights.z+bones[int(joints.w)]*weights.w;
  #ifdef BODY
  bone=rounded(bone);
  #endif
  #elif defined(GEAR)
  mat4 bone=mat4(1.);
  #else
  mat4 bone=bones[4];
  #endif
  #if defined(BODY) && !defined(SCULPT)
  vec3 origin=rest;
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
    hue=tone;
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
      if(kind==6.){
        shaped.y-=furrow;
        shaped.x-=origin.x*pinch*.085*wince;
        shaped.z+=pinch*.003*wince;
      }
    #endif
  }
  #endif
  #ifdef HAIR
  shaped.x*=skull;
  ${hairVertex}
  #endif
  vec4 here=modelMatrix*bone*vec4(shaped,1.);
  #ifdef HAIR
  // Lay what reaches the mat along it.
  if(strands>0.)here.y=max(here.y,fall.w+.02*(eyeLine-origin.y));
  #endif
  // normalMatrix accounts for the build's non-uniform scale. Return
  // to world space for the arena lights, which do not orbit with the camera.
  n=(normalMatrix*mat3(bone)*facing)*mat3(viewMatrix);
  world=here.xyz;
  gl_Position=projectionMatrix*viewMatrix*here;
}`;

// Stadium key, cool backlight and warm kicker. Suit lines use rest coordinates
// so they stay sewn to the fabric as elbows, hips and shoulders rotate.
const fragmentShader = `
uniform sampler2D albedo, surfaceTile;
uniform vec3 expression;
uniform vec3 primary, accent, tape, complexion, neckline;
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
uniform float hairLevel, hairFade;
#if defined(BODY) && !defined(SCULPT)
varying vec4 hue;
uniform vec4 warpaint;
${wearUniforms}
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
#if defined(BODY) && !defined(SCULPT)
${wearFragment}
#endif
float band(float v,float r){return 1.-smoothstep(r,r+max(.0008,fwidth(v)),abs(v));}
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
  float sheen=.36, detail=tile.a;
  // The overhead lamps also show in the eyes, hair and the stitched trim.
  // Keep the reflection independent of the pigment beneath it.
  float cornea=0.;
  float strands=0.;
  float eyeLamp=0.;
  float skin=0.;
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
  c=mix(leather,kind==5.?vec3(.092,.098,.11):primary,max(0.,tc.x));
  if(kind!=5.&&tc.x>0.){
    // Behind the toe cap this is the leather of the shaft painted on the leg.
    vec3 ink=vec3(.055,.061,.082);
    vec3 shaft=wear>.5?(kind==1.?ink*1.5:mix(ink,primary,.86)):mix(ink,primary,.65);
    if(abs(bind.x)>(wear>.5?.247:.239))shaft=wear>.5&&kind==1.?primary:ink;
    if(wear>.5&&abs(abs(bind.x)-.247)<.004)shaft=accent;
    c=mix(c,shaft,smoothstep(.1,.5,tc.x));
  }
  c=mix(c,kind==5.?vec3(.16,.17,.19):accent,tc.y);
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
  #elif defined(BODY)
  float x=abs(bind.x), y=bind.y,z=bind.z;
  float face=y-eyeLine;
  float arm=x+.16*y;
  vec3 ink=vec3(.055,.061,.082);
  // The packed diffuse maps end at different heights below the chin.
  // Extend the last painted skin tone into the scoop, even across UV seams.
  float neckFill=x>.20 ? 0. : 1.-smoothstep(-.17,-.14,face);
  bool suited=wear<.5||kind==5.;
  if(suited)c=mix(tex.rgb,neckline,neckFill)*complexion;
  else{
    // Trust the painted map only where a whole triangle has paint under it.
    float whole=hue.a>.995?1.:smoothstep(.5,1.,hue.a)*smoothstep(.07,.13,max(tex.r,max(tex.g,tex.b)));
    if(z<.075||face<-.15){
      // Bare paper and dark seam lines were hidden by the singlet's collar.
      float light=dot(tex.rgb,vec3(.33))/max(dot(hue.rgb,vec3(.33)),.004);
      whole*=smoothstep(.45,.75,light)*(1.-smoothstep(.58,.72,tex.b/max(tex.r,.004)));
      whole*=1.-neckFill;
    }
    c=mix(hue.rgb,tex.rgb,whole)*complexion;
  }
  // Keep the exposed skin and its response separate from the ring gear.
  skin=1.;
  float lid=0.;
  if(face>-.132&&z>.095){
    float socket=length(vec2((x-.034)*.67,face));
    c*=.82+.19*smoothstep(.009,.029,socket);
    lid=(1.-smoothstep(.005,.012,abs(face)))*(1.-smoothstep(.011,.019,abs(x-.035)));
    c*=1.-.49*lid*smoothstep(.38,1.,expression.x);
    float lip=length(vec2(x*.265,face+.065));
    c*=.87+.13*smoothstep(.002,.009,lip);
    float cheek=length(vec2((x-.062)*.65,face+.036));
    c*=vec3(1.,.955,.939)+vec3(.042,.014,.013)*smoothstep(.014,.058,cheek);
    c*=.845+.155*smoothstep(.0,.021,abs(face-.03)+.38*abs(x-.035));
  }
  // Scoop the front of the singlet. Evaluate the two bound edges
  // in rest space to keep them continuous around a turning shoulder.
  float neck=eyeLine-.156-.107*(1.-smoothstep(.025,.134,x))*smoothstep(-.043,.107,z);
  float neckDepth=neck-y;
  float welt=min(neckDepth,.288-arm);
  if(kind==5. && y<=eyeLine-.156){
      if(y<=.028 || (arm>.288 && x<.344)){c=ink;skin=0.;}
      else if(arm<=.288){
        skin=0.;
        c=mix(vec3(.085,.086,.108),vec3(.95),smoothstep(-.14,.14,cos(118.*x)));
        if(y<.075||y>eyeLine-.195)c=ink;
        if(bind.x>.072&&bind.x<.139&&abs(y-.445)<.041&&z>.0)c=vec3(.85,.66,.26);
      }
    }else if(kind==5. || neckDepth<0.) {
    if(mask>.5&&face>-.121){
      vec2 p=vec2(x-.034,face);
      float eye=length(p/vec2(.027,.013));
      float mouth=length(vec2(x,face+.061)/vec2(.037,.023));
      if(z<.115||(eye>1.&&mouth>1.)){
        c=primary;
        if(z>.1){
          if(eye<1.34||mouth<1.24)c=ink;
          float wing=face-1.14*x+.004;
          if(face>.002&&wing<.015&&wing>-.049)c=ink;
          if(face>.008&&wing<.009&&wing>-.038)c=accent;
          if(abs(face+.054-.38*x)<.006&&x>.041)c=accent;
        }
        if(z<.11&&abs(face+.012)<.005)c=accent;
        skin=0.;
        sheen=.85;
      }
    }else if(beard>.0&&z>.067&&face<-.02){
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
  }else if((y>.045&&arm>.288)||x>.47){
    if(elbowPad(bind)>.5){
      skin=0.;
      float out_=length(vec3(x,y,z)-elbow);
      c=out_>.05?accent:ink*1.4*(.93+.1*detail);
      sheen=.24;
    }
    // Wrap the wrist perpendicular to the forearm. Leave the moving
    // fingers exposed and keep the fabric fixed in bind space.
    float along=dot(vec3(x,y,z)-wrist,forearm);
    if(x>.44&&along>-.093&&along<.061){
      skin=0.;
      c=tape*(.81+.12*detail+.055*sin(456.*along+21.*x));
      if(band(along+.087,.005)+band(along-.055,.004)>.5)c=ink;
      if(band(along+.067,.004)>.5)c=accent;
    }
  }else if(!suited){
    float covered=dress(bind,ink,c,sheen,detail);
    skin=1.-covered;
  }else{
    skin=0.;
    sheen=.36;
    float stripe=abs(x-.138+.012*sin(10.*y));
    c=primary;
    if(kind==1.){
      c=mix(ink,primary,1.-smoothstep(.018,.043,stripe));
      if(abs(y-.20-.35*x)<.011)c=accent;
    }else if(kind==2.){
      float lapel=abs(x-.081-.031*sin(6.*y));
      float vine=lapel+.012*cos(71.*y+x*66.);
      c=mix(primary,accent,band(vine-.023,.003)+.8*band(lapel-.04,.003));
      if(x<.003)c=accent;
    }else{
      float chevron=y-.289-.72*x;
      if(abs(chevron)<.059)c=ink;
      if(abs(chevron-.032)<.025)c=accent;
      if(x>.144&&y<.39)c=ink;
      if(stripe<.007&&y<.30)c=accent;
    }
    if(abs(y-.04)<.038)c=ink;
    if(y<-.045){
      float a=abs(x-.13);
      if(a>.061)c=ink;
      if(abs(a-.066)<.009)c=primary;
      if(abs(y+.18-.56*a)<.011)c=accent;
    }
    if(y<-.35){
      c=ink;
      if(y<-.526&&y>-.96){
        c=mix(ink,primary,.65);
        if(x>.239)c=ink;
        if(y>-.556)c=accent;
        if(z>.067&&abs(x-.214)<.025&&abs(sin(165.*y+24.*x))<.39)c=vec3(.63);
      }
      if(y<-.96)c=ink;
    }
    // Studio sets keep their trim, boot and fabric treatments when recoloured.
    if(costume>0.){
      float panel=abs(x-(.137-.02*sin(10.*y)-.065*min(y,0.)));
      if(y>-.52){
        c=primary;
        if(panel<.025)c=ink;
        if(panel<.008)c=accent;
        sheen=.53;
        if(costume==2.){
          float piping=abs(x-.12-.035*sin(10.*y));
          if(piping<.018||x<.004)c=accent;
        }
        if(costume==3.){
          c=ink;
          float edge=x-.153-.028*sin(y*41.);
          if(edge>0.&&y<.04)c=mix(primary,ink,.42);
          if(abs(edge)<.005&&y<.04)c=primary;
          if(y>.556&&abs(y-.57-x*.48)<.011)c=primary;
          sheen=.53;
        }
      }else{
        c=costume==2.?accent:ink;
        if(y<-.965)c=ink;
        if(z>.06&&abs(x-.214)<.029&&abs(sin(154.*y+19.*x))<.47)c=primary;
      }
    }
    if(attire>0.&&y>.002&&y<.082){
      c=ink;
      if(abs(y-.041)<.024)c=attire==1.?primary:accent;
      if(abs(abs(y-.041)-.031)<.004)c=accent;
      if(z>.07&&x<.039)c=x>.031||abs(y-.041)>.021?accent:ink;
    }
    // Bound collar and armholes, with piping inside the seam. Filter
    // out the ribs and individual threads before they shimmer at distance.
    float edge=1.-smoothstep(.015,.019,welt);
    float thread=x*622.+z*319.+y*137.;
    float knit=y*267.+x*153.;
    float stitch=band(welt-.011,.0017);
    float rib=sin(knit)*(1.-smoothstep(1.,3.1,fwidth(knit)));
    c=mix(c,mix(ink,primary,.24),edge);
    c=mix(c,accent,stitch*(.63+.2*sin(thread)*(1.-smoothstep(.7,3.,fwidth(thread)))));
    c*=.95+.084*detail+.033*rib;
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
  // Soften the throat shadow below the chin.
  float underChin=(1.-smoothstep(.065,.114,x))*smoothstep(-.267,-.147,face)
              *(1.-smoothstep(-.133,-.095,face))*smoothstep(.0,.115,z);
  c*=1.-.25*underChin;
  N=relief(N,(tile.rg*2.-1.)*mix(.084,.143,skin));
  if(!suited){
    // Press the muscle lines into bare skin and let a little shade settle in.
    float line=anatomy(bind)*skin*(1.-smoothstep(.29,.325,arm))*(1.-smoothstep(-.17,-.13,face));
    N=pressed(N,-.001*line);
    c*=1.-.072*line;
    if(eyeLine<.8&&skin>.5&&z>.05){
      float areola=length(vec2(x-.108,(y-.392)*1.12));
      c*=mix(vec3(1.),vec3(.72,.56,.52),1.-smoothstep(.0095,.0135,areola));
    }
  }
  sheen=mix(sheen,(.119+.068*tone+.049*pigment+.034*pores)*(1.-.72*lid*expression.x),skin);
  detail=mix(detail,.5,skin);
  #else
    if(tex.a<.32)discard;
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
      if(hairLevel>0.)c=mix(browTone*1.12,tex.rgb,.14+.12*detail);
      else c=mix(vec3(.17,.114,.084),tex.rgb,.59+.17*detail);
      sheen=.03;
    }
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
  float wrap=max(0.,(k+.32)/1.32);
  vec3 diffuse=c*(vec3(.48,.495,.52)*house+vec3(.63,.60,.56)*truss*wrap+(.082+bounce)*N.y);
  diffuse+=c*vec3(.08,.018,.008)*(1.-wrap);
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
}`;

// The lamp's view only needs the silhouette, with hair cards cut out.
const castShader = `
uniform sampler2D albedo;
varying vec2 tc;
void main(){
  #if !defined(BODY) && !defined(BOOTS) && !defined(GEAR)
  if(texture2D(albedo,tc).a<.32)discard;
  #endif
  gl_FragColor=vec4(1.);
}`;

const rgb = (code) => new T.Color(code).convertLinearToSRGB();
const women = new Set([2, 6, 8, 10, 14, 18, 22, 25, 30, 32, 36, 37, 38, 41, 42]);

// Combine five sparse MakeHuman feature groups once at casting time. Keep
// geometry shared for accessories. Only the body's positions and normals vary.
export function likeness(actor) {
  const a = actor.look;
  const key = a.photo || actor.uid || actor.name || "official";
  let seed = 2166136261;
  for (const ch of key) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
  function pick() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const cast = {
    RM001: [-0.19, 0.49, 0.2, 0.56, 0.1],
    RM002: [-0.36, 0.19, -0.28, -0.06, 0.03],
    RM003: [0.97, 0.3, 0.46, 0.39, 0.62],
    RM004: [0.87, -0.29, 0.72, 0.04, 0.48],
    RM005: [0.39, -0.21, 0.38, 0.59, 0.19],
    RM006: [-0.18, 0.74, -0.14, 0.15, 0.06],
    RM007: [0.99, 0.53, 0.31, -0.1, 0.69],
    RM008: [-0.24, 0.22, 0.19, 0.64, 0.06],
    official: [0.04, -0.51, 0.29, -0.03, 0.37],
    rush: [-0.18, 0.65, 0.08, 0.5, 0.07],
    frost: [0.16, -0.43, 0.05, -0.05, 0.1],
    summit: [0.92, 0.47, 0.62, 0.42, 0.25],
  };
  return {
    features: cast[key] || [
      pick() * 0.98 - 0.37,
      pick() * 1.3 - 0.56,
      pick() - 0.36,
      pick() - 0.28,
      pick() * 0.57,
    ],
    phase: pick() * 6.28,
  };
}
async function sculpt(geo, model, features, build, pivots) {
  const file = model + "-face.bin";
  const data = await asset(file, async () => new Int16Array(await (await read(file)).arrayBuffer()));
  const { attributes: packed, index } = geo;
  const figure = await asset(model + "-" + build, async () =>
    physique(
      {
        position: packed.position.array,
        normal: packed.normal.array,
        joints: packed.joints.array,
        weights: packed.weights.array,
        index: index.array,
      },
      pivots.map((v) => v.toArray()),
      model === "female",
      build,
    ),
  );
  const shape = geo.clone(),
    { position, normal } = shape.attributes;
  let offset = 0;
  for (const strength of features) {
    const count = data[offset++];
    for (let i = 0; i < count; i++) {
      const v = data[offset++] * 3;
      for (let j = 0; j < 3; j++) position.array[v + j] += (strength * data[offset++]) / 30000;
      for (let j = 0; j < 3; j++) normal.array[v + j] += (strength * data[offset++]) / 12000;
    }
  }
  // The features sit on the packed head. Keep them, and the paint, there.
  shape.setAttribute("rest", position.clone());
  for (let i = 0; i < position.array.length; i++) {
    position.array[i] += figure.position[i] - packed.position.array[i];
    normal.array[i] += figure.normal[i] - packed.normal.array[i];
  }
  shape.normalizeNormals();
  return shape;
}

export function buildWidth({ build }) {
  return girth[build] ?? girth.Athletic;
}

export async function wrestler(actor) {
  const { features, phase } = likeness(actor);
  const surfaceTile = await asset("surfaceTile", async () => microSurface());
  const expression = new T.Vector3(),
    effort = new T.Vector3(),
    load = new T.Vector2(),
    toes = new T.Vector2(),
    turns = Array.from({ length: 17 }, () => new T.Vector4()),
    cap = new T.Vector2(),
    stage = new T.Vector3(),
    // Off until somebody walks out. A new Vector4 would start fully on.
    gel = new T.Vector4(0, 0, 0, 0),
    fall = new T.Vector4(1, 0, 0, -9),
    nape = new T.Vector3(),
    toLight = new T.Matrix4();
  const a = actor.look,
    id = Number(actor.uid?.slice(2));
  const model = a.frame || (women.has(id) || a.photo === "rush" ? "female" : "male");
  const shade = parseInt(a.skin.slice(1, 3), 16);
  const dark = shade < 156;
  const hair = { Crest: id === 5 || id === 1 ? "afro01" : "short01", Crop: "short04", Long: "long01" }[
    a.hair
  ];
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
  const levels = { short01: 0.105, short04: 0.139, long01: 0.131, afro01: 0.034 };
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
  const complexion = new T.Vector3().setScalar(
    dark ? Math.max(0.74, shade / 122) : Math.min(1.04, shade / 223),
  );
  // Mean RGB at the throat on the four MakeHuman diffuse maps.
  const neck =
    model === "male" ? (dark ? [78, 48, 34] : [223, 167, 133]) : dark ? [100, 60, 42] : [217, 176, 148];
  const neckline = new T.Vector3(...neck).multiplyScalar(1 / 255);
  // Women carry less definition, and only at the midriff and thighs.
  const brawn = ({ Lean: 1, Heavy: 0.34 }[a.build] ?? 0.86) * (model === "female" ? 0.55 : 1);
  const parts = ["", "low-poly", "eyebrow005", ...(hair ? [hair] : [])];
  const joints = asset(model + ".json", async () =>
    (await (await read(model + ".json")).json()).map((p) => new T.Vector3(...p)),
  );
  const sculpted = await sculptFor(actor, await joints);
  const meshes = await Promise.all(
    (sculpted ? [""] : parts).map(async (part) => {
      const [geo, map, pivots] = sculpted
        ? [sculpted.geometry, sculpted.map, await joints]
        : await Promise.all([
            geometry(model + (part ? "-" + part : ""), !part),
            texture(part || model + (dark ? "-dark" : "-light")),
            joints,
          ]);
      const wrist = pivots[7],
        forearm = wrist.clone().sub(pivots[6]).normalize();
      const uniforms = {
        bones: palette,
        turns,
        cap,
        expression,
        effort,
        load,
        toes,
        stage,
        gel,
        fall,
        strands: Number(part === "long01"),
        shadowMap: null,
        toLight,
        wrist,
        forearm,
        albedo: map,
        surfaceTile,
        primary: rgb(primary),
        accent: rgb(accent),
        tape: rgb(tape),
        complexion,
        neckline,
        eyeLine: model === "male" ? 0.757 : 0.824,
        skull: skullWidth(a),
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
        pads: a.pads ?? 0,
        elbow: pivots[6],
        kind: part ? (part === hair ? 4 : part === "eyebrow005" ? 6 : 3) : a.official ? 5 : kind,
      };
      const mat = new T.ShaderMaterial({
        defines: sculpted ? { BODY: 1, SCULPT: 1 } : part ? {} : { BODY: 1 },
        uniforms: Object.fromEntries(Object.entries(uniforms).map(([key, value]) => [key, { value }])),
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
      });
      const shape =
        part || sculpted
          ? geo
          : await sculpt(geo, model, features, a.build in girth ? a.build : "Athletic", pivots);
      if (!part && !sculpted && wear && map?.image)
        shape.setAttribute(
          "tone",
          await asset(model + dark + "-tone", async () => spreadSkin(geo, skinPixels(map.image))),
        );
      const mesh = new T.Mesh(shape, mat);
      mesh.frustumCulled = false;
      return mesh;
    }),
  );
  const pivots = await joints;
  const detail = sculpted ? { set() {}, dispose() {} } : bodyDetail(meshes[0], model);
  const gear = !sculpted && !a.official && waistGear(a.attire, model, meshes[0].geometry);
  const bootsMaterial = new T.ShaderMaterial({
    defines: { BOOTS: 1 },
    uniforms: meshes[0].material.uniforms,
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
  });
  const pair = new T.Mesh(await asset(model + "-boots", async () => boots(pivots)), bootsMaterial);
  pair.frustumCulled = false;
  body.add(...meshes);
  // A sculpt brings its own boots.
  if (!sculpted) body.add(pair);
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
  // A sculpt is already as broad as it should be.
  const bulk = sculpted ? 1 : buildWidth(a);
  body.scale.set(bulk, model === "female" ? 0.93 : 1, 1);
  function drape(pose, t, opponent) {
    if (gear) gear.update(palette, pivots, pose, t, body, opponent);
  }
  return {
    drape,
    setDetail: detail.set,
    body,
    rig: { scale: body.scale, joints: pivots, bones: palette },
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
      detail.dispose();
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
      roundJoints(palette, turns, cap);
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
  return async (look, current) => {
    const actor = await wrestler({ look });
    if (!current()) {
      actor.dispose();
      return;
    }
    actor.setDetail(true);
    actor.update(preview, 0);
    actor.body.rotation.y = 0.32;
    scene.add(actor.body);
    renderer.render(scene, camera);
    scene.remove(actor.body);
    actor.dispose();
    return canvas;
  };
}
