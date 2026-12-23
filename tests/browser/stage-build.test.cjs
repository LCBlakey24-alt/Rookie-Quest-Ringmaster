const assert = require("node:assert/strict");
const test = require("node:test");

// The rules for stages put together from pieces, and the lights that go on
// them. All of it is plain numbers, tested without the renderer.
const load = async () => ({
  ...(await import("../../ui/js/stage-build.mjs")),
  ...(await import("../../ui/js/stage-tools.mjs")),
  ...(await import("../../ui/js/stage-shelf.mjs")),
  ...(await import("../../ui/js/stage-ideas.mjs")),
  ...(await import("../../ui/js/lamp-plan.mjs")),
});
// The sizes roomFor gives each building: [stage, door, roof, reach over the ring].
const rooms = {
  school: [8.7, 7, 7.4, 5.7],
  hall: [11, 7.6, 7.8, 6.1],
  fieldhouse: [13.3, 8.2, 8.4, 6.65],
  theatre: [15.7, 8.8, 10.5, 7.2],
  arena: [18, 9.4, 19.2, 7.8],
  stadium: [20.3, 10, 29.9, 9.2],
};
const hired = { school: 6.2, hall: 6.9, fieldhouse: 7.9, theatre: 8.8, arena: 9.4, stadium: 10 };
function stageOf(tier, wall = false) {
  const [wide, portal, roof] = rooms[tier],
    screen = wall ? hired[tier] : portal,
    top = 3.71 + (wall ? (screen * 9) / 16 : portal * 0.436),
    open = tier === "stadium";
  return {
    wide: wide / 2,
    portal: portal / 2,
    screen: screen / 2,
    top,
    high: Math.min(open ? 60 : roof - 0.3, top + 3.2),
    ground: -1.03,
    grid: open ? null : roof,
  };
}
const post = (B, x = -7, z = -16.2) => B.between([x, 0.27, z], [x, 7, z], { kind: "truss", thick: 0.4 });

test("every stage made of pieces is held up, whole, in the clear and under the limit in every building", async () => {
  const B = await load();
  assert.ok(Object.keys(B.ideas).length >= 18);
  for (const [id, idea] of Object.entries(B.ideas))
    for (const tier of Object.keys(rooms))
      for (const wall of [false, true]) {
        const place = stageOf(tier, wall),
          pieces = idea(place),
          name = `${id} in the ${tier}${wall ? " with a hired screen" : ""}`;
        assert.ok(pieces.length > 8 && pieces.length <= B.mostPieces, `${name}: ${pieces.length} pieces`);
        assert.deepEqual(B.support(pieces, place).loose, [], name + ": nothing floats");
        assert.deepEqual(B.faults(pieces, { stage: place }), [], name);
        assert.ok(
          pieces.every((piece) => B.cleanPiece(piece)),
          name + ": every piece is one of the kit's",
        );
        assert.ok(
          pieces.every((piece) => B.piercedBy(piece, pieces) < 0),
          name + ": no frame goes through a screen",
        );
      }
});

test("a screen or a lamp needs a frame, and a frame can never go through a screen", async () => {
  const B = await load();
  const place = stageOf("arena");
  const alone = { kind: "screen", at: [-7, 3, -15], w: 1.5, h: 1, turn: [0, 0, 0] };
  assert.equal(B.support([alone], place).loose.length, 1);
  assert.equal(B.support([{ kind: "mover", at: [-7, 4, -15] }], place).loose.length, 1);
  const frame = post(B);
  const held = B.added([frame], B.mount(alone, frame, 0.5));
  assert.ok(!held.refused, held.refused);
  assert.equal(held.pieces.length, 2);
  assert.deepEqual(B.faults(held.pieces, { stage: place }), []);
  // Flat against the front of it: its back is just clear of the frame's face.
  const [, screen] = held.pieces;
  assert.ok(screen.at[2] > frame.at[2] + 0.2 && screen.at[2] < frame.at[2] + 0.45, String(screen.at));
  // Push another frame through where the picture is, and the picture comes out in front of it.
  const crowd = B.added(held.pieces, post(B, -7, -14.95)).pieces;
  assert.equal(crowd.length, 3);
  let out = 0;
  for (let z = -15; z > -16.2; z -= 0.05) {
    const next = B.moved(crowd, 2, [-7, crowd[2].at[1], z], { snap: false });
    assert.ok(
      next.pieces.every((piece) => B.piercedBy(piece, next.pieces) < 0),
      "at " + z.toFixed(2),
    );
    if (next.pieces[1].at[2] > crowd[1].at[2] + 0.05) out++;
  }
  assert.ok(out > 3);
  // With frames filling the space in front there is nowhere to put it, and the page is told why.
  const full = [frame, ...[-15.75, -15.35, -14.95, -14.55].map((z) => post(B, -7, z))];
  const stuck = B.added(full, B.mount(alone, frame, 0.5));
  assert.equal(stuck.refused, B.rules.pierced);
  assert.equal(stuck.pieces, full, "and nothing has changed");
});

test("whatever is moved, turned or resized, no stage ends with a frame through a screen", async () => {
  const B = await load();
  let seed = 11;
  const rnd = (a, b) => {
    seed = (seed * 16807) % 2147483647;
    return a + ((b - a) * seed) / 2147483647;
  };
  let changes = 0,
    refused = 0;
  for (let round = 0; round < 120; round++) {
    let pieces = [];
    const take = (next) => {
      changes++;
      if (next.refused) refused++;
      pieces = next.pieces;
    };
    for (let i = 0; i < 4; i++) {
      const ends = [0, 1].map(() => [rnd(-9, 9), rnd(0.3, 8), rnd(-17.5, -15)]);
      take(B.added(pieces, B.between(...ends, { kind: "truss", thick: rnd(0.2, 0.5) })));
    }
    for (let i = 0; i < 4; i++) {
      const turn = [rnd(-60, 60), rnd(-40, 40), rnd(-90, 90)];
      const screen = { kind: "screen", w: rnd(0.5, 3), h: rnd(0.5, 3), turn, angled: rnd(0, 1) > 0.6 };
      take(B.added(pieces, B.mount(screen, pieces[Math.floor(rnd(0, 4))], rnd(0, 1))));
    }
    for (let i = 0; i < 6; i++) {
      const at = Math.floor(rnd(0, pieces.length));
      if (rnd(0, 1) > 0.5) take(B.moved(pieces, at, [rnd(-9, 9), rnd(0.5, 8), rnd(-17, -15)]));
      else take(B.changed(pieces, at, { turn: [rnd(-60, 60), rnd(-40, 40), rnd(-90, 90)] }));
    }
    assert.ok(
      pieces.every((piece) => B.piercedBy(piece, pieces) < 0),
      "round " + round,
    );
  }
  assert.ok(changes > 1000 && refused > 10 && refused < changes / 4, `${refused} of ${changes} refused`);
});

test("a light tube clips on to a frame, slides along it and turns to any angle", async () => {
  const B = await load();
  const place = stageOf("arena");
  const frame = post(B);
  let { pieces, refused } = B.added([frame], B.mount({ kind: "tube", long: 1.6, glow: "run" }, frame, 0.3));
  assert.ok(!refused, refused);
  const low = pieces[1].at[1];
  ({ pieces, refused } = B.slid(pieces, 1, 0.8));
  assert.ok(!refused, refused);
  assert.ok(pieces[1].at[1] > low + 2, "it slid up");
  for (const roll of [-90, -35, 0, 20, 75, 90]) {
    const next = B.changed(pieces, 1, { turn: [0, 0, roll] });
    assert.ok(!next.refused, "turned " + roll);
    assert.equal(next.pieces[1].glow, "run");
    assert.deepEqual(B.support(next.pieces, place).loose, []);
    assert.ok(B.holder(next.pieces[1], next.pieces).far < 0.2, "still on its frame, turned " + roll);
  }
  // The frame takes everything on it along.
  const along = B.moved(pieces, 0, [-6, pieces[0].at[1], pieces[0].at[2]], { snap: false });
  assert.ok(Math.abs(along.pieces[1].at[0] - pieces[1].at[0] - 1) < 0.02);
});

test("every piece on the shelf can be put somewhere sensible, on the stage and over the ring", async () => {
  const B = await load();
  for (const tier of Object.keys(rooms)) {
    const [, , roof, rig] = rooms[tier];
    const ring = roof < 9.6 ? null : { ring: true, reach: rig, high: Math.min(roof - 0.2, 14), grid: roof };
    const places = { stage: stageOf(tier), ring };
    for (const over of ring ? [false, true] : [false]) {
      const entries = B.shelf.filter((entry) => !over || entry.over);
      const frame = B.shelf[over ? 1 : 0];
      let missing = 0;
      for (const entry of entries) {
        const { pieces } = B.placed(frame, [], places, { over });
        assert.equal(pieces.length, 1, `${frame.id} in the ${tier}`);
        const next = B.placed(entry, pieces, places, { over });
        if (next.refused) missing++;
        else assert.deepEqual(B.faults(next.pieces, places), [], `${entry.id} in the ${tier}`);
      }
      // A small building has no room for the longest screens.
      assert.ok(missing <= 1, `${tier}: ${missing} would not go`);
    }
  }
});

test("what comes from a save is checked piece by piece, and keeps the ramp that goes with the stage", async () => {
  const B = await load();
  const good = { kind: "tube", at: [-6, 3, -16], long: 2, turn: [0, 0, 30], glow: "breathe" };
  assert.equal(B.cleanPiece(good).glow, "breathe");
  assert.equal(B.cleanPiece({ ...good, glow: "strobe" }).glow, undefined);
  for (const bad of [
    null,
    4,
    "tube",
    { kind: "cannon", at: [0, 0, 0] },
    { kind: "tube" },
    { kind: "tube", at: [0, NaN, 0] },
  ])
    assert.ok(!B.cleanPiece(bad), JSON.stringify(bad));
  const build = B.cleanBuild({
    version: 1,
    name: "Arch",
    pieces: [post(B), good],
    ramp: "slope",
    floor: "squares",
    beams: "sky",
    moves: "<img>",
  });
  assert.equal(build.pieces.length, 2);
  assert.deepEqual(
    [build.ramp, build.floor, build.beams, build.moves],
    ["slope", "squares", "sky", undefined],
  );
  const { stagePlan } = await import("../../ui/js/stage-plan.mjs");
  const plan = stagePlan({ arena: { stage: "custom", build } }, "arena");
  assert.deepEqual([plan.floor, plan.beams], ["squares", "sky"]);
});

test("every lamp follows its movement slowly, the same at the same moment, and rests with reduced motion", async () => {
  const B = await load();
  const cue = { aim: { x: 0.4, y: 1, z: -9, weight: 1 } };
  for (const look of B.looks) {
    const rest = { share: 0.5, order: 1, pan: 0.2, tilt: 0.5, swing: 0.4 };
    assert.deepEqual(B.lampAt(look, rest, 31.7, cue), B.lampAt(look, rest, 31.7, cue));
    let last = B.lampAt(look, rest, 0, cue),
      travel = 0;
    for (let i = 1; i <= 400; i++) {
      const now = B.lampAt(look, rest, i / 20, cue);
      const step = Math.hypot(now.pan - last.pan, now.tilt - last.tilt);
      assert.ok(step < 0.05, `${look} turns ${step.toFixed(3)} in a twentieth of a second`);
      assert.ok(Math.abs(now.level - last.level) < 0.04, look + " never flashes");
      travel += step;
      last = now;
    }
    if (look === "still") assert.equal(travel, 0);
    else if (look !== "follow") assert.ok(travel > 0.3, look + " moves");
  }
});

test("the lights along the ramp stay on the ramp, move slowly and hold still with reduced motion", async () => {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { poolAt, rampBeams, clear, pictures } = await import("../../ui/js/ringside-ramplights.mjs");
  const { moves, beams, floors } = await import("../../ui/js/stage-plan.mjs");
  const lamps = [-13, -11.5, -10, -8.5].flatMap((z, order) =>
    [-1, 1].map((d) => ({ d, z, order, share: (2 * order) / 3 - 1 })),
  );
  for (const look of moves)
    for (const lamp of lamps) {
      const aim = (i) => ({ x: 0.9 * Math.sin(i / 20), z: -14 + i / 30, weight: 1 });
      let last = poolAt(look, lamp, 0, aim(0));
      for (let i = 1; i <= 300; i++) {
        const now = poolAt(look, lamp, i / 10, aim(i));
        assert.ok(
          Math.abs(now[0]) <= clear / 2,
          `${look}: the light is on the floor, at ${now[0].toFixed(2)}`,
        );
        assert.ok(Math.abs(now[1] - lamp.z) < 3.4, look + ": and within the lamp's reach");
        assert.ok(Math.hypot(now[0] - last[0], now[1] - last[1]) < 0.35, look + ": and never jumps");
        last = now;
      }
    }
  assert.deepEqual([pictures(5), pictures(9.9), pictures(22)], [1, 2, 4]);
  // In every kind of set-up there are lamps on both sides, and none for "off".
  const light = Object.fromEntries(
    ["tint", "rest", "air"]
      .map((k) => [k, { value: new T.Color("#fff") }])
      .concat([
        ["wash", { value: 0 }],
        ["time", { value: 0 }],
        ["haze", { value: 0 }],
        ["reel", { value: 0 }],
      ]),
  );
  for (const kind of beams.slice(1))
    for (const floor of floors) {
      const posts = [];
      const set = rampBeams({
        design: { beams: kind, moves: "sweep", floor },
        floors: [new T.Mesh(new T.PlaneGeometry(3.6, 9))],
        rows: [-13, -11, -9],
        height: () => 0,
        side: 2.2,
        light,
        high: 12,
        post: (...at) => posts.push(at),
      });
      assert.equal(set.count, 6);
      assert.equal(posts.length, 6);
      const pools = set.meshes.filter(({ name }) => name === "Light on the ramp");
      assert.equal(pools.length, kind === "sky" ? 0 : 1);
      if (!pools.length) continue;
      const read = () => pools[0].material.uniforms.pools.value.map((v) => v.toArray());
      set.animate(3, {}, true);
      const early = read();
      set.animate(9, {}, true);
      assert.notDeepEqual(read(), early);
      set.animate(3, {}, true);
      assert.deepEqual(read(), early, "the same moment is always the same picture");
      set.animate(9, {}, false);
      const still = read();
      set.animate(3, {}, false);
      assert.deepEqual(read(), still);
    }
});
