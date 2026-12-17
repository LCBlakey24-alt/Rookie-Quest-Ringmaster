/*
  Ringmaster roster rules: who is under contract, what they cost each week,
  and who can actually work tonight.

  A wrestler can be booked in a match only while under contract, uninjured,
  willing (morale) and fit (fatigue). Wages are paid and contracts tick down once per
  settled show, with the night report.
*/
(function () {
  const State = window.RingmasterState,
    Sim = window.RingmasterSim;
  const EXHAUSTED_AT = 85,
    TIRED_AT = 60,
    REFUSES_MATCHES_BELOW = 35,
    REFUSES_RENEWAL_BELOW = 40,
    RENEWAL_WEEKS = 12,
    EXPIRING_WITHIN = 2;

  function hash(text) {
    let h = 0;
    for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  }
  const wageFor = (popularity) =>
    Math.round((200 + Math.max(0, Math.min(100, Number(popularity) || 40)) * 20) / 50) * 50;

  function hasContract(w) {
    return Boolean(w?.contract) && Number.isFinite(w.contract.wage) && Number.isInteger(w.contract.weeksLeft);
  }
  // Rosters saved before contracts existed get a deal whose length depends
  // only on the wrestler's name, so it is the same on every page and reload.
  function withContract(w) {
    const id = window.RingmasterTalent ? window.RingmasterTalent.idOf(w) : w.id;
    const known = id && w.id !== id ? { ...w, id } : w;
    return hasContract(known)
      ? known
      : { ...known, contract: { wage: wageFor(w.popularity), weeksLeft: 6 + (hash(w.name) % 9) } };
  }
  const signingContract = (popularity) => ({ wage: wageFor(popularity), weeksLeft: RENEWAL_WEEKS });

  const load = () => State.getRoster().map(withContract);
  // Writes the derived contracts into the save so wages stop tracking popularity.
  function ensureContracts() {
    const raw = State.getRoster();
    if (State.hasCampaign() && raw.some((w) => withContract(w) !== w)) State.setRoster(raw.map(withContract));
    return load();
  }

  // Injuries. Every wrestler in a match has a small chance of getting hurt:
  // INJURY.base percent, plus the match type's own risk, plus more when worn
  // down or tiring, plus one for a long match. The roll is seeded from the week,
  // the segment and the name, so the board quotes the chance, the report shows
  // the same result on every reload, and settlement applies it once.
  // An injured wrestler can still talk on the mic but cannot wrestle until the
  // given number of shows has passed; wages are still paid.
  const INJURY = Object.freeze({ base: 1, worn: 3, tiring: 1, longMatchMins: 20, longMatch: 1, minWeeks: 1, maxWeeks: 4 });
  const injuredFor = (w) => Math.max(0, Number(w?.injury?.weeksOut || 0));
  function injuryChance(wrestler, segment) {
    if (segment?.type !== "Match" || !wrestler) return { chance: 0, reasons: [] };
    const fatigue = Number(wrestler.fatigue || 0),
      typeRisk = Number(Sim.matchTypeEffect(segment).injuryRisk || 0),
      reasons = [];
    let chance = INJURY.base + typeRisk;
    if (typeRisk) reasons.push(`${segment.matchType} +${typeRisk}%`);
    if (fatigue >= TIRED_AT) { chance += INJURY.worn; reasons.push(`worn down +${INJURY.worn}%`); }
    else if (fatigue >= 40) { chance += INJURY.tiring; reasons.push(`tiring +${INJURY.tiring}%`); }
    if (Number(segment.mins || 0) > INJURY.longMatchMins) { chance += INJURY.longMatch; reasons.push(`over ${INJURY.longMatchMins} minutes +${INJURY.longMatch}%`); }
    return { chance, reasons };
  }
  // Who gets hurt on a scored card. Pure: nothing is saved here.
  function injuriesFor(card, week, roster = load()) {
    const out = [];
    (Array.isArray(card) ? card : []).forEach((segment, index) => {
      if (segment?.type !== "Match") return;
      for (const name of Sim.splitParticipants(segment.participants)) {
        const w = roster.find((x) => String(x.name).toLowerCase() === name.toLowerCase());
        if (!w || out.some((o) => o.name === w.name)) continue;
        const { chance } = injuryChance(w, segment),
          roll = Sim.roll(`injury|${week}|${index}|${segment.name}|${w.name}`);
        if (roll >= chance) continue;
        const weeksOut = INJURY.minWeeks + (Sim.roll(`injury-weeks|${week}|${w.name}`) % (INJURY.maxWeeks - INJURY.minWeeks + 1)) + (Number(Sim.matchTypeEffect(segment).injuryRisk || 0) >= 5 ? 1 : 0);
        out.push({ name: w.name, id: w.id || "", segment: segment.name, index, weeksOut, chance });
      }
    });
    return out;
  }
  // At settlement: one show passes for everyone already hurt, then tonight's injuries land.
  function settleInjuries(injuries, week) {
    const healed = [];
    const roster = load().map((w) => {
      const out = injuredFor(w);
      if (!out) return w;
      if (out > 1) return { ...w, injury: { ...w.injury, weeksOut: out - 1 } };
      healed.push(w.name);
      const { injury, ...rest } = w;
      return { ...rest, notes: [...(Array.isArray(w.notes) ? w.notes : []), `Week ${week}: back from injury.`].slice(-6) };
    });
    for (const hurt of Array.isArray(injuries) ? injuries : []) {
      const w = roster.find((x) => x.name === hurt.name);
      if (!w) continue;
      w.injury = { weeksOut: hurt.weeksOut, since: Number(week), segment: hurt.segment };
      w.notes = [...(Array.isArray(w.notes) ? w.notes : []), `Week ${week}: injured in ${hurt.segment}, out ${hurt.weeksOut} show${hurt.weeksOut === 1 ? "" : "s"}.`].slice(-6);
    }
    State.setRoster(roster);
    return { healed };
  }

  function status(wrestler) {
    const w = withContract(wrestler),
      fatigue = Number(w.fatigue || 0),
      morale = Number(w.morale ?? 60);
    if (w.contract.weeksLeft <= 0)
      return { code: "expired", label: "Contract expired", canAppear: false, canWrestle: false, reason: `${w.name}'s contract has expired. Renew it on the roster page.` };
    const out = injuredFor(w);
    if (out)
      return { code: "injured", label: `Injured · ${out} week${out === 1 ? "" : "s"}`, canAppear: true, canWrestle: false, reason: `${w.name} is injured and out of the ring for ${out} more show${out === 1 ? "" : "s"}.` };
    if (morale < REFUSES_MATCHES_BELOW)
      return { code: "refusing", label: "Refusing to wrestle", canAppear: true, canWrestle: false, reason: `${w.name} refuses to wrestle while morale is ${morale}.` };
    if (fatigue >= EXHAUSTED_AT)
      return { code: "exhausted", label: "Exhausted", canAppear: true, canWrestle: false, reason: `${w.name} is exhausted (fatigue ${fatigue}) and cannot wrestle this week.` };
    if (fatigue >= TIRED_AT)
      return { code: "tired", label: "Worn down", canAppear: true, canWrestle: true, reason: "" };
    return { code: "available", label: "Available", canAppear: true, canWrestle: true, reason: "" };
  }

  // Reasons a card cannot run because of who is on it. Each is listed once.
  function bookingProblems(card, roster = load()) {
    const find = (name) => roster.find((w) => String(w.name).toLowerCase() === name.toLowerCase());
    const out = new Set();
    for (const segment of Array.isArray(card) ? card : []) {
      const isMatch = segment.type === "Match";
      for (const name of Sim.splitParticipants(segment.participants)) {
        const wrestler = find(name);
        if (!wrestler) {
          if (isMatch) out.add(`${name} is not on your roster and cannot be booked in a match.`);
          continue;
        }
        const s = status(wrestler);
        if (!s.canAppear || (isMatch && !s.canWrestle)) out.add(s.reason);
      }
    }
    return [...out];
  }

  function payroll(roster = load()) {
    const paid = roster.filter((w) => w.contract.weeksLeft > 0).map((w) => ({ name: w.name, wage: w.contract.wage }));
    return { total: paid.reduce((sum, p) => sum + p.wage, 0), count: paid.length, paid };
  }

  // One paid week passes for everyone under contract.
  function tickContracts() {
    const expired = [],
      expiring = [];
    const roster = load().map((w) => {
      if (w.contract.weeksLeft <= 0) return w;
      const weeksLeft = w.contract.weeksLeft - 1,
        notes = Array.isArray(w.notes) ? w.notes : [];
      if (weeksLeft === 0) expired.push(w.name);
      else if (weeksLeft <= EXPIRING_WITHIN) expiring.push(w.name);
      return {
        ...w,
        contract: { ...w.contract, weeksLeft },
        notes: weeksLeft === 0 ? [...notes, "Contract expired. Cannot be booked until renewed."].slice(-6) : notes,
      };
    });
    State.setRoster(roster);
    return { expired, expiring };
  }

  function renewalOffer(wrestler) {
    const w = withContract(wrestler),
      wage = Math.max(w.contract.wage, wageFor(w.popularity)),
      refuses = Number(w.morale ?? 60) < REFUSES_RENEWAL_BELOW;
    return {
      weeks: RENEWAL_WEEKS,
      wage,
      bonus: wage * 2,
      refuses,
      reason: refuses ? `${w.name} will not sign a new deal while morale is ${w.morale}.` : "",
    };
  }

  // Adds twelve weeks at the offered wage and pays the signing bonus.
  function renew(name) {
    const roster = load(),
      index = roster.findIndex((w) => w.name === name);
    if (index < 0) throw new Error("That wrestler is not on your roster.");
    const offer = renewalOffer(roster[index]),
      campaign = State.getCampaignState();
    if (offer.refuses) throw new Error(offer.reason);
    if (campaign.cash < offer.bonus)
      throw new Error(`You cannot cover the $${offer.bonus.toLocaleString()} signing bonus.`);
    const before = window.localStorage.getItem(State.STORAGE_KEYS.rosterState);
    roster[index] = {
      ...roster[index],
      contract: { wage: offer.wage, weeksLeft: Math.max(0, roster[index].contract.weeksLeft) + offer.weeks },
      notes: [...(roster[index].notes || []), `Week ${State.getWeek()}: signed a ${offer.weeks}-week renewal at $${offer.wage.toLocaleString()} a week.`].slice(-6),
    };
    State.setRoster(roster);
    try {
      State.setCampaignState({ ...campaign, cash: campaign.cash - offer.bonus });
    } catch (error) {
      if (before === null) window.localStorage.removeItem(State.STORAGE_KEYS.rosterState);
      else window.localStorage.setItem(State.STORAGE_KEYS.rosterState, before);
      throw error;
    }
    return roster[index];
  }

  // Short office notes about contracts and availability, most urgent first.
  function concerns(roster = load()) {
    const out = [];
    for (const w of roster) {
      const s = status(w);
      if (s.code === "expired" || s.code === "injured" || s.code === "refusing" || s.code === "exhausted") out.push(s.reason);
    }
    for (const w of roster)
      if (w.contract.weeksLeft > 0 && w.contract.weeksLeft <= EXPIRING_WITHIN)
        out.push(`${w.name}'s contract ends in ${w.contract.weeksLeft} week${w.contract.weeksLeft === 1 ? "" : "s"}.`);
    return out;
  }

  window.RingmasterRoster = Object.freeze({
    RENEWAL_WEEKS,
    wageFor,
    withContract,
    signingContract,
    load,
    ensureContracts,
    status,
    bookingProblems,
    payroll,
    tickContracts,
    renewalOffer,
    renew,
    concerns,
    INJURY,
    injuryChance,
    injuriesFor,
    settleInjuries,
  });
})();
