import * as T from "../vendor/three/three.module.min.js";

// Ring ropes, corner posts and the cage stand between most cameras and the
// match. Wherever one of them crosses in front of a wrestler it fades, and the
// rest of it stays. It is worked out from the picture alone, so it is the same
// after a seek, and it comes back by itself as people move away.
//
// A strand is judged by how close the line of sight through it passes to a
// body, in metres at that body, and by how far behind the strand the body is:
// the rope somebody leans on or holds is part of the move and stays.
const near = { clear: 0.17, full: 0.62 };
const gap = { none: 0.14, full: 0.5 };
// A corner goes as one piece, over a wider margin, so it never pulses.
const corner = { clear: 0.42, full: 1.05 };
// It goes for a head, a trunk or a thigh behind it. The far hand of somebody with
// their back on the pads is behind it too, and that is no reason.
const beyond = { none: 0.45, full: 0.85 };
// What is left of a rope or a cage wall over a body. A corner goes altogether:
// even a faint one reads as a turnbuckle lying on the canvas.
export const left = { rope: 0.16, cage: 0.16 };
// Nothing is cut off in mid-air by the front of the lens, and a strand right
// up against it would be as thick as an arm.
const lens = { gone: 0.06, full: 0.6 };
const close = { gone: 1, full: 2.7 };

// Head, chest, hips, elbows, hands, knees, feet and the middle of each thigh.
const parts = [4, 2, 0, 6, 12, 7, 13, 9, 15, 10, 16, [8, 9], [14, 15]];
const room = 4 * parts.length;
const limb = (i) => [3, 4, 5, 6, 7, 8, 9, 10].includes(i % parts.length);

const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const f = (x) => x.toFixed(3);

export function clearView() {
  const eye = new T.Vector3(),
    ahead = new T.Vector3(),
    to = new T.Vector3(),
    ray = new T.Vector3();
  const bodies = Array.from({ length: room }, () => new T.Vector3(0, -99, 0));
  const posts = Array.from({ length: 4 }, () => new T.Vector3(0, 0, 1));
  const uniforms = {
    bodies: { value: bodies },
    people: { value: 0 },
    posts: { value: posts },
    front: { value: 0.1 },
  };

  // How much of a point is in somebody's way, from 0 to 1.
  function hides(at, margin = near) {
    ray.subVectors(at, eye);
    const reach = ray.length();
    ray.divideScalar(reach || 1);
    let most = 0;
    for (let i = 0; i < uniforms.people.value; i++) {
      to.subVectors(bodies[i], eye);
      const along = to.dot(ray);
      const off = Math.sqrt(Math.max(0, to.lengthSq() - along * along));
      const { none, full } = margin === corner && limb(i) ? beyond : gap;
      most = Math.max(most, (1 - smooth(margin.clear, margin.full, off)) * smooth(none, full, along - reach));
    }
    return most;
  }
  function inFront(at) {
    const deep = ray.subVectors(at, eye).dot(ahead) - uniforms.front.value;
    return smooth(lens.gone, lens.full, deep) * smooth(close.gone, close.full, ray.length());
  }

  // Teach a material to fade. The solid part and the faint part of a rope are
  // two draws: what still shows well is kept sharp by the focus pass, and what
  // is faint takes nothing from the people behind it. A cage wall is
  // see-through anyway.
  function pane(material, share, half = "") {
    const m = material.clone();
    const faint = half !== "solid";
    Object.assign(m, { transparent: true, depthWrite: !faint });
    m.userData = {
      ...material.userData,
      hook(shader) {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 seen;")
          .replace(
            "#include <project_vertex>",
            "#include <project_vertex>\nseen=(modelMatrix*vec4(transformed,1.)).xyz;",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
varying vec3 seen;
uniform vec3 bodies[${room}], posts[4];
uniform int people;
uniform float front;
float shown(){
  vec3 ray=seen-cameraPosition;
  float reach=length(ray), most=0.;
  ray/=reach;
  for(int i=0;i<${room};i++){
    if(i>=people)break;
    vec3 to=bodies[i]-cameraPosition;
    float along=dot(to,ray);
    most=max(most,(1.-smoothstep(${f(near.clear)},${f(near.full)},length(to-along*ray)))
      *smoothstep(${f(gap.none)},${f(gap.full)},along-reach));
  }
  float some=mix(1.,${f(left[share])},most);
${
  share === "rope"
    ? `  // A rope runs out into nothing where its corner is out of the picture.
  for(int i=0;i<4;i++)some*=mix(posts[i].z,1.,smoothstep(.15,1.25,distance(seen.xz,posts[i].xy)));`
    : ""
}
  float deep=-(viewMatrix*vec4(seen,1.)).z-front;
  return some*smoothstep(${f(lens.gone)},${f(lens.full)},deep)
    *smoothstep(${f(close.gone)},${f(close.full)},reach);
}`,
          )
          .replace(
            "#include <opaque_fragment>",
            `float some=shown();
${half && `if(some${faint ? ">=" : "<"}.3)discard;`}
#include <opaque_fragment>
gl_FragColor.a=diffuseColor.a*some;`,
          );
      },
    };
    m.customProgramCacheKey = () => ["clear view", share, half].join(" ");
    return m;
  }

  return {
    uniforms,
    hides,
    // Both halves of a rope, for the same geometry.
    strands: (material) => ["solid", "faint"].map((half) => pane(material, "rope", half)),
    wall: (material) => pane(material, "cage"),
    // Where the camera is, and whom it has come to see.
    look(camera, actors) {
      eye.copy(camera.position);
      camera.getWorldDirection(ahead);
      uniforms.front.value = camera.near;
      let n = 0;
      for (const actor of actors) {
        if (n + parts.length > room) break;
        // Where they are now, not where the last picture had them.
        actor.body.updateWorldMatrix(true, false);
        for (const part of parts) {
          const [a, b = a] = [part].flat();
          actor
            .joint(a, bodies[n])
            .add(actor.joint(b, to))
            .multiplyScalar(0.5)
            .applyMatrix4(actor.body.matrixWorld);
          n++;
        }
      }
      uniforms.people.value = n;
    },
    // Let a whole object fade as one piece. The strength is set in the blending,
    // so a lit screen keeps its own shader and its mark for the house lights.
    whole(material) {
      const m = material.clone();
      if (material.uniforms) m.uniforms = material.uniforms;
      return Object.assign(m, {
        transparent: true,
        blending: T.CustomBlending,
        blendSrc: T.ConstantAlphaFactor,
        blendDst: T.OneMinusConstantAlphaFactor,
        blendAlpha: 1,
      });
    },
    // How much of a corner shows, from the foot of its post to the top.
    corner(i, x, z, top) {
      const at = new T.Vector3(x, 0, z);
      let show = 1;
      for (let y = -0.8; y <= top; y += 0.15) {
        at.y = y;
        show = Math.min(show, (1 - hides(at, corner)) * inFront(at));
      }
      // Only the ropes ask after their post, and there are four of those.
      posts[i]?.set(x, z, show);
      return show;
    },
  };
}
