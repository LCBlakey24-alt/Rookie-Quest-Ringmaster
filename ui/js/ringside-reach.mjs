// How much further a wrestler goes in a bigger ring. The match books every move
// for the smallest one. The middle of the ring, where most of it happens, is the
// same in all three. Runs to the ropes, the climb of a corner and a fight outside
// find the extra distance themselves. This is the walk to a partner for the tag.
import { ring } from "./ring-plan.mjs";
import { span } from "./ringside-slams.mjs";

const away = (t) => span(t, 11.18, 12.98, 14.36, 15.61);

// The wrestler's path through the match for the ring in use.
export function farther(track, m, side) {
  if (!ring.corner || !m.tags) return track;
  // Straight out to the partner's side of the ropes, or in a cage to the corner.
  const [x, z] = m.cage ? [-1, 0] : [-0.5, side ? 0.5 : -0.5];
  return track.map(([t, ...row]) => {
    row[0] += x * ring.corner * away(t);
    row[2] += z * ring.corner * away(t);
    return [t, ...row];
  });
}
