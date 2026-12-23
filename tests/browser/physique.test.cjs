// The bodies the wrestlers wear in the ring: shipped mesh, shaped per build.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

const asset = (name) => readFileSync(resolve(__dirname, "../../assets/ringside", name));
const frames = ["male", "female"],
  builds = ["Lean", "Athletic", "Heavy"];

async function bodies() {
  const P = await import("../../ui/js/ringside-physique.mjs");
  const packed = {},
    pivots = {},
    shaped = {};
  for (const frame of frames) {
    packed[frame] = P.unpack(asset(frame + ".bin"));
    pivots[frame] = JSON.parse(asset(frame + ".json"));
    shaped[frame] = {};
    for (const build of builds)
      shaped[frame][build] = P.physique(packed[frame], pivots[frame], frame === "female", build);
  }
  return { P, packed, pivots, shaped };
}
// Width and depth of the figure as it is drawn, over the points the packed
// body has in a band of height. The arms are left out.
function band({ position }, rest, wide, from, to, most = 0.2) {
  let x = 0,
    front = -1,
    back = 1;
  for (let i = 0; i < rest.length; i += 3) {
    if (rest[i + 1] < from || rest[i + 1] > to || Math.abs(rest[i]) > most) continue;
    x = Math.max(x, Math.abs(position[i]) * wide);
    front = Math.max(front, position[i + 2]);
    back = Math.min(back, position[i + 2]);
  }
  return { wide: 2 * x, deep: front - back, front, back };
}

test("three builds are three bodies, not one stretched sideways", async () => {
  const { P, packed, pivots, shaped } = await bodies();
  for (const frame of frames) {
    const rest = packed[frame].position,
      crown = pivots[frame][4][1];
    const at = (build, ...range) => band(shaped[frame][build], rest, P.girth[build], ...range);
    const [lean, athletic, heavy] = builds.map((build) => at(build, 0.05, 0.2));
    assert.ok(heavy.deep > 1.18 * athletic.deep && heavy.deep > 1.28 * lean.deep, frame + " waist depth");
    assert.ok(heavy.wide > 1.2 * athletic.wide && athletic.wide > 1.08 * lean.wide, frame + " waist width");
    // The skull is the same size on all of them.
    const heads = builds.map((build) => at(build, crown + 0.08, crown + 0.2).wide);
    assert.ok(Math.max(...heads) / Math.min(...heads) < 1.07, frame + " heads " + heads);
    // They lie on the same canvas: a build shows at the front, not under the back.
    for (const build of builds) {
      const { back } = at(build, 0.2, 0.5);
      const flat = band({ position: rest }, rest, 1, 0.2, 0.5).back;
      assert.ok(flat - back < 0.006, frame + " " + build + " back " + 1000 * (flat - back));
    }
  }
});

test("shaping leaves the skin whole: no seam opens and no fold turns inside out", async () => {
  const { packed, shaped } = await bodies();
  for (const frame of frames) {
    const { position, index } = packed[frame];
    const twin = new Map();
    for (const build of builds) {
      const body = shaped[frame][build];
      twin.clear();
      for (let i = 0; i < position.length; i += 3) {
        const key = position.subarray(i, i + 3).join("/"),
          first = twin.get(key);
        if (first == null) twin.set(key, i);
        else
          for (let j = 0; j < 3; j++)
            assert.ok(Math.abs(body.position[i + j] - body.position[first + j]) < 1e-6, "seam " + key);
        assert.ok(Math.abs(Math.hypot(...body.normal.subarray(i, i + 3)) - 1) < 1e-5);
      }
      const facing = (p, k) => {
        const [a, b, c] = [0, 1, 2].map((j) => p.subarray(3 * index[k + j], 3 * index[k + j] + 3));
        const [u, v] = [b, c].map((q) => q.map((n, j) => n - a[j]));
        return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      };
      let turned = 0,
        area = 0;
      for (let k = 0; k < index.length; k += 3) {
        const was = facing(position, k),
          now = facing(body.position, k);
        const size = Math.hypot(...was);
        area += size;
        if (was[0] * now[0] + was[1] * now[1] + was[2] * now[2] < 0) turned += size;
      }
      assert.ok(turned / area < 2e-4, `${frame} ${build} ${((100 * turned) / area).toFixed(3)} % folded`);
    }
  }
});

test("the left of a shaped body is the mirror of its right", async () => {
  const { P, packed, pivots, shaped } = await bodies();
  const other = (j) => (j < 5 || j > 16 ? j : j < 11 ? j + 6 : j - 6);
  for (const frame of frames) {
    const { position, normal, joints, weights, index } = packed[frame];
    const flip = (a) => a.map((n, i) => (i % 3 ? n : -n));
    const turned = P.physique(
      {
        position: flip(position),
        normal: flip(normal),
        // Fingers follow their own hand; only the first joints shape the body.
        joints: joints.map((j) => (j > 16 ? j : other(j))),
        weights,
        index: index.map((_, k) => index[k % 3 === 1 ? k + 1 : k % 3 === 2 ? k - 1 : k]),
      },
      pivots[frame],
      frame === "female",
      "Heavy",
    );
    const body = shaped[frame].Heavy;
    for (let i = 0; i < position.length; i++) {
      const sign = i % 3 ? 1 : -1;
      assert.ok(Math.abs(turned.position[i] - sign * body.position[i]) < 2e-4, frame + " " + i);
    }
  }
});

test("covers and leg hooks allow for the body that was measured", async () => {
  const { P, packed, shaped } = await bodies();
  for (const build of builds) {
    const rest = packed.male.position,
      scale = { x: P.girth[build], y: 1 };
    const front = (p) => band({ position: p }, rest, 1, 0.3, 0.5).front;
    const grown = front(shaped.male[build].position) - front(rest);
    const given = P.chestDepth(scale);
    assert.ok(given - Math.max(0, grown) > -0.004 && given - Math.max(0, grown) < 0.012, build + " " + grown);
  }
  // A woman's frame is known by its height and needs no more room than it had.
  assert.equal(P.chestDepth({ x: P.girth.Heavy, y: 0.93 }), 0);
});

test("only a raised arm lifts the shoulder, and the hand stays on its target", async () => {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { poseRig, stance } = await import("../../ui/js/ringside-pose.mjs");
  const { pivots } = await bodies();
  for (const frame of frames) {
    const joints = pivots[frame].map((p) => new Vector3(...p));
    const at = (hand, elbow, i) => {
      const pose = stance(),
        d = i ? -1 : 1;
      Object.assign(pose, { spine: 0, twist: 0, pitch: 0 });
      pose.hands[i].set(d * hand[0], hand[1], hand[2]);
      pose.elbows[i].set(d * elbow[0], elbow[1], elbow[2]);
      const m = joints.map(() => new Matrix4());
      poseRig(m, joints, pose);
      const s = 5 + 6 * i;
      const chest = joints[s].clone().applyMatrix4(m[2]),
        shoulder = joints[s].clone().applyMatrix4(m[s]);
      return {
        lift: shoulder.y - chest.y,
        wrist: joints[s + 2]
          .clone()
          .applyMatrix4(m[s + 1])
          .distanceTo(pose.hands[i]),
      };
    };
    for (const i of [0, 1]) {
      for (const hand of [
        [0.24, 0.03, 0.05],
        [0.2, 0.42, 0.46],
        [0.2, 0.24, 0.3],
      ]) {
        const { lift, wrist } = at(hand, [0.5, 0.1, 0], i);
        assert.ok(Math.abs(lift) < 1e-3 && wrist < 1e-3, `${frame} ${i} ${hand} ${lift} ${wrist}`);
      }
      const up = at([0.22, 0.97, 0.06], [0.6, 0.8, 0], i);
      assert.ok(up.lift > 0.03 && up.lift < 0.055 && up.wrist < 1e-3, `${frame} ${i} ${up.lift} ${up.wrist}`);
    }
  }
});

test("a boot is one tall shaft that closes on the shin of every build", async () => {
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { boots, soleOutline } = await import("../../ui/js/ringside-boots.mjs");
  const { packed, pivots, shaped } = await bodies();
  const xs = soleOutline.map(([x]) => x),
    zs = soleOutline.map(([, z]) => z);
  const ratio = (Math.max(...zs) - Math.min(...zs)) / (Math.max(...xs) - Math.min(...xs));
  assert.ok(ratio > 2.55 && ratio < 3, "length to width " + ratio);
  for (const frame of frames) {
    const joints = pivots[frame].map((p) => new Vector3(...p));
    const { position } = boots(joints).attributes;
    const ankle = joints[10];
    for (const build of builds) {
      // Shin skin round the height at which the shaft ends, from the ankle.
      const rest = packed[frame].position,
        skin = shaped[frame][build].position;
      let outer = 0,
        inner = 0;
      for (let i = 0; i < rest.length; i += 3) {
        const x = rest[i] - ankle.x;
        if (rest[i] < 0.02 || Math.abs(rest[i + 1] - ankle.y - 0.155) > 0.02) continue;
        outer = Math.max(outer, skin[i] - rest[i] + x);
        inner = Math.min(inner, skin[i] - rest[i] + x);
      }
      let top = 0,
        wide = [0, 0];
      for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i));
      for (let i = 0; i < position.count; i++)
        if (position.getX(i) > 0 && top - position.getY(i) < 0.004)
          for (const k of [0, 1]) wide[k] = (k ? Math.min : Math.max)(wide[k], position.getX(i) - ankle.x);
      assert.ok(wide[0] <= outer + 0.004, `${frame} ${build} outside ${wide[0]} ${outer}`);
      assert.ok(wide[1] >= inner - 0.004, `${frame} ${build} inside ${wide[1]} ${inner}`);
    }
  }
});

test("paint and trim still find the packed point under the shaped skin", async (t) => {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  t.mock.method(T.TextureLoader.prototype, "loadAsync", async () => new T.Texture());
  t.mock.method(globalThis, "fetch", async (url) => {
    return new Response(readFileSync(resolve(__dirname, "../../ui", url)));
  });
  const { packed } = await bodies();
  for (const frame of frames) {
    const seen = {};
    for (const build of ["Lean", "Heavy"]) {
      const actor = await wrestler({
        look: { frame, build, hair: "Shaved", gear: "#226a91", skin: "#984d39" },
      });
      const mesh = actor.body.children[0];
      const { rest, position } = mesh.geometry.attributes;
      // The head also carries the wrestler's own features.
      for (let i = 0; i < packed[frame].position.length; i += 97)
        if (packed[frame].position[i - (i % 3) + 1] < 0.55)
          assert.ok(
            Math.abs(rest.array[i] - packed[frame].position[i]) < 1e-4,
            frame + " " + build + " " + i,
          );
      actor.setDetail(true);
      const close = mesh.geometry.attributes;
      assert.equal(close.rest.count, close.position.count);
      seen[build] = Float32Array.from(position.array);
      actor.dispose();
    }
    assert.ok(seen.Lean.some((n, i) => Math.abs(n - seen.Heavy[i]) > 0.03));
  }
});
