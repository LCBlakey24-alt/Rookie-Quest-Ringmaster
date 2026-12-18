const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const test = require("node:test");

// Load the game's actual packed bodies, weights and sparse face targets.
// Only image uploads and the HTTP transport need replacing for a CPU test.
test("close body meshes preserve a sculpted face, rig weights and UV seams across camera changes", async (t) => {
  const { TextureLoader, Vector3, RepeatWrapping } =
    await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  t.mock.method(TextureLoader.prototype, "loadAsync", async () => null);
  t.mock.method(globalThis, "fetch", async (file) => new Response(await readFile("ui/" + file)));
  let tile, template;
  for (const frame of ["male", "female"]) {
    const look = { frame, hair: "Shaved", build: "Lean", skin: "#bd714a", gear: "#00afbf" };
    const actor = await wrestler({ uid: "RM001", look });
    const mesh = actor.body.children[0];
    const low = mesh.geometry;
    template ??= low;
    assert.deepEqual(low.index.array, template.index.array);
    for (const key of ["uv", "joints", "weights"])
      assert.deepEqual(low.attributes[key].array, template.attributes[key].array, "shared layout must match");
    tile ??= mesh.material.uniforms.surfaceTile.value;
    assert.ok(tile.wrapS === RepeatWrapping && tile.wrapT === RepeatWrapping && tile.generateMipmaps);
    actor.setDetail(true);
    const high = mesh.geometry;
    assert.equal(mesh.material.uniforms.surfaceTile.value, tile);
    assert.equal(high.index.count, low.index.count * 4);
    const { position, uv, joints, weights, normal } = high.attributes;
    const n = low.attributes.position.count;
    assert.equal(position.count, 55784);
    assert.deepEqual(position.array.subarray(0, 3 * n), low.attributes.position.array);
    assert.deepEqual(normal.array.subarray(0, 3 * n), low.attributes.normal.array);
    for (let i = n; i < position.count; i++) {
      let sum = 0;
      for (let j = 4 * i; j < 4 * i + 4; j++) {
        assert.ok(joints.array[j] < actor.rig.joints.length && weights.array[j] >= 0);
        sum += weights.array[j];
      }
      assert.ok(Math.abs(sum - 1) < 1e-6);
    }

    const ids = new Map(),
      seen = new Map();
    const vertex = Array.from({ length: n }, (_, i) => {
      const key = position.array.subarray(3 * i, 3 * i + 3).join("/");
      if (!ids.has(key)) ids.set(key, i);
      return ids.get(key);
    });
    const a = new Vector3(),
      b = new Vector3(),
      p = new Vector3();
    let curved = 0,
      seams = 0;
    for (let i = 0; i < low.index.count; i++) {
      const from = low.index.array[i],
        to = low.index.array[i % 3 === 2 ? i - 2 : i + 1];
      // The central triangle consists of the three edge midpoints.
      const mid = high.index.array[12 * Math.floor(i / 3) + 9 + (i % 3)];
      const key = Math.min(vertex[from], vertex[to]) * n + Math.max(vertex[from], vertex[to]);
      p.fromBufferAttribute(position, mid);
      if (seen.has(key) && mid !== seen.get(key)) {
        seams++;
        const other = seen.get(key);
        assert.equal(p.distanceTo(a.fromBufferAttribute(position, other)), 0, "UV seam opened");
        for (let axis = 0; axis < 4; axis++) {
          assert.equal(joints.array[4 * other + axis], joints.array[4 * mid + axis]);
          assert.equal(weights.array[4 * other + axis], weights.array[4 * mid + axis]);
        }
      }
      seen.set(key, mid);
      for (const axis of ["getX", "getY"])
        assert.ok(Math.abs(uv[axis](mid) - (uv[axis](from) + uv[axis](to)) * 0.5) < 1e-6);
      a.fromBufferAttribute(position, from);
      b.fromBufferAttribute(position, to);
      const offset = p.distanceTo(a.lerp(b, 0.5));
      assert.ok(offset < 0.001501, "unbounded skin displacement");
      if (offset > 0.0001) curved++;
    }
    assert.ok(curved > 10000 && seams > 1000);
    actor.setDetail(false);
    assert.equal(mesh.geometry, low);
    actor.setDetail(true);
    assert.equal(mesh.geometry, high);
    const other = await wrestler({ uid: "RM003", look });
    other.setDetail(true);
    const second = other.body.children[0].geometry;
    assert.equal(high.index.array, second.index.array, "should share topology");
    assert.notDeepEqual(position.array, second.attributes.position.array, "should keep individual faces");
    const disposed = [];
    for (const geometry of [low, high]) geometry.addEventListener("dispose", () => disposed.push(geometry));
    actor.dispose();
    other.dispose();
    assert.equal(disposed.length, 2);
  }
});

test("eyes follow the lids through a hit and replay, across all four skin maps", async (t) => {
  const { TextureLoader } = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  const { stance } = await import("../../ui/js/ringside-pose.mjs");
  t.mock.method(TextureLoader.prototype, "loadAsync", async () => null);
  t.mock.method(globalThis, "fetch", async (file) => new Response(await readFile("ui/" + file)));
  for (const frame of ["male", "female"]) {
    const tones = [];
    for (const skin of ["#774636", "#edb786"]) {
      const look = { frame, hair: "Crest", build: "Athletic", skin, gear: "#ab3446" };
      const actor = await wrestler({ uid: "RM001", look });
      const [body, eyes, brows] = actor.body.children;
      const surface = body.material.uniforms;
      assert.equal(actor.rig.bones, surface.bones.value);
      assert.equal(surface.expression.value, eyes.material.uniforms.expression.value);
      assert.equal(surface.expression.value, brows.material.uniforms.expression.value);
      const tone = surface.neckline.value;
      assert.ok(tone.toArray().every((v) => v > 0 && v <= 1));
      tones.push(tone.length());
      actor.update(stance(), 0, 0.4);
      const open = surface.expression.value.clone();
      assert.ok(open.x < 0.1);
      actor.update({ ...stance(), hitReaction: 1 }, 0, 0.55);
      assert.equal(surface.expression.value.x, 1);
      actor.setDetail(true);
      actor.update(stance(), 0, 0.4);
      assert.deepEqual(surface.expression.value, open);
      actor.dispose();
    }
    assert.ok(tones[0] < tones[1], "scoop neckline must follow skin selection");
  }
});
