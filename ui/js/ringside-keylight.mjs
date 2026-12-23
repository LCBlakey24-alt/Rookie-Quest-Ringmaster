// Cast shadows from the truss key on to the wrestlers themselves: an arm
// over its own chest, one body across the other in a hold. The cast is
// drawn from the lamp into a depth map on every frame, from the poses
// already solved for that frame, so a seek gives the same shadows.
import * as T from "../vendor/three/three.module.min.js";

// The direction to the key, as in the athlete shader.
export const key = new T.Vector3(-0.43, 0.82, 0.58).normalize();
// The map is a square of this half-width around the action, in metres.
export const reach = 2.6;
export const texels = 1024;
// Wrestler meshes opt in to this layer. Nothing else is drawn in the map.
export const castLayer = 1;

// The share of the key that reaches a point, from the lamp's depth map.
// A two-texel window slides over the nine texels around the point and
// each counts by its overlap, so the edge is smooth and does not step
// as a limb moves across the map.
// The shader needs the shadowMap and toLight uniforms.
export const keyLight = `
float keyLight(vec3 at){
  vec3 q=(toLight*vec4(at,1.)).xyz*.5+.5;
  if(q.x<.004||q.x>.996||q.y<.004||q.y>.996||q.z>1.)return 1.;
  vec2 t=q.xy*${texels}., f=fract(t), base=(floor(t)+.5)/${texels}.;
  float lit=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float w=(i<0?1.-f.x:i>0?f.x:1.)*(j<0?1.-f.y:j>0?f.y:1.);
    lit+=w*step(q.z-.0012,texture2D(shadowMap,base+vec2(float(i),float(j))/${texels}.).r);
  }
  return lit/4.;
}`;

// Coloured light from the towers on either side of the stage and from the wall
// behind. It catches the edges of somebody walking away from it. The follow
// spot out in the hall lifts their face and front in white. The shader needs
// the gel uniform: a colour and how strong it is.
export const gelLight = `
vec3 stageGel(vec3 N,vec3 c,float fres){
  if(gel.a<=0.)return vec3(0.);
  float left=max(dot(N,vec3(-.887,.222,-.405)),0.), right=max(dot(N,vec3(.887,.222,-.405)),0.);
  float behind=max(dot(N,vec3(0.,.35,-.937)),0.), sides=left*left+right*right;
  float front=max(dot(N,vec3(0.,.35,.937)),0.);
  vec3 paint=mix(c,vec3(.55),.3);
  return gel.a*(gel.rgb*(paint*(.95*sides+.8*behind)+fres*(.5*sides+.42*behind))+c*vec3(.46,.44,.4)*front);
}`;

const rise = 6;

// Place the lamp's view over a point in the ring and return the matrix
// that takes a world position to the map's clip space.
export function lampView(camera, centre, matrix = new T.Matrix4()) {
  camera.position.copy(centre).addScaledVector(key, rise);
  camera.lookAt(centre);
  camera.updateMatrixWorld();
  return matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
}

export const lamp = () => {
  const camera = new T.OrthographicCamera(-reach, reach, reach, -reach, 0.5, 2 * rise);
  camera.layers.set(castLayer);
  return camera;
};

export function keyShadows(renderer, scene) {
  const map = new T.DepthTexture(texels, texels, T.UnsignedIntType);
  const target = new T.WebGLRenderTarget(texels, texels, { depthTexture: map });
  const camera = lamp();
  const shadow = { map, matrix: new T.Matrix4() };
  const swap = (cast, name) => {
    for (const { body } of cast) for (const part of body.children) part.material = part.userData[name];
  };
  // Every visible member of the cast throws a shadow. Returns the map and
  // its matrix for the athlete shader.
  return (cast, centre) => {
    lampView(camera, centre, shadow.matrix);
    swap(cast, "cast");
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    swap(cast, "lit");
    return shadow;
  };
}
