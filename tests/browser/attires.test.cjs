// What is on the ring gear: two colours, a print, and a name or a logo. Worked
// out from the shipped files, without a GPU.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const directory = require("../../assets/scouting/directory.json");

const context = vm.createContext({ window: { localStorage: { getItem: () => null, setItem() {} } } });
for (const file of ["ringmaster-state", "talent", "roster", "studio", "ringside-art"])
  vm.runInContext(fs.readFileSync("ui/js/" + file + ".js", "utf8"), context);
const { RingsideArt: A, RingmasterState: S } = context.window;
const everybody = directory.map(({ id, name, style }) => ({
  id,
  name,
  look: { ...A.appearance(id, style) },
}));

test("the wrestlers, the studio and the model all know the same prints, logos and lettering", async () => {
  const { prints } = await import("../../ui/js/ringside-wear.mjs");
  const { badgeNames } = await import("../../ui/js/wrestler-badges.mjs");
  assert.deepEqual([...A.prints], ["", ...prints]);
  assert.deepEqual(Object.keys(S.studioPrints), [...A.prints]);
  assert.deepEqual([...A.logos].sort(), [...badgeNames].sort());
  assert.deepEqual(Object.keys(S.studioLogos).sort(), [...badgeNames].sort());
  assert.deepEqual([...A.lettering], [...S.studioLettering]);
  assert.deepEqual([...A.letters], Object.keys(S.studioLetters));
  const credits = fs.readFileSync("assets/fonts/CREDITS.md", "utf8");
  for (const code of A.letters) {
    assert.ok(fs.existsSync(`assets/fonts/${code.toLowerCase()}.woff2`), code);
    assert.ok(credits.includes(`\`${code.toLowerCase()}.woff2\``), code + " has no credit");
  }
});

test("every logo is drawn inside its own square", async () => {
  const { badges } = await import("../../ui/js/wrestler-badges.mjs");
  for (const [name, shapes] of Object.entries(badges))
    for (const shape of shapes) {
      assert.match(shape, /^[~+]?M[\d .,\-MLHVCSQAaZhvz]+$/, name);
      // Arcs have radii and flags among their numbers, and those are small too.
      const numbers = shape.match(/-?\d+(\.\d+)?/g).map(Number);
      assert.ok(Math.max(...numbers) <= 100 && Math.min(...numbers) >= -97, name + " " + shape);
    }
});

test("everybody wears two colours, and what is printed on them can be read", async () => {
  const { contrast, inks, called } = await import("../../ui/js/ringside-marks.mjs");
  for (const { id, name, look } of everybody) {
    // Told apart by how light they are or, as teal and orange are, by the colour.
    const [a, b] = [look.gear, look.second].map((hex) => hex.match(/\w\w/g).map((v) => parseInt(v, 16)));
    const apart = Math.hypot(...a.map((v, i) => v - b[i]));
    assert.ok(contrast(look.gear, look.second) > 1.5 || apart > 70, `${id} ${look.gear} ${look.second}`);
    const { fill, rim } = inks(look);
    // It is edged all round, so it need not stand out from both of them.
    assert.ok(contrast(fill, rim) > 4, id + " lettering against its own edge");
    assert.ok(Math.max(contrast(fill, look.gear), contrast(fill, look.second)) > 3, id);
    const words = called(name);
    assert.match(words.name, /^[A-Z0-9'&]+$/, name);
    assert.match(words.initials, /^[A-Z0-9'&]{1,3}$/, name);
  }
  assert.deepEqual(called("Raven Blade"), { name: "BLADE", initials: "RB" });
  assert.deepEqual(called("L. Cross"), { name: "CROSS", initials: "LC" });
  assert.deepEqual(called("Tempest"), { name: "TEMPEST", initials: "T" });
  assert.deepEqual(called(undefined), { name: "", initials: "" });
  const count = (field) =>
    everybody.reduce((all, { look }) => ({ ...all, [look[field]]: (all[look[field]] ?? 0) + 1 }), {});
  assert.ok(count("lettering").Name > 500, "most have their name on");
  assert.ok(
    Object.values(count("print")).every((n) => n > 30 && n < 350),
    JSON.stringify(count("print")),
  );
});

test("every mark fits on its own part of the sheet, whatever they wear", async () => {
  const { gearMarks, sides } = await import("../../ui/js/ringside-marks.mjs");
  for (const wear of A.wears)
    for (const lettering of ["Name", "Initials", "Logo"])
      for (const layout of [0, 1, 2])
        for (const female of [false, true])
          for (const long of [false, true]) {
            const marks = gearMarks({ lettering, layout, badge: "bolt" }, wear, female, long);
            const what = [wear, lettering, layout, female, long].join();
            assert.ok(marks.length >= 5, what);
            if (lettering === "Name")
              assert.ok(
                marks.some((mark) => mark.what === "name" && mark.on === "back"),
                what,
              );
            for (const { on, x, y, tall, wide, turn } of marks) {
              const side = sides[on],
                [w, h] = turn ? [tall, wide] : [wide, tall];
              assert.ok(Math.abs(x) + w / 2 < side.wide / 2, what + " across");
              assert.ok(y - h / 2 > side.low && y + h / 2 < side.low + 1.16, what + " up");
            }
          }
  // Nobody who asked for nothing gets anything, nor does anybody from before this.
  assert.deepEqual(gearMarks({ lettering: "Plain", badge: "bolt" }, "Trunks"), []);
  assert.deepEqual(gearMarks({}, "Trunks"), []);
  // A logo nobody has drawn is left out for the name.
  assert.ok(gearMarks({ lettering: "Name", badge: "gone" }, "Tights").every((mark) => mark.what === "name"));
});
