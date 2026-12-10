const Touring = (() => {
  const items = [
    {
      id: "lights",
      name: "Moving-head lighting rig",
      cost: 24000,
      rating: 1,
      detail: "Adds 1 point to show presentation.",
    },
    {
      id: "fireworks",
      name: "Entrance fireworks package",
      cost: 60000,
      rating: 3,
      ppv: true,
      detail: "Adds 3 presentation points on pay-per-views.",
    },
    {
      id: "screen",
      name: "Entrance video wall",
      cost: 95000,
      rating: 2,
      detail: "Adds 2 points to show presentation.",
    },
    {
      id: "camera",
      name: "Ringside broadcast camera",
      cost: 42000,
      rating: 1,
      detail: "Adds 1 point to show presentation.",
    },
    {
      id: "coach",
      name: "Sleeper tour coach",
      cost: 140000,
      recovery: 2,
      detail: "Restores 2 extra fatigue points per wrestler each week.",
    },
    {
      id: "jet",
      name: "Private touring jet",
      cost: 1250000,
      recovery: 5,
      detail:
        "Restores 5 extra fatigue points per wrestler each week. Replaces the coach bonus.",
    },
  ];
  function inventory(state) {
    return Array.isArray(state.touringAssets) ? state.touringAssets : [];
  }
  function benefits(state, isPPV) {
    const owned = items.filter((item) => inventory(state).includes(item.id));
    return {
      rating: owned.reduce(
        (sum, item) => sum + (!item.ppv || isPPV ? item.rating || 0 : 0),
        0,
      ),
      recovery: Math.max(0, ...owned.map((item) => item.recovery || 0)),
    };
  }
  function purchase(id) {
    const state = RingmasterState.getCampaignState(),
      item = items.find((item) => item.id === id);
    if (!item || !RingmasterState.hasCampaign())
      throw Error("Start a campaign to purchase equipment.");
    const owned = inventory(state);
    if (owned.includes(id))
      throw Error("Your promotion already owns this asset.");
    if (state.cash < item.cost) throw Error("Insufficient campaign funds.");
    RingmasterState.setCampaignState({
      ...state,
      cash: state.cash - item.cost,
      touringAssets: [...owned, id],
    });
  }
  return { items, inventory, benefits, purchase };
})();
