// The show's lighting plan, kept free of the renderer so it can be
// checked without a canvas. Everything is a function of where a point is
// and of the match clock, never of an earlier frame.

// The truss lights the ring and its apron in full out to `pool` metres
// from the centre. The light spills over the first rows and is gone by
// `spill`. Seats beyond keep `house` of their brightness, as in a hall
// with the house lights down.
export const show = { pool: 3.4, spill: 9.6, house: 0.42 };

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smooth = (n, lo, hi) => {
  const t = clamp((n - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

// The share of show light on a point of the floor, from `house` to one.
// A follow spot is given as its centre and radius while someone is on
// the ramp. The display pass applies the same formula to every pixel.
export function houseLight(x, z, spot) {
  let lit = 1 - smooth(Math.hypot(x, z), show.pool, show.spill);
  if (spot?.radius > 0)
    lit = Math.max(lit, 1 - smooth(Math.hypot(x - spot.x, z - spot.z), 0.5 * spot.radius, 1.7 * spot.radius));
  return show.house + (1 - show.house) * lit;
}

// The audience lamps hang in soft pools, so the stands are neither flat nor
// black. The pools drift round the hall over tens of seconds. `turn` is the
// match clock, or nought to hold them still. The screens and towers light the
// seats beside the stage as well, up to `glow` more, out to `reach` metres.
// The display pass applies the same formula to every pixel beyond the ring.
export const pools = { low: 0.8, high: 1.4, glow: 0.5, reach: 17, stage: -14 };
export function poolLight(x, z, turn = 0) {
  const a = Math.atan2(x, z),
    r = Math.hypot(x, z);
  const one = 0.5 + 0.5 * Math.cos(5 * a + 0.31 * r + 0.23 * turn),
    two = 0.5 + 0.5 * Math.cos(7 * a - 0.24 * r - 0.17 * turn);
  const near = 1 - smooth(Math.hypot(x, z - pools.stage), 5, pools.reach);
  return (pools.low + (pools.high - pools.low) * one * (0.35 + 0.65 * two)) * (1 + pools.glow * near);
}

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const level = (rgb, to) => rgb.map((c) => (c * to) / luminance(rgb));
// The colour of the light on the stands. It rests on the room's own lamps and
// turns to the entrance or the winner's colour with the stage wash. A strong
// colour looks brighter than white of the same luminance, so it is held lower.
// The hall eases down into a colour and never flares up.
export const houseLevel = { rest: 0.92, tint: 0.68 };
export function houseColour(lamp, tint, wash = 0) {
  const soften = (rgb, white) => rgb.map((c) => c + (1 - c) * white);
  const rest = level(soften(lamp, 0.58), houseLevel.rest);
  if (!tint || !(wash > 0)) return rest;
  const lit = level(soften(tint, 0.24), houseLevel.tint);
  return rest.map((c, i) => c + (lit[i] - c) * clamp(wash));
}

// The light on the stands for the display pass. `cover` is how far it hides
// the colours of clothes and seats under its own. `share` is how much of the
// stage's light reaches them, which is all of it in a building with a rig.
export function standsLight(lamp, cue, drift = 0, share = 1) {
  const wash = cue?.colour ? clamp(cue.wash) * share : 0;
  return { colour: houseColour(lamp, cue?.colour, wash), cover: 0.2 + 0.35 * wash, drift };
}

// How wet a wrestler's skin is, from nought on the ramp to one. Sweat
// builds with the minutes worked. A three-minute opener only raises a
// shine and a quarter of an hour soaks both wrestlers. Someone who came
// in tired starts to shine sooner. It never dries before the replay ends.
export function sweat(sample, minutes = 10, tired = 0.2) {
  if (!(sample?.running > 0)) return 0;
  const share = clamp(sample.elapsed / sample.running);
  const length = sample.full ? sample.running / 60 : minutes;
  const peak = clamp(0.3 + length / 22 + 0.15 * clamp(tired));
  return peak * smooth(share, 0.04 - 0.03 * clamp(tired), 0.8);
}
