// Freeze the inputs for this show after the outcome has been resolved.
// Replaying a completed report must never consult a wrestler's current form.
(() => {
  const { RingmasterTalent: talent, RingmasterSim: sim, RingmasterLocker: locker } = window;
  const rating = (value, fallback) => (Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback);
  // Founders have character descriptions in role. Keep their disciplines in
  // sync with the scouting directory, independent of the visual presets.
  const founders = {
    RM001: "High flyer",
    RM002: "Technician",
    RM003: "Striker",
    RM004: "Powerhouse",
    RM005: "Brawler",
    RM006: "Showboat",
    RM007: "Powerhouse",
    RM008: "Showboat",
  };

  function styleOf(w, id, designs) {
    const style = w?.style || designs.get(id)?.style || founders[id] || w?.role;
    return typeof style === "string" && style ? style : "All-rounder";
  }

  // The title as it stood when the doors opened: which of the names on the
  // card held it, and the grade of the physical belt. A vacant or interim
  // title starts with nobody. The settlement that follows never reads this.
  function beltOf(segment, names, titles, roster) {
    const title = segment.titleMatch && titles.find((t) => t.id === segment.titleId);
    if (!title) return;
    const holders = segment.interim ? [] : window.RingmasterState.holders(title, roster);
    const held = new Set(holders.map((name) => String(name).toLowerCase()));
    const grades = typeof Commercial === "undefined" ? [] : Commercial.grades;
    return {
      level: Math.max(1, grades.indexOf(title.quality) + 1),
      champions: names.flatMap((name, i) => (held.has(name.toLowerCase()) ? [i] : [])),
    };
  }

  function snapshot(
    card,
    roster,
    week,
    studio = window.RingmasterState.studio(),
    titles = window.RingmasterState.getTitles(),
  ) {
    const designs = new Map(studio.wrestlers.map((w) => [w.id, w]));
    return card.map((source) => {
      const segment = { ...source };
      // Booking data can come from a save. Only this projection may supply
      // tonight's cast, starting conditions and simulation version.
      delete segment.matchContext;
      const names = sim.splitParticipants(segment.participants);
      const people = names.map((name) => locker.byName(roster, name));
      segment.participantIds = people.map(talent.idOf);
      segment.roles = people.map((w) => w?.role || "");
      segment.aliases = people.map((w, i) => w?.ringName || names[i]);
      if (segment.type !== "Match") return segment;

      const workers = people.map((w, i) => {
        const uid = segment.participantIds[i];
        return {
          style: styleOf(w, uid, designs),
          technique: rating(w?.technique, 50),
          momentum: rating(w?.momentum, 50),
          fatigue: rating(w?.fatigue, 20),
          morale: rating(w?.morale, 60),
        };
      });
      segment.winnerId = talent.resolve(segment.winner, roster);
      segment.startFatigue = workers.map((w) => w.fatigue);
      // `moves` is the move book this match was booked under. Reports from
      // before a book keep the moves they were watched with.
      segment.matchContext = { version: 1, week, workers, moves: 5 };
      const belt = beltOf(segment, names, titles, roster);
      if (belt) segment.matchContext.belt = belt;
      return segment;
    });
  }

  const e = window.RingmasterState.escapeHtml;
  const clock = (at) => Math.floor(at / 60) + ":" + String(Math.floor(at % 60)).padStart(2, "0");

  function breakdown(match, summary) {
    const { control, energy, swings, attempts, moments } = summary;
    const rows = match.teams.map((team, side) => {
      const names = team.map((w) => w.name).join(" & ");
      return `<tr><th scope="row">${e(names)}</th><td>${e(control[side])}%</td><td>${e(energy[side])}%</td></tr>`;
    });
    const plays = moments.map(
      ({ at, text }) =>
        `<button type="button" class="replay-moment" aria-haspopup="dialog">
        <b>${e(clock(at))}</b>
        <span>${e(text)}</span>
      </button>`,
    );
    return `<table aria-label="In-ring performance">
      <thead><tr><th scope="col">Corner</th><th scope="col">Control</th><th scope="col">Energy</th></tr></thead>
      <tbody>${rows.join("")}</tbody></table>
      <p>Control shows time on offence during exchanges. Energy is what the active wrestlers had left at the bell.</p>
      <div class="match-counts">${e(swings)} ${swings === 1 ? "counter" : "counters"} · ${e(attempts)} ${attempts === 1 ? "near fall" : "near falls"}</div>
      ${plays.length ? "<h4>Replay a moment</h4>" + plays.join("") : ""}`;
  }

  // Long bouts can contain hundreds of exchanges. Only build the full
  // programme on demand and keep its match clock when linking to the player.
  function attachBreakdowns(card, roster, playFrom) {
    if (!playFrom) return;
    const segments = document.querySelectorAll("#segments > .seg");
    for (const m of window.RingsideMatch.bouts(card, roster)) {
      const host = segments[m.index];
      if (!m.context || !host) continue;
      const details = document.createElement("details");
      details.className = "match-breakdown";
      details.innerHTML = "<summary>Match breakdown</summary>";
      details.ontoggle = () => {
        if (!details.open) return;
        details.ontoggle = null;
        const { summary } = window.RingsideMatch.program(m, true);
        if (!summary) return details.remove();
        details.insertAdjacentHTML("beforeend", breakdown(m, summary));
        details.querySelectorAll("button").forEach((button, i) => {
          button.onclick = () => playFrom(m.index, summary.moments[i].at);
        });
      };
      (host.querySelector(".seg-body") || host).append(details);
    }
  }

  window.RingsideContext = Object.freeze({ styleOf, snapshot, attachBreakdowns });
})();
