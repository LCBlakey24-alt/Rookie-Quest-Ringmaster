(async () => {
  const state = window.RingmasterState;
  const byId = (id) => document.getElementById(id);
  const formatMoney = (value) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(value);
  const encode = state.escapeHtml;
  let directory;
  try {
    const response = await fetch("../assets/scouting/directory.json");
    if (!response.ok) throw Error();
    directory = [...await response.json(), ...state.studio().wrestlers.map(w=>({...w,secondary:"Custom",goal:w.alignment+" · "+w.personality}))];
  } catch {
    byId("status").textContent =
      "The scouting directory could not load. Reload to try again.";
    return;
  }
  const styles = [
    ...new Set(directory.flatMap((person) => [person.style, person.secondary])),
  ].sort();
  for (const style of styles) byId("style").add(new Option(style, style));
  const signed = (roster, person) =>
    roster.some(
      (w) =>
        Talent.idOf(w) === person.id ||
        w.name.toLowerCase() === person.name.toLowerCase(),
    );
  const Talent = window.RingmasterTalent,
    Territory = window.RingmasterTerritory;
  const baseRating = (person) => {
    if (state.customId(person.id)) return person.rating;
    let hash = 0;
    for (const character of person.name)
      hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return 35 + (hash % 40);
  };
  // A wrestler is worth more for main events won this career, and less for ones lost.
  const rating = (person, record = Territory.recordOf(person.id)) => {
    return Math.max(30, Math.min(90, baseRating(person) + (record.wins - record.losses) * 2));
  };
  // Buying a wrestler out of a rival's contract costs double.
  const fee = (person, record, rival = Territory.employer(person.id)) =>
    rating(person, record) * 500 * (rival ? 2 : 1);
  let page = 0,
    selected = null;
  const pageSize = 12;
  function render() {
    const roster = state.getRoster(),
      campaign = state.hasCampaign(),
      cash = state.getCampaignState().cash;
    byId("budget").textContent = campaign
      ? "Available funds · " + formatMoney(cash)
      : "Start a campaign to sign talent";
    // Sorting the entire directory should only read the world once.
    const snapshot = Territory.read();
    const recordOf = (id) => snapshot.records[id] || { wins: 0, losses: 0 };
    const world = new Map(
      snapshot.rivals.flatMap((rival) => rival.roster.map((id) => [id, rival])),
    );
    const query = byId("search").value.trim().toLowerCase(),
      style = byId("style").value,
      availability = byId("availability").value;
    const matches = directory.filter(
      (person) =>
        person.name.toLowerCase().includes(query) &&
        (!style || person.style === style || person.secondary === style) &&
        (!availability ||
          (availability === "signed"
            ? signed(roster, person)
            : !signed(roster, person) &&
              Boolean(world.get(person.id)) === (availability === "rival"))),
    );
    const order = byId("order").value,
      net = (person) => {
        const record = recordOf(person.id);
        return record.wins - record.losses;
      };
    if (order === "record")
      matches.sort((a, b) => net(b) - net(a) || recordOf(b.id).wins - recordOf(a.id).wins || a.id.localeCompare(b.id));
    if (order === "rating") matches.sort((a, b) => rating(b, recordOf(b.id)) - rating(a, recordOf(a.id)) || a.id.localeCompare(b.id));
    const pages = Math.ceil(matches.length / pageSize);
    page = Math.min(page, Math.max(0, pages - 1));
    byId("count").textContent = matches.length + " wrestlers found";
    byId("page").textContent = pages
      ? "Page " + (page + 1) + " of " + pages
      : "No results";
    byId("previous").disabled = page === 0;
    byId("next").disabled = page + 1 >= pages;
    byId("cards").innerHTML = matches
      .slice(page * pageSize, (page + 1) * pageSize)
      .map((person) => {
        const owned = signed(roster, person),
          rival = world.get(person.id),
          record = recordOf(person.id);
        return (
          '<article class="scout-card" data-talent="' +
          person.id +
          '" data-employer="' +
          (owned ? "you" : rival ? rival.id : "free") +
          '"><div class="scout-face" aria-hidden="true" style="' +
          Talent.portraitStyle(person.id) +
          '"></div><div><h2>' +
          encode(person.name) +
          '</h2><small class="scout-where">' +
          encode(owned ? "Your roster" : rival ? rival.name : "Free agent") +
          (record.wins + record.losses
            ? " · " + record.wins + "–" + record.losses + " in main events"
            : "") +
          " · rated " +
          rating(person, record) +
          "</small><br /><small>" +
          encode(person.style) +
          " · " +
          encode(person.secondary) +
          "</small><p>Wants to " +
          encode(person.goal) +
          ".</p>" +
          (owned
            ? "<strong>On roster</strong>"
            : '<button data-id="' +
              person.id +
              '" ' +
              (!campaign ? "disabled" : "") +
              ">" + (rival ? "Buy out " : "Offer ") +
              formatMoney(fee(person, record, rival || null)) +
              "</button>") +
          "</div></article>"
        );
      })
      .join("");
  }
  for (const id of ["search", "style", "availability", "order"])
    byId(id).oninput = () => {
      page = 0;
      render();
    };
  byId("previous").onclick = () => {
    page--;
    render();
  };
  byId("next").onclick = () => {
    page++;
    render();
  };
  byId("cards").onclick = (event) => {
    selected = directory.find(
      (person) => person.id === event.target.closest("button")?.dataset.id,
    );
    if (!selected) return;
    const price = fee(selected),
      cash = state.getCampaignState().cash;
    byId("offerName").textContent = "Sign " + selected.name + "?";
    byId("terms").textContent =
      (Territory.employer(selected.id)
        ? "Buying out their " + Territory.employer(selected.id).name + " contract costs "
        : "One-time signing fee ") +
      formatMoney(price) +
      ", then " +
      formatMoney(RingmasterRoster.signingContract(rating(selected)).wage) +
      " a week for " +
      RingmasterRoster.RENEWAL_WEEKS +
      " weeks. Available funds " +
      formatMoney(cash) +
      ".";
    byId("decision").textContent =
      cash < price ? "Your promotion cannot afford this offer." : "";
    byId("confirm").disabled = cash < price;
    byId("offer").showModal();
  };
  byId("cancel").onclick = () => byId("offer").close();
  byId("confirm").onclick = async () => {
    byId("confirm").disabled = true;
    function commit() {
      const roster = state.getRoster(),
        campaign = state.getCampaignState(),
        price = fee(selected);
      if (
        !state.hasCampaign() ||
        signed(roster, selected) ||
        campaign.cash < price
      )
        throw Error(
          "The roster or budget has changed. Close this offer and check again.",
        );
      state.setRoster([
        ...roster,
        {
          id: selected.id,
          castingId: selected.id,
          name: selected.name,
          role: selected.style,
          ...(state.customId(selected.id) ? {personality:selected.personality,alignment:selected.alignment} : {}),
          secondaryStyle: selected.secondary,
          popularity: rating(selected),
          momentum: 45,
          morale: 70,
          fatigue: 10,
          contract: RingmasterRoster.signingContract(rating(selected)),
          notes: ["Signed in week " + state.getWeek() + "."],
        },
      ]);
      state.setCampaignState({ cash: campaign.cash - price });
      Territory.release(selected.id);
    }
    const sign = () => state.transaction(commit);
    try {
      if (navigator.locks)
        await navigator.locks.request("ringmaster-career", sign);
      else sign();
      byId("offer").close();
      byId("status").textContent =
        selected.name + " signed and is available for booking.";
    } catch (error) {
      byId("decision").textContent = error.message;
    }
    render();
  };
  window.addEventListener("storage", render);
  render();
})();
