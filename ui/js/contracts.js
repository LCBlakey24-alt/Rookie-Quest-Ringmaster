// The roster's quick renewal and the comparison share the same costed offers.
(() => {
  const State = window.RingmasterState,
    Roster = window.RingmasterRoster;
  const esc = State.escapeHtml;
  const money = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("en-US");
  function actions(w) {
    const name = esc(w.name),
      o = Roster.renewalOffer(w);
    const signed = w.contract.renewal?.week === State.getWeek();
    const label = signed ? "Renewed" : o.refuses ? "Won’t re-sign" : "Renew";
    const title = signed
      ? "Renewed this week"
      : o.reason || `${o.weeks} more weeks at ${money(o.wage)} a week. Pay ${money(o.bonus)} now.`;
    const disabled = signed || o.refuses || !State.hasCampaign() ? "disabled" : "";
    return `<div class="contract-actions">
      <button class="secondary" data-renew="${name}" ${disabled} title="${esc(title)}"
        aria-label="${label} · ${name}">${label}</button>
      <button class="secondary" data-compare="${name}" ${disabled}
        aria-label="Compare deals for ${name}">Compare deals</button>
    </div>`;
  }

  const priorities = {
    flexibility: "Prefers flexibility.",
    security: "Values security.",
    balanced: "Open to either term.",
  };
  function sheet(q) {
    const portrait = window.RingmasterTalent.portraitStyle(q.id);
    return `<header>
      <span class="talent-face" aria-hidden="true" style="${esc(portrait)}"></span>
      <div><small>Contract talks · Week ${q.week}</small><h2 id="contractName">${esc(q.name)}</h2>
        <span>${
          q.weeksLeft
            ? q.weeksLeft +
              (q.weeksLeft === 1 ? " week left" : " weeks left") +
              " at " +
              money(q.wage) +
              " a week"
            : "Expired · Last wage " + money(q.wage) + " a week"
        }</span>
      </div>
      <form method="dialog"><button class="secondary">Close</button></form>
    </header>
    <div class="deal-priority"><b>Ambition ${q.ambition} · Loyalty ${q.loyalty}</b>
      <span>${priorities[q.preference]} Asks for ${q.shortRaise}% above standard pay on a short deal or a bonus of ${q.longBonusWeeks} weeks’ pay on a long one.</span></div>
    <div class="deal-options" role="group" aria-label="Choose an extension">
      ${q.offers
        .map(
          (o) => `<button type="button" data-offer="${o.kind}" aria-pressed="false">
        <span class="deal-label">${o.label}</span>
        <strong>+${o.weeks} weeks</strong>
        <span>Pay now <b>${money(o.bonus)}</b></span>
        <span>Per week <b>${money(o.wage)}</b></span>
        <span>New term <b>${o.totalWeeks} weeks</b></span>
      </button>`,
        )
        .join("")}
    </div>
    <div id="dealProjection" aria-live="polite"></div>
    <div class="deal-sign">
      <span id="dealFeedback" role="status"></span>
      <button id="acceptDeal" class="primary"></button>
    </div>`;
  }

  function install(grid, refresh) {
    const dialog = document.createElement("dialog");
    dialog.id = "contractTalks";
    dialog.setAttribute("aria-labelledby", "contractName");
    document.body.append(dialog);
    const notice = document.getElementById("renewalNotice");
    let signing = false;
    async function sign(q, o, target) {
      if (signing) return;
      signing = true;
      target.disabled = true;
      const commit = () => Roster.acceptRenewal(q, o.kind);
      try {
        if (navigator.locks) await navigator.locks.request("ringmaster-career", commit);
        else commit();
      } catch (err) {
        target.disabled = false;
        const feedback = dialog.open ? dialog.querySelector("#dealFeedback") : notice;
        feedback.textContent = err.message;
        feedback.scrollIntoView({ block: "nearest" });
        return;
      } finally {
        signing = false;
      }
      if (dialog.open) dialog.close();
      refresh();
      notice.textContent = `${q.name} signed through Week ${o.lastWeek}. Paid ${money(o.bonus)} today. Weekly payroll is now ${money(o.payrollAfter)}.`;
      const next = Array.from(grid.querySelectorAll("[data-renew]")).find((b) => b.dataset.renew === q.name);
      next?.closest("tr").scrollIntoView({ block: "nearest" });
    }

    function compare(q) {
      dialog.innerHTML = sheet(q);
      const accept = dialog.querySelector("#acceptDeal");
      const buttons = dialog.querySelectorAll("[data-offer]");
      function choose(o) {
        buttons.forEach((b) => b.setAttribute("aria-pressed", b.dataset.offer === o.kind));
        dialog.querySelector("#dealProjection").innerHTML = `<div class="deal-ledger">
          <div><small>Cash after bonus</small><b>${money(q.cash)} → <span class="${o.cashAfter < 0 ? "bad" : ""}">${money(o.cashAfter)}</span></b></div>
          <div><small>Weekly payroll</small><b>${money(q.payrollNow)} → ${money(o.payrollAfter)}</b></div>
          <div><small>Cost through Week ${o.lastWeek}</small><b>${money(o.cost)}</b></div>
        </div>
        <p>Includes the signing bonus and all ${o.totalWeeks} weeks of pay.${q.weeksLeft ? " The new wage starts this week, adding " + money(o.addedCost) + " in total beyond the current deal." : ""}</p>`;
        dialog.querySelector("#dealFeedback").textContent =
          o.cashAfter < 0
            ? `You need another ${money(-o.cashAfter)} to cover the signing bonus.`
            : `Sign through Week ${o.lastWeek} at ${money(o.wage)} a week.`;
        accept.textContent = `Sign · Pay ${money(o.bonus)} now`;
        accept.disabled = o.cashAfter < 0 || signing;
        accept.onclick = () => sign(q, o, accept);
      }
      buttons.forEach((b, i) => (b.onclick = () => choose(q.offers[i])));
      choose(q.offers.find((o) => o.kind === "standard"));
      dialog.showModal();
      dialog.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    }

    grid.addEventListener("click", (event) => {
      const b = event.target.closest("[data-renew], [data-compare]");
      if (!b || signing || b.disabled) return;
      notice.textContent = "";
      try {
        const q = Roster.renewalQuote(b.dataset.renew || b.dataset.compare);
        if (b.dataset.compare) return compare(q);
        const o = q.offers.find((offer) => offer.kind === "standard");
        if (o.cashAfter < 0) {
          notice.textContent = `You need another ${money(-o.cashAfter)} for a standard renewal. Compare deals for a smaller up-front bonus.`;
          notice.scrollIntoView({ block: "nearest" });
          return;
        }
        if (
          confirm(
            `Renew ${q.name} for ${o.weeks} more weeks through Week ${o.lastWeek}?\n\n` +
              `Pay ${money(o.bonus)} now, then ${money(o.wage)} per week for all ${o.totalWeeks} weeks.\n` +
              `Cash after signing ${money(o.cashAfter)}\nWeekly payroll ${money(o.payrollAfter)}\nTotal cost ${money(o.cost)}`,
          )
        )
          sign(q, o, b);
      } catch (err) {
        notice.textContent = err.message;
      }
    });
  }
  window.RingmasterContracts = Object.freeze({ actions, install });
})();
