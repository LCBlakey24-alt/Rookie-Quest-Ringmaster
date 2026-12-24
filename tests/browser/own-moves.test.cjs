// A signature move and a finisher for every wrestler: who has which, when they go to it in
// a match, and that neither ever changes how long a match is or who wins it.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const directory = require("../../assets/scouting/directory.json");
const { M, AI, booked, plain } = require("./pair-stage.cjs");

const source = fs.readFileSync("ui/js/ringside-ai.js", "utf8");
const listed = (name) => {
  const from = source.indexOf(`const ${name} = [`);
  return [...source.slice(from, source.indexOf("];", from)).matchAll(/"([^"]+)"/g)].map((m) => m[1]);
};
const styles = ["Striker", "Technician", "Powerhouse", "High flyer", "Brawler", "Showboat"];
const fight = (week, book = 6, change = {}) => {
  const m = { ...booked([styles[week % 6], styles[(week * 5 + 2) % 6]], book), ...change };
  m.context.week = week;
  m.winner = week % 2;
  return m;
};
const beatsIn = (run) => {
  const seen = new Map();
  for (const c of run.chapters) {
    const { beat } = run.at(c.at + 1e-6);
    if (beat?.key) seen.set(beat.start, beat);
  }
  return [...seen.values()].sort((a, b) => a.start - b.start);
};
const weeks = Array.from({ length: 40 }, (_, i) => i + 1);

test("every wrestler in the game has a signature and a finisher of their own", () => {
  const words = listed("coined"),
    closes = listed("closes");
  assert.equal(new Set(words).size, words.length, "a word is listed twice");
  const signatures = new Map(),
    finishers = new Map(),
    moves = new Set();
  for (const { id, name, style } of directory) {
    const { signature, finisher } = plain(AI.repertoire(id, style));
    assert.deepEqual(plain(AI.repertoire(id, style)), { signature, finisher }, name + " changes");
    const word = (text) => words.find((w) => text.startsWith(w + " "));
    assert.ok(word(signature.name) && word(finisher.name), `${name}: ${signature.name}, ${finisher.name}`);
    assert.notEqual(word(signature.name), word(finisher.name), name + " has one word for both");
    assert.ok(closes.includes(finisher.name.slice(word(finisher.name).length + 1)), finisher.name);
    assert.ok(signature.plain && finisher.plain && signature.key, name);
    // Nobody's move is named after themselves.
    for (const part of name.split(" "))
      for (const made of [signature.name, finisher.name])
        assert.ok(part.length < 3 || !made.split(" ").includes(part), `${name}: ${made}`);
    signatures.set(signature.name, (signatures.get(signature.name) ?? 0) + 1);
    finishers.set(finisher.name, (finishers.get(finisher.name) ?? 0) + 1);
    moves.add(signature.move);
  }
  // A thousand wrestlers, and no two of them share a name.
  assert.equal(signatures.size, directory.length, "two share a signature");
  assert.equal(finishers.size, directory.length, "two share a finisher");
  assert.equal(moves.size, 8, "a move nobody has: " + [...moves]);
});

test("what they are known for follows what they do", () => {
  const some = (style) =>
    new Set(directory.filter((w) => w.style === style).map((w) => AI.repertoire(w.id, style).signature.move));
  assert.ok(some("Powerhouse").has("chokeslam") && !some("Powerhouse").has("dropkick"));
  assert.ok(some("High flyer").has("dropkick") && !some("High flyer").has("chokeslam"));
  assert.ok(some("Technician").has("suplex"));
  for (const { id, style } of directory) {
    const way = AI.repertoire(id, style).finisher.plain;
    assert.equal(
      way,
      /fly|lucha/i.test(style)
        ? "dive off the top"
        : /strik|brawl/i.test(style)
          ? "running high kick"
          : "overhead slam",
    );
  }
  // Somebody the game has never heard of still gets both.
  const made = AI.repertoire("legacy:somebody new", "");
  assert.ok(made.signature.name && made.finisher.name);
});

test("each goes to their own move once, late on, and it is called by its name", () => {
  let signed = 0;
  for (const week of weeks) {
    const m = fight(week),
      run = M.program(m, true),
      beats = beatsIn(run);
    const theirs = beats.filter((b) => b.sign);
    signed += theirs.length;
    assert.ok(theirs.length <= 2, `week ${week}: ${theirs.length} signatures`);
    assert.equal(
      new Set(theirs.map((b) => b.offense)).size,
      theirs.length,
      `week ${week}: one of them twice`,
    );
    for (const b of theirs) {
      const who = m.teams[b.offense][0],
        own = AI.repertoire(who.uid, m.context.workers[b.offense].style).signature;
      assert.deepEqual(plain(b.sign), plain(own), `week ${week}`);
      assert.equal(b.key, own.key);
      if (own.form) assert.equal(b.form, own.form);
      assert.equal(b.ai.lead, b.offense, "it is theirs to hit");
      assert.ok(
        beats.indexOf(b) / beats.length > 0.6,
        `week ${week}: at ${beats.indexOf(b)} of ${beats.length}`,
      );
      // Not straight after another big one, and not one they have only just done.
      const before = beats.slice(0, beats.indexOf(b)).slice(-4);
      assert.ok(!before.some((x) => x.key === b.key), `week ${week}: ${b.key} again`);
      const early = run.at(b.start + 0.1 * b.length).desk,
        hit = run.at(b.start + (b.chase || b.charge ? b.hits[0][0] : b.landing) * b.length + 0.2).desk;
      assert.equal(early.line, `${who.name} calls for the ${own.name}!`);
      assert.equal(hit.line, `${who.name} hits the ${own.name}!`);
      // Nothing written over the 3D picture names a move.
      for (const { view } of [early, hit])
        assert.ok(!view.includes(own.name) && /signature/.test(view), view);
      // The building comes up for it.
      const at = b.start + b.landing * b.length;
      assert.ok(
        run.sounds.some((c) => c.sound === "crowd" && Math.abs(c.at - at) < 0.2 && c.options?.heat >= 0.95),
        `week ${week}: nobody cheers`,
      );
    }
  }
  assert.ok(signed >= 70, `only ${signed} in 40 matches`);
});

test("it is the hardest thing they have: nobody is straight back up from one", () => {
  const down = { theirs: [], others: [] },
    hurt = { theirs: [], others: [] };
  let played = 0,
    could = 0;
  for (const week of weeks)
    for (const b of beatsIn(M.program(fight(week), true))) {
      const s = b.down?.sides[1 - b.offense];
      if (b.sign) assert.ok(s, `week ${week}: up at once after the ${b.sign.name}`);
      if (!s || !["powerbomb", "chokeslam", "suplex", "rebound", "dropkick"].includes(b.key)) continue;
      const which = b.sign ? "theirs" : "others";
      down[which].push(s.up - b.landing * b.length);
      hurt[which].push(s.hurt);
      if (!b.sign) continue;
      assert.ok(
        s.up - b.landing * b.length >= 4.5,
        `week ${week}: up after ${s.up - b.landing * b.length} s`,
      );
      // The one who hit it lets the building know, unless they went down with them.
      if (!b.down.sides[b.offense] && b.ai.after[b.offense] >= 0.2) {
        could++;
        if (b.down.idle?.act === "taunt") played++;
        assert.ok(["taunt", "stalk"].includes(b.down.idle?.act), `week ${week}: ${b.down.idle?.act}`);
      }
    }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(mean(down.theirs) > mean(down.others) + 1.5, `${mean(down.theirs)} against ${mean(down.others)}`);
  // What they have taken is what throws the body about when it lands.
  assert.ok(
    mean(hurt.theirs) > mean(hurt.others) + 0.15,
    `${mean(hurt.theirs)} against ${mean(hurt.others)}`,
  );
  assert.ok(could > 40 && played > 0.8 * could, `${played} of ${could} play to the crowd`);
});

test("the finish is called by the winner's own name for it", () => {
  for (const week of weeks.slice(0, 12))
    for (const move of ["power", "kick", "aerial"]) {
      const m = fight(week, 6, { move }),
        run = M.program(m, true);
      const winner = m.teams[m.winner][0],
        { name } = AI.repertoire(winner.uid, m.context.workers[m.winner].style).finisher;
      const lines = [],
        views = [];
      for (let t = run.bell - 7.4; t < run.bell; t += 0.05) {
        const desk = run.at(t).desk;
        if (desk) (lines.push(desk.line), views.push(desk.view));
      }
      assert.ok(lines.includes(`${winner.name} calls for the ${name}!`), `${move}: never called for`);
      assert.ok(lines.includes(`${winner.name} hits the ${name}!`), `${move}: never hit`);
      assert.ok(
        lines.indexOf(`${winner.name} calls for the ${name}!`) <
          lines.indexOf(`${winner.name} hits the ${name}!`),
      );
      assert.ok(!views.some((v) => v.includes(name)), `${move}: named over the picture`);
      assert.ok(views.includes(`${winner.name} hits the finisher!`));
      // The count still gets its own lines.
      assert.ok(lines.at(-1).includes("presses the shoulders"), lines.at(-1));
    }
  // Nobody has a finisher in a draw or a disqualification.
  const draw = M.program(fight(3, 6, { finish: "DQ" }), true);
  for (let t = draw.bell - 7.4; t < draw.bell; t += 0.05)
    assert.ok(!/calls for|hits the/.test(draw.at(t).desk?.line ?? ""));
});

test("where there are no ropes nobody is sent into them for it", () => {
  for (const frame of ["open", "cage"])
    for (const week of weeks) {
      const m = fight(week, 6, { frame });
      for (const b of beatsIn(M.program(m, true)))
        if (b.sign)
          assert.ok(
            !["spinebuster", "clothesline"].includes(b.sign.move),
            `${frame}, week ${week}: ${b.sign.move}`,
          );
    }
});

test("an older show has neither, and a match is no longer or shorter for them", () => {
  for (const week of weeks.slice(0, 12)) {
    const now = M.program(fight(week), true);
    for (const book of [0, 3, 5]) {
      const run = M.program(fight(week, book), true);
      assert.ok(!beatsIn(run).some((b) => b.sign), `book ${book}`);
      for (let t = run.bell - 7.4; t < run.bell; t += 0.1)
        assert.ok(
          !/calls for|hits the/.test(run.at(t).desk?.line ?? ""),
          `book ${book}: ${run.at(t).desk?.line}`,
        );
      assert.equal(run.duration, now.duration);
      assert.equal(run.bell, now.bell);
      assert.deepEqual(plain(run.closing), plain(now.closing));
    }
    // The same match twice is the same match.
    assert.deepEqual(
      plain(beatsIn(M.program(fight(week), true)).map((b) => [b.key, b.form, b.sign?.name])),
      plain(beatsIn(now).map((b) => [b.key, b.form, b.sign?.name])),
    );
  }
});
