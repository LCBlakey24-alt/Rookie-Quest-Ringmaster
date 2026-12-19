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
    createRadialGradient: () => ({ addColorStop() {} }),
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
    arena: 30,
    stadium: 40,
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

test("big rooms seat fans on the floor and keep the ringside crew clear of the ramp and the ring", async (t) => {
  const { build } = await setup(t);
  for (const [tier, floorFans] of [
    ["school", false],
    ["arena", true],
    ["stadium", true],
  ]) {
    const { scene } = build({ venueTier: tier });
    const seats = scene.children
      .filter((obj) => obj.geometry?.attributes.part && obj.geometry.attributes.seat)
      .flatMap((obj) => {
        const { seat } = obj.geometry.attributes;
        return Array.from({ length: seat.count }, (_, i) => [
          seat.getX(i),
          seat.getY(i),
          seat.getZ(i),
          obj.name,
        ]);
      });
    const crew = seats.filter(([, , , name]) => name);
    const fans = seats.filter(([, , , name]) => !name);
    // A commentary desk of three, a timekeeper and announcer, two camera
    // operators and two security staff.
    assert.equal(crew.filter(([, , , n]) => n === "Commentary team").length, 5);
    assert.equal(crew.filter(([, , , n]) => n === "Ringside crew").length, 4);
    for (const [x, y, z] of crew) {
      const r = Math.hypot(x, z);
      assert.ok(r > 4.4 && r < 6.2, tier + " crew between the apron and the barricade");
      assert.ok(Math.abs(x) > 2.3 || z > -3, tier + " crew clear of the ramp");
      assert.ok(Math.abs(y + 1.03) < 1e-6, tier + " crew on the floor");
    }
    // Floor seats sit inside the first riser of the bowl, on the flat floor.
    const floor = fans.filter(([x, y, z]) => Math.abs(y + 1.03) < 1e-6 && Math.hypot(x, z) > 7.5);
    assert.equal(floor.length > 150, floorFans, tier + " floor seats");
    for (const [x, , z] of fans) assert.ok(Math.hypot(x, z) > 6.9, tier + " fans behind the barricade");
  }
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
