const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");

// The ring skirt, the padded lip round the deck and the ringside mats,
// without a GPU. The skirt's motion is a pure function of the match clock,
// so a seek shows the same folds as playback.
async function load() {
  const apron = await import("../../ui/js/ringside-apron.mjs");
  const ring = await import("../../ui/js/ringside-ring.mjs");
  const { canvasWidth } = await import("../../ui/js/ringside-canvas.mjs");
  const { ramp } = await import("../../ui/js/ringside-footwork.mjs");
  return { ...apron, ...ring, canvasWidth, ramp };
}
const sides = [0, 1, 2, 3].map((i) => {
  const a = (i * Math.PI) / 2 + Math.PI / 4;
  return [Math.sin(a), Math.cos(a)];
});
// Distance out from the ring's sides: the larger of the two diagonal axes.
const out = (x, z) => Math.max(Math.abs(x + z), Math.abs(x - z)) * Math.SQRT1_2;

test("the skirt hangs still from its eyelets until a landing swings it out and back", async () => {
  const { skirtOffset, settle } = await load();
  const [u, v] = sides[0];
  for (const x of [-2.6, 0, 1.3])
    for (const free of [0, 0.5, 1]) assert.deepEqual(skirtOffset(x, free, u, v, 12.3, [], 0), [0, 0]);
  const at = (dt, x = 0, free = 1, n = sides[0]) =>
    skirtOffset(x, free, ...n, 40 + dt, [{ dt, weight: 1, x: 1.2, z: 1.2 }], 0)[0];
  // The line of eyelets stays put, even in a draught.
  for (const x of [-2.6, 0, 2.6])
    assert.equal(skirtOffset(x, 0, u, v, 3, [{ dt: 0.3, weight: 1, x: 1, z: 1 }], 1)[0], 0);
  const swing = (n, x = 0) => {
    let most = 0;
    for (let dt = 0; dt < settle.window; dt += 0.01) most = Math.max(most, Math.abs(at(dt, x, 1, n)));
    return most;
  };
  const near = swing(sides[0]);
  assert.ok(near > 0.012, `hem swings ${near}`);
  assert.ok(swing(sides[0], 0) > Math.abs(at(0.35, 0, 0.4)), "the hem swings further than the middle");
  // The side facing the landing swings furthest; the far side still feels it.
  const far = swing(sides[2]);
  assert.ok(far > 0.002 && far < near * 0.5, `far side ${far} against ${near}`);
  // Out and back: the hem crosses its rest line, then dies away.
  let crossings = 0;
  for (let dt = 0.02; dt < settle.window; dt += 0.01)
    if (Math.sign(at(dt)) !== Math.sign(at(dt - 0.01))) crossings++;
  assert.ok(crossings >= 3, `${crossings} swings`);
  let late = 0;
  for (let dt = 2.4; dt < settle.window; dt += 0.01) late = Math.max(late, Math.abs(at(dt)));
  assert.ok(late < near * 0.12, `still ${late} after 2.4 s`);
  assert.ok(Math.abs(at(settle.window - 1e-4)) < 1e-6);
});

test("no swing reaches the ring's base, the mats or the floor", async () => {
  const { skirtOffset, skirt, settle, pleatDepth, matting } = await load();
  let inward = 0,
    outward = 0;
  for (const weight of [0.72, 1.14])
    for (const ex of [-2.4, -1, 0, 1, 2.4])
      for (const ez of [-2.4, 0, 2.4])
        for (let dt = 0; dt < settle.window; dt += 0.02)
          for (const n of sides)
            for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) {
              // The last exchange's throw can still be swinging the cloth.
              const events = [
                { dt, weight, x: ex, z: ez },
                { dt: dt + 0.37, weight, x: -ez, z: ex },
              ];
              const [o, lift] = skirtOffset(x, 1, ...n, 9 + dt, events, 1);
              assert.ok(lift >= 0);
              inward = Math.min(inward, o);
              outward = Math.max(outward, o);
            }
  assert.ok(inward >= -skirt.inward && outward <= skirt.outward, `${inward} to ${outward}`);
  assert.ok(outward > skirt.outward * 0.8, "the heaviest landings use most of the room outward");
  assert.ok(skirt.offset - pleatDepth - skirt.inward > skirt.base, "clears the ring's base");
  assert.ok(skirt.offset + pleatDepth + skirt.outward < matting.inner + matting.seam / 2, "clears the mats");
  // Baked pleats drop the hem by up to 11 mm; swinging only lifts it.
  assert.ok(skirt.top - skirt.drop - 0.011 > matting.floor + matting.thick, "the hem clears the mats' top");
});

test("landings in the exchange, the last exchange and the finish each swing the skirt", async () => {
  const { ringImpacts, settle } = await load();
  const action = [
    { x: 0.4, z: 0.2 },
    { x: -0.6, z: 1.1 },
  ];
  const m = { move: "power", winner: 0 };
  const beat = { key: "suplex", landing: 0.5, offense: 0, start: 30, length: 4 };
  const [hit] = ringImpacts(m, 0, { beat, u: 0.6 }, action);
  assert.equal(hit.kind, "suplex");
  assert.ok(Math.abs(hit.dt - 0.4) < 1e-9);
  assert.deepEqual([hit.x, hit.z], [-0.6, 1.1], "located at the receiver");
  assert.equal(ringImpacts(m, 0, { beat, u: 0.4 }, action).length, 0, "nothing before contact");
  assert.equal(ringImpacts(m, 0, { beat, u: 0.5 + (settle.window + 0.01) / 4 }, action).length, 0);
  // A throw that ended the last exchange carries over the hand-over.
  const prev = { key: "powerbomb", landing: 0.8, offense: 1, start: 6, length: 4 };
  const next = { key: "drag", offense: 0, start: 10, length: 4 };
  const [carried] = ringImpacts(m, 0, { beat: next, prev, u: 0.1 }, action);
  assert.equal(carried.kind, "powerbomb");
  assert.ok(Math.abs(carried.dt - 1.2) < 1e-9);
  assert.deepEqual([carried.x, carried.z], [0.4, 0.2]);
  // The finishing slams, and nothing during an entrance.
  const [slam] = ringImpacts(m, 20.5, {}, action, [16.71, 20.25]);
  assert.equal(slam.kind, "power");
  assert.ok(Math.abs(slam.dt - 0.25) < 1e-9);
  assert.equal(ringImpacts(m, 17, {}, action, [16.71, 20.25])[0].kind, "rebound");
  assert.equal(ringImpacts(m, 20.5, { beat: { walk: 0 } }, action, [16.71, 20.25]).length, 0);
});

test("every landing in a real match swings the skirt straight after contact", async () => {
  const { ringImpacts } = await load();
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve("../../ui/js/ringside-match.js"), "utf8"), { window });
  const M = window.RingsideMatch;
  const m = {
    teams: [
      [{ uid: "one", look: { style: "Powerhouse" }, fatigue: 30 }],
      [{ uid: "two", look: { style: "Striker" }, fatigue: 55 }],
    ],
    minutes: 3,
    move: "kick",
    winner: 0,
    finish: "Pin",
  };
  const run = M.program(m, true);
  const action = [
    { x: 0, z: 0 },
    { x: 0.5, z: 0 },
  ];
  let landings = 0;
  for (const chapter of run.chapters) {
    const { beat } = run.at(chapter.at + 1e-3);
    if (beat?.landing == null) continue;
    landings++;
    const sample = run.at(beat.start + beat.landing * beat.length + 0.2);
    const events = ringImpacts(m, sample.t, sample, action);
    assert.ok(
      events.some((e) => e.kind === beat.key && Math.abs(e.dt - 0.2) < 1e-6),
      beat.key,
    );
  }
  assert.ok(landings >= 5, `${landings} landings`);
});

test("padded mats surround the ring without gaps, overlaps or a step onto the ramp", async () => {
  const { matLayout, matting, rampFoot, ramp } = await load();
  const panels = matLayout();
  assert.ok(rampFoot.half >= 1.8 && rampFoot.end > ramp.end, "the clear lane covers the 3.6 m runway's foot");
  const corners = (p) => {
    const u = Math.sin(p.a),
      v = Math.cos(p.a);
    return [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([o, l]) => [
      p.x + (u * o * p.depth + v * l * p.width) / 2,
      p.z + (v * o * p.depth - u * l * p.width) / 2,
    ]);
  };
  // Shared edges count for both panels only within `pad` of the edge.
  const inside = (p, x, z, pad) => {
    const u = Math.sin(p.a),
      v = Math.cos(p.a);
    const dx = x - p.x,
      dz = z - p.z;
    return Math.abs(dx * u + dz * v) < p.depth / 2 + pad && Math.abs(dx * v - dz * u) < p.width / 2 + pad;
  };
  for (const p of panels)
    for (const [x, z] of corners(p)) {
      assert.ok(!(Math.abs(x) < rampFoot.half && z < rampFoot.end), `mat corner on the ramp at ${x}, ${z}`);
      assert.ok(out(x, z) >= matting.inner - 1e-9, "outside the skirt's swing");
      assert.ok(Math.hypot(x, z) < 6.1, "inside the floor and the barricade");
    }
  let checked = 0;
  for (let x = -6; x <= 6; x += 0.05)
    for (let z = -6; z <= 6; z += 0.05) {
      assert.ok(panels.filter((p) => inside(p, x, z, -1e-3)).length <= 1, `panels overlap at ${x}, ${z}`);
      const covering = panels.filter((p) => inside(p, x, z, 1e-3)).length;
      const band = out(x, z) > matting.inner + 0.05 && out(x, z) < matting.outer - 0.05;
      const rampSide = z < -3.4 && Math.abs(x) < 2.3;
      if (band && !rampSide) {
        assert.ok(covering >= 1, `gap in the mats at ${x.toFixed(2)}, ${z.toFixed(2)}`);
        checked++;
      }
    }
  assert.ok(checked > 5000);
});

test("the skirt's header tucks in under the padded lip round the deck", async () => {
  const { lipProfile, skirt, pleatDepth, canvasWidth } = await load();
  const [inner, ...rest] = lipProfile;
  assert.ok(inner[0] < 0 && inner[1] >= 0, "starts on the deck");
  assert.ok(Math.max(...lipProfile.map(([d]) => d)) <= 0.035, "a lip, not a shelf");
  const [last, bottom] = rest.at(-1);
  assert.ok(bottom < skirt.top, "reaches below the skirt's top");
  assert.ok(canvasWidth / 2 + last > skirt.offset + pleatDepth * 0.15, "and outside it");
});
