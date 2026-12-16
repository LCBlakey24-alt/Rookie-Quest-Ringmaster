/*
  Ringmaster territory: the rival promotions and the wrestlers who work for them.

  Each rival is a promotion in its own right. It has a roster drawn from the
  world's talent pool, runs a show every week you do with a main event
  between two of its own wrestlers, and its popularity rises and falls on its
  own results. On the calendar's clash night its show is compared with yours.
  Everything is decided by the career and the week, never by when a page is
  opened, and is saved once, when your own show settles.
*/
(function () {
  const State = window.RingmasterState,
    Sim = window.RingmasterSim,
    Calendar = window.RingmasterCalendar,
    Talent = window.RingmasterTalent;
  const CLASH_SWING = 2,
    KEEP_RESULTS = 60,
    ROSTER_SIZE = 24;
  const slug = (text) => String(text).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const brand = () => State.getBrandProfile()?.brand_name || "promotion";

  // Which wrestlers each rival opened the career with: a fixed draw from the
  // featured group, never the founders, never the same wrestler twice.
  let drawn = { brand: null, rosters: null };
  function openingRosters() {
    if (drawn.brand === brand()) return drawn.rosters;
    const order = [];
    for (let n = Talent.FOUNDER_COUNT + 1; n <= Talent.FOUNDER_COUNT + Talent.FEATURED_SIZE; n++)
      order.push([Sim.seededValue(`${brand()}/pool/${n}`, 0, 99999), n]);
    order.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const rosters = {};
    Calendar.RIVALS.forEach((name, i) => {
      rosters[slug(name)] = order.slice(i * ROSTER_SIZE, (i + 1) * ROSTER_SIZE).map(([, n]) => Talent.idAt(n));
    });
    drawn = { brand: brand(), rosters };
    return rosters;
  }

  // A career's rivals as they stand before any show has been run.
  function opening() {
    return Calendar.RIVALS.map((name) => ({
      id: slug(name),
      name,
      popularity: Sim.seededValue(`${brand()}/world/${name}`, 45, 72),
      shows: 0,
      lastShow: null,
    }));
  }

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.world, null),
      known = Array.isArray(saved?.rivals) ? saved.rivals : [],
      departed = Array.isArray(saved?.departed) ? saved.departed : [],
      rosters = openingRosters();
    return {
      rivals: opening().map((fresh) => ({
        ...fresh,
        ...(known.find((r) => r.id === fresh.id) || {}),
        roster: rosters[fresh.id].filter((id) => !departed.includes(id)),
      })),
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
    });
  }

  // One rival's show for one week: a main event between two of its own, and a
  // rating from its standing plus the night's luck.
  function rivalShow(rival, week) {
    const seed = `${brand()}/world/${rival.id}/week/${week}`,
      rating = Sim.clamp(Math.round(52 + rival.popularity * 0.35 + Sim.seededValue(seed, -10, 10)), 30, 98),
      drift = rating >= 78 ? 1 : rating < 68 ? -1 : 0;
    let mainEvent = null;
    if (rival.roster.length >= 2) {
      const a = Sim.seededValue(seed + "/a", 0, rival.roster.length - 1),
        b = (a + 1 + Sim.seededValue(seed + "/b", 0, rival.roster.length - 2)) % rival.roster.length,
        first = Sim.seededValue(seed + "/winner", 0, 1) === 0;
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
        swing = outcome === "won" ? CLASH_SWING : outcome === "lost" ? -CLASH_SWING : 0;
      them.popularity = Sim.clamp(them.popularity - swing, 20, 95);
      clash = {
        rival: them.name,
        rivalRating: them.rating,
        yourRating: yours,
        outcome,
        popularity: swing,
        note:
          outcome === "drew"
            ? `Head to head: you and ${them.name} both scored ${yours}. Nobody gained ground.`
            : `Head to head: your show scored ${yours} against ${them.name}'s ${them.rating}. You ${outcome} the night and ${swing > 0 ? "gained" : "lost"} ${CLASH_SWING} popularity; they ${swing > 0 ? "lost" : "gained"} ${CLASH_SWING}.`,
      };
    }
    return { week, shows, clash, popularity: clash ? clash.popularity : 0 };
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
    world.results = [result, ...world.results].slice(0, KEEP_RESULTS);
    write(world);
    return result;
  }

  // Every promotion in the territory, yours included, ranked by popularity.
  function standings() {
    const world = read(),
      campaign = State.getCampaignState(),
      mine = State.getShowHistory()[0];
    return [
      { id: "you", name: brand(), you: true, popularity: campaign.popularity, shows: State.getShowHistory().length, roster: State.getRoster().map((w) => Talent.idOf(w)).filter(Boolean), lastShow: mine ? { week: Number(mine.week), rating: Number(mine.overall) } : null },
      ...world.rivals.map((r) => ({ ...r, you: false })),
    ]
      .sort((a, b) => b.popularity - a.popularity || (a.you ? -1 : b.you ? 1 : a.name.localeCompare(b.name)))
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
    world.departed = [...world.departed, id];
    write(world);
    return true;
  }

  window.RingmasterTerritory = Object.freeze({
    CLASH_SWING,
    ROSTER_SIZE,
    read,
    rival: (name) => read().rivals.find((r) => r.name === name) || null,
    preview,
    commit,
    standings,
    employer,
    release,
    recordOf: (id) => ({ wins: 0, losses: 0, ...(read().records[id] || {}) }),
    record: () => read().record,
  });
})();
