// Creation Studio commands. Show templates are immutable so archived broadcasts
// can safely reference one copy of an image after a different show is booked.
(() => {
  const S = window.RingmasterState,
    R = window.RingmasterRoster;
  const clean = (name) => name.trim().replace(/\s+/g, " ").normalize("NFC");
  const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
  const id = (prefix) =>
    prefix +
    "-" +
    Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => n.toString(16).padStart(2, "0")).join("");
  const save = (d) => {
    if (!S.hasCampaign()) throw Error("Start a career first.");
    S.writeJson(S.STORAGE_KEYS.studio, S.validateStudio(d));
  };
  const offer = (rating) => ({ fee: rating * 500, contract: R.signingContract(rating) });
  async function sign(options) {
    const directory = await window.RingmasterTalent.load();
    const name = clean(options.name);
    if (!S.studioName(name, true))
      throw Error("Use 2–32 characters. Avoid commas, angle brackets, & and match separators like vs or and.");
    if ([...directory.values()].some((w) => same(w.name, name)))
      throw Error("This name belongs to a wrestler in the directory.");
    const commit = () =>
      S.transaction(() => {
        const d = S.studio(),
          team = R.load();
        if ([...team, ...d.wrestlers].some((w) => same(w.name, name) || (w.ringName && same(w.ringName, name))))
          throw Error("That name is already in use. Check your roster and scouting list.");
        if (options.photo && d.wrestlers.some((w) => w.photo === options.photo))
          throw Error("This photo set already belongs to a wrestler in this career.");
        const design = { ...options, name, id: id("CAW") };
        const { fee, contract } = offer(design.rating),
          { cash } = S.getCampaignState();
        if (cash < fee) throw Error("There isn’t enough cash for the signing fee.");
        d.wrestlers.push(design);
        save(d);
        S.setRoster([
          ...team,
          {
            name,
            id: design.id,
            role: design.style,
            alignment: design.alignment,
            personality: design.personality,
            popularity: design.rating,
            momentum: 45,
            morale: 70,
            fatigue: 10,
            contract,
            notes: [`Signed from Creation Studio in Week ${S.getWeek()}.`],
          },
        ]);
        S.setCampaignState({ cash: cash - fee });
        return design;
      });
    return window.navigator?.locks ? window.navigator.locks.request("ringmaster-career", commit) : commit();
  }
  function schedule(slot, design) {
    return S.transaction(() => {
      const d = S.studio();
      if (
        !["weekly", "special"].includes(slot) &&
        (!/^week-[1-9]\d*$/.test(slot) || +slot.slice(5) < S.getWeek())
      )
        throw Error("Choose a current or upcoming show.");
      let show;
      if (typeof design === "string") {
        show = d.shows.find((s) => s.id === design);
        if (design && !show) throw Error("Choose a saved show.");
      } else {
        const name = clean(design.name);
        if (!S.studioName(name)) throw Error("Use a show name of 2–42 characters without angle brackets.");
        if (d.shows.some((x) => same(x.name, name)))
          throw Error(
            "That show is already saved. Select it in your library or give this edition a different name.",
          );
        show = { ...design, name, id: id("SHOW") };
        d.shows.push(show);
      }
      if (show) d.assignments[slot] = show.id;
      else delete d.assignments[slot];
      save(d);
      return show;
    });
  }
  window.RingmasterStudio = Object.freeze({ schedule, offer, sign });
})();
