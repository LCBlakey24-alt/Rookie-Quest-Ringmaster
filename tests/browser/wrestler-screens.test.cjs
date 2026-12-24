// What a wrestler's screens are made of: their colours, a background, and the
// pictures of their entrance video. Worked out from the shipped files, without a
// browser. How they look is checked in stage-screens.cjs.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const directory = require("../../assets/scouting/directory.json");

const context = vm.createContext({ window: { localStorage: { getItem: () => null, setItem() {} } } });
for (const file of ["ringmaster-state", "talent", "roster", "studio", "ringside-art"])
  vm.runInContext(fs.readFileSync("ui/js/" + file + ".js", "utf8"), context);
const { RingsideArt: A } = context.window;
const everybody = directory.map(({ id, name, style }) => ({
  uid: id,
  name,
  look: { ...A.appearance(id, style) },
}));
const bright = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const saturation = (v) => (Math.max(...v) - Math.min(...v)) / Math.max(...v);

test("an entrance video is seven different pictures, always the same for the same wrestler", async () => {
  const { reelFor, pictures, sideOf } = await import("../../ui/js/wrestler-reels.mjs");
  const { cuts } = await import("../../ui/js/show-reel.mjs");
  const used = new Set(),
    reels = new Set();
  for (let seed = 0; seed < 4000; seed++) {
    const reel = reelFor(seed * 2654435);
    assert.equal(reel.length, cuts.length);
    assert.equal(new Set(reel).size, reel.length, reel.join(" "));
    assert.deepEqual(reelFor(seed * 2654435), reel);
    reel.forEach((name) => used.add(name));
    reels.add(reel.join());
  }
  assert.deepEqual([...used].sort(), [...pictures].sort());
  assert.ok(reels.size > 3000, reels.size + " different videos");
  // A design from before there were logos keeps the video it had.
  const old = sideOf([{ uid: "CW1", name: "Old Timer", look: { gear: "#8d1d2c" } }], {
    rgb: [1, 0.2, 0.3],
    design: "arches",
  });
  assert.deepEqual(old.reel, ["arrive", "face", "rows", "photos", "slices", "punch", "stand"]);
});

test("a print on the gear is the background on the screens", async () => {
  const { designs, worldFor } = await import("../../ui/js/show-graphics.mjs");
  const { designs: doors } = await import("../../ui/js/ringside-stagefx.mjs");
  for (const design of doors) assert.ok(designs.includes(design), design);
  const own = [...A.prints].filter((print) => designs.includes(worldFor({ print }, "none")));
  assert.ok(own.length >= 10, own.join(" "));
  assert.equal(worldFor({ print: "" }, "smoke"), "smoke");
  assert.equal(worldFor(null, "arches"), "arches");
  assert.ok(new Set(everybody.map(({ look }) => worldFor(look, "smoke"))).size >= 10);
});

test("the screens are in the two colours of the gear", async () => {
  const { pairOf } = await import("../../ui/js/show-worlds.mjs");
  const { entranceColour } = await import("../../ui/js/ringside-stagefx.mjs");
  const on = (gear, second, accent) => {
    const look = { gear, second, accent },
      rgb = entranceColour([{ look }], "#d4af37");
    return { rgb, ...pairOf(look, rgb) };
  };
  // Red and black, whichever of them comes first.
  for (const one of [on("#c31b37", "#121019"), on("#121019", "#c31b37")]) {
    assert.ok(one.rgb[0] === 1 && one.rgb[1] < 0.3, "lit in red");
    assert.deepEqual([one.dark, one.second], [true, null]);
    assert.ok(bright(one.light) > 0.8, "with off-white lettering");
  }
  assert.ok(on("#c31b37", "#121019", "#d9ae4f").light[2] < 0.6, "or in the gold of the trim");
  // Blue and white, and teal and orange.
  const blue = on("#265ec9", "#ece8df");
  assert.ok(blue.rgb[2] === 1 && !blue.dark && Math.min(...blue.second) > 0.8);
  const teal = on("#0da3a7", "#eb9036");
  assert.ok(teal.rgb[2] === 1 && teal.second[0] > 0.8 && teal.second[2] < 0.3);
  // Silver and black has no colour in it, and neither do its lights.
  const silver = on("#8692a4", "#121019");
  assert.ok(saturation(silver.rgb) < 0.25 && silver.dark, "not the blue in the black");
  // With one colour there is no second to show.
  const plain = on("#8d1d2c");
  assert.deepEqual([plain.second, plain.dark], [null, false]);
});

test("everybody can be read on their own screens, and they are not all alike", async () => {
  const { pairOf } = await import("../../ui/js/show-worlds.mjs");
  const { entranceColour } = await import("../../ui/js/ringside-stagefx.mjs");
  const schemes = new Map();
  for (const member of everybody) {
    const rgb = entranceColour([member], "#d4af37"),
      { second, dark, light } = pairOf(member.look, rgb);
    assert.ok(Math.max(...rgb) > 0.99 && rgb.every((v) => v >= 0 && v <= 1), member.uid);
    assert.ok(bright(light) > 0.4, `${member.uid} letters of ${light}`);
    assert.ok(second || dark, member.uid + " has two colours");
    const key = [rgb, second ?? [0, 0, 0]].map((v) => v.map((n) => Math.round(2 * n)).join("")).join("/");
    schemes.set(key, (schemes.get(key) ?? 0) + 1);
  }
  assert.ok(schemes.size > 30, schemes.size + " pairs of colours");
  assert.ok(Math.max(...schemes.values()) < 0.12 * everybody.length, "no pair is on every screen");
});

test("a dark card shows somebody in black by their other colour", () => {
  assert.equal(A.tint({ gear: "#c31b37", second: "#121019" }), "#c31b37");
  assert.equal(A.tint({ gear: "#121019", second: "#c31b37" }), "#c31b37");
  assert.equal(A.tint({ gear: "#121019", second: "#101010", accent: "#d9ae4f" }), "#d9ae4f");
  assert.equal(A.tint({ gear: "#121019" }), "#121019");
});
