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

// The same wrestler always gets the same one of these.
function choose(what, member, options) {
  let h = 2166136261;
  for (const c of what + (member?.uid ?? member?.name ?? "")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return options[(h >>> 7) % options.length];
}

// How the camera follows a wrestler down the ramp once the opening shot has cut
// to them. Each framing is the camera's distance, angle round the wrestler,
// height above the ground under them, and the height it looks at. It holds the
// pose, eases to the walk and ends on the passing leg with the crowd behind.
const pose = [1.6, 2.1],
  walk = [2.1, 5.2];
const walkEnd = [4.57, 0.41, 1.27, 0.95];
export const entranceShots = {
  // Close and square on, giving ground as they set off.
  front: [[3.75, 0, 1.2, 1.22], [3.95, 0.04, 1.2, 1.16]],
  // From down the ramp, looking up at them against the wall of light.
  low: [[4.05, 0.17, 0.42, 1.34], [4.2, 0.12, 0.5, 1.24]],
  // Starts on their other shoulder and comes right round.
  round: [[3.9, -0.4, 1.4, 1.2], [4.1, -0.3, 1.35, 1.14]],
  // Alongside, so the walk reads in profile early.
  beside: [[4, 0.42, 1.05, 1.22], [4.05, 0.45, 1.05, 1.14]],
};
export const entranceShotFor = (member) => choose("shot:", member, Object.keys(entranceShots));

// The camera `s` seconds into an entrance and the point it looks at. Partners
// walk side by side and need more room. Without motion it holds the last framing.
export function entranceCamera(s, side, z, ground, { shot = "front", pair = false, motion = true } = {}) {
  const [first, second] = entranceShots[shot];
  const early = motion ? smooth(s, ...pose) : 1,
    late = motion ? smooth(s, ...walk) : 1;
  const [distance, angle, height, aim] = walkEnd.map((end, i) => {
    const held = first[i] + (second[i] - first[i]) * early;
    return held + (end - held) * late;
  });
  const back = distance + (pair ? 0.51 + 0.55 * (1 - late) : 0),
    round = (side ? -1 : 1) * angle;
  // It backs up as far as the ring and stops there, short of the ropes, and
  // tilts up a little as they walk in to it.
  const free = z + Math.cos(round) * back,
    stop = -3.6,
    soft = 0.45;
  const at = free < stop - soft ? free : free > stop + soft ? stop : stop - (stop + soft - free) ** 2 / (4 * soft);
  const near = clamp((free - at) / 2.1);
  return {
    // It stays between the ramp's barriers.
    from: [clamp(Math.sin(round) * back, -2, 2), ground + height + 0.12 * near, at],
    aim: [0, ground + aim + 0.34 * near, z],
  };
}

// On a long ramp the walk is cut in two. The first shot stays with the stage
// until the wrestler has stepped on to the slope at `cut`. The second takes them
// from the front with the whole ramp, the stage and the crowd behind, high up at
// first, and comes down to meet them.
export const longWalk = {
  cut: 3.1,
  // The lens for a shot of the whole ground, in degrees from top to bottom.
  lens: 50,
  shot(s, side, z, ground, { pair = false, motion = true } = {}) {
    if (s < this.cut) return null;
    const down = motion ? smooth(s, this.cut + 0.3, 6.6) : 0.75;
    const across = side ? -1 : 1;
    const back = 11.4 - 5.9 * down + (pair ? 0.6 : 0);
    // It starts over the ring and clears the near ropes before it comes down.
    return {
      from: [across * (2.1 - 1.3 * down), ground + 3.6 - 2 * down, Math.min(z + back, -3.4 + 5.4 * (1 - down) ** 2)],
      aim: [0, ground + 2.1 - 0.95 * down, z],
    };
  },
  // The first entrance opens on the whole ground from high in the far stand.
  // Heights and distances are from the ring, wherever that is in the picture.
  ground(s, motion) {
    if (s >= openingShot) return null;
    const push = motion ? smooth(s, -0.6, openingShot + 0.6) : 1;
    return { from: [4.5 - 3 * push, 15.6 - 0.9 * push, 37 - 3.5 * push], aim: [0, 9.2, -30] };
  },
};

// Indoors the first entrance opens on the whole building, from the back of the
// hall: over the crowd to the ring and the stage, with the roof above. `last` is
// the row it stands at, its distance and height. The camera is opened up for it,
// so the stands show `light` times as bright as in the closer shots.
export const hallLens = 52;
export function wholeHall(s, motion, { last, roof, rows }) {
  if (s >= openingShot) return null;
  const push = motion ? smooth(s, -0.6, openingShot + 0.6) : 1;
  const from = last.radius - 0.6 - 1.4 * push,
    y = Math.min(last.y + 2.9, roof - 2.4);
  // From high up it tips down, to keep the ring in the picture.
  const aim = y < 7 ? y + 0.1 : 7.1 + 0.25 * (y - 7);
  return { from: [3.6 - 1.6 * push, y - 0.3 * push, from], aim: [0, aim, -15], light: rows > 20 ? 1.7 : 1.25 };
}

// The wide camera during a match: from behind the ring, looking over it at the
// stage. In an open-air ground it goes up into the stands, over the lighting
// truss, to take in the sky. `angle` is from the line straight down the ramp,
// and `lens` is in degrees from top to bottom.
export function wideMatch({ outdoors, run, rise, place, last }, screenTop) {
  // Inside the four walls of an underground place, over the heads of the crowd.
  if (place) return { distance: last.radius - 0.7, angle: 0.2, height: 3.5, aim: 0.75, lens: 54 };
  if (outdoors) return { distance: 30, angle: 0.1, height: 12.6, aim: 9.4, lens: longWalk.lens };
  const distance = 15.56,
    height = 6.47;
  // A taller video wall lifts the shot just enough to keep its top in frame.
  const over = Math.atan2(screenTop + rise + 0.1 - height, distance + 16.42 + run) - Math.PI / 10;
  return { distance, angle: 0.25, height, aim: Math.max(4.1, height + distance * Math.tan(over)), lens: 48 };
}

// The wide entrance camera rides a crane over the ring and draws in from
// fifteen metres to ten as the wrestler comes down the ramp. It stays above
// the posts, the ropes and the cage throughout. It starts on the whole stage,
// screen included, and settles on the wrestler. Returns the camera, the point
// it looks at and the lens. `top` is the top of the stage above its own deck's
// usual height: whatever does not fit the usual lens gets a wider one, which
// closes in over the first steps. `run` is how much further off the stage is.
export const usualLens = 36;
export function wideEntrance(z, ground, top = 0, run = 0) {
  const down = smooth(z, -15.8, -9);
  // A stage that stands higher takes the camera up with it.
  const lift = Math.max(0, ground - 0.27);
  const y = 4.95 - 0.2 * down + lift;
  const from = [0, y, z + 15.2 - 5.2 * down];
  let aim = 3.85 + lift + (ground + 0.95 - 3.85 - lift) * down,
    lens = usualLens;
  const low = Math.atan2(ground - 0.2 - y, 15.2),
    high = Math.atan2(top + lift + 0.3 - y, from[2] + 16.5),
    whole = Math.max(usualLens, ((high - low) * 180) / Math.PI);
  // Tip up no further than it takes to have the top of the stage in the picture.
  const pitch = high - (whole * Math.PI) / 360;
  const open = 1 - smooth(z + run, -15.4, -10.6);
  const up = y + (from[2] - z) * Math.tan(pitch) - aim;
  if (up > 0) aim += up * open;
  lens += (whole - lens) * open;
  return { from, aim: [0, aim, z], lens };
}

// Every entrance opens on the whole stage from over the ring, holds it for the
// music and the first of the pyro, then cuts to the wrestler while the pose is
// still at its height. `top` is the top
// edge of the main screen: a taller stage is taken from further back. The
// camera pushes in slowly; without motion it holds the final framing. Returns
// null once the cut has been made. `deck` is how much higher or lower than usual
// the stage stands.
export const openingShot = 1.6;
export function openingEntrance(s, side, motion, top, deck = 0, { place } = {}) {
  if (s >= openingShot) return null;
  const push = motion ? smooth(s, -0.6, openingShot + 0.6) : 1;
  const across = side ? -1 : 1;
  // From the top of the wire, with the ring behind the camera.
  if (place) return { from: [across * (1.5 - 0.5 * push), 2.7 - 0.3 * push, -1.4 - 1.5 * push], aim: [0, 1.55, -15.2] };
  const back = 2.2 + 3.4 * Math.max(0, top - 6.8);
  return {
    from: [across * (3.3 - 0.6 * push), 5.95 - 0.35 * push + 0.6 * deck, back - (1.4 + 0.12 * back) * push],
    aim: [0, 0.55 + 0.36 * top + deck, -15.2],
  };
}

// The broadcast camera at the opening bell. Until `hold` it stays on the whole
// ring, set high enough in the picture for both near sides of the apron to
// clear the name strip, then it pushes in to the wrestlers. Distance and height
// are in metres, `angle` is round the ring from the end facing the stage.
export function openingBell(t, hold) {
  const push = smooth(t, hold, 4.59);
  return {
    distance: 12.4 - 6.14 * push,
    angle: 0.4 - 0.346 * push,
    height: 4.3 - 1.92 * push,
    aim: -0.1 + 1.2 * push,
  };
}

// What the wall of light behind the doorway draws. The same wrestler always has
// the same design. It is worked out from who they are and never saved.
export const designs = ["arches", "shafts", "columns", "frames", "smoke", "lattice"];
export const designFor = (member) => choose("wall:", member, designs);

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
  const cue = { colour: null, wash: 0, haze: 0, pyro: null, aim: null, design: null };
  if (beat?.walk != null) {
    const s = sample.u * beat.length;
    const team = m.teams[beat.walk];
    cue.colour = entranceColour(team, showColour);
    cue.design = designFor(team?.[0]);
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
    cue.design = designFor(m.teams[m.winner]?.[0]);
    cue.wash = smooth(t, bell, bell + wash);
  }
  return cue;
}
