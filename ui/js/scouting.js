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
    directory = await response.json();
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
        w.castingId === person.id ||
        w.name.toLowerCase() === person.name.toLowerCase(),
    );
  const rating = (person) => {
    let hash = 0;
    for (const character of person.name)
      hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return 35 + (hash % 40);
  };
  const fee = (person) => rating(person) * 500;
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
    const query = byId("search").value.trim().toLowerCase(),
      style = byId("style").value,
      availability = byId("availability").value;
    const matches = directory.filter(
      (person) =>
        person.name.toLowerCase().includes(query) &&
        (!style || person.style === style || person.secondary === style) &&
        (!availability ||
          signed(roster, person) === (availability === "signed")),
    );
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
        const index = Number(person.id.slice(2)) - 1,
          owned = signed(roster, person);
        const position =
          ((index % 10) * 100) / 9 +
          "% " +
          ((Math.floor(index / 10) % 10) * 100) / 9 +
          "%";
        return (
          '<article class="scout-card"><div class="scout-face" aria-hidden="true" style="background-image:url(../assets/scouting/page-' +
          Math.floor(index / 100) +
          ".webp);background-position:" +
          position +
          '"></div><div><h2>' +
          encode(person.name) +
          "</h2><small>" +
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
              ">Offer " +
              formatMoney(fee(person)) +
              "</button>") +
          "</div></article>"
        );
      })
      .join("");
  }
  for (const id of ["search", "style", "availability"])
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
      "One-time signing fee " +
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
      const previous = localStorage.getItem(state.STORAGE_KEYS.rosterState);
      state.setRoster([
        ...roster,
        {
          castingId: selected.id,
          name: selected.name,
          role: selected.style,
          secondaryStyle: selected.secondary,
          popularity: rating(selected),
          momentum: 45,
          morale: 70,
          fatigue: 10,
          contract: RingmasterRoster.signingContract(rating(selected)),
          notes: ["Signed in week " + state.getWeek() + "."],
        },
      ]);
      try {
        state.setCampaignState({ ...campaign, cash: campaign.cash - price });
      } catch (error) {
        if (previous === null)
          localStorage.removeItem(state.STORAGE_KEYS.rosterState);
        else localStorage.setItem(state.STORAGE_KEYS.rosterState, previous);
        throw error;
      }
    }
    try {
      if (navigator.locks)
        await navigator.locks.request("ringmaster-signing", commit);
      else commit();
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
