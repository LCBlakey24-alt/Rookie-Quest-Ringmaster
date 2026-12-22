const assert = require("node:assert/strict");
const test = require("node:test");

// Exercise the actual seat meshes and shader clocks. Only the text drawing
// and the game's motion preference need a browser here.
async function audience(t, motion) {
  const { Scene } = await import("../../ui/vendor/three/three.module.min.js");
  const { spectators, inSection, standRow } = await import("../../ui/js/ringside-crowd.mjs");
  globalThis.window = { RingmasterMotion: { enabled: () => motion } };
  const ctx = { save() {}, restore() {}, translate() {}, rotate() {}, fillRect() {}, fillText() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  return (rows, floor = 0) => {
    const scene = new Scene();
    const crowd = spectators(scene, { rows, floor });
    const fans = scene.children.filter((m) => m.geometry.attributes.part);
    const board = scene.children.find((m) => m.material.defines?.POSTER);
    const lights = scene.children.filter((m) => m.isPoints);
    return { crowd, fans, board, lights, standRow, inSection, uniforms: fans[0].material.uniforms };
  };
}

test("venue rows preserve the ramp and stage and put each supporter sign in its owner's hands", async (t) => {
  const build = await audience(t, true);
  for (const [rows, count, floor] of [
    [3, 176],
    [6, 436],
    [9, 740],
    [12, 1116],
    [18, 2152],
    [24, 3612],
    [30, 5454, 4],
    [40, 9196, 6],
  ]) {
    const { crowd, fans, board, lights, standRow, inSection, uniforms } = build(rows, floor);
    assert.equal(crowd.count, count);
    assert.ok(fans.length <= 48);
    assert.equal(lights.length, 1);
    assert.doesNotMatch(lights[0].material.vertexShader, /uniform float time|shutter|roar/);
    assert.equal(board.material.uniforms.time, uniforms.time);
    assert.equal(board.material.uniforms.roar, uniforms.roar);
    const owners = new Set();
    const layout = Array.from({ length: rows }, (_, row) => standRow(row, floor));
    // Floor rows stay flat. The bowl starts higher and further out behind them.
    if (floor) {
      assert.ok(layout.slice(0, floor).every((r) => r.flat && r.y === -1.03));
      assert.ok(layout[floor].y > -0.1 && layout[floor].radius > layout[floor - 1].radius + 1);
    }
    for (const { geometry } of fans) {
      const { seat, tint } = geometry.attributes;
      assert.equal(seat.count, geometry.instanceCount);
      for (let i = 0; i < seat.count; i++) {
        const x = seat.getX(i),
          y = seat.getY(i),
          z = seat.getZ(i);
        assert.ok(inSection(x, z));
        assert.ok(
          layout.some(
            ({ radius, y: level }) =>
              Math.abs(Math.hypot(x, z) - radius) < 1e-5 && Math.abs(level - y) < 1e-5,
          ),
        );
        if (tint.getW(i) >= 1) owners.add([x, y, z, seat.getW(i), tint.getW(i)].join());
      }
    }
    const { seat, tint } = board.geometry.attributes;
    assert.ok(seat.count > 0);
    assert.equal(seat.count, owners.size);
    for (let i = 0; i < seat.count; i++)
      assert.ok(owners.delete([seat.getX(i), seat.getY(i), seat.getZ(i), seat.getW(i), tint.getW(i)].join()));
  }
});

test("reactions follow contacts and escapes and reproduce the same pose on seeking", async (t) => {
  const build = await audience(t, true);
  const { crowd, uniforms } = build(3);
  function sample(u, beat) {
    crowd.animate(5 * u, 0.12, { beat: { key: "counter", length: 5, ...beat }, u });
    return uniforms.roar.value;
  }
  const hit = { hits: [[0.3, 0, "jab", false]] };
  assert.equal(sample(0.3, hit), 0.12);
  assert.equal(sample(0.38, { hits: [[0.3, 0, "jab", true]] }), 0.12);
  const cheer = sample(0.38, hit);
  assert.ok(cheer > 0.12);
  assert.equal(sample(0.64, hit), 0.12);
  const slam = sample(0.38, { key: "powerbomb", landing: 0.3 });
  assert.ok(slam > cheer);
  const escape = sample(0.78, { key: "cover", attempt: { counts: [0.4, 0.55], escape: 0.7 } });
  assert.ok(escape > slam);
  assert.equal(sample(0.38, hit), cheer);
  assert.equal(uniforms.time.value, 1.9);
});

test("reduced motion hides the steady phone glows and freezes ambient animation", async (t) => {
  const build = await audience(t, false);
  const { crowd, lights, uniforms } = build();
  assert.equal(crowd.count, 2152);
  assert.equal(lights.length, 0);
  crowd.animate(10, 0.5, { u: 0.68, beat: { key: "suplex", length: 5, landing: 0.6 } });
  assert.equal(uniforms.time.value, 0);
  assert.equal(uniforms.motion.value, 0);
  assert.equal(uniforms.roar.value, 0);
});
