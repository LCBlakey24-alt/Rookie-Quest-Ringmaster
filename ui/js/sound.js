/*
  Ringmaster sound: a ring bell, the crowd, a short entrance theme for each
  wrestler and a thud when a score lands. Every sound here is made in the
  browser with the Web Audio API, so it is there at once. While a show is being
  watched, soundtrack.js plays recordings in place of some of them.

  Sound never changes saved data and nothing waits for it. It is on unless the
  player switches it off in the main menu's settings. Browsers start audio only
  after the player has pressed something on the page, so a sound asked for
  before that is skipped rather than queued.
*/
(function () {
  const VOLUME = 0.35;
  const log = [];
  let context = null,
    master = null;

  function settings() {
    try {
      return JSON.parse(localStorage.getItem("ringmaster_settings") || "{}");
    } catch {
      return {};
    }
  }
  const supported = () => typeof (window.AudioContext || window.webkitAudioContext) === "function";
  const enabled = () => settings().sound !== false && supported();

  function audio() {
    if (!enabled()) return null;
    if (!context) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      context = new Ctx();
      master = context.createGain();
      master.gain.value = VOLUME;
      master.connect(context.destination);
    }
    if (context.state === "suspended") context.resume().catch(() => {});
    return context;
  }

  // The first key, click or touch on a page lets the browser start audio.
  const unlock = () => {
    if (enabled()) audio();
  };
  ["pointerdown", "keydown", "touchstart"].forEach((type) => window.addEventListener(type, unlock, { once: true, capture: true }));

  // A small, stable number from text, so a wrestler always gets the same theme.
  function hash(text) {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  }

  function tone(ctx, { type = "sine", freq, start, length, gain = 0.3, attack = 0.005, to = null, filter = null }) {
    const osc = ctx.createOscillator(),
      amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + length);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
    let out = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = filter;
      osc.connect(f);
      out = f;
    }
    out.connect(amp);
    amp.connect(master);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  let noiseBuffer = null;
  function noise(ctx, { start, length, gain, low = 400, high = 2400, swell = 0.4 }) {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(),
      band = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    src.buffer = noiseBuffer;
    src.loop = true;
    band.type = "bandpass";
    band.frequency.value = Math.sqrt(low * high);
    band.Q.value = 0.7;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + swell);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
    src.connect(band);
    band.connect(amp);
    amp.connect(master);
    src.start(start);
    src.stop(start + length + 0.05);
  }

  const CUES = {
    // The ring bell: a few inharmonic partials that ring and fade, struck `times` times.
    bell(ctx, { times = 3 } = {}) {
      for (let i = 0; i < times; i++) {
        const at = ctx.currentTime + i * 0.28;
        [1, 2.76, 5.4].forEach((ratio, n) => tone(ctx, { freq: 620 * ratio, start: at, length: 1.1 - n * 0.3, gain: 0.22 / (n + 1), attack: 0.002 }));
      }
    },
    // The crowd: a swell of noise whose size follows the night (0 is a quiet room, 1 a roar).
    crowd(ctx, { heat = 0.5 } = {}) {
      const h = Math.max(0, Math.min(1, Number(heat) || 0));
      noise(ctx, { start: ctx.currentTime, length: 0.8 + h * 1.6, gain: 0.04 + h * 0.22, low: 300 + h * 300, high: 1800 + h * 1800, swell: 0.15 + h * 0.3 });
    },
    // An entrance: a thump and a four-note phrase picked from the wrestler's ID, so each has their own.
    stinger(ctx, { seed = "" } = {}) {
      const scale = [0, 3, 5, 7, 10, 12, 15],
        root = 110 * Math.pow(2, (hash(seed) % 5) / 12),
        now = ctx.currentTime;
      tone(ctx, { freq: 120, to: 45, start: now, length: 0.35, gain: 0.5 });
      for (let i = 0; i < 4; i++) {
        const step = scale[(hash(seed + i) >>> 3) % scale.length],
          freq = root * 2 * Math.pow(2, step / 12);
        tone(ctx, { type: "sawtooth", freq, start: now + 0.12 + i * 0.22, length: i === 3 ? 0.9 : 0.24, gain: 0.12, filter: 1800 });
      }
      noise(ctx, { start: now + 0.1, length: 1.2, gain: 0.05, low: 2000, high: 8000, swell: 0.05 });
    },
    // Ringside impacts layer a short crack over the low frequency of the canvas.
    pyro(ctx) {
      const start=ctx.currentTime;
      for (const offset of [0,.14,.39]){
        noise(ctx,{start:start+offset,length:.59,gain:.26,low:190,high:5800,swell:.008});
        tone(ctx,{freq:139,to:34,start:start+offset,length:.62,gain:.44});
      }
    },
    // One salvo of the fireworks that open a show: the thump, then the crackle.
    firework(ctx, { gain = 0.7 } = {}) {
      const start = ctx.currentTime, g = Math.max(0, Math.min(1, Number(gain) || 0));
      tone(ctx, { freq: 96, to: 31, start, length: 0.75, gain: 0.5 * g });
      noise(ctx, { start, length: 0.55, gain: 0.34 * g, low: 90, high: 1700, swell: 0.006 });
      noise(ctx, { start: start + 0.12, length: 1.05, gain: 0.07 * g, low: 3200, high: 9000, swell: 0.12 });
    },
    // One picture sweeping over another in the titles.
    whoosh(ctx) {
      noise(ctx, { start: ctx.currentTime, length: 0.42, gain: 0.13, low: 700, high: 5200, swell: 0.2 });
    },
    footstep(ctx, {foot = 0, gain = 1} = {}) {
      // The low deck resonance follows the short heel tap.
      const start = ctx.currentTime;
      noise(ctx, {start, length: 0.092, gain: 0.17 * gain, low: 380, high: 1920, swell: 0.004});
      tone(ctx, {start: start + 0.009, freq: foot ? 108 : 117, to: 58, length: 0.155, gain: 0.16 * gain});
    },
    corner(ctx, { kind } = {}) {
      const start = ctx.currentTime;
      if (kind === "wire") {
        // Chain link: the thump of the frame, then the mesh rattling itself still.
        tone(ctx, { start, freq: 96, to: 48, length: 0.2, gain: 0.22 });
        for (let i = 0; i < 7; i++)
          noise(ctx, {
            start: start + 0.055 * i + 0.012 * (i % 3), length: 0.05, gain: 0.26 * 0.72 ** i,
            low: 1500 + 170 * (i % 4), high: 6200, swell: 0.002,
          });
        return;
      }
      const grip = kind === "grip", pad = kind === "pad", release = kind === "release";
      // Muted vinyl, a low post resonance, then an unloaded strand
      // ringing longer and higher as the wrestler leaves the corner.
      const gain = grip ? 0.09 : release ? 0.27 : 0.19;
      noise(ctx, { start, length: 0.11, gain, low: pad ? 210 : 490, high: grip ? 4100 : 2450, swell: 0.004 });
      tone(ctx, { start, freq: 105, to: 53, length: 0.17, gain: gain * (pad ? 1.3 : 0.78) });
      if (!pad) tone(ctx, {
        start: start + 0.012, freq: release ? 135 : 221, to: release ? 280 : 112,
        length: release ? 0.32 : 0.165, gain: gain * 0.38,
      });
    },
    strike(ctx) {
      tone(ctx,{freq:133,to:52,start:ctx.currentTime,length:.18,gain:.47});
      noise(ctx,{start:ctx.currentTime,length:.142,gain:.54,low:720,high:4400,swell:.003});
    },
    slam(ctx) {
      // A sharp canvas slap, then the lower, longer ring-frame resonance.
      const start = ctx.currentTime;
      noise(ctx, {start, length: 0.081, gain: 0.58, low: 680, high: 5100, swell: 0.002});
      tone(ctx, {start, freq: 133, to: 42, length: 0.39, gain: 0.76});
      noise(ctx, {start: start + 0.008, length: 0.32, gain: 0.68, low: 108, high: 1460, swell: 0.004});
      tone(ctx, {start: start + 0.029, freq: 79, to: 41, length: 0.65, gain: 0.54});
    },
    // A screen at ringside splits, and if it gives out the pieces come down after.
    crack(ctx, { broken = false } = {}) {
      const start = ctx.currentTime;
      noise(ctx, { start, length: 0.05, gain: 0.5, low: 1900, high: 8200, swell: 0.001 });
      noise(ctx, { start: start + 0.03, length: 0.16, gain: 0.24, low: 2600, high: 9000, swell: 0.002 });
      tone(ctx, { type: "triangle", freq: 1480, to: 620, start, length: 0.07, gain: 0.12 });
      if (!broken) return;
      noise(ctx, { start: start + 0.05, length: 0.5, gain: 0.34, low: 1500, high: 7800, swell: 0.01 });
      for (let i = 0; i < 6; i++)
        tone(ctx, {
          freq: 2300 + ((i * 787) % 1900),
          to: 1500 + ((i * 431) % 900),
          start: start + 0.2 + 0.085 * i + 0.03 * (i % 2),
          length: 0.09,
          gain: 0.05,
        });
    },
    count(ctx) {
      // A short, hollow canvas slap for a contested fall.
      tone(ctx,{freq:165,to:61,start:ctx.currentTime,length:.18,gain:.43});
      noise(ctx,{start:ctx.currentTime,length:.14,gain:.78,low:530,high:5600,swell:.002});
    },
    mat(ctx) {
      tone(ctx,{freq:192,to:78,start:ctx.currentTime,length:.137,gain:.35});
      noise(ctx,{start:ctx.currentTime,length:.156,gain:.8,low:740,high:6100,swell:.002});
    },
    // An open hand giving up on the canvas, softer than the official's count.
    tap(ctx) {
      tone(ctx, { freq: 176, to: 84, start: ctx.currentTime, length: 0.1, gain: 0.22 });
      noise(ctx, { start: ctx.currentTime, length: 0.09, gain: 0.42, low: 620, high: 4800, swell: 0.002 });
    },
    // A score landing.
    thud(ctx) {
      tone(ctx, { freq: 90, to: 50, start: ctx.currentTime, length: 0.25, gain: 0.35 });
    },
  };

  // Plays a cue if sound is on and the browser allows it. Every request is logged, so tests can read what was asked for.
  function play(cue, options = {}) {
    if (!CUES[cue]) return false;
    const on = enabled();
    log.push({ cue, ...options, muted: !on });
    if (!on) return false;
    try {
      const ctx = audio();
      if (!ctx || ctx.state !== "running") return false;
      if (window.RingmasterSoundtrack?.play(cue, options)) return true;
      CUES[cue](ctx, options);
      return true;
    } catch {
      return false;
    }
  }

  // Where recordings are played, on the same volume. Nothing with sound off.
  const output = () => (audio() ? { ctx: context, master } : null);

  window.RingmasterSound = Object.freeze({ VOLUME, CUES: Object.freeze(Object.keys(CUES)), enabled, supported, play, output, log });
})();
