// Where names can go on a ring of any shape: every place exists, is named once and
// keeps clear of the others, and nobody who has paid for the mat is left off it.
const assert = require("node:assert/strict"),
  test = require("node:test");
const career = require("./test-career.cjs");
const plain = (value) => JSON.parse(JSON.stringify(value));
const spots = import("../../ui/js/ring-spots.mjs"),
  prints = import("../../ui/js/sponsor-prints.mjs");
const shapes = [
  [4, 768, false],
  [5, 768, false],
  [6, 768, false],
  [8, 768, false],
  [8, 590, true],
];

test("a ring of any shape has a middle, and a corner, a side, an apron side and pads for each side", async () => {
  const { ringShape, spotsOn, outline } = await spots;
  for (const [sides, apothem, cornerFirst] of shapes) {
    const shape = ringShape(sides, apothem, cornerFirst),
      all = spotsOn(shape, ["middle", "corner", "side", "apron", "pad"]);
    assert.equal(all.length, 1 + 4 * sides);
    assert.equal(new Set(all.map(({ id }) => id)).size, all.length);
    assert.equal(new Set(all.map(({ name }) => name)).size, all.length);
    // The corners are where the outline has them, and every side is as far out as it should be.
    const corners = outline(shape);
    corners.forEach(([x, y], i) => {
      const [u, v] = corners[(i + 1) % sides];
      assert.ok(Math.abs(Math.hypot((x + u) / 2, (y + v) / 2) - apothem) < 1e-6);
      assert.ok(Math.abs(Math.hypot(u - x, v - y) - shape.side) < 1e-6);
    });
    // The stage is at the top, and clockwise from there.
    const [stage, next] = all.filter(({ kind }) => kind === (cornerFirst ? "corner" : "side"));
    assert.match(cornerFirst ? all.find(({ id }) => id === "corner-8").name : stage.name, /by the stage/);
    assert.ok(Math.sin(next.heading) > 0);
  }
});

// The four corners, or more, of everything printed on a mat, in the ring's own axes.
const printed = (shape, sizes, taken) =>
  taken.map(({ kind, heading }) => {
    const turn = ([x, y]) => [
      x * Math.cos(heading + Math.PI) - y * Math.sin(heading + Math.PI),
      x * Math.sin(heading + Math.PI) + y * Math.cos(heading + Math.PI),
    ];
    if (kind === "middle") {
      // The emblem is narrower than the name under it.
      const s = sizes.middle;
      return [
        [-0.48 * s, 0.12 * s],
        [-0.48 * s, 0.36 * s],
        [0.48 * s, 0.36 * s],
        [0.48 * s, 0.12 * s],
        [0.23 * s, -0.39 * s],
        [-0.23 * s, -0.39 * s],
      ];
    }
    if (kind === "side") {
      const { from, long, tall } = sizes.side;
      return [
        [-long / 2, from - tall / 2],
        [long / 2, from - tall / 2],
        [long / 2, from + tall / 2],
        [-long / 2, from + tall / 2],
      ].map(turn);
    }
    const { foot, wide, drop, deep } = sizes.corner;
    return [
      [-wide / 2, foot],
      [wide / 2, foot],
      [wide / 2, foot + drop],
      [0, foot + deep],
      [-wide / 2, foot + drop],
    ].map(turn);
  });
// How far apart two convex outlines are along the axis that parts them best.
const gap = (a, b) =>
  Math.max(
    ...[a, b].flatMap((one) =>
      one.map(([x, y], i) => {
        const [u, v] = one[(i + 1) % one.length],
          n = Math.hypot(u - x, v - y) || 1,
          axis = [(v - y) / n, (x - u) / n];
        const span = (points) => {
          const far = points.map(([p, q]) => p * axis[0] + q * axis[1]);
          return [Math.min(...far), Math.max(...far)];
        };
        const [p, q] = span(a),
          [r, s] = span(b);
        return Math.max(r - q, p - s);
      }),
    ),
  );

test("with a name in every place at once, none of them touch and all are on the mat", async () => {
  const { ringShape, spotsOn } = await spots,
    { matSizes } = await prints;
  for (const [sides, apothem, cornerFirst] of shapes)
    for (const kinds of [
      ["middle", "corner", "side"],
      ["middle", "corner"],
      ["middle", "side"],
    ]) {
      const shape = ringShape(sides, apothem, cornerFirst),
        taken = spotsOn(shape, kinds),
        sizes = matSizes(
          shape,
          taken.map(({ id }) => id),
        ),
        drawn = printed(shape, sizes, taken);
      for (const [i, one] of drawn.entries()) {
        for (const [j, two] of drawn.entries())
          if (j > i) assert.ok(gap(one, two) > 0, `${sides} sides: ${taken[i].id} and ${taken[j].id} touch`);
        for (const { heading } of spotsOn(shape, ["side"]))
          for (const [x, y] of one)
            assert.ok(
              x * Math.sin(heading) - y * Math.cos(heading) <= apothem,
              `${sides} sides: ${taken[i].id} runs off the mat`,
            );
      }
      // Big enough to read from the main camera: the ring is about 6.4 m across.
      const metre = apothem / 3.2,
        wide = { middle: sizes.middle, corner: sizes.corner.wide, side: sizes.side.long },
        least = { middle: 2.8, corner: 1.4, side: 1.3 };
      for (const kind of kinds)
        assert.ok(wide[kind] > least[kind] * metre, `${sides} sides: ${kind} is ${wide[kind] / metre} m`);
    }
});

test("lettering reads from the main camera, all the way round", async () => {
  const { ringShape, spotsOn, turned } = await spots;
  for (const [sides, apothem, cornerFirst] of shapes)
    for (const { id, kind, heading } of spotsOn(ringShape(sides, apothem, cornerFirst)).slice(1)) {
      const lean = heading + (turned(heading) ? 0 : Math.PI);
      assert.ok(Math.cos(lean) > -1e-6, `${sides} sides: ${kind} ${id} is upside down`);
    }
});

test("both of the mat's sponsors have a place, whatever has been chosen", async () => {
  const { ringShape, matPlan } = await spots;
  const four = ringShape(4, 768),
    eight = ringShape(8, 768),
    both = { mat: "a", corners: "b" };
  assert.deepEqual(matPlan(four, {}), {});
  assert.deepEqual(matPlan(four, { mat: "a" }), { middle: "mat" });
  assert.equal(Object.values(matPlan(eight, both)).filter((deal) => deal === "corners").length, 8);
  assert.deepEqual(matPlan(four, both, { "side-3": "mat", middle: "corners" }), {
    "side-3": "mat",
    middle: "corners",
  });
  // A place only another shape has, one nobody bought and one that means nothing.
  assert.deepEqual(matPlan(four, { mat: "a" }, { "side-7": "mat", "corner-1": "corners", roof: "mat" }), {
    middle: "mat",
  });
  // One brand given everything leaves the other somewhere all the same.
  const all = Object.fromEntries(
    ["middle", ...[1, 2, 3, 4].flatMap((n) => ["corner-" + n, "side-" + n])].map((id) => [id, "corners"]),
  );
  for (const deal of ["mat", "corners"]) assert.ok(Object.values(matPlan(four, both, all)).includes(deal));
  const { "side-1": _, ...rest } = all;
  assert.equal(matPlan(four, both, rest)["side-1"], "mat");
});

test("a show keeps where its sponsors go, and nonsense is refused or left out", () => {
  const { RingmasterArenaLayout: L, RingmasterCalendar: C, RingmasterState: S } = career("booker").window;
  const spots = { middle: "corners", "corner-2": "mat", "side-3": "mat" };
  C.setPlan(1, { arena: { spots } });
  assert.deepEqual(plain(C.dateFor(1).arena.spots), spots);
  // A new choice takes the place of the whole of the old one, and the rest of the set-up stays.
  C.setPlan(1, { arena: { mat: "black" } });
  C.setPlan(1, { arena: { spots: { "side-1": "mat" } } });
  assert.deepEqual(plain(C.dateFor(1).arena.spots), { "side-1": "mat" });
  assert.equal(C.dateFor(1).arena.mat, "black");
  const save = S.exportPrototypeSave();
  S.startCampaign({ brand_name: "Another", mode: "booker" });
  assert.equal(C.dateFor(1).arena.spots, undefined);
  S.importPrototypeSave(save);
  assert.deepEqual(plain(C.dateFor(1).arena.spots), { "side-1": "mat" });
  for (const bad of [
    null,
    "middle",
    { roof: "mat" },
    { middle: "ring" },
    { "corner-0": "mat" },
    { "side-9": "mat" },
  ]) {
    assert.match(L.problem({ spots: bad }), /place on the mat/, JSON.stringify(bad));
    assert.equal(L.clean({ spots: bad }).spots, undefined);
  }
  assert.equal(L.problem({ spots }), "");
});
