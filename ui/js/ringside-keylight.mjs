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
