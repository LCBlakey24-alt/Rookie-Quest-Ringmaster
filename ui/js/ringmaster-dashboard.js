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
  document.getElementById("weekBadge").textContent =
    `WEEK ${String(week).padStart(2, "0")}`;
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
  const metrics = [
    ["Available funds", money(state.cash), "Campaign balance"],
    ["Popularity", state.popularity, "Your reach"],
    ["Fan trust", state.fanTrust, "Audience confidence"],
    ["Morale", state.morale, "Backstage atmosphere"],
    ["Story clarity", state.storyClarity, "How well the stories land"],
  ];
  document.getElementById("metrics").innerHTML = metrics
    .map(
      ([label, value, note]) =>
        `<article class="panel"><div class="metric-label">${label}</div><div class="metric-value">${e(value)}</div><div class="metric-note">${note}</div></article>`,
    )
    .join("");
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
  const stories = S.readJson(S.STORAGE_KEYS.storylines, []);
  document.getElementById("storyList").innerHTML =
    Array.isArray(stories) && stories.length
      ? stories
          .filter((s) => s.status !== "Finished")
          .slice(0, 3)
          .map(
            (s) =>
              `<div class="data-row"><div><b>${e(s.name)}</b><small>${e(s.status)}</small></div><div>${e(s.heat)} heat<div class="meter-track"><i style="width:${S.clamp(s.heat)}%"></i></div></div></div>`,
          )
          .join("")
      : '<div class="empty-state">Start a rivalry worth following.<br><a href="storyline_management.html">Meet your opening storylines →</a></div>';
  const notes = [];
  if (state.cash < 50000)
    notes.push(
      "Funds are tight. Check production costs before booking another expensive show.",
    );
  if (roster.some((w) => w.fatigue >= 70))
    notes.push(
      "Some talent are carrying heavy fatigue. Consider giving them a week away from the ring.",
    );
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
})();
