/*
  Ringmaster sponsors: fictional brands that pay to be on your show.

  A sponsor can present one segment ("this match is presented by...") or buy a
  place at ringside for the night (see PLACES). You can put anybody you like on
  any side of the ring and any of its posts; for the other places the brands come
  to you, with a few offers each week. One of those can be for every post at once. Nothing is paid when a deal is chosen: the money is worked out once, at
  settlement, from the crowd that actually came and what actually happened.
  Every brand here is invented for the game. Sponsors remember how their deals
  went (see RELATION).
*/
(function () {
  const State = window.RingmasterState;
  const MAX_SEGMENT_DEALS = 2,
    DELIVERED_SCORE = 80,
    // Fans put up with this many sponsors on one show. Each one beyond it costs a point of fan trust.
    PATIENCE = 2;
  // Where a name can go at ringside, what it pays against presenting one segment,
  // and how the report puts it. The mat's two sponsors start in the middle and in
  // the corners, and the show can move them (see ring-spots.mjs).
  const PLACES = Object.freeze({
    ring: Object.freeze({ name: "Ring apron", where: "the ring", pays: 2, said: "had its name on the ring" }),
    mat: Object.freeze({ name: "Mat: main sponsor", where: "the mat", pays: 1.5, said: "had its logo on the mat" }),
    corners: Object.freeze({ name: "Mat: second sponsor", where: "the mat (second sponsor)", pays: 0.8, said: "had its logo on the mat as its second sponsor" }),
    barricade: Object.freeze({ name: "Barricade", where: "the barricade", pays: 1.2, said: "had its name round the barricade" }),
    posts: Object.freeze({ name: "Ring posts", where: "the ring posts", pays: 0.6, said: "had its name on the ring posts" }),
    pads: Object.freeze({ name: "Corner pads", where: "the corner pads", pays: 0.6, said: "had its logo on the corner pads" }),
    replay: Object.freeze({ name: "Replays", where: "the replays", pays: 0.5, said: "brought the replays to the viewers" }),
  });
  // What is sold one at a time: the sides of the ring and its posts. Both are numbered
  // from above and clockwise from the side by the stage, and listed here in the order
  // the main camera sees them best. `pays` is for that many of them, against presenting
  // one segment: each one more shows the same name to the same people, so it is worth
  // less than the last. `usual` are the ones a deal from before that had.
  const PARTS = Object.freeze({
    ring: Object.freeze({
      list: Object.freeze([3, 1, 2, 4]),
      usual: Object.freeze([1, 3]),
      pays: Object.freeze([0, 1.2, 2, 2.6, 3]),
      said: Object.freeze(["", "one side", "two sides", "three sides", "every side"].map((n) => n && `${n} of the ring`)),
    }),
    posts: Object.freeze({
      list: Object.freeze([3, 2, 1, 4]),
      usual: Object.freeze([1, 2, 3, 4]),
      pays: Object.freeze([0, 0.2, 0.36, 0.5, 0.6]),
      said: Object.freeze(["", "one ring post", "two ring posts", "three ring posts", "every ring post"]),
    }),
  });
  // What brands ask for of their own accord. The ring is yours to sell.
  const ASKED = Object.freeze(Object.keys(PLACES).filter((place) => place !== "ring"));
  // tier 1 will work with anyone; tier 2 wants popularity 60; tier 3 wants 75.
  const TIER_POPULARITY = Object.freeze({ 1: 0, 2: 60, 3: 75 });
  // family: pays half if its segment is a dirty finish or a dangerous match.
  const brand = (id, name, category, tagline, tier, fee, colour, family = false) =>
    Object.freeze({ id, name, category, tagline, tier, fee, colour, family });
  const SPONSORS = Object.freeze([
    brand("ironjaw", "Ironjaw Energy", "Energy drink", "Bite down. Power up.", 2, 2600, "#e63946"),
    brand("big-ottos", "Big Otto's Burgers", "Fast food", "Two hands. No regrets.", 1, 900, "#f4a261", true),
    brand("copperline", "Copperline Tools", "Hardware", "Built for the long shift.", 1, 1100, "#b5651d"),
    brand("northgate", "Northgate Tyres", "Automotive", "Grip when it counts.", 1, 1000, "#495057"),
    brand("halcyon", "Halcyon Mutual", "Insurance", "For whatever happens next.", 3, 5200, "#1d4e89", true),
    brand("brightwell", "Brightwell Dental", "Healthcare", "Keep the smile you came with.", 1, 800, "#48cae4", true),
    brand("thunderhoof", "Thunderhoof Boots", "Footwear", "Stand your ground.", 2, 2200, "#6f4518"),
    brand("kestrel", "Kestrel Regional Air", "Travel", "The short way there.", 3, 4800, "#0077b6", true),
    brand("maple-rye", "Maple & Rye Diner", "Restaurant", "Open late. Always hot.", 1, 700, "#bc6c25", true),
    brand("volt-harbor", "Volt Harbor Batteries", "Electronics", "Outlasts the main event.", 2, 2400, "#ffd60a"),
    brand("redline", "Redline Auto Parts", "Automotive", "Back on the road by bell time.", 1, 1200, "#d00000"),
    brand("sudsworth", "Sudsworth Soap Co.", "Household", "Clean finish, every time.", 1, 850, "#90e0ef", true),
    brand("grizzlygrip", "GrizzlyGrip Chalk", "Sports gear", "Nothing slips.", 1, 950, "#7f5539"),
    brand("lanternline", "Lanternline Mobile", "Telecoms", "Signal in the cheap seats.", 3, 5600, "#7b2cbf", true),
    brand("pepperjack", "Pepper Jack's Inferno Sauce", "Food", "Tap out or pour more.", 1, 1000, "#ff4800"),
    brand("summit-peak", "Summit Peak Water", "Drinks", "Cold from the top.", 2, 2000, "#00b4d8", true),
    brand("old-anchor", "Old Anchor Root Beer", "Drinks", "Dropped since way back.", 1, 900, "#774936", true),
    brand("crankhouse", "Crankhouse Gyms", "Fitness", "Earn the entrance music.", 2, 2300, "#343a40"),
    brand("pixel-forge", "Pixel Forge Arcade", "Entertainment", "One more round.", 1, 1100, "#f72585", true),
    brand("two-rivers", "Two Rivers Credit Union", "Banking", "Local money, local people.", 2, 2500, "#2d6a4f", true),
    brand("dapper-dans", "Dapper Dan's Barbers", "Grooming", "Look sharp. Hit hard.", 1, 750, "#9d0208"),
    brand("stonebridge", "Stonebridge & Vane", "Legal", "We settle things too.", 2, 2700, "#463f3a"),
    brand("haymaker", "Haymaker Hard Cider", "Drinks", "Lands every time.", 2, 2600, "#e9c46a"),
    brand("glacier-mint", "Glacier Mint Gum", "Confectionery", "Fresh for the face-off.", 1, 800, "#52b788", true),
    brand("roadhog", "Roadhog Haulage", "Logistics", "We carry the heavyweights.", 1, 1150, "#5c677d"),
    brand("nightowl", "Night Owl Coffee", "Drinks", "Still up? So are we.", 1, 950, "#582f0e", true),
    brand("apex-loans", "Apex Quick Loans", "Finance", "Cash before the count of three.", 2, 3100, "#38b000"),
    brand("turnbuckle-tape", "Turnbuckle Athletic Tape", "Sports gear", "Holds together what you break.", 1, 1000, "#f8f9fa"),
    brand("comet", "Comet Streaming", "Media", "Every bell, live.", 3, 6200, "#3a0ca3", true),
    brand("meridian", "Meridian Motors", "Automotive", "Arrive like a champion.", 3, 6500, "#14213d", true),
    brand("sawtooth", "Sawtooth Workwear", "Clothing", "Tough as the top rope.", 1, 1050, "#606c38"),
    brand("lucky-seven", "Lucky Seven Pizza", "Fast food", "Seven slices. One winner.", 1, 850, "#e85d04", true),
    brand("bluebird", "Bluebird Pharmacy", "Healthcare", "Feel better by the rematch.", 2, 2100, "#4895ef", true),
    brand("vulcan", "Vulcan Protein", "Nutrition", "Forged, not found.", 2, 2400, "#370617"),
    brand("harbor-light", "Harbor Light Hotels", "Travel", "Rest before the rematch.", 3, 5000, "#264653", true),
    brand("screamin-eagle", "Screamin' Eagle Fireworks", "Entertainment", "Make an entrance.", 1, 1200, "#ffba08"),
    brand("crown-anvil", "Crown & Anvil Jewellers", "Luxury", "Gold worth fighting for.", 3, 5400, "#c9a227"),
    brand("backlot", "Backlot Video Rentals", "Entertainment", "Rewind the finish.", 1, 700, "#4361ee", true),
    brand("steelbrook", "Steelbrook Fencing", "Construction", "We build the cage.", 1, 1100, "#8d99ae"),
    brand("tidal", "Tidal Sports Drink", "Drinks", "Replace what the ring takes.", 2, 2500, "#06d6a0", true),
    brand("hose-the-dog", "Hose the Dog Grooming", "Pets", "They come back furious and clean.", 1, 700, "#0a9396", true),
    brand("heave-and-sons", "Heave & Sons Removals", "Logistics", "We lift, you point.", 1, 950, "#bb3e03"),
    brand("wonky-wheel", "Wonky Wheel Cycles", "Transport", "Wobble with confidence.", 1, 800, "#2a9d8f", true),
    brand("dunk-and-crumble", "Dunk & Crumble Biscuits", "Food", "Gone before the first bell.", 1, 850, "#8a5a44", true),
    brand("hotfoot", "Hotfoot Socks", "Clothing", "Dry feet, quick feet.", 1, 750, "#d62828", true),
    brand("millstone-lane", "Millstone Lane Bakery", "Food", "Up since four this morning.", 1, 800, "#9c6644", true),
    brand("bucket-brigade", "Bucket Brigade Car Wash", "Automotive", "In filthy, out famous.", 1, 850, "#0096c7", true),
    brand("seven-scoop", "Seven Scoop Ice Cream", "Food", "Six was not enough.", 1, 850, "#d6336c", true),
    brand("fizzwick", "Fizzwick Pop", "Drinks", "Shake it at your own risk.", 1, 1050, "#6a994e", true),
    brand("knuckle-and-co", "Knuckle & Co. Work Gloves", "Clothing", "Both hands, every day.", 1, 1000, "#a47148"),
    brand("ladderman", "Ladderman Roofing", "Construction", "We are always up there.", 1, 1100, "#334e68"),
    brand("twirl-and-fork", "Twirl & Fork Pasta House", "Restaurant", "Loosen the belt.", 1, 900, "#a4161a", true),
    brand("throne-room", "Throne Room Sofas", "Furniture", "Sit like you won it.", 1, 1150, "#5a189a", true),
    brand("bargain-barnyard", "Bargain Barnyard", "Retail", "Everything under one tin roof.", 1, 950, "#ae2012", true),
    brand("noodle-cannon", "Noodle Cannon", "Fast food", "Hot, fast and everywhere.", 1, 950, "#e4572e", true),
    brand("loud-larrys", "Loud Larry's Electricals", "Retail", "You heard the man.", 1, 1100, "#f9c74f"),
    brand("gumshoe", "Gumshoe Private Eyes", "Services", "We saw what you did.", 1, 900, "#3d405b"),
    brand("tumbledown", "Tumbledown Toys", "Toys", "Made to be dropped.", 1, 900, "#f3722c", true),
    brand("old-prickly", "Old Prickly Garden Centre", "Garden", "Mind your hands.", 1, 750, "#386641", true),
    brand("hook-and-holler", "Hook & Holler Bait Shop", "Outdoors", "You should have seen it.", 1, 700, "#457b9d", true),
    brand("zapline", "Zapline Electricians", "Construction", "We only make it look easy.", 1, 1050, "#fcbf49"),
    brand("tough-chew", "Tough Chew Jerky", "Food", "It fights back.", 1, 950, "#7f1d1d"),
    brand("kernel-panic", "Kernel Panic Popcorn", "Food", "Buy the big one.", 1, 900, "#c1121f", true),
    brand("slapdash", "Slapdash Paints", "Household", "Two coats, no waiting.", 1, 900, "#7209b7", true),
    brand("last-drip", "Last Drip Plumbing", "Construction", "Call before it is a pool.", 1, 950, "#1d6fa3"),
    brand("tumble-and-sons", "Tumble & Sons Laundry", "Household", "Sweat out by Tuesday.", 1, 750, "#5e60ce", true),
    brand("patchwell", "Patchwell Plasters", "Healthcare", "Stick with us.", 1, 850, "#e07a5f", true),
    brand("soft-landing", "Soft Landing Mattresses", "Furniture", "The other way to hit the canvas.", 1, 1200, "#4c5b9b", true),
    brand("double-bolt", "Double Bolt Locksmiths", "Services", "Nobody runs in on us.", 1, 950, "#6c757d"),
    brand("staple-and-spine", "Staple & Spine Comics", "Entertainment", "Ends on a cliffhanger.", 1, 800, "#ef476f", true),
    brand("low-and-loud", "Low & Loud Barbecue", "Restaurant", "Twelve hours for one bite.", 1, 1050, "#9b2226"),
    brand("stubborn-ox", "Stubborn Ox Trucks", "Automotive", "Will not be told.", 2, 2900, "#7c2d12"),
    brand("longcount", "Longcount Watches", "Luxury", "Always one second more.", 2, 2700, "#1b4332"),
    brand("broad-daylight", "Broad Daylight Sunglasses", "Clothing", "Nobody sees you wince.", 2, 2100, "#f77f00"),
    brand("bearhug", "Bearhug Cola", "Drinks", "It squeezes back.", 2, 3000, "#8b1e3f", true),
    brand("third-act", "Third Act Cosmetics", "Beauty", "Still on at the finish.", 2, 2300, "#b5179e", true),
    brand("headlock", "Headlock Audio", "Electronics", "It will not let go.", 2, 2600, "#3f37c9"),
    brand("cold-boot", "Cold Boot Computers", "Electronics", "Have you tried turning it off?", 2, 2500, "#168aad", true),
    brand("bell-and-barrel", "Bell & Barrel Brewery", "Drinks", "Last orders is a stipulation.", 2, 2800, "#99582a"),
    brand("clean-break", "Clean Break Razors", "Grooming", "One pass and out.", 2, 2200, "#118ab2"),
    brand("gone-fox", "Gone Fox Parcels", "Logistics", "On the step before you are.", 2, 2400, "#e36414", true),
    brand("highrope", "Highrope Climbing Gear", "Outdoors", "Come down when you like.", 2, 2000, "#588157"),
    brand("thickhide", "Thickhide Jackets", "Clothing", "Older than your grudges.", 2, 2300, "#3c2a21"),
    brand("deep-end-daves", "Deep End Dave's Pools", "Leisure", "Jump. It is fine.", 2, 2000, "#00a8b5", true),
    brand("ninth-life", "Ninth Life Motorcycles", "Automotive", "Use the last one well.", 2, 2700, "#212529"),
    brand("axe-and-acre", "Axe & Acre Outfitters", "Outdoors", "Bring your own weather.", 2, 2200, "#4a5759"),
    brand("dead-lift", "Dead Lift Elevators", "Construction", "Up is our business.", 2, 2600, "#52606d"),
    brand("elbow-room", "Elbow Room Go-Karts", "Leisure", "Rubbing is allowed.", 2, 2100, "#e71d36", true),
    brand("nosey-neighbour", "Nosey Neighbour Doorbells", "Electronics", "We know who rang.", 2, 2400, "#6d597a", true),
    brand("far-signal", "Far Signal Satellites", "Telecoms", "Hello from up here.", 3, 5800, "#0b3c5d", true),
    brand("pillar-and-post", "Pillar & Post Bank", "Banking", "Standing since the doors opened.", 3, 6400, "#0f5132", true),
    brand("obelisk", "Obelisk Phones", "Electronics", "Tall, dark and charged.", 3, 6300, "#2b2d42", true),
    brand("tall-order", "Tall Order Cruises", "Travel", "Unpack once.", 3, 5500, "#023e8a", true),
    brand("lantern-and-wolf", "Lantern & Wolf Pictures", "Media", "Stay for the credits.", 3, 6100, "#5f0f40", true),
    brand("velvet-hour", "Velvet Hour Perfume", "Beauty", "They will know you were here.", 3, 5200, "#7a1f5c", true),
    brand("hushwheel", "Hushwheel Electric Cars", "Automotive", "Nobody hears you coming.", 3, 6600, "#0f766e", true),
    brand("last-quarter", "Last Quarter Games", "Entertainment", "Do not blink now.", 3, 6000, "#4361a6", true),
    brand("tall-queue", "Tall Queue Tickets", "Entertainment", "Front of the line, eventually.", 3, 5300, "#ff6b35", true),
    brand("long-daylight", "Long Daylight Solar", "Energy", "The biggest light in the building.", 3, 5600, "#ee9b00", true),
    brand("drawbridge", "Drawbridge Security", "Security", "Up it goes.", 3, 5700, "#403d58", true),
  ]);
  const byId = (id) => SPONSORS.find((s) => s.id === id) || null;
  const money = (n) => "$" + Math.round(n).toLocaleString();
  const dangerous = (segment) => /hardcore|cage|ladder|death|street/i.test(segment?.matchType || "");
  const dirty = (segment) => /dirty|interference|low blow/i.test(segment?.finish || "");

  /*
    Relationships. Every deal a sponsor has had with you counts: a segment that
    delivered (and paid a quarter more) +2, a deal honoured +1, a segment that
    flopped (under FLOP_BELOW) -2, a family brand paying half -3. The total,
    from RELATION.min to RELATION.max, moves the fee: +1% a point up to +10%,
    -5% a point down to -30%. At PARTNER_AT a sponsor stays with you whatever
    your popularity; at PULLED_OUT_AT it will not work with you. Read from the
    saved show history, so the board quotes what settlement pays.
  */
  const RELATION = Object.freeze({ min: -6, max: 10, upPerPoint: 0.01, downPerPoint: 0.05, PARTNER_AT: 6, PULLED_OUT_AT: -4, FLOP_BELOW: 55 });
  function outcomeOf(line, show) {
    if (line.outcome) return line.outcome;
    // Deals saved before outcomes were recorded: read them from the note.
    if (/paid half/.test(line.note || "")) return "halved";
    if (/quarter more/.test(line.note || "")) return "delivered";
    if (line.placement === "ring") return "honoured";
    const score = Number(show.scores?.[line.index]);
    return Number.isFinite(score) && score < RELATION.FLOP_BELOW ? "flat" : "honoured";
  }
  const POINTS = Object.freeze({ delivered: 2, honoured: 1, flat: -2, halved: -3 });
  function relationship(id, history = State.getShowHistory()) {
    let points = 0,
      deals = 0;
    for (const show of Array.isArray(history) ? history : [])
      for (const line of Array.isArray(show?.sponsors?.lines) ? show.sponsors.lines : [])
        if (line.sponsorId === id) {
          points += POINTS[outcomeOf(line, show)] || 0;
          deals += 1;
        }
    const level = Math.max(RELATION.min, Math.min(RELATION.max, points)),
      factor = level >= 0 ? 1 + level * RELATION.upPerPoint : 1 + level * RELATION.downPerPoint,
      status = level >= RELATION.PARTNER_AT ? "partner" : level <= RELATION.PULLED_OUT_AT ? "pulled-out" : level > 0 ? "warm" : level < 0 ? "wary" : "new";
    const label = { partner: "Partner", "pulled-out": "Pulled out", warm: "Warm", wary: "Wary", new: deals ? "Steady" : "New" }[status];
    return { level, deals, factor: Math.round(factor * 100) / 100, status, label };
  }
  const relationLabel = (r) => (r.factor === 1 ? r.label : `${r.label} ${r.factor > 1 ? "+" : "−"}${Math.round(Math.abs(r.factor - 1) * 100)}%`);

  // Who will work with you: their tier's popularity, unless they are a partner; never once they have pulled out.
  const available = (popularity = State.getCampaignState().popularity, history = State.getShowHistory()) =>
    SPONSORS.filter((s) => {
      const r = relationship(s.id, history);
      return r.status !== "pulled-out" && (r.status === "partner" || popularity >= TIER_POPULARITY[s.tier]);
    });

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.sponsors, null);
    const map = (value) => (value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {});
    return { ring: map(saved?.ring), posts: map(saved?.posts), deals: map(saved?.deals) };
  }
  // One ID for every part a deal used to have.
  const usual = (place, id) => (typeof id === "string" && id ? Object.fromEntries(PARTS[place].usual.map((n) => [n, id])) : {});
  const parted = (saved) => (saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {});
  // The IDs on the sides of the ring or on its posts, from a save, as { n: id }. A
  // brand that took the offer for the posts has every one that wasn't sold on its own.
  const idsOn = (state, place, week) =>
    place === "ring"
      ? typeof state.ring[week] === "string" ? usual("ring", state.ring[week]) : { ...parted(state.ring[week]) }
      : { ...usual("posts", parted(state.deals[week]).posts), ...parted(state.posts[week]) };
  const branded = (place, ids) => Object.fromEntries(PARTS[place].list.map((n) => [n, byId(ids[n])]).filter(([, sponsor]) => sponsor));
  // Who has which on a date, as { n: brand }.
  const parts = (week, place) => branded(place, idsOn(read(), place, week));

  // Everything sold at ringside for a date, one entry for each brand and place:
  // [{ place, sponsor, parts }], in the order of PLACES. Only the ring and its posts
  // have parts, and a brand has one deal for all of its own.
  function deals(week) {
    const accepted = brands(parted(read().deals[week]));
    return Object.keys(PLACES).flatMap((place) => {
      if (!PARTS[place]) return accepted[place] ? [{ place, sponsor: accepted[place] }] : [];
      const has = parts(week, place);
      return [...new Set(PARTS[place].list.map((n) => has[n]).filter(Boolean))].map((sponsor) => ({
        place,
        sponsor,
        parts: Object.keys(has).map(Number).filter((n) => has[n] === sponsor),
      }));
    });
  }
  // The same as { place: brand }, with the ring and its posts under the brand the main
  // camera sees best.
  function sold(week) {
    const out = {};
    for (const { place, sponsor } of deals(week)) out[place] ??= sponsor;
    return out;
  }
  const ringFor = (week) => sold(week).ring ?? null;
  // The brands of a { place: id } map, in the order of PLACES. A place nobody
  // bought, or whose brand is no longer on the list, is left out.
  const brands = (ids) =>
    Object.fromEntries(
      Object.keys(PLACES)
        .map((place) => [place, typeof ids?.[place] === "string" ? byId(ids[place]) : null])
        .filter(([, sponsor]) => sponsor),
    );
  // What was sold can be written as deals() has it, as the ring sponsor's ID alone, as
  // { place: id } or as { place: brand }. Gives [{ place, id, parts }].
  const listed = (places) =>
    Array.isArray(places)
      ? places.map(({ place, sponsor, parts }) => ({ place, id: sponsor.id, parts }))
      : typeof places === "string"
        ? places ? [{ place: "ring", id: places }] : []
        : Object.keys(PLACES)
            .map((place) => ({ place, id: places?.[place]?.id ?? places?.[place] }))
            .filter(({ id }) => id);

  // Who was where at a settled show, as { place: brand }, from what the show saved.
  const placed = (settled) =>
    brands(
      Object.fromEntries((Array.isArray(settled?.lines) ? settled.lines : []).map((line) => [line?.placement, line?.sponsorId]).reverse()),
    );
  const onRing = (settled) => placed(settled).ring ?? null;
  // Who had which side of the ring, or which post, at a settled show, as { n: brand }.
  // A show from before they were sold one by one has none, and gives null.
  function partsOf(settled, place) {
    const lines = (Array.isArray(settled?.lines) ? settled.lines : []).filter(
      (line) => line?.placement === place && Array.isArray(line.parts),
    );
    return lines.length
      ? branded(place, Object.fromEntries(lines.flatMap(({ parts, sponsorId }) => parts.map((n) => [n, sponsorId]))))
      : null;
  }

  function checkDate(week) {
    if (week < State.getWeek() || State.getShowHistory().some((show) => Number(show.week) === week))
      throw new Error("That date has already been run.");
  }
  const refusal = (sponsor, otherwise) =>
    relationship(sponsor.id).status === "pulled-out" ? `${sponsor.name} has pulled out after deals that went wrong.` : otherwise;

  /*
    The brands that ask to be on a show, as [{ place, sponsor }]. The bigger the
    company, the more of them ask, and more still for a special event. Which
    brands, and for what, is fixed by the career and the date, so it is the same
    every time you look and nothing you do on the board changes it.
  */
  function offers({ week, special = false }, popularity = State.getCampaignState().popularity) {
    const roll = (what) => window.RingmasterSim.roll(`${State.getTerritorySeed()}/sponsors/${week}/${what}`),
      chance = Math.max(18, Math.min(60, (popularity - 10) / 1.2)) + (special ? 20 : 0),
      open = available(popularity),
      taken = new Set(),
      out = [];
    for (const place of ASKED) {
      if (roll(place) >= chance) continue;
      // The mat is what the bigger spenders want.
      const free = open.filter((s) => !taken.has(s.id)).sort((a, b) => b.fee - a.fee),
        keen = place === "mat" ? free.slice(0, Math.ceil(free.length / 3)) : free;
      if (!keen.length) continue;
      const sponsor = keen[Math.floor((roll(place + "/who") * keen.length) / 100)];
      taken.add(sponsor.id);
      out.push({ place, sponsor });
    }
    return out;
  }

  // What has been sold for a date and what is still on the table, by place and in
  // the order of PLACES: [{ place, sponsor, accepted }]. A deal already made stays
  // on the list whatever has happened to the company since.
  function atRingside(date) {
    const deals = brands(parted(read().deals[date.week])),
      asking = new Map(offers(date).map(({ place, sponsor }) => [place, sponsor]));
    return ASKED.map((place) => ({ place, sponsor: deals[place] ?? asking.get(place), accepted: Boolean(deals[place]) })).filter(
      ({ sponsor }) => sponsor,
    );
  }

  // Takes an offer for a date that has not run, or turns it down again with "".
  function accept(date, place, id) {
    const week = Number(date.week);
    checkDate(week);
    if (!ASKED.includes(place)) throw new Error("Choose a place on the list.");
    if (id && !offers(date).some((o) => o.place === place && o.sponsor.id === id))
      throw new Error("That offer is not on the table for this date.");
    const state = read(),
      { [place]: _, ...rest } = state.deals[week] ?? {};
    // The offer is for every post, whoever had one before.
    if (id && place === "posts") delete state.posts[week];
    state.deals[week] = id ? { ...rest, [place]: id } : rest;
    if (!Object.keys(state.deals[week]).length) delete state.deals[week];
    State.writeJson(State.STORAGE_KEYS.sponsors, state);
    return sold(week);
  }

  // Sells sides of the ring or posts for a date that has not run, as { n: id }. One
  // with "" goes back to your own show, and one that isn't named stays as it is.
  function setParts(week, place, change) {
    week = Number(week);
    checkDate(week);
    const state = read(),
      { list } = PARTS[place],
      ids = idsOn(state, place, week);
    for (const [n, id] of Object.entries(change)) {
      if (!list.includes(Number(n))) throw new Error(place === "ring" ? "The ring has four sides." : "The ring has four posts.");
      if (id && !byId(id)) throw new Error("Choose a sponsor on the list.");
      if (id && !available().some((s) => s.id === id))
        throw new Error(refusal(byId(id), `${byId(id).name} will not work with a promotion your size yet.`));
      ids[n] = id;
    }
    // Whoever took the offer for the posts keeps it for as long as they have one left.
    const { posts: whole, ...rest } = parted(state.deals[week]),
      kept = place === "posts" && whole && list.some((n) => ids[n] === whole) ? whole : "";
    if (place === "posts" && whole && !kept) {
      if (Object.keys(rest).length) state.deals[week] = rest;
      else delete state.deals[week];
    }
    const own = Object.entries(ids).filter(([, id]) => (kept ? id !== kept : id));
    if (own.length) state[place][week] = Object.fromEntries(own);
    else delete state[place][week];
    State.writeJson(State.STORAGE_KEYS.sponsors, state);
    return parts(week, place);
  }
  // Gives one sponsor the two sides a ring sponsor usually has, or clears the ring with "".
  function setRing(week, id) {
    setParts(week, "ring", Object.fromEntries(PARTS.ring.list.map((n) => [n, PARTS.ring.usual.includes(n) ? id : ""])));
    return ringFor(week);
  }

  // Why a card's sponsor deals cannot run as booked. `places` is what was sold at ringside.
  function bookingProblems(card, places = "", popularity = State.getCampaignState().popularity) {
    const out = [],
      ringside = listed(places),
      deals = (Array.isArray(card) ? card : []).filter((s) => s.sponsorId),
      open = available(popularity);
    if (deals.length > MAX_SEGMENT_DEALS) out.push(`Only ${MAX_SEGMENT_DEALS} segments can be sponsored on one show; ${deals.length} are.`);
    const seen = new Set();
    // One brand can have sides of the ring and posts as well.
    const whole = ringside.filter(({ place, id }) => place !== "posts" || !ringside.some((other) => other.place === "ring" && other.id === id));
    for (const { id } of whole) {
      if (seen.has(id) && byId(id)) out.push(`${byId(id).name} is on this show more than once.`);
      seen.add(id);
    }
    for (const segment of deals) {
      const sponsor = byId(segment.sponsorId);
      if (!sponsor) out.push(`${segment.name} names a sponsor that is not on the list.`);
      else if (!open.includes(sponsor))
        out.push(refusal(sponsor, `${sponsor.name} will not sponsor a promotion with popularity under ${TIER_POPULARITY[sponsor.tier]}.`));
      else if (seen.has(sponsor.id)) out.push(`${sponsor.name} is on this show more than once.`);
      if (sponsor) seen.add(sponsor.id);
    }
    for (const { place, id } of ringside) {
      const sponsor = byId(id);
      if (!sponsor) out.push(place === "ring" ? "The ring sponsor is not on the list." : `The sponsor of ${PLACES[place].where} is not on the list.`);
      else if (!open.includes(sponsor)) out.push(`${sponsor.name} will not put its name on ${place === "ring" ? "your ring" : PLACES[place].where} yet.`);
    }
    return out;
  }

  // What a crowd is worth to a sponsor, against a full home arena.
  const reach = (attendance) => Math.max(0.5, Math.min(2.5, Number(attendance || 0) / 1200));

  // What a deal should pay before the show: the base fee at tonight's projected crowd.
  // The relationship moves it up or down. `count` is how many sides of the ring or posts it has.
  const quote = (sponsor, attendance, placement = "segment", history = State.getShowHistory(), count = undefined) => {
    const one = PARTS[placement],
      pays = one ? (one.pays[count ?? one.usual.length] ?? 0) : (PLACES[placement]?.pays ?? 1);
    return Math.round((sponsor.fee * pays * reach(attendance) * relationship(sponsor.id, history).factor) / 50) * 50;
  };
  // What everything sold at ringside should pay.
  const worth = (sold, attendance, history = State.getShowHistory()) =>
    sold.reduce((sum, { place, sponsor, parts }) => sum + quote(sponsor, attendance, place, history, parts?.length), 0);

  // What the sponsors on one show cost in fan trust, and why: `ids` are the brands on
  // it. Fans tire of adverts, and want to see whose show it is somewhere round the ring.
  function patience(ids, sold = []) {
    const count = new Set(ids).size,
      tired = Math.max(0, count - PATIENCE),
      sides = sold.filter(({ place }) => place === "ring").reduce((sum, { parts }) => sum + (parts?.length ?? 0), 0),
      lost = sides >= PARTS.ring.list.length ? 1 : 0;
    return {
      count,
      cost: tired + lost,
      notes: [
        tired && `There were ${count} sponsors on the show. It felt like an advert. Fan trust -${tired}.`,
        lost && `Every side of the ring was sold, and nothing round it said whose show it was. Fan trust -${lost}.`,
      ].filter(Boolean),
    };
  }

  /*
    What the sponsors pay for a show that has happened. results: one entry per
    segment in card order, each with a score. Returns each deal with its
    amount and why, the total, and what a show sold on every side does to
    fan trust. `places` is what was sold at ringside.
  */
  function settle(card, results, attendance, places = "") {
    const lines = [],
      list = Array.isArray(card) ? card : [];
    list.forEach((segment, index) => {
      const sponsor = byId(segment.sponsorId);
      if (!sponsor) return;
      const score = Number(results?.find((r) => r.index === index)?.score ?? results?.[index]?.score ?? 0),
        base = quote(sponsor, attendance);
      const r = relationship(sponsor.id);
      let amount = base,
        outcome = score < RELATION.FLOP_BELOW ? "flat" : "honoured",
        why = `${segment.name} was presented by ${sponsor.name}${r.factor !== 1 ? ` (${relationLabel(r).toLowerCase()} on the fee)` : ""}`;
      if (sponsor.family && (dirty(segment) || dangerous(segment))) {
        amount = Math.round(base / 2);
        outcome = "halved";
        why += `, who paid half: a family brand does not want its name on ${dangerous(segment) ? "that kind of match" : "a dirty finish"}`;
      } else if (score >= DELIVERED_SCORE) {
        amount = Math.round(base * 1.25);
        outcome = "delivered";
        why += `, who paid a quarter more for a segment that scored ${score}`;
      } else if (outcome === "flat") why += `; the segment scored ${score} and they noticed`;
      lines.push({ sponsorId: sponsor.id, sponsor: sponsor.name, placement: "segment", index, amount, outcome, note: `${why}. ${money(amount)}.` });
    });
    const ringside = listed(places)
      .map(({ id, ...deal }) => ({ ...deal, sponsor: byId(id) }))
      .filter(({ sponsor }) => sponsor);
    for (const { place, sponsor, parts } of ringside) {
      const base = quote(sponsor, attendance, place, undefined, parts?.length),
        rough = sponsor.family && list.some(dangerous),
        amount = rough ? Math.round(base / 2) : base;
      lines.push({
        sponsorId: sponsor.id,
        sponsor: sponsor.name,
        placement: place,
        ...(parts ? { parts: [...parts] } : {}),
        amount,
        outcome: rough ? "halved" : "honoured",
        note: `${sponsor.name} ${parts ? `had its name on ${PARTS[place].said[parts.length]}` : PLACES[place].said}${rough ? " and paid half after a dangerous match was fought there" : ""}. ${money(amount)}.`,
      });
    }
    const { cost, notes } = patience(lines.map(({ sponsorId }) => sponsorId), ringside);
    return {
      lines,
      total: lines.reduce((sum, line) => sum + line.amount, 0),
      fanTrust: cost ? -cost : 0,
      note: notes.join(" "),
    };
  }

  window.RingmasterSponsors = Object.freeze({
    MAX_SEGMENT_DEALS,
    PATIENCE,
    PLACES,
    PARTS,
    TIER_POPULARITY,
    SPONSORS,
    byId,
    available,
    ringFor,
    onRing,
    setRing,
    parts,
    partsOf,
    setParts,
    deals,
    worth,
    patience,
    offers,
    atRingside,
    accept,
    sold,
    placed,
    bookingProblems,
    quote,
    settle,
    RELATION,
    relationship,
    relationLabel,
  });
})();
