const test = require("node:test");
const assert = require("node:assert/strict");

// The title and the commentary under a 3D match have to say what is on screen.
const { M, booked, beatsOf } = require("./pair-stage.cjs");

const pairs = [
  ["Striker", "Brawler"],
  ["Powerhouse", "High Flyer"],
  ["Technician", "Powerhouse"],
  ["High Flyer", "Technician"],
];
const runs = pairs.flatMap((styles) =>
  [3, 4, 5, 6].map((week) => {
    const m = booked(styles, 3);
    m.context.week = week;
    return M.program(m, true);
  }),
);
const each = (key) => runs.flatMap((run) => beatsOf(run, key).map((beat) => ({ run, beat })));
// What is on screen `dt` seconds from the landing.
const near = ({ run, beat }, dt) => run.at(beat.start + beat.landing * beat.length + dt);

test("a string of strikes names each one as it lands, and never goes back to the general title", () => {
  let strings = 0;
  for (const key of ["flurry", "body", "counter"])
    for (const { run, beat } of each(key)) {
      const shown = [];
      for (let u = 0; u < 0.999; u += 0.004) {
        const { label } = run.at(beat.start + u * beat.length);
        if (label !== shown.at(-1)) shown.push(label);
      }
      assert.equal(shown[0], beat.title);
      assert.equal(shown.lastIndexOf(beat.title), 0, shown.join(" > "));
      assert.ok(shown.length <= beat.hits.length + 1, shown.join(" > "));
      strings++;
    }
  assert.ok(strings > 20);
});

test("a rope break is not followed by getting up, because nobody went down", () => {
  const locks = each("wristlock");
  assert.ok(locks.length);
  for (const { run, beat } of locks)
    for (const u of [0.64, 0.8, 0.97])
      assert.equal(run.at(beat.start + u * beat.length).label, "Rope break!");
  const { run, beat } = each("cover")[0];
  assert.equal(run.at(beat.start + 0.9 * beat.length).label, "Back to their feet");
});

test("each lift has its own words, in step with the hold, the lift and the landing", () => {
  const words = {
    suplex: { "-2.4": /hooks the head/, "-0.8": /straight up/, 0.4: /vertical suplex/ },
    chokeslam: { "-3.5": /by the throat/, "-2.4": /by the throat/, "-0.7": /into the air/, 0.4: /chokeslam/ },
    classic: { "-2.6": /doubles .* over/, "-1": /shoulder high/, 0.4: /with a powerbomb/ },
    popup: { "-3.4": /charges at/, "-1.5": /up out of the charge/, 0.4: /pop-up powerbomb/ },
  };
  const seen = new Set();
  for (const key of ["suplex", "chokeslam", "powerbomb"])
    for (const at of each(key)) {
      const name = key === "powerbomb" ? at.beat.form || "classic" : key;
      if (!words[name]) continue;
      seen.add(name);
      for (const [dt, line] of Object.entries(words[name])) assert.match(near(at, +dt).desk.line, line);
      if (name === "popup") assert.equal(at.beat.title, "Pop-up powerbomb");
      for (let dt = -5; dt < 1; dt += 0.1)
        assert.doesNotMatch(near(at, dt).desk.line, /gets underneath/, `${name} at ${dt.toFixed(1)}`);
    }
  assert.deepEqual([...seen].sort(), Object.keys(words).sort());
});

test("a standing dropkick is not described as a run", () => {
  const kicks = each("dropkick");
  assert.ok(kicks.length);
  for (const at of kicks)
    for (let u = 0; u < at.beat.landing; u += 0.02)
      assert.doesNotMatch(at.run.at(at.beat.start + u * at.beat.length).desk.line, /speed/);
});

test("the words over the 3D picture never name a move, and the count and the result stay", () => {
  // Every title an exchange can have, every blow, and the names of moves the
  // commentary uses.
  const titles = new Set(runs.flatMap((run) => run.chapters.map((c) => c.title)));
  const moves =
    /suplex|slam|powerbomb|cutter|spinebuster|driver|dropkick|clothesline|headlock|sunset|armbar|wristlock|\bjab|\bcross\b|chop\b|front kick|high kick|flying knee|a knee|tie-up|reversal ·/i;
  const events = new Set();
  let named = 0,
    exchanges = 0;
  for (const run of runs) {
    for (let time = 0; time < run.duration; time += 0.1) {
      const { event, label, beat, desk } = run.at(time);
      assert.equal(typeof event, "string");
      assert.doesNotMatch(event, moves, `at ${time.toFixed(1)}`);
      // Without the lead of a move's name the line still says something.
      if (desk) {
        assert.ok(desk.view.length > 8 && !/undefined/.test(desk.view));
        assert.doesNotMatch(desk.view, moves, desk.view);
        if (desk.view !== desk.line) named++;
      }
      if (event) {
        assert.ok(event === label || beat?.form, `${event} / ${label}`);
        events.add(event.replace(/\d+$/, "#"));
      } else exchanges++;
      if (beat?.key) assert.ok(!event || !titles.has(event), event);
    }
  }
  assert.ok(named > 100 && exchanges > 1000);
  for (const kept of ["Cover!", "One…", "Two…", "Kickout!", "Rope break!", "ONE", "TWO"])
    assert.ok(events.has(kept), kept + " is still called");
});
