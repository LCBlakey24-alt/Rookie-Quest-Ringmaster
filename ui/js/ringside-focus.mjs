// A single display pass for the ring feed. The HUD is drawn afterwards.
// Keep the focal band deep enough for both wrestlers and the official,
// then soften the crowd with a depth-tested disc. No previous frame or
// random sample is involved, even when visiting the same hit in Orbit.
import * as T from "../vendor/three/three.module.min.js";

const fragmentShader = `
uniform sampler2D feed, depths;
uniform float nearPlane, farPlane, focus, aperture;
uniform vec2 pixel;
varying vec2 uv0;
float distanceAt(vec2 uv) {
  float z=texture2D(depths,uv).r;
  return nearPlane*farPlane / (farPlane-z*(farPlane-nearPlane));
}
float light(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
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

export function broadcastFocus(renderer, scene) {
  const depth = new T.DepthTexture(1280, 720, T.UnsignedIntType);
  const target = new T.WebGLRenderTarget(1280, 720, { depthTexture: depth });
  const uniforms = {
    feed: { value: target.texture },
    depths: { value: depth },
    pixel: { value: new T.Vector2(1 / 1280, 1 / 720) },
    nearPlane: { value: 0 },
    farPlane: { value: 0 },
    focus: { value: 0 },
    aperture: { value: 0 },
  };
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
  const view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prepared = new WeakSet();
  // Ring hardware can switch to a faded material as a camera passes it.
  // Hook the newly visible variants before their first draw.
  function prepare(object) {
    const m = object.material;
    if (!m || m.isShaderMaterial || prepared.has(m)) return;
    m.onBeforeCompile = displayColour;
    prepared.add(m);
  }
  return (camera, distance, width, strength) => {
    scene.traverseVisible(prepare);
    // Devices on the existing adaptive low-resolution path skip the pass.
    if (width !== target.width) return renderer.render(scene, camera);
    uniforms.focus.value = distance;
    uniforms.aperture.value = strength * T.MathUtils.clamp(11.2 / Math.max(1, distance), 0, 4.9);
    uniforms.nearPlane.value = camera.near;
    uniforms.farPlane.value = camera.far;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(plane, view);
  };
}
