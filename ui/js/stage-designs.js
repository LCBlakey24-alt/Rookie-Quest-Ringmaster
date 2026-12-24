/*
  The promotion's own stages, put together in the Arena Workshop. Each design is
  kept once, under a name worked out from what is in it, and never changes: a
  date and a finished show hold only that name, so an old show replays on the
  stage it was held on after the design has been changed or deleted. The booking
  page offers the ones on the promotion's own list.

  stage-build.mjs says what a design can hold, and checks every piece again
  before it is drawn.
*/
(function () {
  const State = window.RingmasterState;
  const KEY = State.STORAGE_KEYS.stageDesigns;
  const most = 12;
  const blank = () => ({ version: 1, mine: [], designs: {}, art: {} });
  const read = () => ({ ...blank(), ...State.readJson(KEY, null) });

  // Two short hashes side by side: 64 bits, far more than a career can hold.
  function hash(text) {
    let a = 0x811c9dc5,
      b = 0x9e3779b9;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193) >>> 0;
      b = Math.imul(b ^ (c + i), 0x5bd1e995) >>> 0;
      b = (b ^ (b >>> 13)) >>> 0;
    }
    return [a, b].map((n) => n.toString(16).padStart(8, "0")).join("");
  }
  const nameOf = (build) => "own-" + hash(JSON.stringify(build));

  const get = (id) => {
    const { designs } = read();
    return typeof id === "string" && Object.hasOwn(designs, id) ? designs[id] : null;
  };
  const list = () => {
    const { mine, designs, art } = read();
    return mine.map((id) => ({ id, name: designs[id].name, art: art[id] ?? "", build: designs[id] }));
  };

  // Every design that any part of the career still names.
  function used(plans) {
    const text = Object.values(State.STORAGE_KEYS)
      .filter((key) => key !== KEY && key !== State.STORAGE_KEYS.calendar)
      .map((key) => JSON.stringify(State.readJson(key, null)) ?? "")
      .join();
    return new Set((text + JSON.stringify(plans)).match(/own-[0-9a-f]{16}/g) ?? []);
  }
  function write(data, calendar) {
    const keep = used(calendar ?? {});
    data.mine.forEach((id) => keep.add(id));
    data.designs = Object.fromEntries(Object.entries(data.designs).filter(([id]) => keep.has(id)));
    data.art = Object.fromEntries(Object.entries(data.art).filter(([id]) => data.mine.includes(id)));
    State.transaction(() => {
      State.writeJson(KEY, data);
      if (calendar) State.writeJson(State.STORAGE_KEYS.calendar, calendar);
    });
  }

  // Adds a design, or puts it in the place of an earlier one. Dates still to
  // come move to the new version; finished shows keep the one they had.
  function save(build, { art = "", instead = null } = {}) {
    const why = State.stageDesignProblem(build);
    if (why) throw new Error(why);
    const data = read(),
      id = nameOf(build);
    const at = data.mine.indexOf(instead);
    if (at < 0 && !data.mine.includes(id) && data.mine.length >= most)
      throw new Error(`You can keep ${most} stages. Delete one you don't need first.`);
    data.designs[id] = build;
    if (State.stagePicture(art)) data.art[id] = art;
    if (at >= 0) data.mine[at] = id;
    else data.mine.push(id);
    data.mine = [...new Set(data.mine)];
    const calendar = State.readJson(State.STORAGE_KEYS.calendar, null);
    if (calendar?.plans && at >= 0 && instead !== id)
      for (const [week, plan] of Object.entries(calendar.plans))
        if (Number(week) >= State.getWeek() && plan?.arena?.design === instead) plan.arena.design = id;
    write(data, calendar);
    return id;
  }
  // Takes a design off the list. Dates and shows that name it keep it.
  function remove(id) {
    const data = read();
    data.mine = data.mine.filter((one) => one !== id);
    write(data, State.readJson(State.STORAGE_KEYS.calendar, null));
  }

  window.RingmasterStageDesigns = Object.freeze({ most, get, list, save, remove, nameOf });
})();
