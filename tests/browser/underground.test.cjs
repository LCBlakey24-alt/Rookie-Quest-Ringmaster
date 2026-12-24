// The underground leagues: six rough places, their own wrestlers, and no money. What a league is,
// and what stands round its ring.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.join(__dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const load = (file) => import(path.join(root, "ui/js", file));

const writes = [];
const window = {
  addEventListener() {},
  localStorage: { getItem: () => null, setItem: (key) => writes.push(key), removeItem: () => {} },
};
const context = vm.createContext({ window, console, localStorage: window.localStorage });
window.window = window;
for (const file of [
  "world-art",
  "arena-layout",
  "ringmaster-state",
  "ringmaster-sim",
  "sponsors",
  "world-shows",
  "underground",
])
  vm.runInContext(read(`ui/js/${file}.js`), context, { filename: file });
const { RingmasterUnderground: Under, RingmasterShows: Shows, RingmasterArenaLayout: Layout } = window;
const people = new Map(JSON.parse(read("assets/scouting/directory.json")).map((w) => [w.id, w]));
const plain = (value) => JSON.parse(JSON.stringify(value));
const leagues = Object.values(Under.leagues);
const nights = Under.all.map((one) => ({
  one,
  league: Under.leagues[one.league],
  ...Under.night(one, people),
}));

test("six leagues, each in a place of its own, and two of each kind of ring", async () => {
  const { dens } = await load("den-plan.mjs");
  assert.equal(leagues.length, 6);
  assert.deepEqual(leagues.map((l) => l.place).sort(), Object.keys(dens).sort());
  const kinds = {};
  for (const { frame } of leagues) kinds[frame] = (kinds[frame] ?? 0) + 1;
  assert.deepEqual(kinds, { open: 2, cage: 2, ropes: 2 });
  for (const key of ["name", "short", "code"]) assert.equal(new Set(leagues.map((l) => l[key])).size, 6);
  const companies = vm.runInContext("RingmasterWorld", context).promotions.flatMap((p) => [p.name, p.short]);
  for (const { name, short } of leagues) assert.ok(!companies.includes(name) && !companies.includes(short));
  for (const l of leagues) assert.match(l.about, /^[A-Z].+\.$/);
});

test("eight wrestlers to a league, none of them signed to a company, and nobody in two", () => {
  const signed = new Set(Object.values(Shows.promotions).flatMap((p) => plain(p.roster).flat()));
  const seen = new Set();
  for (const { name, roster, best } of leagues) {
    const ids = plain(roster).flat();
    assert.equal(ids.length, 8, name);
    assert.ok(ids.includes(best), name);
    for (const id of ids) {
      assert.ok(people.has(id), `${name}: ${id}`);
      assert.ok(!signed.has(id), `${name}: ${id} has a contract somewhere else`);
      assert.ok(!seen.has(id), `${id} is in two leagues`);
      seen.add(id);
    }
  }
});

test("a night is three finished matches, the same every time, and touches no career", () => {
  for (const { one, league, card, roster } of nights) {
    assert.deepEqual(plain({ card, roster }), plain((({ show, ...rest }) => rest)(Under.night(one, people))));
    assert.equal(card.length, 3);
    const seen = card.flatMap((m) => plain(m.participantIds));
    assert.equal(new Set(seen).size, 6, `${one.name}: nobody wrestles twice`);
    const own = plain(league.roster).flat();
    card.forEach((m, i) => {
      assert.ok(seen.every((id) => own.includes(id)));
      assert.equal(m.winnerId, one.bouts[i][0], `${one.name}: the winner is the one written down`);
      assert.equal(people.get(m.winnerId).name, m.winner);
      assert.equal(m.venueTier, "school");
      assert.deepEqual([m.matchContext.frame, m.matchContext.concrete], [league.frame, true]);
      assert.ok(!/undefined|RM\d/.test(m.participants + one.line));
    });
  }
  // The first name on the card doesn't give the winner away.
  const first = nights.flatMap(({ card }) => card.map((m) => m.participantIds[0] === m.winnerId));
  assert.ok(
    first.filter(Boolean).length > 9 && first.filter(Boolean).length < 27,
    `${first.filter(Boolean).length}`,
  );
  assert.deepEqual(writes, []);
  // Rougher hands than in the smallest companies.
  const mean = (cards) => {
    const all = cards.flatMap((card) => card.flatMap((m) => m.matchContext.workers.map((w) => w.technique)));
    return all.reduce((a, b) => a + b) / all.length;
  };
  const local = Shows.all.filter((s) => Shows.promotions[s.country].size === "local");
  const [here, there] = [nights.map((n) => n.card), local.map((s) => Shows.night(s, people).card)].map(mean);
  assert.ok(here < there - 5, `${here} and ${there}`);
});

test("no money: no stage, screens, lights, fireworks, sponsors or equipment", async () => {
  const { tierOf, hallFor } = await load("ringside-rooms.mjs"),
    { ringSize } = await load("ring-plan.mjs");
  for (const { one, card, show } of nights) {
    assert.equal(tierOf(show), "school", one.name);
    assert.equal(hallFor(show), show.arena.place, one.name);
    assert.equal(ringSize(show), 16, one.name);
    assert.deepEqual(plain([show.productionModules.items, show.sponsors]), [[], {}]);
    assert.equal(show.arena.fireworks, "none");
    const { place, frame, ...choice } = plain(show.arena);
    assert.equal(Layout.problem(choice, "school") ?? "", "", one.name);
    const format = one.kind === "big" ? "Pay-per-view" : "Weekly show";
    for (const m of card) assert.equal(m.eventFormat, format);
  }
});

test("a career can't book an underground place or take the ropes down", () => {
  const cleaned = plain(Layout.clean({ ringside: 3, place: "warehouse", frame: "cage" }));
  assert.equal(cleaned.place, undefined);
  assert.equal(cleaned.frame, undefined);
});

test("each league has a logo, lettering and pictures of its own, small and credited", async () => {
  const { brandOf, leagues: looks } = await load("show-brands.mjs"),
    { patterns } = await load("show-patterns.mjs");
  assert.deepEqual(Object.keys(looks).sort(), leagues.map((l) => l.code).sort());
  const credits = read("assets/fonts/CREDITS.md"),
    fonts = new Set();
  for (const { code, name, place, short, shows } of leagues) {
    const file = code.toLowerCase();
    const brand = brandOf({ brand: code, promotion: name, name: shows[0].name });
    assert.deepEqual([brand.id, brand.short], [code, short]);
    assert.ok(Object.hasOwn(patterns, brand.pattern), code);
    const font = fs.readFileSync(path.join(root, `assets/fonts/${file}.woff2`));
    assert.equal(font.toString("latin1", 0, 4), "wOF2", code);
    assert.ok(font.length < 70000, `${code} ${font.length} bytes`);
    assert.ok(credits.includes(`${file}.woff2`), `${code} is credited`);
    fonts.add(font.toString("base64"));
    for (const picture of [`promotions/${file}`, `arenas/${place}`, ...shows.map((s) => `shows/${s.id}`)]) {
      const bytes = fs.readFileSync(path.join(root, `assets/world/${picture}.webp`));
      assert.equal(bytes.toString("latin1", 8, 12), "WEBP", picture);
      assert.ok(bytes.length < 260000, `${picture} ${bytes.length} bytes`);
    }
  }
  assert.equal(fonts.size, 6);
});

test("the name on the cloth is sprayed: the initials, and nothing printed", async () => {
  const art = await load("ring-art.mjs"),
    { brandOf } = await load("show-brands.mjs");
  const words = [];
  const ctx = new Proxy(
    { font: "10px Arial" },
    {
      get: (own, key) => {
        if (key === "measureText")
          return (text) => ({ width: 6 * String(text).length, actualBoundingBoxAscent: 7 });
        if (key in own) return own[key];
        if (String(key).startsWith("create")) return () => ({ addColorStop() {}, setTransform() {} });
        return (text) => void (key === "fillText" && words.push(text));
      },
      set: (own, key, value) => ((own[key] = value), true),
    },
  );
  for (const { code, name, short } of leagues) {
    words.length = 0;
    const brand = brandOf({ brand: code, promotion: name, name: "A Night" });
    const design = { name: "A NIGHT", accent: "#d0492e", second: "#f0ead8", brand };
    art.printPromotion(ctx, art.panel.width, art.panel.height, design);
    assert.deepEqual([...new Set(words)], [short], code);
  }
});
