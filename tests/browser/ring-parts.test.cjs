const assert = require("node:assert/strict");
const test = require("node:test");
const career = require("./test-career.cjs");
const plain = (value) => JSON.parse(JSON.stringify(value));

// The four sides of the ring and its four posts are sold one at a time, each in print
// or on a screen. Who has bought which, what it pays, and where it hangs.
const promoter = () => {
  const { window } = career("booker");
  window.RingmasterState.setCampaignState({ ...window.RingmasterState.getCampaignState(), popularity: 80 });
  return window;
};
const ids = (parts) => Object.fromEntries(Object.entries(parts).map(([n, brand]) => [n, brand.id]));

test("every side of the ring and every post has a sponsor of its own", () => {
  const { RingmasterSponsors: P, RingmasterState: S } = promoter();
  P.setParts(1, "ring", { 3: "ironjaw", 4: "redline", 2: "ironjaw" });
  P.setParts(1, "posts", { 1: "copperline", 3: "ironjaw" });
  assert.deepEqual(ids(P.parts(1, "ring")), { 2: "ironjaw", 3: "ironjaw", 4: "redline" });
  assert.deepEqual(ids(P.parts(1, "posts")), { 1: "copperline", 3: "ironjaw" });
  assert.deepEqual(plain(P.deals(1).map(({ place, sponsor, parts }) => [place, sponsor.id, parts])), [
    ["ring", "ironjaw", [2, 3]],
    ["ring", "redline", [4]],
    ["posts", "ironjaw", [3]],
    ["posts", "copperline", [1]],
  ]);
  // One at a time: the rest stay as they are.
  P.setParts(1, "ring", { 4: "" });
  assert.deepEqual(ids(P.parts(1, "ring")), { 2: "ironjaw", 3: "ironjaw" });
  assert.equal(P.ringFor(1).id, "ironjaw");
  assert.deepEqual(ids(P.parts(2, "ring")), {}, "only that date");
  P.setRing(1, "");
  assert.deepEqual(ids(P.parts(1, "ring")), {});

  assert.throws(() => P.setParts(1, "ring", { 5: "ironjaw" }), /four sides/);
  assert.throws(() => P.setParts(1, "posts", { 0: "ironjaw" }), /four posts/);
  assert.throws(() => P.setParts(1, "ring", { 1: "nobody" }), /on the list/);
  S.setCampaignState({ ...S.getCampaignState(), popularity: 5 });
  assert.throws(() => P.setParts(1, "ring", { 1: "comet" }), /size yet/);
});

test("ring sponsors saved before the sides were sold one by one keep two of them", () => {
  const { RingmasterSponsors: P, RingmasterState: S } = promoter();
  S.writeJson(S.STORAGE_KEYS.sponsors, { ring: { 1: "copperline", 2: ["x"], 3: 4 }, posts: "x" });
  assert.deepEqual(ids(P.parts(1, "ring")), { 1: "copperline", 3: "copperline" });
  assert.deepEqual([ids(P.parts(2, "ring")), ids(P.parts(3, "ring"))], [{}, {}]);
  const crowd = 1200,
    before = P.settle([], [], crowd, "copperline"),
    now = P.settle([], [], crowd, P.deals(1));
  assert.equal(now.total, before.total, "and pay what they did");
  assert.equal(P.partsOf(before, "ring"), null, "an old report doesn't say which sides");
  assert.deepEqual(ids(P.partsOf(now, "ring")), { 1: "copperline", 3: "copperline" });
});

test("a brand that takes the offer for the posts has every one until they are sold on their own", () => {
  const window = promoter(),
    { RingmasterSponsors: P, RingmasterState: S, RingmasterCalendar: C } = window;
  let date;
  for (let i = 0; !date; i++) {
    S.startCampaign({ brand_name: `Harbour ${i}`, mode: "booker" });
    S.setCampaignState({ ...S.getCampaignState(), popularity: 80 });
    const next = C.dateFor(1);
    if (P.offers(next).some(({ place }) => place === "posts")) date = next;
  }
  const { sponsor } = P.offers(date).find(({ place }) => place === "posts"),
    other = P.available().find(({ id }) => id !== sponsor.id).id;
  const listed = () => P.atRingside(date).find(({ place }) => place === "posts");
  P.accept(date, "posts", sponsor.id);
  assert.deepEqual(Object.values(ids(P.parts(1, "posts"))), Array(4).fill(sponsor.id));
  assert.equal(P.settle([], [], 1200, P.deals(1)).total, P.quote(sponsor, 1200, "posts"));
  P.setParts(1, "posts", { 2: other, 4: "" });
  assert.deepEqual(ids(P.parts(1, "posts")), { 1: sponsor.id, 2: other, 3: sponsor.id });
  assert.ok(listed().accepted);
  // With no post left the deal is off, and the offer is back on the table.
  P.setParts(1, "posts", { 1: other, 3: other });
  assert.deepEqual(ids(P.parts(1, "posts")), { 1: other, 2: other, 3: other });
  assert.ok(!listed().accepted);
  P.accept(date, "posts", sponsor.id);
  assert.deepEqual(
    Object.values(ids(P.parts(1, "posts"))),
    Array(4).fill(sponsor.id),
    "it is for every post",
  );
  P.accept(date, "posts", "");
  assert.deepEqual(ids(P.parts(1, "posts")), {});
});

test("each side and post more pays less than the last, and the report says who had what", () => {
  const { RingmasterSponsors: P } = promoter();
  for (const place of ["ring", "posts"]) {
    const { pays, usual } = P.PARTS[place],
      steps = pays.slice(1).map((pay, i) => pay - pays[i]);
    steps.forEach((step, i) =>
      assert.ok(step > 0 && (!i || step < steps[i - 1] + 1e-9), `${place} ${i + 1}`),
    );
    assert.equal(pays[usual.length], P.PLACES[place].pays, "what the deal was worth before");
  }
  P.setParts(1, "ring", { 3: "ironjaw", 2: "copperline" });
  P.setParts(1, "posts", { 2: "ironjaw", 3: "ironjaw" });
  const { lines, fanTrust } = P.settle([], [], 1200, P.deals(1));
  assert.match(lines[0].note, /^Ironjaw Energy had its name on one side of the ring\. \$/);
  assert.match(lines[2].note, /^Ironjaw Energy had its name on two ring posts\. \$/);
  assert.equal(fanTrust, 0, "three deals, but only two brands to tire of");
  assert.deepEqual(plain(P.bookingProblems([], P.deals(1))), [], "a brand can have sides and posts");
  assert.match(
    P.bookingProblems([{ name: "Main event", sponsorId: "ironjaw" }], P.deals(1))[0],
    /Ironjaw Energy is on this show more than once/,
  );
});

test("selling every side costs fan trust, because nothing says whose show it is", () => {
  const { RingmasterSponsors: P } = promoter();
  P.setParts(1, "ring", { 1: "ironjaw", 2: "ironjaw", 3: "ironjaw" });
  assert.equal(P.settle([], [], 1200, P.deals(1)).fanTrust, 0);
  P.setParts(1, "ring", { 4: "ironjaw" });
  const { fanTrust, note } = P.settle([], [], 1200, P.deals(1));
  assert.equal(fanTrust, -1);
  assert.match(note, /Every side of the ring was sold/);
  P.setParts(1, "posts", { 1: "copperline", 2: "redline", 3: "steelbrook" });
  assert.equal(P.settle([], [], 1200, P.deals(1)).fanTrust, -3, "on top of a night with four brands");
});

test("the forecast is what the night then pays", () => {
  const { RingmasterSponsors: P, RingmasterFinance: F, RingmasterCalendar: C } = promoter();
  P.setParts(1, "ring", { 1: "redline", 2: "copperline", 3: "ironjaw" });
  P.setParts(1, "posts", { 1: "redline" });
  const { sponsorTotal, gate, ringsideDeals } = F.forecast(C.dateFor(1), []);
  assert.equal(ringsideDeals.length, 4);
  assert.equal(sponsorTotal, P.settle([], [], gate.attendance, P.deals(1)).total);
});

test("what each side and post is made of is kept with the hall, and nonsense is refused", () => {
  const { RingmasterCalendar: C, RingmasterArenaLayout: L } = promoter();
  C.setPlan(1, { arena: { apron: { 1: "still", 4: "cloth" }, posts: { 2: "scroll" } } });
  const { arena } = C.dateFor(1);
  assert.deepEqual(plain(arena.apron), { 1: "still", 4: "cloth" });
  assert.deepEqual(plain(arena.posts), { 2: "scroll" });
  assert.deepEqual(plain(L.clean({ apron: { 5: "still", 2: "gold", 3: "scroll" }, posts: [] })), {
    apron: { 3: "scroll" },
  });
  assert.throws(() => C.setPlan(1, { arena: { apron: { 1: "gold" } } }), /each side of the ring/);
  assert.throws(() => C.setPlan(1, { arena: { posts: { 5: "still" } } }), /each ring post/);
});

test("each part hangs where its number says, in print or on a screen", async () => {
  const { RingmasterSponsors: P } = promoter(),
    { partBrands, partFaces } = await import("../../ui/js/ring-parts.mjs"),
    { ringShape, reach } = await import("../../ui/js/ring-spots.mjs");
  const brand = (id) => plain(P.byId(id));
  const show = {
    apron: { 1: brand("ironjaw"), 2: brand("redline"), 4: brand("ironjaw") },
    posts: { 1: brand("copperline") },
    arena: { apron: { 2: "still", 4: "cloth" }, posts: { 3: "still" } },
  };
  const told = (place, more, electronic) =>
    partFaces(place, more, electronic)
      .sort((a, b) => a.n - b.n)
      .map(({ n, brand, face }) => `${n} ${brand?.id ?? "show"} ${face}`);
  assert.deepEqual(told("ring", show, true), [
    "1 ironjaw scroll",
    "2 redline still",
    "3 show programme",
    "4 ironjaw cloth",
  ]);
  assert.deepEqual(told("ring", show, false), [
    "1 ironjaw cloth",
    "2 redline cloth",
    "3 show cloth",
    "4 ironjaw cloth",
  ]);
  assert.deepEqual(told("posts", show, true), [
    "1 copperline scroll",
    "2 show programme",
    "3 show still",
    "4 show programme",
  ]);
  assert.deepEqual(
    partBrands(show.apron, "ring").map(({ id }) => id),
    ["ironjaw", "redline"],
  );
  // A show from before: two sides of cloth, or a turn on every screen.
  const old = { ringSponsor: brand("redline"), sponsors: { posts: brand("copperline") } };
  assert.deepEqual(told("ring", old, false), [
    "1 redline cloth",
    "2 show cloth",
    "3 redline cloth",
    "4 show cloth",
  ]);
  assert.ok(told("posts", old, false).every((line) => /copperline cloth/.test(line)));
  assert.ok(told("ring", old, true).every((line) => /show programme/.test(line)));
  // A sponsor nobody has artwork for is never printed.
  assert.ok(
    partFaces("ring", { apron: { 3: { id: "gone", name: "Gone" } } }, false).every((one) => !one.brand),
  );

  // The ring's own lists run in quarter turns from the ring's +Z, which the hall is an
  // eighth of a turn from. From above, with the stage at the top, each lies where the
  // plan on the booking page has it.
  const plan = ringShape(4, 1);
  for (const [place, kind, first] of [
    ["ring", "side", Math.PI / 4],
    ["posts", "corner", 0],
  ])
    partFaces(place, {}, false).forEach(({ n }, i) => {
      const a = (i * Math.PI) / 2 + first - Math.PI / 4,
        [x, y] = reach(plan.towards(kind, n), 1);
      assert.ok(Math.hypot(Math.sin(a) - x, Math.cos(a) - y) < 1e-9, `${place} ${n}`);
    });
});

// Canvas drawing is a stand-in that measures lettering and remembers what was written.
async function feedOf(t, show, motion) {
  const painted = [];
  globalThis.document = {
    createElement() {
      const canvas = { width: 300, height: 150, words: [] };
      const c = new Proxy(
        { canvas, measureText: (text) => ({ width: 60 * String(text).length }) },
        {
          get: (own, key) =>
            own[key] ??
            (key === "fillText"
              ? (text) => canvas.words.push(text)
              : String(key).startsWith("create")
                ? () => ({ addColorStop() {} })
                : () => {}),
          set: () => true,
        },
      );
      canvas.getContext = () => c;
      painted.push(canvas);
      return canvas;
    },
  };
  globalThis.Path2D = class {};
  t.after(() => ["document", "Path2D"].forEach((key) => delete globalThis[key]));
  const { videoFeed, running } = await import("../../ui/js/ringside-video.mjs");
  return { feed: videoFeed(show, { motion }), painted, running };
}

test("a sponsor's name runs along its screen by the match clock, and stands still when asked", async (t) => {
  const { RingmasterSponsors: P } = promoter(),
    brand = plain(P.byId("copperline")),
    show = { name: "North Star", week: 7, colour: "#d4af37", venueTier: "home" };
  const { feed, painted, running } = await feedOf(t, show, true);
  const { skirt } = await import("../../ui/js/ringside-apron.mjs"),
    { postScreen } = await import("../../ui/js/ringside-ledring.mjs");
  const metres = { apron: skirt.width, post: 10 * postScreen.wide };
  for (const shape of ["apron", "post"]) {
    const drawn = painted.length,
      one = feed.side({ brand, face: "scroll" }, shape),
      loop = metres[shape] / one.run.value.y;
    assert.equal(feed.side({ brand, face: "scroll" }, shape), one, "two sides with one brand share it");
    assert.ok(loop > metres[shape] * 0.5, `${loop} m of picture`);
    // Drawn once, on both sides of the join, and moved by where the screen starts on it.
    const at = (time) => (feed.move(time), one.run.value.x);
    const start = at(10),
      after = at(11);
    assert.ok(Math.abs(((after - start + 1) % 1) * loop - running) < 1e-6, "so many metres a second");
    assert.notEqual(start, after);
    assert.equal(at(10), start, "and a seek gives the same picture");
    assert.ok(at(1e4) >= 0 && at(1e4) < 1);
    assert.equal(painted.length, drawn + 1, "no moment paints it again");
    assert.match(painted.at(-1).words.join(" "), /COPPERLINE TOOLS.*BUILT FOR THE LONG SHIFT/);

    const still = feed.side({ brand, face: "still" }, shape);
    feed.move(25);
    assert.deepEqual([still.run.value.x, still.run.value.y, still.lap], [0, 1, 0]);
    assert.match(painted.at(-1).words.join(" "), /COPPERLINE/);
  }
});

test("with reduced motion a running name stands still", async (t) => {
  const { RingmasterSponsors: P } = promoter(),
    brand = plain(P.byId("copperline"));
  const { feed } = await feedOf(t, { name: "North Star", week: 7, venueTier: "home" }, false);
  const one = feed.side({ brand, face: "scroll" });
  feed.move(25);
  assert.deepEqual([one.run.value.x, one.run.value.y, one.lap], [0, 1, 0]);
});
