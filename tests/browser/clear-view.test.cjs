// Ropes, corners and the cage make way for whoever is behind them, and nothing
// on the broadcast says what kind of wrestler somebody is.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");

const load = async () => ({
  T: await import("../../ui/vendor/three/three.module.min.js"),
  ...(await import("../../ui/js/ringside-clearview.mjs")),
});
// Somebody standing: every joint on a line from the boots to the head.
const heights = [1, 1.2, 1.4, 1.55, 1.7, 1.4, 1.15, 0.9, 0.95, 0.5, 0.05, 1.4, 1.15, 0.9, 0.95, 0.5, 0.05];
function person(T, x, z) {
  // Moved into place, but not drawn there yet: the fade must not lag a picture behind.
  const body = new T.Object3D();
  body.position.set(x, 0, z);
  return { body, joint: (i, out) => out.set(0, heights[i], 0) };
}
function camera(T, from, at) {
  const lens = new T.PerspectiveCamera(35, 16 / 9, 0.1, 60);
  lens.position.set(...from);
  lens.lookAt(...at);
  lens.updateMatrixWorld();
  return lens;
}

test("a rope fades only where it crosses in front of a wrestler, and comes back when they move on", async () => {
  const { T, clearView } = await load();
  const view = clearView();
  const lens = camera(T, [0, 1.3, 8], [0, 1.2, 0]);
  const rope = (x, y = 1.307) => view.hides(new T.Vector3(x, y, 2.44));
  view.look(lens, [person(T, 0, 0)]);
  assert.ok(rope(0) > 0.99, "right over the body it goes");
  for (const x of [-2.4, -1.2, 1.2, 2.4]) assert.equal(rope(x), 0, "the rest of the strand stays");
  // The far ropes are behind them, and so in nobody's way.
  assert.equal(view.hides(new T.Vector3(0, 1.307, -2.44)), 0);
  // Leaning on the rope is part of the move.
  view.look(lens, [person(T, 0, 2.34)]);
  assert.equal(rope(0), 0, "a rope somebody is on stays solid");
  // They walk off, and with nobody there at all it is whole again.
  view.look(lens, [person(T, 1.5, 0)]);
  assert.equal(rope(0), 0);
  view.look(lens, []);
  assert.equal(rope(0), 0);
});

test("the fade is even in time and space, so nothing blinks", async () => {
  const { T, clearView } = await load();
  const view = clearView();
  const lens = camera(T, [0, 1.3, 8], [0, 1.2, 0]);
  const at = new T.Vector3(0, 1.307, 2.44);
  // Somebody running past at 6 m/s, sixty pictures a second.
  let last = 0,
    most = 0,
    turns = 0,
    way = 1;
  for (let x = -2.5; x <= 2.5; x += 0.1) {
    view.look(lens, [person(T, x, 0)]);
    const now = view.hides(at);
    assert.ok(Math.abs(now - last) < 0.4, `${last.toFixed(2)} to ${now.toFixed(2)} at ${x.toFixed(1)}`);
    if ((now - last) * way < -1e-9) {
      turns++;
      way = -way;
    }
    most = Math.max(most, now);
    last = now;
  }
  assert.ok(most > 0.99);
  assert.equal(turns, 1, "out once and back once");
  // The same moment gives the same picture, however it was reached.
  view.look(lens, [person(T, 0.3, 0)]);
  const before = view.hides(at);
  view.look(lens, [person(T, -2, 1), person(T, 2, 1)]);
  view.look(lens, [person(T, 0.3, 0)]);
  assert.equal(view.hides(at), before);
});

test("a corner goes as one piece when it stands before the action, and its ropes run out with it", async () => {
  const { T, clearView } = await load();
  const view = clearView();
  const pair = [person(T, -0.4, 0), person(T, 0.4, 0)];
  view.look(camera(T, [0, 1.5, 9], [0, 1.1, 0]), pair);
  assert.equal(view.corner(0, 0, 3.54, 1.5), 0, "between the lens and the match");
  for (const [i, x, z] of [
    [1, 3.54, 0],
    [2, 0, -3.54],
    [3, -3.54, 0],
  ])
    assert.equal(view.corner(i, x, z, 1.5), 1, "corner " + i);
  assert.deepEqual(
    view.uniforms.posts.value.map((p) => p.z),
    [0, 1, 1, 1],
  );
  // From the hard camera all four are clear of the action.
  view.look(camera(T, [6, 3.4, 6], [0, 1, 0]), pair);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    assert.equal(view.corner(i, 3.54 * Math.sin(a), 3.54 * Math.cos(a), 1.5), 1);
  }
});

test("a rope right at the lens is gone, not cut off", async () => {
  const { T, clearView } = await load();
  const view = clearView();
  view.look(camera(T, [0, 1.3, 4.2], [0, 1.2, 0]), []);
  assert.equal(view.corner(0, 0.2, 3.54, 1.5), 0);
});

test("the shader is taught the fade in every material that has one", async () => {
  const { T, clearView, left } = await load();
  const view = clearView();
  assert.ok(left.rope > 0.1 && left.rope < 0.3 && left.cage > 0.1 && left.cage < 0.3, "faint, but there");
  const [solid, faint] = view.strands(new T.MeshPhongMaterial());
  const wall = view.wall(new T.MeshBasicMaterial({ opacity: 0.5 }));
  assert.ok(solid.depthWrite && !faint.depthWrite && !wall.depthWrite);
  const keys = new Set();
  for (const [material, kind] of [
    [solid, "phong"],
    [faint, "phong"],
    [wall, "basic"],
  ]) {
    const { vertexShader, fragmentShader } = T.ShaderLib[kind];
    const shader = { uniforms: {}, vertexShader, fragmentShader };
    material.userData.hook(shader);
    assert.match(shader.vertexShader, /seen=\(modelMatrix/);
    assert.match(shader.fragmentShader, /float shown\(\)/);
    assert.match(shader.fragmentShader, /gl_FragColor\.a=diffuseColor\.a\*some/);
    assert.doesNotMatch(shader.fragmentShader, /undefined|NaN/);
    assert.equal(shader.uniforms.bodies, view.uniforms.bodies, "all of them follow the same people");
    keys.add(material.customProgramCacheKey());
  }
  assert.equal(keys.size, 3, "no two share a program");
  // A lit screen on a post fades without losing its own shader or its picture.
  const screen = new T.ShaderMaterial({ uniforms: { map: { value: null } } });
  const copy = view.whole(screen);
  assert.equal(copy.uniforms, screen.uniforms);
  assert.equal(copy.blendDst, T.OneMinusConstantAlphaFactor);
});

test("nothing over the picture says what kind of wrestler somebody is", () => {
  const words = new Set();
  const context = new Proxy(
    {
      measureText: (text) => ({ width: String(text).length * 10 }),
      fillText: (text) => words.add(String(text)),
      strokeText: (text) => words.add(String(text)),
    },
    {
      get: (own, key) =>
        own[key] ?? (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}),
      set: () => true,
    },
  );
  const canvas = { width: 1280, height: 720, dataset: {}, getContext: () => context };
  class Image {}
  const window = {
    RingmasterState: { studio: () => ({ wrestlers: [] }) },
    RingmasterTalent: { idOf: (w) => w?.id, portrait: () => null, fullBody: () => null },
    matchMedia: () => ({ matches: false }),
  };
  const document = { createElement: () => ({ ...canvas, dataset: {} }) };
  const files = ["ringmaster-sim", "broadcast", "ringside-art", "ringside-context", "ringside-ai"];
  for (const file of [...files, "ringside-match", "ringside-cut", "ringside-stage"])
    vm.runInNewContext(readFileSync(`ui/js/${file}.js`, "utf8"), { window, document, Image, console });
  const roster = [
    { name: "Ada Pike", id: "RM101", role: "Powerhouse" },
    { name: "Ben Holt", id: "RM102", role: "High Flyer" },
  ];
  const [match] = window.RingsideMatch.bouts(
    [
      {
        type: "Match",
        matchType: "Singles Match",
        participants: "Ada Pike vs. Ben Holt",
        participantIds: ["RM101", "RM102"],
        winner: "Ada Pike",
        winnerId: "RM101",
        finish: "Clean Pinfall",
        mins: 6,
        matchContext: { moves: 3, week: 5 },
      },
    ],
    roster,
  );
  assert.equal(match.teams.map(([w]) => w.look.style).join(), "Powerhouse,High Flyer");
  const run = window.RingsideMatch.program(match, true);
  const draw = window.RingsideStage(canvas, { name: "Friday Night", colour: "#d4af37" }, () => {});
  for (let time = 0; time < run.duration; time += 1.3) {
    const sample = run.at(time);
    draw(match, sample.t, 0, 1, sample, true);
  }
  assert.ok(words.has("ADA PIKE") && words.has("BEN HOLT"));
  for (const text of words) assert.doesNotMatch(text, /^(power ?house|high ?flyer)$/i);
});
