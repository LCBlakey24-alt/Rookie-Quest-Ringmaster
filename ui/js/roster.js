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
  // INJURY.base percent, plus format and effort risk, plus more when worn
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
      effort = Sim.effortFor(segment),
      reasons = [];
    let chance = INJURY.base + typeRisk + effort.risk;
    if (typeRisk) reasons.push(`${segment.matchType} +${typeRisk}%`);
    if (effort.risk) reasons.push(`${effort.label} +${effort.risk}%`);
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

  function traits(w) {
    const uid = window.RingmasterTalent?.idOf(w) || w.id || "legacy:" + w.name.trim().toLowerCase();
    const roll = (field) => 25 + Sim.roll(uid + "/" + field) % 66;
    const ambition = w.personality === "Ambitious" ? 95 : roll("ambition");
    const ego = w.personality === "Arrogant" || /arrogant/i.test(w.role) ? 90 : roll("ego");
    const loyalty = w.personality === "Loyal" ? 95 : roll("loyalty");
    const professionalism = w.personality === "Professional" ? 95 : roll("professional");
    return { ambition, ego, loyalty, professionalism };
  }

  function demand(w) {
    if (w.contract.renewal?.week === State.getWeek()) return 0;
    const p = traits(w);
    return w.contract.weeksLeft <= 3 || w.exitRequest
      ? Math.max(w.contract.wage, Math.round(wageFor(w.popularity) * (1.01 + p.ambition/1800) / 10) * 10) : 0;
  }

  function renewalOffer(wrestler) {
    const w = withContract(wrestler),
      wage = demand(w) || Math.max(w.contract.wage, wageFor(w.popularity)),
      refuses = Number(w.morale ?? 60) < REFUSES_RENEWAL_BELOW;
    return {
      weeks: RENEWAL_WEEKS,
      wage,
      bonus: wage * 2,
      refuses,
      reason: refuses ? `${w.name} will not sign a new deal while morale is ${w.morale}.` : "",
    };
  }

  // All three extensions start paying the new wage immediately. The total
  // includes the weeks already under contract, not only the extra weeks.
  function renewalQuote(name) {
    if (!State.hasCampaign()) throw Error("Start a career before signing a contract.");
    if (!State.isCurrent()) throw Error("The career changed in another tab. Reload the roster.");
    if (State.liveShow()) throw Error("Finish the live GM broadcast before making changes.");
    const roster = load();
    const w = roster.find((worker) => worker.name === name);
    if (!w) throw Error("That wrestler is not on your roster.");
    const week = State.getWeek(), { wage, weeksLeft } = w.contract;
    if (w.contract.renewal?.week === week) throw Error(`${name} already renewed this week.`);
    const standard = renewalOffer(w);
    if (standard.refuses) throw Error(standard.reason);

    const { ambition, loyalty } = traits(w);
    // Talent who prefer flexibility accept a smaller raise on a short deal
    // and ask for more cash to commit for two seasons. Loyalty reverses it.
    const preference = ambition - loyalty >= 15 ? "flexibility"
      : loyalty - ambition >= 15 ? "security" : "balanced";
    const bias = preference === "flexibility" ? 1 : preference === "security" ? -1 : 0;
    const shortRaise = 15 - 3 * bias, longBonusWeeks = 3 + bias / 2;
    const cash = State.getCampaignState().cash;
    const payrollNow = payroll(roster).total;
    const offers = [
      {
        kind: "bridge", label: "Short term", weeks: 6,
        wage: Math.ceil(standard.wage * (100 + shortRaise) / 100),
        bonus: Math.ceil(standard.wage / 2),
      },
      { kind: "standard", label: "Standard", weeks: standard.weeks, wage: standard.wage, bonus: standard.bonus },
      {
        kind: "long", label: "Long term", weeks: 24,
        wage: standard.wage,
        bonus: Math.ceil(standard.wage * longBonusWeeks),
      },
    ].map((offer) => {
      const totalWeeks = weeksLeft + offer.weeks;
      const cost = offer.bonus + totalWeeks * offer.wage;
      return {
        ...offer, totalWeeks, lastWeek: week + totalWeeks - 1, cost,
        addedCost: cost - weeksLeft * wage,
        cashAfter: cash - offer.bonus,
        payrollAfter: payrollNow - (weeksLeft > 0 ? wage : 0) + offer.wage,
      };
    });
    return {
      revision: State.getRevision(), id: w.id || "", name, week, wage, weeksLeft,
      preference, ambition, loyalty, shortRaise, longBonusWeeks, cash, payrollNow, offers,
    };
  }

  // Recalculate at acceptance. The UI supplies a choice and the revision it
  // displayed, never prices, a new balance or an arbitrary number of weeks.
  function acceptRenewal(quote, kind) {
    return State.transaction(() => {
      if (quote?.revision !== State.getRevision())
        throw Error("This offer has expired. Check the latest terms on the roster.");
      const current = renewalQuote(quote.name);
      if (quote.id !== current.id) throw Error("The wrestler changed. Reopen the roster.");
      const offer = current.offers.find((o) => o.kind === kind);
      if (!offer) throw Error("Choose a renewal offer.");
      if (offer.cashAfter < 0)
        throw Error(`You cannot cover the $${offer.bonus.toLocaleString()} signing bonus.`);
      if (!Number.isSafeInteger(offer.lastWeek) || !Number.isSafeInteger(offer.totalWeeks)
          || !Number.isFinite(offer.cost) || !Number.isFinite(offer.payrollAfter))
        throw Error("Check the contract amount and duration before renewing.");
      const roster = load();
      const w = roster.find((worker) => worker.name === current.name);
      w.contract = {
        wage: offer.wage, weeksLeft: offer.totalWeeks,
        renewal: { week: current.week, kind, weeks: offer.weeks, bonus: offer.bonus },
      };
      const note = `Week ${current.week} · ${offer.weeks} more weeks at $${offer.wage.toLocaleString()} per week. Paid $${offer.bonus.toLocaleString()} to sign.`;
      w.notes = [...(Array.isArray(w.notes) ? w.notes : []), note].slice(-6);
      State.setRoster(roster);
      State.setCampaignState({ cash: offer.cashAfter });
      return w;
    });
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
    traits,
    demand,
    withContract,
    signingContract,
    load,
    ensureContracts,
    status,
    bookingProblems,
    payroll,
    tickContracts,
    renewalOffer,
    renewalQuote,
    acceptRenewal,
    renew: (name) => acceptRenewal(renewalQuote(name), "standard"),
    concerns,
    INJURY,
    injuryChance,
    injuriesFor,
    settleInjuries,
  });
})();
