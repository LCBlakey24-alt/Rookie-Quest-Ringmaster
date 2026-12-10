const Commercial = (() => {
  const ads = [
    { id: "posters", name: "District poster run", cost: 1800, buzz: 1 },
    { id: "radio", name: "Regional radio spots", cost: 6000, buzz: 2 },
    { id: "stream", name: "National streaming trailer", cost: 17500, buzz: 4 },
  ];
  const grades = [
    "Basic Plate",
    "Stamped Brass",
    "Indie Belt",
    "Silver Relief",
    "TV Ready",
    "Enamel Crest",
    "Premium Championship",
    "Gilded Medallion",
    "Jewelled Crown",
    "Legacy Gold",
  ];
  const bonuses = [0, 1, 2, 3, 5, 7, 9, 11, 12, 14];
  function currentAd(state, week) {
    return state.adOrder?.week === week
      ? ads.find((ad) => ad.id === state.adOrder.id)
      : null;
  }
  function orderAd(id) {
    const state = RingmasterState.getCampaignState(),
      week = RingmasterState.getWeek(),
      ad = ads.find((a) => a.id === id);
    if (!ad || !RingmasterState.hasCampaign())
      throw Error("Create a promotion first.");
    if (currentAd(state, week))
      throw Error("An advertisement is already booked for this week.");
    if (state.cash < ad.cost) throw Error("Insufficient funds.");
    RingmasterState.setCampaignState({
      ...state,
      cash: state.cash - ad.cost,
      adOrder: { week, id },
    });
  }
  return { ads, grades, bonuses, currentAd, orderAd };
})();
