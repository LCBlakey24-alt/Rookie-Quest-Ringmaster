const assert = require("node:assert/strict");
const test = require("node:test");

// The electronic aprons, posts and barricade: where they stand, and that the
// picture on them reads the right way round. Canvas drawing is a stand-in.
async function setup(t) {
  const context = new Proxy(
    { measureText: (text) => ({ width: 90 * String(text).length }) },
    {
      get: (own, key) =>
        own[key] ?? (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}),
      set: () => true,
    },
  );
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  globalThis.window = {
    RingmasterMotion: { enabled: () => true },
    RingmasterArenas: { appearance: () => ({}) },
  };
  t.after(() => ["document", "window"].forEach((key) => delete globalThis[key]));
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const led = await import("../../ui/js/ringside-ledring.mjs");
  const { venue } = await import("../../ui/js/ringside-venue.mjs");
  const manifest = (venueTier, ids) => ({
    version: 1,
    week: 7,
    venueTier,
    items: ids.map((id) => ({ id, mode: "hire" })),
  });
  const build = (venueTier, ids, arena) => {
    const scene = new T.Scene();
    const show = {
      name: "North Star",
      week: 7,
      colour: "#d4af37",
      venueTier,
      arena,
      productionModules: manifest(venueTier, ids),
    };
    return { scene, house: venue(scene, show) };
  };
  return { T, led, build };
}
const corners = (T, mesh) => {
  mesh.updateWorldMatrix(true, false);
  const { position } = mesh.geometry.attributes;
  return Array.from({ length: position.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
  );
};
// Which way the words run across a surface, seen by someone in front of it.
function reading(T, mesh) {
  const { uv } = mesh.geometry.attributes;
  const at = corners(T, mesh);
  const along = new T.Vector3();
  const middle = at.reduce((sum, p) => sum.add(p), new T.Vector3()).divideScalar(at.length);
  let mean = 0;
  for (let i = 0; i < uv.count; i++) mean += uv.getX(i) / uv.count;
  at.forEach((p, i) => along.addScaledVector(p.clone().sub(middle), uv.getX(i) - mean));
  return along.normalize();
}

test("electronic aprons cover each side, and the posts run from the floor to the top", async (t) => {
  const { T, led } = await setup(t);
  const { skirt } = await import("../../ui/js/ringside-apron.mjs");
  const { stairSpots, matting } = await import("../../ui/js/ringside-ring.mjs");
  const asked = [];
  const display = (...args) => {
    asked.push(args);
    return new T.MeshBasicMaterial();
  };
  const ring = new T.Group();
  const sides = led.sideScreens(ring, display);
  const posts = led.postScreens(ring, display);
  assert.deepEqual(
    asked.map(([shape]) => shape),
    ["apron", "post"],
    "one picture each, shared by every side and every post",
  );
  const faces = [];
  sides.traverse((o) => o.name === "Electronic apron" && faces.push(o));
  assert.equal(faces.length, 4);
  for (const face of faces) {
    const out = new T.Vector3(0, 0, 1).applyQuaternion(face.getWorldQuaternion(new T.Quaternion()));
    for (const p of corners(T, face)) {
      assert.ok(
        p.dot(out) > skirt.base + 0.03 && p.dot(out) < matting.inner,
        "between the base and the mats",
      );
      assert.ok(p.y < -0.12 && p.y > matting.floor + matting.thick);
    }
    const right = new T.Vector3(0, 1, 0).cross(out);
    assert.ok(reading(T, face).dot(right) > 0.999, "reads from left to right");
  }
  assert.equal(posts.length, 4);
  for (const post of posts) {
    const lit = post.children.filter((o) => o.name === "Electronic post screen");
    const all = lit.flatMap((face) => corners(T, face));
    const heights = all.map((p) => p.y);
    assert.ok(Math.min(...heights) < -0.95 && Math.min(...heights) > matting.floor, "down to the floor");
    assert.ok(Math.max(...heights) > 1.5, "up to the top");
    // Outside the ring's corner, turned out to the crowd, and never into the
    // canvas, the ropes or the turnbuckles.
    for (const p of all) assert.ok(Math.hypot(p.x, p.z) > 3.5, "outside the turnbuckles");
    for (const face of lit) assert.ok(reading(T, face).y > 0.999, "the words run up the post");
    // One picture from the floor to the top: a height has one place in it.
    const place = new Map();
    for (const face of lit) {
      const { uv } = face.geometry.attributes;
      corners(T, face).forEach((p, i) => {
        const y = p.y.toFixed(3);
        if (place.has(y)) assert.ok(Math.abs(place.get(y) - uv.getX(i)) < 1e-6);
        place.set(y, uv.getX(i));
      });
    }
    // The lower half stays behind the steps, which stand flat against the ring.
    for (const { x, z, a } of stairSpots()) {
      const step = new T.Vector3(x, 0, z);
      for (const p of all.filter((q) => q.y < 0)) {
        const local = p
          .clone()
          .sub(step)
          .setY(0)
          .applyAxisAngle(new T.Vector3(0, 1, 0), -a);
        const inside = Math.abs(local.z) < 0.46 && local.x > -0.15 && local.x < 0.78;
        assert.ok(!inside, "through the steps at " + local.toArray());
      }
    }
  }
});

test("an electronic barricade is one screen all the way round, whatever its shape", async (t) => {
  const { T, build } = await setup(t);
  const rows = (scene) => {
    const set = scene.getObjectByName("Ribbon boards");
    const m = new T.Matrix4(),
      p = new T.Vector3(),
      q = new T.Quaternion(),
      s = new T.Vector3();
    const { along } = set.geometry.attributes;
    return Array.from({ length: set.count }, (_, i) => {
      set.getMatrixAt(i, m);
      m.decompose(p, q, s);
      return {
        at: p.clone(),
        out: new T.Vector3(0, 0, 1).applyQuaternion(q),
        right: new T.Vector3(1, 0, 0).applyQuaternion(q),
        width: s.x,
        height: s.y,
        along: along.getX(i),
      };
    });
  };
  for (const barricade of ["circle", "hexagon", "square"]) {
    const plain = rows(build("arena", [], { barricade }).scene).length;
    const { scene, house } = build("arena", ["led-barricade"], { barricade });
    assert.deepEqual(house.productionModules, ["led-barricade"]);
    const boards = rows(scene).filter(({ height }) => Math.abs(height - 0.68) < 1e-4);
    assert.ok(
      boards.length >= 8 && rows(scene).length === plain + boards.length + 2,
      barricade + " and both rails",
    );
    // Every one faces the ring from inside the padded line and clears the floor.
    for (const { at, out, height } of boards) {
      assert.ok(at.clone().setY(0).dot(out) < -3.5, barricade + " faces the ring");
      assert.ok(at.y - height / 2 > -1.0 && at.y + height / 2 < -0.17);
    }
    // Neighbours carry on one message: the end of one is the start of the next.
    const ends = boards.map(({ at, right, width, along }) => ({
      left: at.clone().addScaledVector(right, -width / 2),
      right: at.clone().addScaledVector(right, width / 2),
      from: along,
      to: along + width,
    }));
    let joined = 0;
    for (const a of ends)
      for (const b of ends)
        if (a !== b && a.right.distanceTo(b.left) < 0.12) {
          joined++;
          assert.ok(Math.abs(a.to - b.from) < 0.01, barricade + " message breaks between two panels");
        }
    assert.ok(joined >= boards.length - 3, `${barricade}: ${joined} joins for ${boards.length} panels`);
  }
  // A smaller building cannot hold it, whatever a manifest says.
  assert.deepEqual(build("fieldhouse", ["led-barricade", "led-apron"]).house.productionModules, [
    "led-apron",
  ]);
  assert.deepEqual(build("hall", ["led-apron", "led-posts"]).house.productionModules, []);
});
