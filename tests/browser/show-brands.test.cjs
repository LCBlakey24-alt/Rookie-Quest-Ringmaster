// Every company prints its shows its own way: its lettering, its pattern, its layout, and the equipment
// it can afford.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.join(__dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const load = (file) => import(path.join(root, "ui/js", file));

const window = {
  addEventListener() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
};
const context = vm.createContext({ window, console, localStorage: window.localStorage });
window.window = window;
for (const file of ["world-art", "arena-layout", "ringmaster-state", "ringmaster-sim", "world-shows"])
  vm.runInContext(read(`ui/js/${file}.js`), context, { filename: file });
const World = vm.runInContext("RingmasterWorld", context);
const { RingmasterShows: Shows, RingmasterArenaLayout: Layout, RingmasterState: State } = window;
const plain = (value) => JSON.parse(JSON.stringify(value));
const showOf = (code, more) => ({
  name: "A Show",
  brand: code,
  promotion: World.promotions.find((p) => p.country === code).name,
  ...more,
});

// A 2D context that writes down every call made on it.
function recorder() {
  const calls = [];
  const ctx = new Proxy(
    { font: "10px Arial" },
    {
      get: (own, key) => {
        if (key === "measureText")
          return (words) => ({
            width: 0.62 * String(words).length * parseFloat(own.font.match(/([\d.]+)px/)[1]),
            actualBoundingBoxAscent: 0.72 * parseFloat(own.font.match(/([\d.]+)px/)[1]),
          });
        if (key in own) return own[key];
        if (String(key).startsWith("create")) return () => ({ addColorStop() {}, setTransform() {} });
        return (...given) => void calls.push([key, ...given]);
      },
      set: (own, key, value) => {
        own[key] = value;
        if (typeof value === "string") calls.push(["=" + String(key), value]);
        return true;
      },
    },
  );
  return { ctx, calls, words: () => calls.filter(([call]) => call === "fillText").map(([, text]) => text) };
}

test("each company has its own pattern, and no two look alike", async () => {
  const { brands, brandOf } = await load("show-brands.mjs"),
    { patterns } = await load("show-patterns.mjs");
  const codes = plain(World.promotions.map((p) => p.country)).sort();
  assert.deepEqual(Object.keys(brands).sort(), codes);
  assert.equal(new Set(Object.values(brands).map((b) => b.pattern)).size, 20);
  for (const code of codes) {
    const { pattern, level, short } = brandOf(showOf(code));
    assert.ok(Object.hasOwn(patterns, pattern), `${code} ${pattern}`);
    assert.equal(level, Shows.promotions[code].size, `${code} is as big as its shows say`);
    assert.equal(short, World.promotions.find((p) => p.country === code).short);
  }
});

test("each company's lettering ships with the game, small and under an open licence", async () => {
  const { leagues } = await load("show-brands.mjs");
  const files = fs.readdirSync(path.join(root, "assets/fonts")),
    credits = read("assets/fonts/CREDITS.md");
  // The underground leagues' are checked with the leagues.
  const under = Object.keys(leagues).map((code) => code.toLowerCase() + ".woff2");
  const fonts = files.filter((f) => f.endsWith(".woff2") && !under.includes(f)).sort();
  assert.deepEqual(fonts, plain(World.promotions.map((p) => p.country.toLowerCase() + ".woff2")).sort());
  const seen = new Set();
  for (const file of fonts) {
    const bytes = fs.readFileSync(path.join(root, "assets/fonts", file));
    assert.equal(bytes.toString("latin1", 0, 4), "wOF2", file);
    assert.ok(bytes.length < 30000, `${file} is ${bytes.length} bytes`);
    assert.ok(credits.includes(file), `${file} is credited`);
    seen.add(bytes.toString("base64"));
  }
  assert.equal(seen.size, 20, "twenty different faces");
  assert.match(read("assets/fonts/OFL.txt"), /SIL OPEN FONT LICENSE/i);
});

test("a promotion of your own is plain, and a renamed company drops the old logo and keeps the rest", async () => {
  const { brandOf } = await load("show-brands.mjs");
  const own = brandOf({ name: "Friday Fights", promotion: "Fictional Foundry", venueTier: "fieldhouse" });
  assert.deepEqual([own.id, own.level, own.short, own.logo], ["", "touring", "FF", null]);
  assert.equal(brandOf({ promotion: "Fictional Foundry", venueTier: "hall" }).level, "local");
  assert.equal(brandOf(showOf("US", { venueTier: "hall" })).level, "national");
  for (const brand of ["constructor", "zz", 7, null]) assert.equal(brandOf({ name: "X", brand }).id, "");
  assert.equal(brandOf().short.length > 0, true);
  const renamed = brandOf({ brand: "GB", promotion: "A New Name", name: "A Show" });
  assert.deepEqual([renamed.id, renamed.short, renamed.logo], ["GB", "ANN", null]);
});

test("aprons, posts, pads and barricades differ from company to company", async () => {
  const art = await load("ring-art.mjs"),
    { brandOf } = await load("show-brands.mjs");
  const draw = {
    apron: (c, design) => art.printPromotion(c, art.panel.width, art.panel.height, design),
    post: (c, design) => art.printPost(c, 2048, 208, design),
    barricade: (c, design) => art.printBarrier(c, 1024, 416, design, true),
  };
  for (const [what, print] of Object.entries(draw)) {
    const seen = new Set();
    for (const { country, short } of World.promotions) {
      // In the same two colours, so that only the design can tell them apart.
      const design = {
        name: "A SHOW",
        accent: "#c82f3d",
        second: "#2f6fc8",
        brand: brandOf(showOf(country)),
      };
      const { ctx, calls, words } = recorder();
      print(ctx, design);
      seen.add(JSON.stringify(calls));
      assert.ok(words().includes(short) || words().includes("A SHOW"), `${country} ${what}: ${words()}`);
    }
    assert.equal(seen.size, 20, what);
  }
});

test("the mat is plain cloth in one of three shades with nothing written on it", async () => {
  const { ringLook, ringStyles } = await load("ring-looks.mjs");
  const mats = plain(Layout.MATS.map((m) => m.id)),
    edges = plain(Layout.EDGES.map((m) => m.id));
  assert.deepEqual(mats, ["blue", "black", "white"]);
  const cloth = (id, choice) => {
    const look = ringLook(id, "#c82f3d", "#2f6fc8", choice),
      { ctx, calls, words } = recorder();
    look.print(ctx, 768);
    assert.deepEqual(words(), [], `${id} has no lettering`);
    assert.ok(!calls.some(([call]) => ["arc", "ellipse", "drawImage"].includes(call)), `${id} has no circle`);
    return { look, calls: calls.filter(([call]) => /^(fill|stroke)/.test(call)) };
  };
  for (const id of ringStyles) {
    const { look } = cloth(id);
    assert.ok(mats.includes(look.mat) && edges.includes(look.edge), id);
    for (const mat of mats) assert.equal(cloth(id, { mat }).look.mat, mat);
  }
  assert.equal(cloth("house", { edge: "plain" }).calls.length, 0);
  assert.equal(new Set(edges.map((edge) => JSON.stringify(cloth("house", { edge }).calls))).size, 5);
  // Anything unheard of is as the ring comes.
  assert.equal(cloth("house", { mat: "red", edge: "constructor" }).look.mat, cloth("house").look.mat);
});

test("a mat, an edge and a logo are saved with the date's set-up", () => {
  const chosen = { mat: "black", edge: "border", logo: true };
  assert.equal(Layout.problem(chosen), "");
  assert.deepEqual(plain(Layout.clean(chosen)), chosen);
  const after = Layout.merge({ ...chosen, ring: "steel" }, { ring: "velvet", logo: false });
  assert.deepEqual(plain(after), { ...chosen, ring: "velvet", logo: false });
  const { mat, edge, logo } = Layout.complete(after, "hall");
  assert.deepEqual([mat, edge, logo], ["black", "border", false]);
  for (const bad of [{ mat: "red" }, { edge: "wavy" }, { logo: "yes" }]) {
    assert.notEqual(Layout.problem(bad), "", JSON.stringify(bad));
    assert.deepEqual(plain(Layout.clean(bad)), {});
  }
});

test("a company brings the equipment it can afford", () => {
  const ring = ["led-apron", "led-posts", "led-barricade"];
  for (const show of Shows.all) {
    const { size } = Shows.promotions[show.country],
      ids = plain(Shows.equipment(show)),
      screens = ring.filter((id) => ids.includes(id));
    assert.ok(ids.every((id) => Object.hasOwn(State.PRODUCTION_MODULES, id)));
    // What stands on the stage is screens at a big company, screens over the door
    // and paint round it at a middling one's big nights, and all paint at a small one's.
    const scenery = ids.filter((id) => ["led-scenery", "led-crest"].includes(id));
    const usual = {
      national: ["led-scenery"],
      touring: show.kind === "weekly" ? [] : ["led-crest"],
      local: [],
    };
    const { venueTier: tier } = show;
    if (tier !== "school" && tier !== "hall") assert.deepEqual(scenery, usual[size], show.name);
    // The bigger the company, the bigger the ring. A local one makes do with 16 feet.
    const feet = { national: ["ring-20"], touring: ["ring-18"], local: [] };
    if (tier !== "school")
      assert.deepEqual(
        ids.filter((id) => /^ring-/.test(id)),
        tier === "hall" && size === "national" ? [] : feet[size],
        show.name,
      );
    if (size === "national") assert.deepEqual(screens, ring, `${show.name} has screens all round the ring`);
    else if (size === "touring")
      assert.deepEqual(screens, show.kind === "finale" ? ring.slice(0, 2) : [], show.name);
    else assert.deepEqual([screens, ids.includes("main-screen")], [[], false], show.name);
  }
});

test("a company you take over keeps its equipment, takes it everywhere it fits, and lets you leave it", () => {
  const people = new Map(JSON.parse(read("assets/scouting/directory.json")).map((w) => [w.id, w])),
    store = new Map();
  const localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, String(value)),
    removeItem: (key) => void store.delete(key),
  };
  const game = { addEventListener() {}, localStorage },
    career = vm.createContext({ window: game, console, localStorage, addEventListener() {} });
  game.window = game;
  const files = [
    "ringmaster-sim",
    "ringmaster-state",
    "world-art",
    "arena-layout",
    "calendar",
    "world-shows",
  ];
  for (const file of files) vm.runInContext(read(`ui/js/${file}.js`), career, { filename: file });
  const { RingmasterState: S, RingmasterProductionInventory: Gear, RingmasterCalendar: Calendar } = game;
  const take = (country) => {
    const { name } = World.promotions.find((p) => p.country === country);
    S.startCampaign(
      { brand_name: name, country, starting_cash: 200000 },
      game.RingmasterShows.career(country, people, name),
    );
    S.validateSave(plain(S.exportPrototypeSave()));
  };
  const using = (week = 1) => plain(Gear.preview(Calendar.dateFor(week)).items.map((i) => [i.id, i.mode]));
  const all = [
    "stage-lamps",
    "main-screen",
    "led-apron",
    "led-posts",
    "led-barricade",
    "led-scenery",
    "ring-20",
  ].map((id) => [id, "owned"]);

  take("US");
  Calendar.setPlan(1, { venue: "home" });
  assert.deepEqual(using(), all);
  assert.equal(Gear.preview().hireCost, 0);
  assert.equal(S.getCampaignState().cash, 200000, "nothing was paid for it");
  // A school hall has room for the lamps alone, and the show can still go on.
  Calendar.setPlan(1, { venue: "hall" });
  assert.deepEqual(using(), all.slice(0, 1));
  assert.deepEqual(plain(Gear.preview().problems), []);
  Calendar.setPlan(1, { venue: "home" });
  Gear.remove("led-posts");
  assert.deepEqual(
    using(),
    all.filter(([id]) => id !== "led-posts"),
    "left out tonight, with the rest still there",
  );
  Calendar.setPlan(2, { venue: "home" });
  assert.deepEqual(using(2), all, "and back again next week");
  assert.throws(() => Gear.buy("led-apron"), /already owned/);

  take("CA");
  Calendar.setPlan(1, { venue: "home" });
  assert.deepEqual(using(), [...all.slice(0, 2), ["ring-18", "owned"]]);
  take("NZ");
  assert.deepEqual(using(), []);
  // Your own promotion still chooses what to use week by week.
  S.startCampaign({ brand_name: "Fictional Foundry", starting_cash: 200000 });
  Gear.buy("stage-lamps");
  assert.deepEqual(using(), [["stage-lamps", "owned"]]);
  assert.deepEqual(using(2), []);
});
