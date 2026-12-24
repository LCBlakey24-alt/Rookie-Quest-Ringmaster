const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

// The opening of a show: its running order, who and what it names, and the
// fireworks. Nothing here needs a canvas or a GPU.
const pyro = import("../../ui/js/show-pyro.mjs");
// Pictures are looked up by the page. None have loaded here.
const none = () => null;
const helpers = { image: none, fullBody: none, portrait: none, artwork: "hall.webp" };
const show = import("../../ui/js/show-opening.mjs").then((mod) => ({
  ...mod,
  opening: (info, matches, options) => mod.opening(info, matches, { ...helpers, ...options }),
}));
const venues = ["school", "hall", "fieldhouse", "theatre", "arena", "stadium"];
const person = (uid, name) => ({ uid, name, look: { gear: "#8d1d2c" } });
const [ada, ben, cat, dan, eve, fay] = ["Ada", "Ben", "Cat", "Dan", "Eve", "Fay"].map((n, i) =>
  person("RM00" + (i + 1), n + " Stand-in"),
);
const card = [
  {
    sides: [
      [ada, ben],
      [cat, dan],
    ],
    label: "Tag Team Match",
    title: false,
  },
  { sides: [[cat], [eve]], label: "Cage Match", title: false },
  { sides: [[eve], [fay]], label: "World Championship", title: true },
];
const night = { name: "Crown of Champions", colour: "#c9302c", venueTier: "arena", special: true };
// A stage in a hall of each size, as the 3D arena measures it.
const place = (size, roof) => ({
  deck: 0.285,
  front: -14.9,
  half: 5,
  back: -16.4,
  top: 5.6,
  roof,
  ramp: () => 0,
  end: -4.8,
  posts: [
    [2.5, 1.5, 2.5],
    [-2.5, 1.5, -2.5],
  ],
});
const roofs = [4.2, 5.4, 9, 14, 90];

test("the running order goes from the titles to the arena to the card, in every venue", async () => {
  const { opening, partAt, shotAt } = await show;
  const { shotStarts } = await pyro;
  for (const venueTier of venues)
    for (const special of [false, true])
      for (const matches of [card.slice(0, 1), card, Array(9).fill(card[0])]) {
        const { times, duration, size } = opening({ ...night, venueTier, special }, matches);
        assert.ok(times.night < times.name && times.name < times.arena && times.arena < times.card);
        assert.ok(times.card < times.main && times.main + 4 <= duration, "the full card stays up to be read");
        assert.ok(duration < 34, venueTier + " takes " + duration);
        assert.deepEqual(
          [0, times.arena - 0.01, times.arena, times.card - 0.01, times.card, duration].map((t) =>
            partAt(times, t),
          ),
          ["titles", "titles", "arena", "arena", "card", "card"],
        );
        // Each picture of the arena is held long enough to take in.
        const starts = shotStarts(size);
        starts.slice(0, -1).forEach((at, i) => {
          assert.deepEqual(shotAt(size, at + 0.01).shot, i);
          assert.ok(starts[i + 1] - at >= 2.4, venueTier + " shot " + i);
        });
      }
});

test("a special event has the longer titles and a big venue the bigger display", async () => {
  const { opening } = await show;
  const { pyroPlan, pyroSize } = await pyro;
  const length = (special) => opening({ ...night, special }, card).times.arena;
  assert.ok(length(true) > length(false));
  const fired = roofs.map((roof, size) => pyroPlan(size, place(size, roof)).length);
  assert.equal(fired[0], 0, "a training school's roof is too low for any");
  for (let size = 1; size < 5; size++) assert.ok(fired[size] > fired[size - 1], fired.join());
  assert.deepEqual(
    venues.map((v) => pyroSize[v]),
    [0, 1, 2, 2, 3, 4],
  );
});

test("the titles build to the main event and never name anyone twice", async () => {
  const { starsOf } = await show;
  assert.deepEqual(
    starsOf(card, 5).map((w) => w.name[0]),
    ["A", "C", "E", "F"],
  );
  assert.deepEqual(
    starsOf(card, 2).map((w) => w.name[0]),
    ["E", "F"],
  );
  assert.deepEqual(starsOf([], 5), []);
});

test("sparks stay under the roof, over the floor and out of the way of the walk", async () => {
  const { pyroPlan, sparkAt, sparks } = await pyro;
  roofs.forEach((roof, size) => {
    const plan = pyroPlan(size, place(size, roof));
    for (const { kind, x, z, at } of plan) {
      assert.ok(at >= 0.5, "the picture is up before the first goes off");
      if (kind === "gerb" && z < -5)
        assert.ok(Math.abs(x) > 1.7, "nothing burns in the doorway or on the ramp");
    }
    let highest = -9;
    for (const one of sparks(plan, 0.2))
      for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        const at = sparkAt(one, one.life * u);
        assert.ok(at.every(Number.isFinite));
        highest = Math.max(highest, at[1]);
      }
    assert.ok(highest < roof, `size ${size} reaches ${highest.toFixed(1)} m under a ${roof} m roof`);
  });
});

test("the hall is lit by one slow swell, never by each bang", async () => {
  const { pyroGlow, pyroPlan, shotStarts } = await pyro;
  for (let size = 1; size < 5; size++) {
    const plan = pyroPlan(size, place(size, roofs[size]));
    const line = [];
    for (let t = 0; t <= shotStarts(size).at(-1); t += 1 / 30) line.push(pyroGlow(plan, t));
    assert.ok(Math.max(...line) > 0.5 && Math.min(...line) >= 0 && Math.max(...line) <= 1);
    line.forEach((v, i) => i && assert.ok(Math.abs(v - line[i - 1]) < 0.08, "a step at " + i / 30));
    // Fewer than three rises and falls in any second.
    const turns = [];
    let last = line[0],
      way = 0;
    line.forEach((v, i) => {
      if (Math.abs(v - last) < 0.1) return;
      if (Math.sign(v - last) !== way) turns.push(i / 30);
      way = Math.sign(v - last);
      last = v;
    });
    for (const t of turns) assert.ok(turns.filter((at) => at >= t && at < t + 1).length < 3, "size " + size);
  }
});

test("the same plan always throws the same sparks", async () => {
  const { pyroPlan, sparkAt, sparks } = await pyro;
  const build = () => sparks(pyroPlan(3, place(3, 14)), 0.1);
  const one = build(),
    two = build();
  assert.deepEqual(one, two);
  assert.deepEqual(sparkAt(one[40], 0.3), sparkAt(two[40], 0.3));
});

test("sounds follow the pictures, in order and never in a burst", async () => {
  const { opening } = await show;
  const source = fs.readFileSync("ui/js/sound.js", "utf8");
  for (const venueTier of venues) {
    const { sounds, duration, times } = opening({ ...night, venueTier }, card);
    assert.ok(sounds.length);
    sounds.forEach(({ at, sound }, i) => {
      assert.ok(at >= 0 && at < duration);
      assert.ok(!i || at >= sounds[i - 1].at, "in order");
      assert.match(source, new RegExp(`\\b${sound}\\(ctx`), sound + " is a cue the game has");
    });
    const bangs = sounds.filter((s) => s.sound === "firework");
    assert.equal(bangs.length > 0, venueTier !== "school");
    bangs.forEach(({ at }, i) => {
      assert.ok(at > times.arena && at < times.card);
      assert.ok(!i || at - bangs[i - 1].at > 0.2, "each is heard on its own");
    });
  }
});

test("without motion it is three still pictures and no fireworks", async () => {
  const { opening, partAt } = await show;
  const still = opening(night, card, { motion: false });
  assert.deepEqual([still.times.arena, still.times.card, still.duration], [3, 6, 12]);
  assert.equal(still.sounds.filter((s) => s.sound === "firework").length, 0);
  assert.deepEqual(
    [0, 3, 6].map((t) => partAt(still.times, t)),
    ["titles", "arena", "card"],
  );
});

// What is written on every picture of it.
async function written(info, matches, options = {}) {
  const { opening } = await show;
  const words = new Set();
  const context = () =>
    new Proxy(
      {
        measureText: (text) => ({ width: String(text).length * 20 }),
        fillText: (text) => words.add(String(text)),
        strokeText: (text) => words.add(String(text)),
      },
      {
        get: (own, key) =>
          own[key] ?? (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}),
        set: () => true,
      },
    );
  globalThis.document = {
    createElement: () => {
      const own = context();
      return { getContext: () => own };
    },
  };
  try {
    const film = opening(info, matches, options);
    const parts = new Set();
    for (let t = 0; t <= film.duration; t += 0.2) parts.add(film.draw(context(), 1280, 720, t));
    return { words: [...words].join(" | "), parts: [...parts] };
  } finally {
    delete globalThis.document;
  }
}

test("it names the show, its stars and every match, and gives nothing away", async () => {
  const window = {
    RingmasterState: { studio: () => ({ wrestlers: [] }) },
    RingmasterTalent: { idOf: (w) => w?.id },
    RingsideArt: { appearance: (uid, role) => ({ style: role || "Striker", gear: "#335577" }) },
  };
  for (const file of ["ringmaster-sim", "broadcast", "ringside-context", "ringside-ai", "ringside-match"])
    vm.runInNewContext(fs.readFileSync(`ui/js/${file}.js`, "utf8"), { window, console });
  const { billed, bouts } = window.RingsideMatch;
  const roster = ["Ada Pike", "Ben Holt", "Cat Lund", "Dan Roe", "Eve Marsh"].map((name, i) => ({
    name,
    id: "RM10" + i,
    role: "Striker",
  }));
  const booked = [
    { type: "Promo", name: "Opening words", participants: "Ada Pike" },
    {
      type: "Match",
      matchType: "Triple Threat",
      name: "Three way",
      participants: "Ada Pike vs. Ben Holt vs. Cat Lund",
      winner: "Cat Lund",
      finish: "Pinfall",
    },
    {
      type: "Match",
      matchType: "Singles Match",
      titleMatch: true,
      titleName: "World Championship",
      name: "Main event",
      participants: "Dan Roe vs. Eve Marsh",
      winner: "Eve Marsh",
      finish: "Submission",
    },
  ];
  const bill = billed(booked, roster);
  assert.equal(bouts(booked, roster).length, 1, "ringside replays one of them");
  assert.equal(bill.length, 2, "the card shows both");
  assert.deepEqual([...bill[0].sides.map((side) => side[0].name)], ["Ada Pike", "Ben Holt", "Cat Lund"]);
  assert.doesNotMatch(JSON.stringify(bill), /winner|finish|Pinfall|Submission/i);
  const turned = booked.map((s) => ({ ...s, winner: "Ada Pike", finish: "DQ" }));
  assert.deepEqual(JSON.stringify(billed(turned, roster)), JSON.stringify(bill));

  const { words, parts } = await written({ ...night, week: 7 }, bill);
  assert.deepEqual(parts, ["titles", "arena", "card"]);
  for (const wanted of [
    /CHAMPIONS/,
    /LIVE TONIGHT/,
    /MAIN EVENT/,
    /WORLD CHAMPIONSHIP/,
    /TRIPLE THREAT/,
    /ROE/,
    /MARSH/,
    /PIKE/,
  ])
    assert.match(words, wanted);
  assert.doesNotMatch(words, /WEEK|\bWK\b|WINNER|PINFALL|SUBMISSION/i);
});

test("a show from the archive is not called live", async () => {
  const { words } = await written({ ...night, archive: true }, card);
  assert.match(words, /FROM THE ARCHIVE/);
  assert.doesNotMatch(words, /LIVE/);
});

test("odd shows still open", async () => {
  for (const info of [
    {},
    { name: "X", venueTier: "moon" },
    { ...night, name: "A Very Long Name For One Night Of Wrestling Indeed" },
  ])
    for (const matches of [[], card.slice(0, 1), Array(12).fill(card[0])]) {
      const { parts } = await written(info, matches);
      assert.deepEqual(parts, ["titles", "arena", "card"]);
    }
});

test("the opening's cameras never pass through the crowd", async () => {
  globalThis.window ??= globalThis;
  const { roomFor } = await import("../../ui/js/ringside-venue.mjs");
  const { eachSeat } = await import("../../ui/js/ringside-crowd.mjs");
  const { openingView } = await import("../../ui/js/ringside-fireworks.mjs");
  const { pyroSize } = await pyro;
  // The top of a sign held up in a seat.
  const raised = 2.35;
  for (const venueTier of venues)
    for (const barricade of ["circle", "hexagon", "square"])
      for (const ringside of [2.8, 3.6, 5]) {
        const room = roomFor({ name: "Any night", venueTier, arena: { barricade, ringside } });
        const views = [];
        for (let s = 0; s < 14.2; s += 0.1)
          views.push([s, ...openingView(room, 6, pyroSize[venueTier], s).from]);
        const near = [Math.min(...views.map((v) => v[3])) - 1, Math.max(...views.map((v) => v[3])) + 1];
        for (const stand of room.stands)
          eachSeat({ ...stand, open: stand.open ?? room.open }, (seat) => {
            if (Math.abs(seat.x) > 9 || seat.z < near[0] || seat.z > near[1]) return;
            for (const [s, x, y, z] of views)
              if (Math.hypot(seat.x - x, seat.z - z) < 0.75)
                assert.ok(
                  y - seat.y > raised + 0.25,
                  `${venueTier}, ${barricade}, ${ringside} m: ${(y - seat.y).toFixed(2)} m over a seat at ${s.toFixed(1)} s`,
                );
          });
      }
});
