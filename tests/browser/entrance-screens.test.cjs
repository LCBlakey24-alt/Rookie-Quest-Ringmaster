const assert = require("node:assert/strict");
const test = require("node:test");

// The building's screens: what is on them at each moment, and how a match's
// pictures are loaded and painted. Images and 2D paint commands are stand-ins
// that record what they were asked for; nothing needs a GPU.
const brick = { uid: "RM004", name: "Brick Hollow", look: { style: "Powerhouse", gear: "#8d1d2c" } };
const kit = { uid: "RM108", name: "Kit Sable", look: { style: "Striker", gear: "#1c6f8f" } };
const night = { name: "Friday Night Collision", week: 7, colour: "#d4af37" };
const walking = (s, side = 0) => ({ beat: { walk: side, length: 7 }, u: s / 7, time: 1.5 + 7 * side + s });
const between = (from, to, step) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

// What a canvas shows, followed through the canvases drawn onto it.
const written = new Map();
async function setup(t, { fail = [] } = {}) {
  written.clear();
  const jobs = [];
  const ctx = (canvas) =>
    new Proxy(
      {
        measureText: (text) => ({ width: String(text).length * 90 }),
        fillText: (text) => note(canvas).words.add(text),
        strokeText: (text) => note(canvas).words.add(text),
        drawImage: (img, ...at) => {
          jobs.push({ canvas, img, at });
          note(canvas).inside.add(img);
        },
      },
      {
        get: (own, key) =>
          own[key] ?? (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}),
        set: () => true,
      },
    );
  const note = (canvas) => {
    if (!written.has(canvas)) written.set(canvas, { words: new Set(), inside: new Set() });
    return written.get(canvas);
  };
  globalThis.document = {
    createElement: () => {
      const canvas = {};
      const own = ctx(canvas);
      canvas.getContext = () => own;
      return canvas;
    },
  };
  globalThis.Image = class {
    set src(value) {
      this.url = value;
      const bad = fail.find((f) => value.includes(f.src));
      if (bad?.never) return;
      setTimeout(() => {
        this.naturalWidth = bad ? 0 : value.includes("page-") ? 1600 : 438;
        this.naturalHeight = this.naturalWidth;
        (bad ? this.onerror : this.onload)();
      });
    }
    get src() {
      return this.url;
    }
  };
  globalThis.window = {
    RingmasterTalent: {
      numberOf: (id) => Number(id.slice(2)),
      portrait: (id) =>
        id === "RM004"
          ? { photo: true, sheet: `talent/${id}.webp` }
          : { sheet: `page-${Math.floor((Number(id.slice(2)) - 1) / 100)}.webp` },
    },
  };
  t.after(() => ["document", "Image", "window"].forEach((key) => delete globalThis[key]));
  const video = await import("../../ui/js/ringside-video.mjs");
  const match = await import("../../ui/js/match-graphics.mjs");
  const fx = await import("../../ui/js/ringside-stagefx.mjs");
  const reel = await import("../../ui/js/show-reel.mjs");
  const graphics = await import("../../ui/js/show-graphics.mjs");
  const T = await import("../../ui/vendor/three/three.module.min.js");
  return { ...video, ...match, ...fx, ...reel, ...graphics, T, jobs };
}
// Every word that has gone onto a canvas, however many canvases it came through.
function words(canvas, seen = new Set()) {
  if (seen.has(canvas)) return [];
  seen.add(canvas);
  const own = written.get(canvas);
  return own ? [...own.words, ...[...own.inside].flatMap((c) => words(c, seen))] : [];
}

test("the screens show whoever is on the ramp, then the match, and the winner only after the bell", async (t) => {
  const { programme, finishTiming } = await setup(t);
  const bell = finishTiming.bell;
  for (const winner of [0, 1]) {
    const m = { teams: [[brick], [kit]], winner };
    for (const side of [0, 1]) {
      let last = 0;
      for (let i = 0; i <= 420; i++) {
        const { under, over, weight } = programme(m, walking(i / 60, side), 0, { bell });
        assert.deepEqual([under.card, over.card, over.team], ["versus", "package", side]);
        assert.ok(weight >= 0 && weight <= 1);
        assert.ok(Math.abs(weight - last) < 0.06, "wipes on and off, never cuts");
        if (i / 60 > 0.46 && i / 60 < 6.29) assert.equal(weight, 1);
        last = weight;
      }
      assert.equal(last, 0, "back to the match before the next entrance");
    }
    // Nothing on a screen gives the result away before the bell.
    for (const at of between(0, bell - 0.02, 0.02)) {
      const { under, over } = programme(m, { t: at, time: at }, at, { bell });
      assert.ok(under.card !== "winner" && over?.card !== "winner", "winner at " + at);
    }
    for (const beat of [{ key: "suplex" }, { key: "cover", attempt: {} }])
      for (const clock of between(16, 200, 0.5)) {
        const { under, over } = programme(m, { beat, u: 0.9, time: clock }, 30, { bell });
        assert.ok(under.card !== "winner" && over?.card !== "winner", "winner during a hold");
      }
    const after = (at) => programme(m, { time: 90 + at }, bell + at, { bell });
    assert.deepEqual([after(0).over, after(0).weight], [{ card: "winner", team: winner, s: 0 }, 0]);
    assert.equal(after(1).weight, 1);
  }
  const draw = programme({ teams: [[brick], [kit]], winner: -1 }, { time: 90 }, 60, { bell });
  assert.ok(draw.under.card !== "winner" && draw.over?.card !== "winner", "a draw names nobody");
  assert.equal(programme({ winner: 0 }, { practice: {} }, 30, { bell }).under.card, "title");
});

test("a package builds picture by picture and never becomes a flicker", async (t) => {
  const { cuts, least, wipe, pictureAt, stutter, loop, programme, change } = await setup(t);
  assert.equal(cuts.length, 7);
  assert.ok(least >= 0.6 && wipe >= 0.2);
  cuts.slice(1).forEach((at, i) => assert.ok(at - cuts[i] >= least - 1e-9, "cut " + i));
  let shot = -1;
  for (const s of between(0, 7, 1 / 60)) {
    const now = pictureAt(s);
    assert.ok(now.shot === shot || now.shot === shot + 1, "no picture is skipped or comes back");
    if (now.shot > shot && shot >= 0) assert.ok(now.shown < 0.2, "a wipe, not a cut");
    shot = now.shot;
  }
  assert.equal(shot, 6, "the last picture holds to the end");
  // Without motion one picture stays up the whole way.
  for (const s of between(0, 7, 0.1)) assert.deepEqual(pictureAt(s, false), { shot: 6, since: 1, shown: 1 });
  assert.deepEqual(
    [0, 0.13, 0.15, 0.29, 5].map((s) => stutter(s)),
    [0, 0, 1, 2, 3],
  );
  // Between the bells every card gets a proper turn and leads into the next.
  for (const [, length] of loop) assert.ok(length >= 5 * change);
  const m = { teams: [[brick], [kit]], winner: 0 };
  for (const sponsor of [true, false]) {
    let last;
    const seen = new Set();
    for (const clock of between(15.5, 120, 1 / 30)) {
      const now = programme(m, { beat: { key: "suplex" }, u: 0.5, time: clock }, clock, {
        bell: 23,
        sponsor,
      });
      const front = (now.weight < 0.5 && now.over ? now.under : (now.over ?? now.under)).card;
      seen.add(front);
      if (last && now.over?.card === last.over?.card && now.over)
        assert.ok(Math.abs(now.weight - last.weight) < 0.07, "a fade at " + clock);
      if (last && now.over && last.over && now.over.s < last.over.s)
        assert.equal(now.under.card, last.over.card, "the next card comes over the last at " + clock);
      last = now;
    }
    assert.deepEqual([...seen].sort(), ["noise", ...(sponsor ? ["sponsor"] : []), "title", "versus"]);
  }
});

test("each screen is painted in its own shape with the right names, and never the week", async (t) => {
  const { videoFeed, shapes, programme, jobs } = await setup(t);
  const feed = videoFeed(
    { ...night, ringSponsor: { name: "Ironjaw Tools", colour: "#b3261e" } },
    { motion: true },
  );
  // The two pictures for scenery made of screens have a test of their own.
  const boards = Object.keys(shapes).filter((shape) => !["stage", "home"].includes(shape));
  const maps = Object.fromEntries(boards.map((shape) => [shape, feed.screen(shape)]));
  maps.board = feed.screen(4.4);
  assert.equal(feed.screen(4.45), maps.board, "boards of nearly one shape share a picture");
  assert.equal(feed.screen("wall"), maps.wall);
  for (const [shape, [width, height]] of boards.map((shape) => [shape, shapes[shape]]))
    assert.deepEqual([maps[shape].image.width, maps[shape].image.height], [width, height]);
  assert.equal(shapes.wall[0] / shapes.wall[1], 16 / 9);
  assert.equal(shapes.banner[0] / shapes.banner[1], 9 / 16);
  const m = { teams: [[brick], [kit]], winner: 1, label: "Singles" };
  const commit = await feed.load(m);
  const clean = () => Object.values(maps).forEach((map) => written.delete(map.image));
  const show = (sample, t0 = 0) => (
    clean(),
    feed.animate(programme(m, sample, t0, { bell: 23.18, sponsor: true }))
  );
  // Until the match goes on air the screens have only the show.
  show(walking(3));
  for (const [shape, map] of Object.entries(maps)) {
    const text = words(map.image).join(" ");
    assert.match(text, /FRIDAY|COLLISION|LIVE TONIGHT/, shape);
    assert.doesNotMatch(text, /HOLLOW|SABLE/, shape);
  }
  commit();
  for (const [side, name, other] of [
    [0, "HOLLOW", "SABLE"],
    [1, "SABLE", "HOLLOW"],
  ]) {
    show(walking(6, side));
    for (const [shape, map] of Object.entries(maps)) {
      const text = words(map.image).join(" ");
      assert.match(text, new RegExp(name), shape);
      assert.doesNotMatch(text, new RegExp(other), shape + " names nobody else");
    }
  }
  for (const [at, expected] of [
    // A short board has one line of it up at a time.
    [1, /HOLLOW[^]*SABLE/],
    [16, /HOLLOW[^]*SABLE|SINGLES$/],
    [25, /FRIDAY|COLLISION|LIVE TONIGHT$/],
    [34, /HOLLOW[^]*SABLE|SINGLES$/],
    [41, /IRONJAW/],
    [55, /NOISE/],
  ]) {
    show({ time: at, beat: at > 16 ? { key: "suplex" } : undefined, u: 0.5 }, at);
    for (const [shape, map] of Object.entries(maps))
      assert.match(words(map.image).join(" "), expected, shape + " at " + at);
  }
  show({ time: 90 }, 26);
  for (const map of Object.values(maps)) assert.match(words(map.image).join(" "), /SABLE/);
  // No real show tells its crowd what week of the season it is.
  for (const canvas of written.keys()) assert.doesNotMatch(words(canvas).join(" "), /\bWEEK\b/i);
  // Nor what kind of wrestler somebody is: that is for the office. Every
  // picture of both packages, on every shape of screen.
  for (const side of [0, 1])
    for (const s of between(0.1, 6.9, 0.2)) {
      show(walking(s, side));
      for (const canvas of written.keys())
        assert.doesNotMatch(words(canvas).join(" "), /power|house|strik/i, `side ${side} at ${s.toFixed(1)}`);
    }
  // A picture is cropped to fit, never stretched.
  const photos = jobs.filter(({ img }) => img.src);
  assert.ok(photos.length > 10);
  for (const { at } of photos)
    if (at.length === 8) assert.ok(Math.abs(at[2] / at[6] - at[3] / at[7]) < 1e-9, "same scale both ways");
});

test("scenery made of screens shows the event until an entrance, or the result, takes it over", async (t) => {
  const { videoFeed, programme, takenBy, opening, finishTiming, jobs } = await setup(t);
  const { bell } = finishTiming;
  const m = { teams: [[brick], [kit]], winner: 1 };
  for (const side of [0, 1]) {
    // It opens out in a second or so and is gone before the next one starts.
    let last = 0;
    for (const s of between(0, 7, 1 / 60)) {
      const taken = takenBy(programme(m, walking(s, side), 0, { bell }));
      assert.ok(taken >= 0 && taken <= 1 && Math.abs(taken - last) < 0.06, `slowly at ${s}`);
      if (s > opening && s < 6.2) assert.equal(taken, 1, "all of it at " + s);
      last = taken;
    }
    assert.equal(last, 0);
  }
  for (const clock of between(16, 120, 0.25))
    assert.equal(takenBy(programme(m, { beat: { key: "suplex" }, time: clock }, 20, { bell })), 0);
  assert.equal(takenBy(programme(m, { time: 90 }, bell, { bell })), 0);
  assert.equal(takenBy(programme(m, { time: 93 }, bell + 3, { bell })), 1);
  assert.equal(takenBy(undefined), 0);

  const feed = videoFeed(night, { motion: true });
  const stage = feed.screen("stage"),
    home = feed.screen("home");
  const at = (sample, t0 = 0) => {
    written.delete(stage.image);
    jobs.length = 0;
    const before = [stage.version, home.version];
    feed.animate(programme(m, sample, t0, { bell }));
    return [stage.version - before[0], home.version - before[1]];
  };
  // Before the match is on air there is nobody to show.
  assert.deepEqual(at(walking(3)), [1, 1]);
  assert.deepEqual(words(stage.image), []);
  (await feed.load(m))();
  assert.deepEqual(at(walking(4)), [1, 1]);
  assert.match(words(stage.image).join(" "), /HOLLOW/);
  assert.doesNotMatch(words(stage.image).join(" "), /SABLE/);
  // The event's own artwork is painted once and has nothing written on it.
  assert.deepEqual(at(walking(5)), [1, 0]);
  assert.deepEqual(words(home.image), []);
  // Nothing is painted that nobody can see.
  assert.deepEqual(at({ beat: { key: "suplex" }, u: 0.5, time: 40 }, 20), [0, 0]);
  at({ time: 93 }, bell + 3);
  assert.match(words(stage.image).join(" "), /SABLE[^]*WINNER|WINNER[^]*SABLE/);
  // Beside a screen over the door there is one of them at each end of the stage,
  // the same after a seek.
  const middles = () => {
    at(walking(4.5));
    return jobs.filter(({ canvas }) => canvas === stage.image).map(({ at: spot }) => JSON.stringify(spot));
  };
  const middle = middles();
  feed.stand(0.1);
  at(walking(2));
  const beside = middles();
  assert.notDeepEqual(beside, middle);
  at(walking(1));
  assert.deepEqual(middles(), beside);
});

test("a paused match paints nothing and a seek paints the same picture", async (t) => {
  const { videoFeed, programme, jobs } = await setup(t);
  const feed = videoFeed(night, { motion: true });
  const map = feed.screen("wall");
  const m = { teams: [[brick], [kit]], winner: 1 };
  (await feed.load(m))();
  const at = (s) => {
    jobs.length = 0;
    feed.animate(programme(m, walking(s), 0, { bell: 23.18 }));
    return jobs.filter(({ canvas }) => canvas === map.image).map(({ img, at: where }) => [img, ...where]);
  };
  const first = at(2.4);
  assert.ok(first.length > 2);
  const { version } = map;
  assert.equal(at(2.4).length, 0, "nothing to paint while paused");
  assert.equal(at(2.401).length, 0, "nor within one step of the clock");
  assert.equal(map.version, version);
  assert.ok(at(2.6).length > 2);
  assert.ok(map.version > version);
  assert.deepEqual(at(2.4), first, "a seek back");
  // The next match can load while this one is still on air.
  const next = await feed.load({ ...m, teams: [[kit], [kit]] });
  at(3);
  written.delete(map.image);
  at(5);
  assert.match(words(map.image).join(" "), /HOLLOW/);
  next();
  written.delete(map.image);
  at(5);
  assert.doesNotMatch(words(map.image).join(" "), /HOLLOW/);
});

test("tag partners share a screen, and a missing or slow picture never stops the match", async (t) => {
  const { videoFeed, portraitOf, nameLines, showLines, programme } = await setup(t, {
    fail: [{ src: "RM004" }, { src: "page-1", never: true }],
  });
  assert.equal(await portraitOf("RM004"), null, "a broken picture");
  assert.equal(await portraitOf("RM108", 20), null, "a picture that never arrives");
  assert.equal(await portraitOf(""), null, "nobody to look up");
  const feed = videoFeed(night, { motion: true });
  const maps = ["wall", "strip", "banner", "ribbon", "apron"].map(feed.screen);
  const m = { teams: [[brick, { ...brick, name: "Kuro" }], [brick]], winner: 0 };
  // Photographs that could not be taken come back empty.
  (await feed.load(m, async () => [[null, null], [null]]))();
  feed.animate(programme(m, walking(5), 0, { bell: 23.18 }));
  for (const map of maps) {
    const text = words(map.image).join(" ");
    assert.match(text, /HOLLOW/);
    assert.match(text, /KURO/);
  }
  assert.deepEqual(nameLines("The Iron Duke"), ["THE IRON", "DUKE"]);
  assert.deepEqual(nameLines("Kuro"), ["", "KURO"]);
  assert.deepEqual(nameLines(undefined), ["", ""]);
  // A show with the company's initials in front keeps the rest of its name together.
  assert.deepEqual(showLines("LNM En Llamas"), ["LNM", "EN LLAMAS"]);
  assert.deepEqual(showLines("AWU Uproar"), ["AWU", "UPROAR"]);
  assert.deepEqual(showLines("No Safe Harbor"), ["NO SAFE", "HARBOR"]);
  assert.deepEqual(showLines("BIG CITY SLAM"), ["BIG CITY", "SLAM"]);
  assert.deepEqual(showLines("Kuro"), ["", "KURO"]);
});

test("the caption names whoever is walking out, in time with them, and nobody else", async (t) => {
  const { matchGraphics } = await setup(t);
  const { strap } = await import("../../ui/js/show-strap.mjs");
  const m = { teams: [[brick], [kit, { ...kit, name: "Ada Vane" }]], winner: 0 };
  const line = "MAKING THEIR WAY TO THE RING";
  const caption = (art, team, s) => {
    const canvas = document.createElement("canvas");
    const done = strap(canvas.getContext("2d"), art.kit, team, { s, length: 7, line });
    return { done, text: words(canvas).join(" ") };
  };
  const art = await matchGraphics(night, m, { motion: true });
  const one = caption(art, 0, 3),
    two = caption(art, 1, 3);
  assert.ok(one.done && two.done);
  assert.match(one.text, /BRICK HOLLOW/);
  assert.match(one.text, /MAKING THEIR WAY TO THE RING/);
  assert.doesNotMatch(one.text, /SABLE|Powerhouse/i);
  assert.match(two.text, /SABLE/);
  assert.match(two.text, /VANE/);
  assert.doesNotMatch(two.text, /HOLLOW/);
  // It slides in and is gone before the next picture. Without motion it is simply there.
  assert.equal(caption(art, 0, 0.1).text, "");
  assert.equal(caption(art, 0, 6.95).text, "");
  const still = await matchGraphics(night, m, { motion: false });
  for (const s of [0, 6.95]) assert.match(caption(still, 0, s).text, /BRICK HOLLOW/);
  assert.equal(caption(art, 2, 3).done, false, "nobody there");
});
