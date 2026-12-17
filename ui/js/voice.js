/*
  Ringmaster voice: the ring announcer and the commentator during a show.

  Every line comes from a fixed catalogue with a stable ID, so the same lines can
  later be recorded properly. For now they are spoken with the voice built into
  the player's device or browser (the Web Speech API). Nothing here changes saved
  data. Lines are spoken only when sound and the commentary voice are both on in
  the main menu's settings, and, like sound, only after the player has pressed
  something on the page.
*/
(function () {
  // {name}, {winner}, {loser} and {show} are filled in from the night.
  const LINES = Object.freeze({
    "announcer.main-event": "Ladies and gentlemen, this is your main event of the evening!",
    "announcer.entrance": "Making their way to the ring: {name}!",
    "announcer.entrance-champion": "Making their way to the ring, the {title} champion: {name}!",
    "call.great": "{winner} wins it! What a match!",
    "call.solid": "And {winner} gets the win.",
    "call.poor": "{winner} wins, but this crowd wanted more.",
    "call.draw": "No winner tonight. Nobody is happy with that.",
    "close.hot": "What a night of wrestling! This crowd will be back.",
    "close.steady": "A solid night's work. Good night, everybody.",
    "close.cold": "A tough night. The fans are heading for the exits.",
  });
  const log = [];

  function settings() {
    try {
      return JSON.parse(localStorage.getItem("ringmaster_settings") || "{}");
    } catch {
      return {};
    }
  }
  const supported = () => typeof window.speechSynthesis === "object" && typeof window.SpeechSynthesisUtterance === "function";
  const enabled = () => settings().sound !== false && settings().voice !== false && supported();

  // The text of a line, with the night's names filled in.
  function line(id, vars = {}) {
    const text = LINES[id];
    if (!text) return "";
    return text.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? ""));
  }

  // Which call fits a match result and which closing line fits the night.
  const callFor = (score, winner) => (!winner || winner === "—" ? "call.draw" : score >= 80 ? "call.great" : score >= 60 ? "call.solid" : "call.poor");
  const closeFor = (overall) => (overall >= 75 ? "close.hot" : overall >= 55 ? "close.steady" : "close.cold");

  let voice = null;
  function pickVoice() {
    if (voice || !supported()) return voice;
    const voices = window.speechSynthesis.getVoices() || [];
    voice = voices.find((v) => /^en(-|_)GB/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang)) || null;
    return voice;
  }

  // Says a line if the voice is on. Every request is logged, so tests can read what was asked for.
  function say(id, vars = {}, { rate = 1.08, pitch = 1 } = {}) {
    const text = line(id, vars);
    if (!text) return false;
    const on = enabled();
    log.push({ id, text, muted: !on });
    if (!on) return false;
    try {
      const u = new window.SpeechSynthesisUtterance(text);
      const v = pickVoice();
      if (v) u.voice = v;
      u.rate = rate;
      u.pitch = pitch;
      window.speechSynthesis.speak(u);
      return true;
    } catch {
      return false;
    }
  }
  // Stops anything still being said, for when the player skips.
  const hush = () => {
    try {
      if (supported()) window.speechSynthesis.cancel();
    } catch {}
  };

  window.RingmasterVoice = Object.freeze({ LINES, line, callFor, closeFor, enabled, supported, say, hush, log });
})();
