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
  const buildings = rooms.tiers.flatMap((tier) =>
    Object.keys(rooms.halls[tier]).map((hall) => ({ tier, hall, look: rooms.halls[tier][hall].look })),
  );
  return {
    T,
    ...rooms,
    ...stage,
    venue,
    roomFor,
    screenFor,
    pit,
    ringKit,
    floorStyles,
    show,
    build,
    buildings,
  };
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

test("every building has a complete look, and no two are alike", async (t) => {
  const {
    looks,
    halls,
    buildings,
    tiers,
    tierOf,
    hallFor,
    lookFor,
    floorStyles,
    stageStyles,
    walkways,
    cloths,
  } = await setup(t);
  const { ceilingNames, roofNames } = await import("../../ui/js/ringside-ceilings.mjs");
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
  // Anything else a look may carry: how its roof is lit and built.
  const extras = ["roofing", "uplight", "lift", "vaulted", "curtained", "fascia", "gilt", "haze"];
  assert.ok(buildings.length >= 14);
  for (const { tier: size, hall, look } of buildings) {
    const tier = `${size} ${hall}`;
    for (const key of keys) assert.ok(Object.hasOwn(look, key), `${tier} ${key}`);
    for (const key of Object.keys(look))
      assert.ok(keys.includes(key) || extras.includes(key), `${tier} ${key}`);
    assert.ok(!look.roofing || roofNames.includes(look.roofing), tier + " roof");
    // A room without a flat ceiling has something else overhead.
    assert.ok(!look.vaulted || ceilingNames.includes(look.feature) || look.roofing, tier + " is covered");
    assert.ok(floorStyles.includes(look.floor), tier + " floor");
    assert.ok(colour(look.ground) && colour(look.seats), tier + " ground and seats");
    assert.ok(look.walls.length === 3 && look.walls.every(colour), tier + " walls");
    assert.ok(look.risers.length === 2 && look.risers.every(colour), tier + " risers");
    assert.ok(look.air.length === 2 && look.air.every(colour), tier + " air");
    assert.ok(colour(look.ceiling), tier + " ceiling");
    for (const lamp of [look.lamp, look.beam])
      assert.ok(lamp.length === 3 && lamp.every((v) => v >= 0 && v <= 1), tier + " lamp colour");
    assert.ok(look.house >= 0.3 && look.house <= 0.95, tier + " house light");
    assert.ok(stageStyles.includes(look.stage), tier + " stage set");
    assert.ok(walkways.includes(look.ramp), tier + " ramp");
    assert.ok(Object.hasOwn(cloths, look.cloth) && colour(look.deck), tier + " curtains and stage floor");
    assert.ok(new Set(look.walls).size === 3, tier + " panels stand out from the wall");
  }
  // Sizes differ from each other: no two share walls, seats, a stage set or a feature.
  for (const field of ["walls", "seats", "stage", "feature"]) {
    const seen = tiers.map((tier) => String(looks[tier][field]));
    assert.equal(new Set(seen).size, tiers.length, field);
  }
  // Smaller rooms keep more of their house lights up.
  assert.ok(looks.school.house > looks.hall.house && looks.hall.house > looks.fieldhouse.house);
  // Buildings of one size differ overhead and in their colours. The stadium's
  // three share a pitch: the sky, the dome and the corners tell them apart.
  for (const tier of tiers) {
    const set = Object.values(halls[tier]);
    assert.equal(new Set(set.map(({ name }) => name)).size, set.length);
    assert.equal(new Set(set.map(({ look }) => String(look.air))).size, set.length, tier);
    if (tier === "stadium") continue;
    assert.equal(new Set(set.map(({ look }) => look.feature)).size, set.length, tier);
    assert.equal(new Set(set.map(({ look }) => String(look.walls))).size, set.length, tier);
    // The usual building is the look of the room itself.
    assert.equal(set[0].look, looks[tier]);
  }
  // The booked room wins, then a legacy show's built-in artwork, then the arena.
  assert.equal(tierOf({ venueTier: "hall", image: "theatre" }), "hall");
  assert.equal(tierOf({ image: "theatre" }), "theatre");
  assert.equal(tierOf({ venueTier: "__proto__", image: "data:image/webp;base64," }), "arena");
  assert.equal(tierOf(), "arena");
  assert.equal(lookFor({ venueTier: "stadium" }), looks.stadium);
  // A building belongs to one size. Anything else is the usual building.
  const hired = (venueTier, hall) => hallFor({ venueTier, arena: { hall } });
  assert.equal(hired("theatre", "ballroom"), "ballroom");
  for (const wrong of ["ballroom", "__proto__", "toString", undefined, null, 3])
    assert.equal(hired("arena", wrong), "modern");
});

test("the booking page offers the buildings the 3D match can draw", async (t) => {
  const { halls } = await setup(t);
  const vm = require("node:vm");
  const window = {};
  vm.runInNewContext(require("node:fs").readFileSync("ui/js/arena-layout.js", "utf8"), { window });
  const listed = window.RingmasterArenaLayout.HALLS;
  assert.deepEqual(Object.keys(listed), Object.keys(halls));
  for (const [tier, set] of Object.entries(halls)) {
    assert.deepEqual(
      Array.from(listed[tier], ({ id, name }) => [id, name]),
      Object.entries(set).map(([id, { name }]) => [id, name]),
    );
    for (const { note } of listed[tier]) assert.ok(note.length > 10 && !note.endsWith("."));
  }
});

test("each building wears its own look, and only its own feature and roof", async (t) => {
  const { T, buildings, build, ringKit } = await setup(t);
  const { ceilingNames, roofNames } = await import("../../ui/js/ringside-ceilings.mjs");
  const features = [
    ...new Set([...buildings.map(({ look }) => look.feature).filter(Boolean), ...ceilingNames]),
  ];
  for (const { tier: venueTier, hall, look } of buildings) {
    const tier = `${venueTier} ${hall}`;
    const { scene, house } = build(venueTier, { arena: { hall } });
    assert.equal(house.look, look);
    assert.equal(house.room.hall, hall);
    assert.equal(scene.background.getHex(), look.air[0], tier + " background");
    assert.equal(scene.fog.color.getHex(), look.air[1], tier + " haze");
    // The rig's lamps glow in the room's colour until a wrestler's colour washes over.
    const halo = scene.children.find((obj) => obj.geometry?.attributes?.source).material.uniforms;
    assert.deepEqual(halo.base.value.toArray(), look.lamp, tier + " lamp glow");
    house.animate(60, 0.5, { t: 0 }, null);
    assert.deepEqual(halo.tint.value.toArray(), look.lamp, tier + " lamp tint at rest");
    assert.equal(halo.wash.value, 0);
    // A flat ceiling, a vault or a dome, or the sky.
    const ceiling = scene.getObjectByName("Ceiling");
    assert.equal(Boolean(ceiling), venueTier !== "stadium" && !look.vaulted, tier + " ceiling");
    if (ceiling) assert.equal(ceiling.material.color.getHex(), look.ceiling);
    for (const name of [...features, ...roofNames])
      assert.equal(
        Boolean(scene.getObjectByName(name)),
        name === look.feature || name === look.roofing,
        `${tier}: ${name}`,
      );
    // The floor inside the barricade is laid in the room's finish.
    const kit = ringKit(
      { name: "North Star", colour: "#d4af37", venueTier, arena: { hall } },
      [0.45, 0.82, 1.19],
    );
    assert.equal(kit.floor[1].userData.style, look.floor, tier + " floor");
  }
  // A hall is strung with bulbs; a stadium has banks of floodlights.
  const lamps = (tier) => fixtures(T, build(tier).scene).lamps.length;
  assert.ok(lamps("hall") > lamps("school") + 100, "festoon bulbs");
  assert.ok(lamps("stadium") > lamps("arena") + 100, "floodlight banks");
  // The pennants take the show's colour and the room's trim in turn.
  const flags = build("fieldhouse").scene.getObjectByName("Pennants");
  const first = new T.Color(),
    second = new T.Color();
  flags.getColorAt(0, first);
  flags.getColorAt(1, second);
  assert.equal(first.getHexString(), "d4af37");
  assert.notEqual(second.getHexString(), first.getHexString());
});

test("nothing in a roof comes between a camera and the ring or the screen", async (t) => {
  const { T, buildings, build } = await setup(t);
  const { hallLens, openingShot, wholeHall, wideMatch } = await import("../../ui/js/ringside-stagefx.mjs");
  const ray = new T.Raycaster();
  ray.params.Line.threshold = 0.05;
  const lens = (fov, near, from, to) => {
    const camera = new T.PerspectiveCamera(fov, 16 / 9, near, 160);
    camera.position.set(...from);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    return camera;
  };
  // The overhead camera, in the hall's own axes.
  const down = lens(36, 0.075, [Math.sin(0.7) * 1.5, 11.79, Math.cos(0.7) * 1.5], [0, 0.39, 0]);
  for (const { tier, hall, look } of buildings) {
    const { scene, house } = build(tier, { arena: { hall } });
    const overhead = [look.feature, look.roofing].filter(Boolean).map((name) => scene.getObjectByName(name));
    if (tier === "stadium") overhead.push(scene.getObjectByName("Stadium"));
    assert.ok(overhead.every(Boolean) && overhead.length, `${tier} ${hall}`);
    const where = (hit) =>
      `${tier} ${hall}: ${hit?.object.name || hit?.object.type} at ${hit?.point.toArray().map((n) => n.toFixed(1))}`;
    // The whole picture from above, corner to corner, down to the ropes.
    for (let x = -1; x <= 1.001; x += 0.1)
      for (let y = -1; y <= 1.001; y += 0.1) {
        ray.setFromCamera(new T.Vector2(x, y), down);
        ray.near = 0.075;
        ray.far = 8;
        const [hit] = ray.intersectObjects(overhead, true);
        assert.ok(!hit, "overhead, " + where(hit));
      }
    // From behind the ring, in a match and as the first entrance opens.
    const screen = scene.getObjectByName("Main screen");
    const { width, height } = screen.geometry.parameters;
    const middle = screen.getWorldPosition(new T.Vector3());
    const targets = [
      new T.Vector3(0, 1.8, 0),
      middle,
      ...[-0.45, 0, 0.45].flatMap((u) =>
        [-0.45, 0.45].map((v) => middle.clone().add(new T.Vector3(u * width, v * height, 0.05))),
      ),
    ];
    const wide = wideMatch(house.room, house.screenTop);
    const eyes = [
      [2.6, [Math.sin(wide.angle) * wide.distance, wide.height, Math.cos(wide.angle) * wide.distance]],
    ];
    if (tier !== "stadium")
      for (const s of [0, openingShot / 2, openingShot - 0.01]) {
        const { from, aim } = wholeHall(s, true, house.room);
        // Under the roof, over the back row, inside the wall.
        assert.ok(from[1] < house.room.roof - 1 && from[1] > house.room.last.y + 1.4, `${tier} ${hall}`);
        assert.ok(Math.hypot(from[0], from[2]) < house.room.radius - 0.5);
        const camera = lens(hallLens, 0.075, from, aim);
        for (const point of [new T.Vector3(0, 1.1, 0), middle]) {
          const seen = point.clone().project(camera);
          assert.ok(
            Math.abs(seen.x) < 0.9 && Math.abs(seen.y) < 0.9,
            `${tier} ${hall} opens on the ring and stage: ${seen.toArray()}`,
          );
        }
        eyes.push([0.075, from]);
      }
    for (const [near, from] of eyes) {
      const eye = new T.Vector3(...from);
      for (const target of targets) {
        ray.set(eye, target.clone().sub(eye).normalize());
        ray.near = near;
        ray.far = eye.distanceTo(target) - 0.02;
        // A string of bulbs may cross a corner of the screen, not its middle.
        const edge = near < 1 || ![0, 1].some((k) => target === targets[k]);
        const [hit] = ray
          .intersectObjects(overhead, true)
          .filter(({ object }) => !edge || !object.isLineSegments);
        assert.ok(!hit, "from behind the ring, " + where(hit));
      }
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
  draw({ box: put(boxes), panel: flat, plate: flat, curtain: flat, flare: (...args) => lamps.push(args) });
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

test("every stadium seat is clear of the ramp, the masts, the stage and the other seats", async (t) => {
  const { T, roomFor } = await setup(t);
  const { barricadeShapes, clearance } = await import("../../ui/js/hall-plan.mjs");
  const { eachSeat } = await import("../../ui/js/ringside-crowd.mjs");
  const { bowl, longRamp, masts } = await import("../../ui/js/ringside-stadium.mjs");
  const { reach } = await import("../../ui/js/hall-plan.mjs");
  assert.equal(longRamp.run, 22);
  for (const hall of ["bowl", "dome", "stands"])
    for (const barricade of barricadeShapes)
      for (const ringside of [2.8, 3.6, 5]) {
        const room = roomFor({ venueTier: "stadium", arena: { hall, barricade, ringside } });
        const where = `${hall} ${barricade} ${ringside}`;
        const legs = masts.headings.map((a) => {
          const far = reach(room.shape, room.mast, a);
          return [Math.sin(a) * far, Math.cos(a) * far];
        });
        let count = 0,
          corners = 0;
        const grid = new Map();
        for (const [i, stand] of room.stands.entries())
          eachSeat(stand, ({ x, z }, { y }) => {
            count++;
            // Clear of the ramp and its rails, for its whole length.
            if (z < 0 && z > -4.8 - 9.8 - longRamp.run) assert.ok(Math.abs(x) > 2.3, `${where} on the ramp`);
            assert.ok(clearance(room.shape, room.wall, x, z) > 0.6, `${where} behind the barricade`);
            if (!i) {
              for (const [mx, mz] of legs) assert.ok(Math.hypot(mx - x, mz - z) > 0.95, `${where} in a mast`);
              assert.ok(clearance(bowl.shape, bowl.front, x, z) < -1, `${where} inside the pitch wall`);
              // Half a metre from everyone else on the floor.
              const cell = `${Math.round(x)},${Math.round(z)}`;
              for (let a = -1; a <= 1; a++)
                for (let b = -1; b <= 1; b++)
                  for (const [ox, oz] of grid.get(`${Math.round(x) + a},${Math.round(z) + b}`) ?? [])
                    assert.ok(Math.hypot(ox - x, oz - z) > 0.4, `${where} two in a seat`);
              grid.set(cell, [...(grid.get(cell) ?? []), [x, z]]);
            } else {
              assert.ok(y > 0.4, "the tiers are off the pitch");
              if (Math.abs(x) > 22 && (z > 22 || z < -46)) corners++;
            }
          });
        assert.ok(count > (hall === "stands" ? 14000 : 26000), `${where} seats ${count}`);
        assert.equal(corners === 0, hall === "stands", `${where} has ${corners} in the corners`);
      }
  assert.ok(T);
});

test("the long ramp is one slope from the stage to the ring, and the cut keeps the wrestler on it", async (t) => {
  const { T, build } = await setup(t);
  const { longRamp } = await import("../../ui/js/ringside-stadium.mjs");
  const { ramp, rampHeight, walkPosition } = await import("../../ui/js/ringside-footwork.mjs");
  const { longWalk, openingShot } = await import("../../ui/js/ringside-stagefx.mjs");
  const { run, rise } = longRamp;
  const slope = Math.tan(ramp.pitch);
  assert.ok(Math.abs(rise / run - slope) < 1e-9);
  const { scene, house } = build("stadium");
  assert.deepEqual([house.room.run, house.room.rise], [run, rise]);
  // One surface, with no step, from the edge of the stage to the floor.
  const solid = [];
  scene.traverse(
    (o) => o.isMesh && !o.material.transparent && !o.geometry.isInstancedBufferGeometry && solid.push(o),
  );
  const down = new T.Raycaster();
  const ground = (z, above) => {
    down.set(new T.Vector3(0.4, above, z), new T.Vector3(0, -1, 0));
    return down.intersectObjects(solid, false)[0].point.y;
  };
  for (let z = ramp.edge - run + 0.1; z < ramp.end - 0.2; z += 0.4) {
    const expected = ramp.top + rise - (z + run - ramp.edge) * slope;
    const found = ground(z, expected + 2.2);
    assert.ok(Math.abs(found - expected) < 0.05, `ramp at ${z.toFixed(1)}: ${found} for ${expected}`);
  }
  // The first shot has the stage where every hall has it. The cut comes once
  // the wrestler is on the slope, so both ends of it are the same ramp.
  assert.ok(longWalk.cut > openingShot + 1);
  const at = (s) => walkPosition(s - 1.3);
  assert.ok(at(longWalk.cut) > ramp.edge, "on the slope at the cut");
  assert.ok(
    Math.abs(rampHeight(at(longWalk.cut)) - (ramp.top - (at(longWalk.cut) - ramp.edge) * slope)) < 0.02,
  );
  // The second shot stays over the ramp and its wrestler, and moves smoothly.
  for (const side of [0, 1])
    for (const motion of [true, false]) {
      let last = null;
      for (let s = longWalk.cut; s < 7; s += 1 / 60) {
        const z = at(s),
          { from, aim } = longWalk.shot(s, side, z, rampHeight(z), { motion });
        assert.ok(from[2] > z + 1.2 && Math.abs(from[0]) < 2.3, "ahead of the wrestler, inside the rails");
        assert.ok(from[1] > rampHeight(z) + 1.4);
        if (last)
          assert.ok(Math.hypot(...from.map((n, k) => n - last[k])) < 0.12, `a jump at ${s.toFixed(2)}`);
        last = from;
        assert.equal(aim[2], z);
      }
    }
  assert.equal(longWalk.shot(longWalk.cut - 0.01, 0, 0, 0), null);
  assert.equal(longWalk.ground(openingShot, true), null);
});

test("the stadium's searchlights and dome only ever move and change slowly", async (t) => {
  const { build } = await setup(t);
  const cue = (wash) => ({ colour: [1, 0.2, 0.3], wash, haze: 0, pyro: null, aim: null });
  for (const hall of ["bowl", "dome"]) {
    const { scene, house } = build("stadium", { arena: { hall } });
    const beams = [];
    scene.traverse((o) => o.name === "Searchlight" && beams.push(o));
    assert.equal(beams.length, 6);
    const glow = beams[0].material.uniforms.glow.value;
    const cloth = scene.getObjectByName("White dome");
    assert.equal(Boolean(cloth), hall === "dome");
    assert.equal(Boolean(scene.getObjectByName("Dusk sky")), hall !== "dome");
    let last = null;
    for (let i = 0; i <= 1200; i++) {
      house.animate(i / 60, 0.5, { beat: { walk: 0 }, u: 0.3 }, cue(Math.min(1, i / 60)));
      const now = beams.flatMap((b) => [b.rotation.x, b.rotation.z]);
      if (last) now.forEach((a, k) => assert.ok(Math.abs(a - last[k]) < 0.001, "a beam jumps"));
      last = now;
      assert.equal(beams[0].material.uniforms.glow.value, glow, "a beam's brightness never changes");
    }
    if (cloth) {
      assert.equal(cloth.material.uniforms.wash.value, 1);
      assert.doesNotMatch(cloth.material.fragmentShader, /time/);
      house.animate(3, 0.5, {}, { ...cue(0), colour: null });
      assert.equal(cloth.material.uniforms.wash.value, 0);
    }
    // The same moment is the same picture, and reduced motion holds it still.
    house.animate(20, 0.5, { beat: { walk: 0 }, u: 0.3 }, cue(1));
    assert.deepEqual(
      beams.flatMap((b) => [b.rotation.x, b.rotation.z]),
      last,
    );
  }
  globalThis.window.RingmasterMotion.enabled = () => false;
  const { scene, house } = build("stadium");
  const beam = scene.getObjectByName("Searchlight");
  house.animate(1, 0.5, {}, cue(1));
  const still = beam.rotation.toArray();
  house.animate(9, 0.5, {}, cue(1));
  assert.deepEqual(beam.rotation.toArray(), still);
});
