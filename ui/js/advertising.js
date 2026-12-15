(() => {
  const panel = document.getElementById("adChoices"),
    status = document.getElementById("adStatus");
  function render() {
    const state = RingmasterState.getCampaignState(),
      booked = Commercial.currentAd(state, RingmasterState.getWeek());
    panel.replaceChildren();
    for (const ad of Commercial.ads) {
      const button = document.createElement("button");
      button.className = "secondary";
      button.textContent =
        ad.name +
        " · $" +
        ad.cost.toLocaleString() +
        " · +" +
        ad.buzz +
        " popularity";
      button.disabled =
        !!booked || !RingmasterState.hasCampaign() || state.cash < ad.cost;
      button.onclick = async () => {
        if (
          !confirm(
            "Book " +
              ad.name +
              " for $" +
              ad.cost.toLocaleString() +
              " this week?",
          )
        )
          return;
        try {
          if (navigator.locks)
            await navigator.locks.request("ringmaster-ad-order", () =>
              Commercial.orderAd(ad.id),
            );
          else Commercial.orderAd(ad.id);
          render();
        } catch (error) {
          render();
          status.textContent = error.message;
        }
      };
      panel.append(button);
    }
    status.textContent = booked
      ? "Booked this week: " + booked.name + "."
      : "One placement per week. Pay now and receive the popularity gain when the show finishes.";
  }
  render();
  window.addEventListener("storage", render);
})();
