(() => {
  const get = (id) => document.getElementById(id);
  const money = (n) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);
  let selection;
  function render() {
    const state = RingmasterState.getCampaignState(),
      active = RingmasterState.hasCampaign();
    get("budget").textContent = active
      ? money(state.cash)
      : "No active campaign";
    get("stage").replaceChildren();
    get("travel").replaceChildren();
    for (const item of Touring.items) {
      const owned = Touring.level(state, item.id);
      const card = document.createElement("article");
      card.className = "panel";
      card.innerHTML = `<img><div class="info"><h2>${item.name}</h2><small>Owned level: ${owned}/10</small><label>Preview quality<select></select></label><p></p><button class="button primary"></button></div>`;
      const select = card.querySelector("select"),
        button = card.querySelector("button");
      for (let i = 1; i <= 10; i++) select.add(new Option("Level " + i, i));
      select.value = Math.min(10, owned + 1);
      function preview() {
        const tier = Number(select.value),
          cost = Touring.price(item, tier);
        const img = card.querySelector("img");
        img.src = "../assets/quality/" + item.id + "-" + tier + ".webp";
        img.alt = item.name + ", quality level " + tier;
        card.querySelector("p").textContent =
          "+" +
          Touring.contribution(item, tier) +
          (item.recovery
            ? " weekly fatigue recovery (best vehicle applies)."
            : item.ppv
              ? " presentation on pay-per-views."
              : " show presentation.");
        button.textContent =
          (tier <= owned
            ? "Owned"
            : tier > owned + 1
              ? "Requires level " + (tier - 1)
              : !active
                ? "Start a campaign"
                : state.cash < cost
                  ? "Insufficient funds"
                  : "Upgrade") +
          " · " +
          money(cost);
        button.disabled = !active || tier !== owned + 1 || state.cash < cost;
      }
      select.onchange = preview;
      preview();
      button.onclick = () => {
        const tier = Number(select.value),
          cost = Touring.price(item, tier);
        selection = { ...item, tier };
        get("itemName").textContent = item.name + " · Level " + tier;
        get("terms").textContent =
          "Upgrade price " +
          money(cost) +
          ". Remaining funds " +
          money(state.cash - cost) +
          ".";
        get("offer").showModal();
      };
      get(item.recovery ? "travel" : "stage").append(card);
    }
  }
  get("cancel").onclick = () => get("offer").close();
  get("buy").onclick = async () => {
    get("buy").disabled = true;
    try {
      const buy = () => Touring.purchase(selection.id, selection.tier);
      if (navigator.locks)
        await navigator.locks.request("ringmaster-touring", buy);
      else buy();
      get("status").textContent = selection.name + " purchased.";
    } catch (error) {
      get("status").textContent = error.message;
    } finally {
      get("offer").close();
      get("buy").disabled = false;
      render();
    }
  };
  window.addEventListener("storage", render);
  render();
})();
