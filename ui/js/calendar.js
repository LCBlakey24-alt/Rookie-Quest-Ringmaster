/*
  Ringmaster calendar: one home arena, one rival date and one special event
  in each four-week month.

  The calendar decides what kind of show a week holds; the booking board and
  night report read it rather than letting a card choose its own format. A
  venue is charged and a gate is banked once, when that week's show settles.
*/
(function () {
  const State = window.RingmasterState,
    Sim = window.RingmasterSim;
  const WEEKS_PER_MONTH = 4;
  const WEEKLY = "Weekly show",
    SPECIAL = "Pay-per-view";
  const VENUES = Object.freeze({
    home: Object.freeze({ id: "home", name: "Home arena", capacity: 1200, hire: 6000, ticket: 20, deposit: 0 }),
    special: Object.freeze({ id: "special", name: "Special event arena", capacity: 5000, hire: 40000, ticket: 35, deposit: 10000 }),
  });
  const RIVALS = ["Beacon State Championship", "Black Hour Wrestling", "Lucha Obsidiana", "Kodō Strong Pro"];
  const TIRED = 60,
    WEEKLY_RECOVERY = 8;

  const monthOf = (week) => Math.floor((Math.max(1, Number(week) || 1) - 1) / WEEKS_PER_MONTH) + 1;
  const weeksIn = (month) =>
    Array.from({ length: WEEKS_PER_MONTH }, (_, i) => (month - 1) * WEEKS_PER_MONTH + i + 1);

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.calendar, null);
    const specials = saved && typeof saved.specials === "object" && saved.specials ? saved.specials : {};
    return { specials: { ...specials } };
  }

  // The rival's date is fixed by the career, not by when the page is opened.
  function rivalDate(month) {
    const seed = `${State.getBrandProfile()?.brand_name || "promotion"}/rival/${month}`;
    return {
      week: weeksIn(month)[Sim.seededValue(seed, 0, WEEKS_PER_MONTH - 1)],
      name: RIVALS[Sim.seededValue(seed + "/who", 0, RIVALS.length - 1)],
    };
  }

  function specialWeek(month) {
    const week = Number(read().specials[month]?.week);
    return weeksIn(month).includes(week) ? week : null;
  }

  function dateFor(week) {
    week = Math.max(1, Number(week) || 1);
    const month = monthOf(week),
      rival = rivalDate(month),
      special = specialWeek(month) === week,
      venue = special ? VENUES.special : VENUES.home;
    return {
      week,
      month,
      type: special ? SPECIAL : WEEKLY,
      special,
      venue: venue.name,
      capacity: venue.capacity,
      ticket: venue.ticket,
      hire: venue.hire,
      depositPaid: special ? Number(read().specials[month]?.deposit || 0) : 0,
      competing: rival.week === week,
      rival: rival.week === week ? rival.name : "",
    };
  }

  // What the date costs and should draw, from the campaign as it stands.
  function projection(date, campaign) {
    let fill = 0.35 + Number(campaign.popularity || 0) * 0.004 + Number(campaign.fanTrust || 0) * 0.003;
    if (date.special) fill *= 0.9;
    if (date.competing) fill *= 0.75;
    fill = Math.max(0.2, Math.min(1, fill));
    const attendance = Math.round(date.capacity * fill),
      gate = attendance * date.ticket,
      hireDue = Math.max(0, date.hire - date.depositPaid);
    return { attendance, capacity: date.capacity, gate, hire: date.hire, depositPaid: date.depositPaid, hireDue, net: gate - hireDue };
  }

  function describe(date, ledger) {
    return (
      `${date.venue}: ${ledger.attendance.toLocaleString()} of ${ledger.capacity.toLocaleString()} seats, ` +
      `gate $${ledger.gate.toLocaleString()}, venue hire $${ledger.hireDue.toLocaleString()}` +
      (ledger.depositPaid ? ` after the $${ledger.depositPaid.toLocaleString()} deposit` : "") +
      (date.competing ? `. ${date.rival} ran the same night and took a quarter of the crowd.` : ".")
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

  function specialProblem(week) {
    week = Number(week);
    const now = State.getWeek(),
      month = monthOf(now);
    if (!Number.isInteger(week) || !weeksIn(month).includes(week)) return "Choose a week in the current month.";
    if (week < now || State.getShowHistory().some((show) => Number(show.week) === week))
      return "That date has already been run.";
    if (specialWeek(month)) return "This month's special event is already confirmed.";
    if (State.getCampaignState().cash < VENUES.special.deposit)
      return `The venue needs a $${VENUES.special.deposit.toLocaleString()} deposit you cannot cover.`;
    return "";
  }

  // Confirms this month's special event and pays the deposit. It cannot be moved.
  function confirmSpecial(week) {
    const problem = specialProblem(week);
    if (problem) throw new Error(problem);
    const calendar = read(),
      campaign = State.getCampaignState(),
      deposit = VENUES.special.deposit;
    calendar.specials[monthOf(week)] = { week: Number(week), deposit, confirmedInWeek: State.getWeek() };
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
    RIVALS: Object.freeze(RIVALS.slice()),
    WEEKLY,
    SPECIAL,
    VENUES,
    monthOf,
    weeksIn,
    dateFor,
    projection,
    describe,
    fatigueOutlook,
    talentConflicts,
    specialProblem,
    confirmSpecial,
    monthView,
  });
})();
