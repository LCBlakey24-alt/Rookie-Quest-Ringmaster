// The broadcast camera for lifts, falls, pins and running attacks. Each shot
// follows this instant's solved positions and the exchange's own clock, never
// a previous frame, so slow motion, seeking and replays show the same picture.
import { throwPhase } from "./ringside-throws.mjs";
import { track } from "./ringside-slams.mjs";
import { isFlip } from "./ringside-flips.mjs";
import { ring } from "./ring-plan.mjs";

const ease = (t, a, b) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const mix = (a, b, w) => a + (b - a) * w;
const lifts = ["suplex", "powerbomb", "chokeslam"];

// How far round the camera stands, through the beat, seen from the attacker's
// corner: 0 looks straight over the near corner, plus is behind the opponent
// and minus behind the attacker. Each path was chosen by measuring how much of
// either wrestler hides behind the other in that move, and is slow enough to
// read as one camera operator walking round the apron.
const arcs = {
  rebound: [
    [0, -0.03],
    [0.2, 0.03],
    [0.4, 0.15],
    [0.62, 0.17],
    [0.76, 0.24],
    [0.86, 0.16],
    [1, -0.03],
  ],
  suplex: [
    [0, 0.245],
    [0.16, 0.245],
    [0.45, 0.1],
    [0.56, -0.07],
    [0.66, -0.36],
    [0.74, -0.5],
    [0.8, -0.54],
    [0.87, -0.3],
    [0.94, -0.1],
    [1, -0.06],
  ],
  powerbomb: [
    [0, 0.1],
    [0.09, 0.14],
    [0.2, 0.54],
    [0.29, 0.76],
    [0.36, 0.72],
    [0.42, 0.5],
    [0.48, 0.22],
    [0.54, -0.04],
    [0.62, -0.3],
    [0.7, -0.26],
    [0.84, -0.08],
    [1, -0.06],
  ],
  cutter: [
    [0, 0.17],
    [0.19, 0.19],
    [0.32, 0.52],
    [0.41, 0.72],
    [0.52, 0.47],
    [0.68, 0.38],
    [0.8, 0.2],
    [1, 0.18],
  ],
  driver: [
    [0, -0.16],
    [0.22, -0.2],
    [0.38, -0.4],
    [0.5, -0.76],
    [0.62, -0.95],
    [1, -0.98],
  ],
  spinebuster: [
    [0, 0.2],
    [0.13, 0.22],
    [0.24, 0.52],
    [0.34, 0.56],
    [0.45, 0.32],
    [0.58, -0.14],
    [0.68, -0.52],
    [0.78, -0.84],
    [1, -0.9],
  ],
  // Past the attacker's shoulder, along the arm that holds the throat.
  chokeslam: [
    [0, 0.12],
    [0.16, 0.1],
    [0.3, -0.04],
    [0.4, -0.32],
    [0.48, -0.5],
    [0.58, -0.52],
    [0.68, -0.4],
    [0.85, -0.2],
    [1, -0.06],
  ],
  other: [
    [0, 0.245],
    [0.162, 0.245],
    [0.51, 0.02],
    [0.859, -0.205],
    [1, -0.205],
  ],
};
for (const name in arcs) arcs[name] = track(arcs[name]);
// A plain powerbomb has no form. The pop-up keeps the shared path.
const arc = ({ key, form }) => arcs[form] ?? ((form !== "popup" && arcs[key]) || arcs.other);

// `action` holds the two wrestlers' positions in the ring. Returns where the
// camera stands and looks. The near ropes and corner post are faded for all of
// these: they would cross the wrestlers in one shot or another.
export function broadcastShot(beat, u, action, clock = 0) {
  const x = (action[0].x + action[1].x) * 0.5;
  const s = beat.offense ? -1 : 1;
  if (lifts.includes(beat.key)) {
    const suplex = beat.key === "suplex";
    // Follow the pair towards the near ropes as well as along the ring.
    const z = (action[0].z + action[1].z) * 0.5;
    const r = throwPhase(beat.key, u, beat.length, beat.form);
    const dt = (u - beat.landing) * beat.length;
    // Hold the wide composition through release. Let the wrestlers
    // fall through the frame before following them onto the mat.
    const lift = ease(r, 0.274, 0.426) * (1 - ease(dt, -0.22, 0.39));
    const fall = ease(dt, -0.235, 0.324) * (1 - ease(r, 0.688, 0.919));
    // Thrown clear overhead: back and up until the head is under the clock.
    const thrown =
      beat.form === "cutter"
        ? ease(dt, -1.75, -0.85) * (1 - ease(dt, -0.55, 0.25))
        : beat.form === "popup"
          ? ease(dt, -3, -2.2) * (1 - ease(dt, -1.9, -1.1))
          : 0;
    const range = 4.4 + lift * (suplex ? 2 : 0.92) + (suplex ? 0.45 * fall : 0) + 0.85 * thrown;
    const pan = s * arc(beat)(u)[0];
    return {
      from: [x + range * Math.sin(pan), 2.59 + 0.706 * lift + 0.199 * fall, z + range * Math.cos(pan)],
      aim: [x, 0.9 + lift * (suplex ? 0.588 : 0.309) - fall * (suplex ? 0.434 : 0.21) + 0.23 * thrown, z],
    };
  }
  if (beat.key === "dropkick") {
    // Broadside for the double boot. Keep both backs in frame as
    // they fall apart, then move closer as they get to their knees.
    const dt = (u - beat.landing) * beat.length;
    const wide = ease(dt, -1.15, 0.04) * (1 - ease(dt, 1.24, 2.68));
    const down = ease(dt, -0.28, 0.24) * (1 - ease(dt, 1.12, 2.54));
    return {
      from: [x - s * (1.46 - 0.69 * wide), 2.31 - 0.44 * down, 4.08 + 0.88 * wide],
      aim: [x, 1.02 - 0.49 * down, 0],
    };
  }
  if (beat.attempt) {
    const z = (action[0].z + action[1].z) * 0.5;
    const flip = isFlip(beat);
    const low = flip
      ? ease(u, 0.29, 0.43) * (1 - ease(u, 0.66, 0.84))
      : beat.key === "cover"
        ? ease(u, 0.12, 0.335) * (1 - ease(u, 0.71, 0.907))
        : 0;
    const dolly = 0.26 * Math.sin(Math.PI * u);
    // The opponent ends up folded over the attacker's lap. Swing round
    // to the head end, past the raised boots, for a clear view of both
    // faces and of the count.
    if (flip)
      return {
        from: [x + s * (0.79 + 0.99 * low), 2.127 + 0.02 * low, z + 4.13 - 1.2 * low],
        aim: [x + s * 0.44 * low, 1.008 - 0.68 * low, z],
      };
    // From the head end, a little to the referee's side: both faces, the
    // shoulders on the mat and the hand that counts.
    return {
      from: [x + s * (0.79 + 1.62 * low), 2.127 - 0.12 * low, z + 4.13 - 1.72 * low - dolly * (1 - low)],
      aim: [x + s * 0.32 * low, 1.008 - 0.6 * low, z - 0.12 * low],
    };
  }
  if (beat.trade) {
    // Back far enough for the feet, square on to the two of them wherever the
    // fight has gone, and moving with it.
    const z = (action[0].z + action[1].z) * 0.5;
    const line = Math.atan2(action[1].z - action[0].z, Math.abs(action[1].x - action[0].x) + 0.3);
    const angle =
      beat.variant * 0.15 + 0.1 * Math.sin(clock * 0.61) - 0.42 * Math.sign(action[1].x - action[0].x) * line;
    const dist = 5.25;
    return {
      from: [x + Math.sin(angle) * dist, 2.32, 0.72 * z + Math.cos(angle) * dist],
      aim: [x, 0.83, 0.86 * z],
    };
  }
  const wide = beat.key === "rebound";
  const follow = wide ? ease(u, 0.403, 0.657) * (1 - ease(u, 0.813, 0.989)) : 0;
  // Wide enough for the run to the ropes, however far off they are.
  const dist = wide ? mix(7.46 + 0.8 * ring.corner, 4.44, follow) : 4.38;
  const angle = wide ? s * arc(beat)(u)[0] : beat.variant * 0.17 + 0.139 * Math.sin(clock * 0.87);
  return {
    from: [x + Math.sin(angle) * dist, wide ? 3.576 - 1.308 * follow : 2.162, Math.cos(angle) * dist],
    aim: [x, 1.02 - 0.115 * follow, 0],
  };
}
