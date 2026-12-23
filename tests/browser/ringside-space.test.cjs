const assert = require("node:assert/strict");
const test = require("node:test");

// The shape of the barricade, the space inside it and what stands there. Built
// from the real room and ring without a GPU.
async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const plan = await import("../../ui/js/hall-plan.mjs");
  const crowd = await import("../../ui/js/ringside-crowd.mjs");
  const ctx = new Proxy(
    {},
    { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.window = { RingmasterMotion: { enabled: () => true } };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  const { venue } = await import("../../ui/js/ringside-venue.mjs");
  const build = (show) => {
    const scene = new T.Scene();
    const house = venue(scene, { name: "North Star", week: 7, ...show });
    scene.updateMatrixWorld();
    return { scene, house };
  };
  return { T, plan, crowd, build };
}
const tiers = ["school", "hall", "fieldhouse", "theatre", "arena", "stadium"];
const people = (scene, named) =>
  scene.children
    .filter((o) => o.geometry?.attributes.part && o.geometry.attributes.seat && !!o.name === named)
    .flatMap(({ geometry: { attributes } }) =>
      Array.from({ length: attributes.seat.count }, (_, i) => ({
        x: attributes.seat.getX(i),
        y: attributes.seat.getY(i),
        z: attributes.seat.getZ(i),
      })),
    );

test("the three barricades have their own outline, all the same distance from the ring", async (t) => {
  const { plan } = await setup(t);
  assert.deepEqual(plan.barricadeShapes, ["circle", "hexagon", "square"]);
  const at = (kind, degrees, wall = plan.wall) =>
    plan.reach(plan.barricade(kind, wall), wall, (degrees * Math.PI) / 180);
  for (const wall of [5.46, plan.wall, 7.66])
    for (const kind of plan.barricadeShapes) {
      // Straight out to the ramp and to the far side it is always `wall` away.
      for (const degrees of [0, 180]) assert.ok(Math.abs(at(kind, degrees, wall) - wall) < 1e-6, kind);
      assert.ok(Math.abs(at(kind, 90, wall) - wall) < 0.2, kind);
    }
  // Corners: none on the circle, six on the hexagon, four rounded on the square.
  const corners = (kind) => {
    const r = Array.from({ length: 720 }, (_, i) => at(kind, i / 2));
    return r.filter((d, i) => d > r.at(i - 1) + 1e-9 && d >= r[(i + 1) % 720]).length;
  };
  assert.equal(corners("circle"), 0);
  assert.equal(corners("hexagon"), 6);
  assert.equal(corners("square"), 4);
  const round = plan.parts(plan.barricade("square")).filter((p) => !p.end);
  assert.ok(round.every((p) => Math.abs(p.to - p.from - Math.PI / 2) < 1e-9));
  assert.ok(Math.abs(plan.wall - plan.barricade("square").depth - 2.2) < 1e-9, "a 2.2 m radius");
});

test("a show's own choice wins, each hall has a standard one, and nonsense falls back to it", async (t) => {
  const { plan, build } = await setup(t);
  const standard = tiers.map((tier) => plan.barricadeFor({}, tier));
  assert.deepEqual(new Set(standard), new Set(plan.barricadeShapes), "every shape is somebody's standard");
  for (const venueTier of tiers) {
    for (const kind of plan.barricadeShapes)
      assert.equal(build({ venueTier, arena: { barricade: kind } }).house.room.barricade, kind);
    for (const arena of [undefined, null, {}, { barricade: "__proto__" }, { barricade: 7, ringside: "3" }]) {
      const { room } = build({ venueTier, arena }).house;
      assert.equal(room.barricade, plan.barricadeFor({}, venueTier));
      assert.equal(room.wall, plan.wall);
    }
  }
  // The space is held between the tightest and the widest that work.
  const wall = (ringside) => plan.wallFor({ arena: { ringside } }) - plan.apronEdge;
  const { least, most, usual } = plan.space;
  assert.ok(Math.abs(wall(3.3) - 3.3) < 1e-9);
  assert.ok(Math.abs(wall(0) - least) < 1e-9 && Math.abs(wall(99) - most) < 1e-9);
  assert.ok(Math.abs(wall(NaN) - usual) < 1e-9 && Math.abs(wall(Infinity) - usual) < 1e-9);
});

test("seats, crew and desks follow every shape and every space", async (t) => {
  const { plan, build } = await setup(t);
  const { commentary } = await import("../../ui/js/hall-desks.mjs");
  for (const venueTier of ["school", "arena"])
    for (const kind of plan.barricadeShapes)
      for (const ringside of [plan.space.least, plan.space.usual, plan.space.most]) {
        const label = `${venueTier} ${kind} ${ringside}`;
        const { scene, house } = build({ venueTier, arena: { barricade: kind, ringside } });
        const { shape, wall } = house.room;
        const fans = people(scene, false),
          crew = people(scene, true);
        assert.ok(fans.length > (venueTier === "arena" ? 4500 : 120), `${label}: ${fans.length} fans`);
        const gaps = fans.map(({ x, z }) => plan.clearance(shape, wall, x, z));
        assert.ok(
          Math.min(...gaps) > 0.6 && Math.min(...gaps) < 1,
          `${label}: front row ${Math.min(...gaps)}`,
        );
        for (const { x, z } of fans)
          assert.ok(z > 0 || Math.abs(x) > 2, `${label}: a seat on the ramp at ${x}, ${z}`);
        for (const { x, z } of crew) {
          assert.ok(
            plan.clearance(shape, wall, x, z) < -0.15,
            `${label}: crew in the barricade at ${x}, ${z}`,
          );
          assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 3.5, `${label}: crew at the ring`);
        }
        for (const [i, a] of crew.entries())
          for (const b of crew.slice(i + 1))
            assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.42, `${label}: two of the crew in one place`);
        // A fight goes over the two sides away from the desks.
        for (const { x, z } of crew)
          assert.ok(!(z > 3 && Math.abs(x) < 1.6) && !(x < -3 && Math.abs(z) < 1.6), `${label}: in the way`);
        if (ringside >= plan.space.usual) assert.equal(commentary({ shape, wall }).crew, 3, label);
      }
});

test("the barricade is closed all round apart from the ramp", async (t) => {
  const { T, plan, build } = await setup(t);
  for (const kind of plan.barricadeShapes)
    for (const ringside of [plan.space.least, plan.space.usual, plan.space.most]) {
      const { scene, house } = build({ venueTier: "arena", arena: { barricade: kind, ringside } });
      const { shape, wall } = house.room;
      const solid = scene.children.filter((o) => o.isInstancedMesh);
      const ray = new T.Raycaster();
      for (let degrees = 0; degrees < 360; degrees += 3) {
        const a = (degrees * Math.PI) / 180,
          way = new T.Vector3(Math.sin(a), 0, Math.cos(a)),
          r = plan.reach(shape, wall, a);
        const x = way.x * r;
        if (way.z < 0 && Math.abs(x) < 2.1) continue;
        ray.set(
          way
            .clone()
            .multiplyScalar(r - 0.12)
            .setY(-0.5),
          way,
        );
        ray.far = 0.4;
        assert.ok(ray.intersectObjects(solid).length, `${kind} ${ringside}: a hole at ${degrees} degrees`);
      }
      // Nothing across the way down from the ramp.
      ray.set(new T.Vector3(0, -0.5, -4.9), new T.Vector3(0, 0, -1));
      ray.far = 1;
      const across = ray
        .intersectObjects(solid)
        .filter(({ point }) => point.y > -0.6 && point.z > -wall - 0.3);
      assert.ok(
        across.every(({ point }) => Math.abs(point.z + 4.78) < 1.2),
        kind,
      );
    }
});

test("the ring steps stand square to the ring, against it and beside a post", async () => {
  const { stairSpots, matting } = await import("../../ui/js/ringside-ring.mjs");
  const spots = stairSpots();
  assert.equal(spots.length, 2);
  for (const { x, z, a } of spots) {
    // In the ring's own axes the sides lie on the diagonals of the match's.
    const side = [1, 3, 5, 7]
      .map((k) => (k * Math.PI) / 4)
      .find((s) => Math.cos(s - a + Math.PI / 2) > 0.999);
    assert.ok(side, "square to a side of the ring");
    const local = (px, pz) => [
      px * Math.sin(side) + pz * Math.cos(side),
      px * Math.cos(side) - pz * Math.sin(side),
    ];
    const step = (along, across) =>
      local(x + Math.cos(a) * along + Math.sin(a) * across, z - Math.sin(a) * along + Math.cos(a) * across);
    // Local x climbs towards the ring: the top step's back edge meets the skirt.
    const [top] = step(0.8035, 0),
      [foot] = step(-0.16, 0);
    assert.ok(top > matting.inner && top < matting.inner + 0.03, `the top step is ${top} m out`);
    assert.ok(foot > top + 0.9, "the first step is furthest out");
    const edges = [-0.47, 0.47].map((d) => Math.abs(step(0.4, d)[1])).sort((p, q) => p - q);
    assert.ok(edges[1] < 2.72 && edges[1] > 2.55, `beside the post, ${edges[1]} m along`);
    assert.ok(edges[0] > 1.6);
  }
});

test("a fight at ringside reaches the barricade wherever it stands", async (t) => {
  const { plan } = await setup(t);
  const { barricade, outsideShot } = await import("../../ui/js/ringside-outside.mjs");
  t.after(() => plan.useFloorPlan({ shape: plan.barricade("circle"), wall: plan.wall }));
  const beat = {
    key: "outside",
    length: 16,
    offense: 0,
    knots: [
      [0, 0],
      [16, 16],
    ],
  };
  for (const kind of plan.barricadeShapes)
    for (const gap of [plan.space.least, plan.space.usual, plan.space.most]) {
      const wall = plan.apronEdge + gap,
        shape = plan.barricade(kind, wall);
      plan.useFloorPlan({ shape, wall });
      assert.equal(barricade.x, wall);
      // The low camera stays inside the barricade, on both sides of the ring.
      for (const offense of [0, 1])
        for (let s = 1.3; s < 14.9; s += 0.1) {
          const { from } = outsideShot({ ...beat, offense }, s / 16, "mat") ?? {};
          if (!from) continue;
          const [x, y, z] = from;
          // From the match's axes to the hall's.
          const u = Math.SQRT1_2 * (x - z),
            w = Math.SQRT1_2 * (x + z);
          if (y < 0.4)
            assert.ok(
              plan.clearance(shape, wall, u, w) < -0.05,
              `${kind} ${gap}: camera at ${u}, ${w} (${s} s)`,
            );
        }
    }
});

test("the line painted on the floor keeps the barricade's shape and never crosses itself", async (t) => {
  // Each closed line stroked on any canvas, as [x, y] points.
  const lines = [];
  let paths = [];
  const own = {
    beginPath: () => (paths = []),
    moveTo: (x, y) => paths.push([[x, y]]),
    lineTo: (x, y) => paths.at(-1)?.push([x, y]),
    closePath: () => paths.length && (paths.at(-1).closed = true),
    stroke: () => lines.push(...paths.filter((line) => line.closed && line.length > 60)),
  };
  const { plan } = await setup(t);
  const ctx = new Proxy(
    {},
    {
      get: (o, k) => own[k] ?? o[k] ?? (() => ({ addColorStop() {} })),
      set: (o, k, v) => ((o[k] = v), true),
    },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  const { ringKit } = await import("../../ui/js/ringside-ring.mjs");
  for (const venueTier of ["fieldhouse", "stadium"])
    for (const shape of plan.barricadeShapes)
      for (const ringside of [2.8, 3.6, 5]) {
        lines.length = 0;
        ringKit({ name: "North Star", week: 7, venueTier, arena: { barricade: shape, ringside } }, []);
        const label = `${venueTier} ${shape} ${ringside}`;
        assert.equal(lines.length, 1, label);
        const [line] = lines;
        // Every shape bulges outwards all the way round.
        const turns = line.map(([x, y], i) => {
          const [a, b] = line[(i + 1) % line.length],
            [c, d] = line[(i + 2) % line.length];
          return (a - x) * (d - b) - (b - y) * (c - a);
        });
        const way = Math.sign(turns.reduce((sum, n) => sum + n, 0));
        assert.ok(Math.min(...turns.map((n) => n * way)) > -1e-6, label);
      }
});
