const assert = require("node:assert/strict");
const test = require("node:test");
const { setup, find, hire } = require("./stage-fit.cjs");

// The stages laid out like the great television sets, and scenery that is made
// of screens for a company with the money. That they fit every building, move
// slowly and hold still is in stages.test.cjs with the others.
const ids = ["revs", "header", "ovals", "quarters", "split", "pixels", "tunnels", "letters"];
const finishes = (mesh) => {
  const { array } = mesh.geometry.attributes.kind;
  return Array.from({ length: array.length / 4 }, (_, i) => array[4 * i]);
};
const screened = 32;
// How many of a stage's corners belong to screens, over all its meshes.
const share = (scene, keep = () => true) => {
  let made = 0,
    all = 0;
  for (const mesh of find(scene, "Ready-made stage", "Turning piece", "Sliding piece", "Wheel")) {
    const { position } = mesh.geometry.attributes;
    finishes(mesh).forEach((n, i) => {
      if (!keep(position.getX(i) + mesh.position.x, position.getY(i) + mesh.position.y)) return;
      all++;
      if (n >= screened) made++;
    });
  }
  return { made, all };
};

test("these stages leave room round the main screen, and other stages keep theirs", async (t) => {
  const { build, stages, tiers } = await setup(t);
  const { classics } = await import("../../ui/js/stage-classics.mjs");
  assert.deepEqual(Object.keys(classics), ids);
  const size = (tier, stage, more) =>
    build(tier, { stage }, more).scene.getObjectByName("Main screen").geometry.parameters;
  for (const tier of tiers)
    for (const more of [{}, hire(tier, "main-screen")]) {
      const usual = size(tier, "house", more);
      assert.deepEqual({ ...size(tier, "castle", more) }, { ...usual });
      for (const id of ids) {
        const { width, height } = size(tier, id, more);
        assert.ok(Math.abs(width / usual.width - stages[id].share) < 1e-9, id);
        assert.ok(Math.abs(width / height - usual.width / usual.height) < 1e-9, id + " keeps its shape");
      }
    }
});

test("scenery is screens for whoever has them, over the door alone for half the money, and paint for the rest", async (t) => {
  const { build } = await setup(t);
  for (const stage of [...ids, "targets", "castle"]) {
    const none = share(build("arena", { stage }).scene),
      all = share(build("arena", { stage }, hire("arena", "main-screen", "led-scenery")).scene);
    assert.equal(none.made, 0, stage + " is painted");
    assert.ok(all.made > 200, `${stage} has ${all.made} of ${all.all} corners on screens`);
  }
  const crest = build("arena", { stage: "targets" }, hire("arena", "main-screen", "led-crest")).scene;
  const middle = share(crest, (x, y) => Math.abs(x) < 1.5 && y > 5),
    sides = share(crest, (x) => Math.abs(x) > 5.2);
  assert.ok(middle.made > 0, "the emblem is a screen");
  assert.equal(sides.made, 0, "the scenery beside it is not");
  // Both at once is all of it, once.
  const both = build("arena", { stage: "targets" }, hire("arena", "led-crest", "led-scenery")).scene;
  const whole = build("arena", { stage: "targets" }, hire("arena", "led-scenery")).scene;
  assert.deepEqual(share(both), share(whole));
});

test("lights, frames and cars are never pictures of themselves", async (t) => {
  const { build } = await setup(t);
  const { solids, stageLight, finishes: names } = await import("../../ui/js/ringside-solids.mjs");
  const { T } = await setup(t);
  const light = stageLight(new T.Scene(), { lamp: [1, 1, 1], air: ["#000", "#000"] });
  const kinds = (draw) => {
    const kit = solids(light, undefined, () => true);
    draw(kit);
    return [...new Set(finishes(kit.mesh("One")))];
  };
  assert.deepEqual(
    kinds((kit) => kit.box(0, 1, 0, 1, 1, 1, 0xffffff)),
    [screened],
  );
  assert.deepEqual(
    kinds((kit) => kit.box(0, 1, 0, 1, 1, 1, 0xffffff, { real: true })),
    [0],
  );
  assert.deepEqual(
    kinds((kit) => kit.beam([0, 0, 0], [0, 1, 0], 0.1, 0xffffff, { finish: "tube" })),
    [names.indexOf("tube")],
  );
  assert.deepEqual(
    kinds((kit) => kit.box(0, 1, 0, 1, 1, 1, 0xffffff, { finish: "bulbs" })),
    [names.indexOf("bulbs")],
  );
  assert.deepEqual(
    kinds((kit) => kit.truss([0, 0, 0], [0, 2, 0], 0.3, 0xffffff, { finish: "steel" })),
    [names.indexOf("steel")],
  );
  // And with nobody's money in it, nothing asks for the pictures.
  const { scene } = build("arena", { stage: "revs" });
  assert.deepEqual(find(scene, "Ready-made stage")[0].material.defines, {});
});

test("the torn wall parts for an entrance and closes after it, and stays shut without motion", async (t) => {
  const { T, build } = await setup(t);
  for (const motion of [true, false]) {
    const { scene, house } = build("theatre", { stage: "split" }, {}, motion);
    const gap = (wash) => {
      house.animate(3, 0.5, null, { colour: [1, 0, 0], wash, haze: 0, pyro: null, aim: null });
      scene.updateMatrixWorld();
      const [left, right] = find(scene, "Sliding piece")
        .map((mesh) => mesh.getWorldPosition(new T.Vector3()).x)
        .sort((a, b) => a - b);
      return right - left;
    };
    assert.ok(Math.abs(gap(0)) < 1e-9);
    if (!motion) {
      assert.ok(Math.abs(gap(1)) < 1e-9, "still");
      continue;
    }
    assert.ok(gap(1) > 1.5, "it opens by " + gap(1));
    assert.ok(Math.abs(gap(0.5) - gap(1) / 2) < 1e-9, "with the light of the entrance");
    assert.ok(Math.abs(gap(0)) < 1e-9, "and shuts");
  }
});

test("giant letters spell the company's initials, whatever it is called", async (t) => {
  const { build } = await setup(t);
  const { lettersOf, runs } = await import("../../ui/js/stage-classics.mjs");
  assert.deepEqual(lettersOf("AWU"), ["A", "W", "U"]);
  assert.deepEqual(lettersOf("ÉÑ1"), ["E", "N", "1"]);
  assert.deepEqual(lettersOf("FOUNDRY"), ["F"], "one word is its first letter");
  for (const odd of ["", null, undefined, "東京", "!?"]) assert.deepEqual(lettersOf(odd), ["X"]);
  for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") {
    const list = runs(letter);
    assert.ok(list.length >= 7, letter);
    for (const [row, col, count] of list)
      assert.ok(row < 7 && col >= 0 && count > 0 && col + count <= 5, letter);
  }
  assert.equal(
    new Set([..."ABCDEFGHIJKLMNPQRSTUVWXYZ123456789"].map((c) => JSON.stringify(runs(c)))).size,
    34,
  );
  const size = (promotion) =>
    find(build("hall", { stage: "letters" }, { promotion }).scene, "Ready-made stage")[0].geometry.index
      .count;
  assert.notEqual(size("Tasman Pro Wrestling"), size("Lagos Wrestling Entertainment"));
  assert.ok(size("Σ") > 0);
});
