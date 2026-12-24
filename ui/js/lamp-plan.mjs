// Where a stage lamp points and what colour it gives, worked out from the clock
// alone and free of the renderer. Each lamp has four settings of its own:
//   pan     radians about the vertical, nought towards the ring
//   tilt    radians away from straight down, or from straight up on the floor
//   colour  [red, green, blue], each from nought to one
//   level   how bright, from nought to one
// Lamps swing slowly and their brightness only follows the entrance's own slow
// fade, so nothing here can flash.
const { PI, sin, cos, atan2, hypot, min, max } = Math;

export const looks = ["still", "sweep", "nod", "circle", "fan", "cross", "wave", "follow"];

// The most a lamp may turn in a second, and the most its brightness may change.
export const limits = { turn: 0.35, level: 1.2 };

const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const warm = [1, 0.9, 0.72],
  cool = [0.62, 0.78, 1];

// The pan and tilt that point a lamp at a place.
export function aimAt(from, to, hang = true) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    dz = to[2] - from[2];
  return { pan: atan2(dx, dz), tilt: atan2(hypot(dx, dz), hang ? -dy : dy) };
}
// The way it points, as [x, y, z].
export function heading({ pan, tilt }, hang = true) {
  return [sin(pan) * sin(tilt), (hang ? -1 : 1) * cos(tilt), cos(pan) * sin(tilt)];
}

// One lamp of a row. `share` runs from -1 at the left end to 1 at the right,
// `pan` and `tilt` are where it rests, and `swing` is how far it may move.
// `cue` is the entrance: its colour and how far that has faded in.
// A lamp with a colour of its `own` keeps it, and `power` turns it down.
export function lampAt(
  look,
  { share = 0, order = 0, pan = 0, tilt = 0.4, swing = 0.22, own, power = 1 },
  t,
  cue = {},
) {
  const rate = 0.42;
  const move = {
    // Opens and closes like a hand.
    fan: () => [pan + swing * share * sin(rate * t), tilt + 0.35 * swing * sin(0.6 * rate * t)],
    // Neighbours swing against each other, so that the beams cross.
    cross: () => {
      const way = order % 2 ? 1 : -1;
      return [pan + swing * way * sin(rate * t + 0.4), tilt + 0.3 * swing * way * sin(0.7 * rate * t)];
    },
    // The same movement runs along the row.
    wave: () => [
      pan + 0.4 * swing * sin(rate * t + 2.4 * share),
      tilt + swing * sin(0.8 * rate * t + 2.4 * share),
    ],
    // On its own: side to side, up and down, or round and round.
    sweep: () => [pan + 1.4 * swing * sin(rate * t), tilt],
    nod: () => [pan, tilt + 1.2 * swing * sin(rate * t)],
    circle: () => [pan + swing * sin(rate * t), tilt + swing * cos(rate * t)],
    still: () => [pan, tilt],
    follow: () => [pan, tilt],
  }[Object.hasOwn(moves, look) ? look : "still"]();
  const wash = cue.colour ? min(1, max(0, cue.wash ?? 0)) : 0;
  // Every other lamp stays nearer white, so that a wrestler's colour has
  // something to stand out against.
  const rest = order % 2 ? warm : cool;
  const colour = own
    ? own
    : wash
      ? blend(rest, order % 2 ? blend(cue.colour, [1, 1, 1], 0.45) : cue.colour, wash)
      : rest;
  return { pan: move[0], tilt: move[1], colour, level: power * (0.34 + 0.56 * wash) };
}
const moves = Object.fromEntries(looks.map((look) => [look, true]));

// Kept inside what a real yoke can do.
export const settle = ({ pan = 0, tilt = 0.4, colour = warm, level = 1 }) => ({
  pan: atan2(sin(pan), cos(pan)),
  tilt: min(0.75 * PI, max(0, tilt)),
  colour: colour.map((v) => min(1, max(0, v))),
  level: min(1, max(0, level)),
});
