// A single display pass for the ring feed. The HUD is drawn afterwards.
// Keep the focal band deep enough for both wrestlers and the official,
// then soften the crowd with a depth-tested disc. The same pass shades
// creases and contacts from the depth buffer, drops the house lights
// around the ring and grades the picture. No previous frame or random
// sample is involved, even when visiting the same hit in Orbit.
import * as T from "../vendor/three/three.module.min.js";
import { houseColour, pools, show } from "./ringside-show.mjs";

const reconstruct = `
uniform sampler2D depths;
uniform float nearPlane, farPlane;
uniform vec2 pixel, lens;
varying vec2 uv0;
float distanceAt(vec2 uv) {
  float z=texture2D(depths,uv).r;
  return nearPlane*farPlane / (farPlane-z*(farPlane-nearPlane));
}
// The same point in the camera's own axes, in metres. The depth buffer is
// read at the centre of a texel, so the point is placed there too.
vec3 eye(vec2 uv){
  uv=(floor(uv/pixel)+.5)*pixel;
  float d=distanceAt(uv);
  return vec3((uv*2.-1.)/lens*d,-d);
}`;

// How much of the hemisphere above a surface is closed off by what is
// next to it: an arm against the ribs, two bodies in a hold, a boot on
// the canvas. Normals come from the nearer of each pair of neighbours so
// a silhouette does not borrow the slope of the wall behind it. A fixed
// four-by-four pattern on the screen turns the taps, so the same pixel
// always gets the same answer and a paused frame never crawls. The
// display pass averages each tile, which holds every turn once.
const contactShader = `${reconstruct}
float half2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
float tile(vec2 a){return half2(.5*a)*.25+half2(a);}
void main(){
  // A half-resolution pixel is centred on a corner shared by four depth
  // texels. Step inside one of them so every read is unambiguous.
  vec2 at=uv0+.5*pixel;
  vec3 p=eye(at);
  float open=1.;
  if(-p.z<34.){
    vec3 r=eye(at+vec2(pixel.x,0.)),l=eye(at-vec2(pixel.x,0.));
    vec3 u=eye(at+vec2(0.,pixel.y)),d=eye(at-vec2(0.,pixel.y));
    vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l;
    vec3 dy=abs(u.z-p.z)<abs(p.z-d.z)?u-p:p-d;
    vec3 N=normalize(cross(dx,dy));
    const float reach=.27;
    float span=clamp(reach*lens.y*.5/(pixel.y*-p.z),2.5,46.);
    float turn=6.2832*tile(gl_FragCoord.xy);
    float start=tile(gl_FragCoord.yx+2.);
    float closed=0.;
    for(int i=0;i<12;i++){
      float f=(float(i)+.1+.8*start)/12.;
      float a=turn+f*15.08;
      vec3 q=eye(at+vec2(cos(a),sin(a))*sqrt(f)*span*pixel)-p;
      float far=dot(q,q);
      closed+=max(0.,dot(N,q)-.014+.004*p.z)/sqrt(far+.0006)*(1.-smoothstep(reach*reach,4.*reach*reach,far));
    }
    open=clamp(1.-.16*closed,0.,1.);
  }
  gl_FragColor=vec4(open,open,open,1.);
}`;

const fragmentShader = `${reconstruct}
uniform sampler2D feed, shade;
uniform float focus, aperture;
uniform mat4 toWorld, toHall;
uniform vec3 stage;
uniform vec4 spot, house;
uniform float drift, stand, lift;
uniform vec3 uplight;
// Soft pools from the audience lamps, as in poolLight().
float poolLight(vec2 at){
  float a=atan(at.x,at.y),r=length(at);
  float one=.5+.5*cos(5.*a+.31*r+.23*drift),two=.5+.5*cos(7.*a-.24*r-.17*drift);
  float near=1.-smoothstep(5.,${pools.reach.toFixed(3)},length(at-vec2(0.,stand)));
  return mix(${pools.low.toFixed(3)},${pools.high.toFixed(3)},one*(.35+.65*two))*(1.+${pools.glow.toFixed(3)}*near);
}
float light(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// Average the half-resolution shading over its dither tile. A tap from
// the far side of a silhouette counts for little, so a wrestler does not
// wear a dark outline on the crowd behind. A tap further along the same
// sloping surface counts in full, or the tile would show through.
float contact(float here){
  float total=0.,weight=0.;
  // Four taps on texel corners read one whole four-by-four tile.
  vec2 corner=floor(uv0/(2.*pixel)+.5);
  float slack=.03+.014*here;
  for(int i=0;i<4;i++){
    vec2 uv=(corner+vec2(i<2?-1.:1.,i==0||i==2?-1.:1.))*2.*pixel;
    float w=1.-.998*smoothstep(slack,3.*slack,abs(distanceAt(uv+.5*pixel)-here));
    total+=texture2D(shade,uv).r*w;
    weight+=w;
  }
  return total/weight;
}
// Skin throws light back into its own folds, so a crease between the shoulder
// blades turns a deeper red-brown, not black. Cooler, darker surfaces do not.
vec3 folded(float open,vec3 c){
  float flesh=smoothstep(.12,.34,(c.r-c.b)/max(c.r,.02))*smoothstep(.06,.2,c.r);
  float v=mix(open,.3+.7*open,flesh);
  vec3 a=2.0404*c-.3324,b=.6417-4.7951*c,d=2.7552*c+.6903;
  return mix(vec3(v),max(vec3(v),((v*a+b)*v+d)*v),flesh);
}
void main(){
  vec3 c=texture2D(feed,uv0).rgb;
  float distance=distanceAt(uv0);
  float blur=aperture*smoothstep(focus+1.35,focus+6.8,distance);
  if(blur>.52){
    // Reject foreground taps so the wrestlers never bleed into the seats.
    vec3 total=c;
    float weight=1.;
    vec2 turn=vec2(1.,0.);
    for(int i=0;i<12;i++){
      turn=mat2(-.73737,.67549,-.67549,-.73737)*turn;
      vec2 pos=uv0+pixel*turn*sqrt((float(i)+.5)/12.)*blur;
      float w=smoothstep(focus+.72,focus+1.44,distanceAt(pos));
      total+=texture2D(feed,pos).rgb*w;
      weight+=w;
    }
    c=total/weight;
  } else {
    // Only soften high-contrast stair steps. Keep fabric and skin detail.
    vec2 p=.62*pixel;
    vec3 a=texture2D(feed,uv0+p).rgb,b=texture2D(feed,uv0-p).rgb;
    vec3 d=texture2D(feed,uv0+vec2(p.x,-p.y)).rgb,e=texture2D(feed,uv0+vec2(-p.x,p.y)).rgb;
    vec3 mean=.25*(a+b+d+e);
    float edge=abs(light(a-b))+abs(light(d-e));
    c=mix(c,mean,.46*smoothstep(.16,.54,edge));
  }
  if(stage.z>0.){
    float raw=texture2D(depths,uv0).r;
    // Lamps, screens and pyro make their own light. Leave them alone.
    // Video walls flag themselves in the spare channel of the feed. A
    // lamp's core is clipped white, which a paper sign never quite is.
    float glow=max(1.-step(.75,texture2D(feed,uv0).a),smoothstep(.965,1.,light(c)));
    c*=mix(vec3(1.),folded(contact(distance),c),.85*(1.-glow));
    // House lights down. The truss lights the ring and spills on to the
    // first rows. A follow spot picks out a wrestler on the ramp.
    vec4 w=toWorld*vec4(uv0*2.-1.,raw*2.-1.,1.);
    vec3 at=w.xyz/w.w;
    vec2 floorAt=(toHall*vec4(at,1.)).xz;
    float lit=1.-smoothstep(stage.x,stage.y,length(floorAt));
    if(spot.z>0.) lit=mix(lit,max(lit,1.-smoothstep(.5*spot.z,1.7*spot.z,length(at.xz-spot.xy))),spot.w);
    // The audience lamps carry one colour across fans, seats and walls.
    vec3 dim=mix(c,vec3(light(c)),house.w)*house.rgb*stage.z*poolLight(floorAt);
    // Lamps on top of the walls wash some roofs.
    dim=min(vec3(1.),dim*mix(lift,1.+uplight.x,smoothstep(uplight.y,uplight.z,at.y)));
    c=mix(mix(dim,c,lit),c,glow);
    // A camera's response: firmer contrast, a little more colour and
    // darker corners. Applied to display values, as the scene is drawn.
    c=mix(c,c*c*(3.-2.*c),.3);
    c=mix(vec3(light(c)),c,1.07);
    vec2 corner=(uv0-.5)*vec2(1.,.8);
    c*=1.-.3*smoothstep(.36,.84,length(corner));
  }
  gl_FragColor=vec4(c,1.);
}`;

// The athlete, crowd and lamp shaders already output display colours.
// Keep Three's built-in materials in that same space when drawing into
// the intermediate RGBA8 target, as on the default sRGB framebuffer.
function displayColour(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <colorspace_fragment>",
    "gl_FragColor = sRGBTransferOETF(gl_FragColor);",
  );
}
// A video wall or strip light is its own lamp. Mark it in the opaque
// feed's unused alpha so the house lights leave it at full brightness.
function selfLit(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <colorspace_fragment>",
    "gl_FragColor = sRGBTransferOETF(gl_FragColor); gl_FragColor.a = .5;",
  );
}

// Beams, sparks and haze add light over what is behind them. Three's additive
// blending adds their alpha as well, so where beams crossed a screen its mark
// was lost and part of the picture went dark with the house. Same light, with
// the alpha left alone.
function keepMark(material) {
  if (material.blending !== T.AdditiveBlending) return;
  material.blending = T.CustomBlending;
  material.blendSrc = T.SrcAlphaFactor;
  material.blendDst = T.OneFactor;
  material.blendSrcAlpha = T.ZeroFactor;
  material.blendDstAlpha = T.OneFactor;
}

// Each room sets how much of its light stays up beyond the ring, `house`, and
// how much more of it falls on the roof, `uplight`. `run` is how much further
// away than usual its stage is.
export function broadcastFocus(renderer, scene, { look = {}, run = 0, last, roof } = {}) {
  const { house = show.house, uplight = 0 } = look;
  const depth = new T.DepthTexture(1280, 720, T.UnsignedIntType);
  // Four samples a pixel, or ropes and hairlines break up into steps and dots.
  const target = new T.WebGLRenderTarget(1280, 720, { depthTexture: depth, samples: 4 });
  // Contact shading is smooth, so half the feed's resolution is enough.
  const shading = new T.WebGLRenderTarget(640, 360, { depthBuffer: false });
  const uniforms = {
    feed: { value: target.texture },
    shade: { value: shading.texture },
    depths: { value: depth },
    pixel: { value: new T.Vector2(1 / 1280, 1 / 720) },
    lens: { value: new T.Vector2(1, 1) },
    toWorld: { value: new T.Matrix4() },
    toHall: { value: new T.Matrix4() },
    spot: { value: new T.Vector4() },
    stage: { value: new T.Vector3(show.pool, show.spill, house) },
    house: { value: new T.Vector4(...houseColour([1, 1, 1]), 0) },
    drift: { value: 0 },
    stand: { value: pools.stage - run },
    lift: { value: 1 },
    uplight: { value: new T.Vector3(uplight, (last?.y ?? 0) + 2.5, roof ?? 9) },
    nearPlane: { value: 0 },
    farPlane: { value: 0 },
    focus: { value: 0 },
    aperture: { value: 0 },
  };
  const pass = (fragmentShader) => {
    const plane = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: "varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader,
      }),
    );
    plane.frustumCulled = false;
    return plane;
  };
  const plane = pass(fragmentShader),
    contacts = pass(contactShader);
  const view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prepared = new WeakSet();
  // Ring hardware can switch to a faded material as a camera passes it.
  // Hook the newly visible variants before their first draw.
  function prepare(object) {
    const m = object.material;
    if (!m || prepared.has(m)) return;
    keepMark(m);
    if (!m.isShaderMaterial) {
      const colour = m.userData.selfLit ? selfLit : displayColour,
        { hook } = m.userData;
      m.onBeforeCompile = hook
        ? (shader) => {
            colour(shader);
            hook(shader);
          }
        : colour;
    }
    prepared.add(m);
  }
  // followSpot is a world position, radius, and eased light amount,
  // or nothing while the action is inside the ring. `stands` is the light on
  // the audience: its colour, how much of their own colour it hides, and how
  // far the pools have drifted, and `lift` how much more of it a shot of the
  // whole building takes in. `hall` is the group the stands and the stage
  // stand in, which is turned to the ring. Exposure stays fixed within a shot.
  return (camera, distance, width, strength, followSpot, stands, hall) => {
    scene.traverseVisible(prepare);
    // Devices on the existing adaptive low-resolution path skip the pass.
    if (width !== target.width) return renderer.render(scene, camera);
    uniforms.focus.value = distance;
    uniforms.aperture.value = strength * T.MathUtils.clamp(11.2 / Math.max(1, distance), 0, 4.9);
    uniforms.nearPlane.value = camera.near;
    uniforms.farPlane.value = camera.far;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const { elements } = camera.projectionMatrix;
    uniforms.lens.value.set(elements[0], elements[5]);
    renderer.setRenderTarget(shading);
    renderer.render(contacts, view);
    renderer.setRenderTarget(null);
    uniforms.toWorld.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    if (followSpot) uniforms.spot.value.copy(followSpot);
    else uniforms.spot.value.set(0, 0, 0, 0);
    if (hall) uniforms.toHall.value.copy(hall.matrixWorld).invert();
    if (stands) {
      uniforms.house.value.set(...stands.colour, stands.cover);
      uniforms.drift.value = stands.drift;
      uniforms.lift.value = stands.lift ?? 1;
    }
    renderer.render(plane, view);
  };
}
