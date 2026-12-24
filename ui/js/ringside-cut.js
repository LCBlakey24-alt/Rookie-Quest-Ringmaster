// Cut a broadcast from the resolved full match. Clocks inside poses, camera
// moves, crowd reactions and counts all stay on the original match timeline.
(() => {
  const limit = 88;
  const epsilon = 1e-7;
  // With the time somebody spends on the mat.
  const lasts = (beat) => beat.length + (beat.down?.hold ?? 0);
  const end = (beat) => beat.start + lasts(beat);

  function highlights(beats, budget, full, opening) {
    // Post-match analysis refers to these moments by time since the bell.
    // Include their complete source exchanges before filling out the cut.
    const moments = full.summary?.moments || [];
    const selected = [...new Set(moments.map((event) => full.at(opening + event.at).beat))].filter(
      (b) => b?.key,
    );
    for (const beat of selected) budget -= lasts(beat);
    const lead = (beat) => beat.ai?.lead ?? beat.offense;
    const swing = (beat) => beat.ai?.swing ?? beat.key === "counter";
    // Prefer high crowd reactions and a follow-up that pays off a turnover.
    // Give both wrestlers room, even if one offensive run is much louder.
    function value(beat) {
      const follow = selected.some(
        (b) => swing(b) && lead(b) === lead(beat) && Math.abs(end(b) - beat.start) < epsilon,
      );
      const setup = selected.some(
        (b) => b.attempt?.counts && lead(b) === lead(beat) && Math.abs(end(beat) - b.start) < epsilon,
      );
      const repeat = selected.some((b) => b.key === beat.key);
      const seen = selected.some((b) => lead(b) === lead(beat));
      return (
        (beat.ai?.heat ?? 0) +
        (follow || setup ? 0.7 : 0) +
        (beat.landing != null ? 0.2 : 0) -
        (repeat ? 1 : 0) -
        (seen ? 0.6 : 0)
      );
    }
    function choose(wanted) {
      let best,
        score = -Infinity;
      for (const beat of beats) {
        if (lasts(beat) > budget || selected.includes(beat) || !wanted(beat)) continue;
        const points = value(beat);
        if (points > score) {
          best = beat;
          score = points;
        }
      }
      if (!best) return false;
      selected.push(best);
      budget -= lasts(best);
      return true;
    }
    // Keep the entire attempt, including the escape. Never add a rope break
    // or a false finish that the match rules excluded.
    const include = (wanted) => {
      if (!selected.some(wanted)) choose(wanted);
    };
    // Whatever breaks in a match is seen to break.
    for (const at of full.breaks ?? []) include((b) => at >= b.start && at < end(b));
    include((b) => b.attempt?.counts);
    include((b) => b.attempt && !b.attempt.counts);
    include(swing);
    for (const third of [0, 2, 1]) {
      include((b) => Math.floor((3 * (b.start - opening)) / (full.bell - opening)) === third);
    }
    while (choose(() => true)) {
      // Fill only with whole exchanges, never a partial move.
    }
    return selected;
  }

  function edit(m, full) {
    // The celebration comes on top of the match, so it never costs an exchange.
    const room = limit + (full.celebration || 0);
    if (full.duration <= room) return [[0, full.duration]];
    const spans = new Set(full.chapters.map((c) => full.at(c.at).beat).filter(Boolean));
    const walks = [...spans].filter((b) => b.walk != null);
    const beats = [...spans].filter((b) => b.key);
    // Keep the billing, entrance stings, opening bell and final sequence.
    const opening = end(walks[1]);
    const clips = [
      [0, walks[0].start + 3.2],
      [walks[1].start, walks[1].start + 3.2],
      [opening, beats[0].start],
      [end(beats.at(-1)), full.duration],
    ];
    if (m.tags) {
      // The tag is the stretch of shared choreography between exchanges.
      for (let i = 1; i < beats.length; i++) {
        const from = end(beats[i - 1]);
        if (beats[i].start - from > epsilon) clips.push([from, beats[i].start]);
      }
    }
    const fixed = clips.reduce((sum, [a, b]) => sum + (b - a), 0);
    for (const b of highlights(beats, room - fixed, full, opening)) clips.push([b.start, end(b)]);
    return clips.sort(([a], [b]) => a - b);
  }

  function program(m, full) {
    let duration = 0,
      last = 0;
    const clips = edit(m, full).map(([from, to]) => {
      const start = duration;
      const cut = from - last > epsilon;
      duration += to - from;
      last = to;
      return { from, to, start, cut };
    });
    // Preserve exact source times at the projected cues. Subtracting two
    // match clocks can otherwise move a kickout or count one frame late.
    const anchors = new Map([[duration, full.duration]]);
    function local(clip, time) {
      const at = clip.start + (time - clip.from);
      anchors.set(at, time);
      return at;
    }
    // Half-open windows prevent an event on a cut from playing twice.
    function project(events) {
      const kept = [];
      for (const event of events) {
        const clip = clips.find(({ from, to }) => event.at >= from - epsilon && event.at < to - epsilon);
        if (clip) kept.push({ ...event, at: local(clip, event.at) });
      }
      return kept;
    }
    function at(time) {
      // Addition on the short clock and subtraction on a long one can
      // disagree by a tiny fraction of a frame. Prefer the incoming clip at the splice.
      const clip = clips.findLast((c) => c.start <= time + epsilon) || clips[0];
      const offset = Math.max(0, time - clip.start);
      return {
        ...full.at(anchors.get(time) ?? clip.from + offset),
        tv: true,
        cut: clip.cut && offset < 0.45,
      };
    }
    // Keep a replay inside the run of uninterrupted action on either
    // side of its hit. Adjacent exchanges without a cut share a span.
    function sourceSpan(time) {
      const previous = clips.findLast((c) => c.cut && c.start <= time + epsilon);
      const next = clips.findIndex((c) => c.cut && c.start > time + epsilon);
      return {
        from: previous?.from ?? 0,
        to: next < 0 ? full.duration : clips[next - 1].to - epsilon,
      };
    }
    const finish = clips.at(-1);
    return {
      at,
      sourceSpan,
      duration,
      bell: local(finish, full.bell),
      closing: local(finish, full.closing),
      celebration: full.celebration || 0,
      chapters: project(full.chapters),
      sounds: project(full.sounds),
      summary: full.summary,
    };
  }
  window.RingsideCut = Object.freeze({ program });
})();
