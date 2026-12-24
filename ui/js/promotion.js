const Promotion = {
  isGM() {
    return RingmasterState.getCareerMode() === "gm";
  },
  resolve(card) {
    const gm = this.isGM();
    const workers = new Map(RingmasterRoster.load().map((w) => [w.name.toLowerCase(), w]));
    const worker = (name) => workers.get(name.toLowerCase()) || { name };
    const key = (w) => w.id || w.name.toLowerCase();
    const week = RingmasterState.getWeek();
    const locker = window.RingmasterLocker;
    const teams = card.some(s => s.teamIds) ? locker.read().teams : [];
    return card.map((segment) => {
      if (segment.type !== "Match") return segment;
      const match = { ...segment };
      for (const field of ["winnerIds", "winnerId", "winningTeamId", "winningTeam"]) delete match[field];
      const entrants = RingmasterSim.splitParticipants(match.participants).map(worker);
      // Preserve tag separators and the player's formatting.
      match.participants = String(match.participants || "")
        .split(/(\s+vs\.?\s+|\s*[,&]\s*)/i)
        .map((part, i) => i % 2 ? part : worker(part.trim()).name)
        .join("");
      if (!gm && /no contest|time limit/i.test(match.finish || "")) {
        return { ...match, winner: "—", winnerId: "" };
      }
      if (Array.isArray(match.teamIds)) {
        const sides = teams.filter(x => match.teamIds.includes(x.id)).map(team => ({
          ...team, side: entrants.filter(w => team.members.includes(key(w))),
        }));
        const strength = (side) => side.side.reduce((n,w) => n + (w.momentum ?? 0) +
          (w.technique ?? 50) - (w.fatigue ?? 0) / 2, 0) +
          RingmasterSim.seededValue([week,field,side.id].join("/"),0,125);
        const field = entrants.map(key).sort().join("|");
        const team = gm ? sides.sort((a,b) => strength(b)-strength(a) || a.id.localeCompare(b.id))[0]
          : sides.find(side => side.side.some(w => w.name === match.winner));
        if (team?.side.length === 2) {
          return { ...match, winner:team.side[0].name, winnerId:key(team.side[0]),
            winnerIds:team.side.map(key), winningTeamId:team.id, winningTeam:team.name,
            finish:"Clean Pinfall",protectLoser:false };
        }
      }
      if (gm) {
        // Preserve the deciding wrestler from the original seeded roll,
        // including when resuming a GM broadcast. Never reorder the teams.
        const field = entrants.map(key).sort().join("|");
        const strength = (w) =>
          (w.momentum ?? 0) + (w.technique ?? 50) - (w.fatigue ?? 0) / 2 +
          RingmasterSim.seededValue([week, field, key(w)].join("/"), 0, 80);
        const [winner] = [...entrants].sort(
          (a, b) => strength(b) - strength(a) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0),
        );
        match.winner = winner?.name || "—";
        match.winnerId = winner?.id || "";
        match.finish = "Clean Pinfall";
        match.protectLoser = false;
      } else {
        match.winner = worker(String(match.winner || "").trim()).name;
      }

      // A one-night pairing earns individual records without creating a
      // permanent team or affecting the registered tag title standings.
      if (match.matchType === "Tag Team Match" && !match.titleMatch && !match.teamIds) {
        const winners = RingmasterSim.matchSide(match, match.winner);
        if (winners.length === 2) {
          match.participantIds = entrants.map(locker.id);
          match.winnerId = locker.id(worker(match.winner));
          match.winnerIds = winners.map((name) => locker.id(worker(name)));
          match.winningTeam = winners.join(" & ");
        }
      }
      return match;
    });
  },
  bookingProblems(card, rules) {
    const resolved = this.resolve(card);
    const errors = RingmasterSim.validateCard(resolved, rules).concat(
      RingmasterRoster.bookingProblems(resolved),
      RingmasterSponsors.bookingProblems(resolved, RingmasterSponsors.ringFor(RingmasterState.getWeek())?.id || ""),
      RingmasterFinance.bookingProblems(),
      RingmasterOwner.bookingProblems(),
    );
    // Unlike a cosmetic arena tier, the financial venue must support the
    // hired package. A pre-existing locked GM broadcast is grandfathered so
    // that introducing this rule never strands an in-progress imported save.
    if (rules?.checkEquipment !== false) {
      const date = RingmasterCalendar.dateFor(RingmasterState.getWeek());
      const fit = RingmasterCalendar.equipmentProblem(date, RingmasterState.getStaffSetup().productionSetup);
      if (fit) errors.push(fit);
      errors.push(...window.RingmasterProductionInventory.preview(date).problems);
      const { problem } = window.RingmasterStaging.preview(date);
      if (problem) errors.push(problem);
    }
    const titles = RingmasterState.getTitles(), stories = RingmasterState.getStories();
    const defences = new Set(), payoffs = new Set(), chapters = new Set(), departures = new Set();
    const roster = RingmasterRoster.load();
    resolved.forEach((segment, i) => {
      const label = `Segment ${i + 1}`;
      if (segment.titleMatch && segment.titleId) {
        const belt = titles.find((t) => t.id === segment.titleId);
        if (!belt || ["Inactive", "Retired"].includes(belt.status)) {
          errors.push(`${label}: choose an available championship.`);
        } else {
          if (rules?.checkFormats !== false && segment.matchType === "Tag Team Match" &&
              !window.RingmasterLocker.tag(belt))
            errors.push(`${label}: choose a tag championship under Rankings for a tag team match.`);
          if (defences.has(belt.id))
            errors.push(`${label}: the ${belt.name} is already on the line tonight.`);
          defences.add(belt.id);
        }
      }
      if (segment.storyBeat) {
        const story = stories.find((s) => s.id === segment.storylineId);
        const issue = window.RingmasterStories.problem(segment, story, roster);
        if (issue) errors.push(label + ": " + issue);
        else {
          if (chapters.has(story.id)) errors.push(label + ": choose one chapter per story per show.");
          chapters.add(story.id);
          const people = window.RingmasterStories.cast(story, roster);
          if (segment.storyBeat === "split") {
            if (people.some((w) => departures.has(w)))
              errors.push(label + ": a rival has already left this faction tonight.");
            departures.add(people[0]);
          }
          if (segment.storyBeat === "return" && resolved.slice(0, i).some((s) =>
              RingmasterSim.splitParticipants(s.participants).some((n) =>
                RingmasterLocker.byName(roster, n) === people[0])))
            errors.push(label + ": book the surprise return before the wrestler’s other appearances.");
        }
      }
      if (segment.storylineId) {
        const story = stories.find((s) => s.id === segment.storylineId);
        if (!story || story.status === "Finished")
          errors.push(`${label}: choose an ongoing storyline.`);
        else if (segment.goal === "end") {
          if (payoffs.has(story.id))
            errors.push(`${label}: ${story.name} can only end once tonight.`);
          payoffs.add(story.id);
        }
      }
    });
    errors.push(...window.RingmasterLocker.problems(resolved));
    return errors;
  },
};
