const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const booking = (minutes) => ({
  teams: ["Striker", "Technician"].map((style, i) => [{ uid: String(i), look: { style }, fatigue: 20 }]),
  winner: 0,
  finish: "Clean Pinfall",
  minutes,
  move: "kick",
});
const load = () => import("../../ui/js/ringside-show.mjs");

test("the truss lights the ring and leaves the far seats at the house level", async () => {
  const { show, houseLight } = await load();
  const { canvasWidth } = await import("../../ui/js/ringside-canvas.mjs");
  const { standRow } = await import("../../ui/js/ringside-crowd.mjs");
  assert.ok(show.house > 0.25 && show.house < 0.6, "the crowd is dimmed, never blacked out");
  assert.equal(houseLight(0, 0), 1);
  // The whole canvas is lit, out to the posts.
  const post = canvasWidth / 2;
  assert.ok(houseLight(post, post) > 0.97);
  // The light falls away with distance and never comes back.
  let last = 1;
  for (let r = 0; r <= 30; r += 0.25) {
    const lit = houseLight(r * Math.cos(0.7), r * Math.sin(0.7));
    assert.ok(lit <= last + 1e-12 && lit >= show.house - 1e-12);
    last = lit;
  }
  // The first row catches the spill. The back of the hall does not.
  const front = houseLight(standRow(0).radius, 0);
  assert.ok(front > show.house + 0.12 && front < 0.8, "front row " + front);
  assert.equal(houseLight(0, standRow(12).radius), show.house);
});

test("a follow spot lights the ramp without lighting the hall", async () => {
  const { show, houseLight } = await load();
  const { ramp } = await import("../../ui/js/ringside-footwork.mjs");
  const walker = { x: 0, z: (ramp.edge + ramp.end) / 2, radius: 2.6 };
  assert.ok(houseLight(walker.x, walker.z) < 0.5, "the ramp is dark without the spot");
  assert.equal(houseLight(walker.x, walker.z, walker), 1);
  assert.ok(houseLight(walker.x + 1, walker.z, walker) > 0.95, "the spot covers a wrestler's reach");
  assert.equal(houseLight(walker.x + 6, walker.z - 6, walker), houseLight(walker.x + 6, walker.z - 6));
  assert.equal(houseLight(0, 0, walker), 1);
  assert.equal(houseLight(20, 0, walker), show.house);
});

test("sweat builds through a match and stays after the bell", async () => {
  const { sweat } = await load();
  const run = M.program(booking(13), true);
  // Dry on the ramp.
  for (const time of [0, 3, 8, 12]) assert.equal(sweat(run.at(time), 13), 0);
  // It only ever builds, without a visible step at 60 frames a second.
  let last = 0;
  for (let k = 0; k / 60 <= run.duration; k++) {
    const wet = sweat(run.at(k / 60), 13);
    assert.ok(wet >= last - 1e-12 && wet <= 1);
    assert.ok(wet - last < 0.0006, "step " + (wet - last) + " at " + k / 60);
    last = wet;
  }
  assert.ok(last > 0.8, "soaked after thirteen minutes: " + last);
  assert.equal(sweat(run.at(run.bell + 0.5), 13), sweat(run.at(run.duration - 0.2), 13));
  // Halfway through, both are visibly wet.
  const half = sweat(run.at(run.bell / 2), 13);
  assert.ok(half > 0.3 && half < last);
  // The same clock gives the same answer whatever was shown before it.
  assert.equal(sweat(run.at(run.bell / 2), 13), half);
});

test("longer matches and tired wrestlers sweat more", async () => {
  const { sweat } = await load();
  const end = (minutes) => {
    const run = M.program(booking(minutes), true);
    return sweat(run.at(run.duration - 0.2), minutes);
  };
  assert.ok(end(3) < end(8) && end(8) < end(18));
  assert.ok(end(3) > 0.2 && end(3) < 0.6, "an opener raises a shine: " + end(3));
  assert.equal(end(30), 1);
  const run = M.program(booking(8), true);
  const early = run.at(run.bell * 0.2);
  assert.ok(sweat(early, 8, 0.9) > sweat(early, 8, 0.1));
  // Highlights condense the booked minutes, so they end as wet as the bout.
  const short = M.program(booking(18), false);
  const cut = sweat(short.at(short.duration - 0.2), 18);
  assert.ok(Math.abs(cut - end(18)) < 1e-9);
  // Practice drills and hand-built frames have no match clock.
  assert.equal(sweat(undefined), 0);
  assert.equal(sweat({ t: 5 }), 0);
  assert.equal(sweat({ practice: {}, time: 4 }), 0);
});

test("every part of a wrestler takes the show light and the sweat", async (t) => {
  const { TextureLoader } = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  t.mock.method(TextureLoader.prototype, "loadAsync", async () => null);
  t.mock.method(globalThis, "fetch", async (file) => new Response(fs.readFileSync("ui/" + file)));
  const look = {
    frame: "male",
    hair: "Short",
    build: "Lean",
    skin: "#bd714a",
    gear: "#00afbf",
    attire: "Sash",
  };
  const actor = await wrestler({ uid: "RM001", look });
  const parts = actor.body.children;
  assert.ok(parts.length >= 4);
  // The creation form never calls light(), so it keeps its studio look.
  for (const part of parts) assert.deepEqual(part.material.uniforms.stage.value.toArray(), [0, 0, 0]);
  actor.light(1, 0.6);
  for (const part of parts) {
    assert.deepEqual(part.material.uniforms.stage.value.toArray(), [1, 0.6, 0]);
    assert.match(part.material.fragmentShader, /uniform vec3 stage;/);
  }
  actor.dispose();
});

test("the key light's view is centred on the action and matches the athlete shader", async () => {
  const { Vector3, Vector4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { key, reach, texels, lamp, lampView, keyLight } = await import("../../ui/js/ringside-keylight.mjs");
  const source = fs.readFileSync("ui/js/ringside-model.mjs", "utf8");
  // The shadows fall away from the same lamp that lights the skin.
  const [, x, y, z] = source.match(/vec3 L=normalize\(vec3\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)\);/);
  const shader = new Vector3(+x, +y, +z).normalize();
  assert.ok(shader.distanceTo(key) < 1e-9);
  assert.ok(Math.abs(key.length() - 1) < 1e-12 && key.y > 0.6, "the key comes from above");
  const centre = new Vector3(0.8, 0.9, -1.1);
  const matrix = lampView(lamp(), centre);
  const clip = (point) => new Vector4(point.x, point.y, point.z, 1).applyMatrix4(matrix);
  const middle = clip(centre);
  assert.ok(Math.abs(middle.x) < 1e-9 && Math.abs(middle.y) < 1e-9 && Math.abs(middle.w - 1) < 1e-12);
  assert.ok(Math.abs(middle.z) < 0.2, "the action sits mid-way through the map's depth");
  // Nearer the lamp is nearer in the map, and straight up the beam stays put.
  const raised = clip(centre.clone().addScaledVector(key, 1));
  assert.ok(raised.z < middle.z - 0.1 && Math.abs(raised.x) < 1e-9 && Math.abs(raised.y) < 1e-9);
  // The square covers `reach` metres either side, across the beam.
  const across = new Vector3().crossVectors(key, new Vector3(0, 1, 0)).normalize();
  const edge = clip(centre.clone().addScaledVector(across, reach));
  assert.ok(Math.abs(Math.hypot(edge.x, edge.y) - 1) < 1e-9);
  // Both wrestlers of a hold fit, at half a centimetre a texel or finer.
  assert.ok(reach >= 2.2 && (2 * reach) / texels < 0.0055);
  // Skin, boots, gear and the championship belts share one lookup at the map's size.
  assert.ok(keyLight.includes(`q.xy*${texels}.`));
  for (const file of ["ringside-model", "ringside-belt"])
    assert.ok(fs.readFileSync(`ui/js/${file}.mjs`, "utf8").includes("${keyLight}"), file);
});

test("every part of a wrestler casts a shadow and the skin, boots and gear receive one", async (t) => {
  const { TextureLoader, Matrix4, DepthTexture } = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  const { castLayer } = await import("../../ui/js/ringside-keylight.mjs");
  t.mock.method(TextureLoader.prototype, "loadAsync", async () => null);
  t.mock.method(globalThis, "fetch", async (file) => new Response(fs.readFileSync("ui/" + file)));
  const look = {
    frame: "female",
    hair: "Short",
    build: "Lean",
    skin: "#bd714a",
    gear: "#00afbf",
    attire: "Sash",
  };
  const actor = await wrestler({ uid: "RM002", look });
  const parts = actor.body.children;
  for (const part of parts) {
    const { cast, lit } = part.userData;
    assert.equal(part.material, lit);
    assert.ok(part.layers.isEnabled(castLayer) && part.layers.isEnabled(0));
    // The silhouette uses the same skeleton, expression and gear as the picture.
    assert.equal(cast.uniforms, lit.uniforms);
    assert.equal(cast.vertexShader, lit.vertexShader);
    assert.deepEqual(cast.defines, lit.defines);
    assert.doesNotMatch(cast.fragmentShader, /shadowMap/);
  }
  const receivers = parts.filter(({ material }) =>
    ["BODY", "BOOTS", "GEAR"].some((name) => material.defines[name]),
  );
  // Skin, boots, the cloth worn over the skin, and the sash.
  assert.equal(receivers.length, 4);
  const shadow = { map: new DepthTexture(4, 4), matrix: new Matrix4().makeTranslation(1, 2, 3) };
  actor.light(1, 0.4, shadow);
  for (const { material } of receivers) {
    assert.equal(material.uniforms.shadowMap.value, shadow.map);
    assert.deepEqual(material.uniforms.toLight.value.toArray(), shadow.matrix.toArray());
    assert.ok(material.uniforms.stage.value.z > 0.5 && material.uniforms.stage.value.z < 1);
  }
  // The low-resolution path and the Studio pass no map.
  actor.light(0, 0.4);
  for (const { material } of receivers) {
    assert.equal(material.uniforms.shadowMap.value, null);
    assert.equal(material.uniforms.stage.value.z, 0);
  }
  actor.dispose();
});

test("the stands turn to a colour without ever getting brighter", async () => {
  const { houseColour, houseLevel, standsLight } = await load();
  const { looks } = await import("../../ui/js/ringside-rooms.mjs");
  const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const tints = [
    [1, 0.1, 0.1],
    [0.1, 0.25, 1],
    [0.2, 1, 0.3],
    [1, 0.8, 0.2],
    [0.05, 0.05, 1],
    [1, 1, 1],
  ];
  for (const [tier, { beam }] of Object.entries(looks)) {
    const rest = houseColour(beam);
    assert.ok(Math.abs(light(rest) - houseLevel.rest) < 1e-9, tier + " rests at one level");
    // The room's own lamps show in it: warm rooms are warm and cool ones cool.
    assert.equal(Math.sign(rest[0] - rest[2]), Math.sign(beam[0] - beam[2]), tier);
    assert.deepEqual(houseColour(beam, null, 1), rest);
    assert.deepEqual(houseColour(beam, tints[0], 0), rest);
    for (const tint of tints) {
      let last = rest;
      for (let w = 0; w <= 1.0001; w += 0.02) {
        const now = houseColour(beam, tint, w);
        assert.ok(now.every((c) => Number.isFinite(c) && c > 0));
        assert.ok(light(now) <= light(last) + 1e-9, `${tier} brightens towards ${tint}`);
        assert.ok(
          now.every((c, i) => Math.abs(c - last[i]) < 0.06),
          "eases",
        );
        last = now;
      }
      assert.ok(Math.abs(light(last) - houseLevel.tint) < 1e-6);
      const strong = tint.indexOf(Math.max(...tint));
      assert.equal(last.indexOf(Math.max(...last)), strong, "keeps the hue");
    }
  }
  // No cue, or a wash without a colour, leaves the room's own light.
  const beam = looks.arena.beam;
  for (const cue of [undefined, null, { colour: null, wash: 1 }, { colour: tints[0], wash: 0 }])
    assert.deepEqual(standsLight(beam, cue, 4), { colour: houseColour(beam), cover: 0.2, drift: 4 });
  assert.ok(
    standsLight(beam, { colour: tints[0], wash: 1 }).cover < 0.7,
    "clothes keep some of their colour",
  );
  assert.equal(standsLight(beam, null).drift, 0);
});

test("the pools on the stands are soft and drift slowly", async () => {
  const { poolLight, pools } = await load();
  const top = pools.high * (1 + pools.glow);
  for (let a = 0; a < 6.3; a += 0.11)
    for (let r = 7; r < 36; r += 1.3) {
      const x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      const here = poolLight(x, z, 5);
      assert.ok(here >= pools.low - 1e-9 && here <= top + 1e-9, "from dim to bright, never black");
      // No hard edge: half a metre along or across a row changes little.
      assert.ok(Math.abs(poolLight(x + 0.5, z, 5) - here) < 0.23);
      assert.ok(Math.abs(poolLight(x, z + 0.5, 5) - here) < 0.23);
      // A thirtieth of a second changes next to nothing.
      assert.ok(Math.abs(poolLight(x, z, 5 + 1 / 30) - here) < 0.012);
      assert.equal(poolLight(x, z), poolLight(x, z, 0));
    }
  // The seam behind the ring, where the angle wraps, does not show.
  assert.ok(Math.abs(poolLight(1e-6, -20, 7) - poolLight(-1e-6, -20, 7)) < 1e-4);
  // The screens light the seats beside the stage more than those opposite.
  const mean = (z) => {
    let sum = 0;
    for (let t = 0; t < 200; t++) sum += poolLight(11, z, t) / 200;
    return sum;
  };
  assert.ok(mean(-12) > 1.15 * mean(12));
});

test("the display pass takes its lighting plan from the shared constants", async () => {
  const { show } = await load();
  const source = fs.readFileSync("ui/js/ringside-focus.mjs", "utf8");
  assert.match(source, /stage: \{ value: new T\.Vector3\(show\.pool, show\.spill, house\) \}/);
  // A building sets its own house level. Without one it is the shared constant.
  assert.match(source, /const \{ house = show\.house, uplight = 0 \} = look;/);
  const arena = fs.readFileSync("ui/js/ringside-arena.mjs", "utf8");
  assert.match(arena, /broadcastFocus\(renderer, scene, house\.room\)/);
  // The same fall-off as houseLight(), per pixel.
  assert.match(source, /vec2 floorAt=\(toHall\*vec4\(at,1\.\)\)\.xz;/);
  assert.match(source, /1\.-smoothstep\(stage\.x,stage\.y,length\(floorAt\)\)/);
  // The same pools as poolLight(), and the arena's cue decides their colour.
  assert.match(
    source,
    /one=\.5\+\.5\*cos\(5\.\*a\+\.31\*r\+\.23\*drift\),two=\.5\+\.5\*cos\(7\.\*a-\.24\*r-\.17\*drift\)/,
  );
  assert.match(source, /\*house\.rgb\*stage\.z\*poolLight\(floorAt\)/);
  assert.match(arena, /standsLight\([\w.]+\.look\.beam, cue, allowShake \? clock : 0, [\w.]+\.look\.wash\)/);
  assert.match(source, /1\.-smoothstep\(\.5\*spot\.z,1\.7\*spot\.z,length\(at\.xz-spot\.xy\)\)/);
  // No clock, frame counter or random source: a paused frame is stable.
  assert.doesNotMatch(source, /Math\.random|performance\.now|Date\.now|uniform float time/);
  assert.ok(show.pool < show.spill);
});
