// Canonical roster names identify competitors even after a ring-name change.
function contenderHistory(history, titleId) {
  const records = new Map();
  for (const show of history) {
    for (const segment of show.card || []) {
      if (!segment.titleMatch || segment.titleId !== titleId) continue;
      for (const name of new Set(
        RingmasterSim.splitParticipants(segment.participants),
      )) {
        const record = records.get(name) || { matches: 0, latest: 0 };
        record.matches++;
        record.latest = Math.max(record.latest, Number(show.week) || 0);
        records.set(name, record);
      }
    }
  }
  return records;
}

function openContenderDesk({ titles, roster, card, history, isGM, onBook }) {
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
    const records = contenderHistory(history, title.id);
    const champion = roster.find((w) => w.name === title.champion);
    field("championName").textContent = champion.ringName || champion.name;
    const slots = field("defenceSlot");
    slots.replaceChildren();
    card.forEach((s, i) => {
      if (s.titleMatch && s.titleId === title.id)
        slots.add(new Option("Replace segment " + (i + 1) + " · " + s.name, i));
    });
    slots.add(new Option("Append a new title match", "new"));
    const candidates = roster
      .filter((w) => w !== champion)
      .sort(
        (a, b) =>
          b.momentum - a.momentum ||
          b.popularity - a.popularity ||
          a.name.localeCompare(b.name),
      );
    const rows = field("contenderRows");
    rows.replaceChildren();
    for (const wrestler of candidates) {
      const row = rows.insertRow();
      const choice = document.createElement("button");
      choice.className = "secondary";
      choice.textContent = wrestler.ringName || wrestler.name;
      choice.setAttribute("aria-pressed", "false");
      row.insertCell().append(choice);
      const record = records.get(wrestler.name);
      for (const value of [
        wrestler.momentum,
        wrestler.popularity,
        100 - wrestler.fatigue,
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
      };
    }
    field("plannedWinner").replaceChildren();
    field("defencePreview").textContent = "Choose a challenger.";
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
