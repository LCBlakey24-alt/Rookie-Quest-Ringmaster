// Playback is a pure projection of a resolved match. Never roll a winner here.
(() => {
  const S = window.RingmasterState,
    T = window.RingmasterTalent,
    A = window.RingsideArt;
  const duration = 27;
  // The opening shot follows the 1.5 second title card. It holds on the whole
  // ring, then pushes in. A ring sponsor is credited for two seconds of it.
  const opening = Object.freeze({ hold: 2.6, credit: 3.45 });
  // Shared by the entrance pose and the audio track. Each step spends
  // its final fraction in double support before the opposite foot lifts.
  const gait = Object.freeze({ start: 1.74, step: 0.4, swing: 0.75, off: 0.585 });
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const smooth = (x) => x * x * (3 - 2 * x);
  // Keep the names used for presentation separate from the canonical
  // names on the card. Only registered teams have their own billing.
  function billing(s, aliases = s.aliases) {
    const sim = window.RingmasterSim;
    const names = sim.splitParticipants(s.participants);
    const display = (name) => {
      const i = names.findIndex((n) => n.toLowerCase() === String(name).toLowerCase());
      return aliases?.[i] || name;
    };
    const pair = !s.winningTeamId && sim.tagSides?.(s)?.find((side) =>
      side.some((name) => name.toLowerCase() === String(s.winner).toLowerCase()),
    );
    const name = pair ? pair.map(display).join(" & ") : s.winningTeam || display(s.winner);
    const participants = String(s.participants || "")
      .split(/(\s+vs\.?\s+|\s*[,&]\s*)/i)
      .map((part, i) => (i % 2 ? part : display(part.trim())))
      .join("");
    return { name, participants, verdict: name + (pair ? " win" : " wins") };
  }

  // Which corner brought the belt, which belt it is and where it goes. The
  // night's stamp says so exactly. A report from before the stamp only has
  // the name written on the booking, and shows a belt from the middle grade.
  function championship(s, names, winner) {
    if (!s.titleMatch) return null;
    const stamp = s.matchContext?.belt;
    const half = names.length / 2;
    const known = Array.isArray(stamp?.champions);
    const before = String(s.titleChampionBefore || "").toLowerCase();
    const seats = known
      ? stamp.champions.filter((i) => Number.isInteger(i) && i >= 0 && i < names.length)
      : names.flatMap((name, i) => (before && name.toLowerCase() === before ? [i] : []));
    const champions = [...new Set(seats.map((i) => Number(i >= half)))].sort();
    const level = Number.isInteger(stamp?.level) && stamp.level >= 1 && stamp.level <= 10 ? stamp.level : 5;
    const defended = champions.includes(winner);
    // A disqualification or a count-out never moves a title, so a challenger
    // who wins that way celebrates without it.
    const awarded = winner >= 0 && (defended || window.RingmasterSim.titleCanChange(s));
    return {
      level,
      champions,
      awarded,
      news: !awarded
        ? ""
        : champions.length === 2
          ? "undisputed champion"
          : defended
            ? "still champion"
            : s.interim
              ? "interim champion"
              : known || before
                ? "new champion"
                : "champion",
    };
  }

  const labelOf = (s) => (s.titleMatch ? s.titleName : s.qualifier ? s.name : s.matchType || s.name);
  // The sponsor who presents this match, if anybody does.
  const presenterOf = (s) => window.RingmasterSponsors?.byId(s.sponsorId) ?? null;
  function person(s, name, i, roster, studio) {
    const w = roster.find((w) => w.name.toLowerCase() === name.toLowerCase());
    const uid = s.participantIds?.[i] || T.idOf(w);
    const design = studio.wrestlers.find((x) => x.id === uid);
    const look = design || A.appearance(uid || name, s.roles?.[i] || w?.role);
    return { w, name: s.aliases?.[i] || w?.ringName || name, uid, look };
  }
  // Every match on the card as it was billed, with the kinds that ringside
  // cannot replay. Nothing in it says how any of them ended.
  function billed(card, roster, studio = S.studio()) {
    return card.flatMap((s) => {
      if (s.type !== "Match") return [];
      let seat = 0;
      const sides = window.RingmasterBroadcast.sides(s.participants).map((side) =>
        side.map((billed) => {
          const { name, uid, look } = person(s, billed, seat++, roster, studio);
          return { name, uid, look };
        }),
      );
      return sides.length < 2 ? [] : [{ sides, label: labelOf(s) || "Match", title: Boolean(s.titleMatch), presenter: presenterOf(s) }];
    });
  }
  function bouts(card, roster, studio = S.studio()) {
    return card.flatMap((s, index) => {
      if (s.type !== "Match") return [];
      const names = window.RingmasterSim.splitParticipants(s.participants);
      const sides = window.RingmasterBroadcast.sides(s.participants);
      const tags =
        names.length === 4 &&
        (s.teamIds?.length === 2 || window.RingmasterSim.tagSides?.(s)) &&
        sides.length === 2 &&
        sides.every((a) => a.length === 2);
      if (names.length !== 2 && !tags) return [];
      const context = window.RingsideAI?.context(s.matchContext, names.length);
      const actors = names.map((name, i) => {
        const { w, uid, look: original, name: billedAs } = person(s, name, i, roster, studio);
        const report = context?.workers[i];
        const look = report ? { ...original, style: report.style } : original;
        const fatigue = report?.fatigue ?? (Number(s.startFatigue?.[i] ?? w?.fatigue ?? 20) || 0);
        return { fatigue, name: billedAs, uid, look };
      });
      const draw = /no contest|time limit/i.test(s.finish) || !s.winner || s.winner === "—";
      const win = names.findIndex(
        (name, i) =>
          (s.winnerId && actors[i].uid === s.winnerId) ||
          name.toLowerCase() === String(s.winner || "").toLowerCase(),
      );
      if (!draw && win === -1) return [];
      const teams = tags ? [actors.slice(0, 2), actors.slice(2)] : [[actors[0]], [actors[1]]];
      const winner = draw ? -1 : Number(win >= names.length / 2);
      const style = teams[winner === 1 ? 1 : 0].at(-1).look.style;
      // The ring they are in: with ropes, or underground a bare platform or a cage.
      const frame = ["open", "cage"].find((kind) => kind === context?.frame) ?? "ropes";
      // Nobody has anything to climb where there are no corners.
      const flies = /fly|lucha/i.test(style) && frame !== "open";
      const move = flies ? "aerial" : /strik|brawl|fly|lucha/i.test(style) ? "kick" : "power";
      const result = draw
        ? s.finish
        : billing({ ...s, winner: names[win] }, actors.map((a) => a.name)).verdict + " · " + s.finish;
      return [
        {
          teams,
          winner,
          tags,
          context,
          effort: s.effort === "push" || s.effort === "conserve" ? s.effort : "standard",
          stakes: Boolean(s.titleMatch || s.qualifier || s.storyBeat || s.eventFormat === "Pay-per-view"),
          cage: /cage/i.test(s.matchType || "") && frame === "ropes",
          frame,
          concrete: context?.concrete === true,
          belt: championship(s, names, winner),
          format: s.matchType || "Singles Match",
          index,
          result,
          minutes: Math.max(1, Math.min(180, Number(s.mins) || 10)),
          move,
          finish: s.finish || "Decision",
          label: labelOf(s),
          presenter: presenterOf(s),
        },
      ];
    });
  }

  // All positions in metres, relative to each wrestler's own corner. The same
  // beats drive contact, recoil, camera shake, sound and the official's count.
  const decision = (m) => m.winner < 0 || /dq|count.out|interference|ref mistake/i.test(m.finish);
  const tagAt = 13.4,
    count = [21.25, 22.03, 22.81],
    // A hold is on from the first of these, and gives way at the taps.
    locked = 21.9,
    taps = [22.42, 22.63, 22.84],
    bell = 23.18,
    closing = 25.55;
  const pin = (m) => !decision(m) && !/submission/i.test(m.finish);
  // After the bell, in seconds from the end of the finish. The official
  // raises the winner's arm, or fetches the title and hands it over. A tag
  // team takes a second belt. Nobody celebrates a draw. This only follows the
  // result: every beat before it stays where it was.
  function victory(m) {
    if (!(m.winner >= 0)) return null;
    // A partner has further to walk, and the official further to go round.
    if (!m.belt?.awarded) {
      const w = m.tags ? 0.9 : 0;
      return { length: 9 + w, take: 3.2 + w, lift: 3.6 + w, raised: 4.4 + w, drop: 6.7 + w };
    }
    const second = m.tags ? 1.2 : 0,
      hand = m.tags ? 6.75 : 6.05;
    return {
      title: true,
      length: hand + 6.1 + second,
      collect: 2.45,
      leave: 3,
      meet: hand - 0.15,
      hand,
      second,
      lift: hand + 1.4 + second,
      raised: hand + 2.35 + second,
    };
  }
  // An exhausted wrestler can only drape across the chest. Pick once from
  // the same start fatigue and booked time for live, replay and highlights.
  function coverStyle(m, side = m.winner, minute = m.minutes, member = m.tags ? 1 : 0) {
    if (m.coverStyle === "hook" || m.coverStyle === "press") return m.coverStyle;
    const start = m.teams?.[side]?.[member]?.fatigue ?? 20;
    return start + Math.max(0, minute || 0) * (m.tags ? 1.1 : 1.8) >= 60 ? "press" : "hook";
  }
  function events(m) {
    const lead = m.winner < 0 ? 0 : m.winner;
    const moves = [
      [7.46, 0, "jab"],
      [8.09, 0, "cross"],
      [9.36, 1, "jab"],
      [10.67, 1, "kick"],
    ];
    if (decision(m)) moves.push([15.95, 0, "jab"], [17.14, 1, "cross"], [18.7, 0, "kick"]);
    else {
      moves.push([15.95, lead, "cross"]);
      if (m.move === "kick") moves.push([19.65, lead, "high"]);
    }
    return moves;
  }
  const impacts = (m) => [
    ...events(m).map((e) => e[0]),
    ...(decision(m) ? [] : m.move === "aerial" ? [16.71, 20.25] : [20.25]),
  ];
  function cues(m) {
    const list = impacts(m).flatMap((at) => [
      { at, sound: at === 16.71 || at === 20.25 ? "slam" : "strike" },
      { at: at + 0.075, sound: "crowd", options: { heat: at > 16 ? 0.91 : 0.44 } },
    ]);
    if (m.move === "aerial" && !decision(m)) {
      // The catch, three rope contacts, two boots on the pad and the
      // cable snapping back at takeoff all follow the corner pose clock.
      for (const [at, kind] of [
        [17.26, "grip"],
        [17.333, "rope"],
        [17.575, "rope"],
        [17.804, "rope"],
        [18.119, "pad"],
        [18.395, "pad"],
        [19.155, "release"],
      ])
        // Up the wire of a cage it is the same climb with another sound.
        list.push({ at, sound: "corner", options: { kind: m.frame === "cage" && /rope|release/.test(kind) ? "wire" : kind } });
    }
    if (pin(m)) for (const at of count) list.push({ at, sound: "mat" });
    else if (!decision(m)) for (const at of taps) list.push({ at, sound: "tap" });
    return list.sort((a, b) => a.at - b.at);
  }
  const frame = (t, x, y = 0.925, z = 0, r = 0, lean = 0.11, yaw = Math.atan2(z, Math.max(0.3, -x))) => [
    t,
    x,
    y,
    z,
    r,
    lean,
    yaw,
  ];
  // Shared position for a contested cover and the deciding fall.
  const cover = Object.freeze([0.676, 0.499, 0.463, 1.446, 0.025, 1.49]);
  function timeline(m, side) {
    const a = side === 0,
      lead = m.winner === side;
    const track = [
      frame(0, -1.96, 0.95, -0.12),
      frame(1.72, -1.96, 0.94, -0.12),
      frame(2.86, -1.44, 0.92, 0.52),
      frame(3.9, -0.93, 0.92, 0.58),
      frame(4.85, -0.65, 0.9, 0.11),
      frame(5.2, -0.415, 0.89, 0, 0, 0.22),
      frame(5.68, a ? -0.53 : -0.33, 0.85, 0, 0, 0.27),
      frame(6.15, a ? -0.32 : -0.54, 0.88, 0, 0, 0.21),
      frame(6.78, -0.68, 0.92),
      frame(7.15, a ? -0.62 : -0.49),
      // Leave room for the punching arm to extend after the shoulders turn.
      frame(7.46, a ? -0.463 : -0.546),
      frame(7.72, a ? -0.486 : -0.624),
      frame(8.09, a ? -0.39 : -0.587),
      frame(8.55, a ? -0.41 : -0.86, 0.925, -0.08),
      frame(9.05, a ? -0.48 : -0.64),
      frame(9.36, a ? -0.545 : -0.454),
      frame(9.81, a ? -0.66 : -0.486),
      frame(10.28, a ? -0.62 : -0.525),
      frame(10.67, a ? -0.57 : -0.45),
      frame(11.18, a ? -1.05 : -0.57, a ? 0.86 : 0.93, 0, 0, a ? 0.38 : 0.1),
    ];
    if (m.tags)
      track.push(
        // Turn and reach for the partner beyond the far ropes. The way out
        // again starts where that partner comes through them.
        ...(m.cage
          ? [
              frame(12.22, -1.72, 0.92, 0.03),
              frame(13.08, -2.28, 0.93, 0.05, 0, 0.04, 0.25),
              frame(tagAt, -2.39, 0.91, 0, 0, 0, 0.48),
              frame(13.77, -2.27, 0.93, -0.1),
            ]
          : [
              frame(12.18, -1.12, 0.92, 0.03, 0, 0.1, 0),
              frame(12.98, -1.5, 0.91, a ? -0.6 : 0.6, 0, 0.16, a ? -2.75 : 2.75),
              frame(tagAt, -1.584, 0.89, a ? -0.735 : 0.735, 0, 0.26, a ? -2.95 : 2.95),
              frame(14.36, -2.14, 0.92, a ? -0.26 : 0.26, 0, 0.12, 0),
            ]),
        frame(14.95, m.cage ? -0.9 : -1.26, 0.91),
      );
    else
      track.push(
        frame(12.12, -1.02, 0.92, -0.6),
        frame(12.96, -0.89, 0.926, -0.65),
        frame(14.34, -0.87, 0.935, 0.25),
        frame(14.95, -0.78, 0.915, 0.24),
      );
    track.push(frame(15.61, -0.52), frame(15.95, lead ? -0.448 : -0.527));
    if (decision(m)) {
      return track.concat([
        frame(16.56, a ? -0.59 : -0.68),
        frame(17.14, a ? -0.566 : -0.426),
        frame(17.63, a ? -0.91 : -0.44),
        frame(18.7, a ? -0.51 : -0.5),
        frame(19.34, a ? -0.65 : -0.93),
        frame(20.5, -0.8, 0.89, 0.34),
        frame(21.64, -1.12, 0.91),
        frame(23.25, -1.35, 0.92),
        frame(24.34, -1.45, 0.96, 0.12, 0, 0.04),
        frame(duration, -1.45, 0.94, 0.13),
      ]);
    }
    if (lead) {
      if (m.move === "aerial")
        track.push(
          frame(16.32, -0.56),
          frame(17.23, -2.22, 0.93),
          frame(17.58, -2.69, 0.72, 0, 0, 0.58),
          frame(17.94, -3.0, 1.36, 0, 0, 0.54),
          frame(18.26, -3.11, 1.97, 0, 0, 0.42),
          frame(18.58, -3.12, 2.06, 0, 0, 0.42),
          frame(18.82, -3.18, 1.94, 0, 0, 0.61),
          frame(19.155, -2.946, 2.322, 0, 0.32, 0.17),
          // Preserve launch velocity and gravity through the apex, then
          // compress on contact. Dense samples avoid easing into the mat.
          ...Array.from({ length: 22 }, (_, i) => {
            const f = (i + 1) / 22,
              dt = 1.095 * f;
            return frame(
              19.155 + dt,
              -2.946 + 2.866 * f,
              lerp(2.322, 0.409, f) + 4.905 * dt * (1.095 - dt),
              0.12 * f,
              lerp(0.32, 1.501, 1 - (1 - f) ** 2),
              0.17 * (1 - f),
              0.28 * f * f,
            );
          }),
          frame(20.305, -0.047, 0.329, 0.143, 1.521, 0, 0.303),
          frame(20.434, -0.025, 0.393, 0.186, 1.48, 0, 0.51),
        );
      else if (m.move === "kick")
        track.push(
          frame(16.66, -0.9),
          frame(17.66, -1.89, 0.93, 0.08),
          frame(18.36, -1.91, 0.805, 0.08, 0, 0.36),
          frame(19.12, -0.82, 0.9),
          frame(19.65, -0.39, 0.981),
          frame(20.03, -0.54, 0.915),
          frame(20.25, -0.545, 0.81, 0, 0, 0.41),
        );
      else
        track.push(
          // Scoop, press and turn. ringside-press.mjs holds the detail.
          frame(16.61, -0.5, 0.92, 0, 0, 0.14, 0),
          frame(17.3, -0.24, 0.74, 0, 0, 0.26, 0),
          frame(17.86, -0.18, 0.92, 0, 0, 0, 0),
          frame(18.46, 0.05, 0.95, 0.23, 0, 0.02, 0.68),
          frame(19.12, 0.27, 0.945, 0.6, 0, 0.03, 1.5),
          frame(19.62, 0.3, 0.95, 0.67, 0, 0, Math.PI / 2),
          frame(20.25, 0.4, 0.78, 0.66, 0.18, 0.4, Math.PI / 2),
        );
      if (pin(m))
        track.push(
          frame(20.72, ...cover),
          frame(22.9, ...cover),
          frame(23.29, -0.31, 0.47, 0.44, 0.48, 0.54, 0.35),
          frame(23.86, -0.685, 0.817, 0.46, 0, 0.33, 0.07),
          frame(24.55, -0.87, 0.963, 0.435, 0, -0.062, -0.66),
          frame(duration, -0.89, 0.96, 0.43, 0, -0.045, -0.8),
        );
      else {
        // To the near shoulder for the hold, and away again after the bell.
        // ringside-submission.mjs plays the hold itself in between.
        const turn = Math.PI;
        // Clear of the opponent's legs first, then up to the shoulder.
        if (m.move === "kick")
          track.push(frame(20.5, -0.38, 0.87, 0.52, 0, 0.2, 0.2), frame(20.78, 0.18, 0.87, 0.8, 0, 0.26, 0.4));
        if (m.move === "power") track.push(frame(20.74, 0.7, 0.85, 0.84, 0, 0.3, Math.PI / 2));
        track.push(
          frame(21.14, 0.8, 0.82, 0.84, 0.1, 0.4, Math.PI / 2),
          frame(23.6, 0.8, 0.9, 0.75, 0.06, 0.16, Math.PI / 2),
          frame(24.6, 0.78, 0.9, 0.75, 0.06, 0.16, Math.PI / 2 + 0.1),
          // One corner turns to the camera. The other goes round by the boots.
          // Both are still by the end, so the celebration starts from rest.
          ...(a
            ? [frame(24.86, 0.6, 0.93, 0.8, 0, 0.08, turn), frame(25.22, 0.22, 0.95, 0.9, 0, 0, 4.3)]
            : [frame(24.86, 0.56, 0.93, 0.76, 0, 0.08, turn), frame(25.22, 0.14, 0.95, 0.78, 0, 0, turn)]),
          frame(duration, a ? 0.22 : 0.14, 0.95, a ? 0.9 : 0.78, 0, 0, a ? 4.3 : turn),
        );
      }
    } else {
      const fall = [-0.33, 0.142, 0, -Math.PI * 0.5, 0, 0];
      if (m.move === "aerial")
        track.push(
          frame(16.14, -0.57, 0.955, 0, -0.28, -0.18),
          frame(16.44, -0.474, 0.61, 0, -1.04),
          frame(16.71, ...fall),
          frame(20.15, ...fall),
        );
      else if (m.move === "kick")
        track.push(
          frame(16.69, -0.97, 0.902),
          frame(17.89, -0.95, 0.88, 0, 0, 0.28),
          frame(19.07, -0.63, 0.91),
          frame(19.65, -0.47, 0.92),
          frame(19.86, -0.61, 0.91, 0, -0.395, -0.25),
          frame(20.14, -0.48, 0.46, 0, -1.23, 0),
          frame(20.25, ...fall),
        );
      else
        track.push(
          frame(16.61, -0.6, 0.92),
          frame(17.0, -0.36, 0.92, -0.04),
          frame(17.3, -0.29, 0.92, -0.13),
          frame(17.95, -0.23, 1.35, 0.16, -1.28, 0, 0),
          frame(18.56, 0.06, 2.15, -0.12, -Math.PI / 2, 0, 0),
          frame(19.62, -0.12, 2.17, -0.53, -Math.PI / 2, 0, 0),
          frame(20.0, -0.25, 1.4, -0.2, -Math.PI / 2, 0, 0),
          frame(20.25, ...fall),
        );
      track.push(
        frame(20.31, -0.33, 0.167, 0, fall[3], 0.045),
        frame(20.56, ...fall),
        frame(duration, ...fall),
      );
    }
    return track;
  }

  // Monotone cubic interpolation carries velocity through consecutive waypoints
  // but never overshoots the canvas or reverses a limb at a stationary contact.
  function pose(track, t) {
    let j = 1;
    while (j < track.length - 1 && track[j][0] < t) j++;
    const a = track[j - 1],
      b = track[j],
      h = b[0] - a[0],
      u = clamp((t - a[0]) / h);
    const slope = (v, w) => (v * w > 0 ? (2 * v * w) / (v + w) : 0);
    const prev = track[j - 2],
      next = track[j + 1];
    function at(i) {
      const d = (b[i] - a[i]) / h;
      const v = prev ? slope(d, (a[i] - prev[i]) / (a[0] - prev[0])) : 0;
      const w = next ? slope(d, (next[i] - b[i]) / (next[0] - b[0])) : 0;
      return lerp(a[i], b[i], smooth(u)) + h * u * (1 - u) * ((1 - u) * v - u * w);
    }
    return { x: at(1), y: at(2), z: at(3), pitch: at(4), spine: at(5), yaw: at(6) };
  }
  // "Raven Blade · new champion", once the belt is in the winner's hands.
  function crowned(m) {
    const names = m.teams[m.winner].map((a) => a.name).join(" & ");
    return names + " · " + m.belt.news + (m.tags ? "s" : "");
  }
  function caption(m, t) {
    if (t >= bell) return m.result;
    if (t >= 20.82)
      return decision(m)
        ? "The official calls for the bell"
        : !pin(m)
          ? t < locked
            ? "Looking for the submission"
            : t < taps[0]
              ? "Submission locked in!"
              : "Tap out!"
          : t < count[0]
            ? "Cover!"
            : t < count[1]
              ? "ONE"
              : t < count[2]
                ? "TWO"
                : "THREE!";
    if (t >= 16.75)
      return decision(m)
        ? "Trading blows"
        : { aerial: m.frame === "cage" ? "Off the top of the cage!" : "Off the top rope!", kick: "Running high kick!", power: "Overhead slam!" }[m.move];
    if (t >= 15.42) return "Right cross";
    if (t >= 11.92) return m.tags ? "Both teams make the tag" : "Circling the ring";
    if (t >= 10.12) return "Front kick";
    if (t >= 8.99) return "Counterpunch";
    if (t >= 7.15) return "Jab and cross";
    if (t >= 4.93) return "Collar and elbow tie-up";
    return m.label;
  }

  // A ringside still can punctuate a matching move. Never use one for a different
  // performer, a different stipulation, a tag, or a finish that hasn't happened.
  function cutaways(m) {
    if (m.tags) return [];
    const [left, right] = m.teams.flat();
    const singles = m.format === "Singles Match";
    const sol =
      left.look.photo === "tempest" &&
      left.look.frame !== "female" &&
      left.look.build === "Athletic" &&
      left.look.skin === "#bd714a" &&
      left.look.hair === "Mask" &&
      left.look.gear === "#00afbf" &&
      right.uid === "RM004" &&
      singles;
    const raven = left.uid === "RM001" && right.uid === "RM005" && singles;
    const cross = left.uid === "RM003" && right.uid === "RM004" && m.cage;
    if (!sol && !raven && !cross) return [];
    const sheet = sol ? "tormenta" : raven ? "raven" : "cage";
    const shots = [
      { from: 5.25, until: 6.04, file: sol ? "../assets/marketing/midnight-circuit.webp" : null, cell: 0 },
      { from: 9.35, until: 9.78, cell: sol ? 2 : 1 },
    ];
    if (m.winner === 0 && !decision(m)) {
      if ((sol || raven) && m.move === "aerial") {
        shots.push(
          { from: 18.28, until: 18.74, cell: sol ? 0 : 2 },
          { from: 19.35, until: 19.82, cell: sol ? 1 : 3 },
        );
      }
      if (cross && m.move === "kick") shots.push({ from: 19.61, until: 20.02, cell: 2 });
      if (!raven && /pinfall/i.test(m.finish)) shots.push({ from: 21.53, until: 22.75, cell: 3 });
    }
    return shots.map((s) => ({ ...s, sheet: "../assets/ringside/" + sheet + ".webp" }));
  }
  // Full replays insert exchanges at two settled stances. Every beat can be
  // reconstructed directly by time. Nothing here rolls a result or writes a save.
  const titles = {
    drag: "Elbow pull · resistance",
    turn: "Wrist control · spin",
    rebound: "Running clothesline",
    dropkick: "Standing dropkick",
    powerbomb: "Powerbomb",
    suplex: "Vertical suplex",
    chokeslam: "Chokeslam",
    clinch: "Collar and elbow",
    flurry: "Striking exchange",
    counter: "Counter combination",
    hold: "Side headlock",
    body: "Body shots",
    wristlock: "Standing wristlock",
    cover: "Pin attempt",
    knee: "Short-arm knee",
    outside: "Fight at ringside",
  };
  // A fight outside the ropes takes the time of two exchanges. Its bodies run
  // on a script of this many seconds (ringside-outside.mjs). Whatever the two
  // slots have left over goes into the holds, where nobody is moving:
  // [from, to, share]. `marks` are the script's own cues.
  const outside = {
    length: 16.1,
    holds: [
      [3.95, 4, 0.1],
      [9.14, 9.3, 0.4],
      [10.14, 10.24, 0.2],
      [11, 11.08, 0.3],
    ],
    flat: 2.85,
    marks: { line: 1.95, floor: 3.05, back: 3.58, drop: 5.66, wall: 8.7, chops: [9.75, 10.6], apron: 12.72, safe: 14.05 },
  };
  function outsideScript(length) {
    const spare = Math.max(0, length - outside.length);
    const knots = [[0, 0]];
    let late = 0;
    for (const [from, to, share] of outside.holds) {
      knots.push([from + late, from]);
      late += share * spare;
      knots.push([to + late, to]);
    }
    knots.push([length, outside.length]);
    // The script's seconds on the exchange's own clock.
    const at = (mark) => {
      let k = 1;
      while (k < knots.length - 1 && mark > knots[k][1]) k++;
      const [a, from] = knots[k - 1],
        [b, to] = knots[k];
      return a + ((b - a) * (mark - from)) / (to - from);
    };
    return { knots, at };
  }
  // Later moves share the place of an older one on the match clock.
  const formTitles = {
    popup: "Pop-up powerbomb",
    spinebuster: "Spinebuster",
    driver: "Back-to-back driver",
    cutter: "Pop-up cutter",
    sunset: "Sunset flip",
  };
  // A fixed number for each wrestler, so their turns do not all line up.
  const tally = (uid) => [...String(uid)].reduce((n, c) => n + c.charCodeAt(0), 0);
  const hitName = {
    clothesline: "Clothesline",
    dropkick: "Both boots connect!",
    knee: "Knee to the body",
    jab: "Jab",
    cross: "Right cross",
    kick: "Front kick",
    high: "High kick",
    chop: "Chop",
    forearm: "Forearm smash",
    hook: "Body shot",
    low: "Low kick",
  };
  function legacyProgram(m, count, pick) {
    const specials = ["drag", "turn", "rebound", "counter", "suplex", "chokeslam", "powerbomb", "hold"];
    // Vary the early exchanges by matchup while guaranteeing coverage.
    for (let j = specials.length - 1; j > 0; j--) {
      const h = pick(j + 1);
      [specials[j], specials[h]] = [specials[h], specials[j]];
    }
    const pools = [
      ["clinch", "flurry", "body", "drag", "counter", "turn", "rebound"],
      [
        "drag",
        "suplex",
        "turn",
        "hold",
        "counter",
        "powerbomb",
        "clinch",
        "body",
        "rebound",
        "flurry",
        "chokeslam",
      ],
      ["rebound", "counter", "suplex", "hold", "flurry", "chokeslam", "powerbomb", "drag"],
    ];
    // These replace exchanges within the booked clock. Neither picks a winner.
    // Avoid signalling a pin or a mandatory rope break under incompatible rules.
    const competitive = !/squash|battle royal|ladder/i.test(m.format);
    const breakAt =
      competitive && !m.cage && !/cage|hardcore|no dq/i.test(m.format)
        ? Math.max(count >= 11 ? specials.length : 1, Math.floor(count * 0.42))
        : -1;
    const kneeAt = Math.max(count >= 11 ? specials.length + 1 : 0, breakAt + 1, Math.floor(count * 0.59));
    const coverAt =
      competitive && !/submission only|last man standing/i.test(m.format)
        ? Math.max(kneeAt + 1, Math.floor(count * 0.81))
        : -1;
    // Keep the opening set and any rule-specific spots. A long
    // match can feature a reprise by a high flyer later in the bout.
    let lastDrop = -1;
    let prev,
      offense = pick(2);
    return (i, active, progress) => {
      const pool = pools[progress < 0.24 ? 0 : progress < 0.78 ? 1 : 2];
      let key = i < specials.length ? specials[i] : pool[pick(pool.length)];
      if (i >= specials.length && key === prev) key = key === "counter" ? "drag" : "counter";
      prev = key;
      const fatigue = m.teams.map((team) =>
        clamp(team[active].fatigue / 100 + progress * (m.tags ? 0.44 : 0.64)),
      );
      if (pick(100) < 38 + fatigue[offense] * 39 || key === "counter") offense = 1 - offense;
      const style = m.teams[offense][active].look.style;
      const heavy = /power|brawl/i.test(style),
        technical = /tech|sub/i.test(style);
      if (i >= specials.length && key === "flurry" && pick(3) === 1)
        key = heavy ? "powerbomb" : technical ? "hold" : "counter";
      if (
        i >= specials.length &&
        i !== breakAt &&
        i !== coverAt &&
        i !== kneeAt &&
        (lastDrop < 0 || (i - lastDrop >= 18 && /fly|lucha|aerial/i.test(style) && key === "flurry"))
      ) {
        key = "dropkick";
        lastDrop = i;
      }
      if (i === breakAt) key = "wristlock";
      else if (i === coverAt) key = "cover";
      if (i === kneeAt) key = "knee";
      return { key, offense, fatigue };
    };
  }
  // From the fifth book a hard landing keeps somebody down. The exchange stops
  // its clock when the other one is back on their feet, for as long as it takes.
  // Everything here is seconds from the start of the exchange.
  const mat = { still: 0.32, settle: 0.15 };
  function grounded(m, turn, { wait, slow, hurt }, { index, member, total, landing, form, edge, next }) {
    const { key, offense } = turn;
    const fell = landing * total,
      hinge = (1 - edge) * total;
    const from = fell + mat.still;
    const hold = Math.max(...wait.map((w, side) => w + slow[side]));
    // A sit-out leaves them on their knees with the head on the mat.
    const flat = form !== "driver";
    const victim = 1 - offense;
    // Somebody who went down with them has no breath for anything else.
    const idle =
      !wait[offense] &&
      window.RingsideAI.meanwhile(m, turn, {
        index,
        member,
        from: hinge,
        to: from + wait[victim],
        end: hinge + hold,
        flat,
        supine: flat && form !== "cutter",
        next,
      });
    const sides = wait.map((w, side) => {
      if (!w) return null;
      // Somebody who has just made them miss does not lie there any longer.
      const dodged = side === victim && idle?.miss;
      const up = dodged ? idle.at + 0.3 : from + w;
      // Up on an elbow, and it goes from under them again.
      const tries = [];
      const beaten = side === victim && (idle?.stomps || idle?.act === "drop");
      const count = flat && !beaten ? (w > 5.2 ? 2 : w > 2.7 ? 1 : 0) : 0;
      for (let n = 0; n < count; n++)
        tries.push({
          at: from + w * (count > 1 ? [0.3, 0.62][n] : 0.42),
          reach: (count > 1 && !n ? 0.52 : 0.7) * (key === "rebound" ? 0.6 : key === "powerbomb" && !form ? 1 : 0.94),
          lift: 0.95,
          held: 0.32,
          drop: 0.44,
        });
      const rest = from + Math.min(mat.settle, w / 2);
      // Somebody who has just made them miss is up in a hurry.
      const done = dodged ? Math.min(hinge + w + slow[side], up + 1) : hinge + w + slow[side];
      return { from, rest, up, done, tries, hurt: hurt[side], ...(dodged ? { quick: true } : {}) };
    });
    return { hold, hinge, sides, idle: idle || null, seed: Math.floor(997 * fell + 31 * index) };
  }
  // Seconds of the exchange still to come out of the pause at this point of it.
  const paused = (beat, local) =>
    beat.down ? Math.max(0, Math.min(beat.down.hold, local - beat.down.hinge)) : 0;
  // When an exchange is over, with the time on the mat.
  const over = (beat) => beat.start + beat.length + (beat.down?.hold ?? 0);

  function program(m, full = false) {
    const running = full ? m.minutes * 60 : bell - 1.5;
    const extra = running - (bell - 1.5),
      walk = full ? 14 : 0;
    const shift = walk + extra,
      end = bell + shift;
    // When a tag is made, on the programme's own clock.
    let swap = walk + tagAt;
    const chapters = [],
      sounds = [],
      spans = [],
      bombs = {};
    const add = (at, title) => chapters.push({ at, title });
    const cue = (at, sound, options) => sounds.push({ at, sound, options });
    const append = (start, length, t, info = {}) => spans.push({ start, length, t, ...info });
    let seed = 2166136261;
    for (const ch of [m.index, m.format, ...m.teams.flat().map((a) => a.uid || a.name), m.minutes].join("|"))
      seed = Math.imul(seed ^ ch.charCodeAt(), 16777619) >>> 0;
    function pick(n) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor((n * seed) / 4294967296);
    }
    // What each side comes out to, where the page has the recordings.
    const themes = window.RingmasterSoundtrack?.themesFor(m.teams) ?? [];
    if (full) {
      for (let s = 0; s < 2; s++) {
        const actor = m.teams[s][0],
          start = 1.5 + s * 7;
        add(start, actor.name + " · entrance");
        const pose =
          Array.from(actor.uid || actor.name).reduce((n, c) => (31 * n + c.charCodeAt()) >>> 0, 0) % 3;
        append(start, 7, 1.5, { walk: s, pose, gait });
        for (let n = 0; ; n++) {
          const landing = gait.start + (n + gait.swing) * gait.step;
          if (landing >= 7) break;
          cue(start + landing, "footstep", { foot: n % 2, gain: Math.min(1, 0.25 + n * 0.23) });
        }
        cue(start, "stinger", { seed: actor.uid || actor.name, theme: themes[s] });
        cue(start + 1.22, "crowd", { heat: 0.78 });
        cue(start + 1.28, "pyro");
      }
      cue(walk + 1.5, "bell");
      add(walk + 1.5, "Opening bell");
      add(walk + 4.65, "Tie-up");
      add(walk + 7, "Jab and cross");
      const pace = m.context && m.effort === "push" ? 8.2 : m.context && m.effort === "conserve" ? 9 : 8.6;
      let count = Math.max(4, Math.round(extra / pace));
      let slot = extra / count;
      let middle = Math.ceil(count * 0.5);
      // New shows use the frozen roster from the night. Older reports
      // and the animation audit retain their original seeded programme.
      let plan = m.context && window.RingsideAI.plan(m, count, middle, slot);
      // The fifth book makes room for the time they spend on the mat: fewer
      // exchanges, and each of them as long as it always was.
      let floored = null;
      const late = [0];
      if (m.context?.moves >= 5) {
        const total = () => floored.reduce((sum, x) => sum + (x ? Math.max(...x.wait.map((w, s) => w + x.slow[s])) : 0), 0);
        for (let pass = 0; ; pass++) {
          floored = window.RingsideAI.punishment(m, plan, middle);
          const fit = Math.max(4, Math.round((extra - total()) / pace));
          if (fit === count || pass > 5) break;
          count = fit;
          middle = Math.ceil(count * 0.5);
          plan = window.RingsideAI.plan(m, count, middle, extra / count);
        }
        const share = Math.max(0.6, Math.min(1.4, (extra - count * pace) / (total() || 1)));
        for (const x of floored)
          if (x) for (const list of [x.wait, x.slow]) list.forEach((n, side) => (list[side] = n * share));
        slot = (extra - total()) / count;
        for (const x of floored)
          late.push(late.at(-1) + (x ? Math.max(...x.wait.map((w, s) => w + x.slow[s])) : 0));
      }
      swap += middle * slot + (late[middle] ?? 0);
      const legacy = !plan && legacyProgram(m, count, pick);
      // Who has the exchange after this one. After the last it is whoever wins.
      const after = (i) =>
        i + 1 < count ? (m.tags && i + 1 === middle ? null : (plan?.[i + 1]?.offense ?? null)) : decision(m) ? null : m.winner;
      for (let i = 0; i < count; i++) {
        const anchor = i < middle ? 11.56 : 14.95;
        const wait = late[i] ?? 0;
        if (i === middle) add(walk + 11.92 + i * slot + wait, m.tags ? "Tag exchange" : "Circling");
        const start = walk + anchor + i * slot + wait;
        const progress = i / count;
        const active = m.tags && i >= middle ? 1 : 0;
        const turn = plan ? plan[i] : legacy(i, active, progress);
        // The exchange before this one is still going on.
        if (!turn) continue;
        const { key, offense, ai, fatigue: base, slots = 1, sign } = turn;
        const total = slot * slots;
        const fatigue = ai ? ai.energy.map((n) => 1 - n) : base;
        const heavy = /power|brawl/i.test(m.teams[offense][active].look.style);
        let attempt, form;
        if (key === "wristlock") {
          attempt = { escape: 0.627 };
          cue(start + total * 0.285, "thud");
          cue(start + total * 0.48, "crowd", { heat: 0.48 });
        } else if (key === "cover") {
          const style = coverStyle(m, offense, m.minutes * progress, active);
          // The third book: a quick or technical wrestler with the legs left
          // for it goes over the top into a sunset flip every other week.
          const { moves, week } = m.context ?? {};
          if (moves >= 3 && style === "hook" && /^(air|mat)$/.test(ai?.kind)) {
            if ((tally(m.teams[offense][active].uid) + (week || 0)) % 2) form = "sunset";
          }
          // The official counts in real seconds even when exchange lengths vary.
          const impact = form ? 0.36 : 0.255;
          const one = form ? impact + 1.1 / total : 0.446;
          const counts = [one, one + 0.78 / total];
          attempt = {
            ...(!form && { coverStyle: style }),
            counts,
            escape: counts[1] + (0.51 + 0.12 * fatigue[1 - offense]) / total,
            impact,
          };
          // The attacker rolls in under them before the opponent lands.
          if (form) cue(start + total * impact - 0.27, "thud");
          cue(start + total * impact, "slam");
          cue(start + total * (form ? 0.405 : 0.3), "crowd", { heat: 0.58 });
          for (const f of counts) cue(start + total * f, "count");
          cue(start + total * attempt.escape, "thud");
        }
        const tired = fatigue[offense];
        const hits = [];
        // One landing phase for the mat sound, camera and rope recoil.
        let landing = attempt?.impact;
        let script;
        const hit = (at, side, type, miss = false) => {
          hits.push([at, side, type, miss]);
          if (!miss) cue(start + at * total, "strike");
          cue(start + at * total + 0.075, "crowd", { heat: ai?.heat ?? 0.27 + progress * 0.58 });
        };
        if (["flurry", "body", "counter"].includes(key) && ai && m.context.moves >= 5) {
          // The fifth book: both of them fight it out.
          const { hits: blows, trade } = window.RingsideAI.trade(m, turn, {
            index: i,
            member: active,
            length: total,
            edge: 0.12 * total,
          });
          script = { trade };
          for (const blow of blows) {
            const [at, , , miss, { power, answer, drive }] = blow;
            hits.push(blow);
            if (miss) cue(start + at * total + 0.1, "crowd", { heat: ai.heat * 0.7 });
            else if (answer) cue(start + at * total, "thud", { gain: 0.45 });
            else {
              cue(start + at * total, "strike", { gain: Math.min(1, 0.6 + 0.45 * power) });
              cue(start + at * total + 0.075, "crowd", { heat: Math.min(1, ai.heat * (0.62 + 0.5 * power)) });
            }
            // Back into the ropes or the pads.
            if (drive) cue(start + trade.wall * total, "corner", { kind: trade.to === "corner" ? "pad" : "" });
            if (drive && m.frame === "cage") cue(start + trade.wall * total + 0.02, "corner", { kind: "wire" });
          }
        } else if (["flurry", "body", "counter"].includes(key)) {
          const n = ai
            ? Math.max(3, 3 + pick(2) + (m.effort === "push" ? 1 : 0) - (tired > 0.73 ? 1 : 0))
            : 3 + pick(3) - (tired > 0.8 ? 1 : 0);
          for (let h = 0; h < n; h++) {
            const change = h >= Math.ceil(n / 2) && key === "counter";
            let type;
            if (ai) {
              const style = m.teams[change ? 1 - offense : offense][active].look.style;
              const end = h === n - 1;
              // Set up the hard shot with hands. Save high kicks for a
              // striker's finish, never a string of consecutive high kicks.
              if (end && key === "body") type = "kick";
              else if (end && /strik|kick|martial/i.test(style)) type = "high";
              else if (end && /power|brawl/i.test(style)) type = "cross";
              else if (end && pick(2)) type = "kick";
              else type = change && h === Math.ceil(n / 2) ? "jab" : h % 2 ? "cross" : "jab";
            } else
              type =
                key === "body" && h === n - 1
                  ? "kick"
                  : ["jab", "cross", "kick", heavy ? "cross" : "high"][pick(4)];
            const slip = key === "counter" && h === Math.ceil(n / 2) - 1;
            hit(0.22 + h * (0.5 / (n - 1)), change ? 1 - offense : offense, slip ? "cross" : type, slip);
          }
        } else if (key === "outside") {
          const { knots, at } = outsideScript(total);
          const { line, back, drop, wall, chops, apron, safe } = outside.marks;
          // Off a ring without ropes they go straight down on to their back.
          const open = m.frame === "open";
          const floor = open ? outside.flat : outside.marks.floor;
          hit(at(line) / total, offense, "clothesline");
          for (const chop of chops) hit(at(chop) / total, offense, "chop");
          cue(start + at(floor), open ? "slam" : "thud");
          if (!open) cue(start + at(back), "slam");
          cue(start + at(floor) + 0.1, "crowd", { heat: 0.95 });
          cue(start + at(drop), "thud");
          cue(start + at(wall), "slam");
          cue(start + at(wall) + 0.06, "crowd", { heat: 0.9 });
          cue(start + at(safe), "crowd", { heat: 0.7 });
          script = { knots, wall: at(wall) / total, safe: at(safe) / total, ...(open && { open }) };
          // The fifth book drives them into the side of the ring on the way back.
          if (m.context?.moves >= 5) {
            script.apron = at(apron) / total;
            cue(start + at(apron), "slam");
            cue(start + at(apron) + 0.05, "crowd", { heat: 0.8 });
          }
          // No count-out, no count. Otherwise it is even, starts once both are
          // down there and would reach nine just after the second is back in.
          if (!/no dq|hardcore|last man standing|falls count anywhere/i.test(m.format)) {
            const first = at(drop) + 0.5;
            script.count = { start: first, every: (at(safe) - first) / 8, last: 8 };
          }
        } else if (key === "knee") hit(0.49, offense, "knee");
        else if (key === "dropkick") {
          hit(0.41, offense, "dropkick");
          landing = 0.41 + 0.42 / total;
          cue(start + landing * total, "slam");
          cue(start + landing * total + 0.05, "crowd", { heat: 0.84 });
        } else if (key === "rebound") {
          if (ai && m.context.moves >= 5) {
            const slot = { index: i, member: active };
            const charge = window.RingsideAI.charge(m, turn, slot);
            script = charge ? { charge } : { chase: window.RingsideAI.chase(m, turn, slot) };
          }
          if (script?.charge) {
            // Into the pads, and then the other one after them.
            const { way } = script.charge;
            const at = (s) => start + 0.695 * total + s;
            cue(at(-3.72), "whoosh");
            for (let n = 0; n < 3; n++) cue(at(-3.36 + 0.28 * n), "footstep", { foot: n % 2, gain: 0.5 });
            cue(at(-2.8), "corner", { kind: "pad" });
            for (let n = 0; n < 4; n++) cue(at(-2.9 + 0.28 * n), "footstep", { foot: n % 2, gain: 0.55 });
            cue(at(-1.78), "corner", { kind: "pad" });
            if (m.frame === "cage") for (const s of [-2.8, -1.78]) cue(at(s) + 0.02, "corner", { kind: "wire" });
            cue(at(-1.78), "thud", { gain: 0.6 });
            cue(at(-1.7), "crowd", { heat: way === "crash" ? 0.7 : 0.78 });
          }
          if (script?.chase) {
            // Off to the ropes, into them twice, and every step of the run.
            const { leg, pass } = script.chase;
            const at = (s) => start + 0.695 * total + s;
            cue(at(-3 * leg - 0.86), "whoosh");
            for (const n of [3, 1]) cue(at(-n * leg - 0.06), "corner", { kind: "rope" });
            for (let n = 1; n < 10; n++)
              cue(at((0.5 - n) * (leg / 3) + 0.02), "footstep", { foot: n % 2, gain: 0.55 });
            if (pass === "drop") cue(at(-2 * leg - 0.16), "thud", { gain: 0.35 });
            cue(at(0.1 - 2 * leg), "crowd", { heat: 0.62 });
          }
          hit(0.695, offense, "clothesline");
          landing = 0.695 + 0.356 / total;
          cue(start + landing * total, "slam");
        } else if (["suplex", "powerbomb", "chokeslam"].includes(key)) {
          landing = key === "suplex" ? 0.62 * 0.79 : 0.62;
          cue(start + landing * total, "slam");
          cue(start + (landing + 0.01) * total, "crowd", { heat: ai?.heat ?? 0.83 });
        } else if (attempt)
          cue(start + total * attempt.escape + 0.055, "crowd", { heat: key === "cover" ? 1 : 0.8 });
        else cue(start + 0.51 * total, "crowd", { heat: ai?.heat ?? 0.3 + progress * 0.33 });
        // An agile opponent charges in and is popped up into the powerbomb.
        // Read from the roster, so no seeded draw or later beat changes.
        const popup =
          key === "powerbomb" && /fly|lucha|aerial|strik/i.test(m.teams[1 - offense][active].look.style);
        if (popup) form = "popup";
        // Newer reports take turns between the slams. One who likes to kick
        // has the kick caught, one who stands and fights is run off the
        // ropes. Each attacker's own turn sets which comes first.
        if (sign && key === "powerbomb") {
          // Their own move, whichever throw's turn it would have been.
          form = sign.form ?? form;
          if (form === "cutter") cue(start + landing * total - 3.36, "strike", { gain: 0.8 });
        } else if (key === "powerbomb" && m.context?.moves >= 1) {
          const { moves, week } = m.context;
          const { uid } = m.teams[offense][active];
          const turn = (bombs[uid] = (bombs[uid] ?? tally(uid)) + 1);
          // The second book adds the cutter as a third turn, and moves the
          // whole order on each week.
          const order = moves >= 2 ? (turn + (week || 0)) % 3 : turn % 2;
          // Where there are no ropes to send them into, it stays the plain one.
          if (order === 1) form = popup ? "driver" : (m.frame ?? "ropes") === "ropes" ? "spinebuster" : form;
          if (order === 2) form = "cutter";
          // The kick that doubles the opponent over. It sets up the throw,
          // so it is heard but never counted as a strike landed.
          if (form === "cutter") cue(start + landing * total - 3.36, "strike", { gain: 0.8 });
        }
        // They are worked to the hard camera: off the far ropes, or turned
        // back this way, whichever corner the attacker comes from. The draw
        // still happens, so every later beat stays where it was.
        let variant = pick(2) ? 1 : -1;
        if (form && form !== "popup") variant = (offense ? -1 : 1) * (form === "driver" ? 1 : -1);
        // Whoever gets out of the corner goes round the far side, away from the camera.
        if (script?.charge) variant = (offense ? -1 : 1) * (script.charge.way === "crash" ? -1 : 1);
        const title = formTitles[form] || titles[key];
        add(start, title);
        // The building knows what is coming, and comes up for it.
        if (sign && landing != null) cue(start + landing * total + 0.05, "crowd", { heat: 0.95 });
        // How long it keeps them down, and what the other one does about it.
        const edge = script?.knots ? 1 / total : 0.12;
        const down =
          floored?.[i] &&
          grounded(m, turn, floored[i], { index: i, member: active, total, landing, form, edge, next: after(i) });
        if (down) {
          for (const at of down.idle?.stomps ?? []) {
            cue(start + at, "strike", { gain: 0.85 });
            cue(start + at + 0.08, "crowd", { heat: Math.min(1, 0.35 + ai.heat * 0.6) });
          }
          for (const side of down.sides)
            for (const n of side?.tries ?? []) cue(start + n.at + n.lift + n.held + n.drop, "thud", { gain: 0.3 });
          if (down.idle?.act === "taunt") cue(start + down.idle.from + 0.9, "crowd", { heat: 0.72 });
          if (down.idle?.act === "drop") {
            const { at, miss } = down.idle;
            cue(start + at, miss ? "thud" : "strike", miss ? {} : { gain: 1 });
            cue(start + at + 0.02, "mat");
            cue(start + at + 0.09, "crowd", { heat: miss ? 0.86 : Math.min(1, 0.45 + ai.heat * 0.6) });
          }
        }
        append(start, total, anchor, {
          key,
          offense,
          hits,
          landing,
          fatigue,
          ai,
          attempt,
          variant,
          title,
          ...(form && { form }),
          ...(sign && { sign }),
          ...(down && { down }),
          // A shorter fade at both ends: there is a long way to go.
          ...(script && { ...script, ...(script.knots && { edge: 1 / total }) }),
        });
      }
      add(15.44 + shift, "Finish sequence");
      add(20.62 + shift, "Referee");
    }
    const party = full ? victory(m) : null;
    const after = party?.length ?? 0;
    if (party) {
      const start = closing + shift;
      const lead = m.teams[m.winner][0];
      // The chapter list is on screen from the start, so it gives nothing away.
      add(start, "After the bell");
      append(start, party.length, closing, { finale: party });
      cue(start + 0.05, "stinger", { seed: lead.uid || lead.name, theme: themes[m.winner] });
      cue(start + party.raised - 0.25, "crowd", { heat: party.title ? 1 : 0.82 });
      if (party.title) cue(start + party.hand, "crowd", { heat: 0.6 });
    }
    for (const e of cues(m)) cue(e.at + walk + (e.at > 14.95 ? extra : 0), e.sound, e.options);
    cue(end, "bell");
    cue(end, "crowd", { heat: 0.85 });
    sounds.sort((a, b) => a.at - b.at);
    const roundClock = (t) => Math.max(0, Math.min(running, t - walk - 1.5));
    const beats = full && m.context ? spans.filter((b) => b.ai) : null;
    const summary = beats && window.RingsideAI.summary(m, beats, walk + 1.5);
    function at(time) {
      let lo = 0,
        hi = spans.length;
      while (lo < hi) {
        const j = (lo + hi) >> 1;
        // One exchange ends where the next begins, but the two sums can differ
        // in the last digit. A frame in between would be in neither.
        if (spans[j].start <= time + 2e-9) lo = j + 1;
        else hi = j;
      }
      const span = spans[lo - 1];
      const real = span ? Math.max(0, time - span.start) : 0;
      // The clock of the exchange stands still while somebody is on the mat.
      const held = span ? paused(span, real) : 0;
      const local = real - held;
      const beat = span && local < span.length - 1e-9 ? span : null;
      // Stabilize exact cue boundaries after subtracting a long match clock.
      const t = Math.round((span ? span.t + Math.max(0, local - span.length) : time) * 1e8) / 1e8;
      let label = caption(m, t);
      // What the 3D picture says. It shows the action, so the words on it never
      // name a move: only the match, the count, an escape and the result.
      const naming = (t >= 4.93 && t < 11.92) || (t >= 15.42 && t < 20.82);
      let event = (!naming && label) || "";
      const say = (words) => (label = event = words);
      const u = beat ? local / beat.length : 0;
      if (beat?.key) {
        // In a managed match, don't announce a successful reversal before
        // the reply lands. Each strike is named as it lands and stays up until
        // the next one, so the title doesn't flick back in between. Preserve
        // the original timing of older reports.
        const last = beat.ai
          ? beat.hits.filter(([f]) => u + 1e-9 >= f).at(-1)
          : beat.hits.find(([f]) => Math.abs(u - f) < 0.072);
        label = last?.[3]
          ? "Ducks under"
          : last
            ? (beat.key === "counter" && last[1] !== beat.offense ? "Reversal · " : "") +
              hitName[last[2]] +
              (last[4]?.answer ? " · blocked" : "")
            : beat.title;
        event = "";
        if (beat.key === "dropkick") {
          if (u < beat.hits[0][0]) label = beat.title;
          else if (beat.down) {
            // Until the first of them starts to get up.
            if (u >= beat.landing) say(real < Math.min(...beat.down.sides.map((s) => s.up)) ? "Both wrestlers down" : "");
          } else if (u >= beat.landing) say(u < 0.73 ? "Both wrestlers down" : "Back to their feet");
        }
        // A fight at ringside is long: each blow is named for a moment, then
        // the count takes over.
        if (beat.knots) {
          if (last && (u - last[0]) * beat.length > 1.6) label = beat.title;
          if (u >= beat.safe) say("Back in the ring");
        }
        if (beat.count) {
          const s = u * beat.length - beat.count.start;
          const number = Math.min(beat.count.last, Math.floor(s / beat.count.every + 1e-9) + 1);
          if (s >= 0 && u * beat.length < beat.count.start + beat.count.every * beat.count.last)
            say("Referee’s count: " + number);
        }
      } else if (beat?.walk != null) say(m.teams[beat.walk].map((x) => x.name).join(" & "));
      else if (beat?.finale?.title && local >= beat.finale.lift) say(crowned(m));
      const attempt = beat?.attempt;
      let call = 0;
      if (attempt) {
        const point = (f) => beat.start + f * beat.length;
        if (time + 1e-9 >= point(attempt.escape)) {
          // Nobody goes down in a standing wristlock.
          say(!attempt.counts ? "Rope break!" : u >= 0.8 ? "Back to their feet" : "Kickout!");
        } else if (attempt.counts && u > (beat.form ? attempt.impact : 0.33)) {
          call = attempt.counts.filter((f) => time + 1e-9 >= point(f)).length;
          say(["Cover!", "One…", "Two…"][call]);
          if (beat.form && !call) label = beat.title + "!";
        } else if (beat.key === "wristlock" && u >= 0.36) say("Reaching for the ropes");
      }
      // A sunset flip has no leg to hook, so there is no cover to choose.
      const style = attempt?.coverStyle ?? (pin(m) && !(attempt && beat.form) ? coverStyle(m) : undefined);
      // Back-to-back exchanges hand over to one another. The opening, tag
      // and finish keep their own settled stance on either side.
      const joined = (a, b) => (a?.key && b?.key && Math.abs(over(a) - b.start) < 1e-6 ? 1 : 0);
      const frame = {
        t,
        time,
        beat,
        prev: joined(spans[lo - 2], beat) ? spans[lo - 2] : null,
        next: joined(beat, spans[lo]) ? spans[lo] : null,
        u,
        label,
        event,
        call,
        coverStyle: style,
        elapsed: roundClock(time),
        running,
        full,
        ...(beat?.down && { held }),
      };
      if (m.tags) frame.since = time - swap;
      if (beats) frame.desk = window.RingsideAI.desk(m, beats, frame);
      return frame;
    }
    return {
      at,
      chapters,
      sounds,
      summary,
      duration: duration + shift + after,
      bell: end,
      closing: closing + shift + after,
      celebration: after,
    };
  }
  window.RingsideMatch = Object.freeze({
    program,
    coverStyle,
    cover,
    duration,
    tagAt,
    count,
    locked,
    taps,
    bell,
    opening,
    closing,
    events,
    impacts,
    cues,
    pin,
    victory,
    crowned,
    billing,
    bouts,
    billed,
    timeline,
    pose,
    caption,
    decision,
    cutaways,
  });
})();
