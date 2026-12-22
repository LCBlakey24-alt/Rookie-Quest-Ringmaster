// The set around the entrance: what stands either side of the door, on the
// wings of the stage and round the event's sign, and what the ramp is covered
// with. Every style fills the same footprint, so the door, the walk, the
// screens, the pyro and the cameras work the same in every room.
import * as T from "../vendor/three/three.module.min.js";
import { ramp } from "./ringside-footwork.mjs";

const white = 0xe6f6ff,
  steel = 0x344051,
  deck = 0.27;
// The bottom edge of the main screen, on top of the door's header.
export const screenBase = 3.71;
const shade = (colour, level) => new T.Color(colour).multiplyScalar(level);
// A fixed spread of tones, so planks are not all one colour.
const tone = (i) => 0.86 + 0.28 * ((i * 0.618) % 1);

const gold = 0xc99b3c,
  gilt = 0xf0cf82,
  bronze = 0x5f431a,
  oak = 0x7d5938,
  pine = 0xa67c50,
  alloy = 0x8e9bab,
  bulb = 0xfff0cf;

// The splayed wings step down from the wall toward the crowd. `rising` turns
// that round for a stadium, up to a canopy over the screen.
function wingAt(room, screen, d, i) {
  const peak = screenBase + room.portalWidth * 0.436;
  const rise = screenBase + screen.height + 0.5 - (peak - 0.25);
  const height =
    room.look.stage === "rising"
      ? peak - 0.54 + (rise * i) / Math.max(1, room.wings - 1)
      : peak - 0.54 - i * 0.46;
  return {
    x: d * (room.portalWidth / 2 + 0.4 + i * 0.866),
    z: -16 + i * 0.506,
    height,
    top: height + 0.29,
    yaw: -d * 0.52,
  };
}

// Boxes in a wing's own directions: across it, up, and out toward the ring.
export function local({ box, flare }, { x, z, yaw }) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return {
    put: (across, y, out, w, h, depth, colour, roll = 0, pitch = 0) =>
      box(x + across * c + out * s, y, z - across * s + out * c, w, h, depth, colour, yaw, pitch, roll),
    glow: (across, y, out, size) => flare(x + across * c + out * s, y, z - across * s + out * c, size),
  };
}

// A can lamp facing the ring, with its lens and halo.
function can({ put, glow }, across, y, out, size = 1.5) {
  put(across, y, out, 0.28, 0.28, 0.34, 0x10161f);
  put(across, y, out + 0.18, 0.19, 0.19, 0.03, white);
  glow(across, y, out + 0.24, size);
}

// LED slabs: the arena's, and a stadium's.
function ledWing({ box, flare }, { trim, accent }, { x, z, height, yaw }, d, i) {
  box(x, height / 2 - 0.37, z, 0.94, height + 1.32, 0.65, 0x101b30, yaw);
  for (const v of [-1, 1])
    box(
      x + d * v * 0.345,
      height / 2 + 0.286,
      z + 0.44 + v * 0.2,
      0.05,
      height,
      0.071,
      v > 0 ? trim : accent,
      yaw,
    );
  for (let k = 0; k < 19; k++) {
    const y = 0.46 + ((height - 0.32) * k) / 19;
    box(
      x,
      y,
      z + 0.413,
      0.548,
      height * 0.027,
      0.085,
      k % 5 === i ? white : (i + k) % 4 ? 0x2b4867 : accent,
      yaw,
    );
  }
  flare(x, height + 0.14, z + 0.51, 2.34);
}

// Open aluminium towers with lamps on them, and cloth banners between.
function trussWing(set, { look, trim, accent }, wing, d, i) {
  const at = local(set, wing),
    { put } = at;
  const tall = wing.top - deck;
  if (i % 2) {
    const drop = tall - 0.55,
      mid = wing.top - 0.12 - drop / 2;
    for (const v of [-1, 1]) put(v * 0.42, deck + tall / 2, 0, 0.05, tall, 0.05, alloy);
    put(0, wing.top - 0.08, 0.02, 0.94, 0.06, 0.06, alloy);
    put(0, mid, 0.05, 0.76, drop, 0.03, look.seats);
    for (const [y, h, colour] of [
      [0.36, 0.07, 0xe8e2d0],
      [0.29, 0.03, trim],
      [-0.29, 0.03, trim],
      [-0.36, 0.07, 0xe8e2d0],
    ])
      put(0, mid + y * drop, 0.075, 0.76, h, 0.02, colour);
    // A diamond in the middle of the cloth.
    put(0, mid, 0.075, 0.36, 0.36, 0.02, 0xe8e2d0, Math.PI / 4);
    put(0, mid, 0.09, 0.24, 0.24, 0.02, accent, Math.PI / 4);
    return;
  }
  const bays = Math.max(3, Math.round(tall / 0.58)),
    bay = tall / bays,
    lean = Math.atan2(0.6, bay);
  for (const v of [-1, 1])
    for (const out of [-0.24, 0.24]) put(v * 0.3, deck + tall / 2, out, 0.065, tall, 0.065, alloy);
  for (let k = 0; k <= bays; k++)
    for (const out of [-0.24, 0.24]) put(0, deck + k * bay, out, 0.6, 0.04, 0.04, shade(alloy, 0.8));
  for (let k = 0; k < bays; k++)
    for (const [out, turn] of [
      [0.24, k % 2 ? 1 : -1],
      [-0.24, k % 2 ? -1 : 1],
    ])
      put(
        0,
        deck + (k + 0.5) * bay,
        out,
        0.035,
        Math.hypot(0.6, bay),
        0.035,
        shade(alloy, 0.72),
        turn * lean,
      );
  put(0, deck + 0.04, 0, 0.9, 0.08, 0.72, 0x1a222d);
  for (const y of [0.42, 0.7, 1]) can(at, 0, deck + (tall - 0.2) * y, 0.42, y === 1 ? 2.1 : 1.35);
}

// Painted plywood flats with a row of bulbs along the edge.
function timberWing(set, { look, accent }, wing, d, i) {
  const at = local(set, wing),
    { put } = at;
  const tall = wing.top - deck;
  for (let k = 0; k < 5; k++)
    put((k - 2) * 0.18, deck + tall / 2, 0.1, 0.172, tall, 0.06, shade(oak, tone(k + 5 * i)));
  for (const v of [-1, 1]) put(v * 0.46, deck + tall / 2, 0.13, 0.08, tall, 0.12, pine);
  for (const y of [0.05, tall * 0.42, tall - 0.05]) put(0, deck + y, 0.14, 1, 0.1, 0.12, pine);
  // Cross braces below the rail, and a painted panel above it.
  const low = tall * 0.42 - 0.15,
    lean = Math.atan2(0.82, low);
  for (const v of [-1, 1])
    put(
      0,
      deck + 0.1 + low / 2,
      0.145,
      0.07,
      Math.hypot(0.82, low) - 0.06,
      0.05,
      shade(pine, 0.82),
      v * lean,
    );
  const high = tall * 0.58 - 0.2,
    mid = deck + tall * 0.71;
  put(0, mid, 0.145, 0.78, high, 0.03, look.seats);
  put(0, mid, 0.165, 0.5, 0.5, 0.02, 0xefe3c4, Math.PI / 4);
  put(0, mid, 0.18, 0.34, 0.34, 0.02, accent, Math.PI / 4);
  const count = Math.round((tall * 0.58) / 0.34);
  for (let k = 0; k <= count; k++)
    for (const v of [-1, 1]) {
      const y = deck + tall * 0.42 + (tall * 0.58 * k) / count;
      put(v * 0.46, y, 0.22, 0.075, 0.075, 0.06, bulb);
      at.glow(v * 0.46, y, 0.27, 0.5);
    }
}

// Gilded fluted columns, with a swagged curtain between each pair.
function gildedWing(set, room, wing, d, i) {
  const at = local(set, wing),
    { put } = at;
  const tall = wing.top - deck;
  if (i % 2) {
    set.curtain(wing.x, deck + tall / 2, wing.z + 0.08, 1.02, tall, wing.yaw);
    put(0, wing.top - 0.2, 0.12, 1.02, 0.42, 0.12, 0x5e131f);
    // A scalloped fringe: three shallow drops.
    for (let k = 0; k < 3; k++) {
      put((k - 1) * 0.33, wing.top - 0.45, 0.13, 0.3, 0.09, 0.1, 0x7a1c2a);
      put((k - 1) * 0.33, wing.top - 0.51, 0.14, 0.27, 0.035, 0.1, gold);
    }
    put(0, wing.top + 0.02, 0.12, 1.06, 0.07, 0.18, gold);
    put(0, deck + tall * 0.38, 0.15, 0.9, 0.06, 0.05, gold);
    return;
  }
  put(0, deck + 0.24, 0.05, 0.76, 0.48, 0.7, bronze);
  put(0, deck + 0.5, 0.05, 0.8, 0.07, 0.74, gold);
  put(0, deck + 0.59, 0.05, 0.66, 0.11, 0.6, gilt);
  const from = deck + 0.64,
    to = wing.top - 0.38;
  put(0, (from + to) / 2, 0.05, 0.54, to - from, 0.5, shade(gold, 0.62));
  for (let k = 0; k < 6; k++)
    put((k - 2.5) * 0.09, (from + to) / 2, 0.31, 0.042, to - from - 0.06, 0.03, k % 2 ? gilt : gold);
  put(0, to + 0.06, 0.05, 0.62, 0.12, 0.58, gilt);
  put(0, to + 0.19, 0.05, 0.7, 0.14, 0.64, gold);
  put(0, to + 0.31, 0.05, 0.8, 0.1, 0.72, gilt);
  // A brass uplight at the foot of the column.
  put(0, deck + 0.1, 0.6, 0.3, 0.16, 0.22, gold);
  put(0, deck + 0.19, 0.6, 0.22, 0.03, 0.16, bulb);
  at.glow(0, deck + 0.26, 0.62, 1.5);
}

// Pipe and drape, with a lamp on a stand in front.
function drapeWing(set, room, wing) {
  const at = local(set, wing),
    { put } = at;
  const tall = wing.top - deck - 0.5;
  set.curtain(wing.x, deck + tall / 2, wing.z + 0.02, 1.05, tall, wing.yaw);
  for (const v of [-1, 1]) {
    put(v * 0.54, deck + tall / 2, 0, 0.055, tall + 0.1, 0.055, alloy);
    put(v * 0.54, deck + 0.03, 0.05, 0.36, 0.05, 0.42, 0x1a222d);
  }
  put(0, deck + tall + 0.03, 0.02, 1.12, 0.05, 0.05, alloy);
  put(0, deck + 1.35, 0.55, 0.05, 2.7, 0.05, 0x1d2530);
  for (const v of [-1, 0, 1]) put(v * 0.14, deck + 0.28, 0.55, 0.03, 0.62, 0.03, 0x1d2530, v * 0.5);
  put(0, deck + 2.72, 0.55, 0.72, 0.05, 0.05, 0x1d2530);
  for (const v of [-1, 1]) can(at, v * 0.26, deck + 2.6, 0.6, 1.7);
}

// Columns of speakers off the outer towers, and a truss canopy from one side
// to the other over the screen.
function stadiumRig(set, room, screen) {
  const last = room.wings - 1;
  const outer = wingAt(room, screen, 1, last);
  for (const d of [-1, 1]) {
    const { put } = local(set, wingAt(room, screen, d, last));
    for (let k = 0; k < 9; k++) {
      const bend = 0.035 * k * k * 0.12;
      const y = outer.top - 0.5 - k * 0.31;
      put(d * 0.1, y, 0.82 - bend, 0.8, 0.28, 0.46, k % 2 ? 0x141a24 : 0x1b2330, 0, 0.03 * k);
      put(d * 0.1, y, 1.06 - bend, 0.7, 0.035, 0.02, steel, 0, 0.03 * k);
    }
    put(d * 0.1, outer.top - 0.24, 0.5, 0.5, 0.1, 0.9, steel);
  }
  const y = outer.top + 0.12,
    half = outer.x - 0.1,
    bays = Math.round((2 * half) / 0.9),
    run = (2 * half) / bays;
  for (const up of [0, 0.62])
    for (const out of [-0.28, 0.28]) set.box(0, y + up, outer.z + out, 2 * half + 0.5, 0.09, 0.09, 0x54637a);
  for (let k = 0; k < bays; k++) {
    const x = -half + (k + 0.5) * run,
      lean = (k % 2 ? 1 : -1) * Math.atan2(0.62, run);
    for (const out of [-0.28, 0.28])
      set.box(x, y + 0.31, outer.z + out, Math.hypot(run, 0.62), 0.05, 0.05, steel, 0, 0, lean);
    if (k % 3 === 1) {
      set.box(x, y - 0.2, outer.z, 0.3, 0.3, 0.34, 0x10161f);
      set.box(x, y - 0.2, outer.z + 0.18, 0.2, 0.2, 0.03, white);
      set.flare(x, y - 0.2, outer.z + 0.24, 1.7);
    }
  }
}

// Either side of the door, and the flats behind the portrait banners.
const doors = {
  led({ box, flare }, { trim, accent }, d, side) {
    box((1.77 + side / 2) * d, 1.87, -17.05, side, 3.19, 0.67, 0x0b1324);
    box(2.02 * d, 1.87, -16.58, 0.49, 3.2, 0.44, steel);
    box(2.02 * d, 1.87, -16.33, 0.346, 3.2, 0.085, 0x081222);
    for (const x of [1.81, 2.23]) box(x * d, 1.87, -16.29, 0.044, 3.2, 0.106, accent);
    for (let i = 0; i < 7; i++) {
      const y = 0.57 + i * 0.44;
      box(d * 2.02, y, -16.23, 0.259, 0.244, 0.128, 0x192538);
      box(d * 2.02, y, -16.15, 0.155, 0.147, 0.074, white);
      flare(d * 2.02, y, -16.087, 1.53);
      for (const v of [-1, 1])
        box(
          d * (2.26 + side * 0.44),
          y + v * 0.1,
          -16.64,
          side - 0.58,
          0.046,
          0.09,
          i % 3 ? trim : accent,
          0,
          0,
          d * v * 0.16,
        );
    }
  },
  timber({ box, flare }, { look }, d, side) {
    const planks = Math.round(side / 0.21);
    for (let k = 0; k < planks; k++) {
      const x = 1.77 + ((k + 0.5) * side) / planks;
      box(x * d, 1.87, -17.02, side / planks - 0.012, 3.19, 0.62, shade(oak, 0.85 * tone(k)));
    }
    for (const y of [0.42, 3.3]) box((1.77 + side / 2) * d, y, -16.69, side, 0.14, 0.09, pine);
    box(2.02 * d, 1.87, -16.55, 0.49, 3.2, 0.4, look.seats);
    for (const x of [1.8, 2.24]) box(x * d, 1.87, -16.31, 0.06, 3.2, 0.1, pine);
    for (let i = 0; i < 9; i++) {
      const y = 0.5 + i * 0.35;
      box(d * 2.02, y, -16.32, 0.2, 0.2, 0.06, shade(look.seats, 0.5));
      box(d * 2.02, y, -16.26, 0.11, 0.11, 0.07, bulb);
      flare(d * 2.02, y, -16.2, 0.82);
    }
  },
  gilded({ box, flare }, room, d, side) {
    const middle = (1.77 + side / 2) * d;
    box(middle, 1.87, -17.05, side, 3.19, 0.67, 0x4a0f1a);
    // A picture-frame moulding on the flat.
    const inner = (2.36 + (side - 0.7) / 2) * d;
    for (const [y, h] of [
      [0.5, 0.06],
      [3.24, 0.06],
    ])
      box(inner, y, -16.7, side - 0.72, h, 0.05, gold);
    for (const v of [-1, 1]) box(inner + (v * (side - 0.78)) / 2, 1.87, -16.7, 0.06, 2.8, 0.05, gold);
    box(2.02 * d, 1.87, -16.55, 0.49, 3.2, 0.4, shade(gold, 0.6));
    for (let k = 0; k < 5; k++)
      box((1.84 + k * 0.09) * d, 1.95, -16.33, 0.045, 2.72, 0.05, k % 2 ? gold : gilt);
    box(2.02 * d, 0.42, -16.5, 0.6, 0.3, 0.52, bronze);
    box(2.02 * d, 3.42, -16.5, 0.6, 0.14, 0.52, gilt);
    for (const y of [1.1, 2.05, 3]) {
      box(d * 2.02, y - 0.1, -16.25, 0.2, 0.07, 0.16, gold);
      box(d * 2.02, y, -16.24, 0.11, 0.17, 0.1, bulb);
      flare(d * 2.02, y + 0.02, -16.16, 1.45);
    }
  },
  drapes({ box, flare, curtain }, room, d, side) {
    curtain((1.77 + side / 2) * d, 1.87, -16.8, side, 3.19, 0);
    for (const x of [1.79, 1.77 + side]) box(x * d, 1.9, -16.7, 0.06, 3.3, 0.06, alloy);
    box((1.77 + side / 2) * d, 3.5, -16.7, side, 0.05, 0.05, alloy);
    box(2.02 * d, 1.75, -16.4, 0.05, 2.96, 0.05, 0x1d2530);
    box(2.02 * d, 0.3, -16.4, 0.5, 0.05, 0.44, 0x1d2530);
    for (const y of [1.55, 2.35, 3.15]) {
      box(d * 2.02, y, -16.32, 0.26, 0.26, 0.32, 0x10161f);
      box(d * 2.02, y, -16.15, 0.17, 0.17, 0.03, white);
      flare(d * 2.02, y, -16.09, 1.5);
    }
  },
};

// Round the event's sign.
const surrounds = {
  // Bulbs all the way round, like a cinema sign.
  timber({ box, flare }, { width, height }) {
    const mid = screenBase + height / 2;
    for (const v of [-1, 1]) {
      box(0, mid + v * (height / 2 + 0.07), -16.7, width + 0.36, 0.16, 0.2, pine);
      box(v * (width / 2 + 0.09), mid, -16.7, 0.18, height + 0.1, 0.2, pine);
    }
    const light = (x, y) => {
      box(x, y, -16.57, 0.085, 0.085, 0.06, bulb);
      flare(x, y, -16.52, 0.58);
    };
    const across = Math.round(width / 0.42),
      up = Math.round(height / 0.42);
    for (let k = 0; k <= across; k++)
      for (const v of [-1, 1]) light((k / across - 0.5) * (width + 0.18), mid + v * (height / 2 + 0.07));
    for (let k = 1; k < up; k++)
      for (const v of [-1, 1]) light(v * (width / 2 + 0.09), mid + (k / up - 0.5) * (height + 0.14));
    // And along the header over the door.
    for (let k = 0; k <= 10; k++) {
      const x = (k / 10 - 0.5) * 3.5;
      box(x, 3.55, -16.4, 0.09, 0.09, 0.06, bulb);
      flare(x, 3.55, -16.35, 0.6);
    }
  },
  // A gilt frame under a stepped cornice and crest.
  gilded({ box, flare }, { width, height }, roof) {
    const top = screenBase + height,
      mid = screenBase + height / 2;
    for (const v of [-1, 1]) {
      box(v * (width / 2 + 0.12), mid, -16.72, 0.2, height + 0.1, 0.22, gold);
      box(v * (width / 2 + 0.05), mid, -16.62, 0.05, height, 0.06, gilt);
    }
    box(0, screenBase - 0.06, -16.62, width + 0.4, 0.1, 0.24, gilt);
    let y = top + 0.02;
    for (const [w, h, depth, colour] of [
      [width + 0.44, 0.1, 0.3, gilt],
      [width + 0.7, 0.16, 0.46, gold],
      [width + 0.86, 0.07, 0.56, gilt],
      [2.6, 0.22, 0.36, bronze],
      [1.7, 0.2, 0.36, gold],
      [0.8, 0.2, 0.36, gilt],
    ]) {
      if (y + h > roof - 0.1) break;
      box(0, y + h / 2, -16.78, w, h, depth, colour);
      y += h;
    }
    for (const v of [-1, 1]) flare(v * (width / 2 + 0.12), top + 0.42, -16.5, 0.9);
  },
};

const wings = {
  led: ledWing,
  rising: ledWing,
  truss: trussWing,
  timber: timberWing,
  gilded: gildedWing,
  drapes: drapeWing,
};
export const stageStyles = Object.keys(wings);

export function stageSet(set, room, screen) {
  const { look, portalWidth, wings: count, roof } = room;
  const style = look.stage;
  const door = doors[style] ?? doors.led;
  for (const d of [-1, 1]) {
    door(set, room, d, portalWidth / 2 - 1.77);
    for (let i = 0; i < count; i++) wings[style](set, room, wingAt(room, screen, d, i), d, i);
    // A strip screen with the show's name across the wings.
    if (count > 2 && style !== "gilded") {
      const x = d * ((portalWidth + (count - 1) * 0.866) / 2),
        z = -15.22 + (count - 1) * 0.253;
      set.box(x, 2.49, z, count * 0.96, 1.14, 0.12, steel, -d * 0.52);
      set.panel(x, 2.49, z + 0.106, count * 0.94, 1.034, -d * 0.52);
    }
  }
  surrounds[style]?.(set, screen, roof);
  if (style === "rising") stadiumRig(set, room, screen);
}

// The walls either side of the stage in the smaller rooms. `from` is where
// the straight side walls begin. Each finish stays within 20 cm of the wall.
const finishes = {
  // Padded gym walls with a painted stripe, and wall bars.
  drapes(run, { trim }) {
    run(1.22, (put) => {
      put(0, 0.1, 1.16, 2.1, 0.12, 0x27517f);
      put(0, 1.19, 1.16, 0.05, 0.13, 0x3f6fa3);
    });
    run(3.7, (put, k) => {
      if (k % 2) return;
      for (const v of [-1, 1]) put(v * 0.9, 2.9, 0.09, 2.9, 0.12, pine);
      for (let i = 0; i < 9; i++) put(0, 1.62 + i * 0.32, 1.8, 0.05, 0.09, pine);
    });
    run(1.22, (put) => put(0, 4.72, 1.23, 0.14, 0.03, trim));
  },
  // Timber wainscot under a rail, with framed bills from past shows.
  timber(run, { look, accent }) {
    run(0.62, (put, k) => {
      put(0, 0.15, 0.58, 2.36, 0.07, shade(oak, 0.8 * tone(k)));
      put(0, 0.2, 0.36, 1.7, 0.1, shade(oak, 0.62 * tone(k + 3)));
    });
    run(1.24, (put) => {
      put(0, 1.38, 1.26, 0.1, 0.14, pine);
      put(0, -0.92, 1.26, 0.2, 0.12, shade(oak, 0.6));
    });
    run(1.9, (put, k) => {
      const paper = [0xe5d6b0, look.seats, 0xd9c391][k % 3];
      put(0, 2.95, 1.02, 1.42, 0.06, shade(oak, 0.5));
      put(0, 2.95, 0.88, 1.28, 0.09, paper);
      put(0, 3.36, 0.7, 0.16, 0.11, k % 3 === 1 ? 0xe5d6b0 : 0x5b2020);
      put(0, 2.88, 0.46, 0.56, 0.11, k % 2 ? accent : 0x2b3a52);
      put(0, 2.44, 0.62, 0.07, 0.11, 0x2a1a10);
    });
  },
  // Brick piers, padding in the seats' colour and hanging title banners.
  truss(run, { look, trim, accent }) {
    run(1.22, (put) => {
      put(0, 0.05, 1.17, 2.0, 0.12, shade(look.seats, 0.7));
      put(0, 1.08, 1.17, 0.06, 0.13, 0xe8e2d0);
    });
    run(0.61, (put, k) => {
      // Alternate courses, enough to read as brickwork from the ring.
      for (let i = 0; i < 9; i++) if ((i + k) % 2) put(0, 1.5 + i * 0.62, 0.56, 0.27, 0.02, 0x7d3f35);
    });
    run(2.1, (put, k) => {
      const cloth = k % 2 ? accent : look.seats;
      put(0, 5.72, 1.3, 0.07, 0.12, alloy);
      put(0, 4.65, 1.18, 2.1, 0.08, cloth);
      put(0, 5.36, 1.18, 0.1, 0.1, 0xe8e2d0);
      put(0, 3.86, 1.18, 0.1, 0.1, trim);
      put(0, 4.6, 0.6, 0.6, 0.1, k % 2 ? 0x1b2440 : 0xe8e2d0);
    });
  },
  // Crimson panels in gilt mouldings.
  gilded(run) {
    run(2.05, (put) => {
      for (const [y, h] of [
        [0.25, 2],
        [3.6, 3.8],
      ]) {
        put(0, y, 1.72, h, 0.05, 0x5a1420);
        for (const v of [-1, 1]) {
          put(v * 0.8, y, 0.05, h - 0.16, 0.09, gold);
          put(0, y + v * (h / 2 - 0.1), 1.64, 0.05, 0.09, gold);
        }
      }
      put(0, 1.42, 2.06, 0.14, 0.16, gilt);
      put(0, 5.72, 2.06, 0.18, 0.18, gold);
    });
  },
};
export function wallFinish({ box }, room, from) {
  const finish = finishes[room.look.stage];
  if (!finish) return;
  // Lay a repeat of `step` metres along the back wall beyond the stage and
  // down each side wall. `put` works along the wall, up and off it.
  const lengths = [];
  for (const d of [-1, 1]) {
    const inner = room.stageWidth / 2 + 0.15;
    if (inner < 9.6) lengths.push([(d * (inner + 10.1)) / 2, -19.8, 10.1 - inner, 0]);
    lengths.push([d * 10.17, -(from + 19.75) / 2, 19.75 - from, (-d * Math.PI) / 2]);
  }
  const run = (step, draw) => {
    for (const [x, z, length, yaw] of lengths) {
      const count = Math.floor(length / step),
        gap = length / Math.max(1, count);
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      for (let k = 0; k < count; k++) {
        const along = (k + 0.5) * gap - length / 2;
        const put = (a, y, w, h, depth, colour) => {
          if (y + h / 2 > room.roof - 0.1) return;
          const across = along + a,
            out = depth / 2;
          box(x + across * c + out * s, y, z - across * s + out * c, w, h, depth, colour, yaw);
        };
        draw(put, k);
      }
    }
  };
  finish(run, room);
}

// Curtains hang in the room's own cloth: the colour of a fold in shadow and
// how much each channel gains in the light.
export const cloths = {
  navy: [3, 6, 13, 35, 45, 62],
  crimson: [26, 6, 9, 190, 26, 42],
  green: [5, 12, 9, 28, 78, 52],
  grey: [10, 12, 15, 52, 57, 64],
};

// What covers the ramp and the landing. Steel tread plate is drawn by the
// venue; these are the softer or cheaper ones.
export const walkways = ["steel", "carpet", "boards", "matting"];
export function walkway(style, surface) {
  let seed = 23;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const map = surface(512, 512, (c, w, h) => {
    if (style === "carpet") {
      c.fillStyle = "#7c1220";
      c.fillRect(0, 0, w, h);
      // Pile: short vertical flecks, lighter and darker.
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = next() < 0.5 ? "#5a0a1566" : "#a3283866";
        c.fillRect(next() * w, next() * h, 1.5, 2 + 4 * next());
      }
      for (const x of [0.15, 0.85]) {
        c.fillStyle = "#d8b25a";
        c.fillRect(x * w - 7, 0, 14, h);
        c.fillStyle = "#5a0a15";
        c.fillRect(x * w - 2, 0, 4, h);
      }
    } else if (style === "boards") {
      const count = 24,
        board = h / count;
      for (let k = 0; k < count; k++) {
        const t = 0.8 + 0.34 * next();
        c.fillStyle = `rgb(${104 * t}, ${74 * t}, ${47 * t})`;
        c.fillRect(0, k * board, w, board);
        for (let i = 0; i < 14; i++) {
          c.fillStyle = "#2a1a0e30";
          c.fillRect(next() * w, k * board + next() * board, 30 + 90 * next(), 1);
        }
        c.fillStyle = "#1a0f07";
        c.fillRect(0, k * board, w, 2);
        // A strip of grip tape on every fourth board.
        if (k % 4 === 1) {
          c.fillStyle = "#14161acc";
          c.fillRect(w * 0.13, k * board + board * 0.25, w * 0.74, board * 0.5);
        }
      }
    } else {
      // Interlocking rubber gym mats.
      c.fillStyle = "#30353d";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 5200; i++) {
        c.fillStyle = next() < 0.5 ? "#23272d80" : "#4a515c66";
        c.fillRect(next() * w, next() * h, 2, 2);
      }
      c.fillStyle = "#15181c";
      for (const x of [0.25, 0.5, 0.75]) c.fillRect(x * w - 1.5, 0, 3, h);
      for (let y = 0; y < h; y += h / 4) c.fillRect(0, y, w, 3);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(1, (ramp.end - ramp.edge) / 3.6);
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, metalness: 0, roughness: style === "carpet" ? 0.96 : 0.78 });
}
