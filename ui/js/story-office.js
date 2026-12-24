(() => {
  const S = RingmasterState,
    Stories = RingmasterStories,
    T = RingmasterTalent,
    e = S.escapeHtml,
    $ = (id) => document.getElementById(id);
  if (!S.hasCampaign() || S.liveShow()) {
    $("newForm").hidden = true;
    document.querySelector(".office-layout").innerHTML = S.liveShow()
      ? '<a href="post_show_report_v2.html">Resume the live show →</a>'
      : '<a href="main_menu.html">Start or load a career →</a>';
    return;
  }

  const week = S.getWeek(),
    roster = RingmasterRoster.load(),
    signed = roster.filter((w) => T.idOf(w) && w.contract.weeksLeft > 0),
    titles = S.getTitles(),
    singles = titles.filter((t) => t.type === "Singles" && !["Retired", "Inactive"].includes(t.status)),
    label = RingmasterLocker.face,
    titleName = (s) => titles.find((t) => t.id === s.linkedTitleId)?.name || s.linkedTitleName || "",
    finished = (s) => s.status === "Finished",
    cast = (s) => Stories.cast(s, roster),
    weeks = (n) => `${n} week${n === 1 ? "" : "s"}`,
    booked = (s) => S.getBookingCard().filter((seg) => seg.storylineId === s.id);
  let stories = S.getStories(),
    selected,
    editing;

  $("context").textContent =
    `Week ${week}  /  ${S.getCareerMode() === "gm" ? "General Manager" : "Promoter"}  /  ${S.getBrandProfile()?.brand_name || "Ringmaster"}`;
  function showAt(target) {
    const date = RingmasterCalendar.dateFor(target);
    return S.scheduledShow(date)?.name || date.event || (date.finale ? "Season finale" : date.type);
  }

  function portrait(w) {
    return w && T.idOf(w)
      ? `<span aria-hidden="true" class="portrait" style="${e(T.portraitStyle(T.idOf(w)))}"></span>`
      : '<span class="portrait" aria-hidden="true">?</span>';
  }

  function storyButton(s) {
    const rivals = cast(s);
    return `<button class="story-pick" data-story="${e(s.id)}" aria-pressed="${s === selected}">
      <span class="pick-top"><span>${portrait(rivals[0])}${portrait(rivals[1])}</span>
        <span class="overline">${e(s.status)} · ${S.clamp(s.heat)} heat</span>
      </span>
      <b>${e(s.name)}</b>
      <span>${e(rivals.length === 2 ? rivals.map(label).join(" vs. ") : s.participants)}</span>
    </button>`;
  }

  function browse() {
    const q = $("search").value.toLowerCase().trim(),
      filter = $("filter").value;
    const shown = stories.filter(
      (s) =>
        (filter === "all" || finished(s) === (filter === "finished")) &&
        (!q ||
          [s.name, s.participants, titleName(s), ...cast(s).map(label)].join(" ").toLowerCase().includes(q)),
    );
    if (!shown.includes(selected)) selected = shown[0];
    $("count").textContent = `${shown.length} of ${stories.length}`;
    $("stories").innerHTML = shown.map(storyButton).join("") || "<p>No rivalries found.</p>";
    render();
  }

  function openStory(id) {
    selected = stories.find((s) => s.id === id);
    $("filter").value = (selected ? finished(selected) : stories.length && stories.every(finished))
      ? "finished"
      : "active";
    $("search").value = "";
    browse();
    scrollToSelected();
  }

  function scrollToSelected() {
    $("stories")
      .querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function select(s) {
    history.replaceState(null, "", "#" + encodeURIComponent(s.id));
    selected = s;
    for (const btn of $("stories").children) btn.setAttribute("aria-pressed", btn.dataset.story === s.id);
    scrollToSelected();
    render();
  }

  function rivalFigure(w, side) {
    const image = w && T.fullBody(T.idOf(w));
    return `<div class="rival-art ${side}">${image ? `<img src="${e(image)}" alt="">` : portrait(w)}</div>`;
  }

  function poster(s) {
    const rivals = cast(s),
      title = titleName(s);
    return `<div class="poster">
      ${rivalFigure(rivals[0], "left")}${rivalFigure(rivals[1], "right")}
      <div class="billing">
        <div class="overline">${e(s.status)} · ${weeks(Number(s.weeksActive) || 0)}</div>
        <h2>${e(s.name)}</h2>
        <div>${e(title || s.type || "Personal grudge")}</div>
      </div>
      ${
        rivals.length === 2
          ? `<div class="faceoff"><b>${e(label(rivals[0]))}</b><strong>VS</strong><b>${e(label(rivals[1]))}</b></div>`
          : `<b class="missing-cast">${e(s.participants)}</b>`
      }
    </div>`;
  }

  function meter(name, value) {
    return `<div class="measure">
      <div class="overline">${name} <b>${S.clamp(value)}</b></div>
      <div class="track"><div style="width:${S.clamp(value)}%"></div></div>
    </div>`;
  }

  function score(s) {
    const target = Number(s.payoffWeek),
      left = target - week;
    const when = finished(s)
      ? s.finishedWeek
        ? "Ended week " + s.finishedWeek
        : ""
      : left < 0
        ? "Overdue"
        : !left
          ? "Tonight"
          : "In " + weeks(left);
    return `<div class="score">
      ${meter("Heat", s.heat)}${meter("Clarity", s.clarity)}
      <div class="payoff">
        <div class="overline">Payoff${target ? " · Week " + target : ""}</div>
        <b>${target ? e([when, showAt(target)].filter(Boolean).join(" · ")) : "Unscheduled"}</b>
      </div>
      ${finished(s) ? "" : '<button id="editStory" class="secondary">Edit plan</button>'}
    </div>`;
  }

  // Ask the same chapter rules as the booking board about a possible segment.
  // The board still checks this chapter against the other segments on the card.
  function chapterIdea(s, choice, onCard) {
    const rivals = cast(s),
      kind = choice.id;
    const sample = {
      participants: rivals.map((w) => w.name).join(" vs. "),
      storyBeat: kind,
      type: ["payoff", "pursuit"].includes(kind) ? "Match" : "Angle",
      goal: kind === "payoff" ? "end" : "",
      titleMatch: kind === "pursuit",
      titleId: s.linkedTitleId,
    };
    const unavailable = rivals
      .map(RingmasterRoster.status)
      .find((status) => (sample.type === "Match" ? !status.canWrestle : !status.canAppear));
    const titleIssue =
      kind === "pursuit" &&
      (singles.some((t) => t.id === s.linkedTitleId)
        ? RingmasterLocker.problems([sample], roster)[0]
        : "Edit the plan to link a singles championship.");
    const blocker = unavailable?.reason || titleIssue || Stories.problem(sample, s, roster);
    return `<div class="${blocker ? "pending" : ""}">
      <b>${e(choice.label)}${onCard?.storyBeat === kind ? " · Booked" : ""}</b>
      <p>${e(blocker || choice.hint)}</p>
    </div>`;
  }

  function next(s) {
    const choices = Stories.choices(s, roster),
      onCard = booked(s).find((seg) => seg.storyBeat);
    const heading = onCard ? "On the card" : "Next chapter";
    const url = "booking_board_v2.html?story=" + encodeURIComponent(s.id);
    return `<section class="next panel">
      <header><h3>${heading}</h3>
        <a class="button primary" data-pad-primary id="bookStory" href="${e(url)}">${onCard ? "View booking" : "Book chapter"} →</a>
      </header>
      <div class="beat-list">${choices.map((choice) => chapterIdea(s, choice, onCard)).join("")}</div>
    </section>`;
  }

  function historyPanel(s) {
    const chapters = Array.isArray(s.chapters) ? s.chapters : [],
      notes = Array.isArray(s.notes) ? s.notes : [s.notes];
    return `<section class="history panel" id="storyHistory">
      <h3>Chapter history</h3>
      ${
        [...chapters]
          .reverse()
          .map((row) => {
            const d = Number(row.heatDelta) || 0;
            return `<article>
          <div class="overline">Week ${e(row.week)}</div>
          <div><b>${e(row.label || row.kind)}</b><p>${e(row.text)}</p></div>
          <b class="${d < 0 ? "down" : "up"}">${d > 0 ? "+" : ""}${d} heat</b>
        </article>`;
          })
          .join("") || "<p>No chapters recorded yet.</p>"
      }
      ${
        notes.filter(Boolean).length
          ? `<details ${chapters.length ? "" : "open"}><summary>Story notes</summary>
        ${notes
          .filter(Boolean)
          .map((n) => `<p>${e(n)}</p>`)
          .join("")}</details>`
          : ""
      }
    </section>`;
  }

  function render() {
    if (!selected) {
      $("detail").innerHTML =
        '<div class="panel empty"><h2>No rivalries to show</h2><p>Try another filter or start a new rivalry.</p></div>';
      return;
    }
    const s = selected;
    $("detail").innerHTML = `<section class="matchup panel">${poster(s)}${score(s)}</section>
      ${finished(s) ? "" : next(s)}${historyPanel(s)}`;
    if (!finished(s)) $("editStory").onclick = () => edit(s);
  }

  function preview() {
    for (const side of ["A", "B"]) {
      const worker = roster.find((w) => T.idOf(w) === $("rival" + side).value);
      $("portrait" + side).innerHTML = portrait(worker);
    }
    const target = $("payoffWeek").valueAsNumber;
    $("targetShow").textContent = $("payoffWeek").validity.valid
      ? `${showAt(target)} · ${target === week ? "Tonight" : "In " + weeks(target - week)}`
      : `Choose week ${week} to ${week + 52}.`;
  }

  function edit(s) {
    editing = s;
    const pair = s ? cast(s) : signed;
    $("formTitle").textContent = s ? "Edit rivalry" : "New rivalry";
    $("addUpdate").textContent = s ? "Save changes" : "Create rivalry";
    $("name").value = s?.name || "";
    for (const [i, id] of ["rivalA", "rivalB"].entries()) {
      const w = pair[i];
      $(id).disabled = !!s;
      $(id).replaceChildren(
        ...(s
          ? [new Option(w ? label(w) : "Off roster", T.idOf(w))]
          : signed.map((rival) => new Option(label(rival), T.idOf(rival)))),
      );
      $(id).value = T.idOf(w);
    }
    const title = $("linkedTitle");
    title.replaceChildren(
      new Option("No title", ""),
      ...singles.map((t) => new Option(`${t.name} · ${t.champion || "Vacant"}`, t.id)),
    );
    if (s?.linkedTitleId && !singles.some((t) => t.id === s.linkedTitleId))
      title.add(new Option(s.linkedTitleName || "Unavailable title", s.linkedTitleId));
    title.value = s?.linkedTitleId || "";
    Object.assign($("payoffWeek"), {
      min: week,
      max: week + 52,
      value: s?.payoffWeek || week + 3,
    });
    $("castHelp").textContent = s
      ? "The original rivals and their history stay together. Book chapters to build heat and clarity."
      : "Choose two signed rivals. Once saved, the pair stays together through the payoff.";
    $("addUpdate").disabled = !s && signed.length < 2;
    $("formError").textContent = $("addUpdate").disabled
      ? "Sign at least two wrestlers to start a rivalry."
      : "";
    preview();
    $("editor").showModal();
  }

  function save() {
    const name = $("name").value.trim(),
      payoffWeek = $("payoffWeek").valueAsNumber,
      linkedTitleId = $("linkedTitle").value,
      title = singles.find((t) => t.id === linkedTitleId);
    if (!name) throw Error("Give the rivalry a name.");
    if (stories.some((s) => s !== editing && s.name?.trim().toLowerCase() === name.toLowerCase()))
      throw Error("Another rivalry has that name.");
    const participantIds = [$("rivalA").value, $("rivalB").value],
      rivals = participantIds.map((id) => signed.find((w) => T.idOf(w) === id));
    if (!editing && (rivals.some((w) => !w) || rivals[0] === rivals[1]))
      throw Error("Choose two different signed wrestlers.");
    const plan = editing
      ? { ...editing }
      : {
          id: "story-" + (crypto.randomUUID?.() || crypto.getRandomValues(new Uint32Array(4)).join("-")),
          participantIds,
          participants: rivals.map((w) => w.name).join(" vs. "),
          status: "Building",
          heat: 20,
          clarity: 35,
          weeksActive: 0,
          notes: [],
          chapters: [],
        };
    const titleChanged = !editing || linkedTitleId !== (editing.linkedTitleId || "");
    if (titleChanged) {
      Object.assign(plan, {
        linkedTitleId,
        linkedTitleName: title?.name || "",
        type: title ? "Title Feud" : "Personal Grudge",
        payoff: title ? "Title Match" : "Grudge Match",
      });
    }
    Object.assign(plan, { name, payoffWeek });
    if (editing) {
      const card = S.getBookingCard();
      const affected = card.filter((s) => s.storylineId === editing.id);
      for (const segment of affected) {
        if (segment.storyBeat && (titleChanged || payoffWeek !== editing.payoffWeek)) {
          const problem = Stories.problem(segment, plan, roster);
          if (problem) throw Error("Change the booked chapter first. " + problem);
        }
      }
      if (name !== editing.name && affected.length)
        S.setBookingCard(card.map((s) => (s.storylineId === editing.id ? { ...s, storylineName: name } : s)));
    }
    const updated = editing ? stories.map((s) => (s === editing ? plan : s)) : [...stories, plan];
    S.writeJson(S.STORAGE_KEYS.storylines, updated);
    return plan.id;
  }

  $("storyForm").onsubmit = (event) => {
    event.preventDefault();
    try {
      const id = S.transaction(save);
      stories = S.getStories();
      $("editor").close();
      openStory(id);
      history.replaceState(null, "", "#" + encodeURIComponent(id));
      $("editStory").focus({ preventScroll: true });
    } catch (error) {
      $("formError").textContent = error.message;
    }
  };
  $("storyForm").oninput = (event) => {
    if (event.target.id !== "name") preview();
  };
  $("cancel").onclick = () => $("editor").close();
  $("newForm").onclick = () => edit(null);
  $("search").oninput = $("filter").onchange = browse;
  $("stories").onclick = (event) => {
    const button = event.target.closest("[data-story]");
    if (button) select(stories.find((s) => s.id === button.dataset.story));
  };
  const route = () =>
    openStory(
      new URLSearchParams(location.hash ? "story=" + location.hash.slice(1) : location.search).get("story"),
    );
  window.addEventListener("hashchange", route);
  route();
})();
