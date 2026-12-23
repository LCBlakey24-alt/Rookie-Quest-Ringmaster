const assert = require("node:assert/strict");
const test = require("node:test");

// Each booked room has its own finish: floor, walls, seats, ceiling, lamp
// colour, house light and one feature of its own. Build the real Three.js
// rooms without a GPU; only 2D texture paint commands are replaced.
async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const rooms = await import("../../ui/js/ringside-rooms.mjs");
  const { venue, roomFor, screenFor, pit } = await import("../../ui/js/ringside-venue.mjs");
  const stage = await import("../../ui/js/ringside-stageset.mjs");
  const { ringKit, floorStyles } = await import("../../ui/js/ringside-ring.mjs");
  const { show } = await import("../../ui/js/ringside-show.mjs");
  const ctx = new Proxy(
    {},
    { get: (_, key) => (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}) },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.window = { RingmasterMotion: { enabled: () => true } };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  function build(venueTier, more = {}) {
    const scene = new T.Scene();
    const house = venue(scene, { name: "North Star", week: 7, colour: "#d4af37", venueTier, ...more });
    scene.updateMatrixWorld();
    return { scene, house };
  }
  return { T, ...rooms, ...stage, venue, roomFor, screenFor, pit, ringKit, floorStyles, show, build };
}

// Lamps and scenery boxes as plain lists, to compare one build with another.
function fixtures(T, scene) {
  const source = scene.children.find((obj) => obj.geometry?.attributes?.source).geometry.attributes.source;
  const lamps = Array.from({ length: source.count }, (_, i) => [
    source.getX(i),
    source.getY(i),
    source.getZ(i),
    source.getW(i),
  ]);
  const boxes = [];
  const matrix = new T.Matrix4();
  for (const set of scene.children.filter(
    (obj) => obj.isInstancedMesh && obj.geometry.type === "BoxGeometry",
  ))
    for (let i = 0; i < set.count; i++) {
      set.getMatrixAt(i, matrix);
      boxes.push(matrix.elements.slice(12, 15));
    }
  return { lamps, boxes };
}
// What `b` has that `a` lacks, matching exact values.
function extra(a, b) {
  const count = new Map();
  for (const item of a) count.set(String(item), (count.get(String(item)) ?? 0) + 1);
  return b.filter((item) => {
    const left = count.get(String(item)) ?? 0;
    if (left) count.set(String(item), left - 1);
    return !left;
  });
}

test("every room has a complete look, and the arena keeps its original finish", async (t) => {
  const { looks, tiers, tierOf, lookFor, floorStyles, stageStyles, walkways, cloths, show } = await setup(t);
  assert.deepEqual(tiers, ["school", "hall", "fieldhouse", "theatre", "arena", "stadium"]);
  const keys = [
    "floor",
    "ground",
    "walls",
    "risers",
    "seats",
    "ceiling",
    "air",
    "lamp",
    "beam",
    "house",
    "stage",
    "ramp",
    "cloth",
    "deck",
    "feature",
  ];
  const colour = (value) => Number.isInteger(value) && value >= 0 && value <= 0xffffff;
  for (const tier of tiers) {
    const look = looks[tier];
    assert.deepEqual(Object.keys(look), keys, tier);
    assert.ok(floorStyles.includes(look.floor), tier + " floor");
    assert.ok(colour(look.ground) && colour(look.seats), tier + " ground and seats");
    assert.ok(look.walls.length === 3 && look.walls.every(colour), tier + " walls");
    assert.ok(look.risers.length === 2 && look.risers.every(colour), tier + " risers");
    assert.ok(look.air.length === 2 && look.air.every(colour), tier + " air");
    assert.ok(colour(look.ceiling), tier + " ceiling");
    for (const lamp of [look.lamp, look.beam])
      assert.ok(lamp.length === 3 && lamp.every((v) => v >= 0 && v <= 1), tier + " lamp colour");
    assert.ok(look.house >= 0.3 && look.house <= 0.85, tier + " house light");
    assert.ok(stageStyles.includes(look.stage), tier + " stage set");
    assert.ok(walkways.includes(look.ramp), tier + " ramp");
    assert.ok(Object.hasOwn(cloths, look.cloth) && colour(look.deck), tier + " curtains and stage floor");
    // The panel shades are the lighter of the wall's colours.
    assert.ok(look.walls[2] > look.walls[0], tier + " panels lighter than the wall");
  }
  // Rooms differ from each other: no two share walls, seats, a stage set or a feature.
  for (const field of ["walls", "seats", "stage", "feature"]) {
    const seen = tiers.map((tier) => String(looks[tier][field]));
    assert.equal(new Set(seen).size, tiers.length, field);
  }
  // Smaller rooms keep more of their house lights up.
  assert.ok(looks.school.house > looks.hall.house && looks.hall.house > looks.fieldhouse.house);
  assert.ok(looks.fieldhouse.house >= looks.arena.house && looks.arena.house > looks.stadium.house);
  // The arena is the room it was before rooms had looks, with paler steps so
  // the rows show between the fans.
  assert.deepEqual(looks.arena, {
    floor: "concrete",
    ground: 0x151d2c,
    walls: [0x101929, 0x253446, 0x38465b],
    risers: [0x222c42, 0x2a3650],
    seats: 0xbb7947,
    ceiling: 0x040711,
    air: [0x050913, 0x061126],
    lamp: [0.36, 0.69, 1],
    beam: [0.41, 0.68, 1],
    house: show.house,
    stage: "led",
    ramp: "steel",
    cloth: "navy",
    deck: 0x121723,
    feature: null,
  });
  // The booked room wins, then a legacy show's built-in artwork, then the arena.
  assert.equal(tierOf({ venueTier: "hall", image: "theatre" }), "hall");
  assert.equal(tierOf({ image: "theatre" }), "theatre");
  assert.equal(tierOf({ venueTier: "__proto__", image: "data:image/webp;base64," }), "arena");
  assert.equal(tierOf(), "arena");
  assert.equal(lookFor({ venueTier: "stadium" }), looks.stadium);
});

test("each built room wears its own look and only its own feature", async (t) => {
  const { T, looks, tiers, build, ringKit } = await setup(t);
  const features = tiers.map((tier) => looks[tier].feature).filter(Boolean);
  for (const tier of tiers) {
    const look = looks[tier];
    const { scene, house } = build(tier);
    assert.equal(house.look, look);
    assert.equal(scene.background.getHex(), look.air[0], tier + " background");
    assert.equal(scene.fog.color.getHex(), look.air[1], tier + " haze");
    // The rig's lamps glow in the room's colour until a wrestler's colour washes over.
    const halo = scene.children.find((obj) => obj.geometry?.attributes?.source).material.uniforms;
    assert.deepEqual(halo.base.value.toArray(), look.lamp, tier + " lamp glow");
    house.animate(60, 0.5, { t: 0 }, null);
    assert.deepEqual(halo.tint.value.toArray(), look.lamp, tier + " lamp tint at rest");
    assert.equal(halo.wash.value, 0);
    const ceiling = scene.getObjectByName("Ceiling");
    assert.ok(ceiling, tier + " ceiling");
    assert.equal(ceiling.material.color.getHex(), look.ceiling);
    for (const name of features) {
      const found = scene.getObjectByName(name);
      assert.equal(Boolean(found), name === look.feature, `${tier} has ${name}: ${Boolean(found)}`);
    }
    // The floor inside the barricade is laid in the room's finish.
    const kit = ringKit({ name: "North Star", colour: "#d4af37", venueTier: tier }, [0.45, 0.82, 1.19]);
    assert.equal(kit.floor[1].userData.style, look.floor, tier + " floor");
  }
  // A hall is strung with bulbs; a stadium stands floodlight towers on the pitch.
  const lamps = (tier) => fixtures(T, build(tier).scene).lamps.length;
  assert.ok(lamps("hall") > lamps("school") + 100, "festoon bulbs");
  assert.ok(lamps("stadium") > lamps("arena") + 30, "floodlight banks");
  // The pennants take the show's colour and the room's trim in turn.
  const flags = build("fieldhouse").scene.getObjectByName("Pennants");
  const first = new T.Color(),
    second = new T.Color();
  flags.getColorAt(0, first);
  flags.getColorAt(1, second);
  assert.equal(first.getHexString(), "d4af37");
  assert.notEqual(second.getHexString(), first.getHexString());
});

test("room features stay out of the overhead shot and the wide camera's view of the ring and screen", async (t) => {
  const { T, looks, tiers, build } = await setup(t);
  const overhead = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66);
  overhead.position.set(Math.sin(0.7) * 1.5, 11.79, Math.cos(0.7) * 1.5);
  overhead.lookAt(0, 0.39, 0);
  overhead.updateMatrixWorld();
  const seen = (p) => {
    const q = p.clone().project(overhead);
    return Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1 && Math.abs(q.z) <= 1;
  };
  const wide = new T.Vector3(3.85, 6.47, 15.08);
  for (const tier of tiers.filter((name) => looks[name].feature)) {
    const { scene } = build(tier);
    // Build the same room without its feature, to find what the feature added.
    const feature = looks[tier].feature;
    looks[tier].feature = null;
    let plain;
    try {
      plain = fixtures(T, build(tier).scene);
    } finally {
      looks[tier].feature = feature;
    }
    const full = fixtures(T, scene);
    const lamps = extra(plain.lamps, full.lamps).map(([x, y, z, size]) => [new T.Vector3(x, y, z), size]);
    const boxes = extra(plain.boxes, full.boxes).map(([x, y, z]) => new T.Vector3(x, y, z));
    const points = [...boxes, ...lamps.map(([p]) => p)];
    // Pennants are cloth. Every other feature lights itself.
    if (feature !== "pennants") assert.ok(lamps.length > 0, tier + " feature adds lamps");
    scene.getObjectByName(feature).traverse((obj) => {
      const position = obj.geometry?.attributes.position;
      if (obj.isLineSegments)
        for (let i = 0; i < position.count; i++)
          points.push(new T.Vector3().fromBufferAttribute(position, i));
      if (obj.isInstancedMesh) {
        const box = new T.Box3();
        const corner = new T.Vector3();
        obj.geometry.computeBoundingBox();
        for (let i = 0; i < obj.count; i++) {
          const matrix = new T.Matrix4();
          obj.getMatrixAt(i, matrix);
          box.copy(obj.geometry.boundingBox).applyMatrix4(matrix);
          for (let k = 0; k < 8; k++)
            points.push(
              corner
                .set(
                  k & 1 ? box.max.x : box.min.x,
                  k & 2 ? box.max.y : box.min.y,
                  k & 4 ? box.max.z : box.min.z,
                )
                .clone(),
            );
        }
      }
    });
    assert.ok(points.length > 20, tier + " feature is built");
    for (const p of points)
      assert.ok(!seen(p), `${tier} ${feature} at ${p.toArray()} shows in the overhead shot`);
    // Nothing the feature adds crosses the wide camera's lines to the ring and the screen.
    const screen = scene.getObjectByName("Main screen").position;
    const closest = new T.Vector3();
    for (const target of [new T.Vector3(0, 1.8, 0), screen]) {
      const line = new T.Line3(wide, target);
      for (const [p, size] of lamps) {
        line.closestPointToPoint(p, true, closest);
        assert.ok(
          closest.distanceTo(p) > size / 2,
          `${tier} lamp at ${p.toArray()} in front of the wide camera`,
        );
      }
      const ray = new T.Raycaster(
        wide,
        target.clone().sub(wide).normalize(),
        0,
        wide.distanceTo(target) - 0.02,
      );
      ray.params.Line.threshold = 0.05;
      assert.equal(
        ray.intersectObject(scene.getObjectByName(feature), true).length,
        0,
        tier + " feature blocks",
      );
    }
  }
});

// Every box a stage set or a wall finish asks for, with its corners in the room.
function record(T, draw) {
  const at = new T.Object3D();
  const boxes = [],
    cloth = [],
    lamps = [];
  const put =
    (list) =>
    (x, y, z, w, h, d, colour, yaw = 0, pitch = 0, roll = 0) => {
      at.position.set(x, y, z);
      at.scale.set(w, h, d);
      at.rotation.set(pitch, yaw, roll, "YXZ");
      at.updateMatrix();
      const corners = [-0.5, 0.5].flatMap((i) =>
        [-0.5, 0.5].flatMap((j) => [-0.5, 0.5].map((k) => new T.Vector3(i, j, k).applyMatrix4(at.matrix))),
      );
      list.push({ corners, bounds: new T.Box3().setFromPoints(corners), matrix: at.matrix.clone(), colour });
    };
  const flat = (x, y, z, w, h, yaw) => put(cloth)(x, y, z, w, h, 0.01, 0, yaw);
  draw({ box: put(boxes), panel: flat, curtain: flat, flare: (...args) => lamps.push(args) });
  return { boxes, cloth, lamps };
}
// Sample points over a box, dense enough to find one that crosses a space.
const inside = (T, { matrix }, holds) => {
  const p = new T.Vector3();
  for (let i = 0; i <= 8; i++)
    for (let j = 0; j <= 8; j++)
      for (let k = 0; k <= 8; k++)
        if (holds(p.set(i / 8 - 0.5, j / 8 - 0.5, k / 8 - 0.5).applyMatrix4(matrix))) return p.toArray();
  return null;
};

test("every stage set leaves the door, the walk, the screens and the standing area clear", async (t) => {
  const { T, tiers, stageSet, roomFor, screenFor, pit } = await setup(t);
  const { rampHeight, ramp } = await import("../../ui/js/ringside-footwork.mjs");
  const counts = new Set();
  for (const venueTier of tiers)
    for (const hired of [false, true]) {
      const room = roomFor({ name: "North Star", colour: "#d4af37", venueTier });
      const screen = screenFor(room, hired);
      const { boxes, cloth, lamps } = record(T, (set) => stageSet(set, room, screen));
      if (!hired) counts.add([boxes.length, cloth.length, lamps.length].join());
      const name = venueTier + (hired ? " with a video wall" : "");
      assert.ok(boxes.length > 40 && lamps.length >= 10, name + " is built and lit");
      const half = screen.width / 2,
        base = 3.71;
      const spaces = {
        // The door, and the full width of the walk up to a raised hand.
        door: ({ x, y, z }) => Math.abs(x) < 1.72 && y > 0.32 && y < 3.36 && z > -17.5,
        walk: ({ x, y, z }) => z > ramp.edge && Math.abs(x) < 2 && y > rampHeight(z) + 0.1 && y < 3.4,
        // Nothing hangs in front of the picture. The inner towers may cover the
        // last 17 cm at each edge, as the arena's always have.
        screen: ({ x, y, z }) =>
          z > -16.66 && Math.abs(x) < half - 0.17 && y > base + 0.02 && y < base + screen.height - 0.02,
        // The hired portrait banners stand out from the flats beside the door.
        banner: ({ x, y, z }) =>
          Math.abs(Math.abs(x) - (1.77 + room.portalWidth / 2) / 2) < 0.45 &&
          y > 1.2 &&
          y < 2.78 &&
          z > -16.24,
        pit: ({ x, y, z }) => Math.abs(x) > pit.inner && Math.abs(x) < 7.4 && z > pit.back && y < 1.6,
        roof: ({ y }) => y > room.roof,
        // A set stands on its stage: nothing floats out past the last tower.
        wide: ({ x }) => Math.abs(x) > room.stageWidth / 2 + 0.9,
      };
      for (const item of [...boxes, ...cloth])
        for (const [space, holds] of Object.entries(spaces)) {
          const at = inside(T, item, holds);
          assert.equal(at, null, `${name}: something is in the ${space} at ${at}`);
        }
      for (const [x, y, z] of lamps) {
        // The towers step forward half a metre at a time; no lamp stands out past the last.
        const front = -16 + (room.wings - 1) * 0.506 + 0.9;
        assert.ok(y < room.roof && z < front, name + " lamps stay on the set");
        assert.ok(!spaces.walk({ x, y, z }) && !spaces.door({ x, y, z }), name + " lamps clear of the walk");
      }
      // Both sides match.
      const side = (d) =>
        boxes
          .filter(
            ({ matrix }) => Math.sign(matrix.elements[12]) === d && Math.abs(matrix.elements[12]) > 0.05,
          )
          .map(({ matrix }) => [Math.abs(matrix.elements[12]), matrix.elements[13], matrix.elements[14]])
          .map((p) => p.map((n) => (n + 0).toFixed(3)).join())
          .sort();
      assert.deepEqual(side(-1), side(1), name + " is symmetrical");
    }
  assert.equal(counts.size, tiers.length, "six different sets");
});

test("wall finishes stay flat to the walls of the small rooms, and big bowls have none", async (t) => {
  const { T, tiers, wallFinish, roomFor } = await setup(t);
  for (const venueTier of tiers) {
    const room = roomFor({ name: "North Star", colour: "#d4af37", venueTier });
    const start = Math.max(4.98, Math.sqrt(Math.max(0, room.radius ** 2 - 10.18 ** 2)));
    const { boxes } = record(T, (set) => wallFinish(set, room, start));
    if (venueTier === "arena" || venueTier === "stadium") {
      assert.equal(boxes.length, 0, venueTier);
      continue;
    }
    assert.ok(boxes.length > 40, `${venueTier} has ${boxes.length} pieces`);
    for (const { corners, bounds } of boxes) {
      const side = corners.every((p) => Math.abs(p.x) > 9.95 && Math.abs(p.x) < 10.2);
      const back = corners.every((p) => p.z < -19.58 && p.z > -19.84);
      assert.ok(side || back, `${venueTier} finish leaves the wall at ${bounds.min.toArray()}`);
      assert.ok(bounds.max.y < room.roof, venueTier + " under the roof");
      if (side)
        assert.ok(bounds.max.z < -start + 0.05 && bounds.min.z > -19.9, venueTier + " on the straight wall");
      // The back wall is only finished where the stage does not hide it.
      if (back && !side) assert.ok(Math.min(...corners.map((p) => Math.abs(p.x))) > room.stageWidth / 2);
    }
  }
});

test("each ramp is covered in its room's own material and the walk stays one flat surface", async (t) => {
  const { tiers, looks, walkways, build } = await setup(t);
  const { ramp } = await import("../../ui/js/ringside-footwork.mjs");
  assert.deepEqual([...new Set(tiers.map((tier) => looks[tier].ramp))].sort(), [...walkways].sort());
  for (const tier of tiers) {
    const { scene } = build(tier);
    const covers = scene.children.filter(
      (o) => o.geometry?.type === "PlaneGeometry" && o.geometry.parameters.width === 3.6,
    );
    assert.equal(covers.length, 2, tier + " ramp and landing");
    assert.equal(covers[0].material, covers[1].material, tier + " one covering throughout");
    const { map, roughness, metalness } = covers[0].material;
    assert.ok(Math.abs(map.repeat.y - (ramp.end - ramp.edge) / 3.6) < 1e-9 || looks[tier].ramp === "steel");
    // Only steel shines.
    if (looks[tier].ramp !== "steel") assert.ok(metalness === 0 && roughness > 0.7, tier + " is matt");
  }
});

test("the stadium's floodlight towers stand in the aisle, clear of every seat, and show in the wide shot", async (t) => {
  const { T, looks, build } = await setup(t);
  const full = fixtures(T, build("stadium").scene);
  looks.stadium.feature = null;
  let plain;
  try {
    plain = build("stadium").scene;
  } finally {
    looks.stadium.feature = "floodlights";
  }
  const seats = plain.children
    .filter((o) => o.geometry?.attributes.part && o.geometry.attributes.seat)
    .flatMap(({ geometry: { attributes } }) =>
      Array.from({ length: attributes.seat.count }, (_, i) => [
        attributes.seat.getX(i),
        attributes.seat.getZ(i),
      ]),
    );
  assert.ok(seats.length > 9000);
  const bare = fixtures(T, plain);
  const legs = extra(bare.boxes, full.boxes).filter(([, y]) => y < 5);
  assert.ok(legs.length > 40);
  for (const [x, , z] of legs) {
    const nearest = Math.min(...seats.map(([sx, sz]) => Math.hypot(x - sx, z - sz)));
    assert.ok(
      nearest > 0.42,
      `tower at ${x.toFixed(2)}, ${z.toFixed(2)} is ${nearest.toFixed(2)} m from a seat`,
    );
    // Outside the barricade, the crew and the standing area.
    assert.ok(Math.hypot(x, z) > 10.6 && z > -10);
  }
  const wide = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66);
  wide.position.set(3.85, 6.47, 15.08);
  wide.lookAt(0, 2.37, 0);
  wide.updateMatrixWorld();
  const lamps = extra(bare.lamps, full.lamps);
  assert.equal(lamps.length, 4 * 8);
  const shown = lamps
    .map(([x, y, z]) => new T.Vector3(x, y, z).project(wide))
    .filter((p) => Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1);
  assert.ok(shown.length >= 8, `${shown.length} lamps in the wide shot`);
});
