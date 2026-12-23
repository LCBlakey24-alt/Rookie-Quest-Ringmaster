// Stage effects for the entrances and the finish, kept free of the renderer
// so they can be checked without a canvas. Every cue is a function of the
// match clock and the booked wrestlers, never of an earlier frame, so a
// seek lands on the same lights as playback.

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smooth = (n, lo, hi) => {
  const t = clamp((n - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

// Seconds into a seven-second entrance: the music hits and the lights ease,
// the wrestler poses at the top of the ramp and the pyro fires, then the
// walk to the ring. The pose and the pyro match the existing timing.
export const entranceTiming = { hit: 0.85, fade: 1.1, pyro: 1.28, aim: [0.3, 1.2] };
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

// Where a hired stage lamp points: `yaw` about the vertical and `pitch` up
// from straight down. It rests on the ramp, crossing its partner, and eases
// on to whoever is walking. The target moves rather than the angles, so the
// head never spins, and stays in front of the lamp while they step out from
// under it. Without motion it holds the resting position.
export function lampAim(from, aim, t, motion) {
  const side = Math.sign(from.x) || 1;
  const sway = motion ? 1 : 0;
  const target = {
    x: -side * 0.55 + sway * 0.6 * Math.sin(0.31 * t + side),
    y: -0.3,
    z: -10.6 + sway * 0.9 * Math.cos(0.23 * t + side),
  };
  const weight = motion ? clamp(aim?.weight ?? 0) : 0;
  if (weight > 0) {
    const near = Math.max(aim.z, from.z + 0.3);
    target.x += (aim.x - target.x) * weight;
    target.y += (aim.y + 0.35 - target.y) * weight;
    target.z += (near - target.z) * weight;
  }
  const dx = target.x - from.x,
    dz = target.z - from.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(Math.hypot(dx, dz), from.y - target.y) };
}

// The wide entrance camera backs away ten metres ahead of the walk, which
// takes it over the ring. A post stands on the centre line at both ends, so
// it cranes up before the first and clears the ropes, or the cage, from above.
export function wideEntrance(z, ground) {
  const back = z + 10;
  const low = ground + 1.27;
  return [0, low + (4.75 - low) * smooth(back, -7.5, -4.2), back];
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
// setting: without it there are no pyro particles, drifting haze or moving
// beams, but the colours still change. Neither setting uses flashes or
// impact-triggered changes of exposure.
export function stageCue(m, sample, t, { motion = false, colour: showColour } = {}) {
  const beat = sample?.beat;
  const cue = { colour: null, wash: 0, haze: 0, pyro: null, aim: null };
  if (beat?.walk != null) {
    const s = sample.u * beat.length;
    const team = m.teams[beat.walk];
    cue.colour = entranceColour(team, showColour);
    cue.wash = smooth(s, 0, entranceTiming.hit) * (1 - smooth(s, beat.length - entranceTiming.fade, beat.length));
    cue.haze = smooth(s, 0, 0.8) * (1 - smooth(s, beat.length - 1.5, beat.length));
    if (motion) {
      cue.pyro = { style: pyroFor(team?.[0]?.look?.style), time: s - entranceTiming.pyro };
      cue.aim = { weight: smooth(s, ...entranceTiming.aim) * (1 - smooth(s, beat.length - entranceTiming.fade, beat.length)) };
    }
    return cue;
  }
  if (beat || sample?.practice) return cue;
  // After the bell the hall takes the winner's colour in one gentle wash.
  // Slams do not alter lighting; their sound, action and camera still read.
  const { bell, wash } = finishTiming;
  if (m.winner >= 0 && t >= bell) {
    cue.colour = entranceColour(m.teams[m.winner], showColour);
    cue.wash = smooth(t, bell, bell + wash);
  }
  return cue;
}
