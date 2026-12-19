// Stage effects for the entrances and the finish, kept free of the renderer
// so they can be checked without a canvas. Every cue is a function of the
// match clock and the booked wrestlers, never of an earlier frame, so a
// seek lands on the same lights as playback.

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smooth = (n, lo, hi) => {
  const t = clamp((n - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

// Seconds into a seven-second entrance: the music hits and the lights drop,
// the wrestler poses at the top of the ramp and the pyro fires, then the
// walk to the ring. The pose and the pyro match the existing timing.
export const entranceTiming = { hit: 0.25, pyro: 1.28, strobe: [1.2, 1.9], aim: [0.3, 1.2] };
// The bell and how quickly the winner's colour fills the hall, on the
// finish's own clock.
export const finishTiming = { bell: 23.18, wash: 0.9 };

// Pyro to suit how someone works: tall gerbs for power, a waterfall from the
// screen for flyers, coloured comets for strikers, a fan of fountains else.
export function pyroFor(style = "") {
  if (/power|brawl|heavy/i.test(style)) return "gerbs";
  if (/fly|lucha|aerial/i.test(style)) return "cascade";
  if (/strik|kick/i.test(style)) return "comets";
  return "fountains";
}

const hex = /^#[0-9a-f]{6}$/i;
const rgbOf = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const saturation = (rgb) => (Math.max(...rgb) - Math.min(...rgb)) / Math.max(1e-3, Math.max(...rgb));
// A team's entrance colour is its leader's gear, or their accent when the
// gear is black, white or grey, then the show's colour.
export function entranceColour(team, fallback = "#d4af37") {
  const look = team?.[0]?.look ?? {};
  const options = [look.gear, look.accent, fallback].filter((c) => hex.test(c ?? "")).map(rgbOf);
  const rgb = options.find((c) => saturation(c) >= 0.25) ?? options[0] ?? rgbOf("#d4af37");
  // Light keeps the hue at full strength, however dark the fabric.
  const top = Math.max(...rgb, 0.05);
  return rgb.map((c) => clamp(c / top));
}

// What the stage does at this moment. `motion` is the reduced-motion
// setting: without it there are no strobes, pyro, drifting haze or moving
// beams, but the colours still change. `finishes` are the times of the
// finishing slams, empty when the match ends without one.
export function stageCue(m, sample, t, { motion = false, colour: showColour, finishes = [] } = {}) {
  const beat = sample?.beat;
  const cue = { colour: null, wash: 0, haze: 0, strobe: 0, pyro: null, aim: null, finish: 0 };
  if (beat?.walk != null) {
    const s = sample.u * beat.length;
    const team = m.teams[beat.walk];
    cue.colour = entranceColour(team, showColour);
    cue.wash = smooth(s, 0, entranceTiming.hit);
    cue.haze = smooth(s, 0, 0.8) * (1 - 0.45 * smooth(s, beat.length - 1.5, beat.length));
    if (motion) {
      cue.pyro = { style: pyroFor(team?.[0]?.look?.style), time: s - entranceTiming.pyro };
      const [on, off] = entranceTiming.strobe;
      // Ten flashes a second, each on for a third of its cycle.
      if (s >= on && s < off && (s - on) * 10 - Math.floor((s - on) * 10) < 0.34)
        cue.strobe = 1 - 0.6 * smooth(s, on, off);
      cue.aim = { weight: smooth(s, ...entranceTiming.aim) };
    }
    return cue;
  }
  if (beat || sample?.practice) return cue;
  // The finish: the lights hit with each slam, and after the bell the hall
  // takes the winner's colour. A match with no winner stays as it is.
  const { bell, wash } = finishTiming;
  for (const at of finishes) {
    const dt = t - at;
    if (dt >= 0 && dt < 0.45) cue.finish = Math.max(cue.finish, Math.exp(-9 * dt));
  }
  if (motion) cue.strobe = 0.8 * cue.finish;
  if (m.winner >= 0 && t >= bell) {
    cue.colour = entranceColour(m.teams[m.winner], showColour);
    cue.wash = smooth(t, bell, bell + wash);
  }
  return cue;
}
