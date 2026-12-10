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
      const owned = Touring.inventory(state).includes(item.id);
      const card = document.createElement("article");
      card.className = "panel";
      card.innerHTML = `<img src="../assets/touring/${item.id}.webp" alt="${item.name}"><div class="info"><h2>${item.name}</h2><p>${item.detail}</p><button class="button ${owned ? "secondary" : "primary"}">${owned ? "Owned" : money(item.cost)}</button></div>`;
      const button = card.querySelector("button");
      button.disabled = owned || !active || state.cash < item.cost;
      if (!owned && active && button.disabled)
        button.textContent = money(item.cost) + " · Insufficient funds";
      button.onclick = () => {
        selection = item;
        get("itemName").textContent = "Buy " + item.name + "?";
        get("terms").textContent =
          "Purchase price " +
          money(item.cost) +
          ". Remaining funds " +
          money(state.cash - item.cost) +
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
      const buy = () => Touring.purchase(selection.id);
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
