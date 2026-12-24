// The barricade in its booked shape, the rails down to it from the ramp, and
// the people who work between it and the ring.
import {
  bays,
  bellTable,
  chair,
  chords,
  crossing,
  messageRuns,
  openings,
  parts,
  reach,
  slice,
  timekeeper,
} from "./hall-plan.mjs";
import { commentary, place } from "./hall-desks.mjs";
import { staff } from "./ringside-crowd.mjs";
import { ramp } from "./ringside-footwork.mjs";

const steel = 0x344051,
  rail = 0x7d8794;
// Half the width left open for the ramp.
export const lane = 1.95;

// What the barricade is made of. A company with little money has bare steel rails
// with its banner tied to a few of them. The next size up has padded walls printed
// in its colours, `screens` puts one long screen on the face of those and along
// the rails by the ramp, and `padded` is the plain navy wall. The printed wall and
// the rails keep places for whoever sponsors the barricade and for whoever
// presents the match in the ring.
export const barriers = ["rails", "padded", "printed", "screens"];
export function barricades(
  { box, panel: display, print },
  { shape, wall, accent, design, pitch = ramp.pitch },
  kind = "padded",
) {
  const lit = kind === "screens",
    bare = kind === "rails";
  // The lit faces, for whatever happens to them.
  const faces = [];
  // The panels are 21 cm thick with their padded face on the line.
  const middle = wall + 0.1;
  const clear = (x, z) => z > 0 || Math.abs(x) > lane;
  const panel = ({ x, z, angle, width }, along, i) => {
    const sx = Math.sin(angle),
      sz = Math.cos(angle);
    const put = (back, y, w, h, d, colour) => box(x - sx * back, y, z - sz * back, w, h, d, colour, angle);
    if (bare) {
      // A crowd barrier: a frame on two feet, filled with thin uprights.
      const wide = width - 0.07,
        many = Math.round(wide / 0.13);
      for (const y of [-0.075, -0.86]) put(0, y, wide, 0.042, 0.042, rail);
      for (let k = 0; k <= many; k++) {
        const at = (k / many - 0.5) * (wide - 0.03),
          end = k === 0 || k === many;
        const thick = end ? 0.04 : 0.016;
        box(x + sz * at, -0.47, z - sx * at, thick, 0.79, thick, rail, angle);
        if (end) box(x + sz * at, -1.005, z - sx * at, 0.05, 0.03, 0.42, rail, angle);
      }
      const banner = [null, "logo", "match", "sponsor"][i % 4];
      if (banner) print(banner, x - sx * 0.03, -0.47, z - sz * 0.03, wide * 0.86, 0.6, angle + Math.PI);
      return;
    }
    put(0, -0.594, width, 0.89, 0.21, 0x121b2d);
    put(0, -0.126, width - 0.022, 0.097, 0.263, 0x40495a);
    if (lit) {
      put(0.12, -0.55, width, 0.74, 0.05, 0x0a0e16);
      const face = 0.149;
      const lamps = { x: x - sx * face, y: -0.55, z: z - sz * face, width, height: 0.68 };
      display(lamps.x, lamps.y, lamps.z, width, lamps.height, angle + Math.PI, along);
      faces.push({ ...lamps, angle: angle + Math.PI, along });
      return;
    }
    if (kind === "printed") {
      const face = 0.113;
      print(
        ["logo", "sponsor", "logo", "match"][i % 4],
        x - sx * face,
        -0.6,
        z - sz * face,
        width - 0.03,
        0.82,
        angle + Math.PI,
      );
      return;
    }
    put(0.109, -0.452, width - 0.09, 0.51, 0.049, 0x1c273b);
    put(0.12, -0.76, width - 0.07, 0.035, 0.03, accent);
    put(0.12, -0.883, width - 0.18, 0.084, 0.038, steel);
  };
  const panels = [];
  const sharp = middle - shape.depth < 0.3;
  for (const bay of bays(shape, { wide: 1.9 })) {
    if (sharp && bay.to > bay.from) continue;
    for (const [a, b] of openings(bay, middle, clear))
      for (const chord of chords(slice(bay, a, b), middle, Math.PI / 12)) panels.push(chord);
  }
  const runs = messageRuns(panels);
  panels.forEach((one, i) => panel(one, runs[i], i));
  // A padded post closes each corner of a shape with straight sides.
  if (sharp)
    for (const { at, end, from, to } of parts(shape)) {
      if (end) continue;
      const a = (from + to) / 2,
        x = at[0] + Math.sin(a) * 0.11,
        z = at[1] + Math.cos(a) * 0.11;
      if (bare) continue;
      box(x, -0.56, z, 0.26, 0.94, 0.26, 0x1a2438, a);
      box(x, -0.07, z, 0.31, 0.09, 0.31, 0x40495a, a);
      box(x - Math.sin(a) * 0.12, -0.45, z - Math.cos(a) * 0.12, 0.07, 0.6, 0.04, accent, a);
    }
  // Rails run back up beside the ramp, rising with it if it rises. A level aisle
  // has them all the way to the stage, and a runway stands clear of the crowd.
  if (design?.ramp === "runway") return faces;
  const front = crossing(shape, middle, lane),
    back = pitch ? 10 : 14.2;
  const slope = pitch ? Math.atan(0.735 / (back - front)) : 0,
    length = (back - front) / Math.cos(slope);
  const top = -0.126 + (length * Math.sin(slope)) / 2,
    mid = -(front + back) / 2;
  for (const d of [-1, 1]) {
    if (bare) {
      const many = Math.round((back - front) / 0.16);
      for (const y of [0.05, -0.74]) box(lane * d, top + y, mid, 0.042, 0.042, length, rail, 0, slope);
      for (let k = 0; k <= many; k++) {
        const at = ((back - front) * k) / many,
          foot = -0.126 + at * Math.tan(slope);
        const thick = k % 12 === 0 ? 0.045 : 0.016;
        box(lane * d, foot - 0.345, -front - at, thick, 0.79, thick, rail);
        if (k % 12 === 0) box(lane * d, (foot - 0.74 - 1.03) / 2, -front - at, 0.05, foot + 0.29, 0.05, rail);
      }
      continue;
    }
    box(lane * d, top - Math.cos(slope), mid - Math.sin(slope), 0.13, 2, length, 0x121b2d, 0, slope);
    box(lane * d, top, mid, 0.193, 0.097, length, 0x40495a, 0, slope);
    if (lit)
      display(
        (lane - 0.07) * d,
        top - 0.36,
        mid - 0.01,
        length - 0.1,
        0.54,
        (-d * Math.PI) / 2,
        0,
        -d * slope,
      );
    else box((lane - 0.07) * d, top - 0.19, mid - 0.036, 0.019, 0.037, length, accent, 0, slope);
    for (let i = 0; i <= 4; i++) {
      const at = ((back - front) * i) / 4,
        height = 0.95 + at * Math.tan(slope);
      // Uprights stay behind the screens.
      box(lane * d, height / 2 - 1.03, -front - at, lit ? 0.12 : 0.19, height, 0.084, steel);
    }
  }
  return faces;
}

// A camera crew works the foot of the ramp and security faces the crowd at the
// barricade.
export function ringside(scene, set, audience, room) {
  const { box, plate } = set;
  const seated = [],
    standing = [];
  // Seeds the crowd shader turns into a bare head and a shirt collar.
  const looks = [0.061, 0.187, 0.326, 0.452, 0.633, 0.781, 0.904];
  const suits = [0x1a1f2b, 0x272e3c, 0x14171e];
  function table({ x, z, heading, length, crew }, bell) {
    // Away from the ring, then along the table.
    const at = (more, along) => place({ x, z, heading }, more, along);
    const [cx, cz] = at(0, 0);
    box(cx, -0.64, cz, length, 0.78, 0.7, 0x0b111c, heading);
    box(cx, -0.24, cz, length + 0.06, 0.04, 0.76, 0x2a3240, heading);
    const [px, pz] = at(-0.36, 0);
    plate(px, -0.66, pz, length - 0.1, 0.56, heading + Math.PI);
    for (let i = 0; i < crew; i++) {
      const along = (i - (crew - 1) / 2) * (length / crew);
      const [mx, mz] = at(0.08, along);
      box(mx, -0.09, mz, 0.42, 0.27, 0.035, 0x1b2230, heading);
      const [gx, gz] = at(0.1, along);
      box(gx, -0.09, gz, 0.38, 0.23, 0.01, 0x79a7d8, heading);
      const [sx, sz] = at(chair, along);
      seated.push({
        x: sx,
        y: -1.03,
        z: sz,
        facing: heading + Math.PI,
        shirt: suits[i % 3],
        look: looks[(i * 3 + crew) % looks.length],
      });
    }
    if (bell) {
      const [bx, bz] = at(-0.1, length / 2 - 0.22);
      box(bx, -0.2, bz, 0.2, 0.05, 0.2, 0x2a3240, heading);
      box(bx, -0.12, bz, 0.13, 0.11, 0.13, 0xd2a43c, heading);
    }
  }
  const desk = commentary(room);
  if (desk) table(desk, false);
  table({ ...timekeeper, x: bellTable(room.shape, room.wall), z: 0 }, true);
  // Shoulder cameras either side of the foot of the ramp.
  const { shape, wall } = room;
  for (const d of [-1, 1]) {
    const x = d * 2.55,
      z = -Math.min(5.35, crossing(shape, wall, 2.9) - 0.3);
    const facing = Math.atan2(-x, -z);
    standing.push({ x, y: -1.03, z, facing, shirt: 0x111318, look: looks[d > 0 ? 1 : 4] });
    const fx = Math.sin(facing),
      fz = Math.cos(facing);
    box(x + fz * 0.21 + fx * 0.12, 0.5, z - fx * 0.21 + fz * 0.12, 0.17, 0.21, 0.52, 0x15181e, facing);
    box(x + fz * 0.21 + fx * 0.4, 0.5, z - fx * 0.21 + fz * 0.4, 0.1, 0.1, 0.06, 0x3c4656, facing);
  }
  // Security at the barricade, backs to the ring, clear of both sides a fight
  // can spill out over and of the ring steps.
  for (const [i, degrees] of [-45, 64].entries()) {
    const a = (degrees * Math.PI) / 180,
      r = reach(shape, wall, a) - 0.36;
    standing.push({
      x: Math.sin(a) * r,
      y: -1.03,
      z: Math.cos(a) * r,
      facing: a - 0.12,
      shirt: 0x0f1013,
      look: looks[5 + i],
    });
  }
  staff(scene, audience, seated, false);
  staff(scene, audience, standing, true);
}
