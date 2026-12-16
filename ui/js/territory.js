/*
  Ringmaster world: the rival promotions in your territory.

  Each rival is a promotion in its own right. It runs a show every week you
  do, its popularity rises and falls on its own results, and on the calendar's
  clash night its show is compared with yours. Everything is decided by the
  career and the week, never by when a page is opened, and is saved once,
  when your own show settles.
*/
(function () {
  const State = window.RingmasterState,
    Sim = window.RingmasterSim,
    Calendar = window.RingmasterCalendar;
  const CLASH_SWING = 2,
    KEEP_RESULTS = 60;
  const slug = (text) => String(text).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const brand = () => State.getBrandProfile()?.brand_name || "promotion";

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
      known = Array.isArray(saved?.rivals) ? saved.rivals : [];
    return {
      rivals: opening().map((fresh) => ({ ...fresh, ...(known.find((r) => r.id === fresh.id) || {}) })),
      results: Array.isArray(saved?.results) ? saved.results : [],
      record: { wins: 0, losses: 0, draws: 0, ...(saved?.record || {}) },
    };
  }

  // One rival's show for one week: a rating from its standing plus the night's luck.
  function rivalShow(rival, week) {
    const rating = Sim.clamp(Math.round(52 + rival.popularity * 0.35 + Sim.seededValue(`${brand()}/world/${rival.id}/week/${week}`, -10, 10)), 30, 98),
      drift = rating >= 78 ? 1 : rating < 68 ? -1 : 0;
    return { id: rival.id, name: rival.name, week, rating, popularityBefore: rival.popularity, popularity: Sim.clamp(rival.popularity + drift, 20, 95) };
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
      rival.lastShow = { week: result.week, rating: show.rating };
    }
    if (result.clash) world.record[{ won: "wins", lost: "losses", drew: "draws" }[result.clash.outcome]] += 1;
    world.results = [result, ...world.results].slice(0, KEEP_RESULTS);
    State.writeJson(State.STORAGE_KEYS.world, world);
    return result;
  }

  // Every promotion in the territory, yours included, ranked by popularity.
  function standings() {
    const world = read(),
      campaign = State.getCampaignState(),
      mine = State.getShowHistory()[0];
    return [
      { id: "you", name: brand(), you: true, popularity: campaign.popularity, shows: State.getShowHistory().length, lastShow: mine ? { week: Number(mine.week), rating: Number(mine.overall) } : null },
      ...world.rivals.map((r) => ({ ...r, you: false })),
    ]
      .sort((a, b) => b.popularity - a.popularity || (a.you ? -1 : b.you ? 1 : a.name.localeCompare(b.name)))
      .map((row, i) => ({ ...row, rank: i + 1 }));
  }

  window.RingmasterTerritory = Object.freeze({
    CLASH_SWING,
    read,
    rival: (name) => read().rivals.find((r) => r.name === name) || null,
    preview,
    commit,
    standings,
    record: () => read().record,
  });
})();
