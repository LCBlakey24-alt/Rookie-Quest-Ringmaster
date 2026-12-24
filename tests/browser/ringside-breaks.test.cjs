// The electronic boards at ringside crack and give out under the matches, and stay
// that way for the rest of the card.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm");
const { booked, builds, skeletons, inRing, sizes, plain, beatsOf } = require("./pair-stage.cjs");

const window = {};
for (const file of ["ai", "match", "cut", "breaks"])
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-" + file + ".js", "utf8"), { window });
const { RingsideMatch: M, RingsideBreaks: Breaks, RingsideCut: Cut } = window;

const all = ["led-barricade", "led-apron", "led-posts"];
const venueTier = "arena";
const showWith = (ids, week = 3) => ({
  week,
  venueTier,
  productionModules: { version: 1, venueTier, week, items: ids.map((id) => ({ id, mode: "owned" })) },
});
const styles = ["Striker", "Technician", "Powerhouse", "High flyer", "Brawler", "Showboat"];
const card = (week, book = 5, many = 6) =>
  Array.from({ length: many }, (_, i) => {
    const m = booked([styles[(week + i) % 6], styles[(week + 5 * i + 2) % 6]], book);
    m.context.week = week;
    m.index = i;
    return m;
  });
function night(week, { book, ids = all } = {}) {
  const list = card(week, book);
  const runs = [];
  const programme = (i) => (runs[i] ??= M.program(list[i], true));
  return { list, programme, boards: Breaks.night(list, showWith(ids, week), programme) };
}

test("a hard enough blow, or enough of them, breaks a section, and it stays broken", () => {
  const seen = { barricade: [0, 0], apron: [0, 0], post: [0, 0] };
  let outright = 0;
  for (let week = 1; week <= 24; week++) {
    const { list, boards, programme } = night(week);
    let last = new Map();
    list.forEach((m, i) => {
      const hits = boards.hits(i),
        run = programme(i);
      const state = (t) => new Map(boards.at(i, t).map((one) => [one.id, one]));
      // It starts as the last match left it.
      assert.deepEqual(plain([...state(0).keys()]), plain([...last.keys()]));
      let before = 0;
      for (const h of hits) {
        assert.ok(h.at >= before && h.at < run.bell, "in order, and before the finish");
        assert.ok(h.to > h.from, "nothing mends");
        before = h.at;
        if (!h.new) continue;
        const early = state(h.at - 0.01).get(h.id),
          late = state(h.at + 0.01).get(h.id);
        assert.equal(early?.stage ?? 0, Breaks.stage(h.from));
        assert.equal(late.stage, h.stage);
        assert.ok(Math.abs(late.marks.at(-1).since - 0.01) < 1e-9);
        seen[h.kind][h.stage - 1]++;
        if (h.stage === 2 && Breaks.stage(h.from) === 0) outright++;
      }
      const end = state(run.duration);
      for (const [id, one] of last) assert.ok(end.get(id).stage >= one.stage, id + " is still broken");
      last = end;
    });
  }
  // Every kind cracks, and the barricade and the posts give out.
  for (const [kind, [cracked]] of Object.entries(seen)) assert.ok(cracked > 5, kind + " " + cracked);
  assert.ok(seen.barricade[1] > 3 && seen.post[1] > 3, JSON.stringify(seen));
  // It takes more than one blow.
  assert.equal(outright, 0);
});

test("the same card has the same boards broken, whichever match is opened first", () => {
  for (const week of [2, 7]) {
    const forwards = night(week),
      backwards = night(week);
    const story = (n, order) => {
      const told = [];
      for (const i of order) told[i] = [n.boards.hits(i), n.boards.at(i, 60), n.boards.at(i, 1e6)];
      return plain(told);
    };
    assert.deepEqual(story(forwards, [0, 1, 2, 3, 4, 5]), story(backwards, [5, 3, 4, 0, 2, 1]));
  }
});

test("only screens crack, and only in reports from this book on", () => {
  for (const [id, kind] of [
    ["led-barricade", "barricade"],
    ["led-apron", "apron"],
    ["led-posts", "post"],
  ]) {
    const kinds = new Set();
    for (let week = 1; week < 9; week++) {
      const { list, boards } = night(week, { ids: [id, "main-screen"] });
      list.forEach((_, i) => boards.hits(i).forEach((h) => kinds.add(h.kind)));
    }
    assert.deepEqual([...kinds], [kind]);
  }
  for (const options of [{ ids: [] }, { ids: ["main-screen"] }, { book: 4 }, { book: 3 }]) {
    const { list, programme, boards } = night(3, options);
    list.forEach((_, i) => {
      assert.equal(boards.hits(i).length + boards.at(i, 1e6).length, 0);
      assert.equal(boards.heard(programme(i), i), programme(i), "the same programme, untouched");
      assert.equal(boards.line(i, 300), null);
    });
  }
  // The hall leaves out boards that belong to another week or building, and so does this.
  for (const other of [{ week: 4 }, { venueTier: "stadium" }])
    assert.equal(
      Breaks.night(card(3), { ...showWith(all), ...other }, () => assert.fail()).at(0, 9).length,
      0,
    );
  // A show without a manifest, as old saves have it.
  assert.equal(Breaks.night(card(3), {}, () => assert.fail("never asked")).at(0, 9).length, 0);
});

test("it is heard and called, and the TV cut shows it", () => {
  let calls = 0,
    cuts = 0;
  for (let week = 1; week <= 12; week++) {
    const { list, boards, programme } = night(week);
    list.forEach((m, i) => {
      const run = programme(i),
        fresh = boards.hits(i).filter((h) => h.new);
      const told = boards.heard(run, i);
      assert.equal(told.sounds.length, run.sounds.length + fresh.length);
      for (let k = 1; k < told.sounds.length; k++) assert.ok(told.sounds[k].at >= told.sounds[k - 1].at);
      for (const h of fresh) {
        const line = boards.line(i, h.at + 1);
        assert.match(line, h.stage > 1 ? /wrecked|smashed/ : /cracks/);
        assert.ok(line.length < 62, line);
        calls++;
      }
      assert.equal(told.duration, run.duration);
      const cut = Cut.program(m, told);
      assert.ok(cut.duration <= 88 + run.celebration + 0.01, String(cut.duration));
      const shown = cut.sounds.filter((c) => c.sound === "crack").length;
      if (fresh.length) {
        assert.ok(shown > 0, `week ${week} match ${i + 1} breaks something nobody sees`);
        cuts++;
      }
    });
  }
  assert.ok(calls > 20 && cuts > 12, `${calls} calls, ${cuts} cuts`);
});

// A renderer is not needed to know where everything is.
async function hall(size, shape) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const plan = await inRing(size);
  const { barricade, useFloorPlan, wall } = await import("../../ui/js/hall-plan.mjs");
  const out = wall + plan.ring.grow;
  const room = { shape: barricade(shape, out), wall: out };
  useFloorPlan(room);
  const { barricades } = await import("../../ui/js/ringside-barricade.mjs");
  const { breakage, spots, rest } = await import("../../ui/js/ringside-cracks.mjs");
  const { dressPosts, sideScreens } = await import("../../ui/js/ringside-ledring.mjs");
  const kit = { box() {}, panel() {}, print() {} };
  const faces = barricades(kit, { ...room, accent: 0 }, "screens");
  const display = () =>
    new T.ShaderMaterial({ uniforms: { map: { value: null } }, vertexShader: "", fragmentShader: "" });
  const scene = new T.Group(),
    ring = new T.Group(),
    house = new T.Group();
  house.rotation.y = Math.PI / 4;
  scene.add(ring, house);
  sideScreens(ring, display);
  const posts = dressPosts(ring, Array(4).fill({ face: "programme" }), { display });
  const damage = breakage({
    hall: house,
    platform: ring,
    display,
    faces,
    apron: true,
    posts,
    turn: Math.PI / 4,
  });
  scene.updateMatrixWorld(true);
  return { T, scene, damage, spots, rest, faces };
}
const mark = (id, stage, since) => ({
  id,
  kind: id.split(":")[0],
  side: Number(id.split(":")[1]),
  seed: 137,
  stage,
  was: since == null ? stage : stage - 1,
  marks: since == null ? [] : [{ stage, since }],
});

test("the cracks are on the board that was hit, in every ring and barricade", async () => {
  try {
    for (const size of sizes)
      for (const shape of ["square", "circle", "hexagon"]) {
        const { T, damage, spots } = await hall(size, shape);
        for (const [id, { kind, meshes, spot }] of damage.boards) {
          const { x, y, z } = spots[kind](Number(id.at(-1)));
          let best = Infinity;
          for (const mesh of meshes) {
            // Find the spot on the pattern, and see where that is in the hall.
            const { width, height } = mesh.geometry.parameters;
            const { metres } = mesh.geometry.attributes;
            const u = (spot[0] - metres.getX(0)) / (metres.getX(1) - metres.getX(0)),
              v = (spot[1] - metres.getY(2)) / (metres.getY(0) - metres.getY(2));
            assert.ok(v > 0.05 && v < 0.95, `${id} is ${v} of the way up`);
            const at = mesh.localToWorld(new T.Vector3((u - 0.5) * width, (v - 0.5) * height, 0));
            if (u >= -0.001 && u <= 1.001) best = Math.min(best, at.distanceTo(new T.Vector3(x, y, z)));
          }
          // The post is hit on its middle and shows it on its faces.
          const most = kind === "post" ? 0.15 : kind === "apron" ? 0.02 : 0.12;
          assert.ok(best < most, `${id} ${size} ft ${shape}: ${best.toFixed(3)} m away`);
        }
        assert.equal(damage.boards.size, 6);
      }
  } finally {
    await inRing(16);
  }
});

test("one moment, one picture: pieces fly, land and lie still, and are gone by the next match", async () => {
  try {
    for (const size of sizes) {
      const { T, damage, rest } = await hall(size, "square");
      const look = () =>
        [...damage.boards.values()].map(({ meshes, material, litter }) => ({
          drawn: meshes.map((mesh) => mesh.geometry.drawRange.count),
          reach: material.uniforms.reach.value.toArray(),
          pieces: litter.mesh.count,
          where: Array.from(litter.mesh.instanceMatrix.array.slice(0, 16 * litter.mesh.count)),
        }));
      damage.show([]);
      const clean = look();
      assert.ok(clean.every((one) => one.pieces === 0 && one.drawn.every((n) => n === 0)));
      const ids = [...damage.boards.keys()];
      const at = (since) => damage.show(ids.map((id) => mark(id, 2, since)));
      at(0.3);
      const flying = look();
      at(9);
      const settled = look();
      at(0.3);
      assert.deepEqual(look(), flying, "the same after going away and coming back");
      at(rest + 1);
      at(9);
      assert.deepEqual(look(), settled);
      const m = new T.Matrix4(),
        p = new T.Vector3();
      for (const [i, [id, board]] of [...damage.boards].entries()) {
        assert.ok(settled[i].reach[0] > 0.55 && settled[i].reach[2] > 0.1, id);
        for (let t = 0; t < rest + 1; t += 0.05) {
          board.litter(t, board.place, board.out, board.floor, 5, 16);
          for (let k = 0; k < 16; k++) {
            board.litter.mesh.getMatrixAt(k, m);
            p.setFromMatrixPosition(m);
            assert.ok(p.y >= board.floor, `${id} ${p.y} through the floor`);
            assert.ok(Math.hypot(p.x - board.place.x, p.z - board.place.z) < 2.6, id);
            if (t > rest) assert.ok(p.y < board.floor + 0.01, `${id} still ${p.y - board.floor} up`);
          }
        }
      }
      // Later on the card: the board as it was left, and the floor swept.
      at(null);
      const later = look();
      assert.deepEqual(
        later.map((one) => one.reach),
        settled.map((one) => one.reach),
      );
      assert.ok(later.every((one) => one.pieces === 0 && one.drawn.every((n) => n === 6)));
      // With motion reduced nothing flies: it is simply broken.
      damage.show(
        ids.map((id) => mark(id, 2, 0.02)),
        false,
      );
      assert.deepEqual(look(), settled);
      damage.show([]);
      assert.deepEqual(look(), clean);
    }
  } finally {
    await inRing(16);
  }
});

test("they are driven into the side of the ring in the fifth book, and only there", async () => {
  const { rigsOf, solve } = await skeletons();
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { skirt } = await import("../../ui/js/ringside-apron.mjs");
  const fight = (book) => {
    for (let week = 1; ; week++) {
      const m = booked(["Brawler", "Technician"], book);
      m.context.week = week;
      const run = M.program(m, true);
      const [beat] = beatsOf(run, "outside");
      if (beat) return { m, run, beat, tracks: [0, 1].map((side) => M.timeline(m, side)) };
    }
  };
  assert.equal(fight(4).beat.apron, undefined);
  try {
    for (const size of sizes) {
      await inRing(size);
      const { m, run, beat, tracks } = fight(5);
      const a = beat.offense ? (-3 * Math.PI) / 4 : -Math.PI / 4;
      const out = (p) => Math.cos(a) * p.x - Math.sin(a) * p.z - skirt.offset;
      for (const pair of builds) {
        const rigs = rigsOf(pair);
        let fastest = 0,
          nearest = Infinity,
          last = null;
        for (let t = beat.apron * beat.length - 0.4; t < beat.apron * beat.length + 0.3; t += 1 / 60) {
          const body = solve(activePoses(m, tracks, rigs, run.at(beat.start + t), M), rigs)[1 - beat.offense];
          const hips = out(body[0]);
          if (last != null) fastest = Math.max(fastest, (last - hips) * 60);
          last = hips;
          nearest = Math.min(nearest, hips);
          // The knees stop at the screen.
          for (const knee of [9, 15]) assert.ok(out(body[knee]) > 0.02, `knee ${out(body[knee])} in`);
        }
        assert.ok(nearest > 0.12 && nearest < 0.4, `the hips get within ${nearest} m of it`);
        assert.ok(fastest > 2, `at ${fastest} m/s`);
      }
    }
  } finally {
    await inRing(16);
  }
});
