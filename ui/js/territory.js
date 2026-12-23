/*
  Ringmaster territory: the rival promotions and the wrestlers who work for them.

  Each rival is a promotion in its own right. It has a roster drawn from the
  world's talent pool, runs a show every week you do with a main event
  between two of its own wrestlers, and its popularity rises and falls on its
  own results. On the calendar's clash night its show is compared with yours.
  Everything is decided by the career and the week, never by when a page is
  opened, and is saved once, when your own show settles.

  Rivals also act on you. A rival that falls under FOLD_BELOW popularity closes
  for good and its wrestlers become free agents. The strongest rival courts any
  of your wrestlers whose contract is about to end if they are unhappy or a big
  name (champions excepted); a courted wrestler whose contract runs out leaves
  for that rival at settlement. And when you confirm a special event, the
  strongest rival may book its own big show against it (see the calendar).
*/
(function () {
  const State = window.RingmasterState,
    Sim = window.RingmasterSim,
    Calendar = window.RingmasterCalendar,
    Talent = window.RingmasterTalent;
  const CLASH_SWING = 2,
    KEEP_RESULTS = 60,
    ROSTER_SIZE = 24,
    FOLD_BELOW = 30,
    COURT = Object.freeze({ withinWeeks: 2, unhappyBelow: 60, starFrom: 70 }),
    COUNTER_WITHIN = 10;
  const slug = (text) => String(text).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const brand = () => State.getBrandProfile()?.brand_name || "promotion";
  const seed = () => State.getTerritorySeed();

  // Which wrestlers each rival opened the career with: a fixed draw from the
  // featured group, never the founders, never the same wrestler twice.
  // A ready-made company's career has its rivals' wrestlers written down.
  let drawn = { brand: null, rosters: null };
  function openingRosters() {
    const house = State.getHouse();
    if (house) return Object.fromEntries(house.rivals.map(({ name, roster }) => [slug(name), roster]));
    if (drawn.brand === seed()) return drawn.rosters;
    const order = [];
    for (let n = Talent.FOUNDER_COUNT + 1; n <= Talent.FOUNDER_COUNT + Talent.FEATURED_SIZE; n++)
      order.push([Sim.seededValue(`${seed()}/pool/${n}`, 0, 99999), n]);
    order.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const rosters = {};
    Calendar.COMPANIES.forEach(({ key }, i) => {
      rosters[slug(key)] = order.slice(i * ROSTER_SIZE, (i + 1) * ROSTER_SIZE).map(([, n]) => Talent.idAt(n));
    });
    drawn = { brand: seed(), rosters };
    return rosters;
  }

  // A career's rivals as they stand before any show has been run.
  function opening() {
    return Calendar.COMPANIES.map(({ key, name }) => ({
      id: slug(key),
      name,
      popularity: Sim.seededValue(`${seed()}/world/${key}`, 45, 72),
      shows: 0,
      lastShow: null,
    }));
  }

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.world, null),
      known = Array.isArray(saved?.rivals) ? saved.rivals : [],
      departed = Array.isArray(saved?.departed) ? saved.departed : [],
      joined = Array.isArray(saved?.joined) ? saved.joined : [],
      folded = (Array.isArray(saved?.folded) ? saved.folded : []).map((f) => ({ ...f, name: Calendar.rivalName(f.name) })),
      rosters = openingRosters();
    return {
      rivals: opening()
        .map((fresh) => ({
          ...fresh,
          ...(known.find((r) => r.id === fresh.id) || {}),
          name: fresh.name,
          // Who it opened with, less anyone who left, plus anyone it has signed from you since.
          roster: [
            ...rosters[fresh.id].filter((id) => !departed.includes(id) && !joined.some((j) => j.id === id)),
            ...joined.filter((j) => j.rival === fresh.id).map((j) => j.id),
          ],
        }))
        .filter((r) => !folded.some((f) => f.id === r.id)),
      joined,
      folded,
      results: Array.isArray(saved?.results) ? saved.results : [],
      record: { wins: 0, losses: 0, draws: 0, ...(saved?.record || {}) },
      records: saved?.records && typeof saved.records === "object" ? { ...saved.records } : {},
      departed,
    };
  }
  function write(world) {
    State.writeJson(State.STORAGE_KEYS.world, {
      rivals: world.rivals.map(({ roster, ...rival }) => rival),
      results: world.results,
      record: world.record,
      records: world.records,
      departed: world.departed,
      joined: world.joined,
      folded: world.folded,
    });
  }

  // One rival's show for one week: a main event between two of its own, and a
  // rating from its standing plus the night's luck.
  function rivalShow(rival, week) {
    const showSeed = `${seed()}/world/${rival.id}/week/${week}`,
      rating = Sim.clamp(Math.round(52 + rival.popularity * 0.35 + Sim.seededValue(showSeed, -10, 10)), 30, 98),
      drift = rating >= 78 ? 1 : rating < 68 ? -1 : 0;
    let mainEvent = null;
    if (rival.roster.length >= 2) {
      const a = Sim.seededValue(showSeed + "/a", 0, rival.roster.length - 1),
        b = (a + 1 + Sim.seededValue(showSeed + "/b", 0, rival.roster.length - 2)) % rival.roster.length,
        first = Sim.seededValue(showSeed + "/winner", 0, 1) === 0;
      mainEvent = { winner: rival.roster[first ? a : b], loser: rival.roster[first ? b : a] };
    }
    return { id: rival.id, name: rival.name, week, rating, mainEvent, popularityBefore: rival.popularity, popularity: Sim.clamp(rival.popularity + drift, 20, 95) };
  }

  // What the territory does in a week, given your show's score. Writes nothing.
  function preview(week, yourOverall) {
    week = Number(week);
    const world = read(),
      date = Calendar.dateFor(week),
      shows = world.rivals.map((rival) => rivalShow(rival, week));
    let clash = null;
    if (date.competing) {
      const them = shows.find((s) => s.name === date.rival),
        yours = Math.round(Number(yourOverall) || 0),
        outcome = yours > them.rating ? "won" : yours < them.rating ? "lost" : "drew",
        stake = date.counter ? CLASH_SWING * 2 : CLASH_SWING,
        swing = outcome === "won" ? stake : outcome === "lost" ? -stake : 0;
      them.popularity = Sim.clamp(them.popularity - swing, 20, 95);
      clash = {
        counter: Boolean(date.counter),
        rival: them.name,
        rivalRating: them.rating,
        yourRating: yours,
        outcome,
        popularity: swing,
        note:
          outcome === "drew"
            ? `Head to head: you and ${them.name} both scored ${yours}. Nobody gained ground.`
            : `Head to head${date.counter ? " against their counter-programmed show" : ""}: your show scored ${yours} against ${them.name}'s ${them.rating}. You ${outcome} the night and ${swing > 0 ? "gained" : "lost"} ${stake} popularity; they ${swing > 0 ? "lost" : "gained"} ${stake}.`,
      };
    }
    const folds = shows.filter((s) => s.popularity < FOLD_BELOW).map((s) => ({ id: s.id, name: s.name, week, note: `${s.name} has closed its doors after its popularity fell to ${s.popularity}. Its wrestlers are free agents now.` }));
    return { week, shows, clash, folds, popularity: clash ? clash.popularity : 0 };
  }

  // Saves the week. Called once, inside settlement. A week already saved is left alone.
  function commit(week, yourOverall) {
    const world = read();
    if (world.results.some((r) => Number(r.week) === Number(week))) return null;
    const result = preview(week, yourOverall);
    for (const rival of world.rivals) {
      const show = result.shows.find((s) => s.id === rival.id);
      rival.popularity = show.popularity;
      rival.shows += 1;
      rival.lastShow = { week: result.week, rating: show.rating, mainEvent: show.mainEvent };
      if (show.mainEvent) {
        const won = (world.records[show.mainEvent.winner] ||= { wins: 0, losses: 0 }),
          lost = (world.records[show.mainEvent.loser] ||= { wins: 0, losses: 0 });
        won.wins += 1;
        lost.losses += 1;
      }
    }
    if (result.clash) world.record[{ won: "wins", lost: "losses", drew: "draws" }[result.clash.outcome]] += 1;
    for (const fold of result.folds) world.folded = [...world.folded, { id: fold.id, name: fold.name, week: result.week }];
    world.results = [result, ...world.results].slice(0, KEEP_RESULTS);
    write(world);
    return result;
  }

  // The strongest promotion still open, which courts your wrestlers and counters your big nights.
  const strongest = (world = read()) => world.rivals.slice().sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id))[0] || null;

  // Who a rival is courting right now: a wrestler of yours whose contract ends within
  // COURT.withinWeeks, who is unhappy or a big name, and who holds no title. Pure.
  function courted(roster = State.getRoster(), titles = State.getTitles()) {
    const top = strongest();
    if (!top) return [];
    const champions = new Set((Array.isArray(titles) ? titles : []).flatMap(t => State.holders(t, roster)).map(n => n.toLowerCase()));
    return roster
      .filter((w) => {
        const left = Number(w.contract?.weeksLeft);
        return Number.isInteger(left) && left >= 1 && left <= COURT.withinWeeks && !champions.has(String(w.name).toLowerCase()) && (Number(w.morale ?? 60) < COURT.unhappyBelow || Number(w.popularity || 0) >= COURT.starFrom);
      })
      .map((w) => ({ name: w.name, id: Talent.idOf(w) || w.id || "", rival: top.id, rivalName: top.name, weeksLeft: Number(w.contract.weeksLeft), leavesTonight: Number(w.contract.weeksLeft) === 1 }));
  }

  // At settlement, after contracts tick: courted wrestlers whose contract has just run out sign for the rival.
  function poach(leaving, week) {
    const gone = [];
    if (!Array.isArray(leaving) || !leaving.length) return gone;
    const roster = State.getRoster(),
      world = read();
    for (const p of leaving) {
      const w = roster.find((x) => x.name === p.name);
      if (!w || Number(w.contract?.weeksLeft) > 0) continue;
      roster.splice(roster.indexOf(w), 1);
      if (p.id) world.joined = [...world.joined.filter((j) => j.id !== p.id), { id: p.id, rival: p.rival, week: Number(week) }];
      gone.push(p);
    }
    State.setRoster(roster);
    write(world);
    return gone;
  }

  // Every promotion in the territory, yours included, ranked by popularity.
  function standings() {
    const world = read(),
      campaign = State.getCampaignState(),
      mine = State.getShowHistory()[0];
    return [
      { id: "you", name: brand(), you: true, popularity: campaign.popularity, shows: State.getLifetimeShowCount(), roster: State.getRoster().map((w) => Talent.idOf(w)).filter(Boolean), lastShow: mine ? { week: Number(mine.week), rating: Number(mine.overall) } : null },
      ...world.rivals.map((r) => ({ ...r, you: false })),
    ]
      .sort((a, b) => b.popularity - a.popularity || (a.you ? -1 : b.you ? 1 : a.id.localeCompare(b.id)))
      .map((row, i) => ({ ...row, rank: i + 1 }));
  }

  // Where a wrestler works: a rival, or nowhere (a free agent). Your own roster is yours to check.
  function employer(id) {
    return read().rivals.find((r) => r.roster.includes(id)) || null;
  }

  // A wrestler leaves their rival for good, because you signed them.
  function release(id) {
    const world = read();
    if (!world.rivals.some((r) => r.roster.includes(id))) return false;
    world.departed = [...world.departed.filter((x) => x !== id), id];
    world.joined = world.joined.filter((j) => j.id !== id);
    write(world);
    return true;
  }

  window.RingmasterTerritory = Object.freeze({
    CLASH_SWING,
    ROSTER_SIZE,
    FOLD_BELOW,
    COURT,
    COUNTER_WITHIN,
    read,
    strongest: () => strongest(),
    courted,
    poach,
    folded: () => read().folded,
    rival: (name) => read().rivals.find((r) => r.name === Calendar.rivalName(name)) || null,
    preview,
    commit,
    standings,
    employer,
    release,
    recordOf: (id) => ({ wins: 0, losses: 0, ...(read().records[id] || {}) }),
    record: () => read().record,
  });
})();
