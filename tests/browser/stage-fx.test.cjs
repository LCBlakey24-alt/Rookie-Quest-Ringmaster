const assert = require("node:assert/strict");
const test = require("node:test");

// Entrance and finish stage effects: the pure cue, then the real Three.js
// room driven by it without a GPU. Only 2D texture paint commands and the
// browser's motion preference are replaced.
const fx = () => import("../../ui/js/ringside-stagefx.mjs");

const brick = { look: { style: "Powerhouse", gear: "#8d1d2c", accent: "#e8c260" } };
const kit = { look: { style: "Striker", gear: "#1c6f8f", accent: "#f6f3e3" } };
const match = (winner = 0) => ({ teams: [[brick], [kit]], winner });
const walking = (s, side = 0) => ({ beat: { walk: side, length: 7 }, u: s / 7 });
const close = (a, b, tolerance = 1e-9) => Math.abs(a - b) <= tolerance;

test("pyro suits how each wrestler works", async () => {
  const { pyroFor } = await fx();
  assert.equal(pyroFor("Powerhouse"), "gerbs");
  assert.equal(pyroFor("Brawler"), "gerbs");
  assert.equal(pyroFor("High flyer"), "cascade");
  assert.equal(pyroFor("Luchador"), "cascade");
  assert.equal(pyroFor("Striker"), "comets");
  assert.equal(pyroFor("Technician"), "fountains");
  assert.equal(pyroFor(undefined), "fountains");
});

test("the entrance colour is the gear, else the accent, else the show colour, at full strength", async () => {
  const { entranceColour } = await fx();
  const full = (rgb) => {
    assert.equal(rgb.length, 3);
    for (const c of rgb) assert.ok(c >= 0 && c <= 1);
    assert.ok(close(Math.max(...rgb), 1));
  };
  // Dark red gear keeps its hue, brightened so its strongest channel is 1.
  const red = entranceColour([brick]);
  full(red);
  assert.deepEqual(
    red.map((c) => +c.toFixed(4)),
    [1, 0x1d / 0x8d, 0x2c / 0x8d].map((c) => +c.toFixed(4)),
  );
  // Black gear gives way to a coloured accent.
  const green = entranceColour([{ look: { gear: "#151515", accent: "#2f9e5a" } }]);
  full(green);
  assert.ok(green[1] === 1 && green[0] < 0.5 && green[2] < 0.75);
  // Black and white gear gives way to the show colour.
  const gold = entranceColour([{ look: { gear: "#151515", accent: "#ffffff" } }], "#d4af37");
  assert.deepEqual(gold, entranceColour([{ look: {} }], "#d4af37"));
  full(gold);
  assert.ok(gold[0] === 1 && gold[2] < gold[1]);
  // All grey: the gear's own grey, never a crash.
  full(entranceColour([{ look: { gear: "#333333", accent: "#cccccc" } }], "#777777"));
  full(entranceColour(undefined));
});

test("the entrance has one gentle colour wash; pyro and beams only when motion is allowed", async () => {
  const { stageCue, entranceTiming } = await fx();
  const m = match();
  const cue = (s, motion) => stageCue(m, walking(s), 0, { motion, colour: "#d4af37" });
  assert.equal(cue(0, true).wash, 0);
  assert.equal(cue(entranceTiming.hit, true).wash, 1);
  assert.ok(close(cue(0.8, true).haze, 1));
  assert.ok(close(cue(7, true).haze, 0));
  assert.equal(cue(7, true).wash, 0);
  assert.deepEqual(cue(3, true).colour, cue(3, false).colour);
  assert.equal(cue(3, false).wash, cue(3, true).wash);

  const moving = cue(2.5, true);
  assert.equal(moving.pyro.style, "gerbs");
  assert.ok(close(moving.pyro.time, 2.5 - entranceTiming.pyro));
  assert.equal(
    stageCue({ ...m, teams: [[brick], [kit]] }, walking(2.5, 1), 0, { motion: true }).pyro.style,
    "comets",
  );

  // No flash/impact exposure fields, either setting. A single colour wash
  // eases in, remains steady, then fades out, with no periodic changes.
  let last = 0;
  for (let i = 0; i <= 420; i++) {
    const s = i / 60, normal = cue(s, true), reduced = cue(s, false);
    for (const frame of [normal, reduced]) {
      assert.equal(Object.hasOwn(frame, "strobe"), false);
      assert.equal(Object.hasOwn(frame, "finish"), false);
      assert.ok(frame.wash >= 0 && frame.wash <= 1);
    }
    assert.equal(normal.wash, reduced.wash);
    assert.ok(Math.abs(normal.wash-last)<0.031, "no abrupt wash change");
    assert.ok(s <= entranceTiming.hit ? normal.wash >= last : normal.wash <= last + 1e-12);
    if(s >= entranceTiming.hit && s <= 7-entranceTiming.fade) assert.equal(normal.wash, 1);
    last = normal.wash;
  }

  // The beams come round onto the wrestler as the lights drop.
  assert.equal(cue(entranceTiming.aim[0], true).aim.weight, 0);
  assert.equal(cue(entranceTiming.aim[1], true).aim.weight, 1);
  assert.equal(cue(7, true).aim.weight, 0);
  for (const s of [0, 1.5, 4]) {
    const still = cue(s, false);
    assert.equal(still.pyro, null);
    assert.equal(still.aim, null);
  }

  // A seek lands on the same cue whatever came before.
  const first = cue(1.55, true);
  cue(5, true);
  assert.deepEqual(cue(1.55, true), first);

  // Exchanges and practice leave the stage alone.
  const quiet = { colour: null, wash: 0, haze: 0, pyro: null, aim: null, design: null };
  assert.deepEqual(stageCue(m, { beat: { key: "suplex" }, u: 0.5 }, 0, { motion: true }), quiet);
  assert.deepEqual(stageCue(m, { practice: {} }, 20.25, { motion: true, finishes: [20.25] }), quiet);
});

test("the finish has no slam flash and the hall takes the winner's colour after the bell", async () => {
  const { stageCue, entranceColour, finishTiming } = await fx();
  const finishes = [16.71, 20.25];
  const cue = (t, motion = true, m = match(), at = finishes) =>
    stageCue(m, { t }, t, { motion, finishes: at });
  const steady = cue(0);
  for (const motion of [true,false]) {
    for (const at of finishes) {
      for (let frame = -30; frame <= 30; frame++) {
        assert.deepEqual(cue(at + frame / 60, motion), steady);
      }
    }
  }

  const { bell, wash } = finishTiming;
  assert.equal(cue(bell - 0.01).colour, null);
  assert.deepEqual(cue(bell).colour, entranceColour([brick]));
  assert.equal(cue(bell).wash, 0);
  assert.equal(cue(bell + wash).wash, 1);
  let last = 0;
  for(let i=0; i<=Math.ceil(wash*60);i++){
    const w=cue(bell+i/60).wash;
    assert.ok(w>=last && w-last<0.031); last=w;
  }
  assert.deepEqual(cue(bell + 1, true, match(1)).colour, entranceColour([kit]));
  // No winner, no winner's colour.
  assert.equal(cue(bell + 1, true, match(-1)).colour, null);
  assert.equal(cue(bell + 1, true, match(-1)).wash, 0);
});

async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { venue, beamReach } = await import("../../ui/js/ringside-venue.mjs");
  const ctx = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "createLinearGradient" || key === "createRadialGradient"
          ? () => ({ addColorStop() {} })
          : () => {},
    },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  function build(motion = true, venueTier = "arena") {
    globalThis.window = { RingmasterMotion: { enabled: () => motion } };
    const scene = new T.Scene();
    const house = venue(scene, { name: "North Star", week: 7, colour: "#d4af37", venueTier });
    scene.updateMatrixWorld();
    return { scene, house };
  }
  return { T, build, beamReach };
}

// Everything in a scene. The stage and its effects are a group of their own.
function parts(scene) {
  const list = [];
  scene.traverse((o) => list.push(o));
  return list;
}
const blank = { colour: null, wash: 0, haze: 0, pyro: null, aim: null };
const sample = { beat: { walk: 0, length: 7 }, u: 0.4 };

function sparks(scene) {
  const spray = scene.getObjectByName("Entrance pyro");
  if (!spray.visible) return [];
  const p = spray.geometry.attributes.position.array,
    out = [];
  for (let i = 0; i < p.length; i += 3) if (p[i + 1] > -3) out.push([p[i], p[i + 1], p[i + 2]]);
  return out;
}

test("each pyro style fires where it belongs and burns out", async (t) => {
  const { build } = await setup(t);
  const { scene, house } = build(true);
  const fire = (style, time, colour = null) =>
    house.animate(3, 0.8, sample, { ...blank, colour, wash: colour ? 1 : 0, pyro: { style, time } });
  const screen = scene.getObjectByName("Main screen");
  const gerbs = parts(scene).filter((o) => o.name === "Gerb");
  assert.equal(gerbs.length, 6);
  for (const style of ["gerbs", "cascade", "comets", "fountains"]) {
    fire(style, -0.01);
    assert.equal(sparks(scene).length, 0, style + " before ignition");
    fire(style, 4);
    assert.equal(sparks(scene).length, 0, style + " after it burns out");
    fire(style, 0.9);
    const lit = sparks(scene);
    assert.ok(lit.length > 100, style + " lit");
    assert.equal(
      gerbs.every((g) => g.visible),
      style === "gerbs",
      style + " gerb cores",
    );
    for (const [x, y, z] of lit) {
      assert.ok(y >= 0.29 - 1e-6, style + " above the stage");
      if (style === "gerbs") {
        assert.ok(Math.abs(x) > 0.95 && Math.abs(x) < 4.2 && y < 6.2, "gerbs stand either side of the walker");
        assert.ok(z > -15.6 && z < -14.4, "gerbs at the stage front");
      }
      if (style === "cascade") {
        // From under the portal header, in front of the screen.
        assert.ok(y <= 3.38 + 1e-6 && z > screen.position.z && z < -15.9, "cascade in the portal");
      }
    }
  }
  // Comets take the entrance colour.
  fire("comets", 0.9, [0.1, 0.4, 1]);
  const { tone, position } = scene.getObjectByName("Entrance pyro").geometry.attributes;
  let blue = 0,
    red = 0;
  for (let i = 0; i < tone.count; i++)
    if (position.getY(i) > -3) ((blue += tone.getZ(i)), (red += tone.getX(i)));
  assert.ok(blue > red * 1.3);
});

// The columns used to stand just outside the picture of the pose, and every
// streak was a line one pixel wide that the house lights then dimmed.
test("the close cameras see the sparks, and the house lights leave them bright", async (t) => {
  const { T, build } = await setup(t);
  const { entranceShots, entranceCamera } = await fx();
  const { scene, house } = build(true);
  const camera = new T.PerspectiveCamera(36, 16 / 9, 0.1, 100);
  for (const style of ["gerbs", "cascade", "comets", "fountains"])
    for (const shot of Object.keys(entranceShots)) {
      let most = 0;
      for (let time = 0.4; time < 1.6; time += 0.1) {
        house.animate(3, 0.8, sample, { ...blank, pyro: { style, time } });
        const { from, aim } = entranceCamera(1.28 + time, 0, -14.4, 0.29, { shot });
        camera.position.set(...from);
        camera.lookAt(...aim);
        camera.updateMatrixWorld();
        // Well inside the picture, not a glimpse at its edge.
        const seen = sparks(scene).filter((p) => {
          const q = new T.Vector3(...p).project(camera);
          return Math.abs(q.x) < 0.8 && Math.abs(q.y) < 0.9 && Math.abs(q.z) < 1;
        });
        most = Math.max(most, seen.length);
      }
      if (process.env.VERBOSE) console.log(style, shot, most);
      assert.ok(most > 90, `${style} in the ${shot} shot: ${most} sparks`);
    }
  // Below three quarters the spare alpha marks something that is its own lamp.
  const { material } = scene.getObjectByName("Entrance pyro trails");
  assert.equal(material.blendSrcAlpha, T.ZeroFactor);
  assert.equal(material.blendDstAlpha, T.OneMinusSrcAlphaFactor);
  assert.equal(scene.getObjectByName("Waterfall glow").material.blendDstAlpha, T.OneFactor);
});

test("pyro is local, fades gently, and has no periodic or sudden light spikes", async (t) => {
  const { build } = await setup(t);
  const { scene, house } = build(true);
  const point = parts(scene).find(o=>o.isPointLight);
  assert.ok(point);
  for (const style of ["gerbs", "cascade", "comets", "fountains"]) {
    let prev = 0, peak = 0;
    for (let i=-1; i<=4*60; i++) {
      house.animate(3, .8, sample, { ...blank, pyro:{style,time:i/60} });
      assert.ok(point.intensity>=0 && point.intensity<=4);
      assert.ok(Math.abs(point.intensity-prev)<.26, style+" continuous lighting");
      peak=Math.max(peak,point.intensity); prev=point.intensity;
    }
    assert.equal(point.intensity,0);
    assert.equal(peak,4);
    house.animate(3,.8,sample,{ ...blank, pyro:{style,time:.5}});
    assert.equal(point.intensity,4);
    house.animate(3,.8,sample,{ ...blank, pyro:{style,time:.1}});
    assert.ok(close(point.intensity,.625));
  }
  // Neither venue halo shader nor camera output exposes a flash control.
  const shaders=parts(scene).map(o=>o.material).filter(m=>m?.isShaderMaterial);
  assert.ok(shaders.every(m=>!Object.hasOwn(m.uniforms,"flash")));
});

test("beams near the stage track the wrestler on the ramp and far beams keep sweeping", async (t) => {
  const { T, build, beamReach } = await setup(t);
  // Radians from straight down: steeper than this, a beam lies across the lens.
  const steepest = 1.05;
  const { scene, house } = build(true);
  const pivots = scene.children.filter((o) => o.isGroup && o.children[0]?.geometry?.type === "ConeGeometry");
  assert.ok(pivots.length >= 6);
  const walker = new T.Vector3(0, 1.3, -11);
  const axis = (p) => new T.Vector3(0, -1, 0).applyEuler(p.rotation);
  const pose = () => pivots.map((p) => p.rotation.toArray().slice(0, 3));
  house.animate(3, 0.8, sample, { ...blank, aim: null });
  const sweeping = pose();
  house.animate(3, 0.8, sample, { ...blank, aim: { weight: 1, x: walker.x, y: walker.y, z: walker.z } });
  let tracking = 0;
  pivots.forEach((p, i) => {
    const toward = walker.clone().sub(p.position);
    const reach = Math.hypot(toward.x, toward.z);
    // Every beam falls from above, never flat across the lens.
    assert.ok(axis(p).angleTo(new T.Vector3(0, -1, 0)) <= steepest);
    if (reach < beamReach[0]) {
      tracking++;
      assert.ok(axis(p).angleTo(toward) < 0.12, "a near beam finds the wrestler");
    }
    if (reach > beamReach[1])
      assert.deepEqual(p.rotation.toArray().slice(0, 3), sweeping[i], "a far beam keeps its sweep");
  });
  assert.ok(tracking >= 2);

  // Down the whole entrance path, in every room with moving lights, every
  // beam still falls from above.
  const { rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  for (const tier of ["fieldhouse", "theatre", "arena", "stadium"]) {
    const room = build(true, tier);
    const rig = room.scene.children.filter(
      (o) => o.isGroup && o.children[0]?.geometry?.type === "ConeGeometry",
    );
    assert.ok(rig.length >= 2, tier);
    for (let k = 0; k <= 40; k++) {
      // Down the ramp, then across the floor to the ring steps.
      const along = k / 40;
      const x = along < 0.8 ? 0 : 4.34 * ((along - 0.8) / 0.2),
        z = along < 0.8 ? -14 + 9.2 * (along / 0.8) : -4.8 + 4.25 * ((along - 0.8) / 0.2);
      room.house.animate(k, 0.8, sample, { ...blank, aim: { weight: 1, x, y: rampHeight(z) + 1, z } });
      for (const p of rig)
        assert.ok(
          axis(p).angleTo(new T.Vector3(0, -1, 0)) <= steepest,
          tier + " beam from above at " + z.toFixed(2),
        );
    }
  }
});

test("reduced motion keeps the colours but stills the pyro, haze drift and beams", async (t) => {
  const { build } = await setup(t);
  const { scene, house } = build(false);
  assert.equal(scene.getObjectByName("Entrance pyro"), undefined);
  const pivots = scene.children.filter((o) => o.isGroup && o.children[0]?.geometry?.type === "ConeGeometry");
  const screen = scene.getObjectByName("Main screen");
  const puffs = parts(scene).filter((o) => o.name === "Haze");
  const state = () => ({
    beams: pivots.map((p) => p.rotation.toArray().slice(0, 3)),
    puffs: puffs.map((p) => [p.position.x, p.position.z]),
  });
  house.animate(1, 0.8, sample, { ...blank, haze: 1 });
  const still = state();
  assert.ok(puffs.length > 10 && puffs.every((p) => p.visible));
  house.animate(9, 0.8, sample, { ...blank, haze: 1, aim: { weight: 1, x: 0, y: 1.3, z: -11 } });
  assert.deepEqual(state(), still);
  // The wash still colours the screen and the haze.
  const plain = screen.material.color.clone();
  house.animate(9, 0.8, sample, { ...blank, haze: 1, colour: [1, 0.2, 0.3], wash: 1 });
  assert.ok(screen.material.color.g < plain.g - 0.2);
  const { tint } = puffs[0].material.uniforms;
  assert.ok(tint.value.r > tint.value.b);
  house.animate(9, 0.8, sample, blank);
  assert.ok(puffs.every((p) => !p.visible));
  assert.ok(screen.material.color.equals(plain));
});
