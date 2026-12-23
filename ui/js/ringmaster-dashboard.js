(() => {
  const S = window.RingmasterState,
    e = S.escapeHtml,
    profile = S.getBrandProfile();
  if (!S.hasCampaign()) {
    document.getElementById("firstRun").hidden = false;
    document.getElementById("campaignContent").hidden = true;
    return;
  }
  const state = S.getCampaignState(),
    card = S.getBookingCard(),
    roster = S.getRoster(),
    report = S.getLastShowReport(),
    week = S.getWeek();
  const money = (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);
  document.getElementById("brandTitle").textContent = profile.brand_name;
  document.getElementById("subtitle").textContent =
    `Promotion HQ / Week ${week} / ${profile.country || "US"}`;
  const Seasons = window.RingmasterSeasons,
    season = Seasons.seasonOf(week),
    seasonEnd = Seasons.weeksOf(season)[1];
  Seasons.current();
  document.getElementById("weekBadge").textContent =
    `SEASON ${season} · WEEK ${week - Seasons.weeksOf(season)[0] + 1} OF ${Seasons.WEEKS}`;
  document.getElementById("nextShowName").textContent =
    profile.show_name || `${profile.brand_name}: Live`;
  document.getElementById("eventMeta").textContent =
    `Week ${week} · ${profile.country || "US"} · Weekly broadcast`;
  document.getElementById("cardSummary").textContent = card.length
    ? `${card.length} segments · ${card.reduce((sum, s) => sum + Number(s.mins || 0), 0)} minutes planned`
    : "Your card is open. Make the first call.";
  document.getElementById("moraleAdvice").textContent =
    state.morale < 45
      ? "Morale is low. Give the locker room a steady week."
      : "Review morale and fatigue before choosing your main event.";
  if (
    (window.RingmasterFinance && window.RingmasterFinance.status().code === "insolvent") ||
    (window.RingmasterOwner && window.RingmasterOwner.dismissed())
  ) {
    location.replace("career_over.html");
    return;
  }
  const metrics = [
    ["Available funds", money(state.cash), window.RingmasterFinance && window.RingmasterFinance.status().code !== "solvent" ? (window.RingmasterFinance.status().code === "insolvent" ? "Closed by the bank" : `Overdrawn · ${window.RingmasterFinance.status().weeksLeft} more red show${window.RingmasterFinance.status().weeksLeft === 1 ? "" : "s"} allowed`) : "Campaign balance"],
    ["Popularity", state.popularity, "Your reach"],
    ["Fan trust", state.fanTrust, "Audience confidence"],
    ["Morale", state.morale, "Backstage atmosphere"],
    ["Story clarity", state.storyClarity, "How well the stories land"],
  ];
  document.getElementById("metrics").innerHTML = metrics
    .map(
      ([label, value, note]) =>
        `<article class="panel${label === "Available funds" && state.cash < 0 ? " metric-alarm" : ""}"><div class="metric-label">${label}</div><div class="metric-value">${e(value)}</div><div class="metric-note">${note}</div></article>`,
    )
    .join("");
  // Arriving straight from a settled show: let each figure travel from where it stood before it.
  let settled = null;
  try {
    settled = JSON.parse(sessionStorage.getItem("ringmaster_settled") || "null");
    sessionStorage.removeItem("ringmaster_settled");
  } catch {}
  if (settled && window.RingmasterMotion) {
    const values = document.querySelectorAll("#metrics .metric-value"),
      moved = [
        [state.cash, Number(settled.cash || 0), money],
        [state.popularity, Number(settled.popularity || 0)],
        [state.fanTrust, Number(settled.fanTrust || 0)],
        [state.morale, Number(settled.morale || 0)],
        [state.storyClarity, Number(settled.storyClarity || 0)],
      ];
    moved.forEach(([now, delta, format], i) => {
      if (!delta) return;
      values[i].dataset.moved = delta > 0 ? "up" : "down";
      window.RingmasterMotion.countUp(values[i], now, { from: now - delta, duration: 900, format: format ? (n) => format(Math.round(n)) : undefined });
    });
  }
  if (window.RingmasterMotion) window.RingmasterMotion.stagger(document.querySelectorAll("#metrics .panel"));
  document.getElementById("lastReport").innerHTML = report
    ? `<div class="data-row"><div><b>Week ${e(report.week)}</b><small>${e(report.crowdMood || "Show complete")} crowd · overall rating</small></div><b class="score">${e(report.overall)}<small>/ 100</small></b></div><div class="data-row"><span>Campaign cash change</span><b>${e(money(report.fallout?.cash || 0))}</b></div><a class="button secondary" style="margin-top:18px" href="post_show_report_v2.html?view=last">Review night report →</a>`
    : '<div class="empty-state">The first bell is still ahead.<br>Book and complete a show to see its results here.</div>';
  document.getElementById("rosterList").innerHTML = [...roster]
    .sort((a, b) => b.momentum - a.momentum)
    .slice(0, 3)
    .map(
      (w) =>
        `<div class="data-row"><div><b>${e(w.name)}</b><small>${e(w.role)} · fatigue ${e(w.fatigue)}</small></div><div><b>${e(w.momentum)}</b><small>momentum</small></div></div>`,
    )
    .join("");
  const stories = S.getStories().filter((s) => s.status !== "Finished");
  document.getElementById("storyList").innerHTML =
    Array.isArray(stories) && stories.length
      ? stories
          .slice(0, 3)
          .map(
            (s) =>
              `<div class="data-row"><div><b>${e(s.name)}</b><small>${e(s.status)}</small></div><div>${e(s.heat)} heat<div class="meter-track"><i style="width:${S.clamp(s.heat)}%"></i></div></div></div>`,
          )
          .join("")
      : '<div class="empty-state">Start a rivalry worth following.<br><a href="storyline_management.html">Meet your opening storylines →</a></div>';
  const notes = [];
  const finance = window.RingmasterFinance ? window.RingmasterFinance.status() : { code: "solvent" };
  if (finance.code !== "solvent") notes.push(finance.note);
  if (finance.code === "solvent" && state.cash < 50000)
    notes.push(
      "Funds are tight. Check production costs before booking another expensive show.",
    );
  if (roster.some((w) => w.fatigue >= 70))
    notes.push(
      "Some talent are carrying heavy fatigue. Consider giving them a week away from the ring.",
    );
  notes.push(...window.RingmasterRoster.concerns().slice(0, 4));
  if (state.morale < 45)
    notes.push(
      "Locker room morale needs attention. Review your recent finishes and late changes.",
    );
  if (report?.fallout?.notes) notes.push(...report.fallout.notes.slice(0, 3));
  if (!notes.length)
    notes.push(
      "A clean slate. Set your card, choose your production team, and give the crowd a show to remember.",
    );
  document.getElementById("officeNotes").innerHTML = notes
    .map((n) => `<div class="data-row"><span>${e(n)}</span></div>`)
    .join("");
  // This month's calendar: what each date is, what it costs, and where the
  // one special event goes.
  const Calendar = window.RingmasterCalendar;
  // What the stadium would bring in beside the arena, on the same forecast.
  function stadiumCase(date, p, target) {
    const campaign = S.getCampaignState(),
      usual = Calendar.previewSpecial(target),
      there = p.gate - date.hire,
      arena = Calendar.projection(usual, campaign).gate - usual.hire;
    return `The stadium takes one show a season. Below popularity ${Calendar.FOLLOWING.from} it draws no more people than the arena; the crowd grows with your name from there. You are at ${Math.round(campaign.popularity)}. After hire, this forecast ${there < 0 ? "loses" : "leaves"} ${money(Math.abs(there))} in the stadium and leaves ${money(arena)} in the arena.`;
  }
  function renderCalendar() {
    const rows = Calendar.monthView(),
      campaign = S.getCampaignState(),
      specialSet = rows.some((d) => d.special);
    document.getElementById("calendarTitle").textContent =
      `Month ${rows[0].month} calendar`;
    document.getElementById("calendarRows").innerHTML = rows
      .map((d) => {
        const p = Calendar.projection(d, campaign);
        const custom = d.status === "done" ? (d.show.showDesign && d.show.showName) :
          d.status === "missed" ? "" : S.scheduledShow(d)?.name || d.event;
        const what = `${custom ? e(custom) + " · " : ""}${d.finale ? `<span data-finale style="color:var(--gold,#d4af37)">Season ${d.season} finale</span> · ` : ""}${d.special ? "Special event" : "Weekly show"} · ${e(d.venue)}`;
        const rival = d.competing
          ? `<br><span style="color:var(--amber,#ffb020)">${e(d.rival)} runs the same night</span>`
          : "";
        let right;
        if (d.status === "done")
          right = `<div><b>${e(d.show.overall)}<small> / 100</small></b><small>${d.show.calendar ? `${e(Number(d.show.calendar.attendance).toLocaleString())} fans · gate ${e(money(d.show.calendar.gate))}` : "Completed"}</small></div>`;
        else if (d.status === "missed")
          right = "<div><small>No show was run</small></div>";
        else
          right = `<div><b>${e(money(p.net))}</b><small>after hire, before payroll · ${e(p.attendance.toLocaleString())} fans</small>${!specialSet && !Calendar.specialProblem(d.week) ? `<button class="button secondary cal-special" data-special="${d.week}">Make this the special event</button>${!Calendar.specialProblem(d.week, "stadium") ? `<button class="button secondary cal-special" data-stadium="${d.week}">Take it to the stadium</button>` : ""}` : ""}</div>`;
        return `<div class="data-row cal-week${d.status === "next" ? " is-next" : ""}${d.special ? " is-special" : ""}${d.competing ? " is-clash" : ""}" data-week="${d.week}" data-status="${d.status}"><div><b>Week ${d.week}${d.status === "next" ? " · next show" : ""}</b><small>${what}${rival}</small></div>${right}</div>`;
      })
      .join("");
    if (!specialSet && rows.every((d) => d.status === "done" || d.status === "missed" || Calendar.specialProblem(d.week)))
      document.getElementById("calendarMessage").textContent =
        Calendar.specialProblem(week) || "";
    document.querySelectorAll("[data-special],[data-stadium]").forEach((button) => {
      button.onclick = () => {
        const target = Number(button.dataset.special || button.dataset.stadium),
          place = button.dataset.stadium ? "stadium" : "special",
          date = Calendar.previewSpecial(target, place),
          p = Calendar.projection(date, S.getCampaignState()),
          tired = Calendar.fatigueOutlook(S.getRoster(), target - week);
        const lines = [
          `Hold this month's special event in Week ${target}?`,
          "",
          `Venue: ${date.venue}, ${date.capacity.toLocaleString()} seats.`,
          `Deposit now: ${money(date.depositPaid)} (not refundable). Balance on the night: ${money(p.hireDue)}.`,
          `Projected crowd ${p.attendance.toLocaleString()}, projected gate ${money(p.gate)}.`,
          date.counter
            ? `Expect a fight: ${date.rival} will put its own big show against this date. The forecast includes a ${Math.round(p.rivalPull * 100)}% draw reduction, and the head-to-head is worth ${window.RingmasterTerritory.CLASH_SWING * 2} popularity either way.`
            : date.competing
              ? `Conflict: ${date.rival} runs the same night. The forecast includes a ${Math.round(p.rivalPull * 100)}% draw reduction.`
              : "No rival show that night.",
          tired.length
            ? `Talent at risk: ${tired.map((w) => `${w.name} (fatigue ${w.fatigue})`).join(", ")}.`
            : "No wrestler is projected to be carrying heavy fatigue.",
          ...(place === "stadium" ? [stadiumCase(date, p, target)] : []),
          "",
          "Once confirmed, the date cannot be moved.",
        ];
        if (!confirm(lines.join("\n"))) return;
        try {
          Calendar.confirmSpecial(target, place);
          location.reload();
        } catch (error) {
          document.getElementById("calendarMessage").textContent = error.message;
        }
      };
    });
  }
  renderCalendar();
  // Before the next show: the few things that change what to book, live.
  (function renderChecklist() {
    const date = Calendar.dateFor(week),
      F = window.RingmasterFinance,
      { gate: p, payroll, finance: f, productionCost, net } = F.forecast(date, card),
      fin = F ? F.status() : { code: "solvent" },
      openCount = window.RingmasterInbox.open().length,
      promises = window.RingmasterInbox.pendingCommitments(),
      tired = roster.filter((w) => Number(w.fatigue || 0) >= 60).map((w) => w.name),
      unhappy = roster.filter((w) => Number(w.morale ?? 60) < 50).map((w) => w.name),
      items = [];
    const item = (tone, title, text, href) =>
      `<li class="tone-${tone}"><span class="step">${tone === "bad" ? "!" : tone === "warn" ? "•" : "✓"}</span><div><b>${href ? `<a href="${href}">${title}</a>` : title}</b><small>${text}</small></div></li>`;
    items.push(item(net < 0 ? "warn" : "good", `A steady night leaves about ${F ? F.money(net) : money(net)}`, `${e(date.venue)} · ${p.attendance.toLocaleString()} fans · payroll ${money(payroll.total)}${F ? ` · running costs ${money(f.runningCosts)}` : ""}. ${productionCost ? "Production " + money(productionCost) + ". " : ""}Booked sponsors included. Bonuses vary with performance.`, "booking_board_v2.html"));
    if (fin.code !== "solvent") items.push(item("bad", "You are overdrawn", e(fin.note), "finances.html"));
    if (F && F.inTrouble()) items.push(item(fin.code === "solvent" ? "warn" : "bad", "Ways out of trouble", `Take a bank loan, cut wages or release a wrestler. Each one costs something.${F.read().loan ? ` Loan owed: ${money(F.read().loan.balance)}.` : ""}`, "finances.html"));
    if (date.finale)
      items.push(item("warn", `Season ${season} finale tonight`, `It draws about a quarter more fans and counts twice toward the season grade. Book your strongest card.`, "booking_board_v2.html"));
    else if (seasonEnd - week <= 3)
      items.push(item("good", `Season ${season} finale in Week ${seasonEnd}`, `${seasonEnd - week} week${seasonEnd - week === 1 ? "" : "s"} to build to it. The season is graded on shows, fans, money and head-to-head nights.`));
    const lastReview = Seasons.reviews().slice(-1)[0];
    if (lastReview && lastReview.season === season - 1 && week <= Seasons.weeksOf(season)[0] + 1)
      items.push(item("good", `Season ${lastReview.season} graded ${e(lastReview.grade)}`, `Score ${e(lastReview.score)}. Read the review and the awards.`, `season_review.html?season=${lastReview.season}`));
    const Tv = window.RingmasterTv, deal = Tv.active(week), tvOffer = Tv.offer();
    if (deal)
      items.push(item(deal.strikes ? "warn" : "good", `On ${e(deal.network)}: ${F ? F.money(deal.fee) : money(deal.fee)} tonight`, `Show ${deal.shows + 1} of ${Tv.TERMS.weeks}. Strikes ${deal.strikes} of ${Tv.TERMS.strikesToCancel}: keep the show at ${Tv.TERMS.floor} or better.`, "finances.html"));
    else if (tvOffer.available)
      items.push(item("good", `${e(tvOffer.network)} wants to carry your show`, `${F ? F.money(tvOffer.fee) : money(tvOffer.fee)} a show for ${tvOffer.weeks} shows, if they rate ${tvOffer.floor} or better. Sign it on the finances page.`, "finances.html"));
    const owner = window.RingmasterOwner ? window.RingmasterOwner.progress() : null;
    if (owner && (owner.status.code === "warning" || owner.status.code === "final"))
      items.push(item(owner.status.code === "final" ? "bad" : "warn", `The owner: ${e(owner.status.label.toLowerCase())}`, `Confidence ${owner.confidence}. ${owner.status.code === "final" ? "End the season on a final warning and you are dismissed." : "Keep missing objectives and the job goes."}`, "#ownerPanel"));
    const courted = window.RingmasterTerritory.courted(S.getRoster());
    for (const c of courted)
      items.push(item("bad", `${e(c.rivalName)} is courting ${e(c.name)}`, `Their contract ends ${c.leavesTonight ? "after this show" : `in ${c.weeksLeft} weeks`}. Renew it or they sign for ${e(c.rivalName)}.`, "roster_momentum.html"));
    if (date.counter) items.push(item("bad", `${e(date.rival)} is counter-programming you`, `They booked a big show against your special event. The head-to-head is worth ${window.RingmasterTerritory.CLASH_SWING * 2} popularity either way.`));
    else if (date.competing) items.push(item("warn", `${e(date.rival)} runs the same night`, `Expect about ${Math.round(p.rivalPull * 100)}% fewer fans. Outscore them to take popularity.`));
    const room = S.readJson(S.STORAGE_KEYS.locker);
    const lastNews = room?.news?.find(n => n.week === week - 1);
    if (lastNews) items.unshift(item("warn", "Locker room", e(lastNews.text), "locker_room.html#backstage"));
    if (openCount || promises.length) items.push(item("warn", `${openCount} message${openCount === 1 ? "" : "s"} waiting${promises.length ? ` · ${promises.length} promise${promises.length === 1 ? "" : "s"} due` : ""}`, promises.length ? e(promises[0].text) : "Reply before the show, or the sender decides for you.", "inbox.html"));
    items.push(tired.length || unhappy.length
      ? item("warn", "Mind the locker room", `${tired.length ? `Worn down: ${e(tired.join(", "))}. ` : ""}${unhappy.length ? `Unhappy: ${e(unhappy.join(", "))}.` : ""} They cost a match points.`, "roster_momentum.html")
      : item("good", "Locker room is fit", "Nobody is worn down or unhappy enough to hurt a match.", "roster_momentum.html"));
    document.getElementById("nextChecklist").innerHTML = items.join("");
  })();
  // A General Manager answers to an owner with three objectives a season. A Promoter has no owner.
  (function renderOwner() {
    const O = window.RingmasterOwner;
    if (!O || !O.active()) return;
    const made = O.plan(season),
      p = O.progress(),
      panel = document.getElementById("ownerPanel");
    panel.hidden = false;
    panel.dataset.ownerStatus = p.status.code;
    document.getElementById("ownerStatus").textContent = `${p.status.label} · confidence ${p.confidence}`;
    const bar = document.getElementById("ownerBar");
    bar.style.width = `${p.confidence}%`;
    bar.dataset.tone = p.status.tone;
    document.getElementById("ownerLead").textContent =
      `Season ${season} objectives${made.late ? " (set when this save reached the season)" : ""}. Judged at the Week ${Seasons.weeksOf(season)[1]} finale: each met adds ${O.REVIEW.met} confidence, each missed costs ${-O.REVIEW.missed}. Under ${O.LEVELS.satisfied} is a warning; end a season under ${O.LEVELS.warning} and you are dismissed.`;
    document.getElementById("ownerRows").innerHTML = p.objectives
      .map((o) => {
        const state = o.met == null ? "pending" : o.met ? "on-track" : "behind";
        return `<div class="data-row" data-objective="${e(o.id)}" data-objective-state="${state}"><div><b>${e(o.label)}</b><small>${o.met == null ? e(o.note) : `So far: ${e(o.note)}`}</small></div><span class="owner-pill" data-tone="${o.met == null ? "info" : o.met ? "good" : "warn"}">${o.met == null ? "Not started" : o.met ? "On track" : "Behind"}</span></div>`;
      })
      .join("");
  })();
  const today = Calendar.dateFor(week);
  const studioShow=S.scheduledShow(today);
  if(studioShow){
    document.getElementById("nextShowName").textContent=studioShow.name;
    const hero=document.querySelector(".event-hero");
    hero.style.backgroundImage=`linear-gradient(90deg,#040b18ee,#040b1880),url(${S.showArtwork(studioShow)})`;
    hero.style.borderColor=studioShow.colour;
  }
  document.getElementById("eventMeta").textContent =
    `Week ${week} · Season ${season}${today.finale ? " finale" : ""} · ${profile.country || "US"} · ${today.special ? "Special event" : "Weekly broadcast"} · ${today.venue}`;
  const Inbox = window.RingmasterInbox,
    waiting = Inbox.open(),
    promises = Inbox.pendingCommitments();
  document.getElementById("inboxPanel").hidden = !(waiting.length || promises.length);
  document.getElementById("inboxRows").innerHTML =
    waiting.length || promises.length
      ? waiting
          .slice(0, 3)
          .map(
            (m) =>
              `<div class="data-row" data-open="${e(m.id)}"><div><b>${e(m.from)}: ${e(m.subject)}</b><small>${e(m.body)}</small></div><a class="button secondary" href="inbox.html#${e(encodeURIComponent(m.id))}">Reply</a></div>`,
          )
          .concat(
            promises.map(
              (c) =>
                `<div class="data-row" data-promise="${e(c.kind)}"><div><a href="inbox.html#${e(encodeURIComponent(c.id))}"><b>Promise outstanding</b></a><small>${e(c.text)}</small></div></div>`,
            ),
          )
          .join("")
      : '<div class="empty-state">Nothing waiting for you.</div>';
  const World = window.RingmasterTerritory,
    record = World.record(),
    nextDate = window.RingmasterCalendar.dateFor(S.getWeek());
  document.getElementById("worldRecord").textContent =
    `Head to head: ${record.wins} won · ${record.losses} lost · ${record.draws} drawn`;
  const Talent = window.RingmasterTalent,
    face = (id) => `<span class="talent-face small" style="display:inline-block;vertical-align:middle;${Talent.portraitStyle(id)}" aria-hidden="true"></span>`;
  const renderWorld = () => (document.getElementById("worldRows").innerHTML = World.standings()
    .map(
      (p) =>
        `<div class="data-row" data-promotion="${e(p.id)}" data-rank="${p.rank}" data-roster="${p.roster.length}"><div><b>${p.rank}. ${e(p.name)}${p.you ? " (you)" : ""}</b><small>${p.roster.length} wrestlers · ${p.lastShow ? `Last show: Week ${e(p.lastShow.week)}, scored ${e(p.lastShow.rating)}` : "No show run yet"}${p.lastShow?.mainEvent ? `<br><span data-main-event>${face(p.lastShow.mainEvent.winner)} ${e(Talent.nameOf(p.lastShow.mainEvent.winner))} beat ${e(Talent.nameOf(p.lastShow.mainEvent.loser))} in the main event</span>` : ""}${!p.you && nextDate.rival === p.name ? '<br><span style="color:var(--amber,#ffb020)">Runs against your next show</span>' : ""}</small></div><div><b>${e(p.popularity)}</b><small>popularity</small></div></div>`,
    )
    .join(""));
  renderWorld();
  if (window.RingmasterMotion) window.RingmasterMotion.stagger(document.querySelectorAll("#worldRows .data-row, #inboxRows .data-row"), 50);
  // Names come from the directory; IDs stand in until it has loaded.
  Talent.load().then(renderWorld, () => {});
})();
