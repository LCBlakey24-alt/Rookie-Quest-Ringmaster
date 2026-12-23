const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { setup, find, hire, points, fits, slow } = require("./stage-fit.cjs");

// The ready-made stages, the three kinds of ramp and the lights that go with
// them. The big events' own stages are in event-stages.test.cjs.
const root = path.join(__dirname, "../..");
const usual = ({ stages }) => Object.keys(stages).filter((id) => !stages[id].crest);
function lists() {
  globalThis.window = {};
  const file = require.resolve("../../ui/js/arena-layout.js");
  delete require.cache[file];
  require(file);
  const layout = globalThis.window.RingmasterArenaLayout;
  delete globalThis.window;
  return layout;
}
test("the booking page offers the stages, ramps, floors and lights a 3D match can draw, with a picture of each", async (t) => {
  const layout = lists();
  const plan = await setup(t);
  const ids = (list) => list.map(({ id }) => id);
  assert.deepEqual(ids(layout.STAGES), Object.keys(plan.stages));
  assert.equal(layout.STAGES[0].id, "house");
  assert.ok(layout.STAGES.length >= 26);
  assert.deepEqual(ids(layout.RAMPS), plan.ramps);
  assert.deepEqual(ids(layout.FLOORS), plan.floors);
  assert.deepEqual(ids(layout.PARTS), plan.parts);
  assert.deepEqual(ids(layout.PLACES), plan.places);
  assert.equal(new Set(layout.STAGES.map(({ name }) => name)).size, layout.STAGES.length);
  assert.equal(new Set(layout.STAGES.map(({ note }) => note)).size, layout.STAGES.length);
  // The page and the match agree on what a choice means, changed or not.
  const same = (arena) => {
    const { stage, ramp, floor, parts } = layout.stageOf(arena);
    const drawn = plan.stagePlan({ arena });
    assert.deepEqual([stage, ramp, parts], [drawn.id, drawn.ramp, drawn.parts], JSON.stringify(arena));
    assert.equal(floor === "house" ? null : floor, drawn.floor);
  };
  for (const { id } of layout.STAGES) {
    same({ stage: id });
    same({ stage: id, ramp: "runway", floor: "carpet", parts: { fire: "off", lasers: "all" } });
    assert.equal(layout.stageOf({ stage: id }).changed, false);
    assert.equal(layout.stageOf({ stage: id, parts: { struts: "all" } }).changed, true);
    const art = fs.readFileSync(path.join(root, `assets/stages/${id}.webp`));
    assert.equal(art.toString("latin1", 8, 12), "WEBP");
    assert.ok(art.length < 60000, id + " picture is small enough for the page");
  }
  same({});
  same(undefined);
  same({ stage: "constructor", ramp: "toString", floor: 4, parts: { fire: "moon", __proto__: "all" } });
});

test("a chosen stage is saved with the date, brings its own ramp and lights, and old choices still work", () => {
  const { clean, merge, problem, complete, stageOf, STAGES } = lists();
  // A date from before there were stages is unchanged.
  assert.deepEqual(complete({ barricade: "square" }, "arena"), {
    barricade: "square",
    ringside: 3.6,
    hall: "modern",
  });
  assert.equal(stageOf({ barricade: "square" }).stage, "house");
  let saved = merge({ barricade: "square", ringside: 4 }, { stage: "castle" });
  assert.deepEqual(saved, { barricade: "square", ringside: 4, stage: "castle" });
  assert.equal(stageOf(saved).parts.fire, "all");
  // One light changes on its own.
  saved = merge(saved, { parts: { lasers: "stage" } });
  saved = merge(saved, { parts: { fire: "off" } });
  saved = merge(saved, { ramp: "runway" });
  assert.deepEqual(saved.parts, { lasers: "stage", fire: "off" });
  assert.deepEqual(stageOf(saved).parts, {
    tubes: "off",
    lamps: "off",
    lasers: "stage",
    fire: "off",
    screens: "off",
    struts: "off",
  });
  assert.equal(stageOf(saved).ramp, "runway");
  // Another stage comes with its own ramp and lights, and so does the same one again.
  for (const { id } of STAGES) {
    const next = merge(saved, { stage: id });
    assert.deepEqual(next, { barricade: "square", ringside: 4, stage: id });
    assert.equal(stageOf(next).changed, false);
  }
  // The rest of the hall can change without touching the stage.
  assert.deepEqual(merge(saved, { ringside: 3 }), { ...saved, ringside: 3 });
  assert.deepEqual(complete(saved, "arena").parts, saved.parts);
  // Nonsense is left out of an old save and refused in a new choice.
  assert.deepEqual(clean({ stage: "moon", ramp: 3, floor: null, parts: { fire: "moon", moon: "all" } }), {});
  assert.deepEqual(clean({ parts: "all" }), {});
  assert.deepEqual(clean({ parts: [] }), {});
  for (const bad of [
    { stage: "moon" },
    { ramp: "slide" },
    { floor: "lava" },
    { parts: { fire: "moon" } },
    { parts: { moon: "all" } },
    { parts: null },
    { parts: "all" },
  ])
    assert.match(problem(bad), /on the list|from the list/, JSON.stringify(bad));
  assert.equal(problem({ stage: "castle", ramp: "level", floor: "lit", parts: { fire: "ramp" } }), "");
});

test("every ready-made stage fits every building and keeps the door, the walk, the screen and the standing area clear", async (t) => {
  const parts = await setup(t);
  fits(parts, usual(parts));
});

test("lights stand clear of the walk, the fans and the screen wherever they are put", async (t) => {
  const { T, build, parts, tiers, ramp, wayHeight, pit, longHalls } = await setup(t);
  for (const tier of tiers)
    for (const id of ["house", "castle"])
      for (const kind of ["slope", "level", "runway", ...(longHalls.includes(tier) ? ["high"] : [])])
        for (const place of ["ramp", "stage", "overhead"]) {
          const chosen = Object.fromEntries(parts.map((part) => [part, place]));
          const { scene, house } = build(tier, { stage: id, ramp: kind, parts: chosen }, hire(tier, "fence"));
          const { room } = house;
          const name = `everything ${place} at the ${id} in the ${tier} with a ${kind} ramp`;
          const sets = find(scene, "Ramp dressing", "Stage dressing");
          assert.ok(sets.length, name);
          const edge = ramp.edge - room.run;
          const high = wayHeight(room);
          const screen = scene.getObjectByName("Main screen");
          const { width, height } = screen.geometry.parameters;
          const middle = screen.getWorldPosition(new T.Vector3());
          const spaces = {
            walk: ({ x, y, z }) => z > edge && Math.abs(x) < 1.78 && y > high(z) + 0.1 && y < high(z) + 2.9,
            door: ({ x, y, z }) =>
              Math.abs(x) < 1.7 && y > room.rise + 0.35 && y < room.rise + 3.3 && z <= edge,
            // A gate over the ramp stands in front of the picture, below its name.
            screen: ({ x, y, z }) =>
              place !== "ramp" &&
              z > middle.z &&
              Math.abs(x) < width / 2 - 0.05 &&
              Math.abs(y - middle.y) < height / 2 - 0.1,
            pit: ({ x, y, z }) =>
              Math.abs(x) > pit.inner + 0.06 &&
              Math.abs(x) < 7.4 &&
              z > pit.back - room.run + 0.05 &&
              z < pit.front - room.run &&
              y < 0.4 + room.rise,
            roof: ({ y }) => !room.outdoors && y > room.roof + 0.01,
            sides: ({ x }) => Math.abs(x) > room.stageWidth / 2 + 0.95,
            ring: ({ z }) => z > (kind === "runway" ? -2.72 : -4.4),
          };
          const origin = new T.Vector3();
          for (const set of sets)
            for (const p of points(T, set, origin))
              for (const [space, holds] of Object.entries(spaces))
                assert.ok(
                  !holds(p),
                  `${name}: ${set.name} is in the ${space} at ${p.toArray().map((n) => n.toFixed(2))}`,
                );
          // Fire keeps well away from everybody.
          for (const { geometry } of find(scene, "Flames")) {
            const { foot, size } = geometry.attributes;
            for (let i = 0; i < foot.count; i++) {
              const reach = Math.abs(foot.getX(i)) - size.getX(i) / 2;
              assert.ok(reach > 1.85, name + ": a flame beside the walk");
              if (!room.outdoors)
                assert.ok(foot.getY(i) + size.getY(i) * 1.5 < room.roof, name + ": under the roof");
            }
          }
          // Lasers never cross the walk at the height of a head.
          for (const { geometry } of find(scene, "Lasers")) {
            house.animate(3.3, 0.5, null);
            const { position: from, tip: to } = geometry.attributes;
            for (let i = 0; i < to.count; i++)
              for (let k = 0; k <= 20; k++) {
                const at = (get) => from[get](i) + ((to[get](i) - from[get](i)) * k) / 20;
                const p = { x: at("getX"), y: at("getY"), z: at("getZ") };
                assert.ok(!spaces.walk(p) && !spaces.door(p), name + ": a laser across the walk");
              }
          }
        }
});

test("the three ramps are where the boots are, from the stage to the ring", async (t) => {
  const plan = await setup(t),
    { T, build, tiers, ramp, flatRamps, rampHeight, walkPosition } = plan;
  const down = new T.Raycaster();
  for (const tier of tiers)
    for (const [id, kind] of [
      ["house", "slope"],
      ["house", "level"],
      ["house", "runway"],
      ...usual(plan).map((id) => [id, undefined]),
    ]) {
      const { scene, house } = build(tier, { stage: id, ramp: kind });
      const { room } = house;
      const name = `${id} with a ${room.design.ramp} ramp in the ${tier}`;
      const solid = [];
      scene.traverse(
        (o) =>
          o.isMesh &&
          !o.material.transparent &&
          !o.geometry.isInstancedBufferGeometry &&
          !o.isInstancedMesh &&
          solid.push(o),
      );
      const ground = (z, above) => {
        down.set(new T.Vector3(0.4, above, z), new T.Vector3(0, -1, 0));
        return down.intersectObjects(solid, false)[0]?.point.y;
      };
      // The end of the walk that is next to the ring; the stadium's is longer.
      for (let z = ramp.edge + 0.1; z < ramp.end - 0.2; z += 0.35) {
        const found = ground(z, rampHeight(z) + 2);
        assert.ok(Math.abs(found - rampHeight(z)) < 0.05, `${name} at ${z.toFixed(1)}: ${found}`);
      }
      const level = flatRamps[room.design.ramp];
      if (level === undefined) assert.ok(rampHeight(ramp.end) < -0.9, name);
      else {
        // Flat: the stage, the walk and its end are all one height.
        assert.equal(rampHeight(walkPosition(0)), level);
        assert.equal(rampHeight(walkPosition(5.4)), level);
        if (room.design.ramp === "runway") {
          const end = ground(-2.95, 1);
          assert.ok(Math.abs(end) < 0.05, `${name} meets the ring at ${end}`);
        }
      }
    }
});

test("a show that chose no stage has the hall it always had", async (t) => {
  const { build, tiers } = await setup(t);
  const count = (scene) => {
    const list = [];
    scene.traverse((o) =>
      list.push([o.name, o.type, o.geometry?.attributes?.position?.count ?? 0, o.count ?? 0]),
    );
    return list;
  };
  for (const tier of tiers) {
    const plain = count(build(tier, undefined).scene);
    assert.deepEqual(count(build(tier, { stage: "house" }).scene), plain, tier);
    assert.ok(!plain.some(([name]) => /dressing|Ready-made|Lasers|Flames|Lamp beam/.test(name)), tier);
  }
});

test("stage machinery and lights only move slowly, seek exactly, and hold still with reduced motion", async (t) => {
  const parts = await setup(t);
  slow(parts, usual(parts));
  // Light patterns are drawn from the clock. None repeats faster than once in
  // three seconds, far below anything that could flash.
  const source = fs.readFileSync(path.join(root, "ui/js/ringside-solids.mjs"), "utf8");
  const rates = [...source.matchAll(/([\d.]+)\*time/g)].map(([, rate]) => Number(rate));
  assert.ok(rates.length > 6 && rates.every((rate) => rate < (2 * Math.PI) / 3), String(rates));
});
