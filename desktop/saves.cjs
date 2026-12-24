// The career on disk. The game keeps its saves in the browser's storage, where a player cannot find
// them and Steam Cloud cannot copy them. This keeps one real file of the same values, and the one
// before it. A write that is cut short leaves the old file whole.
const fs = require("node:fs");
const path = require("node:path");

const FORMAT = 1;
const MINE = /^ringmaster_[a-z0-9_]+$/;

const clean = (values) =>
  Object.fromEntries(
    Object.entries(values || {}).filter(([key, value]) => MINE.test(key) && typeof value === "string"),
  );

function parse(text) {
  const saved = JSON.parse(text);
  if (saved?.game !== "ringmaster" || !saved.values || typeof saved.values !== "object")
    throw new Error("This is not a Ringmaster save.");
  if (saved.format !== FORMAT) throw new Error("This save is from a newer version of the game.");
  return clean(saved.values);
}

function saves(folder) {
  const file = path.join(folder, "career.json"),
    before = path.join(folder, "career.before.json");

  // Nothing at all yet is not a problem. A file that will not open is put aside, never written over.
  function read() {
    const problems = [];
    for (const from of [file, before]) {
      let text;
      try {
        text = fs.readFileSync(from, "utf8");
      } catch (error) {
        if (error.code !== "ENOENT") problems.push(error.message);
        continue;
      }
      try {
        return { values: parse(text), from: path.basename(from), problems };
      } catch (error) {
        problems.push(`${path.basename(from)}: ${error.message}`);
        let aside;
        for (let n = 1; !aside || fs.existsSync(aside); n++)
          aside = path.join(folder, `career.unreadable-${n}.json`);
        fs.renameSync(from, aside);
      }
    }
    return { values: null, from: null, problems };
  }

  let last = null;
  function write(values) {
    const text = JSON.stringify({ game: "ringmaster", format: FORMAT, values: clean(values) });
    if (text === last) return false;
    fs.mkdirSync(folder, { recursive: true });
    const fresh = file + ".new";
    const to = fs.openSync(fresh, "w");
    try {
      fs.writeFileSync(to, text);
      fs.fsyncSync(to);
    } finally {
      fs.closeSync(to);
    }
    if (fs.existsSync(file)) fs.copyFileSync(file, before);
    fs.renameSync(fresh, file);
    last = text;
    return true;
  }

  return { file, folder, read, write };
}

module.exports = { saves, clean };
