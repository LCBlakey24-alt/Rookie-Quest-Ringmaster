(() => {
  const S = RingmasterState,
    L = RingmasterLocker,
    e = S.escapeHtml,
    $ = (id) => document.getElementById(id);
  const gm = S.getCareerMode() === "gm";
  const titles = S.getTitles().filter((t) => !["Inactive", "Retired"].includes(t.status));
  const display = (w) => (w ? e(L.face(w)) : "Off roster");
  const dollars = (n) => "$" + n.toLocaleString("en-US");
  const option = (value, label, disabled = false) =>
    `<option value="${e(value)}" ${disabled ? "disabled" : ""}>${e(label)}</option>`;
  const portrait = (w) =>
    w
      ? `<span class="portrait" aria-hidden="true" style="${e(RingmasterTalent.portraitStyle(L.id(w)))}"></span>`
      : "";
  const pick = (uid, roster) => L.byId(roster, uid);
  const lookup = (name, roster) => L.byName(roster, name);
  const initials = (r) => [r.wins, r.losses, r.draws].join("–");
  const label = (r) => L.face(r.members[0]);
  const link = (uid) => "#backstage/" + encodeURIComponent(uid);
  const active = () => titles.find((t) => t.id === $("division").value);
  const fail = (error) => {
    $("notice").textContent = error.message;
    $("notice").scrollIntoView({ block: "nearest" });
  };
  $("division").replaceChildren(...titles.map((t) => new Option(t.name, t.id)));
  $("division").onchange = render;
  window.addEventListener("hashchange", render);
  function render() {
    const page = location.hash.slice(1).split("/")[0] || "rankings";
    for (const a of document.querySelectorAll(".office-top a")) {
      if (a.hash === "#" + page) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    $("officeTitle").innerHTML =
      page === "backstage"
        ? "Locker <span>room</span>"
        : page === "history"
          ? "Title <span>history</span>"
          : "Championship <span>rankings</span>";
    document.title = $("officeTitle").textContent + " · Ringmaster";
    $("notice").textContent = "";
    $("meta").textContent =
      `Week ${S.getWeek()}  /  ${gm ? "General Manager" : "Promoter"}  /  ${S.getBrandProfile()?.brand_name || "Ringmaster"}`;
    const t = active(),
      d = L.read(),
      roster = RingmasterRoster.load();
    $("strip").hidden = !t || page === "backstage" || !S.hasCampaign();
    if (!S.hasCampaign()) {
      $("content").innerHTML = '<p><a href="main_menu.html">Start or load a career to continue →</a></p>';
      return;
    }
    if (page === "backstage") return backstage(roster, d);
    query = "";
    urgent = false;
    if (!t) {
      $("content").innerHTML = '<p><a href="title_management.html">Create a championship →</a></p>';
      return;
    }
    const champion = lookup(t.champion, roster);
    const grade = Math.max(1, Commercial.grades.indexOf(t.quality) + 1);
    $("belt").src = "../assets/quality/belt-" + grade + ".webp";
    $("belt").alt = "Championship belt, level " + grade;
    $("beltMeta").textContent =
      `${t.division}  ·  Prestige ${t.prestige ?? 0}  ·  Belt ${grade}/10  ·  ${t.defences || 0} defences`;
    $("champ").innerHTML =
      `<div><div class="kicker">Reigning champion${L.tag(t) ? "s" : ""}</div><b>${L.vacant(t) ? "Vacant" : champion ? display(champion) : e(t.champion)}</b>
      <small>${t.interim ? "Interim · " + e(t.interim) : L.tag(t) ? e(S.holders(t, roster).join(" & ")) : champion ? e(RingmasterRoster.status(champion).label) : "Awaiting a title match"}</small></div>${portrait(champion)}`;
    if (page === "history") return history(t, d);
    rankings(t, roster, d);
  }
  function history(t, d) {
    const events = d.history.filter((r) => r.titleId === t.id);
    $("content").innerHTML = `<section class="panel muted-title"><h2>Championship history</h2>
      <p class="sub">${events.length} saved title matches · ${events.filter((r) => r.changed).length} changes of holder</p>
      ${
        events
          .map(
            (r) => `<div class="entry"><div class="kicker">Week ${e(r.week)} · ${e(r.titleName)}</div>
      <b>${
        r.changed
          ? e(r.afterChampion) +
            (r.beforeChampion === "Vacant" ? " won the vacant title" : " dethroned " + e(r.beforeChampion))
          : r.afterChampion === "Vacant"
            ? "Title remained vacant"
            : e(r.afterChampion) + " retained"
      }</b>
      ${r.participants ? `<small>${e(r.participants)}</small>` : ""}
      <small>${e(r.finish)} · Match ${e(r.score)}/100 · Prestige ${e(r.prestigeBefore)} → ${e(r.prestigeAfter)}</small></div>`,
          )
          .join("") || "<p>No title bouts on record. Book a championship match to start this history.</p>"
      }</section>`;
  }

  function rankings(t, roster, d) {
    const table = L.standings(t, roster, d),
      available = table.filter((r) => r.eligible);
    const tag = L.tag(t),
      mandatory = available.find((r) => r.claim);
    const bracket = d.brackets[L.beltKey(t)];
    const rowName = (r) => (tag ? r.name : label(r));
    const held = !L.vacant(t),
      holder = lookup(t.champion, roster);
    const unavailable = held && !tag && !L.available(holder);
    const kinds = [];
    if (bracket) kinds.push(["final", "Tournament final"]);
    else {
      if (!unavailable)
        kinds.push(["defence", t.interim ? "Unification" : held ? "Title defence" : "Crown a champion"]);
      if (unavailable && !t.interim) kinds.push(["interim", "Interim championship"]);
      if (!tag && !mandatory && !t.interim)
        kinds.push(["eliminator", "No. 1 contender match"], ["semi", "Four-person tournament"]);
    }
    const lines = table
      .slice(0, 10)
      .map(
        (r) => `<tr class="${r.rank === 1 ? "first" : ""}">
      <td class="gold">${r.rank}</td>
      <td><div class="nameplate">${portrait(r.members[0])}<div><a href="${link(L.id(r.members[0]))}">${e(rowName(r))}</a>
      <small class="${!r.eligible ? "warning" : r.claim ? "hi" : ""}">${e(!r.eligible ? r.reason : r.claim ? r.claim.reason : tag ? r.members.map(L.face).join(" & ") : r.members[0].role)}</small></div></div></td>
      <td>${initials(r.rec)}</td><td class="${r.rec.streak ? "hi" : ""}">${r.rec.streak ? r.rec.streak + "W" : "—"}</td>
      <td>${r.last ? "W" + e(r.last) : "—"}</td><td><b>${r.score}</b></td></tr>`,
      )
      .join("");
    const card = S.getBookingCard();
    const current = card.find((s) => s.titleMatch && s.titleId === t.id);
    $("content").innerHTML = `<div class="split">
      <section class="panel"><h2>Top 10 contenders</h2><p class="sub">${available.length} eligible · ${table.length - available.length} unavailable · Updated after each show</p>
      <div class="table-scroll"><table><thead><tr><th>#</th><th>${tag ? "Team" : "Wrestler"}</th><th>W–L–D</th><th>Run</th><th>Last shot</th><th>Points</th></tr></thead>
      <tbody>${lines}</tbody></table></div>
      <details><summary>How the rankings work</summary><p>Momentum counts for 70% of the base score and popularity for 30%. Each win over losses adds 3 points, capped at ±15. Each consecutive win adds 4, up to 12. Recent appearances for this belt cost 12, 8 or 4 points. A mandatory challenger has first priority.</p></details>
      <a href="title_management.html">Manage belts and prestige →</a></section>
      <aside class="panel aside"><div class="kicker">Week ${S.getWeek()} · Matchmaking</div>
      <h2>${bracket ? "Tournament final" : mandatory ? "Mandatory challenger" : "Book the next match"}</h2>
      ${mandatory ? `<div class="note"><b>${e(rowName(mandatory))}</b> · ${e(mandatory.claim.reason)}</div>` : ""}
      ${unavailable ? `<div class="warning">${e(t.champion)} cannot compete. ${t.interim ? "Wait for the champion to return." : "Crown an interim champion or book a qualifier."}</div>` : ""}
      <label>Stakes<select id="kind">${kinds.map(([k, l]) => option(k, l)).join("")}</select></label>
      <div id="picks" class="aside"></div>
      <div id="forecast" class="note" role="status"></div>
      <small>${current ? "Replaces " + e(current.name) + " on the current card." : "Adds the selected match to the booking board."}</small>
      <button class="primary" id="book">${current ? "Replace match" : "Add to card"} →</button>
      ${bracket ? '<button class="secondary" id="cancel">Cancel tournament</button>' : ""}
      <a href="booking_board_v2.html">Open booking board →</a></aside>
    </div>`;

    function preview() {
      const choice = [0, 1].map((i) => $("win" + i)?.value);
      return L.proposal(
        t,
        $("kind").value,
        [$("one")?.value, $("two")?.value],
        choice,
        $("protect")?.checked,
      );
    }
    function forecast() {
      try {
        const proposal = preview();
        const c = L.reactions(proposal.card, roster, d).find((x) => x.belt === t.id);
        $("forecast").textContent =
          c?.text ||
          (gm
            ? "Results are decided in the ring. Starting the broadcast locks this card."
            : "Your chosen finish will be saved on the card.");
        $("forecast").classList.toggle("warning", !!c);
        $("book").disabled = false;
      } catch (error) {
        $("forecast").textContent = error.message;
        $("book").disabled = true;
      }
    }
    function choices() {
      const kind = $("kind").value,
        pair = kind !== "defence" || !held;
      if (!kind) {
        $("book").disabled = true;
        $("kind").disabled = true;
        $("forecast").textContent = "The unification match will be available when the champion returns.";
        return;
      }
      const options = available.map((r) => option(r.uid, "#" + r.rank + " · " + rowName(r))).join("");
      const fixed = bracket || kind === "semi";
      $("picks").innerHTML =
        (fixed
          ? ""
          : `<label>${pair ? "First entrant" : "Challenger"}<select id="one">${options}</select></label>${pair ? `<label>Second entrant<select id="two">${options}</select></label>` : ""}`) +
        '<div id="lineup" class="aside"></div>' +
        (!gm && !tag && ["defence", "interim"].includes(kind)
          ? '<label><input type="checkbox" id="protect"> Protect the loser</label>'
          : "");
      if ($("two")) $("two").selectedIndex = 1;
      if (kind === "defence" && t.interim) {
        $("one").value = table.find((r) => r.name === t.interim)?.uid || "";
        $("one").disabled = true;
      } else if (kind === "defence" && mandatory) $("one").disabled = true;
      function lineup() {
        let bouts;
        if (bracket) bouts = [bracket.map((uid) => pick(uid, roster)?.name)];
        else if (kind === "semi")
          bouts = [
            [0, 3],
            [1, 2],
          ].map((ix) => ix.map((i) => available[i]?.name));
        else {
          const selected = (k) => available.find((r) => r.uid === $(k)?.value)?.name;
          bouts = [pair ? [selected("one"), selected("two")] : [t.champion, selected("one")]];
        }
        $("lineup").innerHTML =
          bouts
            .map(([a, b], i) =>
              a && b
                ? `<div><strong>${e(a)} <span class="gold">vs.</span> ${e(b)}</strong>
          ${gm ? "" : `<label>Planned winner<select id="win${i}">${option("a", a)}${option("b", b)}</select></label>`}</div>`
                : "",
            )
            .join("") +
          (kind === "semi"
            ? "<small>Two seeded semi-finals now. The winners meet on a later show for a guaranteed title shot.</small>"
            : "");
        forecast();
      }
      $("picks").onchange = (ev) =>
        ev.target.id.startsWith("win") || ev.target.id === "protect" ? forecast() : lineup();
      lineup();
    }
    $("kind").onchange = choices;
    choices();
    $("book").onclick = () => {
      try {
        const proposal = preview();
        S.setBookingCard(proposal.card);
        location.href = "booking_board_v2.html";
      } catch (error) {
        fail(error);
      }
    };
    if (bracket)
      $("cancel").onclick = () => {
        if (confirm("Cancel this tournament and clear both places in the final?")) {
          L.cancel(t);
          render();
        }
      };
  }

  // Keep search and the focus destination while the selected wrestler changes.
  // These choices belong to the current page only, never the career save.
  let query = "",
    urgent = false,
    focusAfterPick = "";
  function requests(roster) {
    const pending = new Map(RingmasterInbox.pendingCommitments().map((item) => [item.id, item.text]));
    const grouped = new Map();
    for (const m of RingmasterInbox.read()) {
      if (m.status !== "open" && !pending.has(m.id)) continue;
      // Legacy agent messages stored the original booking name. Never match a
      // new hire by name if the saved message identifies a different wrestler.
      const person = m.uid ? pick(m.uid, roster) : m.about && lookup(m.about, roster);
      if (!person) continue;
      if (!grouped.has(person)) grouped.set(person, []);
      grouped.get(person).push({ ...m, promise: pending.get(m.id) });
    }
    return grouped;
  }

  // What they come out to. One without a permanent ID keeps the automatic choice.
  const Soundtrack = window.RingmasterSoundtrack;
  let listening = null;
  function stopListening() {
    clearTimeout(listening?.timer);
    listening?.voice?.stop(0.2);
    listening = null;
  }
  const comesOut = (w, id) => ({ uid: id, name: w.name, look: RingsideArt.appearance(id, w.role) });
  function music(w, id) {
    if (id.startsWith("legacy:")) return "";
    const chosen = S.studio().themes?.[id] || "";
    const auto = Soundtrack.THEMES.find((t) => t.id === Soundtrack.styleTheme(comesOut(w, id)));
    return `<h3>Entrance music</h3>
      <div class="theme-row"><select id="theme" aria-label="Entrance music">
        ${option("", `Suits their style · ${auto.name}`)}
        ${Soundtrack.THEMES.map((t) => option(t.id, t.name)).join("")}
      </select><button class="secondary" id="playTheme">Listen</button></div>`.replace(
      `value="${chosen}"`,
      `value="${chosen}" selected`,
    );
  }

  function connections(w, roster, d) {
    const id = L.id(w);
    const linkTo = (x) => (x ? `<a href="${link(L.id(x))}">${display(x)}</a>` : "Off roster");
    const allies = roster.filter((x) => x !== w && w.faction && x.faction === w.faction);
    const teams = d.teams.filter((team) => team.members.includes(id));
    const bonds = roster
      .filter((x) => x !== w)
      .map((x) => ({ x, trust: d.relations[L.pair(id, L.id(x))] || 0 }))
      .filter(({ x, trust }) => trust || allies.includes(x))
      .sort((a, b) => Math.abs(b.trust) - Math.abs(a.trust));
    const rows = bonds.map(({ x, trust }) => {
      const bond = trust >= 25 ? "Friend" : trust <= -50 ? "Grudge" : trust < 0 ? "Rival" : "Rapport";
      const ally = allies.includes(x) ? "Ally" : "";
      const opinion = trust ? bond + " " + (trust > 0 ? "+" : "") + trust : "";
      return `<a class="bond" href="${link(L.id(x))}">${portrait(x)}<b>${display(x)}</b>
        <span class="${trust < 0 ? "warning" : "hi"}">${[ally, opinion].filter(Boolean).join(" · ")}</span></a>`;
    });
    const mentor = w.mentor && pick(w.mentor, roster);
    const students = roster.filter((x) => x.mentor === id);
    return `<h3>Relationships</h3>
      ${w.mentor ? `<p>Mentored by ${linkTo(mentor)}</p>` : ""}
      ${students.length ? `<p>Coaching ${students.map(linkTo).join(", ")}</p>` : ""}
      ${w.faction ? `<small>Faction · ${e(w.faction)}${allies.length ? "" : " · No other members"}</small>` : ""}
      ${rows.join("") || "<small>No friendships or rivalries recorded yet.</small>"}
      ${teams
        .map(
          (team) =>
            `<p class="tag-row">Tag team · <b>${e(team.name)}</b> with ${linkTo(
              pick(
                team.members.find((uid) => uid !== id),
                roster,
              ),
            )}</p>`,
        )
        .join("")}`;
  }

  function backstage(roster, d) {
    const week = S.getWeek();
    const mail = requests(roster);
    const rows = roster.map((x) => {
      const status = RingmasterRoster.status(x);
      const messages = mail.get(x) || [];
      const issues = [
        x.incident && "Backstage fight",
        x.exitRequest && x.exitRequest + " request",
        messages.some((m) => m.status === "open") && "Needs a reply",
        messages.some((m) => m.promise) && "Promise due",
        status.code !== "available" && status.label,
        x.morale < 40 && "Low morale",
        !gm && x.morale < 43 && L.traits(x).ego >= 75 && "Needs protection",
        x.contract.renewal?.week !== week && L.demand(x) && "Contract talks",
      ].filter(Boolean);
      return { x, status, messages, issues };
    });
    const attention = rows.filter((r) => r.issues.length);
    const current =
      rows.find(({ x }) => location.hash === link(L.id(x))) ||
      rows.find(({ x }) => x.incident || x.exitRequest) ||
      attention[0] ||
      rows[0];
    if (!current) {
      $("content").innerHTML = '<p><a href="scouting.html">Scout the free agents →</a></p>';
      return;
    }
    const { x: w, status, messages } = current;
    const id = L.id(w),
      p = L.traits(w),
      photo = RingmasterTalent.fullBody(id);
    const personality =
      w.personality ||
      (p.ego >= 75
        ? "Proud"
        : p.ambition >= 75
          ? "Ambitious"
          : p.loyalty >= 75
            ? "Loyal"
            : p.professionalism >= 75
              ? "Professional"
              : "Balanced");
    const stat = (name, n, warn = false) => `<div class="measure${warn ? " low" : ""}">
      <span>${name}</span><b>${e(n)}</b><meter aria-label="${name}" max="100" value="${e(n)}"></meter></div>`;
    const energy = S.clamp(100 - (w.fatigue || 0));
    const demand = w.contract.renewal?.week === week ? 0 : L.demand(w);
    const cash = S.getCampaignState().cash;
    const incident = w.incident && pick(w.incident.with, roster);
    const meeting = d.meetings[id] === week;
    const partners = roster.filter((x) => x !== w && RingmasterRoster.status(x).canAppear);
    const busy = new Set(roster.filter((r) => r !== w && r.mentor).map((r) => r.mentor));
    const free = (x) => x && x.popularity > w.popularity && !busy.has(L.id(x));
    const mentor = partners.find(free);
    const titlesHeld = titles.filter((t) => S.holders(t, roster).includes(w.name));
    const record = d.records[id];
    const goals = titles
      .filter((t) => !L.tag(t) && !titlesHeld.includes(t))
      .map((t) => {
        const row = L.standings(t, roster, d).find((r) => r.uid === id);
        const skips = d.skips[L.beltKey(t) + "/" + id] || 0;
        return { t, row, skips };
      })
      .filter((g) => g.row)
      .sort(
        (a, b) =>
          Number(!!b.row.claim) - Number(!!a.row.claim) ||
          b.skips - a.skips ||
          a.row.rank - b.row.rank ||
          b.t.prestige - a.t.prestige,
      );
    const goal = goals[0];
    const button = (action, title, disabled = false) =>
      `<button data-action="${action}" class="secondary" ${action === "listen" ? "data-pad-primary" : ""} ${meeting || disabled ? "disabled" : ""}>${e(title)}</button>`;
    const partnerLocked = !partners.length || !status.canAppear;
    const release = w.exitRequest && RingmasterFinance.releaseOffer(w.name);
    $("content").innerHTML = `<div class="people">
      <section class="panel directory" aria-label="Find a wrestler">
        <div class="row"><h2>Roster <span id="matchCount" aria-live="polite"></span></h2><a href="inbox.html">Inbox →</a></div>
        <input id="filter" type="search" aria-label="Find wrestler" placeholder="Name or issue">
        <button id="attention" class="secondary" aria-pressed="${urgent}">Needs attention <b>${attention.length}</b></button>
        <div class="list" id="people"></div>
      </section>
      <section class="panel dossier" id="profile" aria-labelledby="profileName">
        <div class="profile-head${photo ? " with-photo" : ""}">
          ${photo ? `<img src="${e(photo)}" alt="">` : portrait(w)}
          <div><div class="kicker">${e(personality)}${w.alignment ? " · " + e(w.alignment) : ""}</div>
            <h2 id="profileName" tabindex="-1">${display(w)}</h2>
            <small>${e(w.role)}</small>
            <b class="${status.code === "available" ? "hi" : "warning"}">${e(status.label)}</b>
            ${titlesHeld.length > 1 ? `<div class="kicker">${titlesHeld.length === 2 ? "Double champion" : titlesHeld.length + " championships"}</div>` : ""}
            ${titlesHeld.map((t) => `<small class="gold">★ ${e(t.name)}</small>`).join("")}
          </div>
        </div>
        <div class="profile-details">
          <button class="secondary" id="jumpToMeeting">Office meeting →</button>
          <div class="form-line"><span><b>${record ? initials(record) : "0–0–0"}</b> W–L–D</span>
            ${record?.streak ? `<span>Win streak <b>${record.streak}</b></span>` : ""}
            <span>Technique <b>${e(w.technique ?? 50)}</b></span></div>
          ${
            // What they are known for in the ring. Worked out from who they are; nothing is saved.
            ((moves) =>
              moves
                ? `<div class="form-line" id="ownMoves"><span title="${e(moves.signature.plain)}">Signature <b>${e(moves.signature.name)}</b></span>
            <span title="${e(moves.finisher.plain)}">Finisher <b>${e(moves.finisher.name)}</b></span></div>`
                : "")(
              // The style a show would give them, so the profile and the ring agree.
              L.id(w) &&
                window.RingsideAI?.repertoire(
                  L.id(w),
                  window.RingsideContext?.styleOf(w, L.id(w), new Map(S.studio().wrestlers.map((x) => [x.id, x]))),
                ),
            )
          }
          <div class="vitals">${stat("Morale", w.morale ?? 60, w.morale < 40)}${stat("Energy", energy, energy <= 40)}
            ${stat("Popularity", w.popularity ?? 0)}${stat("Momentum", w.momentum ?? 0)}</div>
          ${status.reason ? `<p class="warning">${e(status.reason)}</p>` : ""}
          ${messages
            .map(
              (
                m,
              ) => `<div class="request"><div class="kicker">Week ${e(m.week)} · ${m.promise ? "Promise" : "Needs a reply"}</div>
            <a href="inbox.html#${encodeURIComponent(m.id)}">${e(m.promise || m.subject || "Open message")} →</a>
            ${m.promise ? "" : `<small>${e(m.body)}</small>`}</div>`,
            )
            .join("")}
          ${
            goal
              ? `<div class="claim"><div class="kicker">Title ambition</div>
            <a id="goal" href="#rankings">#${goal.row.rank} · ${e(goal.t.name)} →</a>
            <small>${e(goal.row.claim?.reason || (goal.skips ? "Passed over once. Another missed shot makes this challenge mandatory." : goal.row.rank === 1 ? "First in line for a title shot" : "A winning streak will help their case."))}</small></div>`
              : ""
          }
          ${music(w, id)}
          <h3>Personality</h3>
          <div class="traits">${stat("Ambition", p.ambition)}${stat("Ego", p.ego)}${stat("Loyalty", p.loyalty)}${stat("Professionalism", p.professionalism)}</div>
          <small>${!gm && p.ego >= 75 ? "Below 43 morale, they refuse an unprotected singles loss." : "Ambition raises pay demands. Loyalty and professionalism soften the blow of a missed title shot."}</small>
          ${connections(w, roster, d)}
        </div>
      </section>
      <aside class="panel discussion" aria-label="Office meeting">
        <div class="row"><h2 id="meetingTitle" tabindex="-1">Office meeting</h2><span class="kicker">Week ${week}</span></div>
        <p class="meeting-limit${meeting ? " hi" : ""}"><b>${display(w)}</b> · ${meeting ? "Meeting complete. Return next week." : "One meeting per wrestler this week."}</p>
        <div class="terms">
          <div><small>Weekly wage</small><b>${dollars(w.contract.wage)}</b></div>
          <div><small>Weeks left</small><b class="${demand ? "warning" : ""}">${w.contract.weeksLeft}</b></div>
          <div><small>Cash</small><b>${dollars(cash)}</b></div>
        </div>
        ${
          w.incident
            ? `<div class="request"><div class="kicker">Week ${e(w.incident.week)} · Backstage fight</div>Discipline pending after a fight with ${display(incident)}.</div>
          ${button("discipline", "Mediate backstage fight")}`
            : ""
        }
        ${w.exitRequest ? `<p class="warning">${w.exitRequestWeek ? "Week " + e(w.exitRequestWeek) + " · " : ""}${e(w.exitRequest)} requested. Restore morale to 50 to keep them.</p>` : ""}
        ${button("listen", "Hear them out · improve morale")}
        ${w.contract.renewal?.week === week ? "<small>Contract renewed this week.</small>" :
          RingmasterRoster.renewalOffer(w).refuses ? "<small>Roster renewal needs at least 40 morale.</small>" :
          `<a class="compare-link" href="roster_momentum.html?compare=${encodeURIComponent(id)}">Compare contract offers →</a>`}
        ${
          demand
            ? `<div class="contract"><b>Wage request · ${dollars(demand)} a week</b>
          <small>Pay ${dollars(demand * 2)} now for 12 extra weeks and up to 15 morale.${cash < demand * 2 ? " You can’t cover the bonus." : ""}</small>
          ${button("deal", "Accept contract demand", cash < demand * 2)}</div>`
            : ""
        }
        ${
          release
            ? `<div class="exit">
          <small>${release.available ? `Release costs ${dollars(release.severance)} and 2 morale across the roster. Transfers bring in no fee.` : e(release.reason)}</small>
          ${button("release", "Grant release", !release.available)}${button("transfer", "Arrange transfer to top rival", !release.available)}</div>`
            : ""
        }
        <h3>Mentors &amp; partners</h3>
        <label>Partner or mentor · popularity<select id="partner" ${meeting || partnerLocked ? "disabled" : ""}>
          ${partners.map((x) => option(L.id(x), L.face(x) + " · " + x.popularity + (free(x) ? " · Can mentor" : ""))).join("")}
        </select></label>
        <small id="mentorHint"></small>
        ${button("mentor", "Assign mentor", partnerLocked)}
        ${w.mentor ? button("stop", "End mentorship") : ""}
        <h3>Teams &amp; factions</h3>
        <label>Team or faction name<input id="group" maxlength="36" placeholder="Enter a name" ${meeting || partnerLocked ? "disabled" : ""}></label>
        <div class="buttons">${button("team", "Form tag team", partnerLocked)}${button("faction", "Join faction", partnerLocked)}${w.faction ? button("leave", "Leave faction") : ""}</div>
        <small>Use an existing faction name to add allies. A missed title shot costs each ally 1 morale.</small>
      </aside>
    </div><section class="panel muted-title"><h2>Backstage journal</h2>${
      d.news
        .slice(0, 12)
        .map((n) => `<div class="entry"><b class="gold">Week ${e(n.week)}</b> · ${e(n.text)}</div>`)
        .join("") || "<p>Meet the roster or run a show to begin the journal.</p>"
    }</section>`;
    if (goal)
      $("goal").onclick = () => {
        $("division").value = goal.t.id;
      };
    $("jumpToMeeting").onclick = () => {
      $("meetingTitle").focus({ preventScroll: true });
      $("meetingTitle").scrollIntoView({ block: "start" });
    };
    if (mentor) $("partner").value = L.id(mentor);
    function partnerChange() {
      const choice = pick($("partner").value, partners);
      const canCoach = !partnerLocked && !!free(choice);
      $("mentorHint").textContent = partnerLocked
        ? "Two signed wrestlers are needed."
        : canCoach
          ? "Each show adds 1 technique and costs the mentor 2 energy."
          : mentor
            ? "Select a more popular partner marked “Can mentor”."
            : "No more popular mentor is free to coach.";
      document.querySelector('[data-action="mentor"]').disabled = meeting || !canCoach;
    }
    $("partner").onchange = partnerChange;
    partnerChange();
    function list() {
      const term = query.trim().toLowerCase();
      const matches = (urgent ? attention : rows).filter(({ x, issues, messages, status }) =>
        [
          x.name,
          L.face(x),
          x.role,
          x.personality,
          x.faction,
          status.label,
          ...issues,
          ...messages.map((m) => m.subject),
        ]
          .join(" ")
          .toLowerCase()
          .includes(term),
      );
      $("matchCount").textContent =
        matches.length === roster.length ? roster.length : matches.length + " of " + roster.length;
      $("people").innerHTML =
        matches
          .map(
            ({ x, issues }) =>
              `<button class="person" data-uid="${e(L.id(x))}" aria-pressed="${x === w}">
          ${portrait(x)}<span>${display(x)}
          <small>${issues.length ? `<span class="warning">${e(issues[0])}${issues.length > 1 ? " · " + (issues.length - 1) + " more" : ""}</span>` : `Morale ${e(x.morale ?? 60)} · Energy ${S.clamp(100 - (x.fatigue || 0))}`}</small></span>
        </button>`,
          )
          .join("") || '<p class="sub">No wrestlers match. Try another name or turn off the filter.</p>';
    }
    $("filter").value = query;
    $("filter").oninput = () => {
      query = $("filter").value;
      list();
    };
    $("filter").onkeydown = (event) => {
      if (event.key !== "ArrowDown" || event.isComposing) return;
      event.preventDefault();
      ($("people").querySelector("button") || $("attention")).focus();
    };
    $("attention").onclick = () => {
      urgent = !urgent;
      $("attention").setAttribute("aria-pressed", urgent);
      list();
    };
    list();
    const selectedRow = () => $("people").querySelector('[aria-pressed="true"]');
    const selected = selectedRow();
    if (selected)
      $("people").scrollTop = selected.offsetTop - ($("people").clientHeight - selected.offsetHeight) / 2;
    function focusSelection() {
      const profile = focusAfterPick === "profile" || matchMedia("(max-width: 720px)").matches;
      const target = profile ? $("profileName") : selectedRow();
      target?.focus({ preventScroll: true });
      (profile ? $("profile") : target)?.scrollIntoView({ block: profile ? "start" : "nearest" });
      focusAfterPick = "";
    }
    if (focusAfterPick) focusSelection();
    if ($("theme")) {
      // A new choice stops the last one, and a listen ends by itself.
      const sample = $("playTheme");
      const quiet = () => {
        stopListening();
        sample.textContent = "Listen";
      };
      $("theme").onchange = () => {
        quiet();
        try {
          S.setTheme(id, $("theme").value);
          $("notice").textContent = `${w.name}’s entrance music is saved.`;
        } catch (error) {
          fail(error);
          $("theme").value = S.studio().themes?.[id] || "";
        }
      };
      sample.onclick = async () => {
        if (listening) return quiet();
        const theme = $("theme").value || Soundtrack.themeFor(comesOut(w, id));
        const mine = (listening = {});
        sample.textContent = "Stop";
        await Soundtrack.load(theme);
        if (listening !== mine) return;
        mine.voice = Soundtrack.start(theme, { gain: 0.8, last: 15 });
        if (!mine.voice) {
          quiet();
          $("notice").textContent = "Turn on sound in the main menu’s settings to listen.";
        } else mine.timer = setTimeout(quiet, 15000);
      };
    }
    $("profile").onclick = (event) => {
      if (event.target.closest('a[href^="#backstage/"]')) focusAfterPick = "profile";
    };
    $("people").onclick = (ev) => {
      const btn = ev.target.closest("[data-uid]");
      if (!btn) return;
      const next = link(btn.dataset.uid);
      if (location.hash === next) return focusSelection();
      focusAfterPick = "row";
      location.hash = next;
    };
    for (const btn of document.querySelectorAll("[data-action]"))
      btn.onclick = () => {
        try {
          const action = btn.dataset.action;
          if (action === "release" || action === "transfer") {
            const offer = RingmasterFinance.releaseOffer(w.name);
            if (!offer.available) throw Error(offer.reason);
            if (
              !confirm(
                action === "transfer"
                  ? "Transfer " + w.name + " to the strongest rival for no fee?"
                  : "Release " +
                      w.name +
                      " for " +
                      dollars(offer.severance) +
                      " and cost the roster 2 morale?",
              )
            )
              return;
          }
          const note = L.meeting(id, action, $("partner").value, $("group").value);
          // Resolving the first urgent case can change the default selection.
          // Keep this wrestler in view unless they actually left the roster.
          const departed = action === "transfer" || action === "release";
          window.history.replaceState(null, "", departed ? "#backstage" : link(id));
          render();
          $("notice").textContent = note;
          $("notice").focus({ preventScroll: true });
          $("notice").scrollIntoView({ block: "nearest" });
        } catch (error) {
          fail(error);
        }
      };
  }
  render();
})();
