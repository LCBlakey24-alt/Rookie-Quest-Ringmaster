/*
  How a promotion sets up a hall: what it chose for a date, and the usual
  set-up of each room where it chose nothing. The choice is part of a date's
  plan in the calendar and is saved with the show, so an old show replays in the
  hall it was held in. It changes what 3D matches look like, never a result, a
  gate or a bill.

  The 3D side draws these from hall-plan.mjs, which has the same lists.
*/
(function () {
  const option = (id, name, note) => Object.freeze({ id, name, note });
  const BARRICADES = Object.freeze([
    option("circle", "Circle", "An even ring of fans, the same distance away all round"),
    option("hexagon", "Hexagon", "Six straight sides, close in at two corners"),
    option("square", "Rounded square", "Follows the ring, with four rounded corners"),
  ]);
  // Metres from the edge of the ring to the barricade.
  const SPACE = Object.freeze({ least: 2.8, most: 5, usual: 3.6, step: 0.1 });
  const STANDARD = Object.freeze({
    school: "square",
    hall: "hexagon",
    fieldhouse: "circle",
    theatre: "circle",
    arena: "hexagon",
    stadium: "square",
  });
  const known = (list, id) => list.some((item) => item.id === id);

  // The parts of a saved choice that make sense. Anything else is left out.
  function clean(choice) {
    const out = {};
    if (!choice || typeof choice !== "object") return out;
    if (known(BARRICADES, choice.barricade)) out.barricade = choice.barricade;
    if (typeof choice.ringside === "number" && Number.isFinite(choice.ringside))
      out.ringside = Math.round(Math.max(SPACE.least, Math.min(SPACE.most, choice.ringside)) * 10) / 10;
    return out;
  }
  // Why a new choice cannot be used, or "".
  function problem(choice) {
    if (!choice || typeof choice !== "object") return "Choose a set-up for the hall.";
    if (choice.barricade !== undefined && !known(BARRICADES, choice.barricade))
      return "Choose a barricade on the list.";
    if (choice.ringside !== undefined && !(choice.ringside >= SPACE.least && choice.ringside <= SPACE.most))
      return `Leave between ${SPACE.least} and ${SPACE.most} metres at ringside.`;
    return "";
  }
  // Everything a show needs, with the room's usual set-up filled in.
  const complete = (choice, tier) => ({
    barricade: Object.hasOwn(STANDARD, tier) ? STANDARD[tier] : "circle",
    ringside: SPACE.usual,
    ...clean(choice),
  });

  window.RingmasterArenaLayout = Object.freeze({ BARRICADES, SPACE, STANDARD, clean, problem, complete });
})();
