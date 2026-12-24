// The desktop game's own parts that need no window: which files it ships, and saves on disk.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  test = require("node:test");
const { fileFor, ships, FOLDERS, typeOf } = require("../../desktop/files.cjs"),
  { saves } = require("../../desktop/saves.cjs");
const root = path.join(__dirname, "../..");
const folder = (t) => {
  const made = fs.mkdtempSync(path.join(os.tmpdir(), "ringmaster-"));
  t.after(() => fs.rmSync(made, { recursive: true, force: true }));
  return path.join(made, "saves");
};

test("an address opens the game's own files and nothing else", () => {
  const at = (address) => fileFor("game://ringmaster/" + address);
  assert.equal(at("ui/main_menu.html?new=1#top"), "ui/main_menu.html");
  assert.equal(at("ui/../assets/world/world-tour.jpg"), "assets/world/world-tour.jpg");
  for (const outside of [
    "",
    "ui",
    "ui/",
    "package.json",
    "docs/RINGSIDE.md",
    "desktop/main.cjs",
    "../../etc/passwd",
    "ui/%2e%2e/%2e%2e/etc/passwd",
    "ui/..%2f..%2fpackage.json",
    "ui/..%5c..%5cpackage.json",
    "ui/%00main_menu.html",
    "ui/%E0%A4%A",
    "ui/ragdoll_viewer.html",
  ])
    assert.equal(at(outside), null, outside);
  assert.equal(fileFor("not an address"), null);
});

test("every kind of file the game has is known, and only sources stay behind", () => {
  const left = [];
  for (const place of FOLDERS)
    for (const entry of fs.readdirSync(path.join(root, place), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const file = path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join("/");
      if (!ships(file)) left.push(file);
      else assert.ok(typeOf(file));
    }
  assert.ok(
    left.every((file) => /\.(md|txt|csv)$|LICENSE$|ui\/(brand_assets|ragdoll_viewer)\.html$/.test(file)),
    left.join(" "),
  );
});

test("a career is written whole, with the one before it kept", (t) => {
  const at = folder(t),
    disk = saves(at);
  assert.deepEqual(disk.read(), { values: null, from: null, problems: [] });
  assert.equal(disk.write({ ringmaster_week: "1", other: "no", ringmaster_odd: 3 }), true);
  assert.equal(disk.write({ ringmaster_week: "1" }), false, "the same again is not written");
  disk.write({ ringmaster_week: "2" });
  assert.deepEqual(saves(at).read(), { values: { ringmaster_week: "2" }, from: "career.json", problems: [] });
  assert.deepEqual(fs.readdirSync(at).sort(), ["career.before.json", "career.json"]);
});

test("a damaged career falls back to the one before, and is put aside", (t) => {
  const at = folder(t),
    disk = saves(at);
  disk.write({ ringmaster_week: "1" });
  disk.write({ ringmaster_week: "2" });
  const text = fs.readFileSync(disk.file, "utf8");
  fs.writeFileSync(disk.file, text.slice(0, 40));
  const read = saves(at).read();
  assert.deepEqual(
    [read.values, read.from, read.problems.length],
    [{ ringmaster_week: "1" }, "career.before.json", 1],
  );
  assert.equal(fs.readFileSync(path.join(at, "career.unreadable-1.json"), "utf8"), text.slice(0, 40));
  // Neither will open: nothing is invented, both are kept, and the next save starts clean.
  fs.writeFileSync(disk.file, "null");
  fs.writeFileSync(path.join(at, "career.before.json"), '{"game":"ringmaster","format":2,"values":{}}');
  const none = saves(at).read();
  assert.deepEqual([none.values, none.problems.length], [null, 2]);
  assert.match(none.problems[1], /newer version/);
  assert.equal(fs.readdirSync(at).filter((name) => name.includes("unreadable")).length, 3);
  saves(at).write({ ringmaster_week: "3" });
  assert.equal(saves(at).read().values.ringmaster_week, "3");
});

test("a save cut short leaves the last one alone", (t) => {
  const at = folder(t),
    disk = saves(at);
  disk.write({ ringmaster_week: "1" });
  fs.writeFileSync(disk.file + ".new", '{"game":"ringm');
  assert.equal(saves(at).read().values.ringmaster_week, "1");
  disk.write({ ringmaster_week: "2" });
  assert.equal(saves(at).read().values.ringmaster_week, "2");
});
