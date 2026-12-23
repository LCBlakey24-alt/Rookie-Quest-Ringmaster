// Ring wear, bare skin and optional sculpts on the shipped bodies. The network
// and the image decoder are the only stand-ins.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

const asset = (url) => readFileSync(resolve(__dirname, "../../ui", url));
const joints = JSON.parse(readFileSync(resolve(__dirname, "../../assets/ringside/male.json")));

async function setup(t, files = {}) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  t.mock.method(T.TextureLoader.prototype, "loadAsync", async () => new T.Texture());
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url in files) return files[url] ? new Response(files[url]) : new Response("", { status: 404 });
    return new Response(asset(url));
  });
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  t.after(() => {
    delete globalThis.createImageBitmap;
    delete globalThis.RingmasterSculpts;
  });
  return { T, wrestler };
}
const look = { frame: "male", build: "Athletic", hair: "Crop", skin: "#bd714a", gear: "#00afbf" };
const settings = (actor) =>
  Object.fromEntries(
    Object.entries(actor.body.children[0].material.uniforms).map(([key, { value }]) => [key, value]),
  );

test("ring wear and hair follow the look, and looks without them stay as they were", async (t) => {
  const { wrestler } = await setup(t);
  const { wears } = await import("../../ui/js/ringside-wear.mjs");
  for (const [i, wear] of wears.entries()) {
    assert.equal(settings(await wrestler({ look: { ...look, wear } })).wear, i, wear);
    const woman = settings(await wrestler({ look: { ...look, frame: "female", wear } }));
    assert.equal(woman.wear, i && wears.indexOf("Top and tights"), "the female body always has a top");
  }
  assert.equal(settings(await wrestler({ look: { ...look, wear: "Trunks", official: true } })).wear, 0);

  // Saved designs and archived shows from before these fields.
  for (const [uid, beard] of [
    ["RM007", 0.34],
    ["RM003", 0.29],
    ["CAW-1", 0],
  ]) {
    const old = settings(await wrestler({ uid, look }));
    assert.deepEqual([old.wear, old.hairLevel, old.whiskers, old.pads], [0, 0, 0, 0]);
    assert.ok(Math.abs(old.beardTone.r - 1.26 * beard) < 1e-9 && old.beard === Number(beard > 0));
  }
  const dyed = settings(
    await wrestler({ look: { ...look, hairColour: "#d5b777", brow: "#3b2a22", beard: "Full" } }),
  );
  assert.ok(dyed.hairLevel > 0 && dyed.hairTone.r > 3 * dyed.browTone.r);
  assert.deepEqual([dyed.beard, dyed.whiskers], [1, 1]);
  const smooth = settings(await wrestler({ look: { ...look, frame: "female", beard: "Full" } }));
  assert.deepEqual([smooth.beard, smooth.whiskers], [0, 0]);
});

test("bare skin spreads from the painted map to every vertex, with no dark patch", async () => {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { spreadSkin } = await import("../../ui/js/ringside-skin.mjs");
  // A torso-high sheet. The map is painted on the left third, unpainted (black)
  // elsewhere, with a stray black hole inside the paint.
  const sheet = new T.PlaneGeometry(1, 1, 40, 40);
  const size = 256,
    pixels = new Uint8Array(size * size * 4),
    skin = [190, 130, 100];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const hole = Math.hypot(x - 40, y - 128) < 12;
      if (x < size / 3 && !hole) pixels.set([...skin, 255], 4 * (y * size + x));
    }
  // An island of the mesh that no paint reaches must not turn up elsewhere.
  const tone = spreadSkin(sheet, pixels);
  assert.equal(tone.count, sheet.attributes.position.count);
  let trusted = 0;
  for (let i = 0; i < tone.count; i++) {
    for (let j = 0; j < 3; j++)
      assert.ok(Math.abs(tone.array[4 * i + j] - skin[j]) <= 2, "vertex " + i + " lost the skin colour");
    const u = sheet.attributes.uv.getX(i),
      v = 1 - sheet.attributes.uv.getY(i);
    const inHole = Math.hypot(u * size - 40, v * size - 128) < 11;
    if (tone.array[4 * i + 3]) {
      trusted++;
      assert.ok(u < 0.34 && !inHole, "unpainted map trusted at " + u);
    }
  }
  assert.ok(trusted > 300);
});

// The smallest file that meets the contract: one textured triangle on the rig.
function glb(change = () => {}) {
  const chunks = [];
  let at = 0;
  const doc = {
    asset: { version: "2.0" },
    accessors: [],
    bufferViews: [],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, JOINTS_0: 3, WEIGHTS_0: 4 },
            indices: 5,
            material: 0,
          },
        ],
      },
    ],
    skins: [{ joints: joints.map((_, i) => i), inverseBindMatrices: 6 }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }],
    images: [{ bufferView: 7, mimeType: "image/png" }],
  };
  const parts = {
    position: new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0]),
    order: new Uint16Array([0, 1, 2]),
    joints: new Uint8Array([0, 1, 2, 3, 0, 0, 0, 0, 46, 0, 0, 0]),
    inverse: new Float32Array(
      joints.flatMap(([x, y, z]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]),
    ),
  };
  change(doc, parts);
  const view = (array) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    doc.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: bytes.length });
    const pad = Buffer.alloc((4 - (bytes.length % 4)) % 4);
    chunks.push(bytes, pad);
    at += bytes.length + pad.length;
  };
  const add = (array, type, componentType, count, normalized) => {
    doc.accessors.push({ bufferView: doc.bufferViews.length, type, componentType, count, normalized });
    view(array);
  };
  add(parts.position, "VEC3", 5126, 3);
  add(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), "VEC3", 5126, 3);
  add(new Float32Array([0, 0, 1, 0, 0, 1]), "VEC2", 5126, 3);
  add(parts.joints, "VEC4", 5121, 3);
  add(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), "VEC4", 5121, 3, true);
  add(parts.order, "SCALAR", 5123, 3);
  add(parts.inverse, "MAT4", 5126, joints.length);
  view(new Uint8Array([1, 2, 3, 4]));
  const text = JSON.stringify(doc);
  const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4));
  const bin = Buffer.concat(chunks);
  const word = (...n) => Buffer.from(new Uint32Array(n).buffer);
  return Buffer.concat([
    word(0x46546c67, 2, 28 + json.length + bin.length, json.length, 0x4e4f534a),
    json,
    word(bin.length, 0x004e4942),
    bin,
  ]);
}

test("a sculpt on the game's rig replaces one wrestler, and any other file leaves the standard body", async (t) => {
  const bad = {
    "bad/magic.glb": Buffer.from("not a model at all, just some text to read"),
    "bad/short.glb": glb().subarray(0, 900),
    "bad/cut-off.glb": glb().subarray(0, -4),
    "bad/vertex.glb": glb((doc, parts) => (parts.order[1] = 3)),
    "bad/meshes.glb": glb((doc) => doc.meshes.push(doc.meshes[0])),
    "bad/rig.glb": glb((doc) => doc.skins[0].joints.pop()),
    "bad/unskinned.glb": glb((doc) => delete doc.skins),
    "bad/moved.glb": glb((doc, parts) => (parts.inverse[16 * 6 + 13] += 0.01)),
    "bad/joint.glb": glb((doc, parts) => (parts.joints[0] = 47)),
    "bad/untextured.glb": glb((doc) => (doc.materials = [{}])),
    "bad/missing.glb": null,
  };
  const { wrestler } = await setup(t, { ...bad, "good.glb": glb() });
  const { stance } = await import("../../ui/js/ringside-pose.mjs");
  const parts = (actor) => actor.body.children.length;
  const standard = await wrestler({ uid: "RM007", look });

  globalThis.RingmasterSculpts = { RM007: "good.glb", rush: "good.glb" };
  const sculpted = await wrestler({ uid: "RM007", look: { ...look, attire: "Fringe" } });
  assert.equal(parts(sculpted), 1, "no second set of hair, boots or waist gear");
  assert.equal(sculpted.body.children[0].geometry.attributes.position.count, 3);
  assert.equal(sculpted.body.children[0].material.defines.SCULPT, 1);
  // The whole interface the match renderer uses still works.
  sculpted.setDetail(true);
  sculpted.update(stance(), 1, 0);
  sculpted.setDetail(false);
  sculpted.dispose();
  assert.equal(parts(await wrestler({ uid: "CAW-1", look: { ...look, photo: "rush" } })), 1);
  assert.ok(parts(await wrestler({ uid: "RM004", look })) > 1, "other wrestlers keep the standard body");
  assert.ok(parts(await wrestler({ uid: "RM007", look: { ...look, official: true } })) > 1);

  for (const file of Object.keys(bad)) {
    globalThis.RingmasterSculpts = { RM007: file };
    const actor = await wrestler({ uid: "RM007", look });
    assert.equal(parts(actor), parts(standard), file);
    assert.equal(actor.body.children[0].material.defines.SCULPT, undefined, file);
  }
});
