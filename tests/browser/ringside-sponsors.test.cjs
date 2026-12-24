// Sponsors at ringside: who asks to be there, what they pay, and where they
// turn up on the ring, the barricade and the screens. Painting is a stand-in
// that records what it was asked for.
const assert = require("node:assert/strict"),
  test = require("node:test"),
  fs = require("node:fs"),
  vm = require("node:vm");
const career = require("./test-career.cjs");
const plain = (value) => JSON.parse(JSON.stringify(value));

test("brands ask for places at ringside, more of them for a bigger company and a special event", () => {
  const { RingmasterSponsors: P, RingmasterState: State } = career("booker").window;
  const count = { week: 0, big: 0, special: 0 };
  for (let week = 1; week <= 40; week++) {
    const small = P.offers({ week }, 20),
      big = P.offers({ week }, 85),
      special = P.offers({ week, special: true }, 85);
    assert.deepEqual(plain(P.offers({ week }, 85)), plain(big), "the same every time you look");
    for (const [offers, popularity] of [
      [small, 20],
      [big, 85],
      [special, 85],
    ]) {
      const names = offers.map(({ sponsor }) => sponsor.id);
      assert.equal(new Set(names).size, names.length, "nobody asks twice");
      const open = P.available(popularity);
      for (const { place, sponsor } of offers) {
        assert.ok(P.PLACES[place] && place !== "ring", place);
        assert.ok(open.includes(sponsor), `${sponsor.id} would work with you`);
        if (place === "mat")
          assert.ok(
            open.filter((s) => s.fee > sponsor.fee).length < open.length / 3,
            "the middle of the mat is for the big spenders",
          );
      }
    }
    count.week += small.length;
    count.big += big.length;
    count.special += special.length;
  }
  assert.ok(count.week >= 20 && count.week < count.big && count.big < count.special, JSON.stringify(count));
  State.setCampaignState({ ...State.getCampaignState(), popularity: 50 });
  assert.ok(P.atRingside({ week: 3 }).every(({ accepted }) => !accepted));
});

test("an offer is taken for one date, stays with the save and cannot be changed once the show has run", () => {
  const {
    RingmasterSponsors: P,
    RingmasterState: S,
    RingmasterFinance: F,
    RingmasterCalendar: C,
  } = career("booker").window;
  S.setCampaignState({ ...S.getCampaignState(), popularity: 70 });
  const date = C.dateFor(1),
    [offer, other] = P.offers(date);
  assert.throws(() => P.accept(date, "roof", offer.sponsor.id), /place on the list/);
  assert.throws(() => P.accept(date, "ring", "copperline"), /place on the list/);
  assert.throws(() => P.accept(date, offer.place, "copperline"), /not on the table/);
  assert.throws(() => P.accept(date, offer.place, other.sponsor.id), /not on the table/);

  const before = F.forecast(date, []).sponsorTotal;
  P.accept(date, offer.place, offer.sponsor.id);
  P.setRing(1, "copperline");
  assert.deepEqual(Object.keys(P.sold(1)), ["ring", offer.place]);
  assert.deepEqual(plain(P.sold(2)), {}, "only that date");
  const forecast = F.forecast(date, []);
  assert.equal(forecast.ringside[offer.place].id, offer.sponsor.id);
  assert.equal(
    forecast.sponsorTotal - before,
    P.quote(offer.sponsor, forecast.gate.attendance, offer.place) +
      P.quote(P.byId("copperline"), forecast.gate.attendance, "ring"),
  );
  // Whatever the company's standing does next, a deal already made is still listed.
  S.setCampaignState({ ...S.getCampaignState(), popularity: 5 });
  assert.ok(P.atRingside(date).some((o) => o.accepted && o.sponsor.id === offer.sponsor.id));
  S.setCampaignState({ ...S.getCampaignState(), popularity: 70 });

  const save = S.exportPrototypeSave();
  S.startCampaign({ brand_name: "Another", mode: "booker" });
  assert.deepEqual(plain(P.sold(1)), {}, "a new career has no deals");
  S.importPrototypeSave(save);
  assert.equal(P.sold(1)[offer.place].id, offer.sponsor.id);
  P.accept(date, offer.place, "");
  assert.deepEqual(Object.keys(P.sold(1)), ["ring"], "and can be turned down again");

  S.addShowHistoryEntry({ week: 1, overall: 70 });
  S.advanceWeek();
  assert.throws(() => P.accept(date, offer.place, offer.sponsor.id), /already been run/);
});

test("deals saved before there were places, and broken ones, still read", () => {
  const { RingmasterSponsors: P, RingmasterState: S } = career("booker").window;
  const save = (value) => S.writeJson(S.STORAGE_KEYS.sponsors, value);
  save({ ring: { 1: "copperline" } });
  assert.deepEqual(plain(P.sold(1)), { ring: plain(P.byId("copperline")) });
  for (const broken of [
    null,
    [],
    "x",
    { ring: [], deals: "y" },
    { deals: { 1: null } },
    { deals: { 1: { mat: 4, roof: "copperline", pads: "gone" } } },
  ]) {
    save(broken);
    assert.deepEqual(plain(P.sold(1)), {}, JSON.stringify(broken));
  }
  // An archived show from then has only a line for the ring.
  const old = {
    lines: [
      { placement: "segment", sponsorId: "big-ottos" },
      { placement: "ring", sponsorId: "copperline" },
    ],
  };
  assert.equal(P.onRing(old).id, "copperline");
  assert.deepEqual(Object.keys(P.placed(old)), ["ring"]);
  assert.deepEqual(plain(P.placed(undefined)), {});
});

test("every place pays by the crowd, and each sponsor after the second costs fan trust", () => {
  const { RingmasterSponsors: P } = career("booker").window;
  const places = {
    mat: "steelbrook",
    corners: "ironjaw",
    barricade: "copperline",
    posts: "northgate",
    replay: "big-ottos",
  };
  const { lines, total, fanTrust, note } = P.settle([], [], 1200, places);
  assert.deepEqual(plain(lines.map((l) => l.placement)), Object.keys(places));
  for (const line of lines)
    assert.equal(
      line.amount,
      Math.round((P.byId(line.sponsorId).fee * P.PLACES[line.placement].pays) / 50) * 50,
    );
  assert.equal(
    total,
    lines.reduce((sum, l) => sum + l.amount, 0),
  );
  assert.equal(fanTrust, -3);
  assert.match(note, /5 sponsors.*Fan trust -3/);
  assert.equal(P.settle([], [], 1200, { mat: "steelbrook", posts: "ironjaw" }).fanTrust, 0);
  assert.deepEqual(
    plain(P.placed({ lines })),
    plain(Object.fromEntries(Object.entries(places).map(([k, id]) => [k, P.byId(id)]))),
  );
  // A family brand whose name is anywhere near a cage pays half.
  const cage = [{ type: "Match", name: "Cage", participants: "A vs. B", matchType: "Cage Match" }];
  const [barricade, posts] = P.settle(cage, [{ index: 0, score: 70 }], 1200, {
    barricade: "big-ottos",
    posts: "steelbrook",
  }).lines;
  assert.equal(barricade.outcome, "halved");
  assert.equal(barricade.amount, Math.round(P.quote(P.byId("big-ottos"), 1200, "barricade") / 2));
  assert.equal(posts.outcome, "honoured");
  // The same brand cannot be in two places.
  assert.match(
    P.bookingProblems([], { mat: "steelbrook", posts: "steelbrook" }, 70).join(),
    /more than once/,
  );
  assert.match(P.bookingProblems([], { mat: "comet" }, 50).join(), /will not put its name on the mat yet/);
});

// What each canvas was asked to write.
async function painting(t) {
  const written = new Map();
  const note = (canvas) =>
    written.get(canvas) ?? written.set(canvas, { words: [], inside: [], alphas: [] }).get(canvas);
  globalThis.document = {
    createElement: () => {
      const canvas = {};
      const own = {
        measureText: (text) => ({ width: String(text).length * 60 }),
        fillText: (text) => note(canvas).words.push(text),
        strokeText: (text) => note(canvas).words.push(text),
        drawImage: (img) => note(canvas).inside.push(img),
      };
      const c = new Proxy(own, {
        get: (o, key) =>
          o[key] ?? (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}),
        set: () => true,
      });
      canvas.getContext = () => c;
      return canvas;
    },
  };
  globalThis.window = {
    RingmasterMotion: { enabled: () => true },
    RingmasterArenas: { appearance: () => ({}) },
  };
  globalThis.Path2D = class {
    constructor() {
      return new Proxy({}, { get: () => () => {} });
    }
  };
  t.after(() => ["document", "window", "Path2D"].forEach((key) => delete globalThis[key]));
  const words = (canvas, seen = new Set()) => {
    if (seen.has(canvas)) return "";
    seen.add(canvas);
    const own = written.get(canvas);
    return own ? [...own.words, ...own.inside.map((c) => words(c, seen))].join(" ") : "";
  };
  const T = await import("../../ui/vendor/three/three.module.min.js");
  return { T, words };
}
const { RingmasterSponsors: Brands } = career("booker").window;
const brand = (id) => plain(Brands.byId(id));

test("sponsors are printed on the mat, its corners, the pads and the posts", async (t) => {
  const { words } = await painting(t);
  const { ringKit } = await import("../../ui/js/ringside-ring.mjs");
  const levels = [0.434, 0.858, 1.307];
  const show = { name: "Friday Night", brand: "NZ", colour: "#2d8a57", arena: { logo: true } };
  const usual = ringKit(show, levels);
  assert.deepEqual(usual.look.slice(2), ["logo"]);
  assert.equal(usual.cover(usual.posts[0]), null, "a small company's posts are bare steel");
  const sponsors = {
    mat: brand("copperline"),
    corners: brand("steelbrook"),
    pads: brand("ironjaw"),
    posts: brand("northgate"),
  };
  const sold = ringKit({ ...show, sponsors }, levels);
  assert.deepEqual(sold.look.slice(2), [], "the sponsor has the logo's place");
  assert.match(words(sold.mat.image), /COPPERLINE/);
  assert.match(words(sold.mat.image), /STEELBROOK/);
  assert.doesNotMatch(words(usual.mat.image), /COPPERLINE|STEELBROOK/);
  assert.match(words(sold.cover(sold.posts[0]).image), /NORTHGATE/, "unless somebody has bought them");
  assert.deepEqual(sold.spots, ["middle:copperline", ...[1, 2, 3, 4].map((n) => `corner-${n}:steelbrook`)]);
  // Moved out of the middle, it leaves room for the show's own logo.
  const moved = ringKit(
    {
      ...show,
      sponsors,
      arena: { logo: true, spots: { "side-3": "mat", "corner-9": "mat", middle: "ring" } },
    },
    levels,
  );
  assert.deepEqual(moved.look.slice(2), ["logo"]);
  assert.ok(moved.spots.includes("side-3:copperline") && !moved.spots.some((s) => s.startsWith("middle")));
  assert.match(words(moved.mat.image), /COPPERLINE/);
  // A cage has eight of everything.
  const cage = ringKit({ ...show, sponsors, arena: { frame: "cage" } }, levels);
  assert.equal(cage.spots.filter((s) => s.endsWith(":steelbrook")).length, 8);
  assert.match(words(cage.mat.image), /COPPERLINE/);
  assert.match(words(cage.mat.image), /STEELBROOK/);
  ringKit(show, levels);
  // A brand that is no longer drawn leaves the ring as it was.
  const gone = ringKit(
    { ...show, sponsors: { mat: { id: "gone", name: "Gone", colour: "#112233" } } },
    levels,
  );
  assert.deepEqual(gone.look.slice(2), ["logo"]);
});

test("paint on the mat reads on every cloth", async (t) => {
  await painting(t);
  const { matInk } = await import("../../ui/js/sponsor-prints.mjs");
  const { contrast } = await import("../../ui/js/ring-art.mjs");
  const { cloths } = await import("../../ui/js/ring-looks.mjs");
  for (const { colour, name } of Brands.SPONSORS)
    for (const [cloth, { tones }] of Object.entries(cloths))
      assert.ok(contrast(matInk(colour, tones[0]), tones[0]) >= 3.4, `${name} on ${cloth}`);
});

test("the barricade carries its sponsor, and a match's presenter while that match is on", async (t) => {
  const { T, words } = await painting(t);
  const { venue } = await import("../../ui/js/ringside-venue.mjs");
  const build = (more) => {
    const scene = new T.Scene();
    const house = venue(scene, {
      name: "Friday Night",
      week: 3,
      colour: "#d4af37",
      venueTier: "hall",
      ...more,
    });
    const hung = (name) => scene.getObjectByName("Printed barricade " + name);
    return { house, hung };
  };
  const actor = (name) => ({ name, uid: "", look: { style: "Striker", gear: "#8d1d2c" } });
  const match = (presenter) => ({
    teams: [[actor("A")], [actor("B")]],
    winner: 0,
    label: "Singles",
    presenter,
  });
  const show = async (house, m) => (await house.load(m))();

  const printed = build({ brand: "CA", sponsors: { barricade: brand("steelbrook") } });
  assert.match(words(printed.hung("sponsor").material.map.image), /STEELBROOK/);
  const usual = printed.hung("match").material.map;
  assert.doesNotMatch(words(usual.image), /STEELBROOK/);
  await show(printed.house, match(brand("copperline")));
  assert.match(words(printed.hung("match").material.map.image), /COPPERLINE/);
  const again = printed.hung("match").material.map;
  await show(printed.house, match(null));
  assert.equal(printed.hung("match").material.map, usual, "and the next match has its own");
  await show(printed.house, match(brand("copperline")));
  assert.equal(printed.hung("match").material.map, again, "printed once");

  // On bare rails a banner is only there if somebody paid for it.
  const rails = build({ brand: "NZ" });
  assert.deepEqual(
    ["logo", "sponsor", "match"].map((name) => rails.hung(name).visible),
    [true, false, false],
  );
  await show(rails.house, match(brand("copperline")));
  assert.equal(rails.hung("match").visible, true);
  await show(rails.house, match(null));
  assert.equal(rails.hung("match").visible, false);
});

test("each screen thanks whoever paid for it, and a big one goes round them all", async (t) => {
  const { words } = await painting(t);
  const { graphics } = await import("../../ui/js/show-graphics.mjs");
  const { programme } = await import("../../ui/js/show-reel.mjs");
  const actor = (name) => ({ name, uid: "", look: { style: "Striker", gear: "#8d1d2c" } });
  const m = { teams: [[actor("Al")], [actor("Bo")]], winner: 0, label: "Singles" };
  const show = {
    name: "Friday Night",
    colour: "#d4af37",
    ringSponsor: brand("copperline"),
    sponsors: { barricade: brand("steelbrook"), posts: brand("northgate"), replay: brand("ironjaw") },
  };
  const on = (art, shape, turn) => {
    const canvas = document.createElement("canvas");
    art.draw(
      canvas.getContext("2d"),
      1024,
      576,
      { under: { card: "sponsor", s: 2, turn }, over: null, weight: 0 },
      shape,
    );
    return words(canvas);
  };
  const names = ["COPPERLINE", "STEELBROOK", "NORTHGATE", "IRONJAW", "BIG OTTO'S"];
  const seen = (art, shape, turns = 12) =>
    names.filter((name) =>
      Array.from({ length: turns }, (_, i) => on(art, shape, i)).some((text) => text.includes(name)),
    );
  const art = graphics(show, m, { motion: true });
  assert.deepEqual(seen(art, "wall"), names.slice(0, 4));
  assert.deepEqual(seen(art, "ribbon"), ["STEELBROOK"]);
  assert.deepEqual(seen(art, "apron"), ["COPPERLINE"]);
  assert.deepEqual(seen(art, "post"), ["NORTHGATE"]);
  const presented = graphics(show, { ...m, presenter: brand("big-ottos") }, { motion: true });
  for (const shape of ["wall", "ribbon", "apron", "post"])
    assert.match(on(presented, shape, 0), /BIG OTTO'S/, `${shape} starts with the presenter`);
  assert.match(on(presented, "wall", 0), /THIS MATCH IS PRESENTED BY/);
  // With nobody to thank there is only the show.
  assert.match(on(graphics({ name: "Friday Night", colour: "#d4af37" }, m), "wall", 0), /FRIDAY/);

  // A presented match has two sponsors each time round, and everybody gets a turn.
  for (const sponsor of [1, 2]) {
    const turns = new Set();
    for (let clock = 16; clock < 260; clock += 0.5)
      for (const card of Object.values(
        programme(m, { beat: { key: "suplex" }, u: 0.5, time: clock }, 5, { bell: 23, sponsor }),
      ))
        if (card?.card === "sponsor") turns.add(card.turn);
    const list = [...turns].sort((a, b) => a - b);
    assert.deepEqual(
      list,
      list.map((_, i) => i),
      "one after another",
    );
    assert.ok(list.length >= 5 * sponsor);
  }
});

test("every ready-made show has sponsors to suit the company, and its main event a presenter", () => {
  const { RingmasterShows: Shows, RingmasterSponsors: P } = (() => {
    const window = {
      addEventListener() {},
      localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    };
    const context = vm.createContext({ window, console });
    for (const file of [
      "world-art",
      "arena-layout",
      "ringmaster-state",
      "ringmaster-sim",
      "sponsors",
      "world-shows",
    ])
      vm.runInContext(fs.readFileSync(`ui/js/${file}.js`, "utf8"), context);
    return window;
  })();
  const people = new Map(
    JSON.parse(fs.readFileSync("assets/scouting/directory.json", "utf8")).map((w) => [w.id, w]),
  );
  const tiers = { national: [2, 3], touring: [1, 2], local: [1] };
  const partners = new Map();
  for (const event of Shows.all) {
    const { size } = Shows.promotions[event.country],
      { ringside, presenter } = Shows.sponsors(event),
      everybody = [...Object.values(ringside), presenter].filter(Boolean);
    assert.ok(everybody.length, event.name);
    assert.equal(new Set(everybody.map((s) => s.id)).size, everybody.length, `${event.name}: nobody twice`);
    for (const [place, sponsor] of Object.entries(ringside)) {
      assert.ok(P.PLACES[place] && place !== "ring", "the apron stays the company's own");
      assert.ok(tiers[size].includes(sponsor.tier), `${event.name}: ${sponsor.name}`);
      if (place === "mat") continue;
      const key = event.country + place;
      assert.equal((partners.get(key) ?? sponsor).id, sponsor.id, "the same partner all season");
      partners.set(key, sponsor);
    }
    if (size === "local") assert.ok(!ringside.mat && !ringside.corners && everybody.length <= 3, event.name);
    if (event.kind === "weekly") assert.ok(!ringside.mat, "the middle of the mat is bare on a weekly show");
    const { card, show } = Shows.night(event, people);
    assert.deepEqual(plain(show.sponsors), plain(ringside));
    assert.deepEqual(plain(card.map((s) => s.sponsorId ?? null)), [null, null, presenter?.id ?? null]);
    if (presenter?.family) assert.doesNotMatch(card.at(-1).matchType, /cage|street|ladder|hardcore/i);
  }
});
