const Promotion = {
  isGM() {
    return RingmasterState.getBrandProfile()?.mode === "gm";
  },
  resolve(card) {
    if (!this.isGM()) return card;
    const roster = RingmasterState.getRoster();
    return card.map((segment) => {
      if (segment.type !== "Match") return segment;
      const names = RingmasterSim.splitParticipants(segment.participants);
      const strength = (name) => {
        const w = roster.find((w) => w.name === name) || {};
        return (
          (w.momentum || 0) +
          (w.technique || 50) -
          (w.fatigue || 0) / 2 +
          RingmasterSim.seededValue(
            [
              RingmasterState.getWeek(),
              names.slice().sort().join("|"),
              name,
            ].join("/"),
            0,
            80,
          )
        );
      };
      return {
        ...segment,
        winner: names.slice().sort((a, b) => strength(b) - strength(a))[0],
        finish: "Clean Pinfall",
        protectLoser: false,
      };
    });
  },
  applyOpportunities(card, fallout) {
    const contenders = new Set(
      card
        .filter((s) => s.titleMatch)
        .flatMap((s) => RingmasterSim.splitParticipants(s.participants)),
    );
    if (!contenders.size) return;
    const roster = RingmasterState.getRoster();
    for (const wrestler of roster) {
      if (contenders.has(wrestler.name) || wrestler.momentum < 60) continue;
      const loss = wrestler.personality === "Ambitious" ? 5 : 2;
      wrestler.morale = Math.max(0, wrestler.morale - loss);
      fallout.notes.push(
        wrestler.name +
          " wanted a title opportunity. Morale fell by " +
          loss +
          ".",
      );
    }
    RingmasterState.setRoster(roster);
  },
};
