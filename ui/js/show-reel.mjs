// What every screen in the building is showing, worked out from the match
// clock alone. A seek lands on the same picture as playback, and nothing here
// is saved or can change a result. No renderer and no page is needed, so the
// timing can be checked by itself.
const clamp = (x) => Math.max(0, Math.min(1, x));
export const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

// A wrestler's entrance package: seven pictures, one after another. The first
// is held longest and carries the name. The rest come quicker, and the last one
// stays up. Never closer than `least` seconds, so the package builds without
// ever becoming a flicker.
export const cuts = [0, 0.95, 1.55, 2.15, 2.75, 3.35, 3.95];
export const least = 0.6;
// One picture wipes over the last in this long.
export const wipe = 0.22;

// Which picture is up `s` seconds into an entrance, how long it has been up,
// and how much of it has wiped over the one before.
export function pictureAt(s, motion = true) {
  // Without motion the package is its last picture, held.
  if (!motion) return { shot: cuts.length - 1, since: 1, shown: 1 };
  const shot = Math.max(
    0,
    cuts.findLastIndex((at) => s >= at),
  );
  const since = Math.max(0, s - cuts[shot]);
  return { shot, since, shown: shot ? smooth(since, 0, wipe) : 1 };
}

// Within a picture the camera punches in by steps, like the video packages of
// old wrestling games. Each step moves the picture and leaves its light alone.
export const stutter = (since, steps = 3, every = 0.14) => Math.min(steps, Math.floor(since / every + 1e-6));

// Between the bells the screens go round a short loop: the show's title, the
// match, a sponsor and a call to the crowd. The next time round it is the next
// sponsor's turn, and a match with a presenter has two sponsors a round.
export const loop = Object.freeze([
  ["title", 9],
  ["versus", 8],
  ["sponsor", 6],
  ["title", 9],
  ["noise", 6],
]);
export const presented = Object.freeze([
  ["title", 9],
  ["sponsor", 6],
  ["versus", 8],
  ["sponsor", 6],
  ["noise", 6],
]);
export const change = 0.8;
// The match graphic stays up from the last entrance until this long after.
export const billed = 21;

function looped(clock, sponsors) {
  const cards = (sponsors > 1 ? presented : loop).filter(([card]) => sponsors || card !== "sponsor");
  const whole = cards.reduce((n, [, length]) => n + length, 0);
  let s = (clock - billed) % whole;
  // Which sponsor's turn it is, counted from the first after the match graphic.
  const round = Math.floor((clock - billed) / whole);
  const up = (k) => {
    const [card] = cards.at(k);
    if (card !== "sponsor") return { card };
    const before = cards.slice(0, k).filter(([one]) => one === card).length;
    return { card, turn: round * Number(sponsors) + before };
  };
  const k = cards.findIndex(([, length]) => (s -= length) < 0);
  s += cards[k][1];
  const [, length] = cards.at(k - 1);
  return {
    // The first turn of the loop takes over from the match graphic.
    under: clock - billed < cards[0][1] ? { card: "versus", s: clock } : { ...up(k - 1), s: s + length },
    over: { ...up(k), s },
    weight: smooth(s, 0, change),
  };
}

// Scenery built of screens shows itself until somebody's entrance, or the
// result, takes it over: how far that has come, from 0 to 1. It opens out from
// the doorway in this long, and fades back with the other screens.
export const opening = 1.3;
export function takenBy(reel) {
  const card = reel?.over;
  if (card?.card !== "package" && card?.card !== "winner") return 0;
  return Math.min(smooth(card.s, 0, opening), reel.weight);
}

const whole = (card) => ({ under: card, over: null, weight: 0 });

// `clock` is playback time and `t` the time in the match's own programme.
// `bell` is when the result may first be shown. `sponsor` is how many sponsors
// have a turn each time round: none, one, or two when the match has a presenter.
export function programme(m, sample, t, { bell, clock = sample?.time ?? t, sponsor = 0 } = {}) {
  const beat = sample?.beat;
  if (sample?.practice) return whole({ card: "title", s: clock });
  if (beat?.walk != null) {
    const s = sample.u * beat.length;
    // From the match graphic to the package, and back before the next one.
    return {
      under: { card: "versus", s: clock },
      over: { card: "package", team: beat.walk, s },
      weight: smooth(s, 0, 0.45) * (1 - smooth(s, beat.length - 0.7, beat.length - 0.1)),
    };
  }
  const running = clock < billed ? whole({ card: "versus", s: clock }) : looped(clock, sponsor);
  // Nothing on a screen gives the result away before the bell.
  if (beat || !(m.winner >= 0) || !(t >= bell)) return running;
  return {
    under: running.weight < 0.5 ? running.under : (running.over ?? running.under),
    over: { card: "winner", team: m.winner, s: t - bell },
    weight: smooth(t, bell, bell + 0.9),
  };
}
