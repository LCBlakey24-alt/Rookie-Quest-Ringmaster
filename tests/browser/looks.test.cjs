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

test("draft wrestlers keep the skin on their portraits and a reproducible build across reloads", () => {
  const { RingsideArt: A, RingmasterState: S } = studio();
  const fresh = studio().RingsideArt;
  const looks = directory.slice(44).map(({ id, style }) => {
    const look = A.appearance(id, style);
    assert.equal(JSON.stringify(look), JSON.stringify(fresh.appearance(id, style)));
    assert.equal(look.style, style);
    assert.ok(S.studioAttire.includes(look.attire));
    assert.ok(A.haircuts.includes(look.hair));
    for (const field of ["skin", "gear", "second", "accent"]) assert.match(look[field], /^#[a-f0-9]{6}$/i);
    if (style === "Lucha libre") assert.equal(look.hair, "Mask");
    return look;
  });
  assert.equal(looks[0].skin, "#cb956d"); // RM045, first illustrated draft
  // Their shirt there is navy. The gear is a blue with gold.
  assert.equal(looks[0].gear, "#16337f");
  assert.equal(looks[0].second, "#d9ae4f");
  for (const look of looks) {
    // Whoever has a beard on the portrait has the body that can show it.
    if (look.beard === "Full") assert.equal(look.frame, "male");
    assert.ok(S.studioWear[look.frame].includes(look.wear), look.frame + " in " + look.wear);
  }
  for (const [field, count] of Object.entries({
    skin: 6,
    print: 14,
    badge: 36,
    letters: 23,
    lettering: 3,
    pattern: 3,
    frame: 2,
    build: 3,
    style: 10,
    wear: 5,
    hairColour: 6,
    beard: 2,
    pads: 4,
  }))
    assert.equal(new Set(looks.map((look) => look[field])).size, count, field);
  const kits = looks.map(({ style, ...kit }) => JSON.stringify(kit));
  assert.ok(new Set(looks.map((look) => look.gear + look.second)).size > 35, "pairs of colours");
  assert.ok(new Set(kits).size > 940, "visually distinct draft combinations before facial sculpting");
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
  assert.deepEqual([...A.wears], [...S.studioWear.male]);
  assert.deepEqual([...A.beards], [...S.studioBeards]);
  // Read from the photographs: Brick Hollow's black beard and red trunks, Milo
  // Crane's bleached crop over dark brows, Kit Sable's painted cheek.
  const [hollow, crane, sable] = ["RM004", "RM009", "RM008"].map((id) => A.appearance(id));
  assert.deepEqual([hollow.wear, hollow.beard], ["Trunks", "Full"]);
  assert.ok(parseInt(crane.hairColour.slice(1, 3), 16) > 3 * parseInt(crane.brow.slice(1, 3), 16));
  assert.equal(sable.paint[0], "slash");
  for (let n = 1; n < 45; n++) {
    const look = A.appearance("RM" + String(n).padStart(3, "0"));
    assert.ok(A.wears.includes(look.wear) && A.beards.includes(look.beard));
    for (const tone of [look.hairColour, look.brow]) assert.match(tone, /^#[a-f0-9]{6}$/);
  }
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
      for (const bad of [
        { wear: "Trunks" }, // The female body always has a top.
        { wear: "Cape" },
        { wear: null },
        { beard: "Full" },
        { beard: "Goatee" },
        { hairColour: "red" },
        { hairColour: null },
        { head: "Titan" }, // One of the men's.
        { head: null },
        { cut: "Bald" }, // Not under a mask.
        { hair: "Long", cut: "Buzz cut" },
        { hair: "Long", cut: null },
        { second: "blue" },
        { second: null },
        { print: "constructor" }, // Only what is on the list.
        { print: ["flames"] },
        { badge: "../mug" },
        { lettering: "<b>" },
        { letters: "toString" },
      ])
        await assert.rejects(C.sign({ ...design, ...bad }), /Invalid Creation Studio/, JSON.stringify(bad));
      assert.equal(S.getCampaignState().cash, 150000);
      const dressed = {
        wear: "Top and tights",
        head: "Queen",
        cut: "Braids",
        hairColour: "#aa3311",
        beard: "None",
        second: "#121019",
        accent: "#f2efe8",
        print: "flames",
        badge: "wolf",
        lettering: "Name",
        letters: "ZA",
      };
      const created = await C.sign({ ...design, hair: "Long", attire: "Fringe", ...dressed });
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
      for (const [field, value] of Object.entries(dressed)) {
        assert.equal(data.wrestlers[0][field], value);
        assert.equal(bout.teams[0][0].look[field], value);
      }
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
      for (const field of Object.keys(dressed)) {
        saved[field] = "<img>";
        assert.throws(() => restored.importPrototypeSave(payload), /Invalid Creation Studio/, field);
        delete saved[field];
      }
      restored.importPrototypeSave(payload);
      for (const field of ["attire", ...Object.keys(dressed)])
        assert.equal(restored.studio().wrestlers[0][field], undefined);
      assert.equal(restored.getCampaignState().cash, 132500);
    },
  );
}
