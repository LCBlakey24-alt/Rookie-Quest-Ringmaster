/*
  Recorded sound for watching a show: an entrance theme for each wrestler and
  the crowd, bell, falls and fireworks. sound.js decides whether anything is
  heard and makes its own version of every cue, which plays when a recording is
  missing or still on its way.

  Every file is CC0. docs/AUDIO_CREDITS.md names the maker and page of each.
*/
(function () {
  const home = "../assets/audio/";
  // `seconds` is where a theme goes back to its start.
  const THEMES = Object.freeze(
    [
      ["metal-anvil", "Heavy metal · Anvil", 30.321],
      ["metal-hammer", "Fast metal · Hammer", 27.428],
      ["rock-grinder", "Grunge rock · Grinder", 27.687],
      ["blues-highway", "Blues rock · Highway", 32.007],
      ["punk-rocket", "Punk · Rocket", 31.997],
      ["punk-alley", "Punk · Alley", 32.047],
      ["trap-prowl", "Trap · Prowl", 28.805],
      ["hiphop-concrete", "Hip-hop · Concrete", 28.805],
      ["synth-neon", "Synth · Neon", 27.428],
      ["electro-overdrive", "Electronic · Overdrive", 27.428],
      ["dark-titan", "Dark orchestra · Titan", 31.479],
      ["dark-throne", "Dark drama · Throne", 29.563],
      ["dark-choir", "Dark choir · Vigil", 28.296],
      ["hero-champion", "Heroic · Champion", 27.428],
      ["hero-vista", "Heroic orchestra · Vista", 30.66],
      ["funk-strut", "Funk · Strut", 29.094],
      ["funk-brass", "Brass funk · Swagger", 30.64],
      ["disco-glitter", "Disco · Glitter", 29.543],
      ["latin-plaza", "Latin · Plaza", 28.964],
      ["latin-flamenco", "Latin · Flamenco", 29.543],
      ["country-wagon", "Country · Wagon", 31.997],
      ["drums-tribal", "Drums · Thunder", 27.428],
      ["eastern-dojo", "Chiptune · Dojo", 27.428],
      ["march-parade", "March · Parade", 29.214],
      ["march-toy", "March · Clockwork", 27.996],
      ["spooky-parade", "Spooky · Parade", 27.428],
      ["gothic-mansion", "Gothic beat · Mansion", 30.97],
    ].map(([id, name, seconds]) => Object.freeze({ id, name, seconds })),
  );
  const themeIds = THEMES.map((t) => t.id);
  // What each way of wrestling tends to come out to. The first match counts.
  const STYLES = [
    [/monster/i, "dark-titan dark-choir metal-anvil spooky-parade gothic-mansion dark-throne"],
    [/lucha/i, "latin-plaza latin-flamenco punk-rocket hero-champion drums-tribal"],
    [/fly|rebel/i, "punk-rocket punk-alley electro-overdrive synth-neon hero-champion drums-tribal"],
    [/power|heavy/i, "metal-anvil metal-hammer dark-titan drums-tribal march-parade rock-grinder"],
    [
      /showboat|showbiz|flashy|prospect/i,
      "funk-strut funk-brass disco-glitter synth-neon hiphop-concrete march-toy",
    ],
    [/brawl/i, "rock-grinder blues-highway metal-hammer country-wagon punk-alley hiphop-concrete"],
    [/submission/i, "dark-throne gothic-mansion trap-prowl eastern-dojo dark-choir"],
    [/strik/i, "trap-prowl hiphop-concrete eastern-dojo electro-overdrive drums-tribal"],
    [/techn/i, "hero-vista synth-neon dark-throne march-parade eastern-dojo"],
    [/tag/i, "hero-champion punk-alley funk-brass country-wagon electro-overdrive"],
    [/./, "hero-champion rock-grinder synth-neon hiphop-concrete blues-highway hero-vista country-wagon"],
  ].map(([style, list]) => [style, list.split(" ")]);
  const SHOWS = "hero-vista metal-hammer rock-grinder electro-overdrive hero-champion punk-rocket".split(" ");
  const SPECIALS = "hero-vista dark-titan metal-hammer hero-champion".split(" ");

  // A small, stable number from text, so a wrestler always has the same theme.
  function hash(text) {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return (h ^ (h >>> 15)) >>> 0;
  }
  // The theme picked for them in the locker room, or one that suits how they
  // wrestle. Without a choice they take the next one along if `other` is theirs.
  function themeFor({ uid, name, look } = {}, other) {
    const chosen = uid && window.RingmasterState?.studio?.().themes?.[uid];
    return themeIds.includes(chosen) ? chosen : styleTheme({ uid, name, look }, other);
  }
  function styleTheme({ uid, name, look } = {}, other) {
    const [, list] = STYLES.find(([style]) => style.test(look?.style || "All-rounder"));
    const at = hash(uid || name || "") % list.length;
    return list[at] === other ? list[(at + 1) % list.length] : list[at];
  }
  // One for each side. If both would come out to the same one, the side that
  // enters first uses its next choice.
  function themesFor(teams) {
    const [first, second] = teams.map((team) => team[0]);
    const last = themeFor(second);
    return [themeFor(first, last), last];
  }
  const showTheme = (name, special) => {
    const list = special ? SPECIALS : SHOWS;
    return list[hash(name) % list.length];
  };

  // Whose music is on at this moment: from the start of their entrance until
  // the next one starts or a bell rings, and the winner's after the match.
  function themeAt(sounds, time) {
    let now = null;
    for (const cue of sounds) {
      if (cue.at > time) break;
      if (cue.sound === "stinger" && cue.options?.theme) now = { theme: cue.options.theme, at: cue.at };
      else if (cue.sound === "bell") now = null;
    }
    return now;
  }

  // Recordings ----------------------------------------------------------------

  const small = {
    bed: "crowd-hall-bed",
    cheers: ["cheer-hall-1", "cheer-hall-2", "cheer-hall-3", "applause-medium"],
  };
  const large = { bed: "crowd-arena-bed", cheers: ["crowd-roar-1", "crowd-roar-2", "crowd-roar-3"] };
  const slams = [1, 2, 3, 4, 5].map((n) => "mat-slam-" + n),
    punches = [1, 2, 3].map((n) => "punch-" + n),
    bursts = [1, 2, 3].map((n) => "pyro-burst-" + n);
  const always = [
    "ring-bell-single",
    "ring-bell-triple",
    "boom-deep",
    "whoosh-big",
    ...slams,
    ...punches,
    ...bursts,
  ];
  const files = new Map();
  let crowd = small,
    turn = 0;
  const url = (id) => home + (themeIds.includes(id) ? "themes/" : "sounds/") + id + ".mp3";
  const ready = (id) => files.get(id)?.buffer ?? null;
  function load(id) {
    const known = files.get(id);
    if (known) return known.loading;
    const out = window.RingmasterSound.output();
    if (!out) return Promise.resolve(null);
    const entry = { buffer: null };
    files.set(id, entry);
    entry.loading = fetch(url(id))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(Error(r.status))))
      .then((data) => out.ctx.decodeAudioData(data))
      .then((buffer) => (entry.buffer = buffer))
      // Try again the next time it is wanted.
      .catch(() => (files.delete(id), null));
    return entry.loading;
  }
  // Decoded music is large, so only the themes in use are kept.
  function prepare(sounds, venueTier) {
    if (!window.RingmasterSound.output()) return;
    crowd = ["arena", "stadium"].includes(venueTier) ? large : small;
    const wanted = new Set(sounds.map((cue) => cue.options?.theme).filter(Boolean));
    for (const id of files.keys())
      if (themeIds.includes(id) && !wanted.has(id) && id !== music?.id) files.delete(id);
    for (const id of [...wanted, crowd.bed, ...crowd.cheers, ...always]) load(id);
  }

  // One recording, from `offset` seconds in. It fades in and can be faded out.
  function start(id, { gain = 1, offset = 0, loop = 0, rate = 1, rise = 0.01, last = 0 } = {}) {
    const out = window.RingmasterSound.output(),
      buffer = ready(id);
    if (!out || !buffer || out.ctx.state !== "running") return null;
    const { ctx, master } = out;
    const source = ctx.createBufferSource(),
      level = ctx.createGain(),
      now = ctx.currentTime;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    if (loop) {
      source.loop = true;
      source.loopEnd = Math.min(loop, buffer.duration);
      offset %= source.loopEnd;
    } else if (offset >= buffer.duration) return null;
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(gain, now + rise);
    source.connect(level);
    level.connect(master);
    source.start(now, offset);
    const voice = {
      id,
      stop(fade = 0.08) {
        const t = ctx.currentTime;
        level.gain.cancelScheduledValues(t);
        level.gain.setValueAtTime(level.gain.value, t);
        level.gain.linearRampToValueAtTime(0, t + fade);
        source.stop(t + fade + 0.02);
      },
    };
    if (last) {
      level.gain.setValueAtTime(gain, now + Math.max(rise, last - 1.2));
      level.gain.linearRampToValueAtTime(0, now + last);
      source.stop(now + last + 0.02);
    }
    return voice;
  }

  // The music and the murmur of the crowd follow the match clock. Call this as
  // it runs, and with nothing when it is paused, moved or closed.
  let music = null,
    murmur = null;
  function follow(sounds, time) {
    const cue = sounds ? themeAt(sounds, time) : null;
    if (music && (!cue || music.id !== cue.theme || music.at !== cue.at)) {
      // The next entrance cuts in. A bell or the end lets it die away.
      music.stop(!sounds ? 0.08 : cue ? 0.25 : 0.9);
      music = null;
    }
    if (cue && !music) {
      const { seconds } = THEMES.find((t) => t.id === cue.theme) ?? {};
      const voice = start(cue.theme, {
        gain: 0.8,
        offset: Math.max(0, time - cue.at),
        loop: seconds,
        rise: 0.06,
      });
      if (voice) music = Object.assign(voice, { at: cue.at });
    }
    if (!sounds) {
      murmur?.stop(0.12);
      murmur = null;
    } else murmur ??= start(crowd.bed, { gain: 0.22, loop: 60, offset: time, rise: 0.8 });
  }

  // The recorded version of a cue. True means the made one is not needed.
  let cheer = null;
  const next = (list) => list[turn++ % list.length];
  const effects = {
    // The music itself has already started.
    stinger: ({ theme }) => Boolean(theme && music?.id === theme),
    bell: ({ times = 3 }) => start(times > 1 ? "ring-bell-triple" : "ring-bell-single", { gain: 0.7 }),
    crowd({ heat = 0.5 }) {
      const h = Math.max(0, Math.min(1, Number(heat) || 0));
      // A new cheer takes over from the one before.
      const voice = start(next(crowd.cheers), { gain: 0.18 + 0.72 * h, rise: 0.25, last: 2.2 + 3 * h });
      if (!voice) return null;
      cheer?.stop(0.9);
      return (cheer = voice);
    },
    // The made sound keeps the low end of these.
    slam: () => void start(next(slams), { gain: 0.9 }),
    strike: ({ gain = 1 }) => void start(next(punches), { gain: 0.7 * gain }),
    pyro: () => void start(next(bursts), { gain: 0.75 }),
    firework({ gain = 0.7 }) {
      if (gain > 0.85) start("boom-deep", { gain: 0.4 });
      start(next(bursts), { gain: 0.8 * gain, rate: 0.84 + 0.08 * (turn % 4) });
    },
    whoosh: () => start("whoosh-big", { gain: 0.5 }),
  };
  const play = (cue, options = {}) => Boolean(effects[cue]?.(options));

  window.RingmasterSoundtrack = Object.freeze({
    THEMES,
    themeFor,
    styleTheme,
    themesFor,
    showTheme,
    themeAt,
    prepare,
    follow,
    play,
    load,
    start,
    // What can be heard now, for the tests and the locker room.
    now: () => ({
      music: music?.id ?? null,
      murmur: Boolean(murmur),
      loaded: [...files.keys()].filter(ready),
    }),
  });
})();
