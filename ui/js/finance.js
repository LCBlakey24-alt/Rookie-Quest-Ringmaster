/*
  The cost of keeping the doors open, and what happens when the money runs out.

  Every show carries fixed running costs on top of venue hire and payroll.
  Merchandise is earned per fan in the building, more when the show is good.
  Cash can fall below zero: the overdraft charges interest each show, and after
  FORECLOSURE_WEEKS shows in a row ended in the red the bank closes the career.

  preview() is pure and is what the board and report quote. commit() is called
  once, by settlement, after the night's cash has been applied.
*/
(function () {
  const State = window.RingmasterState;

  const RUNNING_COSTS = Object.freeze({ weekly: 12000, special: 24000 }),
    MERCH_PER_HEAD = Object.freeze({ strong: 6, steady: 3, weak: 1 }),
    OVERDRAFT_RATE = 0.05,
    FORECLOSURE_WEEKS = 4;
  const money = (n) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");

  const read = () => {
    const saved = State.readJson(State.STORAGE_KEYS.finance, {});
    return { weeksInRed: Math.max(0, Number(saved?.weeksInRed) || 0) };
  };
  const runningCosts = (date) => (date?.special ? RUNNING_COSTS.special : RUNNING_COSTS.weekly);
  const band = (overall) => (overall >= 75 ? "strong" : overall < 55 ? "weak" : "steady");
  function merchandise(attendance, overall) {
    const perHead = MERCH_PER_HEAD[band(Number(overall) || 0)];
    return { perHead, amount: Math.max(0, Math.round(Number(attendance) || 0)) * perHead };
  }
  const interest = (cash) => (cash < 0 ? Math.round(-cash * OVERDRAFT_RATE) : 0);

  // The night's fixed costs and merchandise. `overall` may be omitted on the
  // booking board, where the show has not happened: merchandise is then quoted
  // at the steady rate.
  function preview(date, attendance, overall, cash = State.getCampaignState().cash) {
    const costs = runningCosts(date),
      merch = merchandise(attendance, overall ?? 60),
      owed = interest(cash),
      notes = [
        `Running costs: ${money(costs)} for crew, production, insurance and the office.`,
        `Merchandise: ${money(merch.amount)} from ${Math.round(attendance).toLocaleString("en-US")} fans at ${money(merch.perHead)} a head.`,
      ];
    if (owed) notes.push(`Overdraft interest: ${money(owed)} on a balance of ${money(cash)}.`);
    return { runningCosts: costs, merchandise: merch.amount, perHead: merch.perHead, interest: owed, net: merch.amount - costs - owed, notes };
  }

  function status(cash = State.getCampaignState().cash, weeksInRed = read().weeksInRed) {
    if (weeksInRed >= FORECLOSURE_WEEKS)
      return { code: "insolvent", weeksInRed, weeksLeft: 0, note: `The bank has called in the overdraft after ${weeksInRed} shows in the red. This career is over. Start a new promotion from the main menu.` };
    if (cash < 0) {
      const weeksLeft = FORECLOSURE_WEEKS - weeksInRed;
      return { code: "overdrawn", weeksInRed, weeksLeft, note: `Overdrawn by ${money(-cash)}. Interest of ${money(interest(cash))} is charged at the next show. End ${weeksLeft} more show${weeksLeft === 1 ? "" : "s"} in the red and the bank closes the promotion.` };
    }
    return { code: "solvent", weeksInRed: 0, weeksLeft: FORECLOSURE_WEEKS, note: "" };
  }
  const bookingProblems = () => (status().code === "insolvent" ? [status().note] : []);

  // Called once per settled show, after the night's cash has been applied.
  function commit() {
    const cash = State.getCampaignState().cash,
      weeksInRed = cash < 0 ? read().weeksInRed + 1 : 0;
    State.writeJson(State.STORAGE_KEYS.finance, { weeksInRed });
    return status(cash, weeksInRed);
  }

  window.RingmasterFinance = { RUNNING_COSTS, MERCH_PER_HEAD, OVERDRAFT_RATE, FORECLOSURE_WEEKS, read, runningCosts, merchandise, interest, preview, status, bookingProblems, commit, money };
})();
