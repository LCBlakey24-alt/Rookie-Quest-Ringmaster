/*
  The cost of keeping the doors open, and what happens when the money runs out.

  Every show carries fixed running costs on top of venue hire and payroll.
  Merchandise is earned per fan in the building, more when the show is good.
  Cash can fall below zero: the overdraft charges interest each show, and after
  FORECLOSURE_WEEKS shows in a row ended in the red the bank closes the career.

  A promotion in trouble has three ways to fight back, each with a cost:
  a bank loan (repaid with interest out of every show), a wage cut (the whole
  locker room's morale drops) and releasing a wrestler (severance now, a
  smaller payroll after).

  preview() is pure and is what the board and report quote. commit() is called
  once, by settlement, after the night's cash has been applied.
*/
(function () {
  const State = window.RingmasterState;

  // Running costs scale with the building: a hall needs a smaller crew.
  const RUNNING_COSTS = Object.freeze({ hall: 3000, home: 12000, civic: 16000, special: 24000, weekly: 12000 }),
    MERCH_PER_HEAD = Object.freeze({ strong: 6, steady: 3, weak: 1 }),
    OVERDRAFT_RATE = 0.05,
    FORECLOSURE_WEEKS = 4,
    // Rescue options open once cash falls below this.
    TROUBLE_BELOW = 25000,
    LOAN = Object.freeze({ amount: 50000, repay: 60000, payment: 4000 }),
    WAGE_CUT = Object.freeze({ share: 0.2, morale: 10, companyMorale: 8, cooldownWeeks: 8 }),
    SEVERANCE_WEEKS = 2;
  const money = (n) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");

  const read = () => {
    const saved = State.readJson(State.STORAGE_KEYS.finance, {}) || {};
    const loan = saved.loan && Number(saved.loan.balance) > 0
      ? { balance: Math.round(Number(saved.loan.balance)), payment: Math.round(Number(saved.loan.payment) || LOAN.payment), takenWeek: Number(saved.loan.takenWeek) || 0 }
      : null;
    return {
      weeksInRed: Math.max(0, Number(saved.weeksInRed) || 0),
      borrowedTotal: Number.isSafeInteger(saved.borrowedTotal) && saved.borrowedTotal >= 0 ? saved.borrowedTotal : 0,
      loan,
      wageCutWeek: saved.wageCutWeek != null && Number.isFinite(Number(saved.wageCutWeek)) ? Number(saved.wageCutWeek) : null,
      released: Array.isArray(saved.released) ? saved.released : [],
    };
  };
  const write = (patch) => State.writeJson(State.STORAGE_KEYS.finance, { ...read(), ...patch });
  const runningCosts = (date) => (date?.special ? RUNNING_COSTS.special : RUNNING_COSTS[date?.venueId] || RUNNING_COSTS.weekly);
  const band = (overall) => (overall >= 75 ? "strong" : overall < 55 ? "weak" : "steady");
  function merchandise(attendance, overall) {
    const perHead = MERCH_PER_HEAD[band(Number(overall) || 0)];
    return { perHead, amount: Math.max(0, Math.round(Number(attendance) || 0)) * perHead };
  }
  const interest = (cash) => (cash < 0 ? Math.round(-cash * OVERDRAFT_RATE) : 0);
  const loanPayment = (loan = read().loan) => (loan ? Math.min(loan.payment, loan.balance) : 0);

  // The night's fixed costs, merchandise, interest and loan repayment.
  // `overall` may be omitted on the booking board, where the show has not
  // happened: merchandise is then quoted at the steady rate.
  function preview(date, attendance, overall, cash = State.getCampaignState().cash) {
    const costs = runningCosts(date),
      merch = merchandise(attendance, overall ?? 60),
      owed = interest(cash),
      repay = loanPayment(),
      notes = [
        `Running costs: ${money(costs)} for crew, production, insurance and the office.`,
        `Merchandise: ${money(merch.amount)} from ${Math.round(attendance).toLocaleString("en-US")} fans at ${money(merch.perHead)} a head.`,
      ];
    if (owed) notes.push(`Overdraft interest: ${money(owed)} on a balance of ${money(cash)}.`);
    if (repay) notes.push(`Loan repayment: ${money(repay)} (${money(read().loan.balance - repay)} still owed after tonight).`);
    return { runningCosts: costs, merchandise: merch.amount, perHead: merch.perHead, interest: owed, loanPayment: repay, net: merch.amount - costs - owed - repay, notes };
  }

  // Use the same steady-show estimate on the booking board and in the office.
  // Performance-based bonuses, ad spend already paid and incidents are excluded.
  function forecast(date, card) {
    const gate = window.RingmasterCalendar.projection(date, State.getCampaignState());
    const payroll = window.RingmasterRoster.payroll();
    const finance = preview(date, gate.attendance);
    const tv = window.RingmasterTv.preview(date.week);
    const sponsors = window.RingmasterSponsors;
    const deals = card.map(s => sponsors.byId(s.sponsorId)).filter(Boolean);
    // What was sold at ringside, as { place: brand } and deal by deal.
    const ringside = sponsors.sold(date.week), ringsideDeals = sponsors.deals(date.week);
    const history = State.getShowHistory();
    const sponsorTotal = deals.reduce((sum, deal) =>
      sum + sponsors.quote(deal, gate.attendance, "segment", history), 0)
      + sponsors.worth(ringsideDeals, gate.attendance, history);
    const setup = State.getStaffSetup().productionSetup;
    const production = window.RingmasterSim.productionShowEffects(card, setup);
    const productionPackageCost = production.productionCost + production.overrunFine;
    const moduleHire = window.RingmasterProductionInventory.preview(date).hireCost;
    // The stage, its lights and the fireworks.
    const staging = window.RingmasterStaging.preview(date);
    const productionCost = productionPackageCost + moduleHire + staging.cost;
    const due = gate.net - payroll.total + finance.net + (tv?.fee || 0) - productionCost;
    return { gate, payroll, finance, tv, productionCost, productionPackageCost, moduleHire, staging, deals, ringside, ringsideDeals, sponsorTotal, due, net: due + sponsorTotal };
  }

  function status(cash = State.getCampaignState().cash, weeksInRed = read().weeksInRed) {
    if (weeksInRed >= FORECLOSURE_WEEKS)
      return { code: "insolvent", weeksInRed, weeksLeft: 0, note: `The bank has called in the overdraft after ${weeksInRed} shows in the red. This career is over.` };
    if (cash < 0) {
      const weeksLeft = FORECLOSURE_WEEKS - weeksInRed;
      return { code: "overdrawn", weeksInRed, weeksLeft, note: `Overdrawn by ${money(-cash)}. Interest of ${money(interest(cash))} is charged at the next show. End ${weeksLeft} more show${weeksLeft === 1 ? "" : "s"} in the red and the bank closes the promotion.` };
    }
    return { code: "solvent", weeksInRed: 0, weeksLeft: FORECLOSURE_WEEKS, note: "" };
  }
  const bookingProblems = () => (status().code === "insolvent" ? [status().note] : []);
  const inTrouble = (cash = State.getCampaignState().cash) => cash < TROUBLE_BELOW;

  // Called once per settled show, after the night's cash has been applied.
  function commit() {
    const cash = State.getCampaignState().cash,
      before = read(),
      weeksInRed = cash < 0 ? before.weeksInRed + 1 : 0,
      repay = loanPayment(before.loan),
      loan = before.loan && before.loan.balance - repay > 0 ? { ...before.loan, balance: before.loan.balance - repay } : null;
    write({ weeksInRed, loan });
    return status(cash, weeksInRed);
  }

  // ---- Ways out of trouble ------------------------------------------------
  function loanOffer() {
    const f = read(), st = status();
    if (st.code === "insolvent") return { available: false, reason: "The bank has closed the promotion." };
    if (f.loan) return { available: false, reason: `You still owe ${money(f.loan.balance)} on the last loan.` };
    if (!inTrouble()) return { available: false, reason: `The bank only lends to promotions with less than ${money(TROUBLE_BELOW)} in the bank.` };
    return { available: true, ...LOAN, shows: Math.ceil(LOAN.repay / LOAN.payment), reason: "" };
  }
  function takeLoan() {
    const offer = loanOffer();
    if (!offer.available) throw new Error(offer.reason);
    const campaign = State.getCampaignState();
    write({ loan: { balance: LOAN.repay, payment: LOAN.payment, takenWeek: State.getWeek() }, borrowedTotal: read().borrowedTotal + LOAN.amount });
    State.setCampaignState({ ...campaign, cash: campaign.cash + LOAN.amount });
    return read().loan;
  }

  function wageCutOffer(roster = State.getRoster()) {
    const f = read(), week = State.getWeek();
    const Roster = window.RingmasterRoster;
    const contracted = Roster ? Roster.load().filter((w) => w.contract.weeksLeft > 0) : [];
    const saving = contracted.reduce((sum, w) => sum + Math.round(w.contract.wage * WAGE_CUT.share), 0);
    if (status().code === "insolvent") return { available: false, saving, reason: "The bank has closed the promotion." };
    if (!inTrouble()) return { available: false, saving, reason: `Wages can only be cut when there is less than ${money(TROUBLE_BELOW)} in the bank.` };
    if (f.wageCutWeek !== null && week - f.wageCutWeek < WAGE_CUT.cooldownWeeks)
      return { available: false, saving, reason: `Wages were cut in Week ${f.wageCutWeek}. The locker room will not accept another cut before Week ${f.wageCutWeek + WAGE_CUT.cooldownWeeks}.` };
    if (!contracted.length) return { available: false, saving, reason: "Nobody is under contract." };
    return { available: true, saving, share: WAGE_CUT.share, morale: WAGE_CUT.morale, reason: "" };
  }
  function cutWages() {
    const offer = wageCutOffer();
    if (!offer.available) throw new Error(offer.reason);
    const Roster = window.RingmasterRoster, week = State.getWeek();
    const roster = Roster.load().map((w) =>
      w.contract.weeksLeft > 0
        ? {
            ...w,
            contract: { ...w.contract, wage: Math.round(w.contract.wage * (1 - WAGE_CUT.share)) },
            morale: State.clamp(Number(w.morale ?? 60) - WAGE_CUT.morale),
            notes: [...(w.notes || []), `Week ${week}: wage cut by ${Math.round(WAGE_CUT.share * 100)}%.`].slice(-6),
          }
        : w,
    );
    State.setRoster(roster);
    const campaign = State.getCampaignState();
    State.setCampaignState({ ...campaign, morale: campaign.morale - WAGE_CUT.companyMorale });
    write({ wageCutWeek: week });
    return offer.saving;
  }

  function releaseOffer(name) {
    const Roster = window.RingmasterRoster;
    const w = Roster.load().find((x) => x.name === name);
    if (!w) return { available: false, reason: "That wrestler is not on your roster." };
    const titles = State.getTitles().filter((t) => t.status !== "Vacant" && t.status !== "Retired");
    const holds = titles.find((t) => State.holders(t).some(n => n.toLowerCase() === name.toLowerCase()));
    if (holds) return { available: false, reason: `${name} holds the ${holds.name}. Take the title off them first.` };
    const card = State.getBookingCard();
    if (card.some((s) => (window.RingmasterSim?.splitParticipants(s.participants) || []).some((n) => n.toLowerCase() === name.toLowerCase())))
      return { available: false, reason: `${name} is booked on the current card.` };
    const severance = w.contract.weeksLeft > 0 ? w.contract.wage * Math.min(SEVERANCE_WEEKS, w.contract.weeksLeft) : 0;
    if (State.getCampaignState().cash < severance && severance > 0 && !inTrouble())
      return { available: false, reason: `You cannot cover ${money(severance)} in severance.` };
    return { available: true, name, severance, saving: w.contract.weeksLeft > 0 ? w.contract.wage : 0, reason: "" };
  }
  // Severance may take the promotion further into the red; the point is the
  // smaller payroll from the next show on.
  function release(name) {
    const offer = releaseOffer(name);
    if (!offer.available) throw new Error(offer.reason);
    const roster = State.getRoster();
    const gone = roster.find((w) => w.name === name);
    State.setRoster(
      roster
        .filter((w) => w.name !== name)
        .map((w) => ({ ...w, morale: State.clamp(Number(w.morale ?? 60) - 2) })),
    );
    const campaign = State.getCampaignState();
    State.setCampaignState({ ...campaign, cash: campaign.cash - offer.severance });
    write({ released: [...read().released, { name, id: gone?.id || "", week: State.getWeek(), severance: offer.severance }] });
    return offer;
  }

  window.RingmasterFinance = {
    RUNNING_COSTS, MERCH_PER_HEAD, OVERDRAFT_RATE, FORECLOSURE_WEEKS, TROUBLE_BELOW, LOAN, WAGE_CUT, SEVERANCE_WEEKS,
    read, runningCosts, merchandise, interest, loanPayment, preview, forecast, status, bookingProblems, inTrouble, commit,
    loanOffer, wageCutOffer, releaseOffer, money,
    takeLoan: () => State.transaction(takeLoan),
    cutWages: () => State.transaction(cutWages),
    release: (name) => State.transaction(() => release(name)),
  };
})();
