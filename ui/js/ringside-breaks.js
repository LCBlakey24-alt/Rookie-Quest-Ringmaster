// What the matches do to the electronic boards round the ring. A body thrown
// into the barricade, driven against the apron or run into a post leaves its
// mark on that section, and the mark is still there for the rest of the night.
//
// Nothing is stored. The damage is worked out from the resolved matches of the
// card in order, so a report always shows the same boards broken at the same
// moments, whichever match it is opened on.
(() => {
  // A section cracks at the first figure and gives out at the second.
  const cracked = 0.9,
    broken = 2;
  // How hard each of them is on a board, before the luck of where it lands.
  const force = { thrown: 1.5, chopped: 0.15, driven: 0.85, shoulder: 0.75, chest: 0.5, splash: 0.25 };
  const equipment = { barricade: "led-barricade", apron: "led-apron", post: "led-posts" };
  const said = {
    barricade: ["The screen on the barricade cracks!", "That section of the barricade is wrecked!"],
    apron: ["The screen on the apron cracks!", "The apron screen is smashed!"],
    post: ["The screen on the ring post cracks!", "The ring post screen is smashed!"],
  };
  const stage = (wear) => (wear >= broken ? 2 : wear >= cracked ? 1 : 0);

  function hash(text) {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h;
  }
  // The electronic boards this show has at ringside, by the rules of
  // productionModuleIds() in arena-kit.mjs: the list is of this week, in this building.
  function lit(show) {
    const kit = show?.productionModules;
    if (kit?.version !== 1 || !Array.isArray(kit.items)) return [];
    if (kit.week !== show.week || kit.venueTier !== show.venueTier) return [];
    const has = new Set(kit.items.filter((o) => ["owned", "hire"].includes(o?.mode)).map((o) => o.id));
    return Object.keys(equipment).filter((kind) => has.has(equipment[kind]));
  }

  // Printed cloth and padding have nothing to crack. The blows land on the side of the
  // ring facing the main camera and the one to the left of it, and on two of the posts.
  const cloth = ({ arena }, kind, side) =>
    (kind === "apron" ? arena?.apron?.[side ? 4 : 3] : kind === "post" && arena?.posts?.[side ? 4 : 2]) ===
    "cloth";

  // Every blow a match lands on something that could be a screen, in order. The
  // time is the full match's own clock, `side` is which of the two places.
  function blows(m, run) {
    const list = [],
      seen = new Set();
    for (const { at } of run.chapters) {
      const { beat } = run.at(at + 1e-6);
      if (!beat?.key || seen.has(beat.start)) continue;
      seen.add(beat.start);
      const time = (u) => beat.start + u * beat.length;
      const add = (kind, side, t, how) => list.push({ kind, side, at: t, how });
      if (beat.key === "outside") {
        add("barricade", beat.offense, time(beat.wall), "thrown");
        for (const [u] of beat.hits.slice(1)) add("barricade", beat.offense, time(u), "chopped");
        if (beat.apron) add("apron", beat.offense, time(beat.apron), "driven");
      }
      if (beat.charge) {
        // Which corner, as ringside-charge.mjs has it: 0 is on the ring's own X.
        const { way } = beat.charge;
        const right = Boolean(beat.offense) === (way === "crash");
        const how = { crash: "splash", dodge: "chest", climb: "shoulder" }[way];
        add("post", right ? 0 : 1, time(beat.hits[0][0]) - 1.78, how);
      }
    }
    return list.sort((a, b) => a.at - b.at);
  }

  // `programme(i)` is the full programme of a match on the card.
  function night(list, show, programme) {
    const boards = lit(show);
    const matches = [];
    function upTo(i) {
      while (matches.length <= i) {
        const n = matches.length,
          m = list[n],
          last = matches[n - 1];
        const before = { ...last?.after },
          after = { ...before };
        const hits = [];
        // Older reports keep the boards they were first watched with.
        if (boards.length && m.context?.moves >= 5)
          for (const { kind, side, at, how } of blows(m, programme(n))) {
            if (!boards.includes(kind) || cloth(show, kind, side)) continue;
            const id = kind + ":" + side,
              seed = hash([id, how, m.context.week, m.index, Math.round(at * 10)].join("|"));
            const from = after[id] ?? 0,
              to = from + force[how] * (0.75 + 0.5 * ((seed % 997) / 996));
            after[id] = to;
            hits.push({ id, kind, side, at, how, from, to, stage: stage(to), new: stage(to) > stage(from) });
          }
        matches.push({ before, after, hits });
      }
      return matches[i];
    }
    return {
      hits: (i) => (boards.length ? upTo(i).hits : []),
      // The marked boards at a moment of a match, with the seconds since the last
      // blow and since this match cracked or broke each of them.
      at(i, time) {
        if (!boards.length) return [];
        const { before, hits } = upTo(i);
        const state = new Map();
        const mark = (id, wear) => {
          const [kind, side] = id.split(":");
          const seed = hash(id + "|" + show.week) % 997;
          return { id, kind, side: Number(side), seed, wear, was: stage(wear), marks: [] };
        };
        for (const [id, wear] of Object.entries(before)) state.set(id, mark(id, wear));
        for (const h of hits) {
          if (h.at > time) break;
          const one = state.get(h.id) ?? mark(h.id, 0);
          state.set(h.id, one);
          one.wear = h.to;
          one.since = time - h.at;
          if (h.new) one.marks.push({ stage: h.stage, since: time - h.at });
        }
        return [...state.values()]
          .map((one) => ({ ...one, stage: stage(one.wear) }))
          .filter((one) => one.stage > 0);
      },
      // What the commentary makes of it, for as long as it takes to read.
      line(i, time) {
        if (!boards.length) return null;
        const h = upTo(i).hits.findLast(({ at, new: fresh }) => fresh && at <= time && time - at < 2.6);
        return h && time - h.at > 0.15 ? said[h.kind][h.stage - 1] : null;
      },
      // The same programme with the boards to be heard in it.
      heard(run, i) {
        const fresh = (boards.length ? upTo(i).hits : []).filter((h) => h.new);
        if (!fresh.length) return run;
        const cues = fresh.map((h) => ({
          at: h.at + 0.02,
          sound: "crack",
          options: { broken: h.stage > 1 },
        }));
        const worst = [...fresh].sort((a, b) => b.stage - a.stage || b.to - a.to);
        return {
          ...run,
          sounds: [...run.sounds, ...cues].sort((a, b) => a.at - b.at),
          // The two worst of them, for a cut to keep.
          breaks: worst.slice(0, 2).map((h) => h.at),
        };
      },
    };
  }

  window.RingsideBreaks = Object.freeze({ night, blows, stage, cracked, broken });
})();
