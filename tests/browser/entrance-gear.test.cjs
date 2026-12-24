// What wrestlers wear to the ring, the light behind them and the camera that
// follows them. Real bodies and real walking poses, without a canvas.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const window = {};
require("node:vm").runInNewContext(readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;

const clamp = (n) => Math.min(1, Math.max(0, n));
const smooth = (n, a, b) => clamp((n - a) / (b - a)) ** 2 * (3 - 2 * clamp((n - a) / (b - a)));
const roster = Array.from({ length: 120 }, (_, i) => "RM" + String(i + 1).padStart(3, "0"));
const styles = ["Powerhouse", "Brawler", "High Flyer", "Striker", "Showman", "Technician"];

async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  const jacket = await import("../../ui/js/ringside-jacket.mjs");
  const { rigJoint } = await import("../../ui/js/ringside-flesh.mjs");
  const { entrance } = await import("../../ui/js/ringside-pose.mjs");
  t.mock.method(T.TextureLoader.prototype, "loadAsync", async () => new T.Texture());
  t.mock.method(globalThis, "fetch", async (file) => new Response(readFileSync("ui/" + file)));
  const dress = (frame, wear = "Trunks", build = "Athletic") =>
    wrestler({
      uid: "RM001",
      look: { frame, wear, build, hair: "Short", skin: "#bd714a", gear: "#00afbf" },
    });
  return { T, dress, entrance, rigJoint, ...jacket };
}
// The first entrance of a real match, from the pose to the foot of the ramp.
function walk() {
  const teams = ["one", "two"].map((uid) => [{ uid, name: uid, look: { style: "Showman" }, fatigue: 10 }]);
  const run = M.program({ teams, minutes: 3, move: "power", winner: 0, finish: "Pin" }, true);
  const start = 1.5;
  const { beat } = run.at(start + 3);
  assert.equal(beat.walk, 0);
  assert.equal(beat.length, 7);
  return { at: (s) => run.at(start + s), gait: beat.gait };
}
// Points of a skinned mesh under the current pose.
function skinned(T, geometry, palette, shift) {
  const { position, normal, joints, weights } = geometry.attributes;
  const v = new T.Vector3(),
    out = [];
  for (let i = 0; i < position.count; i++) {
    const p = new T.Vector3();
    v.fromBufferAttribute(position, i);
    if (shift) v.addScaledVector(new T.Vector3().fromBufferAttribute(normal, i), shift(v));
    for (let j = 0; j < 4; j++) {
      const w = weights.getComponent(i, j);
      if (w) p.addScaledVector(v.clone().applyMatrix4(palette[joints.getComponent(i, j)]), w);
    }
    out.push(p);
  }
  return out;
}

test("everybody has their own walkout clothes, wall and camera, worked out afresh and never stored", async (t) => {
  const { walkoutWear, cuts, fabrics } = await setup(t);
  const { designFor, designs, entranceShotFor, entranceShots, stageCue } =
    await import("../../ui/js/ringside-stagefx.mjs");
  const seen = new Set(),
    walls = new Map(),
    shots = new Map();
  let bare = 0;
  roster.forEach((uid, i) => {
    const member = Object.freeze({
      uid,
      look: Object.freeze({ style: styles[i % styles.length], gear: "#8d1d2c", accent: "#d4af37" }),
    });
    const wear = walkoutWear(member);
    assert.deepEqual(walkoutWear(structuredClone(member)), wear, uid);
    walls.set(designFor(member), (walls.get(designFor(member)) ?? 0) + 1);
    shots.set(entranceShotFor(member), (shots.get(entranceShotFor(member)) ?? 0) + 1);
    if (!wear) return void bare++;
    assert.ok(Object.hasOwn(cuts, wear.cut) && fabrics.includes(wear.fabric));
    for (const c of [wear.colour, wear.trim, wear.lining]) assert.match(c, /^#[0-9a-f]{6}$/i);
    seen.add(wear.cut);
  });
  assert.deepEqual([...seen].sort(), Object.keys(cuts).sort(), "every cut is worn by somebody");
  assert.ok(bare > 4 && bare < 36, bare + " walk out in their ring gear");
  assert.deepEqual([...walls.keys()].sort(), [...designs].sort());
  assert.deepEqual([...shots.keys()].sort(), Object.keys(entranceShots).sort());
  for (const count of [...walls.values(), ...shots.values()]) assert.ok(count >= 8, "nothing is rare");
  assert.equal(walkoutWear({ uid: "RM001", look: { official: true, style: "Showman" } }), null);
  assert.equal(walkoutWear(null), null);
  // The wall belongs to whoever is walking, then to the winner.
  const teams = [[{ uid: "RM001", look: {} }], [{ uid: "RM016", look: {} }]];
  const m = { teams, winner: 1 };
  for (const side of [0, 1]) {
    const cue = stageCue(m, { u: 0.4, beat: { walk: side, length: 7 } }, 5, {});
    assert.equal(cue.design, designFor(teams[side][0]));
  }
  assert.equal(stageCue(m, {}, 24, {}).design, designFor(teams[1][0]));
  assert.equal(stageCue(m, {}, 10, {}).design, null);
});

test("jackets fit over both bodies with the front open, and leave room for a belt", async (t) => {
  const { T, dress, pattern, cuts, rigJoint } = await setup(t);
  for (const frame of ["male", "female"]) {
    const { body, drawn } = await dress(frame);
    const skin = body.children[0].geometry;
    const { position, normal } = skin.attributes;
    // The skin, sorted into boxes so the nearest point is quick to find.
    const size = 0.04,
      boxes = new Map();
    const key = (x, y, z) => [x, y, z].map((n) => Math.floor(n / size)).join();
    for (let i = 0; i < position.count; i++) {
      const k = key(position.getX(i), position.getY(i), position.getZ(i));
      if (!boxes.has(k)) boxes.set(k, []);
      boxes.get(k).push(i);
    }
    const p = new T.Vector3(),
      q = new T.Vector3(),
      n = new T.Vector3();
    for (const cut of Object.keys(cuts)) {
      const worn = pattern(skin, drawn.joints, cut, frame === "female");
      assert.equal(pattern(skin, drawn.joints, cut, frame === "female"), worn, "cut once and shared");
      const { position: cloth, joints, weights, tag } = worn.geometry.attributes;
      let under = 0;
      for (let i = 0; i < cloth.count; i++) {
        assert.ok(Number.isFinite(cloth.getX(i) + cloth.getY(i) + cloth.getZ(i)));
        let total = 0;
        for (let j = 0; j < 4; j++) {
          total += weights.getComponent(i, j);
          if (weights.getComponent(i, j) > 0)
            assert.ok(rigJoint(joints.getComponent(i, j)) < 17, "no cloth on the fingers");
        }
        assert.ok(Math.abs(total - 1) < 1e-4);
        if (tag.getW(i) > 0) continue;
        p.fromBufferAttribute(cloth, i);
        let least = Infinity,
          near = -1;
        for (let x = -1; x < 2; x++)
          for (let y = -1; y < 2; y++)
            for (let z = -1; z < 2; z++)
              for (const j of boxes.get(key(p.x + x * size, p.y + y * size, p.z + z * size)) ?? []) {
                const d = q.fromBufferAttribute(position, j).distanceToSquared(p);
                if (d < least) [least, near] = [d, j];
              }
        if (near < 0) continue;
        q.fromBufferAttribute(position, near);
        n.fromBufferAttribute(normal, near);
        const gap = p.sub(q).dot(n);
        assert.ok(gap > -0.004, `${frame} ${cut} is ${(-gap * 1000).toFixed(1)} mm under the skin`);
        if (gap < 0.002) under++;
      }
      assert.ok(under < cloth.count * 0.01, `${frame} ${cut} touches the skin at ${under} points`);
      // Nothing crosses the chest and stomach, where the front hangs open.
      for (let i = 0; i < cloth.count; i++)
        if (cloth.getZ(i) > 0.05 && cloth.getY(i) < 0.45)
          assert.ok(Math.abs(cloth.getX(i)) > 0.035, `${frame} ${cut} is closed at the front`);
      // The champion's is wider at the waist and no different at the shoulders.
      const wide = pattern(skin, drawn.joints, cut, frame === "female", true).geometry.attributes.position;
      assert.equal(wide.count, cloth.count);
      for (let i = 0; i < cloth.count; i++) {
        const out =
          Math.hypot(wide.getX(i), wide.getZ(i) - 0.03) - Math.hypot(cloth.getX(i), cloth.getZ(i) - 0.03);
        if (tag.getY(i) > 0.01 || tag.getW(i) > 0) continue;
        if (cloth.getY(i) < 0.15) assert.ok(out > 0.015, `${frame} ${cut} has no room for a belt`);
        if (cloth.getY(i) > 0.42) assert.ok(Math.abs(out) < 0.004);
      }
    }
  }
});

test("a jacket goes on over the ring gear of every build", async (t) => {
  const { T, dress, pattern, cuts } = await setup(t);
  const [p, out, facing, edge, hit] = Array.from({ length: 5 }, () => new T.Vector3());
  const ray = new T.Ray(),
    corners = [0, 1, 2].map(() => new T.Vector3());
  const size = 0.04;
  // Points of the ring gear with the jacket somewhere underneath them, and how many
  // places they are in: along a seam several points share one.
  function through(gear, jacket) {
    const { index } = jacket.geometry,
      { position: at } = jacket.geometry.attributes,
      boxes = new Map();
    for (let k = 0; k < index.count; k += 3) {
      corners.forEach((c, i) => c.fromBufferAttribute(at, index.getX(k + i)));
      const span = ["x", "y", "z"].map((a) => {
        const n = corners.map((c) => c[a]);
        return [Math.min(...n), Math.max(...n)].map((v) => Math.floor(v / size));
      });
      for (let x = span[0][0]; x <= span[0][1]; x++)
        for (let y = span[1][0]; y <= span[1][1]; y++)
          for (let z = span[2][0]; z <= span[2][1]; z++) {
            const key = [x, y, z].join();
            if (!boxes.has(key)) boxes.set(key, []);
            boxes.get(key).push(k);
          }
    }
    // Whether there is jacket within reach from a point, facing the same way.
    const meets = (way, reach) => {
      ray.set(p, way);
      const near = new Set();
      for (const step of [0, reach / 2, reach])
        for (const k of boxes.get(
          p
            .toArray()
            .map((v, a) => Math.floor((v + step * way.getComponent(a)) / size))
            .join(),
        ) ?? [])
          near.add(k);
      return [...near].some((k) => {
        corners.forEach((c, n) => c.fromBufferAttribute(at, index.getX(k + n)));
        if (!ray.intersectTriangle(...corners, false, hit) || hit.distanceTo(p) > reach) return false;
        // Not the far side of an arm.
        facing.subVectors(corners[1], corners[0]).cross(edge.subVectors(corners[2], corners[0])).normalize();
        return facing.dot(out) > 0.5;
      });
    };
    const { position: cloth, normal, cloth: tag } = gear.geometry.attributes;
    let count = 0;
    const places = [];
    for (let i = 0; i < cloth.count; i++) {
      if (tag.getY(i) < 0.004) continue; // The hem turns in to the skin.
      p.fromBufferAttribute(cloth, i);
      out.fromBufferAttribute(normal, i);
      // A hood folds back inside, but the jacket is over that again.
      if (!meets(out.clone().negate(), 0.02) || meets(out, 0.06)) continue;
      count++;
      if (places.every((q) => q.distanceTo(p) > 0.01)) places.push(p.clone());
    }
    return { count, places: places.length };
  }
  const patterns = new Set();
  let before = 0;
  for (const [frame, wears] of [
    ["male", ["Singlet", "Trunks"]],
    ["female", ["Singlet", "Top and tights"]],
  ])
    for (const build of ["Lean", "Athletic", "Heavy"])
      for (const wear of wears) {
        const { body, drawn } = await dress(frame, wear, build);
        const skin = body.children[0].geometry,
          gear = body.children.find((part) => part.userData.fit);
        for (const cut of Object.keys(cuts)) {
          const make = () => pattern(skin, drawn.joints, cut, frame === "female", false, gear);
          const jacket = make(),
            label = [frame, build, wear, cut].join(" ");
          assert.equal(make(), jacket, "cut once and shared");
          assert.ok(!patterns.has(jacket), label + " is somebody else's size");
          patterns.add(jacket);
          // Up to three places lie in the fold where a hood is sewn to the collar,
          // under the hood itself. A jacket cut for bare skin has over a thousand.
          const showing = through(gear, jacket).places;
          assert.ok(showing < 4, label + " has the ring gear showing through it: " + showing);
          // What this looks for: the same jacket cut for bare skin.
          if (wear === "Singlet" && cut === "biker")
            before += through(gear, pattern(skin, drawn.joints, cut, frame === "female")).count;
        }
      }
  assert.ok(before > 1000, "only " + before);
});

test("the loose cloth clears the legs at every step, does not stretch and depends only on the clock", async (t) => {
  const { T, dress, entrance, wearJacket, cuts, rigJoint } = await setup(t);
  const { walkPosition } = await import("../../ui/js/ringside-footwork.mjs");
  const { at, gait } = walk();
  const speed = (s) => (walkPosition(s - gait.start + 0.05) - walkPosition(s - gait.start - 0.05)) / 0.1;
  for (const [frame, ringWear] of [
    ["male", "Trunks"],
    ["male", "Shorts"],
    ["female", "Tights"],
  ]) {
    const actor = await dress(frame, ringWear);
    const palette = actor.drawn.matrices;
    const skin = actor.body.children[0].geometry;
    // Loose shorts stand away from the thigh, as in the shader that draws them.
    const shift = (v) =>
      ringWear === "Shorts" && v.y < 0.07 && v.y > -0.258 && Math.abs(v.x) < 0.3
        ? 0.002 + 0.017 * clamp((0.05 - v.y) / 0.31) * smooth(Math.abs(v.x), 0.03, 0.12)
        : 0;
    const legs = [];
    for (let i = 0; i < skin.attributes.position.count; i++) {
      let share = 0;
      for (let j = 0; j < 4; j++) {
        const bone = rigJoint(skin.attributes.joints.getComponent(i, j));
        if ([8, 9, 14, 15].includes(bone)) share += skin.attributes.weights.getComponent(i, j);
      }
      if (share > 0.9) legs.push(i);
    }
    assert.ok(legs.length > 300);
    for (const cut of ["coat", "hood", "robe", "vest"]) {
      const worn = wearJacket(actor, {
        cut,
        fabric: "satin",
        colour: "#8d1d2c",
        trim: "#d4af37",
        lining: "#222222",
      });
      const loose = actor.body.children.at(-1).geometry;
      const { position, tag } = loose.attributes;
      const columns = Array.from({ length: position.count }, (_, i) => tag.getZ(i)).filter(
        (d) => d === 0,
      ).length;
      const rows = position.count / columns;
      assert.equal(rows % 1, 0);
      const step = cuts[cut].skirt / (rows - 1);
      const frames = new Map();
      const pose = (s, flow = 1) => {
        actor.update(entrance(at(s), 0, actor.body.scale), 0, s);
        worn.update(s, speed(s), flow);
      };
      for (let s = 0.6; s < 6.7; s += 0.43) {
        pose(s);
        frames.set(s, position.array.slice());
        const cloth = Array.from({ length: position.count }, (_, i) =>
          new T.Vector3().fromBufferAttribute(position, i),
        );
        for (let i = columns; i < cloth.length; i++) {
          const over = cloth[i].distanceTo(cloth[i - columns]) - step;
          // Only the seam at the hips gives, where a thigh pushes at it.
          const give = i < 2 * columns ? 0.03 : 0.0005;
          assert.ok(over < give, `${cut} stretched ${(over * 1000).toFixed(1)} mm at ${s.toFixed(2)}`);
        }
        const hem = Math.min(...cloth.map((p) => p.y));
        const middle = actor.joint(0).clone();
        middle.z += 0.03;
        const points = skinned(T, skin, palette, shift);
        let through = 0,
          tested = 0;
        const ray = new T.Ray(),
          hit = new T.Vector3(),
          index = loose.index.array;
        for (let k = 0; k < legs.length; k += 5) {
          const p = points[legs[k]];
          if (p.y < hem + 0.02 || p.y > middle.y - 0.06) continue;
          tested++;
          // Cloth between the middle of the body and the skin has a leg through it.
          const reach = Math.hypot(p.x - middle.x, p.z - middle.z);
          ray.origin.set(middle.x, p.y, middle.z);
          ray.direction.set((p.x - middle.x) / reach, 0, (p.z - middle.z) / reach);
          for (let f = 0; f < index.length; f += 3) {
            const [a, b, c] = [cloth[index[f]], cloth[index[f + 1]], cloth[index[f + 2]]];
            if (Math.max(a.y, b.y, c.y) < p.y || Math.min(a.y, b.y, c.y) > p.y) continue;
            if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(ray.origin) < reach - 0.005) {
              through++;
              break;
            }
          }
        }
        assert.ok(
          through <= tested * 0.01,
          `${frame} ${ringWear}: ${through} of ${tested} points of leg through the ${cut} at ${s.toFixed(2)}`,
        );
      }
      // Seeking backwards finds the same folds.
      for (const [s, seen] of [...frames].reverse()) {
        pose(s);
        assert.deepEqual(position.array.slice(), seen, cut + " depends on an earlier frame");
      }
      // Reduced motion: standing still, the cloth is still.
      actor.update(entrance(at(1), 0, actor.body.scale), 0, 1);
      worn.update(1, 0, 0);
      const still = position.array.slice();
      worn.update(4, 0, 0);
      assert.deepEqual(position.array.slice(), still);
      worn.update(4, 0, 1);
      assert.notDeepEqual(position.array.slice(), still);
      worn.show(false);
      assert.ok(actor.body.children.slice(-2).every((mesh) => !mesh.visible));
      worn.dispose();
      actor.body.remove(...actor.body.children.slice(-2));
    }
  }
});

test("clothes are lit and cast shadows with their wearer, and are skipped for sculpted bodies", async (t) => {
  const { dress, wearJacket, walkoutWear } = await setup(t);
  const { castLayer } = await import("../../ui/js/ringside-keylight.mjs");
  const actor = await dress("male");
  const wear = walkoutWear({ uid: "RM027", look: { style: "Showman", gear: "#8d1d2c" } });
  const before = actor.body.children.length;
  wearJacket(actor, wear);
  const parts = actor.body.children.slice(before);
  assert.equal(parts.length, 2);
  const { uniforms } = actor.body.children[0].material;
  for (const part of parts) {
    assert.ok(part.userData.lit && part.userData.cast && part.layers.isEnabled(castLayer));
    for (const name of ["stage", "gel", "shadowMap", "toLight"])
      assert.equal(part.material.uniforms[name], uniforms[name], name + " is the wearer's own");
  }
  assert.deepEqual(uniforms.gel.value.toArray(), [0, 0, 0, 0], "no stage light until somebody walks out");
  actor.tint([1, 0.2, 0.1], 0.5, 0.4);
  assert.deepEqual(
    uniforms.gel.value.toArray().map((n) => +n.toFixed(3)),
    [0.4, 0.08, 0.04, 0.5],
  );
  actor.tint(null, 1);
  assert.deepEqual(uniforms.gel.value.toArray(), [0, 0, 0, 0]);
  assert.equal(wearJacket(actor, null), null);
  actor.body.children[0].material.defines.SCULPT = 1;
  assert.equal(wearJacket(actor, wear), null);
});

test("each entrance camera keeps the wrestler in the picture, moves smoothly and stops short of the ropes", async (t) => {
  const { T, entrance } = await setup(t);
  const { entranceCamera, entranceShots, openingShot } = await import("../../ui/js/ringside-stagefx.mjs");
  const { rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  const { at } = walk();
  const camera = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66);
  const opening = new Set();
  for (const shot of Object.keys(entranceShots))
    for (const side of [0, 1])
      for (const pair of [false, true])
        for (const motion of [true, false]) {
          const label = `${shot} ${side} ${pair ? "pair" : "single"} ${motion ? "" : "reduced"}`;
          let last;
          for (let s = openingShot; s < 6.95; s += 1 / 30) {
            const { z } = entrance(at(s), 0);
            const ground = rampHeight(z);
            const { from, aim } = entranceCamera(s, side, z, ground, { shot, pair, motion });
            assert.ok(from[2] <= -3.55, label + " runs into the ring");
            assert.ok(Math.abs(from[0]) < 2.01, label + " is over the barrier");
            assert.ok(from[1] - rampHeight(from[2]) > 0.35, label + " is in the ramp");
            if (last) {
              const moved = Math.hypot(...from.map((n, k) => n - last[k]));
              assert.ok(moved < 0.13, `${label} jumps ${moved.toFixed(2)} m at ${s.toFixed(2)}`);
            }
            last = from;
            camera.position.set(...from);
            camera.lookAt(...aim);
            camera.updateMatrixWorld();
            for (const x of pair ? [-0.578, 0.578] : [0]) {
              const head = new T.Vector3(x, ground + 1.92, z).project(camera),
                waist = new T.Vector3(x, ground + 1, z).project(camera);
              assert.ok(
                head.y < 0.97 && Math.abs(head.x) < 0.9,
                `${label} cuts off the head at ${s.toFixed(2)}`,
              );
              // The name strip starts two thirds of the way down.
              assert.ok(waist.y > -0.5, `${label} hides the waist at ${s.toFixed(2)}`);
              if (s < 2.1)
                assert.ok(head.y - waist.y > (pair ? 0.45 : 0.55), label + " is too far from the pose");
            }
          }
          if (motion && !side && !pair) {
            const { from } = entranceCamera(openingShot, side, -16.01, rampHeight(-16.01), { shot });
            opening.add(from.map((n) => n.toFixed(1)).join());
          }
        }
  assert.equal(opening.size, Object.keys(entranceShots).length, "four different ways to meet the pose");
  // Without motion the framing never changes while they pose.
  const rest = [1.6, 1.9].map((s) => entranceCamera(s, 0, -16.01, 0.29, { shot: "round", motion: false }));
  assert.deepEqual(rest[0], rest[1]);
});

test("the doorway rests in the show's colour, takes each wrestler's and comes back the same", async (t) => {
  const { T } = await setup(t);
  const { portal, resting } = await import("../../ui/js/ringside-portal.mjs");
  const { looks } = await import("../../ui/js/ringside-rooms.mjs");
  const { cloths } = await import("../../ui/js/ringside-stageset.mjs");
  const { designs } = await import("../../ui/js/ringside-stagefx.mjs");
  const names = {};
  for (const [tier, look] of Object.entries(looks)) {
    const scene = new T.Scene();
    const light = portal(scene, look, cloths[look.cloth], "#d4af37");
    const [door] = scene.children;
    names[tier] = door.name;
    assert.ok(door.position.z < -17.5 && scene.children.length === 4);
    const { uniforms } = door.material;
    const read = () =>
      Object.fromEntries(
        ["tint", "wash", "own", "time", "design"].map((k) => [
          k,
          structuredClone({ ...uniforms }[k].value?.toArray?.() ?? uniforms[k].value),
        ]),
      );
    light(3, null, 0, null);
    const quiet = read();
    assert.equal(quiet.wash, resting);
    assert.equal(quiet.own, 0, "no design between entrances");
    light(3, [0.1, 0.2, 1], 1, "smoke");
    const lit = read();
    assert.deepEqual([lit.wash, lit.own, lit.design], [1, 1, designs.indexOf("smoke")]);
    assert.deepEqual(
      lit.tint.map((n) => +n.toFixed(3)),
      [0.1, 0.2, 1],
    );
    light(3, null, 0, null);
    assert.deepEqual({ ...read(), design: 0 }, { ...quiet, design: 0 });
  }
  assert.deepEqual(
    Object.keys(names).filter((tier) => /wall/.test(names[tier])),
    ["fieldhouse", "arena", "stadium"],
  );
});
