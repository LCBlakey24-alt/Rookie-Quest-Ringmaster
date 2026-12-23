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
