/*
  Ringmaster seasons: twelve weeks, ending with a season finale.

  When the finale settles the season is reviewed exactly once: a grade from the
  shows, the fans, the money and the head-to-head nights, and awards picked from
  what actually happened on the cards. The review is saved with the career and
  only read afterwards; the award winners get a morale lift once, at that moment.
*/
(function () {
  const State = window.RingmasterState,
    Calendar = window.RingmasterCalendar;
  const WEEKS = Calendar.WEEKS_PER_SEASON,
    AWARD_MORALE = 5;
  // The grade adds four parts. Tuned with tools/balance_run.cjs over two seasons: the board's default
  // card earns a B then a C, a sponsored season an A then a B, and cheap or overpriced seasons a C then a D or F.
  const GRADES = Object.freeze([
    [90, "A"],
    [80, "B"],
    [70, "C"],
    [64, "D"],
    [-Infinity, "F"],
  ]);
  // Fans count, but early growth is easy, so their part is capped.
  const FANS_WEIGHT = 0.4,
    FANS_CAP = 8;
  const seasonOf = Calendar.seasonOf;
  const weeksOf = (season) => [(season - 1) * WEEKS + 1, season * WEEKS];

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.seasons, null) || {};
    return {
      started: saved.started && typeof saved.started === "object" ? saved.started : null,
      financeOpening: saved.financeOpening && typeof saved.financeOpening === "object" ? saved.financeOpening : null,
      reviews: Array.isArray(saved.reviews) ? saved.reviews : [],
    };
  }
  const write = (value) => State.writeJson(State.STORAGE_KEYS.seasons, value);

  function borrowedTotal() {
    const value = State.readJson(State.STORAGE_KEYS.finance, {})?.borrowedTotal;
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }
  function snapshot(season, week) {
    const c = State.getCampaignState();
    return {
      season,
      week,
      popularity: Number(c.popularity || 0),
      fanTrust: Number(c.fanTrust || 0),
      cash: Number(c.cash || 0),
      financeWeek: week,
      borrowedTotal: borrowedTotal(),
      roster: State.getRoster().map((w) => ({ name: w.name, id: w.id || "", popularity: Number(w.popularity || 0) })),
    };
  }

  // The season in progress and what the promotion looked like when it began.
  // A career that reaches a season without a starting picture (an older save) starts counting now.
  function current() {
    const week = State.getWeek(),
      season = seasonOf(week),
      saved = read();
    if (saved.started && saved.started.season === season) return saved.started;
    const opening = saved.financeOpening;
    const seeded = opening?.season === season && Number.isFinite(opening.cash) &&
      Number.isSafeInteger(opening.borrowedTotal) && opening.borrowedTotal >= 0;
    const started = {
      ...snapshot(season, week),
      ...(seeded ? { cash: opening.cash, borrowedTotal: opening.borrowedTotal, financeWeek: opening.week, exactOpening: true } : { exactOpening: false }),
      late: week !== weeksOf(season)[0],
    };
    write({ ...saved, started });
    return started;
  }

  const noContest = (s) => /no contest|time limit/i.test(s.finish || "");
  const realName = (n) => n && n !== "—";

  // Cash-based season accounting. The show ledger only records settlement
  // cash; signing costs, deposits, purchases and inbox budget changes may
  // happen elsewhere. Financing is not income: subtract new loan advances
  // when both sides of their cumulative counter were recorded. Repayments
  // remain cash outflows (this is a cash measure, not accrual profit).
  function financeBreakdown(season, started, shows, closingCash) {
    const [first, last] = weeksOf(season);
    const openingCash = Number.isFinite(started?.cash) ? started.cash : null;
    const fromWeek = openingCash != null
      ? Math.max(first, Math.min(last, Number(started.financeWeek || started.week) || first))
      : first;
    const scopedShows = shows.filter(s => Number(s.week) >= fromWeek);
    const showNet = scopedShows.reduce((n, s) => n + Number(s.fallout?.cash || 0), 0);
    // These deposits were actually paid when a calendar special was
    // confirmed, not a second time on the night. Count only confirmations
    // in the measured interval (some may belong to shows not yet settled).
    const calendar = State.readJson(State.STORAGE_KEYS.calendar, null);
    const deposits = Object.values(calendar?.specials || {}).reduce((n, special) => {
      const week = Number(special?.confirmedInWeek), amount = Number(special?.deposit || 0);
      return n + (week >= fromWeek && week <= last && Number.isFinite(amount) && amount >= 0 ? amount : 0);
    }, 0);
    const cashChange = openingCash == null ? null : closingCash - openingCash;
    const currentBorrowed = borrowedTotal(), openingBorrowed = started?.borrowedTotal;
    const loanAdvances = cashChange != null && Number.isSafeInteger(openingBorrowed) &&
      openingBorrowed >= 0 && currentBorrowed >= openingBorrowed ? currentBorrowed - openingBorrowed : null;
    const otherCashMovement = cashChange == null ? null : cashChange - showNet + deposits - (loanAdvances ?? 0);
    const basis = cashChange == null ? "show-net-less-deposits" : loanAdvances == null ? "legacy-cash-change" : "cash-change-less-loan-advances";
    return {
      version: 1, basis, fromWeek, exactOpening: started?.exactOpening === true,
      openingCash, closingCash, showNet, deposits, loanAdvances, otherCashMovement, cashChange,
      result: cashChange == null ? showNet - deposits : cashChange - (loanAdvances ?? 0),
    };
  }
  const financeBasis = f => f?.basis === "cash-change-less-loan-advances" ? "cash change excluding new loan advances" :
    f?.basis === "legacy-cash-change" ? "cash change (legacy loan history incomplete)" :
    f?.basis === "show-net-less-deposits" ? "show ledger less recorded deposits (opening bank unavailable)" :
    "show ledger total (legacy review)";
  // The review of one season, from the saved show history and the starting picture.
  function build(season, started) {
    const [from, to] = weeksOf(season),
      campaign = State.getCampaignState(),
      shows = State.getShowHistory()
        .filter((s) => Number(s.week) >= from && Number(s.week) <= to)
        .sort((a, b) => a.week - b.week);
    const ratings = shows.map((s) => Number(s.overall || 0)),
      finale = shows.find((s) => Number(s.week) === to) || null,
      sum = ratings.reduce((a, b) => a + b, 0),
      average = shows.length ? Math.round((sum / shows.length) * 10) / 10 : 0,
      weighted = shows.length ? Math.round(((sum + (finale ? Number(finale.overall) : 0)) / (shows.length + (finale ? 1 : 0))) * 10) / 10 : 0,
      finances = financeBreakdown(season, started, shows, Number(campaign.cash || 0)),
      net = finances.result,
      record = { won: 0, lost: 0, drew: 0 };
    for (const s of shows) if (s.world?.clash?.outcome in record) record[s.world.clash.outcome] += 1;
    const best = shows.reduce((top, s) => (!top || Number(s.overall) > Number(top.overall) ? s : top), null);
    const start = started || { popularity: campaign.popularity, fanTrust: campaign.fanTrust, roster: [] };
    const fans = { popularity: [start.popularity, Number(campaign.popularity || 0)], fanTrust: [start.fanTrust, Number(campaign.fanTrust || 0)] };

    // Matches that were scored and saved with their show.
    const matches = shows.flatMap((show) =>
      (show.card || [])
        .map((seg, i) => ({ seg, i, score: Array.isArray(show.scores) ? Number(show.scores[i]) : NaN, week: show.week }))
        .filter((m) => m.seg.type === "Match"),
    );
    const wins = new Map();
    for (const m of matches) {
      if (!realName(m.seg.winner) || noContest(m.seg)) continue;
      const segment = m.seg;
      const winners = segment.winnerIds?.length ? segment.winnerIds.map(uid => ({
        id: uid, name: window.RingmasterSim.splitParticipants(segment.participants)[segment.participantIds.indexOf(uid)],
      })) : [{name:segment.winner, id:segment.winnerId || ""}];
      for (const winner of winners) {
        const w = wins.get(winner.name) || { ...winner, wins: 0, scores: [] };
        w.wins += 1;
        if (Number.isFinite(m.score)) w.scores.push(m.score);
        wins.set(winner.name, w);
      }
    }
    const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const star = [...wins.values()].sort((a, b) => b.wins - a.wins || avg(b.scores) - avg(a.scores) || a.name.localeCompare(b.name))[0];
    const scored = matches.filter((m) => Number.isFinite(m.score)).sort((a, b) => b.score - a.score || a.week - b.week)[0];
    const roster = State.getRoster(),
      risers = roster
        .map((w) => {
          const before = (start.roster || []).find((r) => (w.id && r.id === w.id) || r.name === w.name);
          return before ? { name: w.name, id: w.id || "", gain: Number(w.popularity || 0) - before.popularity, from: before.popularity, to: Number(w.popularity || 0) } : null;
        })
        .filter((r) => r && r.gain > 0 && r.name !== star?.name)
        .sort((a, b) => b.gain - a.gain || a.name.localeCompare(b.name));
    const feud = shows
      .flatMap((s) => s.storyResults || [])
      .sort((a, b) => Number(b.heatAfter) - Number(a.heatAfter))[0];

    const awards = [];
    if (star)
      awards.push({ id: "wrestler", title: "Wrestler of the season", name: star.name, talentId: star.id, detail: `${star.wins} win${star.wins === 1 ? "" : "s"}${star.scores.length ? `, matches averaging ${Math.round(avg(star.scores))}` : ""}`, morale: AWARD_MORALE });
    if (risers[0])
      awards.push({ id: "breakout", title: "Breakout star", name: risers[0].name, talentId: risers[0].id, detail: `popularity ${risers[0].from} → ${risers[0].to}`, morale: AWARD_MORALE });
    if (scored)
      awards.push({ id: "match", title: "Match of the season", name: scored.seg.participants, detail: `${scored.seg.name}, Week ${scored.week}, scored ${scored.score}${realName(scored.seg.winner) ? `; ${scored.seg.winningTeam || scored.seg.winner} won` : ""}` });
    if (feud) awards.push({ id: "feud", title: "Feud of the season", name: feud.storylineName, detail: `heat reached ${feud.heatAfter}` });
    if (best) awards.push({ id: "show", title: "Show of the season", name: best.showName || `Week ${best.week}`, detail: `Week ${best.week}, rated ${best.overall}` });

    const parts = [
      { id: "rating", label: "Show quality", value: weighted, note: finale ? `average rating ${average}, with the finale (${finale.overall}) counted twice` : `average rating ${average}; no finale was run` },
      { id: "fans", label: "Fans", value: Math.max(-FANS_CAP, Math.min(FANS_CAP, Math.round(((fans.popularity[1] - fans.popularity[0]) + (fans.fanTrust[1] - fans.fanTrust[0]) / 2) * FANS_WEIGHT * 10) / 10)), note: `popularity ${fans.popularity[0]} → ${fans.popularity[1]}, fan trust ${fans.fanTrust[0]} → ${fans.fanTrust[1]}` },
      { id: "money", label: "Money", value: Math.max(-10, Math.min(10, Math.round(net / 4000))), note: `${net < 0 ? "-" : "+"}$${Math.abs(Math.round(net)).toLocaleString()} · ${financeBasis(finances)}${finances.exactOpening ? "" : finances.openingCash == null ? " · incomplete opening record" : " · measured from Week " + finances.fromWeek + " snapshot"}` },
      { id: "rivals", label: "Head to head", value: (record.won - record.lost) * 2, note: `${record.won} won, ${record.lost} lost, ${record.drew} drawn` },
    ];
    const score = Math.round(parts.reduce((a, p) => a + p.value, 0) * 10) / 10;
    return {
      season,
      weeks: [from, to],
      late: !!started?.late || !started,
      shows: shows.length,
      average,
      finale: finale ? { week: finale.week, overall: finale.overall, name: finale.showName || "" } : null,
      best: best ? { week: best.week, overall: best.overall, name: best.showName || "" } : null,
      net,
      finances,
      fans,
      record,
      titleChanges: shows.reduce((a, s) => a + (s.titleResults || []).filter((t) => t.changed).length, 0),
      parts,
      score,
      grade: GRADES.find(([min]) => score >= min)[1],
      awards,
    };
  }

  // Called once at settlement. On a season's last week it files the review, lifts the winners'
  // morale and starts the next season's picture; on any other week, or a second time, it does nothing.
  function commit(week) {
    const season = seasonOf(week);
    if (Number(week) !== weeksOf(season)[1]) return null;
    const saved = read();
    if (saved.reviews.some((r) => r.season === season)) return null;
    const review = build(season, saved.started && saved.started.season === season ? saved.started : null);
    const roster = State.getRoster();
    for (const award of review.awards.filter((a) => a.morale)) {
      const w = roster.find((x) => (award.talentId && x.id === award.talentId) || x.name === award.name);
      if (!w) continue;
      w.morale = State.clamp(Number(w.morale ?? 60) + award.morale);
      w.notes = [...(Array.isArray(w.notes) ? w.notes : []), `Season ${season}: ${award.title}.`].slice(-6);
    }
    State.setRoster(roster);
    write({ reviews: [...saved.reviews, review], started: { ...snapshot(season + 1, Number(week) + 1), exactOpening: true } });
    return review;
  }

  const reviews = () => read().reviews;
  const reviewFor = (season) => read().reviews.find((r) => r.season === Number(season)) || null;

  window.RingmasterSeasons = Object.freeze({ WEEKS, AWARD_MORALE, GRADES, FANS_CAP, seasonOf, weeksOf, current, build, commit, reviews, reviewFor, financeBasis });
})();
