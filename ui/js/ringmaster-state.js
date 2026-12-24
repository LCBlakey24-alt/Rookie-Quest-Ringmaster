/*
  Rookie Quest: Ringmaster
  Shared prototype game-state helpers.

  This file is the first step away from scattered localStorage logic inside every
  HTML screen. It is still browser-prototype storage, but it creates one stable
  API that can later be replaced by real save files for Steam builds.
*/

(function () {
  const STORAGE_KEYS = Object.freeze({
    brandProfile: "ringmaster_brand_profile",
    campaignState: "ringmaster_campaign_state",
    week: "ringmaster_week",
    bookingCard: "ringmaster_booking_card",
    broadcastTeam: "ringmaster_broadcast_team",
    refereeAssignment: "ringmaster_referee_assignment",
    productionSetup: "ringmaster_production_setup",
    productionInventory: "ringmaster_production_inventory",
    preShowIntel: "ringmaster_pre_show_intel",
    rosterState: "ringmaster_roster_state",
    lastShowReport: "ringmaster_last_show_report",
    lastFallout: "ringmaster_last_fallout",
    lastRosterChanges: "ringmaster_last_roster_changes",
    showHistory: "ringmaster_show_history",
    titles: "ringmaster_titles",
    storylines: "ringmaster_storylines",
    selectedBrand: "ringmaster_selected_brand",
    calendar: "ringmaster_calendar",
    inbox: "ringmaster_inbox",
    world: "ringmaster_world",
    sponsors: "ringmaster_sponsors",
    finance: "ringmaster_finance",
    seasons: "ringmaster_seasons",
    tv: "ringmaster_tv",
    owner: "ringmaster_owner",
    studio: "ringmaster_studio",
    locker: "ringmaster_locker",
    broadcast: "ringmaster_broadcast_lock",
    stageDesigns: "ringmaster_stage_designs",
  });

  // Stable workshop IDs shared with the independent arena asset kit.
  // These are fictional incremental show modules, not existing Touring levels
  // or entire crew/equipment packages. `detail` says what each one adds to the
  // 3D match. Buying costs eight hires. A show has one ring: those with `ring`,
  // its feet a side, take the place of the 16-foot one every company has.
  const PRODUCTION_MODULES = Object.freeze({
    "stage-lamps": Object.freeze({ id: "stage-lamps", name: "Moving-head stage lights", minimumVenue: "hall", buy: 4800, hire: 600, rating: 0.3,
      detail: "Two moving beams over the entrance in each wrestler's colour." }),
    "ramp-lights": Object.freeze({ id: "ramp-lights", name: "Ramp light bars", minimumVenue: "hall", buy: 7200, hire: 900, rating: 0.5,
      detail: "Six steady light bars along the edges of the ramp." }),
    "side-banners": Object.freeze({ id: "side-banners", name: "Portrait banner screens", minimumVenue: "home", buy: 14400, hire: 1800, rating: 1,
      detail: "Two upright screens beside the entrance, playing each wrestler's own video." }),
    "main-screen": Object.freeze({ id: "main-screen", name: "Entrance video wall (16:9)", minimumVenue: "home", buy: 33600, hire: 4200, rating: 2,
      detail: "A taller, sharper screen over the entrance. It plays each wrestler's own video, the match and the show, then the winner." }),
    "over-ring": Object.freeze({ id: "over-ring", name: "Over-ring lighting frame", minimumVenue: "special", buy: 60000, hire: 7500, rating: 3,
      detail: "A square truss above the ring with four steady beams. It turns to the winner's colour after the bell." }),
    "fence": Object.freeze({ id: "fence", name: "Standing area by the ramp", minimumVenue: "hall", buy: 5600, hire: 700, rating: 0.4,
      detail: "Barriers and standing fans on both sides of the ramp. Adds atmosphere, not ticket sales." }),
    "led-apron": Object.freeze({ id: "led-apron", name: "Electronic ring aprons", minimumVenue: "home", buy: 25600, hire: 3200, rating: 1.5,
      detail: "A screen along each side of the ring in place of the cloth. It plays each wrestler's own video, the match and the ring sponsor." }),
    "led-posts": Object.freeze({ id: "led-posts", name: "Electronic ring posts", minimumVenue: "home", buy: 14400, hire: 1800, rating: 0.8,
      detail: "Screens on all four posts from the floor to the top, with names and faces running up them." }),
    "led-barricade": Object.freeze({ id: "led-barricade", name: "Electronic barricade", minimumVenue: "home", buy: 48000, hire: 6000, rating: 2,
      detail: "One long screen all the way round ringside and up both sides of the ramp." }),
    "led-crest": Object.freeze({ id: "led-crest", name: "Screen-built centrepiece", minimumVenue: "home", buy: 24000, hire: 3000, rating: 1,
      detail: "Whatever a ready-made stage has over the doorway is cut from screens. Each wrestler's entrance takes it over." }),
    "led-scenery": Object.freeze({ id: "led-scenery", name: "Screen-built scenery", minimumVenue: "home", buy: 72000, hire: 9000, rating: 2.5,
      detail: "Everything on a ready-made stage is cut from screens, centrepiece included. One picture of each wrestler spreads across all of it." }),
    "ring-18": Object.freeze({ id: "ring-18", name: "18-foot ring", minimumVenue: "hall", buy: 9600, hire: 1200, rating: 0.4, ring: 18,
      detail: "Two feet bigger each way than the 16-foot ring every company starts with. More frame, more canvas, longer ropes and more of a truck to pay for." }),
    "ring-20": Object.freeze({ id: "ring-20", name: "20-foot ring", minimumVenue: "home", buy: 19200, hire: 2400, rating: 0.8, ring: 20,
      detail: "The full television size, four feet bigger each way than the one every company starts with. There is more room to run, and further to jump." }),
  });
  const DEFAULT_CAMPAIGN_STATE = Object.freeze({
    week: 1,
    popularity: 67,
    fanTrust: 68,
    morale: 72,
    storyClarity: 65,
    cash: 150000,
  });

  const DEFAULT_ROSTER = Object.freeze([
    {
      name: "Raven Blade",
      role: "High-flying rebel",
      popularity: 64,
      morale: 70,
      fatigue: 18,
      momentum: 58,
      notes: ["Crowd likes the entrance energy."],
    },
    {
      name: "Kayla Stone",
      role: "Technical ace",
      popularity: 61,
      morale: 74,
      fatigue: 12,
      momentum: 55,
      notes: ["Reliable promo presence."],
    },
    {
      name: "L. Cross",
      role: "Main-event striker",
      popularity: 72,
      morale: 68,
      fatigue: 22,
      momentum: 65,
      notes: ["Feels close to a title moment."],
    },
    {
      name: "Victor Kane",
      role: "Arrogant powerhouse",
      popularity: 70,
      morale: 62,
      fatigue: 20,
      momentum: 60,
      notes: ["Ego needs careful handling."],
    },
    {
      name: "J. Strike",
      role: "Underdog brawler",
      popularity: 53,
      morale: 72,
      fatigue: 15,
      momentum: 48,
      notes: ["Could climb with the right feud."],
    },
    {
      name: "Nova Vale",
      role: "Flashy prospect",
      popularity: 45,
      morale: 76,
      fatigue: 10,
      momentum: 44,
      notes: ["Fans are starting to notice."],
    },
    {
      name: "Brick Atlas",
      role: "Monster heel",
      popularity: 57,
      morale: 58,
      fatigue: 28,
      momentum: 50,
      notes: ["Needs protected booking."],
    },
    {
      name: "Mara Voltage",
      role: "Showbiz wildcard",
      popularity: 49,
      morale: 80,
      fatigue: 8,
      momentum: 52,
      notes: ["Thrives with theatrical presentation."],
    },
  ]);

  const defaultTitles = [
    {
      id: "world",
      name: "RQ World Championship",
      division: "Main Event",
      type: "Singles",
      champion: "L. Cross",
      prestige: 68,
      quality: "TV Ready",
      defences: 2,
      weeksSinceDefended: 1,
      status: "Active",
      notes: ["The top prize of the company."],
    },
    {
      id: "breakout",
      name: "RQ Breakout Championship",
      division: "Midcard",
      type: "Singles",
      champion: "Raven Blade",
      prestige: 48,
      quality: "Indie Belt",
      defences: 1,
      weeksSinceDefended: 2,
      status: "Active",
      notes: ["Built around rising stars."],
    },
    {
      id: "tag",
      name: "RQ Tag Team Championship",
      division: "Tag Team",
      type: "Tag Team",
      champion: "Iron Wolves",
      prestige: 44,
      quality: "Indie Belt",
      defences: 0,
      weeksSinceDefended: 3,
      status: "Active",
      notes: ["Needs stronger division support."],
    },
  ];
  const defaultStories = [
    {
      id: "crown",
      name: "Crown and Consequences",
      status: "Hot",
      type: "Title Feud",
      participants: "L. Cross vs. Victor Kane",
      linkedTitleId: "world",
      linkedTitleName: "RQ World Championship",
      heat: 72,
      clarity: 68,
      weeksActive: 3,
      payoffWeek: 6,
      payoff: "Title Match",
      notes: [
        "The challenger keeps finding dirty ways to embarrass the champion.",
      ],
    },
    {
      id: "breakout-rise",
      name: "Breakout Division Pressure",
      status: "Building",
      type: "Underdog Rise",
      participants: "Raven Blade vs. J. Strike",
      linkedTitleId: "breakout",
      linkedTitleName: "RQ Breakout Championship",
      heat: 46,
      clarity: 58,
      weeksActive: 2,
      payoffWeek: 5,
      payoff: "Tournament Final",
      notes: [
        "The division needs a breakout match to make the title feel important.",
      ],
    },
  ];

  // A locker room before anyone has wrestled.
  const lockerRoom = () => ({
    version: 1, records: {}, relations: {}, rights: {}, skips: {}, brackets: {}, meetings: {}, news: [], history: [], lastWeek: 0,
    teams: openingTeams(),
  });
  function openingTeams() {
    return [
      {id:"team:wolves",name:"Iron Wolves",members:["RM004","RM008"]},
      {id:"team:weather",name:"Heavy Weather",members:["RM005","RM007"]},
      {id:"team:second",name:"Second Wind",members:["RM002","RM006"]},
    ];
  }

  function holders(t, roster = getRoster()) {
    if (t.status === "Vacant" || t.status === "Retired") return [];
    if (t.type !== "Tag Team") return [t.champion, t.interim].filter(Boolean);
    const teams = readJson(STORAGE_KEYS.locker)?.teams || openingTeams();
    const team = teams.find(x => x.name === t.champion);
    return team ? roster.filter(w => team.members.includes(window.RingmasterTalent?.idOf(w) || w.id || "legacy:" + w.name.toLowerCase()))
      .map(w => w.name) : [t.champion].filter(Boolean);
  }

  // Older reports persisted singles titles without division or type.
  function getTitles() {
    const saved = readJson(STORAGE_KEYS.titles, defaultTitles);
    return saved.map((title) => {
      const original = defaultTitles.find((t) => t.id === title.id);
      return {
        division: original?.division || "Main Event",
        type: original?.type || "Singles",
        ...title,
      };
    });
  }

  function getStories() {
    return readJson(STORAGE_KEYS.storylines, defaultStories);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // The revision belongs to this browser slot, never to an exported file.
  // Replacing a career, even with an identical save, invalidates every old tab.
  const REVISION = "ringmaster_slot_revision";
  // Reading storage can be blocked by the browser. Keep the menu usable
  // and surface an explicit save error instead of starting an unsaved game.
  let storage;
  try {
    storage = window.localStorage;
    storage.getItem(REVISION);
  } catch {
    const unavailable = () => { throw new Error("Allow local storage to save a career."); };
    storage = { getItem: () => null, setItem: unavailable, removeItem: unavailable };
  }
  const newId = () => window.crypto?.randomUUID?.() ||
    Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  let revision = storage.getItem(REVISION);
  let pending = null;
  const isCurrent = () => storage.getItem(REVISION) === revision;

  function assertCurrent() {
    if (!isCurrent())
      throw new Error("This career changed in another tab. Reload before continuing.");
  }

  // Synchronous domain operations see their own staged writes. Only the outer
  // transaction touches storage. Undo completed writes in reverse on failure.
  const liveShow = () => readJson(STORAGE_KEYS.broadcast);
  const settlement = Symbol("settle broadcast");

  // A live GM show is a frozen career snapshot. A reload replays the same
  // deterministic results. Only settlement or replacing the slot can write.
  function beginBroadcast(venueTier) {
    if (getCareerMode() === "gm" && !liveShow())
      transaction(() => {
        // A directly-opened report may start from an old edited card. Stamp
        // the authoritative venue on the card atomically with the lock, so
        // reloading the GM broadcast does not change its presentation.
        if (venueTier) {
          const card = getBookingCard();
          if (card.some(segment => segment.venueTier !== venueTier))
            setBookingCard(card.map(segment => ({ ...segment, venueTier })));
        }
        writeJson(STORAGE_KEYS.broadcast, { week: getWeek() });
      });
  }
  function settleBroadcast(change) {
    return transaction(() => {
      if (getCareerMode() === "gm" && liveShow()?.week !== getWeek())
        throw new Error("This career changed or the broadcast has already ended. Resume from the main menu.");
      remove(STORAGE_KEYS.broadcast);
      return change();
    }, false, settlement);
  }
  function transaction(change, replace = false, purpose) {
    if (pending) return change();
    assertCurrent();
    pending = new Map();
    const undo = [];
    try {
      const result = change();
      if (result?.then) throw new Error("A career transaction must be synchronous.");
      const changes = [];
      for (const [key, value] of pending) {
        const before = storage.getItem(key);
        if (value !== before) changes.push({ key, before, value });
      }
      if (!changes.length && !replace) return result;
      if (!replace && purpose !== settlement && storage.getItem(STORAGE_KEYS.broadcast))
        throw new Error("Finish the live GM broadcast before making changes.");
      assertCurrent();
      // Free space before growing other sections, especially during imports.
      const growth = ({ value, before }) => (value?.length || 0) - (before?.length || 0);
      changes.sort((a, b) => growth(a) - growth(b));
      for (const { key, before, value } of changes) {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
        undo.push({ key, before });
      }
      const next = newId();
      storage.setItem(REVISION, next);
      revision = next;
      return result;
    } catch (error) {
      for (const { key, before } of undo.reverse()) {
        if (before === null) storage.removeItem(key);
        else storage.setItem(key, before);
      }
      throw error;
    } finally {
      pending = null;
    }
  }

  function stage(key, value) {
    if (pending) pending.set(key, value);
    else transaction(() => { pending.set(key, value); });
  }

  // Catch stale page actions before the editor changes its local view. The
  // transaction guard still applies to deferred actions and programmatic calls.
  window.addEventListener?.("click", (event) => {
    if (isCurrent() || !event.target.closest("button, input, select, textarea")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (window.confirm("The career changed in another tab. Reload the latest career?"))
      window.location.replace("campaign_dashboard.html");
  }, true);

  function readJson(key, fallback = null) {
    try {
      const raw = pending?.has(key) ? pending.get(key) : storage.getItem(key);
      if (raw === null || raw === undefined || raw === "")
        return clone(fallback);
      return JSON.parse(raw);
    } catch (error) {
      console.warn(`[RingmasterState] Failed to read ${key}`, error);
      return clone(fallback);
    }
  }

  function writeJson(key, value) {
    stage(key, JSON.stringify(value));
    return value;
  }

  function remove(key) {
    stage(key, null);
  }

  function clamp(value, min = 0, max = 100) {
    const number = Number(value);
    if (Number.isNaN(number)) return min;
    return Math.max(min, Math.min(max, Math.round(number)));
  }

  function getWeek() {
    const week = Number(readJson(STORAGE_KEYS.week, 1));
    return Number.isFinite(week) ? Math.max(1, Math.floor(week)) : 1;
  }

  function setWeek(week) {
    const safeWeek = Number.isFinite(Number(week))
      ? Math.max(1, Math.floor(Number(week)))
      : 1;
    transaction(() => {
      writeJson(STORAGE_KEYS.week, safeWeek);
      setCampaignState({ week: safeWeek });
    });
    return safeWeek;
  }

  function advanceWeek() {
    return setWeek(getWeek() + 1);
  }

  function getBrandProfile() {
    return readJson(STORAGE_KEYS.brandProfile, null);
  }

  // The ruleset is part of a career's identity, not its branding. Saves made
  // before modes existed have no mode and play as Booker (Promoter).
  const CAREER_MODES = Object.freeze(["booker", "gm"]);

  function careerModeOf(profile) {
    return profile && profile.mode === "gm" ? "gm" : "booker";
  }

  function getCareerMode() {
    return careerModeOf(getBrandProfile());
  }

  // Rival roster assignments, future rival events and AI results use the
  // founding name as the stable territory seed, not the editable brand name.
  // A version 1 save with no seed continues from the brand it currently has.
  function getTerritorySeed() {
    const profile = getBrandProfile();
    return profile?.territory_seed || profile?.brand_name || "promotion";
  }

  // What a career that took over a ready-made company (world-shows.js) opened
  // with: its colours, its four shows of a season, the names on its first card
  // and its rivals. All of it is written into the save when the career starts,
  // so a later change to the ready-made companies never moves a career. Your
  // own promotion, and every career from before this, has none.
  const HOUSE_SHOWS = Object.freeze(["weekly", "first", "second", "finale"]);
  function houseProblem(house) {
    const text = (s) => typeof s === "string" && s.trim() !== "" && s.length <= 80,
      record = (v) => v && typeof v === "object" && !Array.isArray(v),
      list = (v, most, check) => Array.isArray(v) && v.length > 0 && v.length <= most && v.every(check);
    if (!record(house) || !text(house.country)) return "The save has an unknown ready-made company.";
    const pair = (v) => list(v, 2, (c) => /^#[0-9a-f]{6}$/i.test(c)) && v.length === 2;
    if (!pair(house.colours))
      return "The company's colours in the save are not valid.";
    if (!record(house.shows) || !HOUSE_SHOWS.every((kind) => text(house.shows[kind]?.name) && record(house.shows[kind].arena)))
      return "The company's shows in the save are not valid.";
    if (!HOUSE_SHOWS.every((kind) => house.shows[kind].colours === undefined || pair(house.shows[kind].colours)))
      return "The colours of the company's shows in the save are not valid.";
    if (!list(house.regulars, 5, text) || house.regulars.length !== 5) return "The company's first card in the save is not valid.";
    if (house.equipment !== undefined &&
        !(Array.isArray(house.equipment) && house.equipment.every((id) => typeof id === "string" && Object.hasOwn(PRODUCTION_MODULES, id))))
      return "The company's equipment in the save is not valid.";
    const rivals = house.rivals,
      signed = Array.isArray(rivals) ? rivals.flatMap((r) => (Array.isArray(r?.roster) ? r.roster : [])) : [];
    if (!list(rivals, 8, (r) => text(r?.name) && list(r.roster, 60, (id) => /^RM\d{3,4}$/.test(id))) ||
        new Set(rivals.map((r) => r.name)).size !== rivals.length || new Set(signed).size !== signed.length)
      return "The rival companies in the save are not valid.";
    return "";
  }
  function getHouse() {
    return getBrandProfile()?.house || null;
  }
  // The colours a show goes out in: the Studio design chosen for it, or else
  // the ready-made company's own two. A special event of the company's has two
  // more, for as long as it keeps its `name`.
  function showLook(design, name) {
    const house = getHouse();
    const promotion = getBrandProfile()?.brand_name;
    if (!house) return promotion ? { ...design, promotion } : design || undefined;
    // A design from the Studio changes the colours. The lettering, the pattern and
    // the logo stay the company's own.
    const event = Object.values(house.shows).find((show) => show.name === String(name ?? "").trim());
    const [colour, second] = event?.colours ?? house.colours;
    return { ...(design || { colour, second }), brand: house.country, promotion };
  }

  // Rebranding changes presentation, never the mode or underlying territory.
  // Only startCampaign or a validated import can set a new identity.
  function setBrandProfile(profile) {
    const next = { ...(profile || {}) };
    if (hasCampaign()) {
      next.mode = getCareerMode();
      next.territory_seed = getTerritorySeed();
      // A ready-made company keeps its own shows and rivals through a rebrand.
      const house = getHouse();
      if (house) next.house = house;
      else delete next.house;
    } else next.territory_seed = next.brand_name || "promotion";
    return writeJson(STORAGE_KEYS.brandProfile, next);
  }

  // Every mode a save's own records show it was played in. Only a GM has an
  // owner, and settled shows carry their mode. A save from before both has no
  // evidence either way.
  function recordedModes(keys) {
    const shows = [...(keys[STORAGE_KEYS.showHistory] || []), keys[STORAGE_KEYS.lastShowReport]].filter(Boolean);
    const modes = new Set(shows.map((show) => show.careerMode).filter((mode) => mode != null));
    if (keys[STORAGE_KEYS.owner] || shows.some((show) => show.owner)) modes.add("gm");
    return [...modes];
  }

  // In GM the engine decides results, so a saved card may not carry them.
  function scriptedOutcomeIn(card) {
    return (Array.isArray(card) ? card : []).find(
      (segment) =>
        segment &&
        segment.type === "Match" &&
        (!["", "—"].includes(String(segment.winner ?? "")) ||
          !["", "Competitive result"].includes(String(segment.finish ?? "")) ||
          Boolean(segment.winnerId || segment.winnerIds?.length || segment.winningTeam || segment.winningTeamId) ||
          Boolean(segment.protectLoser)),
    );
  }

  function hasCampaign() {
    const profile = getBrandProfile();
    return Boolean(profile && profile.brand_name);
  }

  function getCampaignState() {
    const profile = getBrandProfile();
    const fallback = clone(DEFAULT_CAMPAIGN_STATE);
    if (profile && Number.isFinite(profile.starting_cash))
      fallback.cash = Number(profile.starting_cash);
    const state = readJson(STORAGE_KEYS.campaignState, fallback) || fallback;
    return {
      ...fallback,
      ...state,
      week: Number(state.week || getWeek() || 1),
    };
  }

  function setCampaignState(state) {
    const current = getCampaignState();
    const next = {
      ...current,
      ...state,
      popularity: clamp(state?.popularity ?? current.popularity),
      fanTrust: clamp(state?.fanTrust ?? current.fanTrust),
      morale: clamp(state?.morale ?? current.morale),
      storyClarity: clamp(state?.storyClarity ?? current.storyClarity),
      // Cash may go below zero: that is the overdraft (see finance.js).
      cash: Math.round(Number(state?.cash ?? current.cash ?? 0)),
      week: Math.max(1, Number(state?.week ?? current.week ?? 1)),
    };
    return writeJson(STORAGE_KEYS.campaignState, next);
  }

  function applyFallout(fallout) {
    const current = getCampaignState();
    const safeFallout = fallout || {};
    const next = {
      ...current,
      popularity: clamp(
        current.popularity + Number(safeFallout.popularity || 0),
      ),
      fanTrust: clamp(current.fanTrust + Number(safeFallout.fanTrust || 0)),
      morale: clamp(current.morale + Number(safeFallout.morale || 0)),
      storyClarity: clamp(
        current.storyClarity + Number(safeFallout.storyClarity || 0),
      ),
      cash: Math.round(current.cash + Number(safeFallout.cash || 0)),
    };
    setCampaignState(next);
    setLastFallout(safeFallout);
    return next;
  }

  function getBookingCard() {
    const card = readJson(STORAGE_KEYS.bookingCard, []);
    return Array.isArray(card) ? card : [];
  }

  function setBookingCard(card) {
    return writeJson(STORAGE_KEYS.bookingCard, Array.isArray(card) ? card : []);
  }

  function clearBookingCard() {
    remove(STORAGE_KEYS.bookingCard);
  }

  function getRoster() {
    const roster = readJson(STORAGE_KEYS.rosterState, null);
    return Array.isArray(roster)
      ? roster
      : clone(DEFAULT_ROSTER);
  }

  function setRoster(roster) {
    return writeJson(
      STORAGE_KEYS.rosterState,
      Array.isArray(roster) ? roster : clone(DEFAULT_ROSTER),
    );
  }

  function resetRoster() {
    return setRoster(clone(DEFAULT_ROSTER));
  }

  function getShowHistory() {
    const history = readJson(STORAGE_KEYS.showHistory, []);
    return Array.isArray(history) ? history : [];
  }

  const SHOW_ARCHIVE_LIMIT = 100;

  // A show is settled once per week. Once the replay window fills, the most
  // recent completed week identifies the lifetime count, not the archive size.
  // Short old archives may lack earlier history: count only what is available.
  function getLifetimeShowCount() {
    const history = getShowHistory();
    if (history.length < SHOW_ARCHIVE_LIMIT) return history.length;
    return Math.max(history.length, ...history.map((show) =>
      Number.isSafeInteger(show.week) && show.week > 0 ? show.week : 0));
  }

  function addShowHistoryEntry(entry) {
    const history = getShowHistory();
    const nextEntry = {
      id: entry?.id || `show-${Date.now()}`,
      createdAt: entry?.createdAt || new Date().toISOString(),
      week: Number(entry?.week || getWeek()),
      showName: entry?.showName || "Untitled Show",
      overall: Number(entry?.overall || 0),
      crowdMood: entry?.crowdMood || "Unknown",
      notes: Array.isArray(entry?.notes) ? entry.notes : [],
    };
    history.unshift({ ...entry, ...nextEntry });
    const trimmed = history.slice(0, SHOW_ARCHIVE_LIMIT);
    writeJson(STORAGE_KEYS.showHistory, trimmed);
    return trimmed;
  }

  function getLastShowReport() {
    return readJson(STORAGE_KEYS.lastShowReport, null);
  }

  function setLastShowReport(report) {
    return writeJson(STORAGE_KEYS.lastShowReport, report || {});
  }

  function getLastFallout() {
    return readJson(STORAGE_KEYS.lastFallout, null);
  }

  function setLastFallout(fallout) {
    return writeJson(STORAGE_KEYS.lastFallout, fallout || {});
  }

  function getLastRosterChanges() {
    const changes = readJson(STORAGE_KEYS.lastRosterChanges, []);
    return Array.isArray(changes) ? changes : [];
  }

  function setLastRosterChanges(changes) {
    return writeJson(
      STORAGE_KEYS.lastRosterChanges,
      Array.isArray(changes) ? changes : [],
    );
  }

  function getStaffSetup() {
    return {
      broadcastTeam: readJson(STORAGE_KEYS.broadcastTeam, null),
      refereeAssignment: readJson(STORAGE_KEYS.refereeAssignment, null),
      productionSetup: readJson(STORAGE_KEYS.productionSetup, null),
    };
  }

  function getPreShowIntel() {
    return readJson(STORAGE_KEYS.preShowIntel, null);
  }

  function setPreShowIntel(intel) {
    return writeJson(STORAGE_KEYS.preShowIntel, intel || {});
  }

  function clearPreShowIntel() {
    remove(STORAGE_KEYS.preShowIntel);
  }

  function exportPrototypeSave() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      keys: {},
    };
    Object.values(STORAGE_KEYS).forEach((key) => {
      payload.keys[key] = readJson(key, null);
    });
    return payload;
  }

  // Uploaded pixels are stored once per career, never copied to each card.
  const studioLimit = 1500000;
  const customId = (id) => typeof id === "string" && /^CAW-[0-9a-f]{24}$/.test(id);
  const studio = () => readJson(STORAGE_KEYS.studio) || { shows: [], wrestlers: [], assignments: {} };
  // Entrance music the player has chosen, by wrestler ID. Anyone not listed comes
  // out to one that suits their style. An unknown theme is ignored when played.
  const validThemes = (themes) =>
    themes && typeof themes === "object" && !Array.isArray(themes) &&
    Object.entries(themes).every(([uid, theme]) =>
      uid.length < 80 && !Object.hasOwn(Object.prototype, uid) &&
      typeof theme === "string" && /^[a-z]{2,16}-[a-z]{2,16}$/.test(theme));
  function setTheme(uid, theme) {
    return transaction(() => {
      const { [uid]: _, ...themes } = studio().themes || {};
      if (theme) themes[uid] = theme;
      writeJson(STORAGE_KEYS.studio, validateStudio({ ...studio(), themes }));
    });
  }
  // Only these bundled photo sets may be attached to a created identity.
  const studioPhotos = Object.freeze(["tempest", "rush", "summit", "frost"]);
  const studioAttire = Object.freeze(["Classic", "Sash", "Fringe"]);
  // How the ring model is dressed. Designs from before these were choices have
  // none of the three fields, and keep the singlet and hair they were signed with.
  const studioWear = Object.freeze({
    male: Object.freeze(["Singlet", "Trunks", "Tights", "Shorts", "Top and tights"]),
    female: Object.freeze(["Singlet", "Top and tights"]),
  });
  const studioBeards = Object.freeze(["None", "Stubble", "Full"]);
  // The gear's second colour is laid on in one of these prints, and a name or a
  // logo goes on top in one of the lettering styles. Each is saved by its key.
  // Designs from before these were choices have none, and nothing on their gear.
  const studioPrints = Object.freeze({
    "": "Panels", halves: "Two halves", split: "Quarters", fade: "Colour fade", flames: "Flames",
    tiger: "Tiger stripes", splatter: "Paint splatter", sash: "Broad sash", hoops: "Hoops", diamonds: "Diamonds",
    shards: "Broken glass", tears: "Claw marks", waves: "Waves", stars: "Stars",
  });
  const studioLogos = Object.freeze({
    bolt: "Lightning bolt", crown: "Crown", wings: "Wings", claws: "Claws", flame: "Flame", skull: "Skull",
    wolf: "Wolf", eagle: "Eagle", spade: "Spade", heart: "Locked heart", anchor: "Anchor", blades: "Crossed blades",
    sun: "Sun", moon: "Moon", star: "Star", stars: "Three stars", target: "Target", mountain: "Mountain",
    wave: "Wave", serpent: "Serpent", spider: "Spider", hammer: "Hammer", fist: "Fist", diamond: "Diamond",
    rose: "Rose", phoenix: "Phoenix", mask: "Mask", eye: "Eye", tower: "Tower", hourglass: "Hourglass",
    chain: "Chain", raven: "Raven", shark: "Shark fin", gem: "Bright star", horseshoe: "Horseshoe", crest: "Shield",
  });
  const studioLettering = Object.freeze(["Name", "Initials", "Logo", "Plain"]);
  const studioLetters = Object.freeze({
    US: "Square", CA: "Tall", MX: "Comic", BR: "Rounded", AR: "Wide", GB: "Slab", DE: "Army stencil", FR: "Poster",
    ES: "Slanted", IT: "Heavy", JP: "Racing", KR: "Neon", CN: "Angular", IN: "Broad", AU: "Cut stencil", NZ: "Narrow",
    ZA: "Power", EG: "Grand", NG: "Chunky", LGW: "Crate", DEW: "Brush", RYW: "Marker", OBW: "Western",
  });
  // The faces and haircuts of the ring model, named as in ringside-face.mjs.
  // Designs signed before these were choices keep the ones their ID gives them.
  const studioFaces = Object.freeze({
    male: Object.freeze(["Slab", "Hawk", "Anvil", "Ace", "Titan", "Flash", "Veteran", "Boulder", "Matador", "Rhino"]),
    female: Object.freeze(["Valkyrie", "Siren", "Lotus", "Queen", "Fury", "Comet", "Matron", "Panther"]),
  });
  const studioCuts = Object.freeze({
    Crest: Object.freeze(["Tousled", "Curls", "Tight coils", "Locs", "Slicked back", "Pixie", "Fringe"]),
    Crop: Object.freeze(["Combed", "Tousled", "Tight coils", "Slicked back", "Pixie", "Bob"]),
    Long: Object.freeze(["Waves", "Shag", "Ringlets", "Braids", "Ponytail", "Straight"]),
    Shaved: Object.freeze(["Buzz cut", "Bald"]),
    Mask: Object.freeze([]),
  });
  const studioStyles = Object.freeze([
    "High flyer",
    "Luchador",
    "Powerhouse",
    "Submission expert",
    "Technician",
    "Striker",
    "Brawler",
    "Showboat",
    "Tag specialist",
    "All-rounder",
  ]);
  const studioName = (text, talent = false) =>
    typeof text === "string" &&
    text.trim() === text &&
    text.length >= 2 &&
    text.length <= (talent ? 32 : 42) &&
    !/[<>\x00-\x1f]/.test(text) &&
    (!talent || !/(?:[,&]|\b(?:vs|versus|and)\b|^vacant$)/i.test(text));
  const designImage = (src) =>
    typeof src === "string" &&
    src.length <= 145000 &&
    /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(src);
  function validateStudio(data) {
    if (JSON.stringify(data).length > studioLimit)
      throw Error("Creation storage is full. Try a smaller image or use the built-in art.");
    const colour = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
    const listed = (list, key) => typeof key === "string" && Object.hasOwn(list, key);
    const unique = (list) => Array.isArray(list) && new Set(list.map((x) => x?.id)).size === list.length;
    const photos = new Set();
    function available(key) {
      if (key === undefined) return true; // Uploaded or generated headshot, including older saves.
      if (!studioPhotos.includes(key) || photos.has(key)) return false;
      photos.add(key);
      return true;
    }
    if (
      !unique(data.wrestlers) ||
      !unique(data.shows) ||
      (data.themes !== undefined && !validThemes(data.themes)) ||
      data.wrestlers.some(
        (w) =>
          !w ||
          !customId(w.id) ||
          !studioName(w.name, true) ||
          !studioStyles.includes(w.style) ||
          !designImage(w.image) ||
          !available(w.photo) ||
          !colour(w.gear) ||
          (w.attire !== undefined && !studioAttire.includes(w.attire)) ||
          (w.accent !== undefined && !colour(w.accent)) ||
          (w.second !== undefined && !colour(w.second)) ||
          (w.print !== undefined && !listed(studioPrints, w.print)) ||
          (w.badge !== undefined && !listed(studioLogos, w.badge)) ||
          (w.lettering !== undefined && !studioLettering.includes(w.lettering)) ||
          (w.letters !== undefined && !listed(studioLetters, w.letters)) ||
          (w.wear !== undefined && !studioWear[w.frame === "female" ? "female" : "male"].includes(w.wear)) ||
          (w.beard !== undefined && !studioBeards.includes(w.beard)) ||
          (w.beard !== undefined && w.beard !== "None" && w.frame === "female") ||
          (w.hairColour !== undefined && !colour(w.hairColour)) ||
          !colour(w.skin) ||
          !["Mask", "Crest", "Long", "Shaved", "Crop"].includes(w.hair) ||
          (w.head !== undefined && !studioFaces[w.frame === "female" ? "female" : "male"].includes(w.head)) ||
          (w.cut !== undefined && !studioCuts[w.hair].includes(w.cut)) ||
          (w.frame !== undefined && !["male", "female"].includes(w.frame)) ||
          !["Lean", "Athletic", "Heavy"].includes(w.build) ||
          !["Professional", "Ambitious", "Loyal", "Arrogant"].includes(w.personality) ||
          !["Face", "Heel", "Tweener"].includes(w.alignment) ||
          ![35, 50, 65].includes(w.rating),
      ) ||
      data.shows.some(
        (s) =>
          !s ||
          typeof s.id !== "string" ||
          !/^SHOW-[0-9a-f]{24}$/.test(s.id) ||
          !studioName(s.name) ||
          !colour(s.colour) ||
          !(
            designImage(s.image) ||
            ["arena", "stadium", "hall", "fieldhouse", "theatre", "school"].includes(s.image)
          ),
      ) ||
      !data.assignments ||
      typeof data.assignments !== "object" ||
      Array.isArray(data.assignments) ||
      Object.entries(data.assignments).some(
        ([slot, id]) =>
          !/^(weekly|special|week-[1-9]\d*)$/.test(slot) || !data.shows.some((s) => s.id === id),
      )
    )
      throw Error("Invalid Creation Studio design or image.");
    return data;
  }
  function scheduledShow(date) {
    const { shows, assignments } = studio();
    const id = assignments["week-" + date.week] || assignments[date.special ? "special" : "weekly"];
    return shows.find((show) => show.id === id);
  }
  const showArtwork = (show) =>
    designImage(show.image) ? show.image : "../assets/world/arenas/" + show.image + ".webp";

  // Import can run on the main menu without inbox.js. Validate the keys used
  // by the booking board and settlement before replacing a working career.
  // The promotion's own stages (stage-designs.js). Only the shape is checked
  // here; stage-build.mjs checks what each piece is before it is drawn.
  const stagePicture = (art) => typeof art === "string" && art.length <= 40000 &&
    /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(art);
  function stageDesignProblem(build) {
    if (!build || typeof build !== "object" || build.version !== 1 || !Array.isArray(build.pieces) ||
        !Number.isFinite(build.wide) || !Number.isFinite(build.high))
      return "That isn't a stage design.";
    if (typeof build.name !== "string" || !build.name.trim() || build.name.length > 40)
      return "Give the stage a name of up to 40 letters.";
    if (!build.pieces.length) return "There is nothing on this stage yet.";
    if (build.pieces.length > 160) return "A stage can have up to 160 pieces.";
    const sound = (piece) => piece && typeof piece === "object" && typeof piece.kind === "string" &&
      Array.isArray(piece.at) && piece.at.length === 3 && piece.at.every(Number.isFinite);
    return build.pieces.every(sound) && JSON.stringify(build).length <= 60000
      ? "" : "Something on this stage can't be read.";
  }
  function validateStageDesigns(data) {
    const record = (v) => v && typeof v === "object" && !Array.isArray(v);
    const named = (id) => /^own-[0-9a-f]{16}$/.test(id);
    if (data.version !== 1 || !record(data.designs) || !Array.isArray(data.mine) || data.mine.length > 12 ||
        new Set(data.mine).size !== data.mine.length ||
        data.mine.some((id) => typeof id !== "string" || !Object.hasOwn(data.designs, id)) ||
        Object.entries(data.designs).some(([id, build]) => !named(id) || stageDesignProblem(build)) ||
        (data.art != null && (!record(data.art) ||
          Object.entries(data.art).some(([id, art]) => !named(id) || !stagePicture(art)))))
      throw new Error("Invalid stage designs in save.");
  }

  function validateInbox(inbox, mode) {
    const promises = {
      plan: "profit", dates: "appearance", title: "title",
      streak: mode === "gm" ? "match" : "win",
      rest: "rest", rematch: "rematch", spotlight: "spotlight",
    };
    const text = (s) => typeof s === "string" && !!s.trim();
    const week = (n) => Number.isSafeInteger(n) && n > 0;
    const datedNotes = (rows) => rows == null || (Array.isArray(rows) &&
      rows.every(row => week(row?.week) && typeof row.text === "string"));
    if (!Array.isArray(inbox.messages)) throw Error("Invalid backstage inbox in save.");
    for (const m of inbox.messages) {
      // Older messages used names as keys. A slug collision or the wrestler
      // having left the company does not invalidate that historical record.
      if (!text(m?.id) || !week(m.week) || !text(m.type) || !Object.hasOwn(promises, m.type) ||
          !["open", "answered", "ignored"].includes(m.status) ||
          ["from", "subject", "body", "about"].some(k => m[k] != null && typeof m[k] !== "string") ||
          (m.type !== "plan" && !text(m.about)) || (m.uid != null && !text(m.uid)) ||
          (["rest", "spotlight", "rematch"].includes(m.type) && !text(m.uid)) ||
          (m.type === "rematch" && (!text(m.opponentId) || m.opponentId === m.uid || !text(m.opponentName))) ||
          (m.type === "title" && (!text(m.belt) || !text(m.title))) ||
          !datedNotes(m.evidence) || !datedNotes(m.record))
        throw Error("Invalid backstage inbox message in save.");
      if (m.decision != null && (m.status !== "answered" || !week(m.decision.week) ||
          !text(m.decision.optionId) || !text(m.decision.label)))
        throw Error("Invalid backstage inbox reply in save.");
      const c = m.commitment;
      if (c != null && (m.status !== "answered" || c.kind !== promises[m.type] ||
          !week(c.byWeek) || !["pending", "kept", "broken"].includes(c.status) ||
          (c.status === "pending" ? c.resolvedWeek != null : !week(c.resolvedWeek))))
        throw Error("Invalid backstage inbox promise in save.");
    }
  }

  function validateSave(payload) {
    if (
      !payload ||
      payload.version !== 1 ||
      !payload.keys ||
      typeof payload.keys !== "object" ||
      Array.isArray(payload.keys)
    ) {
      throw new Error("This is not a supported Ringmaster save (version 1).");
    }
    const keys = payload.keys;
    const profile = keys[STORAGE_KEYS.brandProfile];
    if (
      !profile ||
      typeof profile.brand_name !== "string" ||
      !profile.brand_name.trim()
    )
      throw new Error("The save is missing a promotion name.");
    if (profile.territory_seed != null &&
        (typeof profile.territory_seed !== "string" || !profile.territory_seed.trim()))
      throw new Error("Invalid territory seed in save.");
    if (profile.mode != null && !CAREER_MODES.includes(profile.mode))
      throw new Error("Unknown career mode in save: " + profile.mode);
    if (profile.house != null && houseProblem(profile.house)) throw new Error(houseProblem(profile.house));
    if (careerModeOf(profile) === "gm") {
      const scripted = scriptedOutcomeIn(keys[STORAGE_KEYS.bookingCard]);
      if (scripted)
        throw new Error(
          "This General Manager save has a scripted result on its booking card (" +
            String(scripted.name || "unnamed match") +
            "). GM results are decided in the ring, so the save was not imported.",
        );
    }
    for (const key of Object.values(STORAGE_KEYS)) {
      const value = keys[key];
      if (value == null) continue;
      if (key === STORAGE_KEYS.week) {
        if (!Number.isInteger(value) || value < 1)
          throw new Error("Invalid campaign week.");
      } else if (key === STORAGE_KEYS.selectedBrand) {
        if (typeof value !== "string")
          throw new Error("Invalid selected brand.");
      } else if (
        [
          STORAGE_KEYS.bookingCard,
          STORAGE_KEYS.rosterState,
          STORAGE_KEYS.showHistory,
          STORAGE_KEYS.lastRosterChanges,
          STORAGE_KEYS.titles,
          STORAGE_KEYS.storylines,
        ].includes(key)
      ) {
        if (
          !Array.isArray(value) ||
          value.some(
            (item) => !item || typeof item !== "object" || Array.isArray(item),
          )
        )
          throw new Error("Invalid list in save: " + key);
      } else if (typeof value !== "object" || Array.isArray(value))
        throw new Error("Invalid save section: " + key);
    }
    const mode = careerModeOf(profile);
    const modeNames = { booker: "Promoter", gm: "General Manager" };
    for (const played of recordedModes(keys)) {
      if (!CAREER_MODES.includes(played)) throw new Error("Unknown career mode in save: " + played);
      if (played !== mode)
        throw new Error(
          "This save is marked as a " + modeNames[mode] + " save, but its records are from a " + modeNames[played] +
            " career. A career keeps the mode it started in, so the save was not imported.",
        );
    }
    const campaign = keys[STORAGE_KEYS.campaignState];
    if (campaign)
      for (const field of [
        "cash",
        "week",
        "popularity",
        "fanTrust",
        "morale",
        "storyClarity",
      ]) {
        // Cash may be negative: that is the overdraft (finance.js).
        if (!Number.isFinite(campaign[field]) || (field !== "cash" && campaign[field] < 0))
          throw new Error("Invalid campaign value: " + field);
      }
    if (campaign && (!Number.isSafeInteger(campaign.week) || campaign.week < 1 ||
        (keys[STORAGE_KEYS.week] != null && keys[STORAGE_KEYS.week] !== campaign.week)))
      throw new Error("The two saved weeks disagree or the campaign week is invalid.");

    const inventory = keys[STORAGE_KEYS.productionInventory];
    if (inventory) {
      const currentWeek = keys[STORAGE_KEYS.week] ?? campaign?.week ?? 1;
      const record = v => v && typeof v === "object" && !Array.isArray(v);
      const validWeek = n => Number.isInteger(n) && n > 0 && n <= currentWeek;
      if (inventory.version !== 1 || !record(inventory.owned) ||
          Object.entries(inventory.owned).some(([id, value]) =>
            !Object.hasOwn(PRODUCTION_MODULES, id) || !record(value) ||
            !validWeek(value.week) || !Number.isSafeInteger(value.cost) || value.cost < 0) ||
          (inventory.plan != null && (!record(inventory.plan) ||
            !validWeek(inventory.plan.week) || !record(inventory.plan.modes) ||
            Object.entries(inventory.plan.modes).some(([id, mode]) =>
              !Object.hasOwn(PRODUCTION_MODULES, id) || !["hire", "owned"].includes(mode) ||
              (mode === "owned" && !Object.hasOwn(inventory.owned, id)) ||
              (mode === "hire" && Object.hasOwn(inventory.owned, id))) ||
            Object.keys(inventory.plan.modes).filter(id => PRODUCTION_MODULES[id].ring).length > 1)))
        throw new Error("Invalid production inventory in save.");
    }
    const live = keys[STORAGE_KEYS.broadcast];
    if (live && (careerModeOf(profile) !== "gm" || live.week !== (campaign?.week ?? keys[STORAGE_KEYS.week] ?? 1)
        || !keys[STORAGE_KEYS.bookingCard]?.length || keys[STORAGE_KEYS.showHistory]?.some((show) => show.week === live.week)))
      throw new Error("The saved broadcast does not match the GM career.");
    const designs = keys[STORAGE_KEYS.studio];
    if (designs) validateStudio(designs);
    if (keys[STORAGE_KEYS.stageDesigns]) validateStageDesigns(keys[STORAGE_KEYS.stageDesigns]);
    const inbox = keys[STORAGE_KEYS.inbox];
    if (inbox) validateInbox(inbox, careerModeOf(profile));
    const locker = keys[STORAGE_KEYS.locker];
    const stringId = (s) => typeof s === "string" && !!s.trim() &&
      !Object.hasOwn(Object.prototype,s) && s !== "prototype";
    const pair = (members) => Array.isArray(members) && members.length === 2 &&
      members.every(stringId) && members[0] !== members[1];
    const count = (n) => Number.isSafeInteger(n) && n >= 0;
    const mapOf = (obj, check) => obj && typeof obj === "object" && !Array.isArray(obj) &&
      Object.entries(obj).every(([key,value]) => stringId(key) && check(value));
    if (locker && (locker.version !== 1 || !Array.isArray(locker.history) ||
        !Array.isArray(locker.teams) || !Array.isArray(locker.news) ||
        !count(locker.lastWeek) || locker.lastWeek >= (keys[STORAGE_KEYS.week] ?? campaign?.week ?? 1) ||
        locker.teams.some((team) => !stringId(team?.id) || !stringId(team.name) || !pair(team.members)) ||
        new Set(locker.teams.map(t=>t.id)).size !== locker.teams.length ||
        locker.news.some(n=>!count(n?.week) || typeof n.text !== "string") ||
        locker.history.some(r=>!count(r?.week) || !stringId(r.titleId)) ||
        !mapOf(locker.records, r => count(r?.wins) && count(r.losses) && count(r.draws) && count(r.streak) &&
          mapOf(r.shots,shot=>count(shot?.matches) && count(shot.latest))) ||
        !mapOf(locker.rights, c => stringId(c?.uid) && stringId(c.reason) && count(c.week)) ||
        !mapOf(locker.brackets, pair) || !mapOf(locker.relations, Number.isFinite) ||
        !mapOf(locker.skips,count) || !mapOf(locker.meetings,count)))
      throw new Error("Invalid championship or locker room data.");
    const names = new Set(), ids = new Set();
    for (const w of keys[STORAGE_KEYS.rosterState] || []) {
      const name = typeof w.name === "string" && w.name.trim().toLowerCase();
      const id = w.id || w.castingId;
      if (customId(id) && !designs?.wrestlers.some(x=>x.id===id && x.name===w.name))
        throw Error("Missing custom wrestler design.");
      if (w.id && w.castingId && w.id !== w.castingId)
        throw new Error("A wrestler has conflicting IDs.");
      if (!name || names.has(name) || (id && (!stringId(id) || ids.has(id))))
        throw new Error("A wrestler is missing a name or has a duplicate name or ID.");
      names.add(name);
      if (id) ids.add(id);
      for (const stat of ["popularity", "momentum", "morale", "fatigue", "technique"]) {
        if (w[stat] != null && (!Number.isFinite(w[stat]) || w[stat] < 0 || w[stat] > 100))
          throw new Error("Invalid wrestler stat: " + stat);
      }
      if (w.contract != null && (!Number.isSafeInteger(w.contract.weeksLeft) ||
          w.contract.weeksLeft < 0 || !Number.isFinite(w.contract.wage) || w.contract.wage < 0))
        throw new Error("Invalid wrestler contract.");
    }
    for (const key of [STORAGE_KEYS.titles, STORAGE_KEYS.storylines]) {
      const ids = new Set();
      for (const item of keys[key] || []) {
        if (typeof item.id !== "string" || !item.id.trim() || ids.has(item.id) ||
            ["name", "champion", "interim", "status", "participants"].some((field) =>
              item[field] != null && typeof item[field] !== "string"))
          throw new Error("Invalid championship or storyline in save.");
        ids.add(item.id);
      }
    }
    for (const story of keys[STORAGE_KEYS.storylines] || []) {
      if ((story.participantIds != null && !pair(story.participantIds)) ||
          (story.chapters != null && (!Array.isArray(story.chapters) ||
            story.chapters.some((c) => !count(c?.week) || !c.week || !stringId(c.kind) ||
              typeof c.label !== "string" || typeof c.text !== "string" ||
              !Number.isFinite(c.heatDelta)))))
        throw Error("Invalid rivalry cast or chapter history.");
    }
    for (const segment of keys[STORAGE_KEYS.bookingCard] || []) {
      if (typeof segment.type !== "string" || !segment.type.trim() ||
          (segment.teamIds != null && !pair(segment.teamIds)) ||
          (segment.storyBeat != null && (!stringId(segment.storylineId) ||
            !["challenge", "betrayal", "split", "return", "pursuit", "payoff"].includes(segment.storyBeat))) ||
          (segment.qualifier != null && (!stringId(segment.qualifier.belt) ||
            !["eliminator","semi","final"].includes(segment.qualifier.kind))) ||
          (segment.participants != null && typeof segment.participants !== "string"))
        throw new Error("Invalid booking segment.");
    }
    for (const show of keys[STORAGE_KEYS.showHistory] || []) {
      if (!Number.isSafeInteger(show.week) || show.week < 1 ||
          (show.card != null && (!Array.isArray(show.card) || show.card.some((s) => !s || typeof s.type !== "string"))))
        throw new Error("Invalid completed show.");
    }
    return payload;
  }

  // Replace the whole campaign, so missing sections cannot leak from another save.
  // Restore the previous values if a write fails (for example, storage is full).
  function replaceKeys(keys) {
    transaction(() => {
      for (const key of Object.values(STORAGE_KEYS)) {
        if (keys[key] == null) remove(key);
        else writeJson(key, keys[key]);
      }
    }, true);
  }

  function importPrototypeSave(payload) {
    validateSave(payload);
    const keys = { ...payload.keys };
    const profile = keys[STORAGE_KEYS.brandProfile];
    // Older version 1 saves did not preserve their founding name. Freeze their
    // current seed at import so subsequent rebrands never reroll their world.
    keys[STORAGE_KEYS.brandProfile] = {
      ...profile, territory_seed: profile.territory_seed || profile.brand_name,
    };
    const campaign = keys[STORAGE_KEYS.campaignState];
    const week = keys[STORAGE_KEYS.week] ?? campaign?.week ?? 1;
    keys[STORAGE_KEYS.week] = week;
    if (campaign) keys[STORAGE_KEYS.campaignState] = { ...campaign, week };
    replaceKeys(keys);
    return true;
  }

  // `opening` is what a ready-made company brings with it (career() in
  // world-shows.js). Without it a career starts with the founders.
  function startCampaign(profile, opening = null) {
    if (!profile || !String(profile.brand_name || "").trim())
      throw new Error("Give your promotion a name.");
    const cash = Number(profile.starting_cash ?? DEFAULT_CAMPAIGN_STATE.cash);
    if (!Number.isFinite(cash) || cash < 0)
      throw new Error("Starting cash must be a positive number or zero.");
    if (opening && houseProblem(opening.house)) throw new Error(houseProblem(opening.house));
    const { house: _, ...rest } = profile;
    replaceKeys({
      ...(opening && {
        [STORAGE_KEYS.rosterState]: clone(opening.roster),
        [STORAGE_KEYS.titles]: clone(opening.titles),
        [STORAGE_KEYS.storylines]: clone(opening.stories),
        [STORAGE_KEYS.locker]: { ...lockerRoom(), teams: clone(opening.teams) },
        // What the company owned before you came. Nothing was paid for it.
        ...(opening.house.equipment?.length && {
          [STORAGE_KEYS.productionInventory]: { version: 1, plan: null,
            owned: Object.fromEntries(opening.house.equipment.map((id) => [id, { week: 1, cost: 0 }])) },
        }),
      }),
      [STORAGE_KEYS.brandProfile]: {
        ...rest,
        ...(opening && { house: clone(opening.house) }),
        mode: careerModeOf(profile),
        brand_name: profile.brand_name.trim(),
        territory_seed: profile.brand_name.trim(),
        starting_cash: cash,
      },
      [STORAGE_KEYS.campaignState]: { ...DEFAULT_CAMPAIGN_STATE, cash },
      // Capture the bank before any initial booking deposit, signing or
      // production purchase, even if the player never opens the dashboard.
      [STORAGE_KEYS.seasons]: { financeOpening: { season: 1, week: 1, cash, borrowedTotal: 0 }, reviews: [] },
      [STORAGE_KEYS.week]: 1,
    });
    return getCampaignState();
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (ch) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[ch],
    );
  }

  window.RingmasterState = Object.freeze({
    transaction,
    liveShow,
    beginBroadcast,
    settleBroadcast,
    isCurrent,
    getRevision: () => storage.getItem(REVISION),
    getTitles,
    getStories,
    openingTeams,
    lockerRoom,
    defaultTitles: clone(defaultTitles),
    defaultStories: clone(defaultStories),
    getHouse,
    showLook,
    holders,
    startCampaign,
    validateSave,
    stageDesignProblem,
    stagePicture,
    studio, setTheme, validateStudio, studioLimit, customId, studioName, studioPhotos, studioStyles, studioAttire, studioWear, studioBeards, studioPrints, studioLogos, studioLettering, studioLetters, studioFaces, studioCuts, scheduledShow, showArtwork,
    escapeHtml,
    STORAGE_KEYS,
    PRODUCTION_MODULES,
    DEFAULT_CAMPAIGN_STATE,
    DEFAULT_ROSTER: clone(DEFAULT_ROSTER),
    readJson,
    writeJson,
    remove,
    clamp,
    getWeek,
    setWeek,
    advanceWeek,
    getBrandProfile,
    setBrandProfile,
    getCareerMode,
    getTerritorySeed,
    hasCampaign,
    getCampaignState,
    setCampaignState,
    applyFallout,
    getBookingCard,
    setBookingCard,
    clearBookingCard,
    getRoster,
    setRoster,
    resetRoster,
    getShowHistory,
    getLifetimeShowCount,
    addShowHistoryEntry,
    getLastShowReport,
    setLastShowReport,
    getLastFallout,
    setLastFallout,
    getLastRosterChanges,
    setLastRosterChanges,
    getStaffSetup,
    getPreShowIntel,
    setPreShowIntel,
    clearPreShowIntel,
    exportPrototypeSave,
    importPrototypeSave,
  });

  // Resume the ongoing broadcast even on Back or a bookmarked editor.
  function resumeLive() {
    if (!liveShow() || !window.location) return;
    const page = window.location.pathname.split("/").pop();
    if (!["main_menu.html", "post_show_report_v2.html", "brand_creator.html", "select_brand.html", "intro_screen.html"].includes(page))
      window.location.replace("post_show_report_v2.html");
  }
  resumeLive();
  window.addEventListener?.("pageshow", (event) => { if (event.persisted) resumeLive(); });
})();
