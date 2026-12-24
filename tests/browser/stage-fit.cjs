const assert = require("node:assert/strict");

// Checks shared by the tests of the ready-made stages and of the big events'
// own. The real Three.js halls are built without a GPU; only the 2D texture
// paint commands and the browser's motion preference are replaced.
async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { venue, roomFor, pit } = await import("../../ui/js/ringside-venue.mjs");
  const { tiers } = await import("../../ui/js/ringside-rooms.mjs");
  const plan = await import("../../ui/js/stage-plan.mjs");
  const foot = await import("../../ui/js/ringside-footwork.mjs");
  const ctx = new Proxy(
    {},
    { get: (_, key) => (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}) },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
    // The ramp's height is shared, so leave it as every other hall has it.
    foot.useRamp("slope");
  });
  function build(venueTier, arena, more = {}, motion = true) {
    globalThis.window = { RingmasterMotion: { enabled: () => motion } };
    const scene = new T.Scene();
    const house = venue(scene, { name: "North Star", week: 7, colour: "#d4af37", venueTier, arena, ...more });
    scene.updateMatrixWorld();
    return { scene, house };
  }
  return { T, build, roomFor, pit, tiers, ...plan, ...foot };
}
const find = (scene, ...names) => {
  const list = [];
  scene.traverse((o) => names.includes(o.name) && list.push(o));
  return list;
};
const hire = (venueTier, ...ids) => ({
  productionModules: { version: 1, week: 7, venueTier, items: ids.map((id) => ({ id, mode: "hire" })) },
});
const moving = [
  "Prize wheel",
  "Big wheel",
  "Cabin",
  "Gear",
  "Piston",
  "Wheel",
  "Wheel equipment",
  "Turning piece",
  "Sliding piece",
  "Swinging piece",
  "Hour hand",
  "Minute hand",
];
const equipment = ["Stage equipment", "Stage lamps", "Stage video"];

// Every corner of a mesh, and points along its longer edges so that a beam
// cannot cross a space between two corners.
function* points(T, mesh, origin) {
  if (mesh.isInstancedMesh) {
    // Equipment by the box round each piece of it, filled in on every side.
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    const m = new T.Matrix4(),
      p = new T.Vector3(),
      size = new T.Vector3();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.premultiply(mesh.matrixWorld);
      size.setFromMatrixScale(m);
      const steps = ["x", "y", "z"].map((k) => Math.max(1, Math.ceil(((max[k] - min[k]) * size[k]) / 0.35)));
      for (let a = 0; a <= steps[0]; a++)
        for (let b = 0; b <= steps[1]; b++)
          for (let c = 0; c <= steps[2]; c++) {
            if ([a, b, c].every((n, k) => n && n < steps[k])) continue;
            p.set(a / steps[0], b / steps[1], c / steps[2]);
            yield p.multiply(size.subVectors(max, min)).add(min).applyMatrix4(m).sub(origin);
          }
    }
    return;
  }
  const { position } = mesh.geometry.attributes,
    { index } = mesh.geometry;
  const at = Array.from({ length: position.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).sub(origin),
  );
  yield* at;
  const p = new T.Vector3();
  for (let i = 0; i < index.count; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = at[index.getX(i + j)],
        b = at[index.getX(i + ((j + 1) % 3))],
        steps = Math.floor(a.distanceTo(b) / 0.35);
      for (let k = 1; k < steps; k++) yield p.lerpVectors(a, b, k / steps);
    }
}

// Every one of the stages `ids` in every building, with nothing in the way.
function fits(parts, ids) {
  const { T, build, tiers, ramp, wayHeight, pit } = parts;
  const shapes = new Map();
  for (const tier of tiers)
    for (const id of ids)
      for (const hired of tier === "arena" || tier === "school" ? [false, true] : [false]) {
        const modules = hired ? hire(tier, "main-screen", "fence", "side-banners", "led-scenery") : {};
        const { scene, house } = build(tier, { stage: id }, modules);
        const name = `${id} in the ${tier}${hired ? " with hired screens" : ""}`;
        const sets = find(scene, "Ready-made stage", ...equipment, ...moving);
        assert.equal(house.room.design.id, id);
        if (id === "house") {
          assert.equal(sets.length, 0, name);
          continue;
        }
        const { room } = house,
          way = wayHeight(room);
        const body = sets.find((set) => set.name === "Ready-made stage");
        // Everything that makes the set: its own body, and the pieces of the kit in their places.
        if (!hired)
          shapes.set(
            tier + id,
            sets
              .map((set) => [
                set.geometry.attributes.position.count,
                set.isInstancedMesh
                  ? Math.round([...set.instanceMatrix.array].reduce((n, x) => n + x, 0) * 100)
                  : 0,
              ])
              .join(),
          );
        // A big event has its emblem where the main screen would be, and no
        // picture on the screens at the sides may have anything in front of it.
        const screen = scene.getObjectByName("Main screen");
        assert.equal(Boolean(screen), !house.room.design.crest, name);
        const { width, height } = screen?.geometry.parameters ?? { width: 0, height: 0 };
        const base = 3.71;
        const outer = room.stageWidth / 2 + 1;
        const spaces = {
          // Over two metres of head room right across the door, and more in the
          // middle for raised hands. A gate or a fringe may hang above that.
          door: ({ x, y, z }) =>
            z > -17.5 && y > 0.32 && Math.abs(x) < 1.7 && y < (Math.abs(x) < 0.9 ? 2.95 : 2.6),
          walk: ({ x, y, z }) =>
            z > ramp.edge && Math.abs(x) < 2 && y > way(z - room.run) - room.rise + 0.1 && y < 3.4,
          // Scenery may trim the picture's edges and its lower corners, where
          // there is never any writing.
          screen: ({ x, y, z }) =>
            z > -16.6 && y > base + 0.32 && y < base + height - 0.1 && Math.abs(x) < width / 2 - 0.45,
          pit: ({ x, y, z }) =>
            Math.abs(x) > pit.inner && Math.abs(x) < 7.4 && z > pit.back && y < 1.6 && y > -1.1,
          roof: ({ y }) => y + room.rise > (room.outdoors ? 60 : room.roof),
          sides: ({ x }) => Math.abs(x) > outer,
          back: ({ z }) => z < -19.9,
        };
        const origin = body.getWorldPosition(new T.Vector3());
        if (house.room.design.crest) {
          const pictures = find(scene, "Stage video").map((mesh) => {
            const box = new T.Box3().setFromObject(mesh);
            return { min: box.min.sub(origin), max: box.max.sub(origin) };
          });
          assert.ok(pictures.length >= 2, name + " has a screen on each side");
          for (const { min, max } of pictures)
            assert.ok(min.x * max.x > 0 && min.y > base, name + " has its screens to the sides, up high");
          spaces.video = ({ x, y, z }) =>
            pictures.some(
              ({ min, max }) =>
                z > max.z + 0.05 &&
                x > min.x + 0.06 &&
                x < max.x - 0.06 &&
                y > min.y + 0.06 &&
                y < max.y - 0.06,
            );
        }
        for (const time of sets.some((one) => moving.includes(one.name)) ? [0, 2.7, 9.4] : [0]) {
          house.animate(time, 0.5, null);
          scene.updateMatrixWorld();
          for (const set of time ? sets.filter(({ name: one }) => moving.includes(one)) : sets)
            for (const p of points(T, set, origin))
              for (const [space, holds] of Object.entries(spaces))
                assert.ok(
                  !holds(p),
                  `${name}: ${set.name} is in the ${space} at ${p.toArray().map((n) => n.toFixed(2))}`,
                );
        }
      }
  // They are all different sets, and each grows with its building.
  for (const tier of tiers) {
    const sizes = [...shapes].filter(([key]) => key.startsWith(tier)).map(([, size]) => size);
    assert.equal(new Set(sizes).size, sizes.length, tier);
  }
}

// Whatever moves on the stages `ids` moves slowly, seeks and can hold still.
function slow(parts, ids) {
  const { build, parts: kinds } = parts;
  const everything = Object.fromEntries(kinds.map((part) => [part, "all"]));
  const state = (scene) => {
    const list = [];
    for (const o of find(scene, ...moving, "Lamp beam"))
      list.push([...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z]);
    for (const { instanceMatrix } of find(scene, "Stage lamps")) list.push(Array.from(instanceMatrix.array));
    for (const { geometry } of find(scene, "Lasers"))
      list.push(Array.from(geometry.attributes.tip.array.slice(0, 600)));
    return list;
  };
  for (const id of ids) {
    const { scene, house } = build("arena", { stage: id, parts: everything });
    const at = (time) => {
      house.animate(time, 0.5, null);
      return state(scene);
    };
    const first = at(4),
      frame = at(4 + 1 / 60);
    // A hundredth of a turn or 25 cm of a beam's far end is the most in a frame.
    let moved = 0;
    first.forEach((row, i) =>
      row.forEach((n, j) => {
        const step = Math.abs(frame[i][j] - n);
        moved = Math.max(moved, step);
        assert.ok(step < 0.03, `${id}: part ${i} jumps ${step} in one frame`);
      }),
    );
    assert.ok(moved > 0, id + " moves");
    assert.deepEqual(at(4), first, id + " seeks back exactly");
    const still = build("arena", { stage: id, parts: everything }, {}, false);
    still.house.animate(1, 0.5, null);
    const before = JSON.stringify(state(still.scene));
    still.house.animate(7, 0.5, null);
    assert.equal(JSON.stringify(state(still.scene)), before, id + " holds still");
  }
}

module.exports = { setup, find, hire, points, fits, slow };
