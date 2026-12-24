// The ready-made promotions: 20 countries, four shows each, all of them complete and able to stand.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const root = path.join(__dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const writes = [];
const window = {
  addEventListener() {},
  localStorage: {
    getItem: () => null,
    setItem: (key) => writes.push(key),
    removeItem: (key) => writes.push(key),
  },
};
const context = vm.createContext({ window, console, localStorage: window.localStorage });
window.window = window;
for (const file of ["world-art", "arena-layout", "ringmaster-state", "ringmaster-sim", "world-shows"])
  vm.runInContext(read(`ui/js/${file}.js`), context, { filename: file });
const World = vm.runInContext("RingmasterWorld", context);
const { RingmasterShows: Shows, RingmasterArenaLayout: Layout } = window;
const people = new Map(JSON.parse(read("assets/scouting/directory.json")).map((w) => [w.id, w]));
const plain = (value) => JSON.parse(JSON.stringify(value));

test("every country has a promotion of its own with a name, initials and a logo", () => {
  assert.equal(World.countries.length, 20);
  const codes = plain(World.countries.map((c) => c.code)).sort();
  assert.deepEqual(plain(World.promotions.map((p) => p.country)).sort(), codes);
  assert.deepEqual(Object.keys(Shows.promotions).sort(), codes);
  for (const key of ["name", "short", "event", "weekly", "logo"])
    assert.equal(new Set(World.promotions.map((p) => p[key])).size, 20, key);
  for (const { country, name, short, weekly, event, logo } of World.promotions) {
    const size = fs.statSync(path.join(root, "assets/world", logo)).size;
    assert.ok(size > 2000 && size < 120000, `${country} ${logo} is ${size} bytes`);
    // Known by its initials, and the weekly show carries them. A big event has a name of its own.
    assert.match(short, /^[A-Z]{3,4}$/, name);
    assert.ok(/wrestling|catch|lucha/i.test(name), `${name} sounds like a wrestling company`);
    assert.ok(weekly.startsWith(`${short} `), weekly);
    assert.ok(!event.includes(short), event);
  }
});

test("a ring style for every choice on the booking board, and no two promotions with the same ring", async () => {
  const { ringStyles, ringLook } = await import(path.join(root, "ui/js/ring-looks.mjs"));
  assert.deepEqual([...ringStyles].sort(), plain(Layout.RINGS.map((r) => r.id)).sort());
  // Something nobody has heard of is the usual ring, never a broken one.
  const plainLook = (id, ...colours) => JSON.stringify(ringLook(id, ...colours));
  assert.equal(plainLook("no-such-ring", "#c82f3d"), plainLook("house", "#c82f3d"));
  const own = Object.values(Shows.promotions).map((p) => [p.ring, ...p.colours].join());
  assert.equal(new Set(own).size, 20);
  for (const p of Object.values(Shows.promotions)) {
    assert.ok(ringStyles.includes(p.ring), `${p.country} ${p.ring}`);
    for (const s of p.shows) assert.equal(s.arena.ring, p.ring, s.name);
  }
});

test("ten wrestlers to a promotion, all with a portrait, and nobody in two", () => {
  const everyone = Object.values(Shows.promotions).flatMap((p) => p.roster.flat());
  assert.equal(everyone.length, 200);
  assert.equal(new Set(everyone).size, 200);
  for (const id of everyone) {
    const n = Number(id.slice(2));
    assert.ok(n > 8 && n <= 208 && people.has(id), `${id} is one of the featured wrestlers`);
  }
  for (const p of Object.values(Shows.promotions)) {
    assert.equal(p.roster.flat().length, 10, p.country);
    assert.ok(p.roster[0].length >= 7 && p.roster[1].length >= 2, `${p.country} has two divisions`);
    assert.ok(p.roster.flat().includes(p.champion));
    assert.ok(p.colours.length === 2 && p.colours.every((c) => /^#[0-9a-f]{6}$/.test(c)));
  }
});

test("four shows a season in every country, and no two shows alike", () => {
  assert.equal(Shows.all.length, 80);
  const unique = (pick, what) => assert.equal(new Set(Shows.all.map(pick)).size, 80, what);
  unique((s) => s.id, "ids");
  unique((s) => s.name, "names");
  unique((s) => s.line, "main event stories");
  unique((s) => [...s.main.flat()].sort().join(), "main events");
  // The same stage may come back in another country, but never set up the same way.
  unique((s) => {
    const { stage, ramp, floor, beams, moves, parts } = Layout.stageOf(s.arena);
    return JSON.stringify([stage, ramp, floor, beams, moves, parts, s.arena.halls]);
  }, "set-ups");
  for (const { country, shows } of Object.values(Shows.promotions)) {
    const art = World.promotions.find((p) => p.country === country);
    assert.deepEqual(plain(shows.map((s) => s.kind)), ["weekly", "first", "second", "finale"], country);
    assert.equal(shows[0].name, art.weekly);
    assert.equal(shows[3].name, art.event);
    assert.equal(new Set(shows.map((s) => s.arena.stage)).size, 4, `${country} has four different stages`);
    assert.equal(new Set(shows.map((s) => s.tier + s.arena.halls[s.tier])).size, 4, `${country} moves about`);
  }
  // Every ready-made stage is in use somewhere.
  const used = new Set(Shows.all.map((s) => s.arena.stage));
  assert.deepEqual(plain(Layout.STAGES.filter((s) => s.id !== "house" && !used.has(s.id))), []);
});

test("every set-up is one the booking board offers, whole and in a building of that size", () => {
  for (const s of Shows.all) {
    assert.equal(Layout.problem(s.arena), "", s.name);
    assert.deepEqual(
      plain(Layout.clean(s.arena)),
      plain(s.arena),
      `${s.name} loses nothing when it is saved`,
    );
    const [tier, hall] = Object.entries(s.arena.halls)[0];
    assert.equal(tier, s.tier);
    assert.ok(
      Layout.HALLS[tier].some((h) => h.id === hall),
      `${s.name}: ${tier} ${hall}`,
    );
    // The walkway over the crowd needs the height of a big building.
    if (Layout.stageOf(s.arena).ramp === "high") assert.ok(["arena", "stadium"].includes(tier));
  }
});

test("weekly shows stay out of the big buildings, and a promotion only fills what its size allows", () => {
  const rank = (s) => Shows.TIERS.indexOf(s.tier);
  assert.deepEqual(plain(Shows.TIERS), Object.keys(Layout.HALLS));
  for (const p of Object.values(Shows.promotions)) {
    const size = Shows.SIZES[p.size];
    assert.ok(size, `${p.country} has a size`);
    const [weekly, first, second, finale] = p.shows;
    for (const s of p.shows) {
      const allowed = size[s.kind === "weekly" || s.kind === "finale" ? s.kind : "special"];
      assert.ok(allowed.includes(s.tier), `${s.name}: a ${size.name} in the ${s.tier}`);
    }
    assert.ok(!["arena", "stadium"].includes(weekly.tier), `${weekly.name} is a weekly show`);
    // No special event is in a smaller building than the weekly show, and the finale has the biggest.
    for (const s of [first, second]) assert.ok(rank(weekly) <= rank(s) && rank(s) <= rank(finale), s.name);
    assert.ok(rank(finale) > rank(weekly), `${finale.name} is a step up from ${weekly.name}`);
  }
  // Each size is somewhere to be found.
  for (const id of Object.keys(Shows.SIZES))
    assert.ok(Object.values(Shows.promotions).filter((p) => p.size === id).length >= 5, id);
});

test("every main event is between a promotion's own wrestlers, and the champion defends at the finale", () => {
  for (const p of Object.values(Shows.promotions))
    for (const s of p.shows) {
      const ids = s.main.flat();
      assert.equal(s.main.length, 2);
      assert.ok(s.main[0].length === s.main[1].length && [1, 2].includes(s.main[0].length));
      assert.equal(new Set(ids).size, ids.length);
      const division = p.roster.find((d) => d.includes(ids[0]));
      assert.ok(
        ids.every((id) => division.includes(id)),
        `${s.name} is within a division`,
      );
      assert.ok(s.line.length > 30 && s.line.length < 130, `${s.name}: ${s.line.length} letters`);
      assert.ok(["Singles Match", "Tag Team Match", "Cage Match"].includes(s.format));
      assert.equal(s.forTitle, s.kind === "finale");
      if (s.forTitle) assert.equal(s.main[0][0], p.champion, s.name);
      // Names in the story belong to people in the match.
      for (const id of p.roster.flat())
        if (s.line.includes(people.get(id).name))
          assert.ok(ids.includes(id), `${s.name} names ${people.get(id).name}`);
    }
});

test("a night is three finished matches, the same every time, and touches no career", () => {
  for (const s of Shows.all) {
    const night = Shows.night(s, people);
    assert.deepEqual(plain(night), plain(Shows.night(s, people)), s.name);
    assert.equal(night.card.length, 3, s.name);
    const seen = night.card.flatMap((m) => plain(m.participantIds));
    assert.equal(new Set(seen).size, seen.length, `${s.name}: nobody wrestles twice`);
    const finalists = Shows.promotions[s.country].shows[3].main.flat();
    for (const m of night.card) {
      const sides = m.participants.split(" vs. ").map((side) => side.split(" & "));
      assert.ok(sides.flat().includes(m.winner), `${s.name}: ${m.winner} won ${m.participants}`);
      assert.equal(people.get(m.winnerId).name, m.winner);
      assert.ok(!/undefined|RM\d/.test(m.participants));
      const winners = sides.find((side) => side.includes(m.winner)),
        losers = sides.find((side) => side !== winners);
      // Nobody loses on the way to the season finale.
      if (s.kind !== "finale")
        for (const id of finalists)
          assert.ok(
            !losers.includes(people.get(id).name) ||
              winners.some((n) => finalists.some((f) => people.get(f).name === n)),
          );
    }
    assert.equal(night.show.productionModules.week, night.show.week);
    assert.equal(night.show.productionModules.venueTier, night.show.venueTier);
  }
  assert.deepEqual(writes, []);
});

// A career on top of the page's own scripts, with a store of its own.
function careers() {
  const data = new Map(),
    localStorage = {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, String(v)),
      removeItem: (k) => data.delete(k),
    },
    context = vm.createContext({ console, window: { localStorage } });
  const files = [
    "ringmaster-state",
    "ringmaster-sim",
    "world-art",
    "arena-layout",
    "calendar",
    "talent",
  ].concat(["roster", "inbox", "sponsors", "finance", "broadcast", "territory", "world-shows"]);
  vm.runInContext(files.map((n) => fs.readFileSync(`ui/js/${n}.js`, "utf8")).join("\n;"), context);
  const { window } = context,
    world = vm.runInContext("RingmasterWorld", context),
    State = window.RingmasterState;
  const take = (country, mode = "gm") => {
    const { name, weekly } = world.promotions.find((p) => p.country === country),
      opening = window.RingmasterShows.career(country, people, name);
    State.startCampaign(
      { brand_name: name, show_name: weekly, country, mode, starting_cash: 200000 },
      opening,
    );
    return plain(opening);
  };
  return {
    data,
    world,
    State,
    take,
    Calendar: window.RingmasterCalendar,
    Territory: window.RingmasterTerritory,
    Roster: window.RingmasterRoster,
  };
}

test("taking over any of the 20 companies starts a sound career with its own wrestlers, titles, teams and rivals", () => {
  const { State, take, Calendar, Territory, Roster } = careers();
  for (const [country, company] of Object.entries(Shows.promotions)) {
    const opening = take(country),
      names = new Set(opening.roster.map((w) => w.name)),
      ids = opening.roster.map((w) => w.id);
    assert.deepEqual([...ids].sort(), plain(company.roster).flat().sort(), country);
    State.validateSave(plain(State.exportPrototypeSave()));
    // The same standing as the founders, plus two beginners.
    const popularity = plain(State.getRoster()).map((w) => w.popularity),
      founders = plain(State.DEFAULT_ROSTER).map((w) => w.popularity);
    assert.deepEqual(popularity.slice(0, 8).sort(), founders.sort(), country);
    assert.ok(popularity.slice(8).every((n) => n < Math.min(...founders)));
    assert.equal(Roster.load().length, 10);
    // Champions, contenders, teams and the first card are all people on the roster.
    const [top, second, tag] = opening.titles;
    assert.equal(top.name, company.title);
    assert.equal(top.champion, people.get(company.champion).name);
    assert.ok(names.has(second.champion) && second.champion !== top.champion, country);
    assert.ok(opening.teams.length >= 3 && opening.teams.some((t) => t.name === tag.champion), country);
    const partners = opening.teams.flatMap((t) => t.members);
    assert.equal(new Set(partners).size, partners.length, "nobody is in two teams");
    assert.ok(partners.every((id) => ids.includes(id) && id !== company.champion));
    for (const { members } of opening.teams)
      assert.ok(
        company.roster.some((division) => members.every((id) => division.includes(id))),
        country,
      );
    for (const story of opening.stories) {
      const pair = story.participants.split(" vs. ");
      assert.ok(
        pair.length === 2 && pair[0] !== pair[1] && pair.every((name) => names.has(name)),
        story.participants,
      );
    }
    assert.equal(new Set(opening.house.regulars).size, 5);
    assert.ok(opening.house.regulars.every((name) => names.has(name)));
    // Four rivals, never yourself, each with its own ten and nobody of yours.
    const rivals = plain(Territory.read().rivals);
    assert.equal(rivals.length, 4);
    assert.ok(!rivals.some((r) => r.name === State.getBrandProfile().brand_name));
    const theirs = rivals.flatMap((r) => r.roster);
    assert.equal(new Set([...theirs, ...ids]).size, 4 * 24 + 10, country);
    for (const { name, roster } of rivals) {
      const code = World.promotions.find((p) => p.name === name).country;
      assert.ok(
        plain(Shows.promotions[code].roster)
          .flat()
          .every((id) => roster.includes(id)),
        name,
      );
    }
    for (let week = 1; week <= 24; week++)
      assert.ok(
        ["", ...Calendar.RIVALS].includes(Calendar.dateFor(week).rival),
        "dates are against those four",
      );
  }
});

test("a company's career opens with its own set-up for each show, and a change to one leaves the others alone", () => {
  const { State, take, Calendar } = careers();
  take("GB", "booker");
  const { shows } = Shows.promotions.GB,
    stage = (week) => Calendar.dateFor(week).arena.stage;
  const [weekly, first, second, finale] = shows.map((s) => s.arena.stage);
  assert.equal(stage(1), weekly);
  assert.equal(Calendar.dateFor(1).event, undefined);
  assert.equal(Calendar.dateFor(1).arena.ring, "velvet");
  // One special event a month: this season's three, then round again.
  State.setCampaignState({ cash: 900000 });
  const calendar = { specials: {}, plans: {} };
  for (const [month, week] of [
    [1, 3],
    [2, 7],
    [3, 12],
    [4, 15],
  ])
    calendar.specials[month] = { week, deposit: 10000, confirmedInWeek: 1 };
  State.writeJson(State.STORAGE_KEYS.calendar, calendar);
  assert.deepEqual([3, 7, 12, 15].map(stage), [first, second, finale, first]);
  assert.deepEqual(
    [3, 7, 12, 15].map((week) => Calendar.dateFor(week).event),
    [...shows.slice(1), shows[1]].map((s) => s.name),
  );
  Calendar.setPlan(1, { arena: { stage: "tunnel" } });
  assert.deepEqual([1, 2, 3, 4, 7, 8].map(stage), ["tunnel", "tunnel", first, "tunnel", second, "tunnel"]);
  assert.equal(Calendar.dateFor(2).arena.ring, "velvet", "the rest of the set-up stays");
  Calendar.setPlan(3, { arena: { ring: "steel" } });
  assert.deepEqual(
    [3, 4, 7, 15].map((week) => Calendar.dateFor(week).arena.ring),
    ["steel", "velvet", "velvet", "steel"],
  );
});

test("a career of your own has the founders and the usual rivals, and a rebrand never loses a company's shows", () => {
  const { State, take, Calendar, Territory } = careers();
  State.startCampaign({ brand_name: "Fictional Foundry", country: "US", starting_cash: 200000 });
  assert.equal(State.getHouse(), null);
  assert.deepEqual(plain(State.showLook()), { promotion: "Fictional Foundry" }, "in the house colours");
  assert.equal(State.getRoster()[0].name, "Raven Blade");
  assert.deepEqual(plain(Calendar.dateFor(1).arena), { barricade: "circle", ringside: 3.6, hall: "brick" });
  assert.equal(Calendar.RIVALS[0], "American Wrestling Union");
  // An opening cannot be slipped in through the profile.
  State.startCampaign({ brand_name: "Fictional Foundry", starting_cash: 1, house: { country: "US" } });
  assert.equal(State.getHouse(), null);

  const { house } = take("MX");
  const [colour, second] = house.colours,
    own = { brand: "MX", promotion: "Lucha Nacional Mexicana" };
  assert.deepEqual(plain(State.showLook()), { colour, second, ...own });
  // A design from the Studio brings its colour. The logo and lettering stay the company's.
  assert.deepEqual(plain(State.showLook({ name: "Mine", colour: "#123456" })), {
    name: "Mine",
    colour: "#123456",
    ...own,
  });
  const before = JSON.stringify(Territory.read());
  State.setBrandProfile({ brand_name: "A New Name", show_name: "A New Show" });
  assert.deepEqual(plain(State.getHouse()), house);
  assert.equal(JSON.stringify(Territory.read()), before);
  // The save carries it to another browser.
  const save = plain(State.exportPrototypeSave());
  take("JP");
  State.importPrototypeSave(save);
  assert.deepEqual(plain(State.getHouse()), house);
  assert.equal(JSON.stringify(Territory.read()), before);
});

test("a save with a broken ready-made company is refused", () => {
  const { State, take } = careers();
  take("DE");
  const good = plain(State.exportPrototypeSave());
  State.validateSave(good);
  for (const spoil of [
    (h) => (h.colours = ["#ffffff"]),
    (h) => (h.colours[1] = "red"),
    (h) => delete h.shows.finale,
    (h) => (h.shows.weekly.name = ""),
    (h) => (h.shows.first.arena = null),
    (h) => h.regulars.pop(),
    (h) => (h.rivals = []),
    (h) => (h.rivals[0].roster[0] = "<b>"),
    (h) => (h.rivals[1].roster[0] = h.rivals[0].roster[0]),
    (h) => (h.rivals[1].name = h.rivals[0].name),
    (h) => (h.country = 7),
    (h) => (h.equipment = ["constructor"]),
    (h) => (h.equipment = "led-posts"),
  ]) {
    const bad = plain(good),
      key = Object.keys(bad.keys).find((k) => bad.keys[k]?.house);
    spoil(bad.keys[key].house);
    assert.throws(() => State.validateSave(bad), /in the save|ready-made company/, String(spoil));
  }
});
