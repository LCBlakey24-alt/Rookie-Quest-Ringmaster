/*
  Ringmaster calendar: one home arena, one rival date and one special event
  in each four-week month.

  The calendar decides what kind of show a week holds; the booking board and
  night report read it rather than letting a card choose its own format. A
  venue is charged and a gate is banked once, when that week's show settles.
*/
(function () {
  const State = window.RingmasterState,
    Sim = window.RingmasterSim,
    Layout = window.RingmasterArenaLayout;
  const WEEKS_PER_MONTH = 4,
    // A season is three months; its last week holds the season finale, which draws a quarter more.
    WEEKS_PER_SEASON = 12,
    FINALE_DRAW = 1.25;
  const WEEKLY = "Weekly show",
    SPECIAL = "Pay-per-view";
  const VENUES = Object.freeze({
    hall: Object.freeze({ id: "hall", venueTier: "hall", name: "Community hall", capacity: 600, hire: 2500, ticket: 20, deposit: 0 }),
    home: Object.freeze({ id: "home", venueTier: "fieldhouse", name: "Home arena", capacity: 1200, hire: 6000, ticket: 20, deposit: 0 }),
    civic: Object.freeze({ id: "civic", venueTier: "theatre", name: "Civic centre", capacity: 2500, hire: 9000, ticket: 20, deposit: 0 }),
    special: Object.freeze({ id: "special", venueTier: "arena", name: "Special event arena", capacity: 5000, hire: 40000, ticket: 35, deposit: 10000 }),
    // Five times the hire of the arena. It pays only for a promotion with a big name: see `following`.
    stadium: Object.freeze({ id: "stadium", venueTier: "stadium", name: "National stadium", capacity: 20000, hire: 200000, ticket: 30, deposit: 50000 }),
  });
  // Where the special event can be held. The arena is the usual place; the stadium takes one show a season.
  const SPECIAL_VENUES = Object.freeze(["special", "stadium"]);
  // Production packages are per-show hires, not owned modular assets. The
  // actual booked venue decides whether a known package can fit; the optional
  // presentation artwork/tier on a card does not change the financial venue.
  const EQUIPMENT_REQUIREMENTS = Object.freeze({
    equip_basic: Object.freeze({ name: "Basic Indie Setup", minimum: "hall" }),
    equip_old_school: Object.freeze({ name: "Old-School Road Kit", minimum: "hall" }),
    equip_standard: Object.freeze({ name: "Standard Arena Setup", minimum: "home" }),
    equip_premium: Object.freeze({ name: "Premium Stage Build", minimum: "civic" }),
  });
  const VENUE_ORDER = Object.freeze(["hall", "home", "civic", "special", "stadium"]);

  function equipmentProblem(date, setup) {
    const rank = VENUE_ORDER.indexOf(date?.venueId);
    if (rank < 0 || !setup) return "";
    // Both identifiers exist in old browser saves. Check either if present;
    // unrecognised pre-existing package records are left intact, not migrated.
    for (const id of [setup.equipment?.id, setup.equipmentId]) {
      if (!Object.hasOwn(EQUIPMENT_REQUIREMENTS, id)) continue;
      const requirement = EQUIPMENT_REQUIREMENTS[id];
      if (rank < VENUE_ORDER.indexOf(requirement.minimum))
        return `${requirement.name} cannot fit the ${date.venue.toLowerCase()}. Choose ${VENUES[requirement.minimum].name.toLowerCase()} or a larger venue, or change Production equipment.`;
    }
    return "";
  }
  // Extra production modules can be hired for one date or bought once.
  // Plans never carry over automatically to the following week. An owned
  // module replaces any hire of that same ID, rather than adding a second fee.
  const modules = State.PRODUCTION_MODULES;
  function readInventory() {
    return State.readJson(State.STORAGE_KEYS.productionInventory, { version: 1, owned: {}, plan: null });
  }
  function moduleFits(date, id) {
    const item = modules[id];
    return Object.hasOwn(modules, id) &&
      VENUE_ORDER.indexOf(date.venueId) >= VENUE_ORDER.indexOf(item.minimumVenue);
  }
  function moduleProblem(date, id) {
    if (moduleFits(date, id)) return "";
    const { name, minimumVenue } = modules[id],
      room = VENUES[minimumVenue].name.toLowerCase();
    return minimumVenue === VENUE_ORDER.at(-1)
      ? `${name} requires the ${room}.`
      : `${name} requires the ${room} or a larger booked venue.`;
  }
  // What a show uses. A ready-made company's own equipment goes to every show it
  // fits until it is taken off, and so does the biggest ring anybody has bought;
  // the rest is chosen week by week.
  function showModes(date, data = readInventory()) {
    if (data.plan?.week === date.week) return { ...data.plan.modes };
    const here = (id) => Object.hasOwn(data.owned, id) && moduleFits(date, id),
      ring = Object.values(modules).filter((item) => item.ring && here(item.id)).sort((a, b) => b.ring - a.ring)[0],
      own = (State.getHouse()?.equipment || []).filter((id) => !modules[id].ring && here(id));
    return Object.fromEntries([...own, ...(ring ? [ring.id] : [])].map((id) => [id, "owned"]));
  }
  // A show has one ring. A bigger one takes the place of whatever was booked.
  function useModule(modes, id, mode) {
    if (modules[id].ring) for (const other of Object.keys(modes)) if (modules[other]?.ring) delete modes[other];
    modes[id] = mode;
  }
  function inventoryPreview(date = dateFor(State.getWeek())) {
    const data = readInventory(), modes = showModes(date, data);
    const items = [], problems = [];
    for (const id of Object.keys(modules)) {
      if (!modes[id]) continue;
      const item = modules[id], owned = Object.hasOwn(data.owned, id);
      if (!moduleFits(date, id)) { problems.push(moduleProblem(date, id)); continue; }
      if (modes[id] === "owned" && !owned) { problems.push(`${item.name} is no longer owned.`); continue; }
      const mode = owned ? "owned" : "hire";
      items.push({ id, name: item.name, mode, hireCost: mode === "hire" ? item.hire : 0, rating: item.rating });
    }
    return { version: 1, week: date.week, venueTier: date.venueTier, items,
      hireCost: items.reduce((n, i) => n + i.hireCost, 0),
      rating: Math.round(items.reduce((n, i) => n + i.rating, 0) * 10) / 10, problems };
  }
  function editInventory(id, action) {
    return State.transaction(() => {
      if (!State.hasCampaign() || !Object.hasOwn(modules, id))
        throw new Error("Choose an available production module in a career.");
      const item = modules[id], data = readInventory(), week = State.getWeek(),
        date = dateFor(week), modes = showModes(date, data);
      if (action !== "remove" && !moduleFits(date, id)) throw new Error(moduleProblem(date, id));
      const alreadyOwned = Object.hasOwn(data.owned, id);
      if (action === "buy") {
        if (alreadyOwned) throw new Error("This module is already owned.");
        const state = State.getCampaignState();
        if (state.cash < item.buy) throw new Error("Insufficient campaign funds.");
        // Both ownership and the bank debit are part of the same transaction.
        data.owned = { ...data.owned, [id]: { week, cost: item.buy } };
        State.setCampaignState({ ...state, cash: state.cash - item.buy });
        useModule(modes, id, "owned");
      } else if (action === "hire") {
        if (alreadyOwned) throw new Error("Use the owned module for no extra hire.");
        useModule(modes, id, "hire");
      } else if (action === "owned") {
        if (!alreadyOwned) throw new Error("Buy this module before using it as owned equipment.");
        useModule(modes, id, "owned");
      } else if (action === "remove") delete modes[id];
      else throw new Error("Unknown production module action.");
      State.writeJson(State.STORAGE_KEYS.productionInventory, { ...data, plan: { week, modes } });
      return inventoryPreview(date);
    });
  }
  // Every size of ring a date could have, for the booking board. The smallest is
  // the one a company starts with, and costs nothing.
  function ringChoices(date) {
    const data = readInventory(), modes = showModes(date, data);
    const bigger = Object.values(modules).filter(({ ring }) => ring).map(({ id, ring, hire }) => ({
      id, feet: ring, owned: Object.hasOwn(data.owned, id), hire, chosen: Boolean(modes[id]), problem: moduleProblem(date, id) }));
    return [{ id: "", feet: 16, owned: true, hire: 0, chosen: !bigger.some(({ chosen }) => chosen), problem: "" }, ...bigger];
  }
  function chooseRing(id) {
    if (id) return editInventory(id, Object.hasOwn(readInventory().owned, id) ? "owned" : "hire");
    const { id: other } = ringChoices(dateFor(State.getWeek())).find(({ chosen }) => chosen);
    return other ? editInventory(other, "remove") : inventoryPreview();
  }
  // ---- What the look of a show costs --------------------------------------
  // The stage, its ramp and lights and the fireworks of a date (`bill` in
  // arena-layout.js). Nothing is charged until the show settles.
  const stagingUsual = (date) => Layout.FIREWORKS_USUAL[date.special ? "special" : "weekly"];
  const fireworksLevel = ({ touringLevels, touringAssets }) =>
    Number.isInteger(touringLevels?.fireworks) ? touringLevels.fireworks
      : Array.isArray(touringAssets) && touringAssets.includes("fireworks") ? 5 : 0;
  // A stage that is already in the truck: the set of a ready-made company's
  // weekly show, or one that an earlier show in the archive was held on.
  const setName = (arena) => arena?.stage && (arena.stage === "custom" ? arena.design : arena.stage);
  // Prices any look for a date. Reads the career once, for a page of prices.
  function stagingPrices(date) {
    const designs = State.readJson(State.STORAGE_KEYS.stageDesigns, null)?.designs ?? {},
      built = new Set([State.getHouse()?.shows.weekly.arena, ...State.getShowHistory().map((show) => show.calendar?.arena)].map(setName)),
      terms = {
        screens: inventoryPreview(date).items.some(({ id }) => id === "led-scenery"),
        included: stagingUsual(date),
        level: fireworksLevel(State.getCampaignState()),
      };
    return (arena) => Layout.bill(arena, date.venueTier, {
      ...terms,
      design: arena.stage === "custom" ? designs[arena.design] : undefined,
      built: Boolean(setName(arena)) && built.has(setName(arena)),
    });
  }
  function stagingPreview(date = dateFor(State.getWeek())) {
    const { items, cost, rating } = stagingPrices(date)(date.arena),
      hire = inventoryPreview(date).hireCost,
      cash = Math.max(0, Number(State.getCampaignState().cash || 0)),
      money = (n) => "$" + Math.round(n).toLocaleString("en-US");
    // Nobody builds on credit. The building's own stage is always free.
    const problem = cost && cost + hire > cash
      ? `The stage, lights and fireworks cost ${money(cost)}${hire ? ` and the hired equipment ${money(hire)}` : ""}, and there is ${money(cash)} in the bank. Choose a cheaper look, or the building's own stage for nothing.`
      : "";
    return { version: 1, week: date.week, items, cost, rating, problem };
  }
  // The look every building has for nothing.
  const PLAIN = Object.freeze({ stage: "house", fireworks: "none" });
  window.RingmasterStaging = Object.freeze({
    preview: stagingPreview,
    // What a date would cost with one part of its look changed.
    prices(date) {
      const price = stagingPrices(date);
      return (arena, part) => price(Layout.complete(Layout.merge(arena, part), date.venueTier, stagingUsual(date)));
    },
    plain: (week) => setPlan(week, { arena: PLAIN }),
  });

  window.RingmasterProductionInventory = Object.freeze({
    modules, read: readInventory, modes: showModes, preview: inventoryPreview, fits: moduleFits, problem: moduleProblem,
    buy: id => editInventory(id, "buy"),
    hire: id => editInventory(id, "hire"),
    useOwned: id => editInventory(id, "owned"),
    remove: id => editInventory(id, "remove"),
    rings: ringChoices, chooseRing,
  });
  // A weekly show can be put in any of these; the special event has its own arena.
  const WEEKLY_VENUES = Object.freeze(["hall", "home", "civic"]);
  // How many people a date could draw at full interest and the standard price.
  const MARKET = Object.freeze({ weekly: 1600, special: 4500 });
  // People travel to a stadium for a name they know. Up to popularity `from` it draws no more than the arena
  // would, and the number who would come grows evenly from there to `market` at popularity `to`.
  const FOLLOWING = Object.freeze({ from: 55, to: 95, market: 14000 });
  // Price moves demand more than it moves the ticket: only a full house rewards a dear seat.
  const PRICES = Object.freeze({
    value: Object.freeze({ id: "value", name: "Value", ticket: 0.7, demand: 1.3 }),
    standard: Object.freeze({ id: "standard", name: "Standard", ticket: 1, demand: 1 }),
    premium: Object.freeze({ id: "premium", name: "Premium", ticket: 1.4, demand: 0.65 }),
  });
  const SELL_OUT = 0.95,
    HALF_EMPTY = 0.5;
  // The four companies you compete with. A company's `key` is the name it had first: saved careers
  // and every seeded draw go by it, so it never changes when the name on show does.
  const COMPANIES = Object.freeze(
    [
      ["Beacon State Championship", "American Wrestling Union"],
      ["Black Hour Wrestling", "Royal British Wrestling"],
      ["Lucha Obsidiana", "Lucha Nacional Mexicana"],
      ["Kodō Strong Pro", "Japan Ring Wrestling"],
    ].map(([key, name]) => Object.freeze({ key, name })),
  );
  // A ready-made company has rivals of its own, written into its career when it started.
  const companies = () => State.getHouse()?.rivals.map(({ name }) => ({ key: name, name })) ?? COMPANIES,
    rivals = () => companies().map((company) => company.name),
    rivalName = (name) => COMPANIES.find((company) => company.key === name)?.name ?? name;
  const TIRED = 60,
    WEEKLY_RECOVERY = 8;

  const seasonOf = (week) => Math.floor((Math.max(1, Number(week) || 1) - 1) / WEEKS_PER_SEASON) + 1;
  const isFinale = (week) => Number(week) % WEEKS_PER_SEASON === 0;
  const monthOf = (week) => Math.floor((Math.max(1, Number(week) || 1) - 1) / WEEKS_PER_MONTH) + 1;
  const weeksIn = (month) =>
    Array.from({ length: WEEKS_PER_MONTH }, (_, i) => (month - 1) * WEEKS_PER_MONTH + i + 1);

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.calendar, null);
    const specials = saved && typeof saved.specials === "object" && saved.specials ? saved.specials : {};
    const plans = saved && typeof saved.plans === "object" && saved.plans ? saved.plans : {};
    return { specials: { ...specials }, plans: { ...plans } };
  }

  // Where a month's confirmed special event is held. One confirmed before there was a choice is in the arena.
  const specialVenue = (month) => {
    const saved = read().specials[month]?.venue;
    return SPECIAL_VENUES.includes(saved) ? saved : "special";
  };

  // The venue and price chosen for a date. A special event keeps the venue it was confirmed with.
  function planFor(week, special) {
    const saved = read().plans[week] || {};
    return {
      venue: special ? specialVenue(monthOf(week)) : WEEKLY_VENUES.includes(saved.venue) ? saved.venue : "home",
      price: PRICES[saved.price] ? saved.price : "standard",
    };
  }

  // How the hall is set up on a date: what was chosen for it, or else what the
  // promotion last chose for an earlier one.
  // A ready-made company comes with a set-up for its weekly show and one for
  // each month's special event. A change to one of them leaves the others alone.
  function arenaChoice(week, special = specialWeek(monthOf(week)) === week) {
    const { plans } = read(),
      house = State.getHouse(),
      kind = house && showKind(week, special),
      own = (at) => Object.keys(Layout.clean(plans[at]?.arena)).length > 0,
      same = (at) => !house || at === week || showKind(at) === kind;
    const from = Object.keys(plans)
      .map(Number)
      .filter((at) => at <= week && own(at) && same(at))
      .sort((a, b) => b - a)[0];
    const usual = Layout.clean(house?.shows[kind].arena);
    if (from === undefined) return usual;
    // Fireworks are used up on the night. The next show goes back to the usual ones.
    const { fireworks, ...look } = Layout.clean(plans[from].arena),
      tonight = from === week && fireworks ? fireworks : usual.fireworks;
    return { ...look, ...(tonight ? { fireworks: tonight } : {}) };
  }
  // Which of a company's four shows a date is. The season's last special event is the finale.
  function showKind(week, special = specialWeek(monthOf(week)) === week) {
    const months = WEEKS_PER_SEASON / WEEKS_PER_MONTH,
      month = (monthOf(week) - 1) % months;
    return !special ? "weekly" : month === months - 1 ? "finale" : month ? "second" : "first";
  }

  function planProblem(week, plan) {
    week = Number(week);
    if (!Number.isInteger(week) || week < State.getWeek()) return "That date has passed.";
    if (State.getShowHistory().some((show) => Number(show.week) === week)) return "That date has already been run.";
    if (plan.price !== undefined && !PRICES[plan.price]) return "Choose a ticket price on the list.";
    if (plan.arena !== undefined && Layout.problem(plan.arena)) return Layout.problem(plan.arena);
    if (plan.venue !== undefined) {
      if (specialWeek(monthOf(week)) === week) return `The ${VENUES[specialVenue(monthOf(week))].name.toLowerCase()} is already booked for this date.`;
      if (!WEEKLY_VENUES.includes(plan.venue)) return "Choose a venue on the list.";
    }
    return "";
  }

  // Sets the venue, the price or the hall's set-up for a date that has not run. Nothing is charged until the show settles.
  function setPlan(week, plan) {
    const problem = planProblem(week, plan || {});
    if (problem) throw new Error(problem);
    const calendar = read();
    // One part of the set-up can change without the others.
    const arena = plan.arena && { arena: Layout.merge(arenaChoice(Number(week)), plan.arena) };
    calendar.plans[week] = { ...planFor(week, false), ...calendar.plans[week], ...plan, ...arena };
    State.writeJson(State.STORAGE_KEYS.calendar, calendar);
    return dateFor(week);
  }

  // How much of your crowd a rival takes: a quarter between equals, more if they are the bigger name.
  function rivalPull(name, campaign) {
    const rival = name && window.RingmasterTerritory ? window.RingmasterTerritory.rival(name) : null;
    if (!rival) return 0.25;
    return Math.max(0.1, Math.min(0.4, 0.25 + (rival.popularity - Number(campaign.popularity || 0)) * 0.005));
  }

  // The rival's date is fixed by the career, not by when the page is opened.
  // A rival that has folded runs no more dates; if every rival has folded, there are none.
  // A special event confirmed with a counter-programming rival moves that rival's date onto it.
  function rivalDate(month) {
    const seed = `${State.getTerritorySeed()}/rival/${month}`,
      counter = rivalName(read().specials[month]?.counter);
    const folded = window.RingmasterTerritory ? window.RingmasterTerritory.folded().map((f) => f.name) : [],
      open = rivals().filter((name) => !folded.includes(name));
    if (counter && open.includes(counter) && specialWeek(month)) return { week: specialWeek(month), name: counter, counter: true };
    if (!open.length) return { week: 0, name: "", counter: false };
    return {
      week: weeksIn(month)[Sim.seededValue(seed, 0, WEEKS_PER_MONTH - 1)],
      name: open[Sim.seededValue(seed + "/who", 0, open.length - 1)],
      counter: false,
    };
  }

  function specialWeek(month) {
    const week = Number(read().specials[month]?.week);
    return weeksIn(month).includes(week) ? week : null;
  }

  function dateFor(week) {
    return buildDate(week, "");
  }

  // `previewSpecial` is the venue of a special event that is not confirmed yet.
  function buildDate(week, previewSpecial) {
    week = Math.max(1, Number(week) || 1);
    const month = monthOf(week),
      counter = previewSpecial && counterRival(),
      rival = counter ? { week, name: counter, counter: true } : rivalDate(month),
      special = Boolean(previewSpecial) || specialWeek(month) === week,
      plan = { ...planFor(week, special), ...(previewSpecial ? { venue: previewSpecial } : {}) },
      season = isFinale(week) ? FINALE_DRAW : 1,
      venue = VENUES[plan.venue],
      price = PRICES[plan.price];
    return {
      week,
      month,
      type: special ? SPECIAL : WEEKLY,
      special,
      venue: venue.name,
      venueId: venue.id,
      venueTier: venue.venueTier,
      arena: Layout.complete(arenaChoice(week, special), venue.venueTier, stagingUsual({ special })),
      // A ready-made company's own name for the event.
      ...(special && State.getHouse() ? { event: State.getHouse().shows[showKind(week, special)].name } : {}),
      capacity: venue.capacity,
      ticket: Math.round(venue.ticket * price.ticket),
      priceId: price.id,
      price: price.name,
      priceDemand: price.demand,
      market: Math.round((special ? MARKET.special : MARKET.weekly) * season),
      ...(venue.id === "stadium" ? { following: { ...FOLLOWING, market: Math.round(FOLLOWING.market * season) } } : {}),
      season: seasonOf(week),
      finale: isFinale(week),
      hire: venue.hire,
      depositPaid: previewSpecial ? venue.deposit : special ? Number(read().specials[month]?.deposit || 0) : 0,
      competing: rival.week === week,
      rival: rival.week === week ? rival.name : "",
      counter: rival.week === week && rival.counter,
    };
  }

  // What the date costs and should draw, from the campaign as it stands.
  function projection(date, campaign) {
    let interest = 0.35 + Number(campaign.popularity || 0) * 0.004 + Number(campaign.fanTrust || 0) * 0.003;
    // A date with no stated market draws on its own building, as dates did before venues could be chosen.
    const { following } = date,
      name = following ? Math.max(0, Math.min(1, (Number(campaign.popularity || 0) - following.from) / (following.to - following.from))) : 0;
    const market = (date.market ?? date.capacity * (date.special ? 0.9 : 1)) + name * ((following?.market ?? 0) - (date.market ?? 0)),
      pull = date.competing ? rivalPull(date.rival, campaign) : 0;
    interest = Math.max(0.2, Math.min(1, interest * (1 - pull)));
    const demand = Math.round(market * interest * (date.priceDemand ?? 1)),
      attendance = Math.min(date.capacity, demand),
      gate = attendance * date.ticket,
      hireDue = Math.max(0, date.hire - date.depositPaid);
    return {
      demand,
      attendance,
      capacity: date.capacity,
      fill: attendance / date.capacity,
      turnedAway: Math.max(0, demand - date.capacity),
      rivalPull: pull,
      gate,
      hire: date.hire,
      depositPaid: date.depositPaid,
      hireDue,
      net: gate - hireDue,
    };
  }

  // What the look of the room does to fan trust.
  function crowdEffect(date, ledger) {
    if (ledger.fill >= SELL_OUT)
      return {
        fanTrust: 1,
        note: `The ${date.venue.toLowerCase()} was full${ledger.turnedAway ? ` and about ${ledger.turnedAway.toLocaleString()} more wanted tickets` : ""}. Fan trust +1.`,
      };
    if (ledger.fill < HALF_EMPTY)
      return { fanTrust: -1, note: `The ${date.venue.toLowerCase()} was less than half full, and it showed. Fan trust -1.` };
    return { fanTrust: 0, note: "" };
  }

  // Every venue and price open to a date, with what each would bring in.
  function options(week, campaign = State.getCampaignState()) {
    const date = dateFor(week),
      venues = date.special ? [date.venueId] : WEEKLY_VENUES;
    return venues.flatMap((venueId) =>
      Object.values(PRICES).map((price) => {
        const venue = VENUES[venueId],
          option = { ...date, venue: venue.name, venueId, venueTier: venue.venueTier, capacity: venue.capacity, hire: venue.hire, ticket: Math.round(venue.ticket * price.ticket), priceId: price.id, price: price.name, priceDemand: price.demand };
        return { ...option, ...projection(option, campaign), chosen: venueId === date.venueId && price.id === date.priceId };
      }),
    );
  }

  function describe(date, ledger) {
    return (
      `${date.venue}: ${ledger.attendance.toLocaleString()} of ${ledger.capacity.toLocaleString()} seats, ` +
      `gate $${ledger.gate.toLocaleString()}, venue hire $${ledger.hireDue.toLocaleString()}` +
      (ledger.depositPaid ? ` after the $${ledger.depositPaid.toLocaleString()} deposit` : "") +
      (date.competing ? `. ${date.rival} ran the same night and took ${Math.round((ledger.rivalPull ?? 0.25) * 100)}% of the crowd.` : ".")
    );
  }

  // Wrestlers who are a risk for a date: carrying fatigue now, or (for a
  // booked card) wrestling more than one match on the night.
  function fatigueOutlook(roster, weeksAway = 0) {
    return (Array.isArray(roster) ? roster : [])
      .map((w) => ({ name: w.name, fatigue: Math.max(0, Math.round(Number(w.fatigue || 0) - WEEKLY_RECOVERY * weeksAway)) }))
      .filter((w) => w.fatigue >= TIRED)
      .sort((a, b) => b.fatigue - a.fatigue);
  }

  function talentConflicts(card, roster) {
    const matches = new Map();
    for (const segment of Array.isArray(card) ? card : []) {
      if (segment.type !== "Match") continue;
      for (const name of Sim.splitParticipants(segment.participants))
        matches.set(name.toLowerCase(), { name, count: (matches.get(name.toLowerCase())?.count || 0) + 1 });
    }
    const out = [];
    for (const { name, count } of matches.values())
      if (count > 1) out.push(`${name} is booked in ${count} matches tonight.`);
    for (const tired of fatigueOutlook(roster))
      if (matches.has(String(tired.name).toLowerCase()))
        out.push(`${tired.name} is wrestling on fatigue ${tired.fatigue}.`);
    return out;
  }

  // The season's stadium show, if one is confirmed.
  function stadiumWeek(season) {
    const months = Array.from({ length: WEEKS_PER_SEASON / WEEKS_PER_MONTH }, (_, i) => monthOf((season - 1) * WEEKS_PER_SEASON + 1) + i);
    const month = months.find((at) => specialWeek(at) && specialVenue(at) === "stadium");
    return month ? specialWeek(month) : null;
  }

  function specialProblem(week, venueId = "special") {
    week = Number(week);
    const now = State.getWeek(),
      month = monthOf(now);
    if (!Number.isInteger(week) || !weeksIn(month).includes(week)) return "Choose a week in the current month.";
    if (week < now || State.getShowHistory().some((show) => Number(show.week) === week))
      return "That date has already been run.";
    if (specialWeek(month)) return "This month's special event is already confirmed.";
    if (!SPECIAL_VENUES.includes(venueId)) return "Choose a venue for the special event.";
    if (venueId === "stadium" && stadiumWeek(seasonOf(week)))
      return `The stadium takes one show a season, and yours is in Week ${stadiumWeek(seasonOf(week))}.`;
    if (State.getCampaignState().cash < VENUES[venueId].deposit)
      return `The venue needs a $${VENUES[venueId].deposit.toLocaleString()} deposit you cannot cover.`;
    return "";
  }

  // Confirms this month's special event and pays the deposit. It cannot be moved.
  // The strongest rival answers a big night with one of its own if it is within reach of you.
  function counterRival(campaign = State.getCampaignState()) {
    const T = window.RingmasterTerritory,
      top = T ? T.strongest() : null;
    return top && top.popularity >= Number(campaign.popularity || 0) - T.COUNTER_WITHIN ? top.name : "";
  }

  function confirmSpecial(week, venueId = "special") {
    const problem = specialProblem(week, venueId);
    if (problem) throw new Error(problem);
    const calendar = read(),
      campaign = State.getCampaignState(),
      deposit = VENUES[venueId].deposit;
    const counter = counterRival(campaign);
    calendar.specials[monthOf(week)] = { week: Number(week), deposit, confirmedInWeek: State.getWeek(), ...(venueId === "special" ? {} : { venue: venueId }), ...(counter ? { counter } : {}) };
    State.writeJson(State.STORAGE_KEYS.calendar, calendar);
    State.setCampaignState({ ...campaign, cash: campaign.cash - deposit });
    return dateFor(week);
  }

  function monthView() {
    const now = State.getWeek(),
      history = State.getShowHistory();
    return weeksIn(monthOf(now)).map((week) => {
      const show = history.find((entry) => Number(entry.week) === week);
      return { ...dateFor(week), status: show ? "done" : week === now ? "next" : week < now ? "missed" : "upcoming", show: show || null };
    });
  }

  window.RingmasterCalendar = Object.freeze({
    WEEKS_PER_MONTH,
    WEEKS_PER_SEASON,
    FINALE_DRAW,
    seasonOf,
    isFinale,
    get RIVALS() {
      return rivals();
    },
    get COMPANIES() {
      return companies();
    },
    rivalName,
    counterRival,
    WEEKLY,
    SPECIAL,
    VENUES,
    WEEKLY_VENUES,
    SPECIAL_VENUES,
    FOLLOWING,
    EQUIPMENT_REQUIREMENTS,
    equipmentProblem,
    PRICES,
    setPlan,
    options,
    crowdEffect,
    monthOf,
    weeksIn,
    dateFor,
    projection,
    describe,
    fatigueOutlook,
    talentConflicts,
    specialProblem,
    previewSpecial: (week, venueId = "special") => buildDate(week, venueId),
    confirmSpecial: (week, venueId) => State.transaction(() => confirmSpecial(week, venueId)),
    monthView,
  });
})();
