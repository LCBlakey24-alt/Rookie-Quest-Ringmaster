/*
  Rookie Quest: Ringmaster
  Shared prototype simulation helpers.

  These helpers are intentionally plain JavaScript so the current HTML prototype
  can use them immediately. Later, this logic should move into the real game
  runtime/simulation layer.
*/

(function () {
  function seededValue(text, min, max) {
    let hash = 0;
    const source = String(text ?? "");
    for (let i = 0; i < source.length; i += 1)
      hash = (hash * 31 + source.charCodeAt(i)) % 100000;
    return min + (hash % (max - min + 1));
  }

  // A well-mixed roll from 0 to 99 for chances that must not repeat a pattern from
  // week to week (seededValue shifts almost linearly when one character changes).
  function roll(text) {
    let h = 2166136261;
    for (const ch of String(text ?? "")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) % 100;
  }

  function clamp(value, min = 0, max = 100) {
    const number = Number(value);
    if (Number.isNaN(number)) return min;
    return Math.max(min, Math.min(max, Math.round(number)));
  }

  function splitParticipants(text) {
    return String(text || "")
      .split(/\s+vs\.?\s+|,|&/i)
      .map((entry) => entry.trim())
      .filter((entry) => entry && entry !== "—");
  }

  // A tag has two explicit pairs. A four-way has four separate sides. Do not
  // infer partners from billing order on malformed or older locked cards.
  function tagSides(segment) {
    if (segment.matchType !== "Tag Team Match") return null;
    const sides = String(segment.participants || "")
      .split(/\s+vs\.?\s+/i)
      .map((side) => side.split(/[,&]/).map((name) => name.trim()));
    if (sides.length !== 2 || !sides.every((side) => side.length === 2 && side.every((n) => n && n !== "—")))
      return null;
    return new Set(sides.flat().map((n) => n.toLowerCase())).size === 4 ? sides : null;
  }

  const nameKey = (name) => String(name || "").trim().toLowerCase();
  function matchSide(segment, name) {
    return tagSides(segment)?.find((side) => side.some((n) => nameKey(n) === nameKey(name))) || [name];
  }

  function targetWins(segment) {
    return matchSide(segment, segment.winner).some((n) => nameKey(n) === nameKey(segment.goalTarget));
  }

  // Other stipulations and older cards without a named format allow a field
  // of two or more. Ranked team membership is checked by the locker room.
  function entrantCount(matchType) {
    switch (matchType) {
      case "Singles Match": return 2;
      case "Triple Threat": return 3;
      case "Fatal Four Way":
      case "Tag Team Match": return 4;
      default: return null;
    }
  }

  function validateCard(card, { checkFormats = true } = {}) {
    if (!Array.isArray(card) || !card.length)
      return ["Add at least one segment before running the show."];
    const errors = [];
    card.forEach((segment, index) => {
      const label = `Segment ${index + 1}`;
      if (
        !Number.isFinite(Number(segment.mins)) ||
        Number(segment.mins) < 1 ||
        Number(segment.mins) > 180
      )
        errors.push(`${label}: use a duration between 1 and 180 minutes.`);
      const participants = splitParticipants(segment.participants);
      const distinct = new Set(participants.map((name) => name.toLowerCase())).size;
      if (distinct !== participants.length)
        errors.push(`${label}: list each wrestler only once.`);
      if (segment.type === "Match") {
        const required = checkFormats && entrantCount(segment.matchType);
        if (required && distinct !== required)
          errors.push(
            `${label}: ${segment.matchType} needs exactly ${required} different wrestlers. You have ${distinct}.`,
          );
        else if (checkFormats && segment.matchType === "Tag Team Match" && !tagSides(segment))
          errors.push(`${label}: list two teams of two as A & B vs. C & D.`);
        else if (distinct < 2)
          errors.push(
            `${label}: a match needs at least two different wrestlers.`,
          );
        const draw = /no contest|time limit/i.test(segment.finish || "");
        if (
          !draw &&
          !participants.some(
            (name) =>
              name.toLowerCase() === String(segment.winner || "").toLowerCase(),
          )
        )
          errors.push(`${label}: choose a winner who is in the match.`);
        if (segment.titleMatch && !segment.titleId)
          errors.push(`${label}: choose a championship for this title match.`);
        const goal = BOOKING_GOALS[segment.goal];
        if (segment.goal && !goal)
          errors.push(`${label}: unknown booking goal.`);
        else if (
          goal?.needsTarget &&
          !participants.some(
            (name) =>
              name.toLowerCase() ===
              String(segment.goalTarget || "").toLowerCase(),
          )
        )
          errors.push(
            `${label}: the goal "${goal.label}" needs a wrestler who is in the match.`,
          );
        else if (goal?.needsStoryline && !segment.storylineId)
          errors.push(
            `${label}: the goal "${goal.label}" needs a linked storyline.`,
          );
      } else if (segment.titleMatch)
        errors.push(`${label}: only matches can contest a championship.`);
    });
    return errors;
  }

  // Why a match is on the card. A goal never decides the result: the report
  // compares it with what actually happened, in Booker and GM alike.
  const BOOKING_GOALS = Object.freeze({
    build: Object.freeze({ label: "Build a challenger", needsTarget: true }),
    protect: Object.freeze({ label: "Protect a wrestler", needsTarget: true }),
    end: Object.freeze({ label: "End a feud", needsStoryline: true }),
  });

  // result is one scoreCard entry; its segment carries the actual winner.
  // What each goal needs beyond the result, and what it is worth either way.
  // Build: the beaten side must be a name the crowd rates (popularity within
  // GOAL_RULES.buildGap of the challenger). End: the feud must be hot enough
  // to deserve an ending. Protect: a protected finish still needs a watchable
  // match. Stakes land on the target wrestler or the company at settlement.
  const GOAL_RULES = Object.freeze({
    buildScore: 65,
    buildGap: 10,
    protectShieldScore: 60,
    protectCleanScore: 75,
    endScore: 70,
    endHeat: 50,
  });
  const GOAL_STAKES = Object.freeze({
    build: Object.freeze({ met: { momentum: 4, popularity: 2 }, missed: { momentum: -3 } }),
    protect: Object.freeze({ met: {}, missed: { momentum: -4, morale: -3 } }),
    // A feud ended once it is Payoff Ready pays half as much again: the crowd was waiting for it.
    end: Object.freeze({ met: { popularity: 2, cashPerHeat: 150, readyBonus: 1.5 }, missed: { fanTrust: -3 } }),
  });
  const findWrestler = (roster, name) =>
    (Array.isArray(roster) ? roster : []).find(
      (w) => String(w.name).toLowerCase() === String(name || "").toLowerCase(),
    );
  // The strongest wrestler on the other side of the target, by popularity.
  function opponentStrength(segment, roster) {
    const partners = matchSide(segment, segment.goalTarget).map(nameKey);
    const others = splitParticipants(segment.participants)
      .filter((name) => !partners.includes(nameKey(name)))
      .map((name) => findWrestler(roster, name))
      .filter(Boolean);
    return others.length ? Math.max(...others.map((w) => Number(w.popularity || 0))) : null;
  }

  // Shown on the booking board before the show: what this goal needs, and any
  // reason it cannot be met as booked. Nothing here blocks the card.
  function goalOutlook(segment, context = {}) {
    const goal = BOOKING_GOALS[segment?.goal];
    if (!goal || segment.type !== "Match") return null;
    const warnings = [];
    let needs = "";
    if (segment.goal === "build") {
      needs = `${segment.goalTarget || "The challenger"} must win a match rated ${GOAL_RULES.buildScore}+ against someone the crowd rates.`;
      const target = findWrestler(context.roster, segment.goalTarget),
        strongest = opponentStrength(segment, context.roster);
      if (target && strongest !== null && strongest < Number(target.popularity || 0) - GOAL_RULES.buildGap)
        warnings.push(`Beating an opponent at popularity ${strongest} will not build ${target.name} (${target.popularity}). Book someone at ${Number(target.popularity) - GOAL_RULES.buildGap} or higher.`);
      if (/no contest|time limit/i.test(segment.finish))
        warnings.push("This finish awards no win, so the push will stall.");
      else if (segment.winner && segment.winner !== "—" && segment.goalTarget && !targetWins(segment))
        warnings.push(`${segment.winner} is booked to win, so the push will stall.`);
    } else if (segment.goal === "protect") {
      needs = `${segment.goalTarget || "They"} must win, lose behind a protected finish in a ${GOAL_RULES.protectShieldScore}+ match, or lose clean in a ${GOAL_RULES.protectCleanScore}+ match.`;
    } else {
      needs = `A decisive finish in a match rated ${GOAL_RULES.endScore}+, and a feud at heat ${GOAL_RULES.endHeat}+.`;
      const story = (context.storylines || []).find((x) => x.id === segment.storylineId);
      if (story && Number(story.heat || 0) < GOAL_RULES.endHeat)
        warnings.push(`${story.name} is only at heat ${story.heat}. Nobody will care how a cold feud ends.`);
    }
    return { label: goal.label, needs, warnings, stakes: describeStakes(segment.goal) };
  }
  function describeStakes(goalId) {
    return {
      build: "Met: challenger +4 momentum, +2 popularity. Missed: -3 momentum.",
      protect: "Missed: the wrestler loses 4 momentum and 3 morale.",
      end: "Met: the feud is finished, +2 popularity and $150 per point of heat ($225 if it is Payoff Ready). Missed: -3 fan trust.",
    }[goalId] || "";
  }

  // context may carry { roster, storylines }. Without them the extra checks
  // are skipped, so older callers keep the earlier rules.
  function evaluateGoal(result, context = {}) {
    const segment = result?.segment || {};
    const goal = BOOKING_GOALS[segment.goal];
    if (!goal || segment.type !== "Match") return null;
    const target = segment.goalTarget || "";
    const score = Number(result.score || 0);
    const finish = result.finishEffect || {};
    const won = !/no contest|time limit/i.test(segment.finish || "") &&
      Boolean(target) && targetWins(segment);
    let met = false,
      note = "";
    if (segment.goal === "build") {
      const targetWrestler = findWrestler(context.roster, target),
        strongest = opponentStrength(segment, context.roster),
        tooWeak =
          targetWrestler && strongest !== null &&
          strongest < Number(targetWrestler.popularity || 0) - GOAL_RULES.buildGap;
      met = won && score >= GOAL_RULES.buildScore && !tooWeak;
      note = !won
        ? `${target} did not win, so the push stalled.`
        : tooWeak
          ? `${target} beat an opponent at popularity ${strongest}. The crowd has seen that before; the push did not move.`
          : met
            ? `${target} won a match the crowd rated ${score}. The push is credible.`
            : `${target} won, but a ${score} match did not convince the crowd.`;
    } else if (segment.goal === "protect") {
      const shielded = finish.unclear || finish.dirty || finish.protectedLoser;
      met = won || (shielded && score >= GOAL_RULES.protectShieldScore) || score >= GOAL_RULES.protectCleanScore;
      note = won
        ? `${target} won and lost nothing.`
        : shielded && score >= GOAL_RULES.protectShieldScore
          ? `${target} lost, but the finish kept them strong.`
          : shielded && score < GOAL_RULES.protectCleanScore
            ? `${target} lost behind a protected finish, but a ${score} match made the protection look like an excuse.`
          : score >= GOAL_RULES.protectCleanScore
            ? `${target} lost clean, but a ${score} match made them look like a star.`
            : `${target} lost clean in a ${score} match and looks weaker for it.`;
    } else {
      const decisive = !finish.unclear && Boolean(segment.winner) && segment.winner !== "—";
      const storyline = (context.storylines || []).find((x) => x.id === segment.storylineId),
        heat = storyline ? Number(storyline.heat || 0) : null,
        cold = heat !== null && heat < GOAL_RULES.endHeat;
      met = decisive && score >= GOAL_RULES.endScore && !cold;
      const story = segment.storylineName || "The feud";
      note = !decisive
        ? `${story} did not get a decisive finish, so nothing was settled.`
        : cold
          ? `${segment.winner} won, but ${story} was only at heat ${heat}. The ending landed on an empty room.`
        : met
          ? `${segment.winner} won decisively in a ${score} match. ${story} has its ending.`
          : `${segment.winner} won decisively, but a ${score} match was a flat ending for ${story}.`;
    }
    return {
      index: result.index,
      goal: segment.goal,
      label: goal.label,
      target: goal.needsTarget ? target : "",
      storylineName: goal.needsStoryline ? segment.storylineName || "" : "",
      storylineId: goal.needsStoryline ? segment.storylineId || "" : "",
      met,
      note,
      stakes: goalStakes(segment, met, context),
    };
  }
  // What a judged goal changes. Wrestler effects name the target; company
  // effects go into the night's fallout.
  function goalStakes(segment, met, context = {}) {
    const rule = GOAL_STAKES[segment.goal]?.[met ? "met" : "missed"] || {};
    const out = { wrestler: "", momentum: 0, popularity: 0, morale: 0, fanTrust: 0, cash: 0, companyPopularity: 0 };
    if (segment.goal === "end") {
      const storyline = (context.storylines || []).find((x) => x.id === segment.storylineId);
      out.companyPopularity = rule.popularity || 0;
      out.cash = rule.cashPerHeat ? Math.round(rule.cashPerHeat * Number(storyline?.heat || 0) * (storyline?.status === "Payoff Ready" ? rule.readyBonus || 1 : 1)) : 0;
      out.fanTrust = rule.fanTrust || 0;
    } else {
      out.wrestler = segment.goalTarget || "";
      out.momentum = rule.momentum || 0;
      out.popularity = rule.popularity || 0;
      out.morale = rule.morale || 0;
    }
    return out;
  }

  function titleCanChange(segment) {
    return (
      segment.type === "Match" &&
      Boolean(segment.titleMatch) &&
      !/dq|count.out|no contest|time limit|ref mistake/i.test(
        segment.finish || "",
      ) &&
      splitParticipants(segment.participants).some(
        (name) =>
          name.toLowerCase() === String(segment.winner || "").toLowerCase(),
      )
    );
  }

  function grade(score) {
    if (score >= 85) return { label: "Excellent", tone: "good" };
    if (score >= 70) return { label: "Strong", tone: "good" };
    if (score >= 55) return { label: "Mixed", tone: "warn" };
    return { label: "Weak", tone: "bad" };
  }

  function momentumState(momentum) {
    if (momentum >= 85) return "Red Hot";
    if (momentum >= 70) return "Hot";
    if (momentum >= 58) return "Rising";
    if (momentum >= 40) return "Stable";
    return "Cold";
  }

  function styleBucket(style) {
    const lower = String(style || "").toLowerCase();
    if (lower.includes("big-event")) return "bigFight";
    if (lower.includes("showbiz")) return "showbiz";
    if (
      lower.includes("sports") ||
      lower.includes("official") ||
      lower.includes("house")
    )
      return "sports";
    if (lower.includes("nervous")) return "plain";
    return "neutral";
  }

  function wrestlerPreference(name) {
    return ["bigFight", "showbiz", "sports", "plain"][seededValue(name, 0, 3)];
  }
  function preferenceLabel(preference) {
    return (
      {
        bigFight: "big-fight introductions",
        showbiz: "theatrical showbiz hype",
        sports: "clean sports-style announcing",
        plain: "low-key no-nonsense intros",
      }[preference] || "neutral introductions"
    );
  }

  function baseSegmentScore(segment, index, cardLength) {
    const base =
      segment.type === "Match"
        ? 62
        : segment.type === "Promo"
          ? 56
          : segment.type === "Angle"
            ? 52
            : 48;
    const lengthBonus = Math.min(
      12,
      Math.max(-8, Number(segment.mins || 0) - 8),
    );
    const nameBonus = seededValue(
      `${segment.name}${segment.participants}`,
      -7,
      12,
    );
    const cardPositionBonus =
      index === cardLength - 1 ? 8 : index === 0 ? 3 : 0;
    const latePenalty = segment.lateChange ? -2 : 0;
    return base + lengthBonus + nameBonus + cardPositionBonus + latePenalty;
  }

  // Effort changes performance and workload in both modes. The injury
  // adjustment is personal, separate from the stipulation's show-wide risk.
  const EFFORT = Object.freeze({
    standard: Object.freeze({ label: "Standard", score: 0, fatigue: 0, risk: 0 }),
    conserve: Object.freeze({ label: "Conserve energy", score: -3, fatigue: -4, risk: 0 }),
    push: Object.freeze({ label: "Push the pace", score: 3, fatigue: 6, risk: 2 }),
  });
  function effortFor(segment) {
    const key = segment?.effort;
    return segment?.type === "Match" && typeof key === "string" && Object.hasOwn(EFFORT, key)
      ? EFFORT[key]
      : EFFORT.standard;
  }

  function matchTypeEffect(segment) {
    const type = String(segment.matchType || "Singles Match");
    const notes = [];
    let score = 0,
      audience = 0,
      fatigue = 0,
      injuryRisk = 0,
      clarity = 0,
      momentum = 0;
    let risky = false,
      spectacle = false;
    if (segment.type !== "Match")
      return {
        score,
        audience,
        fatigue,
        injuryRisk,
        clarity,
        momentum,
        risky,
        spectacle,
        notes: [],
      };

    if (type === "Singles Match") {
      clarity += 2;
      fatigue += 2;
      notes.push(
        "A standard singles match gave the card a clear competitive base.",
      );
    } else if (type === "Tag Team Match") {
      audience += 2;
      fatigue += 2;
      clarity -= 1;
      notes.push(
        "The tag format added energy, though the moving parts made the story slightly busier.",
      );
    } else if (type === "Triple Threat") {
      audience += 3;
      fatigue += 3;
      clarity -= 2;
      risky = true;
      notes.push(
        "The triple threat raised chaos and crowd energy, but made the finish harder to read.",
      );
    } else if (type === "Fatal Four Way") {
      audience += 4;
      fatigue += 4;
      clarity -= 3;
      risky = true;
      notes.push(
        "The four-way packed the ring with action, at the cost of clarity and fatigue.",
      );
    } else if (type === "Ladder Match") {
      score += 3;
      audience += 6;
      fatigue += 7;
      injuryRisk += 5;
      clarity -= 2;
      momentum += 2;
      risky = true;
      spectacle = true;
      notes.push(
        "The ladder match gave the show a spectacle spike, but added serious fatigue and injury risk.",
      );
    } else if (type === "Cage Match") {
      score += 2;
      audience += 5;
      fatigue += 6;
      injuryRisk += 4;
      clarity += 1;
      momentum += 2;
      risky = true;
      spectacle = true;
      notes.push(
        "The cage match made the feud feel important and boosted the big-fight atmosphere.",
      );
    } else if (type === "Hardcore Match") {
      audience += 6;
      fatigue += 8;
      injuryRisk += 6;
      clarity -= 3;
      momentum += 2;
      risky = true;
      spectacle = true;
      notes.push(
        "The hardcore stipulation created wild crowd energy, but the safety risk was obvious.",
      );
    } else if (type === "Iron Match") {
      score += 3;
      audience += 3;
      fatigue += 8;
      clarity += 3;
      momentum += 3;
      notes.push(
        "The iron match rewarded stamina and made the result feel definitive.",
      );
    } else if (type === "Battle Royal") {
      audience += 5;
      fatigue += 4;
      injuryRisk += 2;
      clarity -= 4;
      risky = true;
      spectacle = true;
      notes.push(
        "The battle royal felt like a big attraction, but individual stories were harder to follow.",
      );
    } else if (type === "Squash Match") {
      score -= 1;
      audience += 1;
      fatigue += 1;
      clarity += 3;
      momentum += 1;
      notes.push(
        "The squash match clearly highlighted the winner, but offered limited in-ring drama.",
      );
    }
    const effort = effortFor(segment);
    score += effort.score;
    // Settlement always adds at least three points for time in the ring.
    // Never let an unknown format with no workload restore stamina.
    fatigue = Math.max(-3, fatigue + effort.fatigue);
    if (effort === EFFORT.conserve)
      notes.push(`They conserved energy. Performance ${effort.score}, up to ${-effort.fatigue} less fatigue per wrestler.`);
    else if (effort === EFFORT.push)
      notes.push(`They pushed the pace. Performance +${effort.score}, fatigue +${effort.fatigue} and injury risk +${effort.risk} percentage points per wrestler.`);
    return {
      score,
      audience,
      fatigue,
      injuryRisk,
      clarity,
      momentum,
      risky,
      spectacle,
      notes,
    };
  }

  // The booking board quotes the same workload that the report applies.
  // Weekly recovery is separate and happens once, before the show.
  function workload(segment, effect = matchTypeEffect(segment)) {
    return segment.type === "Match"
      ? Math.max(3, Math.round(Number(segment.mins || 6) / 3)) + effect.fatigue
      : 1;
  }

  function finishEffect(segment) {
    const finish = String(segment.finish || "").toLowerCase();
    const isMatch = segment.type === "Match";
    const notes = [];
    let score = 0,
      audience = 0,
      clarity = 0,
      morale = 0,
      winnerMomentum = 0,
      loserMomentum = 0;
    let dirty = false,
      unclear = false;
    const protectedLoser = Boolean(segment.protectLoser);
    const titleBoost = Boolean(segment.titleMatch) ? 3 : 0;
    if (!isMatch) {
      if (finish.includes("promo win") || finish.includes("story beat")) {
        score += 1;
        clarity += 1;
        notes.push(
          `${segment.finish || "Story Beat"} gave the non-match segment a clearer purpose.`,
        );
      }
      return {
        score,
        audience,
        clarity,
        morale,
        winnerMomentum,
        loserMomentum,
        dirty,
        unclear,
        protectedLoser,
        titleBoost: 0,
        notes,
      };
    }
    if (
      finish.includes("clean pinfall") ||
      finish.includes("clean submission")
    ) {
      score += 4;
      clarity += 4;
      audience += 2;
      winnerMomentum += 3;
      loserMomentum -= protectedLoser ? 0 : 2;
      notes.push(
        `${segment.winningTeam || segment.winner || "The winner"} got a clean finish, improving credibility and giving the crowd a clear result.`,
      );
    } else if (finish.includes("dirty")) {
      score += 1;
      clarity -= 1;
      audience += 3;
      winnerMomentum += 2;
      loserMomentum += protectedLoser ? 1 : -1;
      dirty = true;
      notes.push(
        `${segment.winningTeam || segment.winner || "The winner"} stole the result with a dirty finish. Heat increased, but clarity took a small hit.`,
      );
    } else if (finish.includes("interference")) {
      score += 2;
      clarity -= 3;
      audience += 4;
      winnerMomentum += 2;
      loserMomentum += protectedLoser ? 2 : -1;
      dirty = true;
      unclear = true;
      notes.push(
        "Interference protected the loser and created story heat, but the finish was less satisfying.",
      );
    } else if (finish.includes("dq") || finish.includes("count-out")) {
      score -= 2;
      clarity -= 4;
      audience -= 1;
      loserMomentum += protectedLoser ? 1 : -2;
      unclear = true;
      notes.push(
        `${segment.finish} kept the story moving but risked frustrating fans who wanted a real result.`,
      );
    } else if (finish.includes("ref mistake")) {
      score -= 4;
      clarity -= 6;
      audience += 1;
      morale -= 2;
      unclear = true;
      notes.push(
        "The booked ref mistake made the result controversial and may annoy the wrestlers involved.",
      );
    } else if (finish.includes("time limit") || finish.includes("no contest")) {
      score -= 1;
      clarity -= 3;
      audience += 1;
      loserMomentum += 1;
      unclear = true;
      notes.push(
        `${segment.finish} avoided a decisive loss, but the crowd needed a stronger reason to accept it.`,
      );
    }
    if (segment.titleMatch) {
      score += titleBoost;
      audience += 2;
      notes.push("Title stakes lifted the importance of the match.");
    }
    if (protectedLoser && !finish.includes("clean")) {
      morale += 1;
      notes.push(
        "The loser was protected, reducing morale damage while keeping the story open.",
      );
    }
    return {
      score,
      audience,
      clarity,
      morale,
      winnerMomentum,
      loserMomentum,
      dirty,
      unclear,
      protectedLoser,
      titleBoost,
      notes,
    };
  }

  function announcerEffect(segment, announcerProfile) {
    const announcer = announcerProfile || {
      name: "Default Announcer",
      style: "House voice",
      hype: 60,
      clarity: 60,
      professionalism: 60,
    };
    if (segment.type !== "Match")
      return {
        boost: 0,
        audience: 0,
        notes: ["No direct wrestler intro effect on this non-match segment."],
        annoyed: [],
      };
    const style = styleBucket(announcer.style);
    let boost = 0,
      audience = 0;
    const notes = [],
      annoyed = [];
    splitParticipants(segment.participants).forEach((name) => {
      const preference = wrestlerPreference(name);
      if (preference === style) {
        boost += 3;
        audience += 2;
        notes.push(
          `${name} prefers ${preferenceLabel(preference)} and looked more fired up.`,
        );
      } else if (announcer.clarity < 55) {
        boost -= 3;
        audience -= 1;
        annoyed.push(name);
        notes.push(`${name} looked annoyed after a muddled introduction.`);
      } else if (announcer.hype < 45 && preference === "bigFight") {
        boost -= 2;
        audience -= 2;
        annoyed.push(name);
        notes.push(
          `${name} wanted a grander big-fight intro and came out flat.`,
        );
      } else {
        audience += 1;
        notes.push(
          `${name}'s intro was acceptable, but not a perfect style match.`,
        );
      }
    });
    return { boost, audience, notes, annoyed: [...new Set(annoyed)] };
  }

  function refereeEffect(segment, index, refereeProfile) {
    const referee = refereeProfile || {
      name: "Default Referee",
      control: 60,
      accuracy: 60,
      toughness: 60,
      drama: 50,
      quirk: "Calls the match mostly down the middle.",
    };
    if (segment.type !== "Match")
      return {
        score: 0,
        clarity: 0,
        notes: ["No referee impact on this non-match segment."],
        badCall: false,
        refBump: false,
        wrongWinner: false,
        injury: false,
        annoyed: [],
      };
    const chaos = seededValue(
      `${referee.name}-${segment.name}-${index}`,
      0,
      100,
    );
    let score = 0,
      clarity = 0;
    const notes = [];
    let badCall = false,
      refBump = false,
      wrongWinner = false,
      injury = false,
      annoyed = [];
    if (referee.control >= 80) {
      score += 2;
      clarity += 3;
      notes.push(
        `${referee.name} kept the pace controlled and the finish credible.`,
      );
    }
    if (referee.accuracy < 50 && chaos > 52) {
      score -= 5;
      clarity -= 6;
      badCall = true;
      annoyed = splitParticipants(segment.participants);
      notes.push(
        `${referee.name} missed a key rope break and the crowd argued with the finish.`,
      );
    }
    if (referee.accuracy < 45 && chaos > 78) {
      score -= 8;
      clarity -= 10;
      wrongWinner = true;
      badCall = true;
      annoyed = splitParticipants(segment.participants);
      notes.push(
        `${referee.name} appeared to count the wrong winner. Production had to scramble to explain it.`,
      );
    }
    if (referee.drama > 80 && chaos > 60) {
      score += 3;
      clarity -= 4;
      refBump = true;
      notes.push(
        `${referee.name} took a dramatic ref bump, which spiked chaos but muddied the finish.`,
      );
    }
    if (referee.toughness < 45 && refBump && chaos > 72) {
      score -= 4;
      clarity -= 5;
      injury = true;
      notes.push(
        `${referee.name} stayed down after the bump and a backup official was needed.`,
      );
    }
    return {
      score,
      clarity,
      notes,
      badCall,
      refBump,
      wrongWinner,
      injury,
      annoyed: [...new Set(annoyed)],
    };
  }

  function intelEffect(segment, preShowIntel) {
    if (!preShowIntel) return { boost: 0, audience: 0, notes: [] };
    const mentions =
      Boolean(preShowIntel.name) &&
      splitParticipants(segment.participants).some(
        (name) =>
          name.toLowerCase() === String(preShowIntel.name).toLowerCase(),
      );
    if (!mentions) return { boost: 0, audience: 0, notes: [] };
    if (preShowIntel.reacted || segment.intelReaction)
      return {
        boost: 2,
        audience: Number(preShowIntel.fanBonus || 8),
        notes: [
          `${preShowIntel.source || "Pre-show intel"} was addressed. Fans reacted strongly to seeing ${preShowIntel.name}.`,
        ],
      };
    return { boost: 0, audience: 0, notes: [] };
  }

  function productionSegmentEffect(segment, index, productionSetup) {
    const setup = productionSetup || {};
    const crew = setup.crew || {
      name: "Default Crew",
      camera: 60,
      timing: 60,
      director: 60,
      chaos: 50,
      cost: 0,
      quirk: "Basic production support.",
    };
    const equipment = setup.equipment || {
      name: "Default Equipment",
      safety: 60,
      visuals: 60,
      reliability: 60,
      cost: 0,
      quirk: "Basic reliable setup.",
    };
    const roll = seededValue(
      `${crew.name}-${equipment.name}-${segment.name}-${index}`,
      0,
      100,
    );
    let score = 0,
      audience = 0,
      safety = 0;
    const notes = [];
    let missedShot = false,
      equipmentIssue = false,
      stageSave = false;
    if (crew.camera >= 80 && segment.type === "Match") {
      score += 2;
      audience += 1;
      notes.push(
        `${crew.name} caught the important reactions and made the action feel bigger.`,
      );
    } else if (crew.camera < 55 && segment.type === "Match" && roll > 55) {
      score -= 4;
      audience -= 2;
      missedShot = true;
      notes.push(
        `${crew.name} missed a key camera shot, flattening the crowd reaction on broadcast.`,
      );
    }
    if (
      equipment.visuals >= 85 &&
      (segment.type === "Video" || segment.type === "Promo" || index === 0)
    ) {
      score += 3;
      audience += 2;
      stageSave = true;
      notes.push(
        `${equipment.name} made the presentation feel like a bigger event.`,
      );
    }
    if (
      (equipment.safety < 55 || equipment.reliability < 55) &&
      segment.type === "Match" &&
      roll > 65
    ) {
      score -= 5;
      safety -= 5;
      equipmentIssue = true;
      notes.push(
        `${equipment.name} caused a ringside/equipment scare that distracted from the match.`,
      );
    }
    if (
      crew.director >= 80 &&
      (segment.type === "Angle" || segment.type === "Promo")
    ) {
      score += 2;
      notes.push(`${crew.name}'s director helped the segment land cleanly.`);
    }
    return {
      score,
      audience,
      safety,
      notes,
      missedShot,
      equipmentIssue,
      stageSave,
    };
  }

  function productionShowEffects(card, productionSetup) {
    const setup = productionSetup || {};
    const crew = setup.crew || {
      name: "Default Crew",
      timing: 60,
      cost: 0,
      chaos: 50,
    };
    const sponsor = setup.sponsor || {
      name: "No Major Sponsor",
      money: 0,
      pressure: 0,
      mentions: 0,
      fine: 0,
    };
    const equipment = setup.equipment || {
      name: "Default Equipment",
      cost: 0,
      reliability: 60,
      safety: 60,
    };
    const timing = setup.timing || {
      name: "Flexible Slot",
      hardOut: 25,
      fineRisk: 10,
      overtimeFine: 0,
    };
    const safeCard = Array.isArray(card) ? card : [];
    const totalMinutes = safeCard.reduce(
      (sum, segment) => sum + Number(segment.mins || 0),
      0,
    );
    const targetMinutes = 150;
    const overrunMinutes = Math.max(0, totalMinutes - targetMinutes);
    const sponsorMentionsNeeded = Number(sponsor.mentions || 0);
    const sponsorSegments = safeCard.filter(
      (segment) =>
        String(segment.name || "")
          .toLowerCase()
          .includes("sponsor") ||
        String(segment.type || "")
          .toLowerCase()
          .includes("sponsor"),
    ).length;
    const sponsorMentionsMissed = Math.max(
      0,
      sponsorMentionsNeeded - sponsorSegments,
    );
    const overrunFine =
      overrunMinutes > 0 && Number(timing.fineRisk || 0) > 40
        ? Math.round(
            Number(timing.overtimeFine || 0) * Math.min(2, overrunMinutes / 15),
          )
        : 0;
    const sponsorPenalty =
      sponsorMentionsMissed > 0
        ? Math.round(
            Number(sponsor.fine || 0) *
              Math.min(
                1,
                sponsorMentionsMissed / Math.max(1, sponsorMentionsNeeded),
              ),
          )
        : 0;
    const productionCost = Number(crew.cost || 0) + Number(equipment.cost || 0);
    const sponsorRevenue = Number(sponsor.money || 0);
    const notes = [];
    if (overrunMinutes > 0)
      notes.push(
        `${timing.name} was pushed ${overrunMinutes} minute(s) over target.`,
      );
    if (overrunFine > 0)
      notes.push(
        `Broadcast timing triggered an overrun fine of $${overrunFine.toLocaleString()}.`,
      );
    if (sponsorMentionsMissed > 0)
      notes.push(
        `${sponsor.name} expected ${sponsorMentionsNeeded} sponsor mention(s), but ${sponsorMentionsMissed} were missed.`,
      );
    if (sponsorPenalty > 0)
      notes.push(
        `Sponsor penalty applied: $${sponsorPenalty.toLocaleString()}.`,
      );
    if (productionCost > 0)
      notes.push(
        `Production and equipment cost $${productionCost.toLocaleString()}.`,
      );
    if (sponsorRevenue > 0)
      notes.push(
        `${sponsor.name} contributed $${sponsorRevenue.toLocaleString()} in sponsor revenue.`,
      );
    return {
      totalMinutes,
      targetMinutes,
      overrunMinutes,
      overrunFine,
      sponsorMentionsNeeded,
      sponsorSegments,
      sponsorMentionsMissed,
      sponsorPenalty,
      productionCost,
      sponsorRevenue,
      notes,
    };
  }

  // Who is in the segment now matters. Star power and momentum lift any
  // segment; tired or unhappy wrestlers drag a match down. Names that are not
  // on the roster add nothing, so a card scored without a roster is unchanged.
  const FORM = Object.freeze({ wornAt: 60, tiringAt: 40, unhappyBelow: 50, happyAt: 75 });
  // when: "after" (the report, past tense) or "before" (the board's forecast).
  function performerEffect(segment, roster, when = "after") {
    const ahead = when === "before";
    const list = Array.isArray(roster) ? roster : [],
      people = splitParticipants(segment.participants)
        .map((name) => list.find((w) => String(w.name).toLowerCase() === name.toLowerCase()))
        .filter(Boolean),
      notes = [];
    if (!people.length) return { score: 0, star: 0, momentum: 0, condition: 0, notes };
    const average = (key, fallback) =>
      people.reduce((sum, w) => sum + Number(w[key] ?? fallback), 0) / people.length;
    const star = clamp(Math.round((average("popularity", 60) - 60) / 5), -4, 6),
      momentum = clamp(Math.round((average("momentum", 50) - 50) / 10), -3, 3);
    let condition = 0;
    if (segment.type === "Match") {
      const worn = [], tiring = [], unhappy = [], happy = [];
      for (const w of people) {
        const fatigue = Number(w.fatigue || 0), morale = Number(w.morale ?? 60);
        if (fatigue >= FORM.wornAt) worn.push(w.name);
        else if (fatigue >= FORM.tiringAt) tiring.push(w.name);
        if (morale < FORM.unhappyBelow) unhappy.push(w.name);
        else if (morale >= FORM.happyAt) happy.push(w.name);
      }
      condition = clamp(
        -3 * worn.length - tiring.length - 2 * unhappy.length + (happy.length === people.length ? 2 : 0),
        -10,
        2,
      );
      const both = (list) => list.join(" and "), are = (list) => (list.length === 1 ? "is" : "are");
      if (worn.length) notes.push(ahead ? `${both(worn)} ${are(worn)} worn down and will drag the match (-${3 * worn.length}).` : `${both(worn)} worked worn down and the match suffered (-${3 * worn.length}).`);
      if (tiring.length) notes.push(ahead ? `${both(tiring)} ${are(tiring)} tiring and may look a step slow (-${tiring.length}).` : `${both(tiring)} looked a step slow (-${tiring.length}).`);
      if (unhappy.length) notes.push(ahead ? `${both(unhappy)} ${are(unhappy)} unhappy and may go through the motions (-${2 * unhappy.length}).` : `${both(unhappy)} went through the motions while unhappy (-${2 * unhappy.length}).`);
      if (happy.length === people.length) notes.push(ahead ? "Everyone in the match is in good spirits (+2)." : "Everyone in the match was fresh in spirit and it showed (+2).");
    }
    if (star >= 3) notes.push(ahead ? `Star power should carry the segment (+${star}).` : `Star power carried the segment (+${star}).`);
    else if (star <= -2) notes.push(ahead ? `The crowd does not know these names well yet (${star}).` : `The crowd did not know these names well enough yet (${star}).`);
    if (momentum >= 2) notes.push(ahead ? `Hot momentum has the crowd ready (+${momentum}).` : `Hot momentum had the crowd ready (+${momentum}).`);
    else if (momentum <= -2) notes.push(ahead ? `Cold momentum may leave the crowd flat (${momentum}).` : `Cold momentum left the crowd flat (${momentum}).`);
    return { score: star + momentum + condition, star, momentum, condition, notes };
  }

  // Chemistry: the same wrestlers meeting again. Each earlier meeting that scored
  // CHEMISTRY.goodAt or better adds a point and each that flopped takes one away,
  // up to CHEMISTRY.max either way. Booking the same match-up in both of the last
  // two shows wears the crowd out. Read from the saved show history, so the board
  // quotes exactly what the report will apply.
  const CHEMISTRY = Object.freeze({ goodAt: 70, poorBelow: 55, max: 3, min: -2, overexposed: -3 });
  const matchupKey = (segment) =>
    splitParticipants(segment?.participants)
      .map((n) => n.toLowerCase())
      .sort()
      .join("|");
  function chemistry(segment, history, week, when = "after") {
    const none = { score: 0, meetings: 0, good: 0, poor: 0, overexposed: false, notes: [] };
    if (segment?.type !== "Match" || !Array.isArray(history)) return none;
    const key = matchupKey(segment);
    if (!key.includes("|")) return none;
    const now = Number(week) || Infinity,
      meetings = [];
    for (const show of history) {
      if (!(Number(show?.week) < now)) continue;
      (Array.isArray(show.card) ? show.card : []).forEach((seg, i) => {
        if (seg?.type === "Match" && matchupKey(seg) === key)
          meetings.push({ week: Number(show.week), score: Array.isArray(show.scores) ? Number(show.scores[i]) : NaN });
      });
    }
    if (!meetings.length) return none;
    const good = meetings.filter((m) => m.score >= CHEMISTRY.goodAt).length,
      poor = meetings.filter((m) => m.score < CHEMISTRY.poorBelow).length,
      lastTwo = Number.isFinite(now) && [now - 1, now - 2].every((w) => meetings.some((m) => m.week === w)),
      feel = clamp(good - poor, CHEMISTRY.min, CHEMISTRY.max),
      score = feel + (lastTwo ? CHEMISTRY.overexposed : 0),
      ahead = when === "before",
      notes = [];
    const times = `${meetings.length} time${meetings.length === 1 ? "" : "s"}`;
    if (feel > 0) notes.push(ahead ? `They have met ${times} and click (+${feel}).` : `They have met ${times} and it showed (+${feel}).`);
    else if (feel < 0) notes.push(ahead ? `Their earlier meetings fell flat (${feel}).` : `Their earlier meetings had fallen flat and this one carried that (${feel}).`);
    if (lastTwo) notes.push(ahead ? `The fans saw this match-up the last two weeks (${CHEMISTRY.overexposed}).` : `The fans had seen this match-up the last two weeks (${CHEMISTRY.overexposed}).`);
    return { score, meetings: meetings.length, good, poor, overexposed: lastTwo, notes };
  }

  function scoreCard(card, context = {}) {
    const safeCard = Array.isArray(card) && card.length ? card : [];
    return safeCard.map((segment, index) => {
      const announcerResult = announcerEffect(
        segment,
        context.announcerProfile,
      );
      const refereeResult = refereeEffect(
        segment,
        index,
        context.refereeProfile,
      );
      const intelResult = intelEffect(segment, context.preShowIntel);
      const productionResult = productionSegmentEffect(
        segment,
        index,
        context.productionSetup,
      );
      const finishResult = finishEffect(segment);
      const matchTypeResult = matchTypeEffect(segment);
      const base = baseSegmentScore(segment, index, safeCard.length);
      const performerResult = performerEffect(segment, context.roster);
      const chemistryResult = chemistry(segment, context.history, context.week);
      const score = clamp(
        base +
          performerResult.score +
          chemistryResult.score +
          announcerResult.boost +
          announcerResult.audience +
          refereeResult.score +
          refereeResult.clarity +
          intelResult.boost +
          intelResult.audience +
          productionResult.score +
          productionResult.audience +
          productionResult.safety +
          finishResult.score +
          finishResult.audience +
          finishResult.clarity +
          matchTypeResult.score +
          matchTypeResult.audience +
          matchTypeResult.clarity,
        1,
        99,
      );
      return {
        segment,
        index,
        base,
        score,
        grade: grade(score),
        announcerEffect: announcerResult,
        refereeEffect: refereeResult,
        intelEffect: intelResult,
        productionEffect: productionResult,
        finishEffect: finishResult,
        matchTypeEffect: matchTypeResult,
        performerEffect: performerResult,
        chemistryEffect: chemistryResult,
      };
    });
  }

  // Gains come slower the closer a figure is to the top: fans who already
  // trust you completely cannot trust you more. Losses are never softened.
  function dampGain(delta, current) {
    const d = Number(delta) || 0, c = Number(current) || 0;
    if (d <= 0) return d;
    const factor = c >= 90 ? 0.25 : c >= 80 ? 0.5 : 1;
    return Math.floor(d * factor);
  }

  function averageScore(results, predicate = null) {
    const filtered = predicate
      ? results.filter((result) => predicate(result.segment, result))
      : results;
    if (!filtered.length) return 0;
    return Math.round(
      filtered.reduce((sum, result) => sum + Number(result.score || 0), 0) /
        filtered.length,
    );
  }

  function buildFallout({
    overall = 0,
    commentary = 60,
    announcer = 60,
    referee = 60,
    preShowIntel = null,
    lateChanges = 0,
    annoyedNames = [],
    badCalls = 0,
    refInjuries = 0,
    productionShow = null,
    productionIncidents = 0,
    equipmentIncidents = 0,
    unclearFinishes = 0,
    dirtyFinishes = 0,
    riskyMatches = 0,
    injuryRiskTotal = 0,
  } = {}) {
    const fallout = {
      fanTrust: 0,
      popularity: 0,
      morale: 0,
      storyClarity: 0,
      cash: 0,
      notes: [],
    };
    if (overall >= 75) {
      fallout.fanTrust += 3;
      fallout.popularity += 3;
      fallout.notes.push("Strong show lifted fan trust and ticket demand.");
    } else if (overall < 55) {
      fallout.fanTrust -= 5;
      fallout.popularity -= 2;
      fallout.notes.push("Weak show hurt fan trust.");
    } else if (overall >= 65) {
      fallout.fanTrust += 1;
      fallout.popularity += 1;
      fallout.notes.push("Solid show won over a few more fans.");
    } else {
      fallout.notes.push("Steady show kept the company moving.");
    }
    if (commentary < 50) {
      fallout.storyClarity -= 4;
      fallout.notes.push("Poor commentary damaged story clarity.");
    } else if (commentary >= 80) {
      fallout.storyClarity += 3;
      fallout.notes.push("Strong commentary made the stories clearer.");
    }
    if (referee < 50) {
      fallout.storyClarity -= 3;
      fallout.fanTrust -= 2;
      fallout.notes.push("Poor refereeing damaged finish credibility.");
    } else if (referee >= 80) {
      fallout.storyClarity += 2;
      fallout.notes.push("Strong refereeing protected match finishes.");
    }
    if (badCalls) {
      fallout.fanTrust -= badCalls * 2;
      fallout.morale -= badCalls * 2;
      fallout.notes.push("Bad referee calls caused backstage complaints.");
    }
    if (refInjuries) {
      fallout.cash -= 5000;
      fallout.notes.push(
        "Referee injury created medical and production costs.",
      );
    }
    if (announcer < 50) {
      fallout.fanTrust -= 1;
      fallout.notes.push("Weak announcing made the show feel smaller.");
    }
    if (annoyedNames.length) {
      fallout.morale -= annoyedNames.length * 2;
      fallout.notes.push("Staff mistakes annoyed talent backstage.");
    }
    if (unclearFinishes) {
      fallout.fanTrust -= unclearFinishes;
      fallout.storyClarity -= unclearFinishes * 2;
      fallout.notes.push(
        "Unclear finishes made the card harder for fans to understand.",
      );
    }
    if (dirtyFinishes >= 3) {
      fallout.fanTrust -= 2;
      fallout.notes.push(
        "Too many dirty finishes made the show feel overbooked.",
      );
    }
    if (riskyMatches >= 3) {
      fallout.morale -= 2;
      fallout.notes.push(
        "A risky match-heavy card raised locker-room fatigue concerns.",
      );
    }
    if (injuryRiskTotal >= 10) {
      fallout.cash -= 3500;
      fallout.notes.push(
        "High-risk stipulations increased medical and insurance pressure.",
      );
    }
    if (preShowIntel && preShowIntel.reacted) {
      fallout.fanTrust += 2;
      fallout.popularity += 1;
      fallout.morale -= Number(preShowIntel.changeRisk || 4);
      fallout.cash += Number(preShowIntel.fanBonus || 8) * 700;
      fallout.notes.push(
        "Reacting to pre-show intel excited fans but created last-minute booking pressure.",
      );
    }
    if (preShowIntel && preShowIntel.ignored) {
      fallout.fanTrust -= 2;
      fallout.notes.push(
        "Ignoring pre-show intel kept the show stable but cooled some fan buzz.",
      );
    }
    if (lateChanges > 1) {
      fallout.morale -= 2;
      fallout.notes.push("Multiple late changes created backstage friction.");
    }
    if (productionShow) {
      fallout.cash +=
        Number(productionShow.sponsorRevenue || 0) -
        Number(productionShow.productionCost || 0) -
        Number(productionShow.overrunFine || 0) -
        Number(productionShow.sponsorPenalty || 0);
      fallout.notes.push(...(productionShow.notes || []));
      if (productionShow.overrunFine > 0) {
        fallout.fanTrust -= 1;
        fallout.storyClarity -= 1;
      }
      if (productionShow.sponsorPenalty > 0)
        fallout.notes.push(
          "Sponsor relationship damaged by missed obligations.",
        );
    }
    if (productionIncidents) {
      fallout.storyClarity -= productionIncidents;
      fallout.notes.push("Production incidents reduced broadcast clarity.");
    }
    if (equipmentIncidents) {
      fallout.morale -= equipmentIncidents * 2;
      fallout.cash -= equipmentIncidents * 2500;
      fallout.notes.push(
        "Equipment issues created safety concerns and repair costs.",
      );
    }
    return fallout;
  }

  window.RingmasterSim = Object.freeze({
    validateCard,
    entrantCount,
    BOOKING_GOALS,
    evaluateGoal,
    goalOutlook,
    goalStakes,
    GOAL_RULES,
    GOAL_STAKES,
    titleCanChange,
    seededValue,
    roll,
    clamp,
    splitParticipants,
    tagSides,
    matchSide,
    grade,
    momentumState,
    styleBucket,
    wrestlerPreference,
    preferenceLabel,
    baseSegmentScore,
    EFFORT,
    effortFor,
    matchTypeEffect,
    workload,
    finishEffect,
    announcerEffect,
    refereeEffect,
    intelEffect,
    productionSegmentEffect,
    productionShowEffects,
    performerEffect,
    FORM,
    chemistry,
    CHEMISTRY,
    scoreCard,
    dampGain,
    averageScore,
    buildFallout,
  });
})();
