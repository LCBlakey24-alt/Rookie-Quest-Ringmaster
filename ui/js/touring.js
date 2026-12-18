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
  function level(state, id) {
    const value = state.touringLevels?.[id];
    return Number.isInteger(value)
      ? Math.max(0, Math.min(10, value))
      : inventory(state).includes(id)
        ? 5
        : 0;
  }
  function price(item, tier) {
    return Math.round((item.cost * tier * tier) / 55 / 100) * 100;
  }
  function contribution(item, tier) {
    return Math.round((((item.rating || item.recovery) * tier) / 5) * 10) / 10;
  }
  function benefits(state, isPPV) {
    let rating = 0,
      recovery = 0;
    for (const item of items) {
      const points = contribution(item, level(state, item.id));
      if (item.recovery) recovery = Math.max(recovery, points);
      else if (!item.ppv || isPPV) rating += points;
    }
    return { rating: Math.round(rating * 10) / 10, recovery };
  }
  function purchase(id, tier) {
    const state = RingmasterState.getCampaignState(),
      item = items.find((i) => i.id === id);
    if (!item || !RingmasterState.hasCampaign())
      throw Error("Start a campaign to purchase equipment.");
    if (tier !== level(state, id) + 1 || tier > 10)
      throw Error("Select the next available upgrade.");
    const cost = price(item, tier);
    if (state.cash < cost) throw Error("Insufficient campaign funds.");
    RingmasterState.setCampaignState({
      ...state,
      cash: state.cash - cost,
      touringLevels: { ...state.touringLevels, [id]: tier },
    });
  }
  return { items, level, price, contribution, benefits, purchase };
})();
