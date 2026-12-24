// Long hair is one mesh, and it used to turn with the head as a single stiff
// piece. Any tilt of the head then drove the ends through the back. Here the
// scalp stays with the head, and the length below the nape rests on the back
// and hangs by its own weight. It follows from the pose alone, so a paused or
// replayed moment always shows the same hair.

const half = Math.PI / 2;
const ease = (x, a, b) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
// Below the eyes: where the hair leaves the head, and where it hangs free.
export const roots = 0.09,
  free = 0.3;
const reach = 0.5;

// `chest` is the solved matrix of the upper back in the wrestler's own space,
// and `height` how far the nape is above the mat. Returns the axis across the
// back (x and z, the turn is never about y), the angle to swing the free
// length away from the back, and the level it cannot fall below.
export function hairFall(chest, height, out = [0, 0, 0, 0]) {
  // Straight down, as seen from the upper back. The columns are rotations.
  const e = chest.elements;
  const x = -e[1],
    y = -e[5],
    z = -e[9];
  const tipped = Math.acos(Math.max(-1, Math.min(1, -y / Math.hypot(x, y, z))));
  // Bent forward or face down, the back is in the way and the hair lies on
  // it. With the head lower than the hips it slides off, over one shoulder.
  const clear = 1 - ease(z, -0.3, 0.3) * (1 - ease(y, 0, 0.8));
  // On their back there is no room to hang. It spreads past the head instead.
  const spread = Math.PI - Math.asin(Math.max(0, Math.min(0.9, height / reach)));
  const low = (1 - ease(height, 0.22, reach)) * ease(tipped, 0.6, 1.3);
  const angle = tipped + (Math.max(tipped, spread) - tipped) * low;
  // Swinging away from a back that faces up would stand the hair on end.
  const over = ease(z, 0, 0.6);
  const back = Math.max(0, -z) + 0.4 * (1 - over);
  const side = x + (Math.hypot(x, z) - x) * over;
  const length = Math.hypot(back, side) || 1;
  out[0] = back / length;
  out[1] = side / length;
  out[2] = Math.min(half * 1.78, angle) * clear;
  out[3] = tipped > 0.6 ? 0.012 : -9;
  return out;
}

export const hairUniforms = `
uniform vec4 fall;
uniform float strands;
// Height and depth of the back of the neck where a collar closes round it. Hair
// below that is inside the jacket.
uniform vec2 collar;
varying float tucked;
vec3 swing(vec3 v,float angle){
  vec3 k=vec3(fall.x,0.,fall.y);
  float c=cos(angle),s=sin(angle);
  return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);
}`;

// Runs on the hair mesh only. `bone` holds the head's matrix on the way in.
export const hairVertex = `
  tucked=collar.x-.06*smoothstep(0.,.12,position.z-collar.y)-position.y;
  if(strands>0.){
    float depth=eyeLine-position.y;
    float loose=smoothstep(${roots.toFixed(3)},${free.toFixed(3)},depth);
    vec3 nape=vec3(0.,eyeLine-.13,-.07);
    float angle=fall.z*smoothstep(${roots.toFixed(3)},${(free + 0.1).toFixed(3)},depth);
    shaped=nape+swing(shaped-nape,angle);
    facing=swing(facing,angle);
    bone=jointed(4.)*(1.-loose)+jointed(2.)*loose;
  }`;
