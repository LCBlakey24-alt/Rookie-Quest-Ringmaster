const assert = require("node:assert/strict");
const test = require("node:test");

// Build the actual Three.js room without a GPU. Only 2D texture paint commands
// and the browser's motion preference are replaced.
async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { venue } = await import("../../ui/js/ringside-venue.mjs");
  const ctx = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    fillRect() {},
    fillText() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  function build(show, motion = true) {
    globalThis.window = { RingmasterMotion: { enabled: () => motion } };
    const scene = new T.Scene();
    const house = venue(scene, { name: "North Star", week: 7, ...show });
    scene.updateMatrixWorld();
    return { scene, house };
  }
  return { T, build };
}

test("booked rooms scale from training school to stadium with a clear wide shot", async (t) => {
  const { T, build } = await setup(t);
  let count = 0,
    width = 0;
  for (const [tier, rows] of Object.entries({
    school: 3,
    hall: 6,
    fieldhouse: 9,
    theatre: 12,
    arena: 18,
    stadium: 24,
  })) {
    const { house, scene } = build({ venueTier: tier, image: "school" });
    assert.equal(house.tier, tier);
    assert.equal(house.rows, rows);
    assert.ok(house.count > count);
    count = house.count;
    const screen = scene.getObjectByName("Main screen");
    assert.ok(screen.geometry.parameters.width > width);
    width = screen.geometry.parameters.width;
    const scenery = scene.children.filter((obj) => obj.isInstancedMesh);
    const origin = new T.Vector3(3.85, 6.47, 15.08);
    for (const target of [new T.Vector3(0, 1.8, 0), screen.position]) {
      const vector = target.clone().sub(origin);
      const ray = new T.Raycaster(origin, vector.clone().normalize(), 5.31, vector.length() - 0.02);
      assert.equal(ray.intersectObjects(scenery).length, 0, tier + " blocks the arena camera");
    }
  }
  assert.equal(build({ image: "theatre" }).house.tier, "theatre");
  assert.equal(build({ image: "data:image/webp;base64,", venueTier: "__proto__" }).house.tier, "arena");
});

test("entrance lamps stay on the ramp, seek exactly, and respect reduced motion", async (t) => {
  const { T, build } = await setup(t);
  const { rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  for (const motion of [true, false]) {
    const { scene, house } = build({}, motion);
    const lamps = scene.getObjectByName("Entrance edge lights");
    const matrix = new T.Matrix4(),
      point = new T.Vector3();
    for (let i = 0; i < lamps.count; i++) {
      lamps.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix);
      assert.ok(Math.abs(point.y - rampHeight(point.z)) < 0.04);
      assert.ok(Math.abs(point.x) > 1.4);
    }
    // From the stage down to the ring, neither rail can cut across the
    // outside light strips at the transition into the round barricade.
    const scenery = scene.children.filter((obj) => obj.isInstancedMesh);
    for (const x of [-1.77, 1.77]) {
      const start = new T.Vector3(x, rampHeight(-14) + 0.15, -14);
      const end = new T.Vector3(x, rampHeight(-5) + 0.15, -5);
      const ray = new T.Raycaster(start, end.clone().sub(start).normalize(), 0, start.distanceTo(end));
      assert.equal(ray.intersectObjects(scenery).length, 0);
    }
    function frame(time, beat) {
      house.animate(time, 0.75, { beat, u: time / 7 });
      return lamps.instanceColor.array.slice();
    }
    const idle = frame(0, {});
    const entrance = frame(2, { walk: 0 });
    assert.equal(
      scene.children.some((obj) => obj.isPointLight && obj.intensity > 0),
      motion,
    );
    if (motion) assert.notDeepEqual(entrance, idle);
    else assert.deepEqual(entrance, idle);
    assert.deepEqual(frame(11, {}), idle);
    assert.deepEqual(frame(2, { walk: 0 }), entrance);
  }
});
