// Championship and dressing-room rules. Projections never write to the save.
// Only a completed show adds records, claims, incidents or a title result.
(function () {
  const S = window.RingmasterState,
    R = window.RingmasterRoster,
    Sim = window.RingmasterSim;
  const key = S.STORAGE_KEYS.locker;
  const norm = (n) =>
    String(n || "")
      .trim()
      .toLowerCase();
  const id = (w) => window.RingmasterTalent.idOf(w) || w.id || "legacy:" + norm(w.name);
  const byName = (roster, name) => roster.find((w) => norm(w.name) === norm(name));
  const byId = (roster, uid) => roster.find((w) => id(w) === uid);
  const face = (w) => w.ringName || w.name;
  const pair = (a, b) => [a, b].sort().join("|");
  const tag = (t) => t.type === "Tag Team";
  const vacant = (t) => !t.champion || t.champion === "Vacant" || t.status === "Vacant";
  const available = (w) => !!w && R.status(w).canWrestle;
  const signed = (w) => !!w && R.status(w).canAppear;
  const empty = () => ({ wins: 0, losses: 0, draws: 0, streak: 0, shots: {} });
  const save = (data) => S.writeJson(key, data);
  const log = (d, text) => d.news.unshift({ week: S.getWeek(), text });
  const beltKey = (t) => "belt:" + t.id;

  const { traits, demand } = R;

  function track(d, uid, result, belt, week) {
    if (typeof uid !== "string" || Object.hasOwn(Object.prototype, uid) || uid === "prototype") return;
    const record = (d.records[uid] ||= empty());
    record[result]++;
    record.streak = result === "wins" ? record.streak + 1 : 0;
    if (belt) {
      const shot = (record.shots["belt:" + belt] ||= { matches: 0 });
      shot.matches++;
      shot.latest = week;
    }
  }

  function recordShow(d, show, roster) {
    for (const s of show.card || []) {
      if (s.type !== "Match") continue;
      const names = Sim.splitParticipants(s.participants);
      const lookup = (n) => {
        const w = byName(roster, n);
        return w ? id(w) : "legacy:" + norm(n);
      };
      const draw = !s.winner || s.winner === "—" || /time limit|no contest/i.test(s.finish);
      const winners =
        Array.isArray(s.winnerIds) && s.winnerIds.length ? s.winnerIds : [s.winnerId || lookup(s.winner)];
      names.forEach((n, i) => {
        const uid = s.participantIds?.[i] || lookup(n);
        track(
          d,
          uid,
          draw ? "draws" : winners.includes(uid) ? "wins" : "losses",
          s.titleMatch && s.titleId,
          show.week,
        );
      });
      for (const uid of Array.isArray(s.teamIds) ? s.teamIds : [])
        track(d, uid, draw ? "draws" : uid === s.winningTeamId ? "wins" : "losses", s.titleId, show.week);
    }
    for (const r of Array.isArray(show.titleResults) ? show.titleResults : []) {
      if (!r?.titleId) continue;
      const match = show.card?.find((s) => s.titleMatch && s.titleId === r.titleId);
      d.history.unshift({ ...r, week: show.week, participants: match?.participants || "" });
    }
    d.lastWeek = show.week;
  }

  function read() {
    const saved = S.readJson(key);
    if (saved) return saved;
    const d = {
      version: 1,
      records: {},
      relations: {},
      rights: {},
      skips: {},
      brackets: {},
      meetings: {},
      news: [],
      history: [],
      lastWeek: 0,
      teams: S.openingTeams(),
    };
    const roster = R.load();
    for (const show of S.getShowHistory().slice().reverse()) recordShow(d, show, roster);
    return d;
  }

  // A shot belongs to a belt. Recent opportunities reduce the ranking for
  // that belt only. Unavailable wrestlers keep a place but cannot be chosen.
  function standings(t, roster = R.load(), d = read()) {
    const k = beltKey(t),
      week = S.getWeek();
    const defenders = !vacant(t) && tag(t) ? d.teams.find((x) => x.name === t.champion)?.members : [];
    const field = tag(t)
      ? d.teams.map((team) => ({
          uid: team.id,
          name: team.name,
          members: team.members.map((i) => byId(roster, i)),
        }))
      : roster.map((w) => ({ uid: id(w), name: w.name, members: [w] }));
    return field
      .filter((row) => row.members.every(Boolean) && (vacant(t) || norm(row.name) !== norm(t.champion)))
      .map((row) => {
        const avg = (stat) =>
          Math.round(row.members.reduce((n, w) => n + (w[stat] || 0), 0) / row.members.length);
        const rec = d.records[row.uid] || empty();
        const last = rec.shots[k]?.latest;
        const recent = last == null ? 0 : Math.max(0, 4 - (week - last)) * 4;
        const score =
          Math.round(avg("momentum") * 0.7 + avg("popularity") * 0.3) +
          Math.max(-15, Math.min(15, (rec.wins - rec.losses) * 3)) +
          Math.min(12, 4 * rec.streak) -
          recent;
        const shared = row.members.find((w) => defenders?.includes(id(w)));
        const unavailable = row.members.find((w) => !available(w));
        return {
          ...row,
          score,
          rec,
          last,
          eligible: !unavailable && !shared,
          reason: shared
            ? shared.name + " is defending this belt."
            : unavailable
              ? R.status(unavailable).reason
              : "",
          claim: d.rights[k]?.uid === row.uid ? d.rights[k] : null,
        };
      })
      .sort(
        (a, b) => Number(!!b.claim) - Number(!!a.claim) || b.score - a.score || a.uid.localeCompare(b.uid),
      )
      .map((row, i) => ({ ...row, rank: i + 1 }));
  }

  function has(row, s) {
    const names = Sim.splitParticipants(s.participants).map(norm);
    return row.members.every((w) => names.includes(norm(w.name)));
  }
  function problems(card, roster = R.load(), d = read()) {
    const out = [],
      titles = S.getTitles(),
      rounds = new Set();
    for (const s of card) {
      const names = Sim.splitParticipants(s.participants);
      const t = titles.find((x) => x.id === (s.titleMatch ? s.titleId : s.qualifier?.belt));
      if (s.type === "Match" && S.getCareerMode() !== "gm" && s.winner && s.winner !== "—") {
        for (const n of names) {
          const w = byName(roster, n);
          if (
            w &&
            norm(w.name) !== norm(s.winner) &&
            !s.winnerIds?.includes(id(w)) &&
            w.morale < 43 &&
            traits(w).ego >= 75 &&
            !s.protectLoser &&
            !s.teamIds
          )
            out.push(
              `${w.name} refuses an unprotected loss. Protect them, meet backstage or change the finish.`,
            );
        }
      }
      if (s.interim && !s.titleMatch) out.push("Choose a belt for an interim title match.");
      if (s.qualifier) {
        if (
          !t ||
          !["Vacant", "Active"].includes(t.status) ||
          s.type !== "Match" ||
          s.titleMatch ||
          tag(t) ||
          names.length !== 2 ||
          names.some((n) => norm(n) === norm(t.champion))
        ) {
          out.push("A contender match needs two singles challengers and an active belt.");
          continue;
        }
        const k = beltKey(t);
        const activeClaim = standings(t, roster, d).some((row) => row.claim && row.eligible);
        if (rounds.has(k) || t.interim || activeClaim || card.some((x) => x.titleMatch && x.titleId === t.id))
          out.push(`${t.name} already has a defence, eliminator or mandatory challenger.`);
        rounds.add(k);
        const bracket = d.brackets[k];
        if (
          bracket &&
          (s.qualifier.kind !== "final" ||
            !bracket.every((uid) => names.some((n) => norm(byId(roster, uid)?.name) === norm(n))))
        )
          out.push("Book both tournament finalists or cancel the bracket.");
        if (!bracket && !["semi", "eliminator"].includes(s.qualifier.kind))
          out.push("Invalid contender round.");
        if (s.qualifier.kind === "semi") {
          const semis = card.filter((x) => x.qualifier?.belt === t.id && x.qualifier.kind === "semi");
          if (
            semis.length !== 2 ||
            card.some((x) => x.qualifier?.belt === t.id && x.qualifier.kind !== "semi") ||
            new Set(semis.flatMap((x) => Sim.splitParticipants(x.participants).map(norm))).size !== 4
          )
            out.push("A tournament needs both semi-finals and four distinct challengers.");
          rounds.delete(k);
        }
      }
      if (s.teamIds && (!s.titleMatch || !t || !tag(t)))
        out.push("Book ranked teams for a tag championship.");
      if (!t || !s.titleMatch) continue;
      if (d.brackets[beltKey(t)]) out.push("Finish or cancel the tournament before a title match.");
      const table = standings(t, roster, d);
      const required = table.find((row) => row.claim && row.eligible);
      if (required && !has(required, s) && !s.interim && !t.interim)
        out.push(`${required.name} has the next mandatory shot at the ${t.name}.`);
      if (tag(t)) {
        const teams = d.teams.filter((team) => s.teamIds?.includes(team.id));
        const members = teams.flatMap((team) => team.members);
        if (
          s.interim ||
          s.matchType !== "Tag Team Match" ||
          teams.length !== 2 ||
          names.length !== 4 ||
          !Array.isArray(s.teamIds) ||
          s.teamIds.length !== 2 ||
          new Set(members).size !== 4 ||
          !members.every((uid) => names.some((n) => norm(byId(roster, uid)?.name) === norm(n))) ||
          (!vacant(t) && !teams.some((team) => team.name === t.champion))
        )
          out.push("Use the Rankings page to book a full two-on-two tag title match.");
        continue;
      }
      const includes = (name) => names.some((n) => norm(n) === norm(name));
      if (s.interim) {
        if (vacant(t) || t.interim || available(byName(roster, t.champion)) || names.length !== 2)
          out.push("An interim title needs an unavailable champion and two challengers.");
      } else if (!vacant(t) && !includes(t.champion)) out.push(`Book ${t.champion} to defend the ${t.name}.`);
      if (t.interim && (!includes(t.interim) || !includes(t.champion) || names.length !== 2))
        out.push(`Unify the ${t.name} with ${t.champion} and ${t.interim}.`);
    }
    return [...new Set(out)];
  }

  // The same projected reaction is shown before booking and applied once at settlement.
  function reactions(card, roster = R.load(), d = read()) {
    const out = [];
    for (const t of S.getTitles()) {
      const match = card.find((s) => s.titleMatch && s.titleId === t.id);
      if (!match || tag(t) || t.interim) continue;
      const table = standings(t, roster, d);
      const candidates = table.filter((row) => row.eligible);
      const best = candidates[0],
        chosen = candidates.filter((row) => has(row, match));
      if (!best || !chosen.length || has(best, match) || best.claim) continue;
      const w = best.members[0],
        p = traits(w);
      const loss = Math.max(1, Math.round((p.ambition + p.ego - p.professionalism / 2 - p.loyalty / 3) / 25));
      out.push({
        uid: id(w),
        about: w.name,
        belt: t.id,
        title: t.name,
        loss,
        rival: chosen[0].uid,
        rank: best.rank,
        picked: chosen[0].name,
        text: `${face(w)} ranked #${best.rank} for the ${t.name}. You chose #${chosen[0].rank} ${chosen[0].name}. Morale −${loss}.`,
      });
    }
    return out;
  }

  function adjust(d, a, b, delta) {
    const k = pair(a, b);
    d.relations[k] = Math.max(-100, Math.min(100, (d.relations[k] || 0) + delta));
    return d.relations[k];
  }
  function mood(w, delta) {
    w.morale = S.clamp((w.morale ?? 60) + delta);
  }
  function withdrawRequest(w) {
    delete w.exitRequest;
    delete w.exitRequestWeek;
  }
  function outcome(s, roster) {
    const w = byName(roster, s.winner);
    return w && s.winner !== "—" ? id(w) : "";
  }
  function settle(card, week, rosterBefore, results, backlash) {
    const d = read(),
      roster = R.load(),
      titles = S.getTitles(),
      news = [];
    if (d.lastWeek >= week) throw Error("This show has already updated the rankings.");
    const tell = (text) => {
      news.push(text);
      log(d, text);
    };
    for (const c of backlash) {
      const w = byId(roster, c.uid);
      if (!w) continue;
      mood(w, -c.loss);
      const k = "belt:" + c.belt + "/" + c.uid;
      d.skips[k] = (d.skips[k] || 0) + 1;
      const bond = adjust(d, c.uid, c.rival, -25);
      tell(c.text);
      if (d.skips[k] >= 2 && !d.rights["belt:" + c.belt]) {
        d.rights["belt:" + c.belt] = { uid: c.uid, reason: "Passed over twice", week };
        tell(`${w.name} is now the mandatory challenger for the ${c.title}.`);
      }
      if (bond <= -50 && !w.incident) {
        const opponent = byId(roster, c.rival);
        w.incident = { week, with: c.rival };
        mood(w, -4);
        if (opponent) mood(opponent, -4);
        tell(`${w.name} and ${c.picked} fought backstage. Both lost 4 morale. Hold a disciplinary meeting.`);
      }
      for (const ally of roster.filter((x) => x.faction && x.faction === w.faction && id(x) !== c.uid))
        mood(ally, -1);
    }
    for (const s of card.filter((s) => s.type === "Match")) {
      if (s.qualifier) {
        const k = "belt:" + s.qualifier.belt;
        if (s.qualifier.kind === "semi") {
          const semis = card.filter(
            (x) => x.qualifier?.kind === "semi" && x.qualifier.belt === s.qualifier.belt,
          );
          if (semis[0] !== s) continue;
          const finalists = semis.map((x) => outcome(x, rosterBefore));
          if (finalists.every(Boolean)) {
            d.brackets[k] = finalists;
            tell(`Tournament final ready. ${semis.map((x) => x.winner).join(" vs. ")}.`);
          } else tell("A semi-final ended without a winner. Rebook the opening round.");
        } else if (outcome(s, rosterBefore)) {
          delete d.brackets[k];
          d.rights[k] = {
            uid: outcome(s, rosterBefore),
            week,
            reason: s.qualifier.kind === "final" ? "Tournament winner" : "Eliminator winner",
          };
          tell(`${s.winner} earned the next title shot.`);
        }
      }
      if (!s.titleMatch) continue;
      const t = titles.find((t) => t.id === s.titleId),
        k = beltKey(t);
      const table = standings(t, rosterBefore, d);
      for (const row of table.filter((row) => has(row, s))) {
        delete d.skips[k + "/" + row.uid];
        if (row.claim) delete d.rights[k];
      }
      const r = results.find((r) => r.titleId === t.id);
      if (r?.changed && !vacant(t) && !s.interim && !d.rights[k]) {
        const former = tag(t)
          ? d.teams.find((x) => x.name === t.champion)?.id
          : byName(rosterBefore, t.champion);
        if (former) {
          d.rights[k] = { uid: tag(t) ? former : id(former), week, reason: "Rematch clause" };
          tell(`${t.champion} has a rematch clause for the ${t.name}.`);
        }
      }
    }
    recordShow(d, { card, week, titleResults: results }, rosterBefore);
    const turns = card.filter((s) => s.storyBeat === "betrayal" || s.storyBeat === "split");
    if (turns.length) {
      const stories = S.getStories();
      for (const segment of turns) {
        const story = stories.find((x) => x.id === segment.storylineId);
        const [actor, rival] = window.RingmasterStories.cast(story, roster);
        if (!actor || !rival) throw Error("A rivalry participant is missing.");
        if (segment.storyBeat === "split") {
          adjust(d, id(actor), id(rival), -30);
          tell(face(actor) + " left " + actor.faction + ". Relationship with " + face(rival) + " −30.");
          delete actor.faction;
        } else {
          adjust(d, id(actor), id(rival), -20);
          mood(rival, -3);
          tell(face(actor) + " betrayed " + face(rival) + ". Relationship −20. " + face(rival) + " lost 3 morale.");
        }
      }
    }
    for (const w of roster) {
      if (w.mentor) {
        const senior = byId(roster, w.mentor);
        if (signed(senior) && signed(w)) {
          w.technique = S.clamp((w.technique ?? 50) + 1);
          senior.fatigue = S.clamp((senior.fatigue ?? 0) + 2);
          adjust(d, w.mentor, id(w), 8);
        } else delete w.mentor;
      }
      if (w.morale < 38 && !w.exitRequest) {
        w.exitRequestWeek = week;
        w.exitRequest = traits(w).loyalty < 55 ? "Transfer" : "Release";
        tell(`${w.name} requested a ${w.exitRequest.toLowerCase()}. Meet them backstage or let them go.`);
      } else if (w.morale >= 50 && w.exitRequest) withdrawRequest(w);
    }
    d.news = d.news.slice(0, 100);
    S.setRoster(roster);
    save(d);
    return news;
  }

  function meeting(uid, action, partner, group) {
    return S.transaction(() => {
      const roster = R.load(),
        w = byId(roster, uid),
        other = byId(roster, partner),
        d = read(),
        week = S.getWeek();
      if (!S.hasCampaign() || !w) throw Error("Choose a roster member.");
      if (d.meetings[uid] === week) throw Error("One meeting per wrestler each week.");
      let note;
      if (["mentor", "faction", "team"].includes(action) && (!signed(other) || !signed(w) || w === other))
        throw Error("Choose two different signed wrestlers.");
      const name = String(group || "")
        .trim()
        .slice(0, 36);
      if (action === "mentor") {
        if (other.popularity <= w.popularity || roster.some((x) => x.mentor === partner && x !== w))
          throw Error("Pick a more popular mentor who is free to coach.");
        w.mentor = partner;
        note = `${other.name} will mentor ${w.name}. Each show adds 1 technique and costs the mentor 2 fatigue.`;
      } else if (action === "stop") {
        delete w.mentor;
        note = `${w.name} ended their mentorship.`;
      } else if (action === "team") {
        if (
          !name ||
          norm(name) === "vacant" ||
          d.teams.some(
            (t) => norm(t.name) === norm(name) || t.members.every((x) => [uid, partner].includes(x)),
          )
        )
          throw Error("Enter a unique team name and pairing.");
        d.teams.push({ id: "team:" + pair(uid, partner), name, members: [uid, partner] });
        adjust(d, uid, partner, 35);
        note = `${w.name} and ${other.name} registered as ${name}.`;
      } else if (action === "faction") {
        if (!name) throw Error("Enter a faction name.");
        w.faction = other.faction = name;
        adjust(d, uid, partner, 35);
        note = `${w.name} and ${other.name} joined ${name}. Their allies share the frustration of missed shots.`;
      } else if (action === "leave") {
        delete w.faction;
        note = `${w.name} left their faction.`;
      } else if (action === "discipline") {
        if (!w.incident) throw Error("There is no outstanding fight.");
        const rival = byId(roster, w.incident.with);
        adjust(d, uid, w.incident.with, 45);
        if (rival) mood(rival, 4);
        mood(w, traits(w).professionalism >= 50 ? 4 : -2);
        delete w.incident;
        note = `${w.name} attended mediation. The grudge eased.`;
      } else if (action === "deal") {
        if (w.contract.renewal?.week === week) throw Error(w.name + " already renewed this week.");
        const wage = demand(w),
          cash = S.getCampaignState().cash;
        if (!wage || cash < wage * 2)
          throw Error("No demand outstanding or insufficient funds for the bonus.");
        S.setCampaignState({ cash: cash - wage * 2 });
        w.contract = { wage, weeksLeft: w.contract.weeksLeft + 12,
          renewal: { week, kind: "standard", weeks: 12, bonus: wage * 2 } };
        mood(w, 15);
        withdrawRequest(w);
        note = `${w.name} signed for 12 extra weeks at $${wage} a week. Bonus $${wage * 2}.`;
      } else if (action === "release" || action === "transfer") {
        if (!w.exitRequest) throw Error("There is no outstanding request.");
        const offer = window.RingmasterFinance.releaseOffer(w.name);
        if (!offer.available) throw Error(offer.reason);
        if (action === "transfer") {
          const rival = window.RingmasterTerritory.strongest();
          if (!rival || !window.RingmasterTalent.idOf(w)) throw Error("No rival can take this wrestler.");
          w.contract.weeksLeft = 0;
          S.setRoster(roster);
          window.RingmasterTerritory.poach([{ name: w.name, id: uid, rival: rival.id }], week);
          note = `${w.name} transferred to ${rival.name} by mutual consent.`;
        } else {
          window.RingmasterFinance.release(w.name);
          note = `${w.name} left for $${offer.severance} severance.`;
        }
      } else if (action === "listen") {
        const gain = Math.min(100 - (w.morale ?? 60), 3 + Math.floor(traits(w).loyalty / 20));
        mood(w, gain);
        if (w.morale >= 50) withdrawRequest(w);
        note = `${w.name} appreciated the meeting. Morale +${gain}.`;
      } else throw Error("Unknown meeting.");
      if (!["transfer", "release"].includes(action)) S.setRoster(roster);
      d.meetings[uid] = week;
      log(d, note);
      save(d);
      return note;
    });
  }

  // Build a proposed card without mutating the current one. The UI confirms
  // replacement of an existing defence before saving this proposal.
  function proposal(t, kind, picks, choices = [], protect = false) {
    const d = read(),
      k = beltKey(t),
      roster = R.load(),
      gm = S.getCareerMode() === "gm";
    const rows = standings(t, roster, d);
    const row = (uid) => rows.find((x) => x.uid === uid && x.eligible);
    const holder = tag(t) ? d.teams.find((x) => x.name === t.champion) : null;
    const champion = tag(t)
      ? holder && { name: holder.name, uid: holder.id, members: holder.members.map((i) => byId(roster, i)) }
      : { name: t.champion, members: [byName(roster, t.champion)] };
    const [first, second] = picks.map(row);
    const card = S.getBookingCard();
    const labels = {
      defence: "Title match",
      interim: "Interim title",
      eliminator: "No. 1 contender",
      semi: "Semi-final",
      final: "Tournament final",
    };
    const title = ["defence", "interim"].includes(kind);
    if (!labels[kind] || !S.hasCampaign()) throw Error("Choose a career and a match.");
    if (card.some((s) => s.qualifier?.belt === t.id))
      throw Error("Remove the existing contender round on the booking board first.");
    const index = card.findIndex((s) => s.titleMatch && s.titleId === t.id);
    const presentation = card[index] || card[0] || {};
    const bouts = [];
    if (kind === "semi") {
      const top = rows.filter((r) => r.eligible).slice(0, 4);
      bouts.push([top[0], top[3]], [top[1], top[2]]);
    } else if (kind === "final") bouts.push((d.brackets[k] || []).map(row));
    else if (kind === "defence" && !vacant(t))
      bouts.push([champion, t.interim ? rows.find((r) => r.name === t.interim) : first]);
    else bouts.push([first, second]);
    const segments = bouts.map(([a, b], i) => {
      if (!a || !b || a === b || ![...a.members, ...b.members].every(available))
        throw Error("Choose distinct eligible opponents. Check contracts, injuries and morale.");
      const chosen = choices[i] === "b" ? b : a;
      const side = (x) => x.members.map((w) => w.name).join(" & ");
      return {
        eventFormat: presentation.eventFormat,
        ppvEdition: presentation.ppvEdition,
        venueTier: presentation.venueTier,
        type: "Match",
        name: `${t.name} · ${labels[kind]}${kind === "semi" ? " " + (i + 1) : ""}`,
        mins: title ? 18 : 12,
        matchType: tag(t) ? "Tag Team Match" : "Singles Match",
        participants: side(a) + " vs. " + side(b),
        titleMatch: title,
        titleId: title ? t.id : "",
        titleName: title ? t.name : "",
        ...(tag(t) ? { teamIds: [a.uid, b.uid] } : {}),
        ...(title ? { interim: kind === "interim" } : { qualifier: { belt: t.id, kind } }),
        winner: gm ? "—" : chosen.members[0].name,
        finish: gm ? "Competitive result" : "Clean Pinfall",
        protectLoser: !gm && (!title || protect),
      };
    });
    if (index >= 0) card.splice(index, 1, ...segments);
    else card.push(...segments);
    const issues = problems(card, roster, d);
    if (issues.length) throw Error(issues.join(" "));
    return { card, replacing: index >= 0 };
  }

  function cancel(t) {
    const d = read(),
      k = beltKey(t);
    if (!d.brackets[k]) throw Error("No bracket in progress.");
    delete d.brackets[k];
    log(d, `The ${t.name} tournament was cancelled.`);
    save(d);
  }
  window.RingmasterLocker = Object.freeze({
    read,
    id,
    face,
    tag,
    vacant,
    byName,
    byId,
    traits,
    pair,
    standings,
    available,
    reactions,
    problems,
    settle,
    meeting,
    proposal,
    cancel,
    demand,
    beltKey,
  });
})();
