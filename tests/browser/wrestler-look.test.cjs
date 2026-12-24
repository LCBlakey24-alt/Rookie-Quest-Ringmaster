// Who has which face, skin and hair, and ring gear that is cloth over the body.
// Everything here is worked out from the shipped files, without a GPU.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const directory = require("../../assets/scouting/directory.json");

const art = "assets/ringside/";
const has = (name) => fs.existsSync(art + name);
const eyeLines = { male: 0.757, female: 0.824 };

// Every wrestler in the game, dressed as the game dresses them.
function roster() {
  const context = vm.createContext({ window: { localStorage: { getItem: () => null, setItem() {} } } });
  for (const file of ["ringmaster-state", "talent", "roster", "studio", "ringside-art"])
    vm.runInContext(fs.readFileSync("ui/js/" + file + ".js", "utf8"), context);
  return directory.map(({ id, name, style }) => ({
    uid: id,
    name,
    look: { ...context.window.RingsideArt.appearance(id, style) },
  }));
}

function packed(model) {
  const file = fs.readFileSync(art + model + ".bin"),
    count = file.readUInt32LE();
  const position = new Float32Array(3 * count),
    normal = new Float32Array(3 * count),
    uv = new Float32Array(2 * count),
    joints = new Uint8Array(4 * count),
    weights = new Uint8Array(4 * count);
  for (let i = 0; i < count; i++) {
    const at = 4 + 24 * i;
    for (let k = 0; k < 3; k++) {
      position[3 * i + k] = file.readInt16LE(at + 2 * k) / 12000;
      normal[3 * i + k] = file.readInt16LE(at + 6 + 2 * k) / 12000;
    }
    for (let k = 0; k < 2; k++) uv[2 * i + k] = file.readInt16LE(at + 12 + 2 * k) / 12000;
    for (let k = 0; k < 4; k++) {
      joints[4 * i + k] = file[at + 16 + k];
      weights[4 * i + k] = file[at + 20 + k];
    }
  }
  const from = 4 + 24 * count;
  const index = Uint16Array.from({ length: (file.length - from) / 2 }, (_, i) =>
    file.readUInt16LE(from + 2 * i),
  );
  return { position, normal, uv, joints, weights, index };
}

test("everybody has a skin, a face, brows and a haircut that ship with the game", async () => {
  const { likeness } = await import("../../ui/js/ringside-model.mjs");
  const { skinFor, skins } = await import("../../ui/js/ringside-skin.mjs");
  const { heads } = await import("../../ui/js/ringside-face.mjs");
  const { styles } = await import("../../ui/js/ringside-locks.mjs");
  const files = fs.readdirSync(art).filter((f) => /^skin-(fe)?male-/.test(f));
  assert.deepEqual(
    files.sort(),
    Object.keys(skins)
      .map((name) => `skin-${name}.webp`)
      .sort(),
  );
  for (const model of ["male", "female"]) {
    const file = fs.readFileSync(art + model + "-heads.bin");
    const [count, points, eyes] = [0, 4, 8].map((at) => file.readUInt32LE(at));
    assert.equal(count, heads[model].length);
    assert.equal(file.length, 12 + 4 * count + 2 * points + 3 * count * (points + eyes));
  }

  const used = new Set(),
    faces = new Set();
  const people = roster();
  assert.equal(people.length, 1000);
  const extras = ["official", "rush", "frost", "summit"].map((photo) => ({
    uid: "",
    look: { ...people[39].look, photo, frame: photo === "rush" ? "female" : "male" },
  }));
  for (const actor of [...people, ...extras]) {
    const who = actor.uid || actor.look.photo;
    const like = likeness(actor);
    const { name, tint } = skinFor(actor.look, like.model, like.phase / 6.28);
    assert.ok(name.startsWith(like.model + "-") && has(`skin-${name}.webp`), who);
    assert.ok(tint.length === 3 && tint.every((v) => v > 0.5 && v <= 1.5), who);
    const dark = parseInt(actor.look.skin.slice(1, 3), 16) < 156;
    assert.equal(name.includes("dark"), dark, who + " has somebody else's complexion");
    const mix = Object.entries(like.face);
    assert.ok(
      mix.every(([head]) => heads[like.model].includes(head)),
      who,
    );
    assert.ok(Math.abs(mix.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9, who);
    assert.ok(has(`${like.model}-${like.brow}.bin`) && has(like.brow + ".webp"), who);
    const { cut } = like;
    if (cut && cut !== "buzz" && !styles[cut])
      assert.ok(has(`${like.model}-${cut}.bin`) && has(cut + ".webp"), who + " " + cut);
    if (actor.look.hair === "Mask") assert.equal(cut, "", who + " has hair through the mask");
    used.add(cut).add(like.brow);
    faces.add(JSON.stringify(mix));
  }
  assert.ok(faces.size > 900, "only " + faces.size + " different faces");
  // Nothing is downloaded that nobody can wear.
  for (const file of fs.readdirSync(art).filter((f) => /^(fe)?male-(short|long|bob|pony|eyebrow)/.test(f)))
    assert.ok(used.has(file.replace(/^(fe)?male-|\.bin$/g, "")), file + " is never used");
});

test("the creation form offers every face, and signs the wrestler it showed", async () => {
  const { likeness } = await import("../../ui/js/ringside-model.mjs");
  const { skinFor } = await import("../../ui/js/ringside-skin.mjs");
  const { heads, cutNames } = await import("../../ui/js/ringside-face.mjs");
  const { styles } = await import("../../ui/js/ringside-locks.mjs");
  const context = vm.createContext({ window: { localStorage: { getItem: () => null, setItem() {} } } });
  vm.runInContext(fs.readFileSync("ui/js/ringmaster-state.js", "utf8"), context);
  const { studioFaces, studioCuts } = context.window.RingmasterState;
  for (const frame of ["male", "female"]) assert.deepEqual([...studioFaces[frame]], heads[frame]);
  const offered = Object.values(studioCuts).flatMap((list) => [...list]);
  assert.deepEqual([...new Set(offered)].sort(), Object.keys(cutNames).sort());
  for (const frame of ["male", "female"])
    for (const head of studioFaces[frame])
      for (const hair of Object.keys(studioCuts))
        for (const cut of hair === "Mask" ? [undefined] : studioCuts[hair]) {
          const look = { frame, head, hair, cut, build: "Athletic", skin: "#bd714a", gear: "#00afbf" };
          const label = [frame, head, hair, cut].join();
          const seen = likeness({ look });
          const signed = likeness({ look, uid: "CAW-7f21", name: "Test Maker" });
          assert.deepEqual(signed, seen, label);
          assert.deepEqual(seen.face, { [head]: 1 }, label);
          assert.equal(seen.cut, hair === "Mask" ? "" : cutNames[cut], label);
          const file = `${frame}-${seen.cut}.bin`;
          assert.ok(!seen.cut || seen.cut === "buzz" || styles[seen.cut] || has(file), label);
          const skin = (person) => skinFor(look, person.model, person.phase / 6.28);
          assert.deepEqual(skin(signed), skin(seen), label);
          // New gear or a dye never changes the person.
          const again = likeness({ look: { ...look, gear: "#ffffff", hairColour: "#aa3311" } });
          assert.deepEqual(again, seen, label);
        }
  // Signed before faces could be picked: the ID decides, as it always has.
  const old = { frame: "male", hair: "Long", build: "Athletic", skin: "#bd714a" };
  const [first, second] = ["CAW-1", "CAW-2"].map((uid) => likeness({ look: old, uid }));
  assert.notDeepEqual(first, second);
});

test("any colour from the creation form finds a skin", async () => {
  const { skinFor } = await import("../../ui/js/ringside-skin.mjs");
  const hairs = ["#0d0c0c", "#8f8f92", "#d9d9dd", "#b04a1e", "#d5b777", "#3355cc", undefined, "red"];
  for (let level = 40; level < 256; level += 9)
    for (const hairColour of hairs)
      for (const model of ["male", "female"])
        for (const pick of [0, 0.5, 0.9999, 1]) {
          const skin =
            "#" +
            [1, 0.75, 0.58]
              .map((v) =>
                Math.round(v * level)
                  .toString(16)
                  .padStart(2, "0"),
              )
              .join("");
          const { name, tint } = skinFor({ skin, hairColour }, model, pick);
          assert.ok(has(`skin-${name}.webp`) && tint.every(Number.isFinite), [skin, hairColour, name].join());
        }
});

test("every grown haircut stays on the scalp, off the face and the same every night", async () => {
  const { styles, grow, cover } = await import("../../ui/js/ringside-locks.mjs");
  for (const model of ["male", "female"]) {
    const body = packed(model),
      eyeLine = eyeLines[model];
    for (const name of Object.keys(styles)) {
      const hair = grow(name, body, model, eyeLine);
      const count = hair.position.length / 3;
      const label = model + " " + name;
      assert.ok(count > 2000 && hair.index.length / 3 <= 72000, label + " " + hair.index.length / 3);
      for (const key of ["position", "normal", "uv"]) assert.ok(hair[key].every(Number.isFinite), label);
      assert.ok(
        hair.index.every((i) => i < count),
        label,
      );
      assert.deepEqual(grow(name, body, model, eyeLine).position, hair.position, label);
      let face = 0;
      for (let i = 0; i < count; i++) {
        const [x, y, z] = hair.position.subarray(3 * i, 3 * i + 3);
        assert.ok(Math.hypot(x, z) < 0.33 && y < eyeLine + 0.2, label + " strays from the head");
        // Across the eyes, the nose and the mouth.
        if (z > 0.09 && Math.abs(x) < 0.05 && y < eyeLine + 0.012 && y > eyeLine - 0.11) face++;
      }
      assert.ok(face / count < 0.002, `${label}: ${face} of ${count} points over the face`);
      const crown = cover(body.position, hair.position, eyeLine);
      const thick = crown.filter((v) => v > 0.5).length;
      assert.ok(
        crown.every((v) => v >= 0 && v <= 1) && thick > 150,
        label + " leaves the scalp bare: " + thick,
      );
    }
  }
});

test("ring gear is cloth over the body, closed at the hem, and no covered skin is left without it", async (t) => {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  const { wears } = await import("../../ui/js/ringside-wear.mjs");
  t.mock.method(T.TextureLoader.prototype, "loadAsync", async () => new T.Texture());
  t.mock.method(globalThis, "fetch", async (file) => new Response(fs.readFileSync("ui/" + file)));
  const base = { skin: "#bd714a", gear: "#00afbf", accent: "#ffffff" };
  const outfits = [];
  for (const build of ["Lean", "Athletic", "Heavy"]) {
    for (const wear of wears) outfits.push({ build, wear, pads: 3, hair: "Crop" });
    outfits.push({ build, wear: "Tights", hair: "Mask" }, { build, hair: "Crop", official: true });
  }
  outfits.push({ build: "Lean", wear: "Singlet", pattern: 1, hair: "Crop" });
  for (const frame of ["male", "female"])
    for (const extra of outfits) {
      const look = { ...base, ...extra, frame };
      const label = [frame, look.build, look.wear, look.hair, look.official ? "official" : ""].join(" ");
      const actor = await wrestler({ uid: "CAW-7", look });
      const clothes = actor.body.children.find(({ name }) => name === "Ring gear");
      assert.ok(clothes, label);
      const { position, normal, cloth, weights, rest } = clothes.geometry.attributes;
      const index = clothes.geometry.index.array;
      assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite), label);
      for (let i = 0; i < weights.count; i++) {
        const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
        assert.ok(Math.abs(sum - 1) < 1e-5, label);
      }
      // A cloth has two sides and an edge: wherever the mesh ends, it has been
      // turned in towards the skin.
      const place = Array.from({ length: position.count }, (_, i) =>
        [0, 1, 2].map((k) => Math.round(position.array[3 * i + k] * 1e6)).join(),
      );
      const edges = new Map();
      for (let k = 0; k < index.length; k += 3)
        for (const [a, b] of [
          [0, 1],
          [1, 2],
          [2, 0],
        ]) {
          const [i, j] = [index[k + a], index[k + b]];
          if (place[i] === place[j]) continue;
          const key = [place[i], place[j]].sort().join("|");
          edges.set(key, [(edges.get(key)?.[0] || 0) + 1, i, j]);
        }
      let open = 0;
      for (const [uses, i, j] of edges.values())
        if (uses === 1 && !(cloth.getY(i) < 0 && cloth.getY(j) < 0)) open++;
      assert.equal(open, 0, label + " has a raw edge");
      // The cloth stands off the skin wherever that is still drawn, and never far.
      for (let i = 0; i < cloth.count; i++) {
        const [, inside, height] = cloth.array.subarray(3 * i, 3 * i + 3);
        if (inside >= 0 && inside <= 0.0095) assert.ok(height > 0.002, `${label} sinks to ${height}`);
        assert.ok(Math.abs(height) < 0.06, `${label} stands ${height} off the body`);
      }

      // Skin the shader leaves out has cloth, or a boot, in its place.
      const body = actor.body.children[0].geometry.attributes;
      const cell = 0.05,
        box = (v) => Math.floor(v / cell);
      const filled = new Set();
      for (let i = 0; i < rest.count; i++) {
        const [x, y, z] = [rest.getX(i), rest.getY(i), rest.getZ(i)].map(box);
        for (const a of [-1, 0, 1])
          for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) filled.add([x + a, y + b, z + c].join());
      }
      let hidden = 0;
      for (let i = 0; i < body.under.count; i++) {
        if (body.under.getX(i) <= 0.009 || body.rest.getY(i) < -0.86) continue;
        hidden++;
        const at = [body.rest.getX(i), body.rest.getY(i), body.rest.getZ(i)].map(box).join();
        assert.ok(filled.has(at), label + " has a hole at " + [body.rest.getX(i), body.rest.getY(i)]);
      }
      assert.ok(hidden > 900, label + " hides only " + hidden);
      actor.dispose();
    }
});
