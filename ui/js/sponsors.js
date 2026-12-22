/*
  Ringmaster sponsors: fictional brands that pay to be on your show.

  A sponsor can present one segment ("this match is presented by...") or put
  its name on the ring for the night. Nothing is paid when a deal is chosen:
  the money is worked out once, at settlement, from the crowd that actually
  came and what actually happened in the segment. Every brand here is
  invented for the game. Sponsors remember how their deals went (see RELATION).
*/
(function () {
  const State = window.RingmasterState;
  const MAX_SEGMENT_DEALS = 2,
    RING_MULTIPLIER = 2,
    DELIVERED_SCORE = 80;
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
    return { ring: saved && typeof saved.ring === "object" && saved.ring ? { ...saved.ring } : {} };
  }
  const ringFor = (week) => byId(read().ring[week]);

  // The brand whose name was on the ring at a settled show, from what the show
  // saved. Null if nobody bought it, or the brand is no longer on the list.
  const onRing = (settled) =>
    byId((Array.isArray(settled?.lines) ? settled.lines : []).find((line) => line?.placement === "ring")?.sponsorId);

  // Puts a sponsor's name on the ring for a date that has not run, or clears it with "".
  function setRing(week, id) {
    week = Number(week);
    if (week < State.getWeek() || State.getShowHistory().some((show) => Number(show.week) === week))
      throw new Error("That date has already been run.");
    if (id && !byId(id)) throw new Error("Choose a sponsor on the list.");
    if (id && !available().some((s) => s.id === id))
      throw new Error(relationship(id).status === "pulled-out" ? `${byId(id).name} has pulled out after deals that went wrong.` : `${byId(id).name} will not work with a promotion your size yet.`);
    const state = read();
    if (id) state.ring[week] = id;
    else delete state.ring[week];
    State.writeJson(State.STORAGE_KEYS.sponsors, state);
    return ringFor(week);
  }

  // Why a card's sponsor deals cannot run as booked.
  function bookingProblems(card, ringId = "", popularity = State.getCampaignState().popularity) {
    const out = [],
      deals = (Array.isArray(card) ? card : []).filter((s) => s.sponsorId),
      open = available(popularity);
    if (deals.length > MAX_SEGMENT_DEALS) out.push(`Only ${MAX_SEGMENT_DEALS} segments can be sponsored on one show; ${deals.length} are.`);
    const seen = new Set(ringId ? [ringId] : []);
    for (const segment of deals) {
      const sponsor = byId(segment.sponsorId);
      if (!sponsor) out.push(`${segment.name} names a sponsor that is not on the list.`);
      else if (!open.includes(sponsor))
        out.push(relationship(sponsor.id).status === "pulled-out" ? `${sponsor.name} has pulled out after deals that went wrong.` : `${sponsor.name} will not sponsor a promotion with popularity under ${TIER_POPULARITY[sponsor.tier]}.`);
      else if (seen.has(sponsor.id)) out.push(`${sponsor.name} is on this show more than once.`);
      if (sponsor) seen.add(sponsor.id);
    }
    if (ringId && !byId(ringId)) out.push("The ring sponsor is not on the list.");
    else if (ringId && !open.includes(byId(ringId))) out.push(`${byId(ringId).name} will not put its name on your ring yet.`);
    return out;
  }

  // What a crowd is worth to a sponsor, against a full home arena.
  const reach = (attendance) => Math.max(0.5, Math.min(2.5, Number(attendance || 0) / 1200));

  // What a deal should pay before the show: the base fee at tonight's projected crowd.
  // The relationship moves it up or down.
  const quote = (sponsor, attendance, placement = "segment", history = State.getShowHistory()) =>
    Math.round((sponsor.fee * (placement === "ring" ? RING_MULTIPLIER : 1) * reach(attendance) * relationship(sponsor.id, history).factor) / 50) * 50;

  /*
    What the sponsors pay for a show that has happened. results: one entry per
    segment in card order, each with a score. Returns each deal with its
    amount and why, the total, and what a show sold on every side does to
    fan trust.
  */
  function settle(card, results, attendance, ringId = "") {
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
    const ring = byId(ringId);
    if (ring) {
      const base = quote(ring, attendance, "ring"),
        rough = ring.family && list.some(dangerous),
        amount = rough ? Math.round(base / 2) : base;
      lines.push({
        sponsorId: ring.id,
        sponsor: ring.name,
        placement: "ring",
        amount,
        outcome: rough ? "halved" : "honoured",
        note: `${ring.name} had its name on the ring${rough ? " and paid half after a dangerous match was fought on it" : ""}. ${money(amount)}.`,
      });
    }
    const soldOut = lines.length >= MAX_SEGMENT_DEALS + 1;
    return {
      lines,
      total: lines.reduce((sum, line) => sum + line.amount, 0),
      fanTrust: soldOut ? -1 : 0,
      note: soldOut ? "Every slot on the show was sold. It felt like an advert. Fan trust -1." : "",
    };
  }

  window.RingmasterSponsors = Object.freeze({
    MAX_SEGMENT_DEALS,
    TIER_POPULARITY,
    SPONSORS,
    byId,
    available,
    ringFor,
    onRing,
    setRing,
    bookingProblems,
    quote,
    settle,
    RELATION,
    relationship,
    relationLabel,
  });
})();
