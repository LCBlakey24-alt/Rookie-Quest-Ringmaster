const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { setup, find, hire, fits, slow } = require("./stage-fit.cjs");

// The sixty big events: each has a stage of its own, built round its name, with
// its emblem over the door and its screens on frames at the sides.
const root = path.join(__dirname, "../..");
const crests = ({ stages }) => Object.keys(stages).filter((id) => stages[id].crest);
function world() {
  globalThis.window = {};
  for (const file of ["arena-layout", "world-art", "world-shows"]) {
    const name = path.join(root, "ui/js", file + ".js");
    delete require.cache[name];
    require(name);
  }
  const found = globalThis.window;
  delete globalThis.window;
  return found;
}

test("every big event has a stage of its own, and no weekly show borrows one", async (t) => {
  const { stages } = await setup(t);
  const { eventSets, stageOfEvent } = await import("../../ui/js/event-stages.mjs");
  const { scenery } = await import("../../ui/js/event-scenery.mjs");
  const { emblems } = await import("../../ui/js/event-emblems.mjs");
  const { RingmasterShows, RingmasterArenaLayout } = world();
  const big = RingmasterShows.all.filter(({ kind }) => kind !== "weekly");
  assert.equal(big.length, 60);
  assert.deepEqual(Object.keys(eventSets), crests({ stages }));
  assert.deepEqual(Object.keys(scenery).sort(), Object.keys(eventSets).sort());
  for (const show of big) {
    const { stage } = show.arena;
    assert.equal(eventSets[stage].event, show.id, show.name);
    assert.equal(stageOfEvent[show.id], stage);
    assert.ok(emblems[show.id].length > 2, show.name + " has an emblem");
    // The ramp, floor and lights are the stage's own, so a change of mind about
    // the stage brings the right ones with it.
    assert.equal(RingmasterArenaLayout.stageOf(show.arena).changed, false, show.name);
  }
  for (const show of RingmasterShows.all.filter(({ kind }) => kind === "weekly"))
    assert.ok(!eventSets[show.arena.stage], show.name + " keeps the company's own look");
});

test("every big event's stage fits every building and keeps the door, the walk, its screens and the standing area clear", async (t) => {
  const parts = await setup(t);
  fits(parts, crests(parts));
});

test("a big event's screens are its company's: small boards of the building's own until it has a main screen", async (t) => {
  const { T, build } = await setup(t);
  const size = (scene) =>
    find(scene, "Stage video").map((mesh) => {
      const { width, height } = mesh.geometry.parameters;
      return { width, height, area: width * height, x: mesh.getWorldPosition(new T.Vector3()).x };
    });
  for (const [stage, tier] of [
    ["goalposts", "fieldhouse"],
    ["pharaoh", "theatre"],
    ["targets", "arena"],
  ]) {
    const plain = size(build(tier, { stage }).scene),
      owned = size(build(tier, { stage }, hire(tier, "main-screen")).scene);
    for (const list of [plain, owned]) {
      assert.ok(list.some(({ x }) => x < 0) && list.some(({ x }) => x > 0), stage);
      assert.equal(
        list.filter(({ x }) => x < 0).length,
        list.filter(({ x }) => x > 0).length,
        stage + " is the same on both sides",
      );
    }
    assert.ok(
      plain.every(({ width, height }) => Math.abs(height / width - 0.436) < 0.01),
      stage + " has the building's own boards",
    );
    const area = (list) => list.reduce((sum, one) => sum + one.area, 0);
    assert.ok(area(owned) > area(plain) * 1.2, stage + " has bigger screens once they are paid for");
  }
});

test("a big event's stage is drawn in the event's two colours", async (t) => {
  const { build } = await setup(t);
  const { eventSets } = await import("../../ui/js/event-stages.mjs");
  const paint = (colour, second) => {
    const { scene } = build("arena", { stage: "masks" }, { colour, second });
    const { geometry } = find(scene, "Ready-made stage")[0];
    return JSON.stringify([...geometry.attributes.tone.array]);
  };
  assert.ok(eventSets.masks);
  const usual = paint("#1f9e62", "#7a3bb8");
  assert.equal(paint("#1f9e62", "#7a3bb8"), usual, "the same show is drawn the same way");
  assert.notEqual(paint("#d7262b", "#7a3bb8"), usual);
  assert.notEqual(paint("#1f9e62", "#d7262b"), usual);
});

test("what moves on a big event's stage moves slowly, seeks exactly, and holds still with reduced motion", async (t) => {
  const parts = await setup(t);
  slow(parts, crests(parts));
});
