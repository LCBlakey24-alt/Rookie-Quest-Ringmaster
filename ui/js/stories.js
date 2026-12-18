// Chapter previews and reports share these rules. State changes are applied
// only inside the existing show settlement, never on the booking board.
(function () {
  const S = window.RingmasterState,
    L = window.RingmasterLocker,
    Sim = window.RingmasterSim;
  const { endScore, endHeat } = Sim.GOAL_RULES;
  function cast(story, roster) {
    if (!story) return [];
    // Original campaigns predate IDs. Once pinned, an ID may never be
    // reassigned to a different worker who happens to have the same name.
    if (story.participantIds) return story.participantIds.map((id) => L.byId(roster, id)).filter(Boolean);
    return Sim.splitParticipants(story.participants)
      .map((n) => L.byName(roster, n))
      .filter(Boolean);
  }

  function choices(story, roster) {
    if (!story || story.status === "Finished") return [];
    const [lead] = cast(story, roster);
    const actor = lead ? L.face(lead) : "The first rival";
    return [
      {
        id: "challenge",
        label: "Public challenge",
        hint: "Promo or angle with both rivals. Repeating last time’s challenge costs heat.",
      },
      {
        id: "betrayal",
        label: "Betrayal",
        hint:
          "Angle. " +
          actor +
          " turns on the other rival. Relationship −20 and the betrayed wrestler loses 3 morale.",
      },
      {
        id: "split",
        label: "Faction split",
        hint: "Angle. " + actor + " leaves their shared faction. Relationship −30.",
      },
      {
        id: "return",
        label: "Surprise return",
        hint: "Angle. Bring " + actor + " back after missing at least two consecutive shows.",
      },
      {
        id: "pursuit",
        label: "Title pursuit",
        hint: "Match. Put this story’s singles championship on the line for both rivals.",
      },
      {
        id: "payoff",
        label: "Feud finale",
        hint:
          "Match with the End a feud goal. Needs " +
          endHeat +
          " heat and a decisive " +
          endScore +
          "+ result. Finish on the target week for +2 fan trust.",
      },
    ];
  }

  function eligibleReturn(w) {
    const last = S.getShowHistory().find((show) =>
      show.card?.some((seg) =>
        Sim.splitParticipants(seg.participants).some((name, i) =>
          seg.participantIds?.[i]
            ? seg.participantIds[i] === L.id(w)
            : name.toLowerCase() === w.name.toLowerCase(),
        ),
      ),
    );
    return last && S.getWeek() - last.week >= 3;
  }

  function problem(segment, story, roster) {
    const kind = segment.storyBeat;
    if (!kind) return "";
    if (!story || story.status === "Finished") return "Choose an ongoing storyline first.";
    if (!choices(story, roster).some((x) => x.id === kind)) return "Choose a valid chapter.";
    const people = cast(story, roster);
    if (
      people.length !== 2 ||
      people[0] === people[1] ||
      (!story.participantIds && Sim.splitParticipants(story.participants).length !== 2)
    )
      return "This chapter needs a story with two roster members.";
    const [a, b] = people;
    const actual = Sim.splitParticipants(segment.participants).map((n) => L.byName(roster, n));
    if (actual.length !== 2 || !people.every((p) => actual.includes(p)))
      return "Book just " + L.face(a) + " and " + L.face(b) + " for this chapter.";
    if (kind === "challenge")
      return ["Promo", "Angle"].includes(segment.type) ? "" : "Use a promo or an angle for a challenge.";
    if (kind === "pursuit" || kind === "payoff") {
      if (segment.type !== "Match") return "This chapter needs a match.";
      if (kind === "payoff") {
        if (segment.goal !== "end") return "Set the booking goal to End a feud.";
        if (!(Number(story.heat) >= endHeat)) return "Build the rivalry to " + endHeat + " heat first.";
      } else {
        const title = S.getTitles().find((t) => t.id === story.linkedTitleId);
        if (!title || L.tag(title) || !segment.titleMatch || segment.titleId !== title.id)
          return "Put the story’s linked singles championship on the line.";
        if (segment.goal === "end") return "Choose Feud finale to end the rivalry.";
      }
      return "";
    }
    if (segment.type !== "Angle") return "Choose an angle for this chapter.";
    if (kind === "split" && (!a.faction || a.faction !== b.faction))
      return "Both rivals must belong to the same faction.";
    if (kind === "return" && !eligibleReturn(a))
      return L.face(a) + " must appear on a past show and then miss two shows.";
    return "";
  }

  function reaction(segment, story, roster, week, met) {
    const kind = segment.storyBeat;
    const { label } = choices(story, roster).find((x) => x.id === kind);
    const [a, b] = cast(story, roster).map(L.face);
    const onTime = kind === "payoff" && met && week === Number(story.payoffWeek);
    const winner = L.byName(roster, segment.winner);
    const result = winner ? L.face(winner) + " wins." : "No decisive winner.";
    const [heat, clarity, text] = {
      challenge: [7, 7, a + " calls out " + b + ". The crowd picks sides."],
      betrayal: [13, 3, a + " turns on " + b + ". The fans erupt."],
      split: [13, 6, a + " walks out of the faction, leaving " + b + " behind."],
      return: [14, 5, a + " returns to confront " + b + " to a standing ovation."],
      pursuit: [8, 6, "The rivals fight for " + (segment.titleName || "the title") + ". " + result],
      payoff: met
        ? [
            9,
            10,
            result + (onTime ? " The payoff lands on schedule. +2 fan trust." : " The rivalry is settled."),
          ]
        : [-6, -3, result + " The crowd still wants a convincing ending."],
    }[kind];
    const repeat = story.chapters?.at(-1)?.kind === kind && !["return", "payoff"].includes(kind);
    return {
      week,
      kind,
      label,
      text: repeat ? label + " again. The crowd has seen this before." : text,
      heat: repeat ? -8 : heat,
      clarity: repeat ? -2 : clarity,
      onTime,
    };
  }

  // Several segments can build the same rivalry on one show. Base each
  // change on the previous segment and credit only heat that actually fits.
  function outcomes(results, stories, storyRoster, week, goalResults) {
    const storyProgress = new Map();
    const storyResults = results
      .filter((r) => r.segment.storylineId)
      .map((r) => {
        const s = r.segment,
          original = stories.find((x) => x.id === s.storylineId);
        if (!original) return null;
        const story = storyProgress.get(original.id) || { ...original };
        let heatDelta = r.score >= 80 ? 8 : r.score >= 70 ? 5 : r.score >= 55 ? 2 : -5;
        let clarityDelta = r.score >= 75 ? 4 : r.score >= 55 ? 1 : -4;
        if (r.finishEffect.unclear) clarityDelta -= 4;
        if (r.finishEffect.dirty) heatDelta += 2;
        if (s.titleMatch) heatDelta += 2;
        if (r.matchTypeEffect.spectacle) heatDelta += 3;
        if (s.type === "Promo") clarityDelta += 2;
        const chapter =
          s.storyBeat &&
          reaction(
            s,
            story,
            storyRoster,
            week,
            goalResults.some((g) => g.index === r.index && g.met),
          );
        if (chapter) {
          heatDelta += chapter.heat;
          clarityDelta += chapter.clarity;
        }
        const heatAfter = S.clamp(Number(story.heat || 0) + heatDelta),
          clarityAfter = S.clamp(Number(story.clarity || 0) + clarityDelta);
        heatDelta = heatAfter - Number(story.heat || 0);
        clarityDelta = clarityAfter - Number(story.clarity || 0);
        let status = "Building";
        if (heatAfter >= 75 && clarityAfter >= 60) status = "Hot";
        if (heatAfter >= 85 && clarityAfter >= 70) status = "Payoff Ready";
        if (heatAfter < 40 && heatDelta <= 0) status = "Cooling";
        storyProgress.set(story.id, {
          ...story,
          heat: heatAfter,
          clarity: clarityAfter,
          status,
        });
        return {
          storylineId: story.id,
          storylineName: story.name,
          score: r.score,
          segmentName: s.name,
          ...(chapter
            ? {
                chapter: {
                  week,
                  kind: chapter.kind,
                  label: chapter.label,
                  text: chapter.text,
                  heatDelta,
                  onTime: chapter.onTime,
                },
              }
            : {}),
          heatBefore: story.heat,
          heatAfter,
          heatDelta,
          clarityBefore: story.clarity,
          clarityAfter,
          clarityDelta,
          statusBefore: story.status,
          statusAfter: status,
        };
      })
      .filter(Boolean);
    const STORY_IDLE = { Building: 2, Cooling: 2, Hot: 3, "Payoff Ready": 3 };
    const storyIdle = stories
      .filter((st) => st.status !== "Finished" && !storyResults.some((r) => r.storylineId === st.id))
      .map((st) => {
        const heatBefore = Number(st.heat || 0),
          clarityBefore = Number(st.clarity || 0),
          heatDelta = -(STORY_IDLE[st.status] ?? 2),
          heatAfter = S.clamp(heatBefore + heatDelta),
          clarityAfter = S.clamp(clarityBefore - 1);
        let statusAfter = st.status;
        if (statusAfter === "Payoff Ready" && heatAfter < 85) statusAfter = "Hot";
        if (statusAfter === "Hot" && heatAfter < 75) statusAfter = "Building";
        if (heatAfter < 40) statusAfter = "Cooling";
        return {
          storylineId: st.id,
          storylineName: st.name,
          idle: true,
          heatBefore,
          heatAfter,
          heatDelta: heatAfter - heatBefore,
          clarityBefore,
          clarityAfter,
          clarityDelta: clarityAfter - clarityBefore,
          statusBefore: st.status,
          statusAfter,
        };
      });
    return { storyResults, storyIdle };
  }

  window.RingmasterStories = Object.freeze({ cast, choices, problem, reaction, outcomes });
})();
