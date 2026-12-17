/*
  Ringmaster TV deal: a fictional network pays a rights fee for every show it
  carries, for as long as the shows hold up.

  The network offers a deal once the promotion is popular enough and has a few
  shows behind it. A deal runs for TERMS.weeks shows. Every show it carries
  pays the fee and, if it rates TERMS.floor or better, adds a point of
  popularity from the exposure; a show under the floor is a strike, and
  TERMS.strikesToCancel strikes end the deal early. After a deal ends the
  network waits TERMS.cooldown weeks before offering again.

  preview() is pure and is what the board and report quote. commit() is called
  once, by settlement; a week already paid is left alone.
*/
(function () {
  const State = window.RingmasterState;
  const NETWORK = "Northline Sports Network";
  const TERMS = Object.freeze({
    offerPopularity: 78,
    minShows: 4,
    weeks: 12,
    baseFee: 3000,
    feePerPoint: 250,
    floor: 60,
    strikesToCancel: 3,
    exposure: 1,
    cooldown: 8,
  });
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.tv, null) || {};
    const deal = saved.deal && typeof saved.deal === "object" ? { ...saved.deal, paid: Array.isArray(saved.deal.paid) ? saved.deal.paid : [] } : null;
    return {
      deal,
      past: Array.isArray(saved.past) ? saved.past : [],
      lastEnded: Number.isFinite(Number(saved.lastEnded)) && saved.lastEnded != null ? Number(saved.lastEnded) : null,
    };
  }
  const write = (value) => State.writeJson(State.STORAGE_KEYS.tv, value);
  const feeFor = (popularity) => Math.round((TERMS.baseFee + Math.max(0, Number(popularity) - 70) * TERMS.feePerPoint) / 250) * 250;

  // What the network would offer today, or why it will not.
  function offer(campaign = State.getCampaignState(), week = State.getWeek()) {
    const tv = read(),
      shows = State.getShowHistory().length,
      popularity = Number(campaign.popularity || 0);
    const no = (reason) => ({ available: false, network: NETWORK, reason });
    if (tv.deal) return no(`You are already on ${NETWORK} until Week ${tv.deal.endWeek}.`);
    if (popularity < TERMS.offerPopularity) return no(`${NETWORK} carries promotions with popularity ${TERMS.offerPopularity} or more. You are at ${popularity}.`);
    if (shows < TERMS.minShows) return no(`${NETWORK} wants to see ${TERMS.minShows} shows first. You have run ${shows}.`);
    if (tv.lastEnded != null && week - tv.lastEnded < TERMS.cooldown)
      return no(`${NETWORK} will talk again in Week ${tv.lastEnded + TERMS.cooldown}.`);
    return { available: true, network: NETWORK, fee: feeFor(popularity), weeks: TERMS.weeks, floor: TERMS.floor, strikes: TERMS.strikesToCancel, reason: "" };
  }

  // Signs the deal on offer. It starts with the next show.
  function accept() {
    const o = offer();
    if (!o.available) throw new Error(o.reason);
    const week = State.getWeek(),
      tv = read();
    const deal = { network: NETWORK, fee: o.fee, startWeek: week, endWeek: week + TERMS.weeks - 1, strikes: 0, shows: 0, paid: [] };
    write({ ...tv, deal });
    return `${NETWORK} will carry your next ${TERMS.weeks} shows at ${money(o.fee)} a show.`;
  }

  const activeOn = (deal, week) => Boolean(deal) && week >= deal.startWeek && week <= deal.endWeek;

  // What tonight's show means for the deal. Writes nothing. `overall` may be
  // omitted on the booking board, where only the fee is known.
  function preview(week, overall) {
    week = Number(week);
    const { deal } = read();
    if (!activeOn(deal, week)) return null;
    const rated = overall != null,
      strike = rated && Number(overall) < TERMS.floor,
      strikes = deal.strikes + (strike ? 1 : 0),
      cancelled = strikes >= TERMS.strikesToCancel,
      ends = cancelled || week >= deal.endWeek,
      popularity = rated && !strike ? TERMS.exposure : 0;
    let note = `${deal.network} paid ${money(deal.fee)} to carry the show (${week - deal.startWeek + 1} of ${TERMS.weeks}).`;
    if (strike) note += ` It rated ${overall}, under the network's ${TERMS.floor}: strike ${strikes} of ${TERMS.strikesToCancel}.`;
    else if (rated) note += ` The exposure added ${TERMS.exposure} popularity.`;
    if (cancelled) note += ` ${deal.network} has cancelled the deal.`;
    else if (ends) note += " That was the last show of the deal.";
    return { network: deal.network, fee: deal.fee, strike, strikes, cancelled, ends, popularity, note };
  }

  // Called once per settled show.
  function commit(week, overall) {
    week = Number(week);
    const tv = read(),
      deal = tv.deal;
    if (!activeOn(deal, week) || deal.paid.includes(week)) return null;
    const result = preview(week, overall);
    const next = { ...deal, strikes: result.strikes, shows: deal.shows + 1, paid: [...deal.paid, week] };
    if (result.ends)
      write({ deal: null, past: [...tv.past, { ...next, ended: week, cancelled: result.cancelled }], lastEnded: week });
    else write({ ...tv, deal: next });
    return result;
  }

  window.RingmasterTv = Object.freeze({ NETWORK, TERMS, read, offer, accept, preview, commit, feeFor, active: (week = State.getWeek()) => (activeOn(read().deal, Number(week)) ? read().deal : null) });
})();
