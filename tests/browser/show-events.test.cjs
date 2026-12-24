// The look of the 60 special events: a title in lettering of its own, an emblem, a pattern and two colours.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.join(__dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const load = (file) => import(path.join(root, "ui/js", file));

const storage = new Map();
const localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => void storage.set(key, String(value)),
  removeItem: (key) => void storage.delete(key),
};
const window = { addEventListener() {}, localStorage };
const context = vm.createContext({ window, console, localStorage });
window.window = window;
for (const file of ["world-art", "arena-layout", "ringmaster-state", "ringmaster-sim", "world-shows"])
  vm.runInContext(read(`ui/js/${file}.js`), context, { filename: file });
const { RingmasterShows: Shows, RingmasterState: State } = window;
const plain = (value) => JSON.parse(JSON.stringify(value));
const specials = Shows.all.filter((show) => show.kind !== "weekly");

test("every special event has a look, under the name it goes by", async () => {
  const { events, eventOf } = await load("show-events.mjs");
  assert.equal(specials.length, 60);
  assert.deepEqual(Object.keys(events).sort(), plain(specials.map((show) => show.id)).sort());
  for (const show of Shows.all)
    assert.equal(
      eventOf({ brand: show.country, name: show.name }),
      show.kind === "weekly" ? null : show.id,
      show.name,
    );
  // In a career it can be renamed. Then it goes out in the company's look.
  assert.equal(eventOf({ brand: "US", name: "Somewhere Else" }), null);
  assert.equal(eventOf({ brand: "CA", name: "Hit List" }), null);
  assert.equal(eventOf({ name: "Hit List" }), null);
});

test("no two events of a company share colours, and none borrows the company's own pair", () => {
  for (const [code, company] of Object.entries(plain(Shows.promotions))) {
    const pairs = company.shows.map((show) => (show.colours ?? company.colours).join().toLowerCase());
    assert.equal(new Set(pairs).size, 4, `${code}: ${pairs}`);
  }
});

test("every title's lettering ships with the game, small and with its author and licence", async () => {
  const { events } = await load("show-events.mjs"),
    credits = read("assets/fonts/CREDITS.md"),
    folder = path.join(root, "assets/fonts/events");
  assert.deepEqual(
    fs.readdirSync(folder).sort(),
    Object.keys(events)
      .map((id) => id + ".woff2")
      .sort(),
  );
  for (const id of Object.keys(events)) {
    const file = fs.readFileSync(path.join(folder, id + ".woff2"));
    assert.equal(file.subarray(0, 4).toString(), "wOF2", id);
    assert.ok(file.length < 40000, `${id} is ${file.length} bytes`);
    assert.ok(credits.includes(`events/${id}.woff2`), `${id} has its author and licence listed`);
  }
});

test("every emblem is closed shapes in known inks, inside its own box", async () => {
  const { emblems, inks } = await load("event-emblems.mjs"),
    { events } = await load("show-events.mjs");
  assert.deepEqual(Object.keys(emblems).sort(), Object.keys(events).sort());
  for (const [id, parts] of Object.entries(emblems))
    for (const [ink, ...shapes] of parts) {
      const name = ink.replace("*", "");
      assert.ok(name in inks || /^(a|b|hand|#[0-9a-f]{6})$/i.test(name), `${id}: ${ink}`);
      assert.ok(shapes.length, `${id} has an empty part`);
      for (const shape of shapes) {
        assert.ok(shape.length >= 3, `${id} has a shape with no inside`);
        for (const [x, y] of shape) assert.ok(Math.abs(x) <= 1.25 && Math.abs(y) <= 1.25, `${id} ${x},${y}`);
      }
    }
});

// Every mark a pattern makes, as text.
function drawing(pattern, w, h, look) {
  const calls = [];
  const note = (key, given) =>
    calls.push(
      `${String(key)} ${given.map((x) => (typeof x === "number" ? x.toFixed(4) : typeof x)).join(" ")}`,
    );
  const c = new Proxy(
    {},
    {
      get: (own, key) => (key in own ? own[key] : (...given) => note(key, given)),
      set: (own, key, value) => {
        own[key] = value;
        calls.push(`${String(key)}=${value}`);
        return true;
      },
    },
  );
  pattern(c, w, h, look);
  return calls;
}

test("patterns draw the same picture at the same moment, and only drift in between", async () => {
  const { eventPatterns } = await load("event-patterns.mjs"),
    { patterns } = await load("show-patterns.mjs"),
    { events } = await load("show-events.mjs");
  const all = { ...patterns, ...eventPatterns };
  for (const { name, pattern } of Object.values(events)) assert.ok(all[pattern], `${name}: ${pattern}`);
  for (const [name, pattern] of Object.entries(eventPatterns)) {
    const look = { one: "#111111", two: "#222222", u: 90, s: 3.2 };
    const first = drawing(pattern, 640, 180, look);
    assert.ok(first.length > 4, `${name} draws something`);
    assert.deepEqual(drawing(pattern, 640, 180, look), first, `${name} repeats exactly`);
    assert.ok(!first.some((call) => /NaN|Infinity/.test(call)), `${name} has a broken number`);
  }
});

test("in a career an event keeps its colours for as long as it keeps its name", async () => {
  const people = new Map(
    JSON.parse(read("assets/scouting/directory.json")).map((person) => [person.id, person]),
  );
  State.startCampaign(
    { brand_name: "American Wrestling Union", mode: "booker", country: "US", starting_cash: 150000 },
    Shows.career("US", people, "American Wrestling Union"),
  );
  const { weekly, first } = plain(State.getHouse().shows),
    company = plain(State.getHouse().colours);
  const pair = (name) => {
    const { colour, second } = State.showLook(null, name);
    return [colour, second];
  };
  assert.deepEqual(pair(weekly.name), company);
  assert.deepEqual(pair(first.name), first.colours);
  assert.notDeepEqual(first.colours, company);
  assert.deepEqual(pair("Hit List Two"), company);
  // A colour that isn't one would reach every screen, so the save is refused.
  const save = () => plain(State.exportPrototypeSave());
  State.validateSave(save());
  const bad = save();
  bad.keys[State.STORAGE_KEYS.brandProfile].house.shows.first.colours = ["red", "blue"];
  assert.throws(() => State.validateSave(bad), /colours of the company's shows/);
});
