function openContenderDesk({ titles, roster, card, isGM, onBook }) {
  const dialog = document.getElementById("contenders");
  const field = (id) => dialog.querySelector("#" + id);
  const eligible = titles.filter(
    (t) =>
      t.status === "Active" &&
      (t.type || "Singles") === "Singles" &&
      roster.some((w) => w.name === t.champion),
  );
  const titlePicker = field("contenderBelt");
  titlePicker.replaceChildren(...eligible.map((t) => new Option(t.name, t.id)));
  const selection = field("contenderField");
  selection.hidden = !eligible.length;
  field("deskEmpty").hidden = !!eligible.length;
  let chosen = null;
  function list() {
    chosen = null;
    const title = eligible.find((t) => t.id === titlePicker.value);
    const bracket = RingmasterLocker.read().brackets[RingmasterLocker.beltKey(title)];
    const champion = roster.find((w) => w.name === title.champion);
    field("championName").textContent = champion.ringName || champion.name;
    const championStatus = RingmasterRoster.status(champion);
    const slots = field("defenceSlot");
    slots.replaceChildren();
    card.forEach((s, i) => {
      if (s.titleMatch && s.titleId === title.id)
        slots.add(new Option("Replace segment " + (i + 1) + " · " + s.name, i));
    });
    if (!slots.length) slots.add(new Option("Append a new title match", "new"));
    const ranked = RingmasterLocker.standings(title, roster);
    const candidates = ranked.map(entry => entry.members[0]);
    const mandatory = ranked.find(r => r.claim && r.eligible);
    const rows = field("contenderRows");
    rows.replaceChildren();
    for (const entry of ranked) {
      const wrestler = entry.members[0];
      const row = rows.insertRow();
      row.insertCell().textContent = "#" + entry.rank;
      const choice = document.createElement("button");
      const status = RingmasterRoster.status(wrestler);
      choice.disabled = !!bracket || !status.canWrestle || !championStatus.canWrestle ||
        (title.interim ? wrestler.name !== title.interim : !!mandatory && mandatory !== entry);
      choice.className = "secondary";
      choice.textContent = wrestler.ringName || wrestler.name;
      choice.setAttribute("aria-pressed", "false");
      row.insertCell().append(choice);
      if (!status.canWrestle) {
        const reason = document.createElement("small");
        reason.textContent = status.label;
        reason.className = "unavailable";
        row.cells[1].append(reason);
      }
      const record = entry.rec.shots[RingmasterLocker.beltKey(title)];
      for (const value of [
        [entry.rec.wins, entry.rec.losses, entry.rec.draws].join("–"),
        entry.rec.streak + "W",
        wrestler.momentum,
        wrestler.popularity,
        Math.round(100 - wrestler.fatigue),
        record
          ? "Week " + record.latest + " · " + record.matches + " total"
          : "None recorded",
      ])
        row.insertCell().textContent = value;
      choice.onclick = () => {
        chosen = wrestler;
        rows
          .querySelectorAll("button")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === choice)));
        field("plannedWinner").replaceChildren(
          ...[champion, chosen].map(
            (w) => new Option(w.ringName || w.name, w.name),
          ),
        );
        field("confirmDefence").disabled = false;
        field("defencePreview").textContent =
          (champion.ringName || champion.name) +
          " vs. " +
          (chosen.ringName || chosen.name);
        const reaction = RingmasterLocker.reactions([{titleId:title.id,titleMatch:true,participants:champion.name+" vs. "+chosen.name}])[0];
        if (reaction) field("defencePreview").textContent += " · " + reaction.text;
      };
    }
    field("plannedWinner").replaceChildren();
    field("defencePreview").textContent = bracket ? "Finish or cancel the tournament in Rankings first." : !championStatus.canWrestle
      ? championStatus.reason
      : title.interim ? "Unify the title against " + title.interim
      : mandatory ? mandatory.name + " · " + mandatory.claim.reason
      : candidates.some((w) => RingmasterRoster.status(w).canWrestle)
        ? "Choose a challenger."
        : "No eligible challengers this week. Check the roster for contracts and injuries.";
    field("confirmDefence").disabled = true;
  }
  if (eligible.length) list();
  field("bookerWinner").hidden = isGM;
  field("gmOutcome").hidden = !isGM;
  titlePicker.onchange = list;
  field("confirmDefence").onclick = () => {
    if (!chosen) return;
    const title = eligible.find((t) => t.id === titlePicker.value);
    const segment = {
      name: title.name + " defence",
      type: "Match",
      matchType: "Singles Match",
      participants: title.champion + " vs. " + chosen.name,
      mins: 18,
      winner: isGM ? "—" : field("plannedWinner").value,
      finish: isGM ? "Competitive result" : "Clean Pinfall",
      titleMatch: true,
      titleId: title.id,
      titleName: title.name,
      titleChampionBefore: title.champion,
      titlePrestigeBefore: title.prestige,
      protectLoser: false,
    };
    onBook(segment, field("defenceSlot").value);
    dialog.close();
  };
  dialog.showModal();
}
