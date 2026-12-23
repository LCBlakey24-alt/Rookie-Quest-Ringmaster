// The modular stage equipment: free models cut into separate pieces by
// tools/build_arena_kit.mjs, placed as repeated copies that share one material.
// Measurements are in metres in the axes of whatever the set is added to.
import * as T from "../vendor/three/three.module.min.js";
import { heading, settle } from "./lamp-plan.mjs";
import { materials, models } from "./ringside-kit-models.mjs";
import { finishes, rgb, stageMaterial } from "./ringside-solids.mjs";

export const names = Object.keys(models);
// A bay of frame is this long, and this thick each way.
export const bay = { long: 0.5, size: 0.4 };

// How each of the packed paints is drawn: colour, finish, glow and how much of
// the glow takes the entrance's colour.
const paints = {
  alloy: [0xa4b0c0, "steel", 0, 0],
  dark: [0x161b24, "plain", 0, 0],
  grey: [0x67727f, "plain", 0, 0],
  pale: [0xb9c2cd, "plain", 0, 0],
  cone: [0x2c343f, "plain", 0, 0],
  lens: [0xfff4e0, "plain", 1, 0.5],
};

const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const built = new Map();
// A packed model as geometry, with everything the stage material needs. `lens`
// gives its lit parts another colour. Kept, so every set shares it.
export function geometry(name, lens) {
  const key = name + (lens ?? "");
  if (built.has(key)) return built.get(key);
  const model = models[name];
  if (!model) throw Error("No model called " + name);
  const { corners, triangles, data } = model;
  const raw = bytes(data),
    view = new DataView(raw.buffer);
  const position = new Float32Array(corners * 3),
    normal = new Float32Array(corners * 3),
    uv = new Float32Array(corners * 2),
    tone = new Float32Array(corners * 3),
    kind = new Float32Array(corners * 4);
  for (let i = 0; i < corners; i++) {
    const at = i * 10,
      p = [0, 2, 4].map((k) => view.getInt16(at + k, true) / 4000),
      n = [6, 7, 8].map((k) => view.getInt8(at + k) / 127);
    position.set(p, i * 3);
    normal.set(n, i * 3);
    const [x, y, z] = n.map(Math.abs);
    uv.set(x > y && x > z ? [p[2], p[1]] : y > z ? [p[0], p[2]] : [p[0], p[1]], i * 2);
    const paint = materials[view.getUint8(at + 9)];
    const [colour, finish, glow, tinted] = paints[paint];
    const own = paint === "lens" && lens !== undefined;
    tone.set(rgb(own ? lens : colour), i * 3);
    kind.set([finishes.indexOf(finish), glow, own ? 1 : tinted, 0.37], i * 4);
  }
  const index = new Uint16Array(raw.buffer.slice(corners * 10, corners * 10 + triangles * 6));
  const made = new T.BufferGeometry();
  made.setAttribute("position", new T.BufferAttribute(position, 3));
  made.setAttribute("normal", new T.BufferAttribute(normal, 3));
  made.setAttribute("uv", new T.BufferAttribute(uv, 2));
  made.setAttribute("tone", new T.BufferAttribute(tone, 3));
  made.setAttribute("kind", new T.BufferAttribute(kind, 4));
  made.setIndex(new T.BufferAttribute(index, 1));
  made.name = name;
  built.set(key, made);
  return made;
}

const turn = new T.Euler(),
  q = new T.Quaternion();
const place = (at, { yaw = 0, pitch = 0, roll = 0, size = 1 } = {}) =>
  new T.Matrix4().compose(
    new T.Vector3(...at),
    q.setFromEuler(turn.set(pitch, yaw, roll, "YXZ")),
    Array.isArray(size) ? new T.Vector3(...size) : new T.Vector3(size, size, size),
  );

// Equipment that stays where it is put. Everything of one kind is one draw.
export function kitSet(light) {
  const lists = new Map();
  const add = (name, matrix, lens) => {
    const key = name + "|" + (lens ?? "");
    if (!lists.has(key)) lists.set(key, { name, lens, all: [] });
    lists.get(key).all.push(matrix);
  };
  const set = {
    put(name, at, o = {}) {
      add(name, place(at, o), o.lens);
      return set;
    },
    // Lighting frame from one point to another, in whole bays drawn out or
    // drawn in a little to meet both ends. `side` is the way one of its flat
    // sides faces, for a frame that has been rolled round.
    frame(a, b, { size = bay.size, side } = {}) {
      const from = new T.Vector3(...a),
        along = new T.Vector3(...b).sub(from),
        length = along.length();
      if (length < 0.05) return set;
      along.normalize();
      const scale = size / bay.size,
        count = Math.max(1, Math.round(length / (bay.long * scale)));
      const up = side
        ? new T.Vector3(...side)
        : Math.abs(along.y) > 0.9
          ? new T.Vector3(0, 0, 1)
          : new T.Vector3(0, 1, 0);
      const across = new T.Vector3().crossVectors(along, up).normalize();
      up.crossVectors(across, along);
      for (let k = 0; k < count; k++) {
        // Every other bay is turned about, so the braces zigzag.
        const way = k % 2 ? -1 : 1;
        const at = from.clone().addScaledVector(along, (length * k) / count);
        add(
          "truss-bay",
          new T.Matrix4()
            .makeBasis(
              across.clone().multiplyScalar(way * scale),
              along.clone().multiplyScalar(length / count / bay.long),
              up.clone().multiplyScalar(way * scale),
            )
            .setPosition(at),
        );
      }
      return set;
    },
    // A frame bent through a run of points.
    bend(points, o) {
      for (let i = 1; i < points.length; i++) set.frame(points[i - 1], points[i], o);
      return set;
    },
    // A frame standing on its own feet, with a cap on top.
    tower(x, z, foot, head, { size = bay.size, cap = true } = {}) {
      const scale = size / bay.size;
      set.put("truss-foot", [x, foot, z], { size: scale });
      set.frame([x, foot + 0.05 * scale, z], [x, head - (cap ? 0.09 * scale : 0), z], { size });
      if (cap) set.put("truss-cap", [x, head - 0.09 * scale, z], { size: scale });
      return set;
    },
    // A wall of screen cabinets round its middle, `w` by `h` metres, in whole
    // cabinets about half a metre square, turned any way. Only the outside ones
    // have their backs drawn in. Gives back how many there are each way.
    cabinets(x, y, z, w, h, { tall = false, ...o } = {}) {
      const across = Math.max(1, Math.round(w / 0.5)),
        up = Math.max(1, Math.round(h / (tall ? 1 : 0.5)));
      const name = tall ? "panel-tall" : "panel";
      const size = [w / across / 0.5, h / up / (tall ? 1 : 0.5), 1];
      const wall = place([x, y, z], o);
      for (let i = 0; i < across; i++)
        for (let j = 0; j < up; j++) {
          const edge = i === 0 || i === across - 1 || j === 0 || j === up - 1;
          const at = [((i + 0.5) / across - 0.5) * w, ((j + 0.5) / up - 0.5) * h, 0];
          add(edge ? name : name + "-plain", wall.clone().multiply(place(at, { size })));
        }
      return { across, up };
    },
    count: () => [...lists.values()].reduce((sum, { all }) => sum + all.length, 0),
    meshes(label) {
      return [...lists.values()].map(({ name, lens, all }) => {
        const mesh = new T.InstancedMesh(geometry(name, lens), undefined, all.length);
        mesh.material = stageMaterial(light, mesh.matrix);
        all.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        mesh.name = label;
        mesh.userData.model = name;
        return mesh;
      });
    },
  };
  return set;
}

// Lit air in front of a lamp, brightest at the glass, in the lamp's own colour.
const beamMaterial = () =>
  new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying float h;varying vec3 n,v,tint;void main(){
      h=1.-position.z;tint=instanceColor;
      n=normalMatrix*mat3(instanceMatrix)*normal;
      vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
      v=eye.xyz;gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `varying float h;varying vec3 n,v,tint;void main(){
      float f=abs(dot(normalize(n),normalize(v)));
      gl_FragColor=vec4(tint,f*pow(h,2.2)*.4);}`,
  });

// Which pieces each lamp is made of, and where its glass is in front of the
// pivot. `drop` is the room its clamps take when it hangs.
export const lamps = {
  spot: {
    clamp: "spot-clamp",
    base: "spot-base",
    yoke: "spot-yoke",
    head: "spot-head",
    glass: "spot-glass",
    stands: true,
    front: 0.27,
    drop: 0.1,
  },
  beam: {
    clamp: "beam-clamp",
    base: "beam-base",
    yoke: "beam-yoke",
    head: "beam-head",
    glass: "beam-glass",
    stands: true,
    front: 0.3,
    drop: 0.1,
  },
  mover: { base: "mover-base", yoke: "mover-yoke", head: "mover-head", glass: "mover-glass", stands: true, front: 0.1 },
  can: { yoke: "can-yoke", head: "can-head", glass: "can-glass", front: 0.2 },
  barn: { yoke: "barn-yoke", head: "barn-head", glass: "barn-glass", front: 0.12 },
  bank: { yoke: "bank-yoke", head: "bank-head", glass: "bank-glass", front: 0.07 },
};

// Lamps that can each be turned and coloured alone. `set` gives one its pan,
// tilt, colour and level; anything left out stays at rest.
export function lampRig(light) {
  const all = [];
  const drawn = new Map();
  let beams = null;
  const x = new T.Vector3(),
    y = new T.Vector3(),
    z = new T.Vector3(),
    m = new T.Matrix4(),
    whole = new T.Matrix4(),
    p = new T.Vector3(),
    colour = new T.Color();
  const tip = (mount, v) => (mount ? p.set(...v).applyQuaternion(mount).toArray() : v);
  const rig = {
    count: () => all.length,
    list: all,
    // `at` is the clamp for a lamp that hangs, or the floor for one that stands.
    // `turn` tips the whole lamp over, whichever it is: yaw, pitch and roll.
    add({ kind = "mover", at, turn, hang = true, size = 1, beam = 0, spread = 0.09, ...rest }) {
      if (!Object.hasOwn(lamps, kind)) throw Error("No lamp called " + kind);
      const slots = {},
        { drop = 0 } = lamps[kind];
      const mount = turn && new T.Quaternion().setFromEuler(new T.Euler(turn[1], turn[0], turn[2], "YXZ"));
      // Below its clamps when it hangs.
      if (hang && drop) at = tip(mount, [0, -drop * size, 0]).map((v, i) => v + at[i]);
      for (const part of ["clamp", "base", "yoke", "head", "glass"]) {
        const model = lamps[kind][part];
        if (!model || (part === "clamp" && !hang)) continue;
        if (!drawn.has(model)) drawn.set(model, { count: 0, mesh: null });
        slots[part] = [model, drawn.get(model).count++];
      }
      const pivot = models[lamps[kind].yoke].pivot[1] * size * (lamps[kind].stands === hang ? -1 : 1);
      all.push({ kind, at, mount, hang, size, beam, spread, slots, up: pivot, ray: beam ? all.filter((l) => l.beam).length : -1, rest });
      return all.length - 1;
    },
    meshes(label) {
      const out = [];
      for (const [model, slot] of drawn) {
        slot.mesh = new T.InstancedMesh(geometry(model), undefined, slot.count);
        slot.mesh.material = stageMaterial(light, slot.mesh.matrix);
        slot.mesh.name = label;
        slot.mesh.userData.model = model;
        // A lamp swings inside a small space, so its first bounds will do.
        out.push(slot.mesh);
      }
      const lit = all.filter((l) => l.beam);
      if (lit.length) {
        const cone = new T.CylinderGeometry(1, 0.07, 1, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
        beams = new T.InstancedMesh(cone, beamMaterial(), lit.length);
        beams.name = label + " beams";
        beams.frustumCulled = false;
        out.push(beams);
      }
      all.forEach((lamp, i) => rig.set(i, lamp.rest));
      return out;
    },
    set(i, state) {
      const lamp = all[i],
        { pan, tilt, colour: hue, level } = settle(state),
        { hang, size, slots } = lamp,
        shape = lamps[lamp.kind];
      const stands = Boolean(shape.stands);
      const { mount } = lamp;
      const write = (part, at) => {
        if (!slots[part]) return;
        const [model, index] = slots[part],
          { mesh } = drawn.get(model);
        m.makeBasis(x, y, z).scale(p.set(size, size, size));
        if (mount) m.premultiply(whole.makeRotationFromQuaternion(mount));
        mesh.setMatrixAt(index, m.setPosition(...at));
        mesh.instanceMatrix.needsUpdate = true;
      };
      // Turned over when it is not the way up it was modelled.
      const over = stands === hang ? -1 : 1;
      x.set(1, 0, 0);
      y.set(0, over, 0);
      z.set(0, 0, over);
      write("clamp", lamp.at);
      write("base", lamp.at);
      x.set(Math.cos(pan), 0, -Math.sin(pan));
      z.crossVectors(x, y);
      write("yoke", lamp.at);
      const middle = tip(mount, [0, lamp.up, 0]).map((v, i) => v + lamp.at[i]);
      z.set(...heading({ pan, tilt }, hang));
      y.crossVectors(z, x);
      write("head", middle);
      write("glass", middle);
      const [model, index] = slots.glass;
      // Glass with little light in it is still seen to be glass.
      colour.setRGB(...hue.map((v) => v * (0.25 + 0.75 * level)));
      const { mesh } = drawn.get(model);
      mesh.setColorAt(index, colour);
      mesh.instanceColor.needsUpdate = true;
      if (lamp.beam) {
        const wide = lamp.beam * lamp.spread;
        const from = tip(mount, z.toArray()).map((v, k) => middle[k] + v * shape.front * size);
        m.makeBasis(x, y, z).scale(p.set(wide, wide, lamp.beam));
        if (mount) m.premultiply(whole.makeRotationFromQuaternion(mount));
        beams.setMatrixAt(lamp.ray, m.setPosition(...from));
        beams.setColorAt(lamp.ray, colour.setRGB(...hue.map((v) => v * level)));
        beams.instanceMatrix.needsUpdate = true;
        beams.instanceColor.needsUpdate = true;
      }
      return { pan, tilt, colour: hue, level };
    },
  };
  return rig;
}
