// A letter stays selected across a reply, a reload or a visit from Rankings.
(() => {
  const S = RingmasterState,
    I = RingmasterInbox,
    T = RingmasterTalent,
    R = RingmasterRoster;
  const $ = (id) => document.getElementById(id),
    e = S.escapeHtml;
  const week = S.getWeek();
  const labels = {
    open: "Needs reply",
    pending: "Promised",
    kept: "Kept",
    broken: "Broken",
    ignored: "No reply",
    answered: "Answered",
  };
  const channel = {
    plan: "Owner",
    title: "Championship",
    rest: "Recovery",
    dates: "Agent",
    rematch: "Rematch",
    spotlight: "Main event",
    streak: "Match results",
  };
  const status = (m) => m.commitment?.status || m.status;
  const tags = { all: "All", open: "To reply", pending: "Promises" };
  let filter = "all",
    selected;
  const fragment = (id) => "#" + encodeURIComponent(id);
  const identity = (w) => w.id || "legacy:" + w.name.trim().toLowerCase();
  const person = (m, roster) => roster.find((w) => (m.uid ? identity(w) === m.uid : w.name === m.about));
  const statusLabel = (m) => `<span class="mail-status ${status(m)}">${e(labels[status(m)])}</span>`;
  $("company").textContent = [
    S.getBrandProfile()?.brand_name,
    "Week " + week,
    S.getCareerMode() === "gm" ? "General Manager" : "Booker",
  ]
    .filter(Boolean)
    .join("  /  ");

  function portrait(m, id) {
    const style = T.portraitStyle(id);
    const initials = (m.from || "HQ")
      .split(/\s+/)
      .slice(0, 2)
      .map((x) => x[0])
      .join("");
    return `<span class="sender-photo" aria-hidden="true" style="${e(style)}">${style ? "" : e(m.type === "plan" ? "HQ" : initials)}</span>`;
  }
  function effects(effect) {
    const signed = (n) => (n >= 0 ? "+" : "−") + Math.abs(n);
    if (effect.cash) return (effect.cash > 0 ? "+" : "−") + "$" + Math.abs(effect.cash).toLocaleString();
    return (
      [
        effect.morale && signed(effect.morale) + " morale",
        effect.fatigue && signed(effect.fatigue) + " fatigue",
      ]
        .filter(Boolean)
        .join(" · ") || "No change"
    );
  }
  function replyPanel(m) {
    const { kept, broken, ignored } = I.stakes(m);
    return `<div class="reply-head"><h3>Your reply</h3><span>No reply before the show &nbsp; ${effects(ignored)}</span></div>
    <div class="replies">${I.optionsFor(m)
      .map((o) => {
        const later = o.commitment
          ? `<small>Due Week ${I.deadline(o.commitment, week)} &nbsp; / &nbsp; Kept ${effects(kept)} &nbsp; / &nbsp; Broken ${effects(broken)}</small>`
          : "";
        return `<button type="button" data-reply="${e(o.id)}" ${o.commitment ? "data-pad-primary" : ""}>
         <span>${e(o.label)}${later}</span><strong>${effects(o)}</strong>
      </button>`;
      })
      .join("")}</div>`;
  }
  const note = (r) => `<div class="mail-note"><span>Week ${e(r.week)}</span><div>${e(r.text)}</div></div>`;
  function letter(m, w) {
    const id = m.uid || (w && identity(w));
    const art = T.fullBody(id);
    const c = m.commitment;
    const current = c?.status === "pending";
    const active = current || m.status === "open";
    const traits = w && R.traits(w);
    const trait = traits && Object.keys(traits).sort((a, b) => traits[b] - traits[a])[0];
    const condition =
      w && active
        ? `<div class="mail-stats"><span>Morale <b>${e(w.morale ?? 60)}</b></span>
        <span>Energy <b>${100 - (w.fatigue ?? 0)}</b></span><span>${trait[0].toUpperCase() + trait.slice(1)} <b>${traits[trait]}</b></span></div>`
        : "";
    const promise = c
      ? `<div class="pledge" data-commitment="${e(c.status)}">
      ${
        current
          ? e(I.pendingCommitments().find((p) => p.id === m.id)?.text)
          : "Promise " + e(c.status) + " in Week " + e(c.resolvedWeek) + "."
      }</div>`
      : "";
    return `<article class="panel msg" data-id="${e(m.id)}" data-status="${e(m.status)}">
      <div class="mail-hero ${art ? "has-art" : ""}">
        ${art ? `<img class="figure" alt="" src="${e(art)}">` : ""}
        <div class="mail-intro">
          <div class="eyebrow">${channel[m.type]} &nbsp; / &nbsp; After Week ${e(m.week)}</div>
          <h2>${e(m.subject)}</h2>
          <div class="byline">${!art ? portrait(m, id) : ""}<b>${e(m.from)}</b>${statusLabel(m)}</div>
          <p>${e(m.body)}</p>
          ${condition}
        </div>
      </div>
      <div class="mail-body">
        ${(m.evidence || []).map(note).join("")}
        ${m.status === "open" ? replyPanel(m) : ""}
        ${promise}
        ${m.record?.length ? `<div class="mail-record">${m.record.map(note).join("")}</div>` : ""}
        <div class="mail-links">
          ${w ? `<a href="locker_room.html#backstage/${e(encodeURIComponent(id))}">Meet ${e(w.ringName || w.name)} →</a>` : ""}
          ${m.type === "plan" ? '<a href="finances.html">Review finances →</a>' : ""}
          ${m.type === "title" ? '<a href="locker_room.html">Title contenders →</a>' : ""}
          ${current ? '<a href="booking_board_v2.html">Check tonight’s card →</a>' : ""}
        </div>
      </div>
    </article>`;
  }

  function render(target) {
    const roster = R.load();
    const messages = I.read();
    const query = $("find").value.trim().toLowerCase();
    const matches = messages.filter(
      (m) => !query || [m.from, m.subject, m.body, m.about].join(" ").toLowerCase().includes(query),
    );
    const group = (key) => matches.filter((m) => key === "all" || status(m) === key);
    const order = (m) => (m.status === "open" ? 0 : status(m) === "pending" ? 1 : 2);
    const list = group(filter).sort((a, b) => order(a) - order(b) || b.week - a.week);
    const current = list.find((m) => fragment(m.id) === (target ?? location.hash)) || list[0];
    selected = current?.id;
    $("filters").innerHTML = Object.entries(tags)
      .map(
        ([key, label]) =>
          `<button data-filter="${key}" aria-pressed="${key === filter}">${label} <b>${group(key).length}</b></button>`,
      )
      .join("");
    $("messages").innerHTML =
      list
        .map(
          (m) => `<button data-thread="${e(m.id)}" aria-current="${current === m}">
      ${portrait(m, m.uid || person(m, roster)?.id)}
      <span class="thread-copy"><span><b>${e(m.from)}</b><small>W${e(m.week)}</small></span>
        <span>${e(m.subject)}</span>${statusLabel(m)}
      </span>
    </button>`,
        )
        .join("") || '<p class="quiet">No messages here.</p>';
    $("detail").innerHTML = current
      ? letter(current, person(current, roster))
      : `<div class="panel mail-empty"><div class="eyebrow">Week ${week}</div>
       <h2>${messages.length ? "No matches" : "All quiet backstage"}</h2>
       ${
         messages.length
           ? '<button class="button secondary" id="reset">Clear filters</button>'
           : '<p>Give an ambitious wrestler a chance to steal the show. A big win on the undercard could have them asking for the main event.</p><a class="button primary" href="booking_board_v2.html">Book the show →</a>'
       }</div>`;
    const nav = document.querySelector('.rm-nav a[href="inbox.html"]');
    const count = messages.filter((m) => m.status === "open").length;
    if (nav) nav.textContent = count ? "Inbox (" + count + ")" : "Inbox";
    if (current && fragment(current.id) !== location.hash)
      history.replaceState(null, "", fragment(current.id));
    const container = $("messages");
    const item = container.querySelector('[aria-current="true"]');
    if (item) {
      const bounds = container.getBoundingClientRect(),
        row = item.getBoundingClientRect();
      if (row.top < bounds.top) container.scrollTop += row.top - bounds.top;
      else if (row.bottom > bounds.bottom) container.scrollTop += row.bottom - bounds.bottom;
    }
  }
  function reset() {
    filter = "all";
    $("find").value = "";
  }
  $("find").oninput = () => render();
  $("filters").onclick = (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    filter = button.dataset.filter;
    render();
    document.querySelector('[data-filter][aria-pressed="true"]').focus({ preventScroll: true });
  };
  $("messages").onclick = (event) => {
    const button = event.target.closest("[data-thread]");
    if (!button) return;
    $("inboxStatus").textContent = "";
    render(fragment(button.dataset.thread));
    $("detail").focus({ preventScroll: true });
    if (matchMedia("(max-width: 820px)").matches) $("detail").scrollIntoView({ block: "start" });
  };
  $("detail").onclick = (event) => {
    if (event.target.id === "reset") {
      reset();
      render();
      $("find").focus();
      return;
    }
    const button = event.target.closest("[data-reply]");
    if (!button) return;
    try {
      const done = I.answer(selected, button.dataset.reply);
      reset();
      render(fragment(done.id));
      $("inboxStatus").textContent =
        "Reply saved for " +
        done.from +
        ". " +
        (done.commitment ? "Promise due in Week " + done.commitment.byWeek + "." : "");
      $("detail").focus({ preventScroll: true });
      if (matchMedia("(max-width: 820px)").matches) $("detail").scrollIntoView({ block: "start" });
    } catch (error) {
      $("inboxStatus").textContent = error.message;
    }
  };
  window.addEventListener("hashchange", () => {
    reset();
    render();
  });
  render();
})();
