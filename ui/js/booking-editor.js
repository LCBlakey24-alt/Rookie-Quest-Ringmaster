// One set of controls for new segments and edits. Neither a picker selection
// nor a cancelled edit should change the autosaved card.
function bookingEditor({ getCard, titles, stories, render }) {
  const $ = (id) => document.getElementById(id);
  const S = window.RingmasterState,
    sim = window.RingmasterSim,
    R = window.RingmasterRoster;
  const e = S.escapeHtml,
    gm = Promotion.isGM();
  const fields = $("segmentFields"),
    dialog = $("editSlot"),
    picker = $("lineup");
  const key = (name) => String(name).trim().toLowerCase();
  const designs = new Map(S.studio().wrestlers.map((d) => [d.id, d]));
  const roster = R.load().map((w) => {
    const uid = RingmasterTalent.idOf(w);
    const look = {
      ...(designs.get(uid) || RingsideArt.appearance(uid, w.role)),
      style: RingsideContext.styleOf(w, uid, designs),
    };
    return { w, uid, look, status: R.status(w), name: key(w.name) };
  });
  const byName = new Map(roster.map((person) => [person.name, person]));
  const words = (s) => sim.splitParticipants(s.participants).map(key);
  const initials = (n) =>
    n
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0])
      .join("");
  const portraits = new Map();
  function face(person) {
    if (!portraits.has(person.name)) {
      const css = RingmasterTalent.portraitStyle(person.uid);
      portraits.set(
        person.name,
        '<span class="book-face" aria-hidden="true" style="' +
          e(css) +
          '">' +
          (css ? "" : e(initials(person.w.name))) +
          "</span>",
      );
    }
    return portraits.get(person.name);
  }
  // Tournament, registered team and special title matches have linked rules.
  // Keep those entries under Rankings and keep an intel reaction intact.
  const managed = (s) => s.qualifier || s.teamIds || s.interim || s.intelReaction;
  function editButton(s, i) {
    if (managed(s))
      return s.intelReaction ? "" : '<a class="ranking-link" href="locker_room.html">Rankings</a>';
    return (
      '<button class="secondary edit-slot" aria-label="Edit segment ' +
      (i + 1) +
      '" data-edit="' +
      i +
      '">Edit</button>'
    );
  }
  function intro(s, i, start) {
    const effort = sim.effortFor(s);
    const card = getCard();
    const lastMatch = s.type === "Match" && !card.slice(i+1).some(x => x.type === "Match");
    const position = lastMatch ? "Main event" : i === card.length - 1 ? "Closing segment" : i === 0 ? "Opener" : "Segment " + (i+1);
    const clock = Math.floor(start / 60) + ":" + String(Math.floor(start % 60)).padStart(2, "0");
    const lineup = words(s)
      .map((n) => byName.get(n))
      .filter(Boolean)
      .slice(0, 4);
    return (
      '<div class="slot-heading"><div><small>' +
      e(clock) +
      " &nbsp; / &nbsp; " +
      position +
      (effort.score ? " &nbsp; · &nbsp; " + e(effort.label) : "") +
      '</small><div class="seg-title">' +
      e(!lastMatch && s.type === "Match" && s.name === "Main Event" ? s.matchType : s.name) +
      "</div></div>" +
      '<div class="slot-cast">' +
      lineup.map(face).join("") +
      "</div></div>"
    );
  }
  function updateWorkload() {
    const used = new Set(
      getCard()
        .filter((s) => s.type === "Match")
        .flatMap(words),
    );
    const fit = roster.filter((p) => p.status.canWrestle);
    const free = fit.filter((p) => !used.has(p.name)).length;
    $("workload").textContent = free + " of " + fit.length + " fit wrestlers available for a first match";
    checkChapter();
  }

  let slot = -1,
    draft;
  for (const [value, option] of Object.entries(sim.EFFORT))
    $("effort").add(new Option(option.label, value));
  const read = () =>
    Object.fromEntries([...fields.querySelectorAll("input,select")].map((el) => [el.id, el.value]));
  const chapter = $("storyBeat");
  const activeStory = (id) => stories.find((s) => s.id === id && s.status !== "Finished");
  const storyTools = window.RingmasterStories;
  const workers = roster.map((person) => person.w);
  let linked, cast = [], options = [];

  function storyBadge(s) {
    if (!s.storylineId) return "";
    const story = activeStory(s.storylineId);
    const badge = `<span class="pill storypill">${e(s.storylineName || story?.name || "Storyline")}</span>`;
    if (!story || !s.storyBeat) return badge;
    const choice = storyTools.choices(story, workers).find((c) => c.id === s.storyBeat);
    return badge + `<span class="pill chapter-pill" data-story-beat="${e(s.storyBeat)}">${e(choice?.label || "Review chapter")}</span>`;
  }

  // Switching stories drops the old chapter. A saved choice is restored only
  // after its options exist, including when we return to a half-written draft.
  function linkStory(beat = "") {
    linked = activeStory($("storylineSelect").value);
    $("chapterPlan").hidden = !linked;
    chapter.replaceChildren(new Option("No chapter", ""));
    if (!linked) return;
    options = storyTools.choices(linked, workers);
    for (const { label, id } of options) chapter.add(new Option(label, id));
    if (beat && !options.some((c) => c.id === beat))
      chapter.add(new Option("Unavailable chapter", beat));
    chapter.value = beat;
    cast = storyTools.cast(linked, workers).filter(Boolean);
    $("chapterFaces").innerHTML = cast.map((w) => byName.get(key(w.name))).filter(Boolean).map(face).join("");
    $("chapterNames").textContent = cast.length === 2
      ? cast.map((w) => w.ringName || w.name).join(" · ")
      : "Check the cast in Storylines";
    $("useStoryCast").hidden = cast.length !== 2;
  }

  function checkChapter() {
    const selected = linked && chapter.value;
    const choice = options.find((c) => c.id === selected);
    const title = selected === "pursuit" && titles.find((t) => t.id === linked.linkedTitleId);
    $("chapterContext").textContent = selected === "pursuit"
      ? title?.name || "No title linked"
      : linked ? [`Heat ${linked.heat}`, `Clarity ${linked.clarity}`, linked.payoffWeek && `Target week ${linked.payoffWeek}`].filter(Boolean).join(" · ") : "";
    $("chapterHint").textContent = choice?.hint || "Leave the chapter blank for a regular story segment.";
    const duplicate = selected && getCard().findIndex(
      (s, i) => i !== slot && s.storylineId === linked.id && s.storyBeat,
    );
    const error = !selected ? "" : duplicate >= 0
      ? `Segment ${duplicate + 1} already has this story’s chapter. Select “No chapter” to add another scene.`
      : storyTools.problem(buildEntry(), linked, workers);
    if ($("chapterProblem").textContent !== error) $("chapterProblem").textContent = error;
    chapter.setAttribute("aria-invalid", Boolean(error));
    $("addSegment").disabled = Boolean(error);
    return !error;
  }

  // A story link starts as an angle. When it becomes a match, give the
  // broadcast graphics two opposing sides instead of one list of speakers.
  $("type").addEventListener("change", () => {
    if (!linked || cast.length !== 2) return;
    const match = $("type").value === "Match";
    const names = cast.map((w) => w.name);
    if ($("participants").value === names.join(match ? ", " : " vs. "))
      $("participants").value = names.join(match ? " vs. " : ", ");
  });
  $("useStoryCast").onclick = () => {
    const match = $("type").value === "Match";
    $("participants").value = cast.map((w) => w.name).join(match ? " vs. " : ", ");
    if (!cast.some((w) => key(w.name) === key($("winner").value)))
      $("winner").value = match && !gm ? cast[0].name : "";
    refresh();
  };

  function openStoryLink() {
    const url = new URL(location.href);
    const id = url.searchParams.get("story");
    if (!id || !S.hasCampaign() || S.liveShow()) return;
    // This is an editor shortcut, not a persisted booking. Reloading after a
    // dismissal or application should take the player back to their board.
    url.searchParams.delete("story");
    history.replaceState(history.state, "", url);
    const story = activeStory(id);
    if (!story) {
      $("warnings").insertAdjacentHTML("afterbegin", '<div class="warn">That storyline is no longer active.</div>');
      return;
    }
    const card = getCard();
    const editable = (s) => s.storylineId === id && !managed(s);
    const pinned = card.findIndex((s) => editable(s) && s.storyBeat);
    const index = pinned < 0 ? card.findIndex(editable) : pinned;
    if (index >= 0) edit(index);
    else {
      const names = storyTools.cast(story, workers).filter(Boolean).map((w) => w.name);
      load({ storylineSelect: id, type: "Angle", name: story.name, mins: 5, participants: names.join(", "), winner: "" });
    }
    chapter.focus({ preventScroll: true });
    $("chapterPlan").scrollIntoView({ block: "center" });
  }

  function load({ storyBeat, ...values }) {
    for (const [id, value] of Object.entries(values)) $(id).value = value;
    linkStory(storyBeat);
    refresh();
  }
  function preview() {
    return {
      type: $("type").value,
      mins: Number($("mins").value),
      matchType: $("matchType").value,
      effort: $("effort").value,
    };
  }
  function refresh() {
    const s = preview(),
      match = s.type === "Match",
      effort = sim.effortFor(s);
    for (const id of ["matchType", "effort", "titleMatch", "goal"])
      $(id).closest("label").hidden = !match;
    $("titleSelect").closest("label").hidden = !match || $("titleMatch").value !== "true";
    $("goalHelp").hidden = !match;
    $("goalTargetLabel").hidden = !match || !sim.BOOKING_GOALS[$("goal").value]?.needsTarget;
    $("winner").closest("label").hidden =
      match && (gm || /time limit|no contest/i.test($("finish").value));
    const tag = match && s.matchType === "Tag Team Match";
    $("resultLabel").textContent = tag
      ? "Winning team (choose either partner)"
      : match ? "Winner" : "Featured talent";
    $("finish").closest("label").hidden = gm || !match;
    $("protectLoser").closest("label").hidden = gm || !match;
    $("effortNote").hidden = !match;
    const cost = sim.workload(s);
    const benefit = effort.score > 0 ? "+" + effort.score : String(effort.score);
    $("effortNote").textContent = [
      "Adds " + cost + " fatigue each",
      effort.score ? benefit + " performance" : "",
      effort.risk ? "+" + effort.risk + " percentage points of injury risk" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const names = sim.splitParticipants($("participants").value);
    const size = sim.entrantCount(s.matchType);
    const count = size ? size + " required" : "At least 2 required";
    const guidance = tag ? "Two teams of two · A & B vs. C & D" : count;
    $("fieldNote").textContent = match ? names.length + " selected · " + guidance : "";
    if ($("storylineSelect").value !== (linked?.id || "")) linkStory();
    checkChapter();
  }
  fields.addEventListener("input", refresh);
  fields.addEventListener("change", refresh);
  function edit(i) {
    const s = getCard()[i];
    if (!s || managed(s)) return;
    draft = read();
    slot = i;
    $("editFields").append(fields);
    dialog.append($("addSegment"));
    $("editTitle").textContent = "Edit segment " + (i + 1);
    $("addSegment").textContent = "Apply changes";
    load({
      name: s.name,
      type: s.type,
      mins: s.mins,
      matchType: s.type === "Match" ? s.matchType || "Singles Match" : "Singles Match",
      participants: s.participants === "—" ? "" : s.participants || "",
      winner: s.winner === "—" ? "" : s.winner || "",
      finish: gm || s.type !== "Match" ? "Clean Pinfall" : s.finish || "Clean Pinfall",
      titleMatch: !!s.titleMatch,
      titleSelect: s.titleId || "",
      storylineSelect: s.storylineId || "",
      storyBeat: s.storyBeat || "",
      protectLoser: !!s.protectLoser,
      goal: s.goal || "",
      goalTarget: s.goalTarget || "",
      sponsor: s.sponsorId || "",
      effort: Object.hasOwn(sim.EFFORT, s.effort) ? s.effort : "standard",
    });
    dialog.showModal();
    $("editFields").scrollTop = 0;
  }
  $("cancelEdit").onclick = () => dialog.close();
  dialog.onclose = () => {
    fields.append($("addSegment"));
    $("formHome").append(fields);
    $("addSegment").textContent = "Add segment";
    document.querySelector('[data-edit="' + slot + '"]')?.focus({ preventScroll: true });
    slot = -1;
    load(draft);
  };
  function buildEntry() {
    const x = read(),
      match = x.type === "Match";
    const title = match && x.titleMatch === "true" && titles.find((t) => t.id === x.titleSelect);
    const story = activeStory(x.storylineSelect);
    const entry = {
      ...preview(),
      name: x.name.trim() || "Unnamed Segment",
      matchType: match ? x.matchType : "None",
      participants: x.participants.trim() || "—",
      winner: gm && match ? "—" : x.winner.trim() || "—",
      finish: match
        ? gm
          ? "Competitive result"
          : x.finish
        : x.type === "Promo"
          ? "Promo Win"
          : "Story Beat",
      titleMatch: match && x.titleMatch === "true",
      titleId: title?.id || "",
      titleName: title?.name || "",
      titleChampionBefore: title?.champion || "",
      titlePrestigeBefore: title?.prestige || 0,
      storylineId: story?.id || "",
      storylineName: story?.name || "",
      storylineHeatBefore: story?.heat || 0,
      storylineClarityBefore: story?.clarity || 0,
      protectLoser: match && !gm && x.protectLoser === "true",
      sponsorId: x.sponsor,
      goal: match ? x.goal : "",
      goalTarget: match && sim.BOOKING_GOALS[x.goal]?.needsTarget ? x.goalTarget.trim() : "",
    };
    if (!match || x.effort === "standard") delete entry.effort;
    if (story && x.storyBeat) entry.storyBeat = x.storyBeat;
    return entry;
  }
  $("addSegment").onclick = () => {
    if (!checkChapter()) return;
    const entry = buildEntry();
    const card = getCard();
    if (slot < 0) card.push(entry);
    else {
      const old = card[slot];
      if (old.lateChange) entry.lateChange = true;
      if (old.substitute && old.participants === entry.participants && old.type === entry.type)
        entry.substitute = old.substitute;
      card[slot] = entry;
      dialog.close();
    }
    render();
  };
  linkStory();
  refresh();

  let picks, otherSlots;
  const available = (p) => ($("type").value === "Match" ? p.status.canWrestle : p.status.canAppear);
  function participants() {
    if ($("type").value !== "Match") return picks.join(", ");
    if ($("matchType").value === "Tag Team Match")
      return [picks.slice(0, 2), picks.slice(2)]
        .filter((side) => side.length)
        .map((side) => side.join(" & "))
        .join(" vs. ");
    return picks.join(" vs. ");
  }
  function list() {
    const s = preview(),
      match = s.type === "Match",
      size = match && sim.entrantCount(s.matchType);
    const filter = $("filterAvailability").value,
      query = key($("findTalent").value);
    const rows = $("talentRows");
    const selected = new Set(picks.map(key));
    const visible = roster.filter(
      (p) =>
        (filter === "all" || (available(p) && (filter !== "free" || !otherSlots.has(p.name)))) &&
        key([p.w.name, p.w.ringName, p.w.role, p.look.style, p.look.build].join(" ")).includes(query),
    );
    const focus = document.activeElement?.dataset.talent;
    rows.replaceChildren();
    for (const p of visible) {
      const { w, name, look, status } = p,
        picked = selected.has(name);
      const button = document.createElement("button");
      button.className = "talent-choice";
      button.dataset.talent = p.uid || w.name;
      button.setAttribute("aria-pressed", picked);
      button.disabled = !picked && (!available(p) || (size && picks.length >= size));
      const odds = R.injuryChance(w, s).chance;
      const where = otherSlots.get(name);
      const info = where ? "Booked in " + where.join(", ") : picked ? "Selected" : "Unbooked";
      const health = !available(p) ? status.label : match ? odds + "% injury risk" : "Can appear";
      button.innerHTML =
        face(p) +
        '<span class="talent-detail"><b>' +
        e(w.ringName || w.name) +
        "</b><small>" +
        e(look.style || w.role || "All-rounder") +
        " · " +
        e(look.build) +
        "</small><small>" +
        e(info) +
        "</small></span>" +
        '<span class="talent-vitals">Energy ' +
        Math.round(100 - (w.fatigue || 0)) +
        " · Morale " +
        Math.round(w.morale ?? 60) +
        '<small class="' +
        (!available(p) || odds >= 3 ? "hazard" : "") +
        '">' +
        e(health) +
        "</small></span>" +
        '<span class="pick-mark" aria-hidden="true">' +
        (picked ? picks.findIndex((n) => key(n) === name) + 1 : "+") +
        "</span>";
      button.onclick = () => {
        if (picked) picks = picks.filter((n) => key(n) !== name);
        else picks.push(w.name);
        list();
      };
      rows.append(button);
      if (focus && button.dataset.talent === focus) button.focus({ preventScroll: true });
    }
    if (!visible.length) rows.textContent = "No wrestlers match these filters.";
    $("fieldSummary").textContent =
      (size ? picks.length + " / " + size : picks.length + " selected") +
      "  ·  " +
      (participants() || "Choose in billing order");
    $("useLineup").disabled =
      (match && (size ? picks.length !== size : picks.length < 2)) ||
      picks.some((n) => !byName.has(key(n)) || !available(byName.get(key(n)))) ||
      selected.size !== picks.length;
  }
  $("openLineup").onclick = () => {
    picks = sim.splitParticipants($("participants").value);
    otherSlots = new Map();
    getCard().forEach((s, i) => {
      if (i === slot) return;
      for (const n of words(s)) otherSlots.set(n, [...(otherSlots.get(n) || []), "#" + (i + 1)]);
    });
    $("findTalent").value = "";
    $("filterAvailability").value = "all";
    $("lineupFormat").textContent =
      $("type").value === "Match"
        ? $("matchType").value + "  /  " + sim.effortFor(preview()).label
        : $("type").value;
    list();
    picker.showModal();
    $("talentRows").scrollTop = 0;
  };
  $("findTalent").oninput = $("filterAvailability").onchange = list;
  $("clearLineup").onclick = () => {
    picks = [];
    list();
  };
  $("cancelLineup").onclick = () => picker.close();
  $("useLineup").onclick = () => {
    $("participants").value = participants();
    if (!picks.some((n) => key(n) === key($("winner").value)))
      $("winner").value = gm && $("type").value === "Match" ? "" : picks[0] || "";
    picker.close();
    refresh();
  };
  return { edit, editButton, intro, updateWorkload, storyBadge, openStoryLink };
}
