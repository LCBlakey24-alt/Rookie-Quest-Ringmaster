const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const directory = require("../../assets/scouting/directory.json");

function studio() {
  const data = new Map();
  const localStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
  const context = vm.createContext({
    window: { localStorage },
    crypto: globalThis.crypto,
    fetch: async () => ({ ok: true, json: async () => directory }),
  });
  for (const file of [
    "ringmaster-state",
    "ringmaster-sim",
    "talent",
    "roster",
    "broadcast",
    "studio",
    "ringside-art",
    "ringside-match",
  ])
    vm.runInContext(fs.readFileSync("ui/js/" + file + ".js", "utf8"), context);
  return context.window;
}

test("draft wrestlers keep the swatches on their portraits and a reproducible build across reloads", () => {
  const { RingsideArt: A, RingmasterState: S } = studio();
  const fresh = studio().RingsideArt;
  const looks = directory.slice(44).map(({ id, style }) => {
    const look = A.appearance(id, style);
    assert.equal(JSON.stringify(look), JSON.stringify(fresh.appearance(id, style)));
    assert.equal(look.style, style);
    assert.ok(S.studioAttire.includes(look.attire));
    assert.ok(A.haircuts.includes(look.hair));
    for (const field of ["skin", "gear", "accent"]) assert.match(look[field], /^#[a-f0-9]{6}$/i);
    if (style === "Lucha libre") assert.equal(look.hair, "Mask");
    return look;
  });
  assert.equal(looks[0].skin, "#cb956d"); // RM045, first illustrated draft
  assert.equal(looks[0].gear, "#354c66");
  assert.equal(looks[0].accent, "#e6bd6a");
  for (const [field, count] of Object.entries({
    skin: 6,
    gear: 5,
    accent: 4,
    pattern: 3,
    frame: 2,
    build: 3,
    style: 10,
  }))
    assert.equal(new Set(looks.map((look) => look[field])).size, count, field);
  const kits = looks.map(({ style, ...kit }) => JSON.stringify(kit));
  assert.ok(new Set(kits).size > 900, "visually distinct draft combinations before facial sculpting");
  for (const [style, build] of [
    ["High flyer", "Lean"],
    ["Powerhouse", "Heavy"],
  ]) {
    const group = looks.filter((look) => look.style === style);
    const expected = group.filter((look) => look.build === build);
    assert.ok(expected.length > group.length / 2 && expected.length < group.length);
  }
  assert.equal(A.appearance("RM001").attire, "Fringe");
  assert.equal(A.appearance("RM004").attire, "Classic");
  assert.equal(A.appearance("RM008").attire, "Sash");
});

for (const mode of ["gm", "booker"]) {
  test(
    mode + " retains custom gear through signing, archive playback and import, including older saves",
    async () => {
      const { RingmasterState: S, RingmasterStudio: C, RingsideMatch: M } = studio();
      S.startCampaign({ brand_name: "Lake Shore", mode, starting_cash: 150000 });
      const design = {
        name: "Whirlwind Finch",
        frame: "female",
        build: "Heavy",
        hair: "Mask",
        style: "All-rounder",
        personality: "Professional",
        alignment: "Face",
        rating: 35,
        skin: "#ba9563",
        gear: "#9934bc",
        image: "data:image/webp;base64,UklGRab=",
      };
      await assert.rejects(C.sign({ ...design, attire: "Bootleg" }), /Invalid Creation Studio/);
      assert.equal(S.getCampaignState().cash, 150000);
      const created = await C.sign({ ...design, attire: "Fringe" });
      assert.equal(S.getCampaignState().cash, 132500);
      const payload = S.exportPrototypeSave();
      const { RingmasterState: restored } = studio();
      restored.importPrototypeSave(payload);
      const data = restored.studio();
      const wrestlers = restored.getRoster();
      assert.equal(wrestlers.find((w) => w.id === created.id).role, "All-rounder");
      assert.equal(data.wrestlers[0].attire, "Fringe");
      const record = {
        participants: design.name + " vs. Brick Atlas",
        participantIds: [created.id, "RM007"],
        type: "Match",
        winner: "Brick Atlas",
        finish: "Pinfall",
        aliases: ["Whirlwind", "Brick"],
      };
      const bout = M.bouts([record], [], data)[0];
      assert.equal(bout.teams[0][0].look.attire, "Fringe");
      assert.equal(bout.teams[0][0].uid, created.id);
      assert.equal(bout.winner, 1);
      const saved = payload.keys[S.STORAGE_KEYS.studio].wrestlers[0];
      for (const bad of ["<img>", null, ["Classic"]]) {
        saved.attire = bad;
        assert.throws(() => restored.importPrototypeSave(payload), /Invalid Creation Studio/);
        assert.equal(restored.studio().wrestlers[0].attire, "Fringe");
      }
      delete saved.attire;
      saved.accent = "not a colour";
      assert.throws(() => restored.importPrototypeSave(payload), /Invalid Creation Studio/);
      delete saved.accent;
      restored.importPrototypeSave(payload);
      assert.equal(restored.studio().wrestlers[0].attire, undefined);
      assert.equal(restored.getCampaignState().cash, 132500);
    },
  );
}
