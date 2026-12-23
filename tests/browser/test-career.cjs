const fs = require("node:fs");
const vm = require("node:vm");

function career(mode) {
  const data = new Map();
  const window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: (key) => data.delete(key),
    },
  };
  const context = vm.createContext({ window, console });
  const load = (name) => vm.runInContext(fs.readFileSync(`ui/js/${name}.js`, "utf8"), context);
  for (const name of [
    "ringmaster-state",
    "ringmaster-sim",
    "arena-layout",
    "calendar",
    "talent",
    "roster",
    "inbox",
    "sponsors",
    "finance",
    "tv",
    "broadcast",
    "seasons",
    "owner",
    "locker",
    "stories",
  ])
    load(name);
  Object.assign(context, window);
  load("promotion");
  window.RingmasterState.startCampaign({ brand_name: "Northstar", mode });
  return {
    state: window.RingmasterState,
    roster: window.RingmasterRoster,
    locker: window.RingmasterLocker,
    inbox: window.RingmasterInbox,
    sim: window.RingmasterSim,
    calendar: window.RingmasterCalendar,
    layout: window.RingmasterArenaLayout,
    stories: window.RingmasterStories,
    window,
    promotion: vm.runInContext("Promotion", context),
  };
}

module.exports = career;
