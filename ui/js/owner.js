/*
  Ringmaster owner: a General Manager answers to the promotion's owner.

  A Promoter owns the company, so nothing here runs in a Promoter career.

  For a General Manager the owner sets three objectives when each season begins (a season grade,
  a profit and a popularity figure) and they do not move afterwards. Every show moves the owner's
  confidence a little; the season review judges the objectives and moves it a lot. Under 45 is a
  warning and under 30 a final warning. A season that ends on a final warning, or any show that
  leaves confidence at 10 or less, ends the job. Changes are applied once, at settlement.
*/
(function () {
  const State = window.RingmasterState;
  const KEY = State.STORAGE_KEYS.owner;
  const START = 60;
  // A show: a loss or a poor night costs a little, a great night earns a little.
  const SHOW = Object.freeze({ loss: -2, poor: -2, poorBelow: 55, great: 1, greatFrom: 75 });
  // The season review: each objective met or missed, plus the grade itself.
  const REVIEW = Object.freeze({ met: 8, missed: -10, grade: Object.freeze({ A: 5, B: 2, C: 0, D: -5, F: -10 }) });
  const LEVELS = Object.freeze({ delighted: 75, satisfied: 45, warning: 30 });
  const FIRE_AT_OR_BELOW = 10;
  const GRADE_ORDER = ["F", "D", "C", "B", "A"];
  const money = (n) => `${n < 0 ? "-" : ""}$${Math.abs(Math.round(Number(n) || 0)).toLocaleString()}`;

  const active = () => State.getCareerMode() === "gm";

  function read() {
    const saved = State.readJson(KEY, null) || {};
    return {
      confidence: Number.isFinite(Number(saved.confidence)) ? Number(saved.confidence) : START,
      lastWeek: Number(saved.lastWeek || 0),
      plans: saved.plans && typeof saved.plans === "object" ? saved.plans : {},
      verdicts: Array.isArray(saved.verdicts) ? saved.verdicts : [],
      dismissed: saved.dismissed && typeof saved.dismissed === "object" ? saved.dismissed : null,
    };
  }
  const write = (value) => State.writeJson(KEY, value);

  function status(confidence, dismissed) {
    if (dismissed) return { code: "dismissed", label: "Dismissed", tone: "bad" };
    if (confidence >= LEVELS.delighted) return { code: "delighted", label: "Delighted", tone: "good" };
    if (confidence >= LEVELS.satisfied) return { code: "satisfied", label: "Satisfied", tone: "info" };
    if (confidence >= LEVELS.warning) return { code: "warning", label: "Warning", tone: "warn" };
    return { code: "final", label: "Final warning", tone: "bad" };
  }

  // The cash goal counts bank change after excluding new loan advances.
  // Older starting snapshots missing loan counters use a clearly labelled
  // observed cash measure for the rest of that season.
  const moneyGoal = target => target > 0 ? `Achieve a season cash gain of at least ${money(target)}` : "Keep the season cash result at zero or above";
  // The three objectives for a season, from where the promotion stood when it began.
  function objectivesFor(season, start) {
    const pop = Number(start?.popularity || 0),
      grade = season <= 2 ? "C" : "B",
      profit = Math.min(40000, 20000 * (season - 1)),
      popularity = Math.min(pop + 3, Math.max(pop, 90));
    return [
      { id: "grade", label: `Earn a season grade of ${grade} or better`, target: grade },
      { id: "money", label: moneyGoal(profit), target: profit },
      { id: "fans", label: popularity > pop ? `Raise popularity from ${pop} to ${popularity}` : `Keep popularity at ${popularity} or more`, target: popularity },
    ];
  }

  // This season's objectives. The first time a season is seen they are set and saved, so they never move.
  function plan(season = window.RingmasterSeasons.seasonOf(State.getWeek())) {
    if (!active()) return null;
    const saved = read();
    if (saved.plans[season]) return saved.plans[season];
    const started = window.RingmasterSeasons.current();
    const made = { season, objectives: objectivesFor(season, started), late: !!started.late };
    write({ ...saved, plans: { ...saved.plans, [season]: made } });
    return made;
  }

  function judge(objective, review) {
    if (objective.id === "grade") {
      const met = GRADE_ORDER.indexOf(review.grade) >= GRADE_ORDER.indexOf(objective.target);
      return { ...objective, actual: review.grade, met, note: `graded ${review.grade}` };
    }
    if (objective.id === "money") {
      const met = Number(review.net) >= objective.target;
      const finances = review.finances;
      return { ...objective, label: moneyGoal(objective.target), actual: review.net, met,
        note: `${money(review.net)} · ${window.RingmasterSeasons.financeBasis(finances)}${finances && !finances.exactOpening ? (finances.openingCash == null ? " · incomplete opening record" : " · from Week " + finances.fromWeek + " snapshot") : ""}` };
    }
    const now = Number(review.fans?.popularity?.[1] ?? State.getCampaignState().popularity);
    return { ...objective, actual: now, met: now >= objective.target, note: `popularity ${now}` };
  }

  // How the season is going so far, for the dashboard. Reads only.
  function progress() {
    if (!active()) return null;
    const saved = read(),
      season = window.RingmasterSeasons.seasonOf(State.getWeek()),
      current = saved.plans[season] || { season, objectives: objectivesFor(season, window.RingmasterSeasons.current()) },
      started = window.RingmasterSeasons.current(),
      sofar = window.RingmasterSeasons.build(season, started);
    return {
      season,
      confidence: saved.confidence,
      status: status(saved.confidence, saved.dismissed),
      shows: sofar.shows,
      objectives: current.objectives.map((o) => (sofar.shows || (o.id === "money" && sofar.finances?.cashChange != null) ? judge(o, sofar) : { ...o, actual: null, met: null, note: "no show yet this season" })),
    };
  }

  // What tonight's show does to the owner's confidence. Pure: settlement applies it.
  function preview(week, show) {
    if (!active()) return null;
    const saved = read();
    if (saved.dismissed || saved.lastWeek >= Number(week)) return null;
    const overall = Number(show?.overall || 0),
      net = Number(show?.net || 0),
      reasons = [];
    if (net < 0) reasons.push({ delta: SHOW.loss, text: `a show that lost ${money(-net)}` });
    if (overall < SHOW.poorBelow) reasons.push({ delta: SHOW.poor, text: `a show rated ${overall}` });
    else if (overall >= SHOW.greatFrom) reasons.push({ delta: SHOW.great, text: `a show rated ${overall}` });
    const delta = reasons.reduce((a, r) => a + r.delta, 0),
      before = saved.confidence,
      after = State.clamp(before + delta),
      fired = after <= FIRE_AT_OR_BELOW,
      st = status(after, fired);
    const note = !reasons.length
      ? `The owner had no complaints about tonight. Confidence stays at ${before}.`
      : fired
        ? `The owner has seen enough after ${reasons.map((r) => r.text).join(" and ")}. Confidence ${before} → ${after}: you are dismissed.`
        : `The owner ${delta > 0 ? "liked" : "noticed"} ${reasons.map((r) => r.text).join(" and ")}. Confidence ${before} → ${after}${st.code === "warning" || st.code === "final" ? ` (${st.label.toLowerCase()})` : ""}.`;
    return { week: Number(week), before, delta, after, reasons, status: st, fired, note };
  }

  // The owner's verdict on a filed season review. Pure: settlement applies it.
  function verdictFor(review, before) {
    const made = read().plans[review.season] || { season: review.season, objectives: objectivesFor(review.season, { popularity: review.fans?.popularity?.[0] }) };
    const objectives = made.objectives.map((o) => judge(o, review)),
      met = objectives.filter((o) => o.met).length,
      gradeShift = REVIEW.grade[review.grade] || 0,
      change = objectives.reduce((a, o) => a + (o.met ? REVIEW.met : REVIEW.missed), 0) + gradeShift,
      after = State.clamp(before + change),
      st = status(after, false),
      fired = st.code === "final";
    const note = fired
      ? `The owner has let you go. ${met} of 3 objectives met and confidence ended at ${after}.`
      : met === 3
        ? `The owner is delighted: every objective met. Confidence ${before} → ${after}.`
        : st.code === "warning"
          ? `The owner is unhappy: ${met} of 3 objectives met. Confidence ${before} → ${after}. Another season like this and the job is gone.`
          : `${met} of 3 objectives met. Confidence ${before} → ${after}.`;
    return { season: review.season, objectives, met, gradeShift, change, before, after, status: fired ? status(after, true) : st, fired, note, late: !!made.late };
  }

  // Applied once, at settlement, after the season review (if any) is filed.
  function commit(week, show, review) {
    if (!active()) return null;
    const saved = read();
    if (saved.dismissed || saved.lastWeek >= Number(week)) return null;
    const night = preview(week, show);
    let confidence = night ? night.after : saved.confidence,
      verdict = null,
      dismissed = null,
      plans = saved.plans;
    if (night && night.fired) dismissed = { week: Number(week), season: window.RingmasterSeasons.seasonOf(week), reason: "show", confidence, note: night.note };
    else if (review) {
      verdict = verdictFor(review, confidence);
      confidence = verdict.after;
      if (verdict.fired) dismissed = { week: Number(week), season: review.season, reason: "review", confidence, note: verdict.note };
      else {
        const next = review.season + 1;
        // The next season starts from where this one ended.
        plans = { ...plans, [next]: { season: next, objectives: objectivesFor(next, State.getCampaignState()), late: false } };
      }
    }
    write({ confidence, lastWeek: Number(week), plans, verdicts: verdict ? [...saved.verdicts, verdict] : saved.verdicts, dismissed });
    return { night, verdict, dismissed };
  }

  const verdictOf = (season) => read().verdicts.find((v) => v.season === Number(season)) || null;
  const dismissed = () => (active() ? read().dismissed : null);
  const bookingProblems = () => (dismissed() ? ["The owner has dismissed you. This career is over."] : []);

  window.RingmasterOwner = Object.freeze({
    KEY,
    START,
    SHOW,
    REVIEW,
    LEVELS,
    FIRE_AT_OR_BELOW,
    active,
    read,
    status,
    objectivesFor,
    plan,
    progress,
    preview,
    verdict: verdictOf,
    commit,
    dismissed,
    bookingProblems,
  });
})();
