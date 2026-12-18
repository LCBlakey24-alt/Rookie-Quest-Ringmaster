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
  const uid = (w) => w.id || "legacy:" + w.name.trim().toLowerCase();
  const belongsTo = (w, m) => (m.uid ? uid(w) === m.uid : same(w.name, m.about));
  const find = (roster, m) => roster.find((w) => belongsTo(w, m));
  const money = (n) => "$" + Math.abs(Math.round(n)).toLocaleString();

  function read() {
    const saved = State.readJson(State.STORAGE_KEYS.inbox, null);
    const messages = Array.isArray(saved?.messages) ? saved.messages : [];
    // A previous version slugified names, so Ana A and Ana-A could share a
    // reply button. Repair collisions locally, persisting only on a real edit.
    const seen = new Set();
    for (const m of messages) {
      const base = m.id;
      for (let n = 2; seen.has(m.id); n++) m.id = base + "-" + n;
      seen.add(m.id);
    }
    return messages;
  }
  const write = (messages) =>
    State.writeJson(State.STORAGE_KEYS.inbox, { messages: messages.slice(0, KEEP) });

  const showsNewestFirst = () => [...State.getShowHistory()].sort((a, b) => Number(b.week) - Number(a.week));

  // Index a run of shows once for the entire roster. Within a night the
  // closing match is the newest result, even when someone works twice.
  function eventIndex(shows, roster, saved = true) {
    const ids = new Map(roster.map((w) => [w.name.toLowerCase(), uid(w)]));
    const key = (n) => ids.get(n.toLowerCase()) || "legacy:" + n.toLowerCase();
    const events = new Map();
    for (const show of shows) {
      const card = Array.isArray(show.card) ? show.card : [];
      let lastMatch = true;
      for (let i = card.length - 1; i >= 0; i--) {
        const s = card[i];
        if (!s) continue;
        const names = Sim.splitParticipants(s.participants);
        const entrants = names.map((name, n) => (saved && s.participantIds?.[n]) || key(name));
        const match = s.type === "Match";
        const draw = /no contest|time limit/i.test(s.finish || "") || !s.winner || s.winner === "—";
        const winner = String(s.winner || "").trim();
        const winners =
          Array.isArray(s.winnerIds) && s.winnerIds.length
            ? s.winnerIds
            : [s.winnerId || entrants[names.findIndex((n) => same(n, winner))] || key(winner)];
        entrants.forEach((id, n) => {
          if (!events.has(id)) events.set(id, []);
          events.get(id).push({
            week: Number(show.week),
            segment: s.name,
            index: i,
            isMatch: match,
            main: match && lastMatch,
            belt: s.titleMatch && s.titleId,
            result: !match ? "appeared" : draw ? "draw" : winners.includes(id) ? "win" : "loss",
            opponent: names.filter((_, j) => n !== j).join(" and "),
            opponentId: match && entrants.length === 2 ? entrants[1 - n] : "",
            finish: s.finish || "",
            winner: s.winningTeam || s.winner || "",
            effort: s.effort,
            score: show.scores?.[i],
          });
        });
        if (match) lastMatch = false;
      }
    }
    return events;
  }
  function appearances(name, shows = showsNewestFirst()) {
    const roster = Roster.load();
    return eventIndex(shows, roster).get(uid(find(roster, { about: name }) || { name })) || [];
  }

  function effectOnCash(delta) {
    const campaign = State.getCampaignState();
    State.setCampaignState({ ...campaign, cash: campaign.cash + delta });
  }

  // ---- what each kind of message offers --------------------------------
  const KINDS = {
    rest: {
      options() {
        return [
          { id: "promise", label: "Rest them from matches this week", morale: 2, commitment: "rest" },
          { id: "decline", label: "Keep them available for a match", morale: -2 },
        ];
      },
      ignored: { morale: -4 },
      kept: { morale: 4, fatigue: -8 },
      broken: { morale: -10 },
    },
    rematch: {
      options(m) {
        return [
          {
            id: "promise",
            label: "Book a singles rematch within two shows",
            morale: 2,
            commitment: "rematch",
          },
          { id: "decline", label: "Move on from " + m.opponentName, morale: -3 },
        ];
      },
      ignored: { morale: -4 },
      kept: { morale: 6 },
      broken: { morale: -9 },
    },
    spotlight: {
      options() {
        return [
          {
            id: "promise",
            label: "Offer the final match within two shows",
            morale: 2,
            commitment: "spotlight",
          },
          { id: "decline", label: "Keep the headline spot open", morale: -2 },
        ];
      },
      ignored: { morale: -3 },
      kept: { morale: 6 },
      broken: { morale: -9 },
    },
    title: {
      options() {
        return [
          {
            id: "promise",
            label: "Guarantee this title shot within two shows",
            morale: 3,
            commitment: "title",
          },
          { id: "explain", label: "Explain the booking and offer no guarantees", morale: -1 },
          { id: "dismiss", label: "Tell them to wait their turn", morale: -5 },
        ];
      },
      ignored: { morale: -3 },
      kept: { morale: 7 },
      broken: { morale: -12 },
    },
    streak: {
      options(message, gm) {
        return [
          gm
            ? {
                id: "promise",
                label: `Promise a match within ${PROMISE_WEEKS} weeks`,
                morale: 3,
                commitment: "match",
              }
            : {
                id: "promise",
                label: `Promise a win within ${PROMISE_WEEKS} weeks`,
                morale: 3,
                commitment: "win",
              },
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
          {
            id: "promise",
            label: `Guarantee an appearance within ${PROMISE_WEEKS} weeks`,
            morale: 2,
            commitment: "appearance",
          },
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
      const roster = Roster.load(),
        w = find(roster, message);
      if (!w) return "Left the roster. No morale change.";
      const before = w.morale ?? 60;
      const fatigue = w.fatigue ?? 0;
      w.morale = State.clamp(before + effect.morale);
      if (effect.fatigue) w.fatigue = State.clamp(fatigue + effect.fatigue);
      const delta = w.morale - before;
      const note =
        (delta ? "Morale " + (delta > 0 ? "+" : "") + delta : "Morale unchanged") +
        (effect.fatigue ? " · fatigue −" + Math.round((fatigue - w.fatigue) * 10) / 10 : "") +
        ".";
      w.notes = [
        ...(Array.isArray(w.notes) ? w.notes : []),
        "Week " + State.getWeek() + " · " + why + ". " + note,
      ].slice(-6);
      State.setRoster(roster);
      return note;
    }
    if (effect.cash) {
      effectOnCash(effect.cash);
      return effect.cash > 0
        ? `The owner released ${money(effect.cash)} of extra budget.`
        : `The owner cut ${money(effect.cash)} from your budget.`;
    }
    return "";
  }

  function stakes(message) {
    const { ignored, kept, broken } = KINDS[message.type];
    return { ignored: { ...ignored }, kept: { ...kept }, broken: { ...broken } };
  }
  const deadline = (kind, week) => week + (kind === "rest" || kind === "profit" ? 0 : PROMISE_WEEKS - 1);

  // ---- answering ---------------------------------------------------------
  function answer(messageId, optionId) {
    const messages = read(),
      message = messages.find((m) => m.id === messageId);
    if (!message) throw new Error("That message no longer exists.");
    if (message.status !== "open") throw new Error("That message has already been dealt with.");
    const option = optionsFor(message).find((o) => o.id === optionId);
    if (!option) throw new Error("That reply is not available.");
    const week = State.getWeek();
    if (message.about && !message.uid) {
      const w = find(Roster.load(), message);
      if (w) message.uid = uid(w);
    }
    message.status = "answered";
    message.decision = { optionId, label: option.label, week };
    const effect = applyEffect(message, option, `you replied "${option.label}"`);
    message.record = [
      ...(message.record || []),
      { week, text: `You replied: ${option.label}.${effect ? " " + effect : ""}` },
    ];
    if (option.commitment)
      message.commitment = {
        kind: option.commitment,
        byWeek: deadline(option.commitment, week),
        status: "pending",
      };
    write(messages);
    return message;
  }

  const COMMITMENT_TEXT = {
    rest: (m) => `${m.about} needs Week ${m.commitment.byWeek} off from matches. A promo is fine.`,
    spotlight: (m) => `${m.about} needs the last match on a show by Week ${m.commitment.byWeek}.`,
    rematch: (m) => `${m.about} wants ${m.opponentName} one on one by Week ${m.commitment.byWeek}.`,
    title: (m) => `${m.about} is owed a shot at the ${m.title} by Week ${m.commitment.byWeek}.`,
    win: (m) => `${m.about} needs a win by Week ${m.commitment.byWeek}.`,
    match: (m) => `${m.about} needs a match by Week ${m.commitment.byWeek}.`,
    appearance: (m) => `${m.about} needs to appear on a show by Week ${m.commitment.byWeek}.`,
    profit: (m) => `The owner expects a profitable show by Week ${m.commitment.byWeek}.`,
  };
  function summary(m) {
    const { kind, byWeek } = m.commitment;
    return { id: m.id, uid: m.uid || "", about: m.about || "", kind, byWeek, text: COMMITMENT_TEXT[kind](m) };
  }
  const pending = (m) => m.commitment?.status === "pending";
  const pendingCommitments = () => read().filter(pending).map(summary);

  // The booking forecast, live report and final judgement share one rule.
  // Never resolve a GM finish or assume a gate estimate is a profit.
  function judge(m, events, roster, week, net) {
    const info = summary(m);
    const w = find(roster, m);
    const mine = events.get(m.uid || (w && uid(w))) || [];
    const matches = mine.filter((a) => a.isMatch);
    let hit, segment;
    switch (info.kind) {
      case "rest":
        hit = !!w && !matches.length;
        break;
      case "profit":
        hit = net == null ? null : net > 0;
        break;
      case "win":
        segment = matches.find((a) => a.result === "win");
        break;
      case "match":
        segment = matches[0];
        break;
      case "title":
        segment = matches.find((a) => a.belt === m.belt);
        break;
      case "appearance":
        segment = mine[0];
        break;
      case "rematch":
        segment = matches.find((a) => a.opponentId === m.opponentId);
        break;
      case "spotlight":
        segment = matches.find((a) => a.main);
        break;
    }
    if (hit === undefined) hit = !!segment;
    const status = hit === null ? "estimate" : hit ? "kept" : week >= info.byWeek ? "broken" : "pending";
    return {
      ...info,
      status,
      cash: KINDS[m.type][status]?.cash || 0,
      decision: m.decision?.label || "",
      segment: segment ? segment.index + 1 : null,
    };
  }
  function outlook(card, net) {
    const promises = read().filter(pending);
    if (!promises.length) return [];
    const roster = Roster.load();
    const events = eventIndex([{ card }], roster, false);
    return promises.map((m) => judge(m, events, roster, State.getWeek(), net));
  }

  // ---- raising new messages from saved events ---------------------------
  function candidates(week, messages) {
    const out = [],
      shows = showsNewestFirst(),
      roster = Roster.load().filter((w) => w.contract.weeksLeft > 0);
    const events = eventIndex(shows, roster);
    const active = (m) => m.status === "open" || pending(m);
    const recent = (type, w) =>
      messages.some(
        (m) =>
          m.type === type && (w ? belongsTo(w, m) : !m.about) && (active(m) || week - m.week < QUIET_WEEKS),
      );
    const available = (id) => roster.some((w) => uid(w) === id && Roster.status(w).canWrestle);
    for (const c of shows[0]?.backlash || []) {
      const w = find(roster, c);
      if (!w || recent("title", w)) continue;
      out.push({
        id: `msg-${week}-title-${c.uid}-${c.belt}`,
        type: "title",
        week,
        uid: c.uid,
        belt: c.belt,
        title: c.title,
        from: c.about,
        about: c.about,
        subject: "I earned that title shot",
        body: `I was ranked #${c.rank} for the ${c.title}. You gave the match to ${c.picked}. When do I get my chance?`,
        evidence: [{ week, text: c.text }],
      });
    }
    for (const w of roster) {
      const id = uid(w);
      if (messages.some((m) => active(m) && belongsTo(w, m))) continue;
      const all = events.get(id) || [];
      const matches = all.filter((a) => a.isMatch);
      const [last, prior] = matches;
      const p = Roster.traits(w);
      const base = { uid: id, week, from: w.ringName || w.name, about: w.name };
      const request = (type, subject, body, evidence, details) =>
        out.push({ ...base, id: `msg-${week}-${type}-${id}`, type, subject, body, evidence, ...details });
      if (last?.week === week) {
        // Professionals ask before they hit the worn-down threshold.
        if (w.fatigue >= (p.professionalism >= 75 ? 50 : 60) && !w.injury?.weeksOut && !recent("rest", w)) {
          request(
            "rest",
            "Give me a night to recover",
            "I can cut a promo. Give me one show out of the ring so I can get my legs back.",
            [{ week, text: `Fatigue reached ${w.fatigue} after ${last.segment}.` }],
          );
        }
        const dirty = /dirty|interference|ref mistake/i.test(last.finish);
        const split = prior?.opponentId === last.opponentId && prior?.result === "win";
        if (
          last.result === "loss" &&
          last.opponentId &&
          !last.belt &&
          (dirty || split) &&
          available(id) &&
          available(last.opponentId) &&
          !recent("rematch", w)
        ) {
          request(
            "rematch",
            dirty ? "I want a rematch" : "We need a decider",
            (dirty ? "You saw that finish." : "One win apiece.") +
              ` Put me back in there with ${last.opponent}. Just the two of us.`,
            (dirty ? [last] : [last, prior]).map((a) => ({
              week: a.week,
              text: `${a.winner} won ${a.segment} (${a.finish}).`,
            })),
            { opponentId: last.opponentId, opponentName: last.opponent },
          );
        }
        if (last.result === "loss" && prior?.result === "loss" && !recent("streak", w))
          request(
            "streak",
            "Two losses in a row",
            p.ego >= 75
              ? "Two losses on the bounce. How am I supposed to sell tickets if nobody thinks I can win?"
              : "I have lost my last two matches. I need to know where this is going.",
            matches
              .slice(0, 2)
              .map((a) => ({
                week: a.week,
                text: `Lost to ${a.winner} in ${a.segment} (${a.finish || "finish not recorded"}).`,
              })),
          );
        if (
          last.result === "win" &&
          !matches.some((a) => a.week === week && a.main) &&
          available(id) &&
          Math.max(p.ambition, p.ego) >= 70 &&
          (prior?.result === "win" || (last.effort === "push" && last.score >= 75)) &&
          !recent("spotlight", w)
        ) {
          request(
            "spotlight",
            "Let me headline",
            p.ego >= 75
              ? "Listen to that crowd. Why am I warming them up for somebody else? Give me the main event."
              : "I’ve shown you what I can do early in the show. I want a chance to close one.",
            (prior?.result === "win" ? [last, prior] : [last]).map((a) => ({
              week: a.week,
              text: `Won ${a.segment} against ${a.opponent}${a.score != null ? " · " + a.score + "/100" : ""}.`,
            })),
          );
        }
      }
      const previous = all[0];
      if (shows.length >= 2 && w.momentum >= 50 && week - (previous?.week || 0) >= 2 && !recent("dates", w))
        request(
          "dates",
          "Guaranteed dates",
          `${w.name} is being paid ${money(w.contract.wage)} a week to sit at home. I want a guaranteed date.`,
          [
            previous
              ? { week: previous.week, text: `Last used in ${previous.segment}.` }
              : { week, text: `Not used on any of your ${shows.length} shows.` },
          ],
          { from: w.name + "'s agent" },
        );
    }
    const lastShow = shows[0];
    if (
      State.getCareerMode() === "gm" &&
      lastShow &&
      Number(lastShow.fallout?.cash || 0) < 0 &&
      !recent("plan")
    )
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
    // At most one request per wrestler per night.
    const order = ["title", "rest", "plan", "rematch", "streak", "spotlight", "dates"];
    const seen = new Set();
    return out
      .sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.id.localeCompare(b.id))
      .filter((m) => {
        if (seen.has(m.uid)) return false;
        seen.add(m.uid);
        return true;
      });
  }

  // Called once, inside settlement, after the show is in the history.
  function afterShow(week) {
    const show = showsNewestFirst()[0];
    if (!show || Number(week) !== Number(show.week)) return { resolved: [], ignored: [], raised: [] };
    const messages = read(),
      resolved = [],
      ignored = [];
    // A wrestler who signed elsewhere after tonight’s bell still worked
    // under tonight’s contract. Use the same roster as the live report.
    const roster = [...Roster.load(), ...(Array.isArray(show.poached) ? show.poached : [])];
    const events = eventIndex([show], roster);
    for (const message of messages) {
      if (pending(message) && (!message.decision || message.decision.week <= week)) {
        const kept = judge(message, events, roster, week, Number(show.fallout?.cash || 0)).status === "kept";
        if (!kept && week < message.commitment.byWeek) continue;
        message.commitment.status = kept ? "kept" : "broken";
        message.commitment.resolvedWeek = week;
        const effect = applyEffect(
          message,
          KINDS[message.type][kept ? "kept" : "broken"],
          kept ? "a promise was kept" : "a promise was broken",
        );
        message.record = [
          ...(message.record || []),
          { week, text: `${kept ? "Promise kept" : "Promise broken"} on the Week ${week} show. ${effect}` },
        ];
        resolved.push(message.id);
      } else if (message.status === "open" && Number(message.week) < Number(week)) {
        // Raised after an earlier show and still unanswered when this one ran.
        message.status = "ignored";
        const effect = applyEffect(message, KINDS[message.type].ignored, "a message went unanswered");
        message.record = [
          ...(message.record || []),
          { week, text: `No reply before the Week ${week} show. ${effect}` },
        ];
        ignored.push(message.id);
      }
    }
    // Rechecking a night cannot create another batch of requests.
    const raised = messages.some((m) => m.week === week)
      ? []
      : candidates(Number(week), messages).slice(0, MAX_NEW_PER_SHOW);
    for (const message of raised) messages.unshift({ ...message, status: "open", record: [] });
    write(messages);
    return { resolved, ignored, raised: raised.map((m) => m.id) };
  }

  window.RingmasterInbox = Object.freeze({
    PROMISE_WEEKS,
    read,
    open: () => read().filter((m) => m.status === "open"),
    optionsFor,
    stakes,
    deadline,
    outlook,
    answer: (id, option) => State.transaction(() => answer(id, option)),
    appearances,
    pendingCommitments,
    afterShow: (week) => State.transaction(() => afterShow(week)),
  });
})();
