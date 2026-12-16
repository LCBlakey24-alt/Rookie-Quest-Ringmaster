/*
  Ringmaster backstage inbox.

  Messages are raised only from saved events: completed shows in the history,
  the roster as it stands and the calendar. Answering one can create a
  commitment, which the next shows either keep or break. Both the answer and
  the outcome stay on the message as a dated record.
*/
(function () {
  const State = window.RingmasterState,
    Sim = window.RingmasterSim,
    Roster = window.RingmasterRoster;
  const PROMISE_WEEKS = 2,
    QUIET_WEEKS = 4,
    MAX_NEW_PER_SHOW = 2,
    KEEP = 100;

  const same = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
  const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const money = (n) => "$" + Math.abs(Math.round(n)).toLocaleString();

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.inbox, null);
    return Array.isArray(saved?.messages) ? saved.messages : [];
  }
  const write = (messages) =>
    State.writeJson(State.STORAGE_KEYS.inbox, { messages: messages.slice(0, KEEP) });

  const showsNewestFirst = () =>
    [...State.getShowHistory()].sort((a, b) => Number(b.week) - Number(a.week));

  // Every saved appearance of a wrestler, newest first.
  function appearances(name, shows = showsNewestFirst()) {
    const out = [],
      id = window.RingmasterTalent ? window.RingmasterTalent.resolve(name, Roster.load()) : "";
    for (const show of shows)
      for (const segment of Array.isArray(show.card) ? show.card : []) {
        const names = Sim.splitParticipants(segment.participants),
          ids = Array.isArray(segment.participantIds) ? segment.participantIds : [];
        // A saved ID is the record; the name is only the fallback for shows saved before IDs.
        if (!(id && ids.includes(id)) && !names.some((n) => same(n, name))) continue;
        const isMatch = segment.type === "Match",
          draw = /no contest|time limit/i.test(segment.finish || "") || !segment.winner || segment.winner === "—";
        out.push({
          week: Number(show.week),
          segment: segment.name,
          isMatch,
          result: !isMatch ? "appeared" : draw ? "draw" : (id && segment.winnerId ? segment.winnerId === id : same(segment.winner, name)) ? "win" : "loss",
          opponent: names.filter((n) => !same(n, name)).join(" and "),
          finish: segment.finish || "",
          winner: segment.winner || "",
        });
      }
    return out;
  }

  function effectOnWrestler(name, moraleDelta, note) {
    const roster = Roster.load(),
      w = roster.find((x) => same(x.name, name));
    if (!w) return;
    w.morale = State.clamp(Number(w.morale ?? 60) + moraleDelta);
    w.notes = [...(Array.isArray(w.notes) ? w.notes : []), note].slice(-6);
    State.setRoster(roster);
  }
  function effectOnCash(delta) {
    const campaign = State.getCampaignState();
    State.setCampaignState({ ...campaign, cash: Math.max(0, campaign.cash + delta) });
  }

  // ---- what each kind of message offers --------------------------------
  const KINDS = {
    streak: {
      options(message, gm) {
        return [
          gm
            ? { id: "promise", label: `Promise a featured match within ${PROMISE_WEEKS} weeks`, morale: 3, commitment: "match" }
            : { id: "promise", label: `Promise a win within ${PROMISE_WEEKS} weeks`, morale: 3, commitment: "win" },
          { id: "explain", label: "Explain the plan, promise nothing", morale: -2 },
          { id: "dismiss", label: "Tell them to earn it", morale: -6 },
        ];
      },
      ignored: { morale: -5 },
      kept: { morale: 6 },
      broken: { morale: -10 },
    },
    dates: {
      options() {
        return [
          { id: "promise", label: `Guarantee an appearance within ${PROMISE_WEEKS} weeks`, morale: 2, commitment: "appearance" },
          { id: "decline", label: "No guarantees", morale: -4 },
        ];
      },
      ignored: { morale: -4 },
      kept: { morale: 4 },
      broken: { morale: -8 },
    },
    plan: {
      options() {
        return [
          { id: "promise", label: "Commit to a profitable next show", commitment: "profit" },
          { id: "decline", label: "Ask for patience", cash: -2000 },
        ];
      },
      ignored: { cash: -2000 },
      kept: { cash: 5000 },
      broken: { cash: -5000 },
    },
  };

  function optionsFor(message) {
    return KINDS[message.type].options(message, State.getCareerMode() === "gm");
  }

  function applyEffect(message, effect, why) {
    if (!effect) return "";
    if (effect.morale && message.about) {
      effectOnWrestler(message.about, effect.morale, `Week ${State.getWeek()}: ${why}. Morale ${effect.morale > 0 ? "+" : ""}${effect.morale}.`);
      return `${message.about}'s morale ${effect.morale > 0 ? "rose" : "fell"} by ${Math.abs(effect.morale)}.`;
    }
    if (effect.cash) {
      effectOnCash(effect.cash);
      return effect.cash > 0
        ? `The owner released ${money(effect.cash)} of extra budget.`
        : `The owner cut ${money(effect.cash)} from your budget.`;
    }
    return "";
  }

  // ---- answering ---------------------------------------------------------
  function answer(messageId, optionId) {
    const messages = read(),
      message = messages.find((m) => m.id === messageId);
    if (!message) throw new Error("That message no longer exists.");
    if (message.status !== "open") throw new Error("That message has already been dealt with.");
    const option = optionsFor(message).find((o) => o.id === optionId);
    if (!option) throw new Error("That reply is not available.");
    const week = State.getWeek();
    message.status = "answered";
    message.decision = { optionId, label: option.label, week };
    const effect = applyEffect(message, option, `you replied "${option.label}"`);
    message.record = [...(message.record || []), { week, text: `You replied: ${option.label}.${effect ? " " + effect : ""}` }];
    if (option.commitment)
      message.commitment = { kind: option.commitment, byWeek: week + PROMISE_WEEKS - 1, status: "pending" };
    write(messages);
    return message;
  }

  // ---- commitments: judged on the show that was actually saved ----------
  function commitmentKept(message, show) {
    const mine = appearances(message.about || "", [show]);
    switch (message.commitment.kind) {
      case "win":
        return mine.some((a) => a.result === "win");
      case "match":
        return mine.some((a) => a.isMatch);
      case "appearance":
        return mine.length > 0;
      case "profit":
        return Number(show.fallout?.cash || 0) > 0;
      default:
        return false;
    }
  }
  const COMMITMENT_TEXT = {
    win: (m) => `${m.about} needs a win by Week ${m.commitment.byWeek}.`,
    match: (m) => `${m.about} needs a match by Week ${m.commitment.byWeek}.`,
    appearance: (m) => `${m.about} needs to appear on a show by Week ${m.commitment.byWeek}.`,
    profit: (m) => `The owner expects a profitable show by Week ${m.commitment.byWeek}.`,
  };
  const pendingCommitments = () =>
    read()
      .filter((m) => m.commitment?.status === "pending")
      .map((m) => ({ id: m.id, about: m.about || "", kind: m.commitment.kind, byWeek: m.commitment.byWeek, text: COMMITMENT_TEXT[m.commitment.kind](m) }));

  // ---- raising new messages from saved events ---------------------------
  function recentlyRaised(messages, type, about, week) {
    return messages.some(
      (m) =>
        m.type === type &&
        same(m.about, about) &&
        (m.status === "open" || m.commitment?.status === "pending" || week - Number(m.week) < QUIET_WEEKS),
    );
  }

  function candidates(week, messages) {
    const out = [],
      shows = showsNewestFirst(),
      roster = Roster.load().filter((w) => w.contract.weeksLeft > 0);
    for (const w of roster) {
      const matches = appearances(w.name, shows).filter((a) => a.isMatch && a.result !== "draw");
      if (matches.length >= 2 && matches[0].result === "loss" && matches[1].result === "loss" && !recentlyRaised(messages, "streak", w.name, week))
        out.push({
          id: `msg-${week}-streak-${slug(w.name)}`,
          type: "streak",
          week,
          from: w.name,
          about: w.name,
          subject: "Two losses in a row",
          body: "I have lost my last two matches. I need to know where this is going.",
          evidence: matches.slice(0, 2).map((a) => ({ week: a.week, text: `Lost to ${a.winner} in ${a.segment} (${a.finish || "finish not recorded"}).` })),
        });
    }
    if (shows.length >= 2)
      for (const w of roster) {
        const last = appearances(w.name, shows)[0],
          idleSince = last ? last.week : 0;
        if (Number(w.momentum || 0) >= 50 && week - idleSince >= 2 && !recentlyRaised(messages, "dates", w.name, week))
          out.push({
            id: `msg-${week}-dates-${slug(w.name)}`,
            type: "dates",
            week,
            from: `${w.name}'s agent`,
            about: w.name,
            subject: "Guaranteed dates",
            body: `${w.name} is being paid ${money(w.contract.wage)} a week to sit at home. I want a guaranteed date.`,
            evidence: [
              last
                ? { week: last.week, text: `Last used in ${last.segment}.` }
                : { week, text: `Not used on any of your ${shows.length} shows.` },
            ],
          });
      }
    const lastShow = shows[0];
    if (State.getCareerMode() === "gm" && lastShow && Number(lastShow.fallout?.cash || 0) < 0 && !recentlyRaised(messages, "plan", "", week))
      out.push({
        id: `msg-${week}-plan`,
        type: "plan",
        week,
        from: "The owner",
        about: "",
        subject: "I want a costed plan",
        body: "That show lost money. Tell me how the next one pays for itself.",
        evidence: [
          {
            week: Number(lastShow.week),
            text:
              `The show lost ${money(lastShow.fallout.cash)}` +
              (lastShow.calendar
                ? `: gate ${money(lastShow.calendar.gate)}, venue hire ${money(lastShow.calendar.hireDue)}, payroll ${money(lastShow.calendar.payroll || 0)}.`
                : "."),
          },
        ],
      });
    return out;
  }

  // Called once, inside settlement, after the show is in the history.
  function afterShow(week) {
    const show = State.getShowHistory().find((entry) => Number(entry.week) === Number(week));
    if (!show) return { resolved: [], ignored: [], raised: [] };
    const messages = read(),
      resolved = [],
      ignored = [];
    for (const message of messages) {
      if (message.commitment?.status === "pending") {
        const kept = commitmentKept(message, show);
        if (!kept && week < message.commitment.byWeek) continue;
        message.commitment.status = kept ? "kept" : "broken";
        message.commitment.resolvedWeek = week;
        const effect = applyEffect(message, KINDS[message.type][kept ? "kept" : "broken"], kept ? "a promise was kept" : "a promise was broken");
        message.record = [...(message.record || []), { week, text: `${kept ? "Promise kept" : "Promise broken"} on the Week ${week} show. ${effect}` }];
        resolved.push(message.id);
      } else if (message.status === "open" && Number(message.week) < Number(week)) {
        // Raised after an earlier show and still unanswered when this one ran.
        message.status = "ignored";
        const effect = applyEffect(message, KINDS[message.type].ignored, "a message went unanswered");
        message.record = [...(message.record || []), { week, text: `No reply before the Week ${week} show. ${effect}` }];
        ignored.push(message.id);
      }
    }
    const raised = candidates(Number(week), messages).slice(0, MAX_NEW_PER_SHOW);
    for (const message of raised) messages.unshift({ ...message, status: "open", record: [] });
    write(messages);
    return { resolved, ignored, raised: raised.map((m) => m.id) };
  }

  window.RingmasterInbox = Object.freeze({
    PROMISE_WEEKS,
    read,
    open: () => read().filter((m) => m.status === "open"),
    optionsFor,
    answer,
    appearances,
    pendingCommitments,
    afterShow,
  });
})();
