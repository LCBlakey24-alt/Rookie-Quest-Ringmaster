// Version 1 of the match director. Make decisions once, in ring time, when
// building the programme. Cameras, seeks and the length of a TV cut cannot
// advance the simulation. Promotion.resolve is the only source of results.
(() => {
  const limit = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const sides = [0, 1];

  // `frame` and `concrete` only come with the shows held underground.
  function context(value, size) {
    if (
      value?.version !== 1 ||
      !Number.isSafeInteger(value.week) ||
      !Array.isArray(value.workers) ||
      value.workers.length !== size
    )
      return;
    for (const w of value.workers) {
      if (
        !w ||
        typeof w.style !== "string" ||
        ![w.technique, w.momentum, w.fatigue, w.morale].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
      )
        return;
    }
    return value;
  }

  function discipline(style) {
    if (/fly|lucha|aerial|cruiser/i.test(style)) return "air";
    if (/submi|tech|catch|grappl/i.test(style)) return "mat";
    if (/power|monster|giant/i.test(style)) return "power";
    if (/strik|kick|martial/i.test(style)) return "strike";
    if (/brawl|hardcore/i.test(style)) return "brawl";
    if (/tag specialist/i.test(style)) return "tag";
    if (/show|flash/i.test(style)) return "show";
    return "mixed";
  }

  // Weights are preferences. A sequence can be broken by the other side,
  // and a wrestler running low on energy can change tactics mid-match.
  const moves = {
    clinch: { cost: 0.25, styles: ["mat", "power"], follow: ["knee", "turn", "suplex"] },
    drag: { cost: 0.48, styles: ["air", "mat"], follow: ["hold", "dropkick", "turn"] },
    turn: { cost: 0.45, styles: ["mat", "show"], follow: ["drag", "knee", "hold"] },
    hold: { cost: 0.14, styles: ["mat"], follow: ["turn", "body", "suplex"] },
    body: { cost: 0.75, styles: ["brawl", "strike"], follow: ["knee", "clinch", "powerbomb"] },
    flurry: { cost: 0.93, styles: ["strike", "air", "brawl"], follow: ["rebound", "dropkick", "body"] },
    knee: { cost: 0.72, styles: ["strike", "mat"], follow: ["flurry", "suplex", "body"] },
    rebound: { cost: 1.22, styles: ["power", "brawl", "show"], follow: ["clinch", "flurry"] },
    dropkick: { cost: 1.35, styles: ["air", "show"], follow: ["rebound", "flurry"] },
    suplex: { cost: 1.25, styles: ["mat", "power"], follow: ["hold", "body"] },
    chokeslam: { cost: 1.55, styles: ["power"], follow: ["body", "clinch"] },
    powerbomb: { cost: 1.68, styles: ["power", "brawl"], follow: ["hold", "clinch"] },
  };
  const lifts = ["suplex", "powerbomb", "chokeslam"];
  const heavy = (key) => lifts.includes(key) || key === "dropkick" || key === "rebound";
  const ropes = /cage|hardcore|no dq/i;
  const special = /ladder|battle royal|squash/i;

  // The underground rings. One has no ropes and no posts, so there is nothing to
  // run off and nothing to stop anybody going over the edge. The other is a cage:
  // nobody leaves it, and its wall gives nobody back their speed.
  const frames = ["open", "cage"];
  const roped = (m) => !frames.includes(m.frame);

  // Every wrestler has a move that is theirs, which they go to late in a match, and a
  // name for the way they finish one. Both are worked out from who they are and what
  // they do: nothing is saved, and no result ever depends on either. The names are made
  // up from a word and what the move is, so that no two rosters share a list.
  const coined = [
    "Gravel",
    "Harbour",
    "Foundry",
    "Copper",
    "Marrow",
    "Thistle",
    "Ballast",
    "Mortar",
    "Quarry",
    "Tallow",
    "Juniper",
    "Keystone",
    "Lodestone",
    "Nettle",
    "Oxbow",
    "Pylon",
    "Rivet",
    "Saltwater",
    "Tidewater",
    "Wicker",
    "Yardarm",
    "Zephyr",
    "Bramble",
    "Driftwood",
    "Furnace",
    "Girder",
    "Hailstone",
    "Ironbark",
    "Jetty",
    "Kiln",
    "Limestone",
    "Millrace",
    "Northgate",
    "Quicklime",
    "Redbrick",
    "Sawmill",
    "Turnpike",
    "Viaduct",
    "Longshore",
    "Backroad",
    "Coalyard",
    "Dockside",
    "Floodgate",
    "Headland",
    "Icehouse",
    "Lighthouse",
    "Midwinter",
    "Nightjar",
    "Overpass",
    "Powderkeg",
    "Railhead",
    "Thunderhead",
    "Watchtower",
    "Deadbolt",
    "Firebreak",
    "Groundswell",
    "Downpour",
    "Landfall",
    "Rockslide",
    "Stormglass",
    "Hard Rain",
    "High Water",
    "Bellows",
    "Carbide",
    "Fathom",
    "Gantry",
    "Hawser",
    "Inkwell",
    "Jackdaw",
    "Kerosene",
    "Lockgate",
    "Mainsail",
    "Narrowboat",
    "Quayside",
    "Ratchet",
    "Sandbar",
    "Tarmac",
    "Underpass",
    "Whetstone",
    "Blackthorn",
    "Clocktower",
    "Dustbowl",
    "Eastgate",
    "Fogbank",
    "Gaslight",
    "Ironside",
    "Kingfisher",
    "Moorland",
    "Nightshift",
    "Oilskin",
    "Pinewood",
    "Riverbend",
    "Slipway",
    "Tinder",
    "Westgate",
    "Windbreak",
    "Nightfall",
    "First Light",
    "Long Road",
    "Night Mail",
    "Short Fuse",
    "Slow Burn",
    "Open Road",
    "Side Street",
    "Black Ice",
    "Dry Dock",
    "Cold Snap",
    "Hairpin",
    "Switchback",
    "Gridlock",
    "Bottleneck",
    "Tailwind",
    "Headwind",
    "Jetstream",
    "Overtime",
    "Deadline",
    "Windfall",
    "Tremor",
    "Faultline",
    "Sinkhole",
    "Bedrock",
    "Flagstone",
    "Milestone",
    "Grindstone",
    "Sandstone",
    "Cornerstone",
    "Capstone",
    "Trestle",
    "Culvert",
    "Spillway",
    "Causeway",
    "Towpath",
    "Drawbridge",
    "Parapet",
    "Rampart",
    "Bulwark",
    "Gatehouse",
    "Boatyard",
    "Steelyard",
    "Brickfield",
    "Saltmarsh",
    "Ropewalk",
    "Tollgate",
    "Wharfside",
    "Mainline",
    "Coldstore",
    "Sluice Gate",
    "Night Bus",
    "Ferry Road",
    "Mill Lane",
  ];
  // What they can make their own: the exchange it takes the place of, the throw it is
  // when that is one of several, what it is in plain words, and how its name ends.
  const owned = {
    chokeslam: {
      key: "chokeslam",
      plain: "chokeslam",
      ends: ["Slam", "Drop", "Plant", "Grip", "Lift", "Heave", "Fall"],
    },
    powerbomb: {
      key: "powerbomb",
      plain: "powerbomb",
      ends: ["Bomb", "Drop", "Crash", "Fold", "Landing", "Stack", "Fall"],
    },
    spinebuster: {
      key: "powerbomb",
      form: "spinebuster",
      plain: "spinebuster",
      ends: ["Buster", "Turn", "Plant", "Spin", "Pivot", "Swing", "Wheel"],
    },
    driver: {
      key: "powerbomb",
      form: "driver",
      plain: "back-to-back driver",
      ends: ["Driver", "Drop", "Sit-Out", "Hitch", "Carry", "Turnover", "Spike"],
    },
    cutter: {
      key: "powerbomb",
      form: "cutter",
      plain: "pop-up cutter",
      ends: ["Cutter", "Snap", "Catch", "Clip", "Drag", "Trap", "Hook"],
    },
    suplex: {
      key: "suplex",
      plain: "vertical suplex",
      ends: ["Suplex", "Throw", "Hoist", "Arc", "Bridge", "Toss", "Launch"],
    },
    dropkick: {
      key: "dropkick",
      plain: "dropkick",
      ends: ["Dropkick", "Shot", "Flight", "Boots", "Strike", "Leap", "Dart"],
    },
    clothesline: {
      key: "rebound",
      plain: "running clothesline",
      ends: ["Lariat", "Line", "Charge", "Sweep", "Run", "Arm", "Rush"],
    },
  };
  const taste = {
    air: ["cutter", "dropkick", "driver"],
    mat: ["suplex", "driver", "spinebuster"],
    power: ["chokeslam", "powerbomb", "spinebuster"],
    strike: ["cutter", "driver", "clothesline"],
    brawl: ["clothesline", "spinebuster", "powerbomb"],
    tag: ["suplex", "clothesline", "cutter"],
    show: ["cutter", "dropkick", "spinebuster"],
    mixed: ["suplex", "cutter", "clothesline", "spinebuster"],
  };
  const closes = [
    "Verdict",
    "Curfew",
    "Toll",
    "Hour",
    "Notice",
    "Bell",
    "Mile",
    "Watch",
    "Signal",
    "Stand",
    "Call",
    "Warning",
    "Whistle",
    "Lesson",
    "Sentence",
    "Ruling",
  ];
  // The three ways a match is finished, as bouts() in ringside-match.js picks them.
  const finishes = { aerial: "dive off the top", kick: "running high kick", power: "overhead slam" };
  function repertoire(uid, style) {
    let h = 2166136261;
    for (const ch of "moves|" + uid) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const list = taste[discipline(style || "")];
    const move = list[(h >>> 8) % list.length];
    const { key, form, plain, ends } = owned[move];
    // A wrestler's number picks the names. Each number lands on a different word and ending,
    // so no two of the game's wrestlers share a name, and the two words are never the same:
    // an ending that two moves share is in the same place in both lists.
    const n = /^RM\d+$/.test(uid) ? Number(String(uid).slice(2)) : h >>> 4;
    const mine = (n * 479 + 131) % (coined.length * ends.length),
      last = (n * 1009 + 7) % (coined.length * closes.length);
    const kind = /fly|lucha/i.test(style) ? "aerial" : /strik|brawl/i.test(style) ? "kick" : "power";
    return {
      signature: {
        move,
        key,
        ...(form && { form }),
        plain,
        name: coined[mine % coined.length] + " " + ends[Math.floor(mine / coined.length)],
      },
      finisher: {
        plain: finishes[kind],
        name: coined[last % coined.length] + " " + closes[Math.floor(last / coined.length)],
      },
    };
  }
  // Whether there is room for it here: never two big moves in a row, and nothing that
  // needs ropes where there are none.
  function canSign(m, { key, move }, recent, last) {
    // It is theirs because it is not seen every other minute.
    if (recent.includes(key) || heavy(recent.at(-1))) return false;
    if (key === "rebound" && last) return false;
    return roped(m) || (move !== "spinebuster" && move !== "clothesline");
  }

  function chooseMove(actor, opponent, chaining, recent, progress, intensity, random, book, last, without) {
    const previous = recent.at(-1);
    const { kind, energy } = actor;
    const options = [];
    let sum = 0;
    for (const [key, move] of Object.entries(moves)) {
      if (key === previous || (heavy(previous) && heavy(key))) continue;
      // Make the early fight for control look different from the closing stretch.
      if (progress < 0.14 && lifts.includes(key)) continue;
      // A run leaves them on the wrong side of the ring for what comes after.
      if (book >= 5 && last && key === "rebound") continue;
      if (key === without) continue;
      let w = move.styles.includes(kind) ? 4.8 : 1;
      // Running the ropes is what flyers do, once the fifth book has the moves.
      if (book >= 5 && key === "rebound" && kind === "air") w = 4.8;
      if (chaining && moves[previous]?.follow.includes(key)) w *= 2.45;
      if (kind === "mat" && opponent.kind === "air" && (key === "hold" || key === "turn")) w *= 1.8;
      if (kind === "air" && opponent.kind === "power" && (key === "drag" || key === "dropkick")) w *= 1.8;
      if (progress < 0.22 && move.cost <= 0.5) w *= 1.95;
      if (move.cost > 1) {
        w *= (0.22 + 1.65 * progress) * intensity;
        if (key === "chokeslam" || key === "powerbomb") w *= kind === "power" ? 1 : 0.22;
        if (energy < 0.32) w *= 0.16;
      }
      if (move.cost < 0.5) w *= energy < 0.31 ? 3 : 1 / intensity;
      if (move.cost >= 0.7) w *= intensity;
      if (recent.includes(key)) w *= 0.16;
      sum += w;
      options.push([key, sum]);
    }
    const draw = random() * sum;
    return options.find(([, weight]) => weight > draw)[0];
  }

  // Whether the fight spills out of the ring, and from which exchange. It takes
  // two of them, never at an edge of the programme or across the break in the
  // middle, and only where the rules leave somebody free to go out. Its own
  // draw, so the tactics below stay as they were for every other match.
  const spell = { slots: 2, seconds: 16.1, cost: 1.1 };
  function spill(m, count, middle, seconds) {
    if (!(m.context.moves >= 4) || m.tags || m.cage || special.test(m.format) || /cage/i.test(m.format))
      return -1;
    if (m.frame === "cage" || spell.slots * seconds < spell.seconds) return -1;
    let seed = 2166136261;
    for (const ch of ["outside", m.context.week, m.index, m.format, ...m.teams.flat().map((a) => a.uid)].join(
      "|",
    ))
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    const draw = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    draw();
    const brawlers = m.context.workers.filter((w) => discipline(w.style) === "brawl").length;
    const chance = /hardcore|no dq|falls count|last man/i.test(m.format) ? 0.9 : 0.34 + 0.24 * brawlers;
    // With no ropes in the way it is hardly ever that nobody goes off the edge.
    if (draw() >= (m.frame === "open" ? 0.94 : chance)) return -1;
    const at = Math.round(count * (0.3 + 0.38 * draw()));
    // Clear of the reset in the middle on both sides.
    const free = (i) => i >= 2 && i + spell.slots < count && (i + spell.slots < middle || i > middle);
    for (let step = 0; step < count; step++) for (const i of [at - step, at + step]) if (free(i)) return i;
    return -1;
  }

  function plan(m, count, middle, seconds) {
    const { week, workers } = m.context;
    // Form an independent stream for tactics. Adding an extra crowd cue or
    // changing the strike combinations must never reshuffle the next exchange.
    let seed = 2166136261;
    for (const ch of [week, m.index, m.format, m.minutes, ...m.teams.flat().map((a) => a.uid)].join("|"))
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const intensity = m.effort === "push" ? 1.3 : m.effort === "conserve" ? 0.72 : 1;
    const people = workers.map((w) => ({ ...w, kind: discipline(w.style), energy: 1 - w.fatigue / 100 }));
    const legal = (member) => sides.map((side) => people[side * m.teams[side].length + member]);
    const squash = /squash/i.test(m.format) && m.winner >= 0;
    const canPin = !special.test(m.format) && !/submission only|last man standing/i.test(m.format);
    const canBreak = !special.test(m.format) && !m.cage && !ropes.test(m.format) && roped(m);
    const beats = [],
      recent = [];
    let run = 0,
      leader = null,
      pressure = 0,
      lastCover = -10;
    let lock = canBreak,
      cover = canPin,
      earlier = canPin && m.stakes && m.minutes >= 18;
    // From the sixth book each of them goes to their own move once, late on.
    const theirs =
      m.context.moves >= 6
        ? m.teams.flat().map((a, n) => repertoire(a.uid, workers[n].style).signature)
        : null;
    const signed = new Set();
    const dropWindow = Math.floor(count * (0.24 + 0.36 * random()));
    let airborne = people.some((w) => w.kind === "air");
    const spills = spill(m, count, middle, seconds);
    for (let i = 0; i < count; i++) {
      // The second half of a fight at ringside.
      if (spills >= 0 && i === spills + 1) {
        beats.push(null);
        continue;
      }
      const member = m.tags && i >= middle ? 1 : 0;
      if (m.tags && i === middle) {
        // Two new wrestlers. Don't inherit the previous pair's exhaustion
        // or credit an incoming partner with their teammate's combination.
        leader = null;
        run = pressure = 0;
        recent.length = 0;
      }
      const pair = legal(member);
      const progress = i / count;
      const phase = progress < 0.23 ? "Opening" : progress < 0.74 ? "Building" : "Closing";
      const previous = recent.at(-1);
      // A specialist can set their partner up as well as come in hot.
      // This edge fades after the handoff and has no effect in singles.
      function rating(w, side) {
        const form = (w.technique * 0.5 + w.momentum * 0.3 + w.morale * 0.2) / 100 + 0.54 * w.energy;
        if (!member || i >= middle + 4) return form;
        const timing = (w.kind === "tag" ? 0.18 : 0) + (people[side * 2].kind === "tag" ? 0.12 : 0);
        return form + timing * (1 - (i - middle) / 4);
      }
      const advantage = rating(pair[0], 0) - rating(pair[1], 1);
      const defend = leader === null ? 0 : leader === 0 ? 1 : -1;
      const initiative = limit(0.5 + 0.55 * advantage + defend * (0.21 - 0.102 * run), 0.12, 0.88);
      let lead = random() < initiative ? 0 : 1;
      if (squash && random() < 0.86) lead = m.winner;
      else if (leader !== null && run >= 5) lead = 1 - leader;
      const tired = leader !== null && pair[leader].energy < 0.33;
      // A fatigued or predictable opponent is easier to read. The reversal
      // starts with the old leader throwing, then the new leader replies.
      const reversal =
        leader !== null &&
        lead !== leader &&
        previous !== "counter" &&
        random() < 0.14 + 0.085 * run + (0.17 * pair[lead].technique) / 100 + (tired ? 0.18 : 0);
      let key;
      const pinWindow = progress >= 0.69 && i - lastCover >= 4;
      const earlyWindow = earlier && progress >= 0.4 && progress < 0.58;
      const setUp = leader !== null && (heavy(previous) || pressure > 0.65 || run >= 3);
      if (i === spills) {
        key = "outside";
      } else if (cover && ((pinWindow && (setUp || i === count - 1)) || (earlyWindow && setUp))) {
        key = "cover";
        // A pin is an attempt to cash in the last exchange, even when
        // the covering wrestler is eventually going to lose the bout.
        if (leader !== null) lead = leader;
        lastCover = i;
        if (earlyWindow) earlier = false;
        else cover = false;
      } else if (
        lock &&
        i >= 1 &&
        (progress >= 0.45 ||
          (progress >= 0.2 && (pair[lead].kind === "mat" || previous === "turn" || previous === "drag")))
      ) {
        lock = false;
        key = "wristlock";
      } else if (reversal) {
        key = "counter";
      } else if (
        airborne &&
        i >= dropWindow &&
        pair[lead].kind === "air" &&
        !heavy(previous) &&
        pair[lead].energy > 0.22
      ) {
        key = "dropkick";
      } else {
        key = chooseMove(
          pair[lead],
          pair[1 - lead],
          lead === leader,
          recent,
          progress,
          intensity,
          random,
          m.context.moves,
          i === middle - 1 || i === count - 1,
          m.frame === "open" ? "rebound" : null,
        );
      }
      let sign;
      const me = lead * m.teams[lead].length + member;
      if (
        theirs &&
        key in moves &&
        progress >= 0.68 &&
        !signed.has(me) &&
        pair[lead].energy > 0.2 &&
        canSign(m, theirs[me], recent, i === middle - 1 || i === count - 1)
      ) {
        sign = theirs[me];
        key = sign.key;
        signed.add(me);
      }
      if (key === "dropkick") airborne = false;
      const swing = leader !== null && lead !== leader && (run >= 2 || key === "counter");
      const offense = key === "counter" ? 1 - lead : lead;
      const energy = pair.map((w) => w.energy);
      const slots = key === "outside" ? spell.slots : 1;
      const cost = key === "outside" ? spell.cost : (moves[key]?.cost ?? (key === "counter" ? 0.88 : 0.45));
      const rest = cost < 0.4;
      const heat = limit(
        0.14 +
          0.27 * progress +
          0.23 * cost +
          (swing ? 0.16 : 0) +
          (m.stakes ? 0.07 : 0) +
          (key === "cover" ? 0.4 : 0),
      );
      for (const side of sides) {
        const w = pair[side];
        const load = side === lead ? 0.38 + 0.64 * cost : 0.32 + 0.78 * cost;
        // In-ring reserves are temporary. Only the career simulation settles
        // workload, injury risk and the effects of the booked effort.
        const drain = ((slots * seconds) / 60) * (0.036 * intensity * load * (1.16 - w.technique * 0.0032));
        const recover = rest ? (side === lead ? 0.0038 : 0.0018) : 0;
        // Bare concrete, or the wall of a cage, takes more out of them.
        const hard = side !== lead && m.concrete && key === "outside" ? 0.07 : 0;
        const wire = side !== lead && m.frame === "cage" && key === "rebound" ? 0.035 : 0;
        w.energy = limit(w.energy - drain + recover - hard - wire, 0.015, 1);
      }
      const ai = {
        phase,
        lead,
        swing,
        heat,
        energy,
        after: pair.map((w) => w.energy),
        kind: pair[lead].kind,
        setup: lead === leader ? previous : null,
        rest,
        run: lead === leader ? run + 1 : 1,
      };
      beats.push({ key, offense, ai, ...(slots > 1 && { slots }), ...(sign && { sign }) });
      pressure = limit((lead === leader ? pressure * 0.6 : 0) + cost * 0.45);
      leader = lead;
      run = ai.run;
      recent.push(key);
      if (recent.length > 4) recent.shift();
    }
    return beats;
  }

  // Exchanges of blows, from the fifth book. Both of them fight these. One has
  // the upper hand, and the other covers up, slips and fires back as often as
  // their skill and what they have left allow. A blow lands somewhere, on the
  // head, the chest, the body or a leg, and drives them back by its weight.
  const blows = {
    jab: { part: "head", power: 0.3, next: 0.42 },
    cross: { part: "head", power: 0.6, next: 0.72 },
    forearm: { part: "head", power: 0.78, next: 1 },
    chop: { part: "chest", power: 0.66, next: 1.04 },
    hook: { part: "body", power: 0.56, next: 0.62 },
    kick: { part: "body", power: 0.8, next: 1.12 },
    low: { part: "leg", power: 0.52, next: 0.86 },
    high: { part: "head", power: 1, next: 1 },
  };
  // What each kind of wrestler puts together, and what they finish it with.
  const combinations = {
    strike: ["jab cross", "low low", "jab hook", "jab jab cross", "low cross"],
    brawl: ["forearm", "jab forearm", "hook hook", "forearm forearm", "chop"],
    power: ["chop", "forearm", "hook forearm", "chop chop"],
    mat: ["forearm", "low", "jab kick", "hook forearm"],
    air: ["chop", "low kick", "jab forearm", "jab cross"],
    other: ["chop", "jab cross", "forearm", "hook cross", "jab jab forearm"],
  };
  // Seconds from the blow that sends somebody back to their back meeting the
  // ropes or the pads.
  const backed = 0.72;
  const toTheBody = ["hook hook", "jab hook", "low hook", "hook", "chop hook"];
  const closers = {
    strike: ["high", "high", "forearm"],
    brawl: ["forearm"],
    power: ["forearm", "chop"],
    mat: ["forearm", "kick"],
    air: ["high", "kick", "forearm"],
    other: ["forearm", "kick"],
  };

  // `length` is the whole exchange in seconds, and the blows keep clear of the
  // first and last `edge` of them. Returns each blow in order and where the
  // fight goes: it stays in the middle, or ends up on the ropes or in a corner.
  function trade(m, { key, offense, ai }, { index, member, length, edge }) {
    let seed = 2166136261;
    const { week, workers } = m.context;
    for (const ch of ["blows", week, m.index, index, key, ...m.teams.flat().map((a) => a.uid)].join("|"))
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const from = (list) => list[Math.floor(random() * list.length)];
    random();
    const people = sides.map((side) => {
      const w = workers[side * m.teams[side].length + member];
      const kind = discipline(w.style);
      return {
        skill: w.technique / 100,
        kind: kind in combinations ? kind : "other",
        energy: ai.energy[side],
      };
    });
    const { lead } = ai,
      rival = 1 - lead;
    const hits = [];
    const start = edge + 0.5,
      end = length - edge - 1.02;
    // A tired wrestler takes longer over everything.
    const pace = (side) => 1 + 0.22 * limit((0.6 - people[side].energy) / 0.5);
    const taken = [0, 0];
    let at = start;
    // Quick wrestlers slip what the others would rather take on the arms.
    function answer(side, type, first) {
      const w = people[side];
      const read = first
        ? limit(0.1 + 0.36 * w.skill + 0.16 * w.energy - 0.1 * taken[side], 0.08, 0.5)
        : hits.at(-1)?.[4].answer
          ? 0.5
          : 0.12;
      if (random() >= read) return null;
      if (blows[type].part !== "head") return type === "chop" ? null : "block";
      const quick = w.kind === "air" || w.kind === "strike" ? 0.62 : 0.3;
      return type !== "jab" && random() < quick ? "slip" : "block";
    }
    function throwOne(side, type, met, extra = {}) {
      const { part, power, next } = blows[type];
      // From a punch at arm's length, it takes a step to get in close.
      const before = hits.at(-1);
      if (before && /jab|cross/.test(before[2]) && /forearm|chop|hook/.test(type)) at += 0.16;
      // A kick needs the other foot down first.
      if (/kick|low|high/.test(type)) at += before ? 0.2 : 0.35;
      if (!met) taken[1 - side]++;
      hits.push([at / length, side, type, met === "slip", { part, power, answer: met, ...extra }]);
      at += next * pace(side) * (met === "slip" ? 1.12 : 1);
    }
    const combination = (side, words) =>
      words.split(" ").forEach((type, i) => throwOne(side, type, answer(1 - side, type, !i)));
    const lasts = (words, side) =>
      words.split(" ").reduce((sum, type) => sum + blows[type].next, 0) * pace(side);
    const room = (seconds) => at + seconds <= end;
    const book = (side) => (key === "body" && side === lead ? toTheBody : combinations[people[side].kind]);
    const closer = key === "body" ? from(["kick", "kick", "hook"]) : from(closers[people[lead].kind]);

    // Not where a partner is waiting on the apron.
    const roam = m.tags ? 1 : random();
    let to = roam < 0.3 ? "ropes" : roam < 0.5 ? "corner" : "middle";
    if (m.frame === "open") to = "middle";
    else if (m.frame === "cage" && to === "ropes") to = "corner";
    if (key === "counter") {
      // The one who had the upper hand throws first and misses with the big one.
      const opener = from(["jab", "jab cross", "forearm", "hook"]);
      opener.split(" ").forEach((type, i) => throwOne(offense, type, i ? null : answer(lead, type, true)));
      at += 0.1;
      throwOne(offense, from(["cross", "forearm"]), "slip");
      at -= 0.3;
      throwOne(lead, from(["hook", "forearm", "chop"]), null);
    } else if (/brawl|power/.test(people[lead].kind) && people[rival].kind !== "air" && random() < 0.45) {
      // Toe to toe. Each stands there and takes the other's best.
      const type = from(["forearm", "chop"]);
      throwOne(lead, type, null);
      throwOne(rival, type, null);
      throwOne(lead, type, null);
      if (room(2.9)) throwOne(rival, type, random() < 0.5 ? "block" : null);
    } else {
      combination(lead, from(book(lead)));
      // Whoever read that one comes straight back with something.
      if (hits.at(-1)[4].answer && random() < 0.75 && room(2.4)) {
        at -= 0.12;
        const type = from(["jab", "forearm", "chop", "hook"]);
        throwOne(rival, type, random() < 0.45 + 0.2 * people[lead].skill && type !== "chop" ? "block" : null);
      }
    }
    if (!room(2.1)) to = "middle";
    if (to === "middle") {
      for (let n = 0; n < 2; n++) {
        const next = from(book(lead));
        at += 0.3 + 0.3 * random();
        if (!room(lasts(next, lead) + 0.3)) break;
        combination(lead, next);
      }
    } else {
      // One good shot sends them back into the ropes or the pads, and the rest
      // lands there with nowhere left to go.
      throwOne(lead, from(["forearm", "kick", "cross"]), null, { drive: true });
      at += 0.5;
      const there = from(["chop", "hook", "forearm"]);
      const most = 1 + Math.floor(2.4 * random());
      for (let n = 0; n < most && room(blows[there].next * pace(lead)); n++)
        throwOne(lead, there, null, { held: true });
    }
    at += 0.16;
    while (at > end + 0.2) at = hits.pop()[0] * length;
    at = Math.min(at + 1.3, Math.max(at, end - 0.7 * random()));
    throwOne(lead, closer, null, { last: true, ...(to !== "middle" && { held: true }) });
    const drive = hits.find((h) => h[4].drive);
    return {
      hits,
      trade: { to, seed: seed % 9973, ...(drive && { wall: drive[0] + backed / length }) },
    };
  }

  // Running the ropes, from the fifth book. The attacker whips the opponent and
  // waits for them, or is whipped, gets under the arm and comes back at them.
  // Whichever it is, the attacker is the one left standing.
  function chase(m, { offense, ai }, { index, member }) {
    let seed = 2166136261;
    for (const ch of ["ropes", m.context.week, m.index, index, ...m.teams.flat().map((a) => a.uid)].join("|"))
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    random();
    const w = m.context.workers[offense * m.teams[offense].length + member];
    const kind = discipline(w.style);
    // Leaping over somebody at a sprint takes spring, and something left.
    const spring = (kind === "air" || kind === "show" || kind === "strike") && ai.energy[offense] > 0.3;
    const roll = random();
    const pass = roll < (ai.swing ? 0.62 : 0.4) ? "duck" : spring && random() < 0.7 ? "frog" : "drop";
    // `leg` is the seconds from the ropes to the middle, whatever the ring.
    return { pass, leg: 0.86, seed: seed % 9973 };
  }

  // Two times in five it is the corner instead, and not the ropes. The attacker's
  // own charge lands, or they are the one in the corner and get out of the way:
  // round the side of it, or for somebody with spring up on the ropes and over.
  function charge(m, { offense, ai }, { index, member }) {
    let seed = 2166136261;
    for (const ch of ["corner", m.context.week, m.index, index, ...m.teams.flat().map((a) => a.uid)].join(
      "|",
    ))
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    random();
    // In a cage there are no ropes to run off, so it is always the wall.
    const walled = m.frame === "cage";
    if (random() >= 0.42 && !walled) return null;
    const w = m.context.workers[offense * m.teams[offense].length + member];
    const kind = discipline(w.style);
    const spring = !walled && (kind === "air" || kind === "show") && ai.energy[offense] > 0.3;
    const way = random() < (ai.swing ? 0.3 : 0.58) ? "crash" : spring && random() < 0.8 ? "climb" : "dodge";
    return { way, seed: seed % 9973 };
  }

  // --- time on the mat, from the fifth book ------------------------------------
  // How hard each move is to get up from, for the attacker and for the opponent.
  const falls = {
    powerbomb: [0, 1],
    chokeslam: [0, 0.95],
    suplex: [0.4, 0.85],
    rebound: [0, 0.76],
    dropkick: [0.34, 0.74],
  };
  const heavyHands = new Set(["body", "flurry", "knee", "outside"]);
  // Everything a wrestler has taken adds up: what the match has drained out of
  // them, and the punishment of the last few minutes on top. The more of it, the
  // longer they stay where they fell and the harder it is to get up. Returns for
  // each exchange the seconds both of them need, or null where nobody goes down.
  function punishment(m, beats, middle) {
    let toll = [0, 0];
    const chance = (i, salt) => {
      let seed = 2166136261;
      for (const ch of [salt, m.context.week, m.index, i, ...m.teams.flat().map((a) => a.uid)].join("|"))
        seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
      return ((Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    };
    return beats.map((turn, i) => {
      // Two fresh wrestlers after the tag.
      if (m.tags && i === middle) toll = [0, 0];
      if (!turn) return null;
      const { key, offense, ai, sign } = turn;
      const fall = falls[key];
      const hurt = sides.map((side) => limit(0.72 * (1 - ai.energy[side]) + 0.5 * toll[side]));
      // Somebody's own move is the hardest thing they have. It lands like it, and it stays with them.
      if (sign) hurt[1 - offense] = limit(hurt[1 - offense] + 0.22);
      const level = sides.map((side) => fall?.[side === offense ? 0 : 1] ?? 0);
      const beaten = 1 - ai.lead;
      toll = toll.map(
        (n, side) => 0.93 * n + 0.17 * level[side] + (side === beaten && heavyHands.has(key) ? 0.06 : 0),
      );
      // They come back in off the concrete slower than off the mats.
      if (m.concrete && key === "outside") toll[beaten] += 0.2;
      if (m.frame === "cage" && key === "rebound") toll[beaten] += 0.05;
      if (sign) toll[1 - offense] += 0.12;
      if (!fall) return null;
      const wait = level.map((n, side) => n && n * (0.6 + 11.5 * hurt[side] ** 1.6));
      // Nobody is straight back up from one, however fresh they were.
      if (sign && wait[1 - offense]) wait[1 - offense] = Math.max(wait[1 - offense], 5.5);
      // From the sixth book the one standing may go after them on the mat, and that
      // keeps them there. More often when the match is about to turn, because that
      // is when somebody rolls out of the way.
      if (m.context.moves >= 6 && !level[offense] && wait[1 - offense]) {
        const next = i + 1 < beats.length ? beats[i + 1]?.offense : m.winner;
        const turns = next != null && next >= 0 && next !== offense && !(m.tags && i + 1 === middle);
        if (chance(i, "floor") < (turns ? 0.62 : 0.36))
          wait[1 - offense] = Math.max(wait[1 - offense], 6.2 + 1.4 * chance(i, "long"));
      }
      return {
        hurt,
        wait,
        slow: level.map((n, side) => n && 0.2 + 1.9 * hurt[side]),
      };
    });
  }

  // What the other one does with the time. They put the boots in, play to the
  // crowd, catch their breath or walk round and wait. `from` is when they are back
  // on their feet and `to` when the one on the mat starts to get up.
  function meanwhile(m, { offense, ai, sign }, { index, member, from, to, end, flat, supine, next }) {
    const free = to - from;
    if (free < 1.2) return null;
    let seed = 2166136261;
    for (const ch of ["mat", m.context.week, m.index, index, ...m.teams.flat().map((a) => a.uid)].join("|"))
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    random();
    const kind = discipline(m.context.workers[offense * m.teams[offense].length + member].style);
    const rough = { brawl: 0.8, power: 0.62, strike: 0.66, tag: 0.5, mat: 0.4, mixed: 0.5 }[kind] ?? 0.3;
    const draw = random();
    // Somebody who has just hit their own move lets the building know about it.
    if (sign && ai.energy[offense] >= 0.2)
      return { act: free > 1.5 ? "taunt" : "stalk", from, seed: seed % 9973 };
    // From the sixth book they drop an elbow on somebody who is flat on their back.
    // Whoever is about to take the match over sees it coming and rolls out of the way:
    // the elbow finds the mat, and they are the first one up.
    if (m.context.moves >= 6 && supine) {
      const turns = next != null && next !== offense;
      const pick = random(),
        when = random();
      // Late enough to have been coming, and early enough for the one who missed to
      // be back on their feet when the exchange goes on.
      const dodge = Math.min(to - 0.4, end - 4.2);
      if (turns && dodge - from >= 2.3 && pick < 0.72)
        return {
          act: "drop",
          kind: seed % 5 < 2 ? "knees" : "elbow",
          from,
          at: dodge,
          miss: true,
          seed: seed % 9973,
        };
      const last = Math.min(to - 1, end - (seed % 5 < 2 ? 3.1 : 2.5));
      if (last - from >= 2.3 && pick < 0.2 + 0.45 * rough)
        return {
          act: "drop",
          kind: seed % 5 < 2 ? "knees" : "elbow",
          from,
          at: Math.min(last, from + 2.3 + 1.2 * when),
          seed: seed % 9973,
        };
    }
    if (flat && draw < rough) {
      // Round to the side first, then one boot after another, and clear of them
      // again before they are up.
      const stomps = [];
      const last = Math.min(to - 0.6, end - 1.75);
      for (let t = from + 1.85; t < last && stomps.length < 4; t += 0.74 + 0.16 * random()) stomps.push(t);
      if (stomps.length) return { act: "stomp", from, stomps, seed: seed % 9973 };
    }
    const act = ai.energy[offense] < 0.38 ? "breathe" : draw > 0.62 && free > 1.5 ? "taunt" : "stalk";
    return { act, from, seed: seed % 9973 };
  }

  // The first part of a reversal belongs to the original attacker. Keep
  // the desk, chapter times and control statistics on the same switch.
  function turnover(b) {
    return b.key === "counter" ? b.hits.find(([, side]) => side !== b.offense)[0] : 0;
  }
  const percent = (values) => values.map((n) => Math.round(n * 100));
  const names = (m, member) => m.teams.map((team) => team[member].name);
  const participant = (m, b) => names(m, m.tags && b.t >= window.RingsideMatch.tagAt ? 1 : 0);
  const spoken = {
    jab: "jab",
    cross: "right hand",
    forearm: "forearm",
    chop: "chop",
    hook: "body shot",
    kick: "kick to the body",
    low: "low kick",
    high: "high kick",
  };
  // An exchange of blows is called as it goes. Only what turns it gets a line,
  // and each stays up long enough to read.
  // What they call the post and its pads, and the way to say somebody is up against it.
  const post = (m) => (m.frame === "cage" ? ["cage", "against the cage"] : ["corner", "in the corner"]);
  function tradeCall(m, b, u, who, rival, named) {
    const { hits, trade, length, offense, ai } = b;
    const name = (side) => (side === ai.lead ? who : rival);
    const place = trade.to === "corner" ? post(m)[0] : "ropes";
    let line = null,
      since = -9;
    const say = (at, text, sure) => {
      if (sure || at - since > 1.5) [line, since] = [text, at];
    };
    for (const [n, [f, side, type, , { answer, drive, held, last }]] of hits.entries()) {
      if (f > u) break;
      const at = f * length,
        by = name(side),
        on = name(1 - side);
      const before = hits[n - 1];
      if (drive) say(at, `${by} drives ${on} back into the ${place}.`, true);
      else if (last)
        say(
          at,
          by + (named ? ` rocks ${on} with a big ${spoken[type]}.` : ` lands the big one on ${on}.`),
          true,
        );
      else if (held)
        say(at, `${by} unloads on ${on} ${trade.to === "corner" ? post(m)[1] : "against the ropes"}.`);
      else if (answer === "slip") say(at, on + (named ? ` slips the ${spoken[type]}.` : " slips it."));
      else if (answer) say(at, `${on} covers up and takes it on the arms.`);
      else if (before && before[1] !== side)
        say(at, before[4].answer ? `${by} fires straight back.` : `${by} gives it right back to ${on}.`);
      else if (side === offense && n) say(at, `${by} keeps the shots coming.`);
    }
    return line;
  }
  // One line of commentary. The report and the cards name each move. With
  // `named` off, for words written over the 3D picture, no line does.
  function call(m, b, fraction, named = true, at = fraction * b.length) {
    const u = fraction + 1e-9;
    const { key, offense, ai } = b;
    const pair = participant(m, b);
    const who = pair[ai.lead],
      rival = pair[1 - ai.lead];
    if (key === "counter") {
      const turn = turnover(b);
      const [miss, , type] = b.hits.findLast(([f, , , missed]) => missed && f < turn);
      if (u < miss) return rival + " presses forward with a combination.";
      if (u < turn)
        return who + " ducks under" + (named ? " the " + (b.trade ? spoken[type] : "cross") + "." : ".");
      const after = b.trade && u > turn + 1.4 / b.length && tradeCall(m, b, u, who, rival, named);
      if (after) return after;
      return who + " turns the exchange around on " + rival + ".";
    }
    if (b.trade) {
      const line = tradeCall(m, b, u, who, rival, named);
      if (line) return line;
    }
    if (key === "cover" && b.form) {
      const left = (b.attempt.impact - u) * b.length;
      if (left > 1.7) return rival + " charges at " + who + ", head down.";
      if (left > 0) return who + " goes over the top and takes the waist." + (named ? " Sunset flip!" : "");
      if (u < b.attempt.escape) return who + " has " + rival + " folded up. The referee counts.";
      return rival + " kicks free at two and rolls through!";
    }
    if (key === "cover") {
      if (u < b.attempt.impact) {
        if (lifts.includes(ai.setup)) return who + " follows the lift with another takedown.";
        return who + " goes for the takedown.";
      }
      if (u < b.attempt.escape) return who + " covers " + rival + ". The referee slides in.";
      return rival + " gets a shoulder up at two!";
    }
    if (key === "wristlock")
      return u < b.attempt.escape
        ? who + " isolates the wrist. " + rival + " reaches for the ropes."
        : rival + " reaches the rope and forces a break.";
    if (key === "outside") {
      const [line, first] = b.hits.map(([f]) => f);
      const open = m.frame === "open";
      if (u < line) return `${rival} is backed up to the ${open ? "edge" : "ropes"}. ` + who + " charges.";
      if (u < line + (open ? 0.92 : 1.6) / b.length)
        return (
          who +
          (named ? " clotheslines " : " sends ") +
          rival +
          (open ? " off the ring!" : " over the top rope!")
        );
      // There is nothing down there to break the fall.
      if (m.concrete && u < line + 3.2 / b.length) return rival + " lands on bare concrete!";
      if (u < line + 3.4 / b.length) return who + " goes out after " + rival + ".";
      const count = b.count && u * b.length - b.count.start;
      if (u < b.wall)
        return b.count ? "Both are outside. The referee starts to count." : "They are fighting at ringside.";
      const wall = m.concrete ? "fence" : "barricade";
      if (u < first) return who + " throws " + rival + ` into the ${wall}!`;
      if (u < b.hits[2][0] + 1.3 / b.length) return who + " lights up " + rival + ` against the ${wall}.`;
      if (b.count && count < b.count.every * b.count.last)
        return who + " rolls " + rival + " back in ahead of the count.";
      return b.count
        ? "Both are back in before the count of ten."
        : who + " brings the fight back into the ring.";
    }
    // Somebody stays down. What the other one does about it, and how they get up.
    if (b.down && at > b.landing * b.length + 1.7) {
      const { sides: floor, idle } = b.down;
      const s = floor[1 - offense];
      const first = Math.min(...floor.map((x) => x?.up ?? Infinity));
      const last = s.tries.findLast((n) => at >= n.at + 0.25);
      if (idle?.miss && at >= idle.at - 0.1)
        return at < idle.at + 1.5 ? `${rival} rolls out of the way!` : `${rival} is up first!`;
      // Slowly at first, so not until they are off the mat.
      if (at >= s.up + 0.4 * (s.done - s.up))
        return s.up - s.from > 4 ? `${rival} finally gets back up.` : `${rival} is getting back up.`;
      if (idle?.stomps && at >= idle.stomps[0] - 0.6) return `${who} puts the boots in!`;
      if (idle?.act === "drop") {
        const since = at - idle.at;
        const knees = idle.kind === "knees";
        if (!idle.miss && since >= -0.1 && since < 2.4)
          return knees ? `${who} drops both knees!` : `${who} drops the elbow!`;
        if (since >= -1.3 && since < -0.1)
          return knees ? `${who} measures ${rival}.` : `${who} lines up the elbow.`;
      }
      if (last && at < last.at + last.lift + last.held) return `${rival} tries to get up.`;
      if (last && at < last.at + last.lift + last.held + 2)
        return `${rival} can’t do it, and goes back down.`;
      if (floor[offense])
        return at < first
          ? "Both of them are down."
          : at < floor[offense].done
            ? `${who} is stirring first.`
            : `${who} is up first.`;
      if (idle && at >= idle.from + 0.3)
        return {
          taunt: `${who} plays to the crowd.`,
          breathe: `${who} has to stop for breath.`,
          stalk: `${who} walks round and waits for ${rival}.`,
          stomp: `${who} is not finished with ${rival}.`,
        }[idle.act];
      if (s.up - at > 1.2) return `${rival} is still on the mat.`;
    }
    // Their own move is called by its name, on the way in and when it lands.
    if (b.sign) {
      // A clothesline counts from the arm, not from when they hit the mat.
      const left = ((b.chase || b.charge ? b.hits[0][0] : b.landing) - u) * b.length;
      // Nothing written over the 3D picture names a move, so there it is only "the signature".
      const it = named ? b.sign.name : "signature";
      if (left <= 0 && left > -2.6) return `${who} hits the ${it}!`;
      if (u < 0.31) return `${who} calls for the ${it}!`;
    }
    if (b.chase) {
      const t = (u - b.hits[0][0]) * b.length,
        { pass, leg } = b.chase;
      if (t >= 0)
        return pass === "duck"
          ? who +
              (named
                ? ` comes back and takes ${rival} down with a clothesline.`
                : ` runs right through ${rival}.`)
          : who + (named ? ` cuts ${rival} down with a clothesline.` : ` cuts ${rival} down.`);
      if (t >= -leg)
        return pass === "duck" ? `${who} hits the far ropes.` : `${rival} comes back off the ropes.`;
      if (t >= 0.12 - 2 * leg)
        return {
          drop: `${who} drops flat and ${rival} has to go over.`,
          frog: `${who} leaps clean over ${rival}.`,
          duck: `${who} ducks under the arm.`,
        }[pass];
      if (t >= -3 * leg - 1.2)
        return pass === "duck"
          ? `${rival} sends ${who} into the ropes.`
          : `${who} sends ${rival} into the ropes.`;
    }
    if (b.charge) {
      const t = (u - b.hits[0][0]) * b.length,
        { way } = b.charge;
      const own = way === "crash";
      const caged = m.frame === "cage";
      if (t >= 0)
        return own
          ? who +
              (named
                ? ` lays ${rival} out with a clothesline ${caged ? "off the cage" : "on the way out of the corner"}.`
                : ` lays ${rival} out!`)
          : who +
              (named
                ? ` is waiting, and cuts ${rival} down with a clothesline.`
                : ` was waiting for ${rival}!`);
      if (t >= -1.72)
        return own
          ? `${who} crushes ${rival} ${post(m)[1]}!`
          : `Nobody home! ${rival} hits the ${caged ? "steel" : "pads"}.`;
      if (way === "climb" && t >= -2.45) return `${who} goes up and over ${rival}!`;
      if (t >= -2.75) return own ? `${who} goes in after ${rival}.` : `${rival} comes charging in.`;
      if (t >= -4.3)
        return (own ? `${who} sends ${rival}` : `${rival} sends ${who}`) + ` into the ${post(m)[0]}.`;
    }
    // These say what is happening from the first contact, before the general lines.
    const left = (b.landing - u) * b.length;
    if (b.form === "spinebuster" && left < 3.4) {
      if (left > 1.4) return who + " sends " + rival + " into the ropes.";
      if (left > 0) return who + " catches " + rival + " on the way back.";
      return who + " plants " + rival + (named ? " with a spinebuster." : " in the middle of the ring.");
    }
    if (b.form === "driver" && left < 3.7) {
      if (left > 2.3) return who + " catches the kick and turns underneath.";
      if (left > 0) return who + " hoists " + rival + " up, back to back.";
      return who + " sits out and drives " + rival + " down.";
    }
    if (b.form === "cutter" && left < 3.7) {
      if (left > 1.4) return who + " doubles " + rival + " over with a kick to the body.";
      if (left > 0) return who + " throws " + rival + " up and turns underneath.";
      return who + " catches " + rival + " on the way down" + (named ? " with a cutter." : ".");
    }
    if (key === "suplex" && left < 3) {
      if (left > 1.6) return who + " hooks the head" + (named ? " for a suplex." : ".");
      if (left > 0) return who + " lifts " + rival + " straight up.";
    }
    if (key === "chokeslam" && left < 3.7) {
      if (left > 1.4) return who + " has " + rival + " by the throat.";
      if (left > 0) return who + " hoists " + rival + " into the air.";
    }
    if (b.form === "popup" && left < 4) {
      if (left > 2.7) return rival + " charges at " + who + ".";
      if (left > 0) return who + " throws " + rival + " up out of the charge.";
      return who + " drives " + rival + (named ? " down with a pop-up powerbomb." : " into the canvas.");
    }
    if (key === "powerbomb" && !b.form && left < 3.4) {
      if (left > 1.8) return who + " doubles " + rival + (named ? " over for a powerbomb." : " over.");
      if (left > 0) return who + " lifts " + rival + " shoulder high.";
    }
    if (u < 0.31) {
      if (ai.swing) return who + " breaks up " + rival + "’s run.";
      if (ai.energy[offense] < 0.32 && ai.rest) return who + " slows things down to catch a breath.";
      if (ai.setup === "counter") return who + " follows up on the reversal.";
      if (ai.setup === "cover") return who + " goes straight back to work after the kickout.";
      if (ai.setup === "wristlock") return who + " closes in again after the rope break.";
      if (ai.run >= 3) return who + " keeps the pressure on " + rival + ".";
      if (ai.kind === "air" && key === "dropkick") return who + " steps back and lines up " + rival + ".";
      if (ai.kind === "air" && key === "rebound") return who + " makes space to build up speed.";
      if (ai.kind === "mat" && ["drag", "turn", "hold"].includes(key))
        return who + " closes the distance to wrestle inside.";
      // What somebody is known for belongs in the commentary, never on a board.
      if (ai.kind === "power" && lifts.includes(key)) return "This is where the power of " + who + " tells.";
      if (ai.kind === "strike" && ["flurry", "knee", "body"].includes(key))
        return who + " is a striker first, and steps into range.";
    }
    if (key === "dropkick" && u >= b.landing)
      return who + (named ? " lands the dropkick" : " connects") + ". Both hit the mat.";
    if (key === "rebound" && u < 0.695) return who + " builds up speed off the ropes.";
    if (key === "knee" && u < 0.49) return who + " pulls " + rival + " in by the wrist.";
    if (lifts.includes(key) && u < b.landing) return who + " closes in on " + rival + ".";
    const lines = {
      drag: "pulls the arm and drags the fight across the ring.",
      turn: "turns the wrist to take control of the arm.",
      clinch: "ties up at close range.",
      hold:
        u < 0.76
          ? "grinds " + rival + " down" + (named ? " in a side headlock." : ".")
          : "lets go" + (named ? " of the headlock." : "."),
      body: "works the body to wear down " + rival + ".",
      flurry: "strings the strikes together.",
      knee: named ? "drives a knee into the body." : "goes to work on the body.",
      rebound: named ? "catches " + rival + " with the clothesline." : "runs right through " + rival + ".",
      dropkick: "goes airborne" + (named ? " for the dropkick." : "."),
      powerbomb: "drives " + rival + (named ? " down with a powerbomb." : " into the canvas."),
      suplex: "takes " + rival + (named ? " over with a vertical suplex." : " up and over."),
      chokeslam: "plants " + rival + (named ? " with a chokeslam." : " flat on the canvas."),
    };
    return who + " " + lines[key];
  }

  function summary(m, beats, openingBell) {
    let seconds = 0,
      left = 0,
      swings = 0,
      attempts = 0;
    for (const b of beats) {
      const opening = turnover(b);
      left += b.length * ((b.offense === 0 ? opening : 0) + (b.ai.lead === 0 ? 1 - opening : 0));
      seconds += b.length;
      if (b.key === "counter") swings++;
      if (b.key === "cover") attempts++;
    }
    const first = Math.round((100 * left) / seconds);
    // Choose three distinct turning points and use the very same calls
    // heard at ringside. Times in the report are measured from the bell.
    const chosen = [];
    for (const predicate of [
      (b) => b.key === "cover",
      (b) => b.ai.swing,
      (b) => b.key === "wristlock",
      (b) => heavy(b.key) || b.key === "outside",
    ]) {
      const best = beats.reduce(
        (pick, b) => (!chosen.includes(b) && predicate(b) && (!pick || b.ai.heat > pick.ai.heat) ? b : pick),
        null,
      );
      if (best) chosen.push(best);
      if (chosen.length === 3) break;
    }
    // Very short squashes can have neither a counter nor an attempted
    // finish. Fill any remaining slots with the loudest other exchanges.
    if (chosen.length < 3) {
      const others = beats.filter((b) => !chosen.includes(b)).sort((a, b) => b.ai.heat - a.ai.heat);
      chosen.push(...others.slice(0, 3 - chosen.length));
    }
    const moments = chosen
      .sort((a, b) => a.start - b.start)
      .map((b) => {
        const u = (b.attempt?.escape ?? b.landing ?? b.wall ?? b.hits.at(-1)?.[0] ?? 0.53) + 0.005;
        return { at: b.start + b.length * u - openingBell, text: call(m, b, u) };
      });
    return {
      control: [first, 100 - first],
      energy: percent(beats.at(-1).ai.after),
      swings,
      attempts,
      moments,
    };
  }

  function desk(m, beats, { beat: b, u, t, held = 0 }) {
    const M = window.RingsideMatch;
    if (t < 1.5 || t >= M.bell || b?.walk != null) return;
    if (b?.ai) {
      const at = u * b.length + held;
      // Whoever rolls out from under an elbow has the match from then on.
      const dodged = b.down?.idle?.miss && at >= b.down.idle.at;
      const lead = dodged ? 1 - b.offense : u + 1e-9 < turnover(b) ? b.offense : b.ai.lead;
      const energy = percent(b.ai.energy.map((n, i) => n + (b.ai.after[i] - n) * u));
      return {
        lead,
        energy,
        line: call(m, b, u, true, at),
        view: call(m, b, u, false, at),
        phase: b.ai.phase,
      };
    }
    const first = beats[0],
      last = beats.at(-1);
    // The first exchange after the reset in the middle, and the one before it.
    const second = beats.findIndex((b) => b.t === 14.95);
    const handoff = beats[second];
    const incoming = m.tags && t >= M.tagAt ? 1 : 0;
    const [a, z] = names(m, incoming);
    if (t < 11.56) {
      const line =
        t < 4.93
          ? m.effort === "push"
            ? "A fast pace from the opening bell."
            : m.effort === "conserve"
              ? "Both wrestlers are pacing themselves."
              : "Both wrestlers look for an opening."
          : t < 7.15
            ? "They lock up in the middle of the ring."
            : t < 8.99
              ? a + " throws the first combination."
              : z + " answers back.";
      return {
        lead: t < 7.15 ? null : t < 8.99 ? 0 : 1,
        energy: percent(first.ai.energy),
        phase: "Opening",
        line,
        view: line,
      };
    }
    if (t < 14.95) {
      const prior = beats[second - 1].ai;
      const line = m.tags
        ? incoming
          ? a + " and " + z + " take over."
          : "Both wrestlers head to their corners."
        : "They circle back out of reach.";
      return {
        lead: null,
        energy: percent(incoming ? handoff.ai.energy : prior.after),
        phase: m.tags ? "Tags" : "Reset",
        line,
        view: line,
      };
    }
    let lead = null;
    let line = "Both look for an opening in the closing stretch.",
      view;
    if (t >= 15.95 && M.decision(m)) {
      lead = t < 17.14 ? 0 : t < 18.7 ? 1 : t < 20.5 ? 0 : null;
      line = "The referee watches the final exchange.";
    } else if (t >= 15.95) {
      lead = m.winner;
      const who = lead ? z : a;
      line = who + " goes on the attack.";
      // From the sixth book the way they end it has a name.
      const ender =
        m.context?.moves >= 6 &&
        repertoire(
          m.teams[lead][incoming].uid,
          m.context.workers[lead * m.teams[lead].length + incoming].style,
        ).finisher.name;
      if (t >= 20.82)
        line = M.pin(m)
          ? who + " presses the shoulders to the mat."
          : t < M.locked
            ? who + " goes after the arm."
            : t < M.taps[0]
              ? who + " leans back on a cross armbar."
              : (lead ? a : z) + " taps out!";
      else if (t >= 20.25) line = "A heavy landing shakes the ring.";
      else if (m.move === "aerial" && t >= 16.7)
        line =
          m.frame === "cage"
            ? who + (t >= 19.155 ? " dives off the top of the cage!" : " climbs the cage.")
            : who + (t >= 19.155 ? " dives from the top rope!" : " heads for the top rope.");
      else if (m.move === "power" && t >= 17.6) line = who + " muscles " + (lead ? a : z) + " overhead.";
      else if (m.move === "kick" && t >= 19.65) line = who + " lands the high kick!";
      // The same moments without the name of the move.
      if (m.move === "kick" && t >= 19.65 && t < 20.25) view = who + " connects!";
      if (ender && t < 20.82) {
        const landed = m.move === "kick" ? 19.65 : 20.25;
        const called =
          m.move === "aerial" ? [17.9, 19.155] : m.move === "power" ? [16.75, 17.6] : [16.75, 18.4];
        if (t >= landed) [line, view] = [ender, "finisher"].map((it) => `${who} hits the ${it}!`);
        else if (t >= called[0] && t < called[1])
          [line, view] = [ender, "finisher"].map((it) => `${who} calls for the ${it}!`);
      }
      if (t >= M.locked && t < M.taps[0] && !M.pin(m)) view = who + " leans back on the arm.";
    }
    return { lead, energy: percent(last.ai.after), line, view: view ?? line, phase: "Closing" };
  }
  window.RingsideAI = Object.freeze({
    context,
    plan,
    trade,
    chase,
    charge,
    punishment,
    meanwhile,
    blows,
    summary,
    desk,
    repertoire,
  });
})();
