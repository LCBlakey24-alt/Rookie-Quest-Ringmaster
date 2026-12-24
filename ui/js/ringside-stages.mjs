// The ready-made stages: whole sets that go round the doorway in place of the
// building's own. Each is a fictional design with a shape of its own, and each
// fits the width and height the building gives it, from a school gym to a
// stadium. The door, the main screen and the walk are the same for all of them.
//
// A set works in the stage's axes, the ring towards +Z and the deck at 0.27.
// The opening is 1.77 m either side of the middle and 3.4 m high. The main
// screen hangs over it from 3.71 m, at z -16.7. `place` holds:
//   wide    half the width of the deck
//   portal  half the width of the header over the door
//   screen  half the width of the main screen, and `top` its upper edge
//   high    how tall a set may stand here
//   trim    the room's light colour, and `accent` the show's
//   built   "all" when the scenery is made of screens, "crest" for the middle
//   letters the company's initials
//   turning(name, at, build, move) for a part that moves with the clock
import { concerts } from "./ringside-concerts.mjs";
import { aimAt, lampAt } from "./lamp-plan.mjs";
import { assemble } from "./ringside-build.mjs";
import { plus } from "./stage-build.mjs";
import { classics } from "./stage-classics.mjs";
import { ideas } from "./stage-ideas.mjs";
import { dress, eventSets, rig } from "./event-stages.mjs";

const deck = 0.27,
  header = 3.41;
const { PI, sin, cos, max, min, round, floor, abs } = Math;
const both = (draw) => [-1, 1].forEach(draw);
const mix = (a, b, t) => a + (b - a) * t;
const steps = (from, to, gap) => {
  const count = max(1, round(abs(to - from) / gap));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
};
// A fixed spread of numbers from nought to one.
const vary = (i) => (i * 0.61803 + 0.137) % 1;

const black = 0x0c1018,
  iron = 0x3a4556,
  alloy = 0x9aa7b8,
  gold = 0xc99b3c,
  gilt = 0xf0cf82,
  white = 0xf2f6ff;

// Solid walls from the opening to the end of the header, set back so that
// hired banners can hang on them.
function flanks(kit, { portal }, colour, o, to = portal) {
  both((d) =>
    kit.box((d * (1.77 + to)) / 2, (deck + header) / 2, -16.76, to - 1.77, header - deck, 0.62, colour, o),
  );
}
// A can lamp facing the ring.
function can(kit, x, y, z, size = 1.4, o = {}) {
  kit.column(x, y, z, 0.14, 0.34, 0x141a24, { pitch: PI / 2, seg: 10, ...o });
  kit.column(x, y, z + 0.18, 0.11, 0.03, white, { pitch: PI / 2, seg: 10, glow: 1, tinted: 0.5, ...o });
  kit.flare(x, y, z + 0.26, size);
}
const tube = (tinted = 1) => ({ finish: "tube", tinted, seg: 8 });

// An outline as a run of bars.
function trace(kit, points, thick, colour, o) {
  for (let i = 1; i < points.length; i++) kit.beam(points[i - 1], points[i], thick, colour, o);
}
const star = (x, y, r, z, points = 5) =>
  Array.from({ length: 2 * points + 1 }, (_, i) => {
    const a = PI / 2 + (i * PI) / points,
      out = i % 2 ? r * 0.42 : r;
    return [x + cos(a) * out, y + sin(a) * out, z];
  });

export const stages = {
  // Ribs of light, each wider than the last, opening out from the door, and a
  // sunburst of tubes behind the screen.
  tunnel(kit, { wide, portal, screen, top, high, trim }) {
    flanks(kit, { portal }, 0x111827, { finish: "steel" });
    const ribs = 6;
    let last;
    for (let i = 0; i < ribs; i++) {
      const z = -16.35 + i * 0.36,
        w = 2 + i * 0.4,
        h = 3.4 + i * 0.04,
        cut = 0.75 + i * 0.09;
      const rib = [
        [-w, deck],
        [-w, h - cut],
        [-w + cut, h],
        [w - cut, h],
        [w, h - cut],
        [w, deck],
      ];
      const line = rib.map(([x, y]) => [x, y, z]);
      trace(
        kit,
        line.map(([x, y, at]) => [x * 1.035, y + 0.06, at - 0.05]),
        0.17,
        black,
        { finish: "steel" },
      );
      trace(kit, line, 0.075, trim, tube());
      // Dark panels join each rib to the next, down the sides only.
      if (last)
        both((d) => {
          kit.box(d * (w - 0.17), h / 2 - 0.35, z - 0.2, 0.04, h - 0.9, 0.55, 0x182238, { yaw: d * 0.83 });
          kit.box(d * (w - cut / 2), h - cut / 2 + 0.03, z - 0.2, cut * 1.5, 0.04, 0.42, 0x182238, {
            roll: (-d * PI) / 4,
          });
        });
      last = rib;
    }
    both((d) => {
      for (const y of [1.2, 2.2, 3.1]) kit.flare(d * 4.1, y - 0.6, -14.5, 1.1);
    });
    // Fins beyond the mouth of the tunnel, falling away to the sides.
    const from = max(4.35, screen + 0.35);
    both((d) =>
      steps(from, wide - 0.2, 0.62).forEach((x, i, all) => {
        const share = i / max(1, all.length - 1),
          tall = mix(min(high - deck, 5.4), 2.1, share);
        kit.box(d * x, deck + tall / 2, -15.25 + 0.3 * share, 0.1, tall, 0.9, 0x162036, {
          finish: "steel",
          yaw: -d * 0.45,
        });
        kit.beam(
          [d * (x - 0.16), deck, -14.83 + 0.3 * share],
          [d * (x - 0.16), deck + tall, -14.83 + 0.3 * share],
          0.06,
          trim,
          tube(),
        );
      }),
    );
    // The sunburst, kept clear of the screen and under the roof.
    const rays = 26;
    for (let k = 0; k <= rays; k++) {
      const a = (PI * (k + 0.5)) / (rays + 1),
        c = cos(a),
        s = sin(a);
      const near = min(abs(c) > 1e-3 ? (screen + 0.35) / abs(c) : 99, (top + 0.3 - 2) / s);
      const far = min((wide - 0.2) / max(0.01, abs(c)), (high - 2) / s, near + (k % 2 ? 3.2 : 2.3));
      if (far - near < 0.45 || 2 + s * near < 3.9) continue;
      const point = (r, z) => [c * r, 2 + s * r, z];
      kit.beam(point(near, -17.35), point(far, -17.35), 0.16, 0x1a2338, { finish: "steel" });
      kit.beam(point(near, -17.25), point(far, -17.25), 0.055, trim, tube());
    }
  },

  // Scaffold towers with walkways, racks of lamps and a bridge overhead.
  gantry(kit, { wide, portal, screen, top, high }) {
    flanks(kit, { portal }, 0x222a36, { finish: "steel" });
    const roof = min(high, top + 1.25);
    both((d) => {
      const posts = steps(portal + 0.35, wide - 0.35, 1.75);
      for (const [i, x] of posts.entries()) {
        const tall = roof - (posts.length > 2 ? 0.7 * abs(i - (posts.length - 1) / 2 + 0.5) : 0);
        kit.truss([d * x, deck, -15.5], [d * x, tall, -15.5], 0.36, alloy, { finish: "steel" });
        kit.box(d * x, deck + 0.05, -15.5, 0.7, 0.1, 0.7, 0x1c2430, { finish: "steel" });
        for (let y = 1.1, k = 0; y < tall - 0.2; y += 0.78, k++)
          can(kit, d * x, y, -15.18, k % 2 ? 1.2 : 1.6);
      }
      // Two decks between the towers, with rails and cross braces.
      for (const y of [2.05, 4.1].filter((n) => n < roof - 1)) {
        const mid = (portal + wide) / 2,
          run = wide - portal - 0.2;
        kit.box(d * mid, y, -15.7, run, 0.09, 1.1, 0x2a3442, { finish: "steel" });
        for (const up of [0.5, 0.95])
          kit.beam([d * portal, y + up, -15.2], [d * wide, y + up, -15.2], 0.04, alloy);
        for (const x of steps(portal, wide, 0.9))
          kit.beam([d * x, y, -15.2], [d * x, y + 0.95, -15.2], 0.035, alloy);
        kit.box(d * mid, y + 0.02, -15.12, run, 0.2, 0.05, 0xd9a520, { finish: "cloth", tinted: 0 });
      }
      // The frame round the screen.
      kit.truss([d * (screen + 0.32), 3.75, -16.9], [d * (screen + 0.32), roof, -16.9], 0.3, alloy, {
        finish: "steel",
      });
    });
    if (roof > top + 0.3) {
      kit.truss([-screen - 0.5, roof - 0.18, -16.6], [screen + 0.5, roof - 0.18, -16.6], 0.36, alloy, {
        finish: "steel",
      });
      for (const x of steps(-screen, screen, 0.95)) can(kit, x, roof - 0.18, -16.25, 1.5);
    }
    // Pipes over the door with lamps between them.
    for (const x of steps(-portal + 0.3, portal - 0.3, 0.82)) if (abs(x) > 1.9) can(kit, x, 3.25, -16.2, 1.2);
  },

  // One great concave wall of light that wraps round the door.
  curve(kit, { wide, portal, top, high, trim }) {
    const lift = 1.9,
      bend = (wide * wide + lift * lift) / (2 * lift);
    const at = (x) => ({ z: -16.98 + bend - Math.sqrt(bend * bend - x * x), yaw: -Math.asin(x / bend) });
    const crown = min(high, top + 1.1);
    const edge = (x) => mix(crown, max(4.4, crown - 2.6), (abs(x) / wide) ** 2);
    both((d) => {
      const seams = steps(1.77, wide, 0.98);
      for (let i = 1; i < seams.length; i++) {
        const x = (d * (seams[i - 1] + seams[i])) / 2,
          w = seams[i] - seams[i - 1];
        // The part behind the screen stays behind it.
        const inner = abs(x) < portal,
          foot = deck + 0.32,
          tall = edge(x) - foot;
        const { z, yaw } = at(x);
        const back = inner ? -16.78 : z;
        kit.box(x, foot + tall / 2, back - 0.14, w / cos(yaw), tall, 0.24, black, { yaw: inner ? 0 : yaw });
        const shown = inner ? header - foot : tall;
        kit.box(x, foot + shown / 2, back + 0.02, w / cos(yaw) - 0.035, shown - 0.05, 0.1, trim, {
          finish: "screen",
          yaw: inner ? 0 : yaw,
        });
      }
      // A lit step along the foot, and the line of the top edge.
      const run = steps(portal, wide, 0.5).map((x) => [d * x, x]);
      for (let i = 1; i < run.length; i++) {
        const [a, p] = run[i - 1],
          [b, q] = run[i];
        kit.beam([a, deck + 0.14, at(p).z + 0.34], [b, deck + 0.14, at(q).z + 0.34], 0.28, 0x1a2334, {
          finish: "steel",
        });
        kit.beam([a, deck + 0.3, at(p).z + 0.5], [b, deck + 0.3, at(q).z + 0.5], 0.05, trim, tube());
        kit.beam(
          [a, edge(p) + 0.05, at(p).z + 0.05],
          [b, edge(q) + 0.05, at(q).z + 0.05],
          0.09,
          trim,
          tube(),
        );
      }
    });
    if (crown > top + 0.5) {
      const line = steps(-portal, portal, 0.5);
      for (let i = 1; i < line.length; i++)
        kit.beam(
          [line[i - 1], edge(line[i - 1]) + 0.05, -16.7],
          [line[i], edge(line[i]) + 0.05, -16.7],
          0.09,
          trim,
          tube(),
        );
      kit.box(0, (top + crown) / 2, -16.95, 2 * portal, crown - top - 0.1, 0.2, trim, { finish: "screen" });
    }
  },

  // A pair of tall towers with lit slots and beacons, and a gate of lamps.
  towers(kit, { wide, portal, screen, top, high, trim }) {
    flanks(kit, { portal }, 0x1b2436, { finish: "steel" });
    // The gate: two rows of lamps up both sides and across the header.
    both((d) => {
      for (let k = 0; k < 7; k++) can(kit, d * 1.98, 0.62 + k * 0.45, -16.28, 1.25);
    });
    for (const x of steps(-1.55, 1.55, 0.52)) can(kit, x, 3.55, -16.3, 1.1);
    const middle = max(screen + 0.95, mix(portal, wide, 0.42));
    // Slimmer where the stage ends close to the screen.
    const slim = min(1, (wide + 0.9 - middle) / 0.96);
    both((d) => {
      const levels = [
        [1.75 * slim, 0, 0.42],
        [1.35 * slim, 0.42, 0.76],
        [0.9 * slim, 0.76, 0.93],
      ];
      const tall = high - deck - 0.3;
      for (const [w, from, to] of levels) {
        const y = deck + tall * from,
          h = tall * (to - from);
        kit.box(d * middle, y + h / 2, -15.9, w, h, w * 0.85, 0x2a354b, { finish: "steel" });
        kit.box(d * middle, y + h, -15.9, w + 0.16, 0.12, w * 0.85 + 0.16, 0x46546d, { finish: "steel" });
        const front = -15.9 + w * 0.425 + 0.02;
        for (const x of steps(-w / 2 + 0.2, w / 2 - 0.2, 0.34))
          kit.beam(
            [d * middle + x, y + 0.15, front],
            [d * middle + x, y + h - 0.12, front],
            0.07,
            trim,
            tube(),
          );
        for (const v of [-1, 1])
          kit.beam(
            [d * middle + (v * w) / 2, y, front - 0.02],
            [d * middle + (v * w) / 2, y + h, front - 0.02],
            0.1,
            0x56657f,
          );
      }
      const tip = deck + tall * 0.93;
      kit.column(d * middle, tip + 0.12, -15.9, 0.34, 0.24, 0x46546d, { finish: "steel" });
      kit.ball(d * middle, tip + 0.32, -15.9, 0.22, white, { finish: "tube", tinted: 0.8 });
      kit.flare(d * middle, tip + 0.32, -15.6, 3.2);
      // Low blocks step down to the ends of the stage.
      steps(middle + 1.25, wide - 0.3, 0.75).forEach((x, i) => {
        if (x > wide - 0.1 || x < middle + 1) return;
        const h = max(0.9, 3 - i * 0.62);
        kit.box(d * x, deck + h / 2, -15.6, 0.66, h, 0.9, 0x222c40, { finish: "steel" });
        kit.box(d * x, deck + h * 0.55, -15.13, 0.44, h * 0.7, 0.05, trim, { finish: "screen" });
      });
    });
    // A bridge of light from tower to tower over the screen.
    if (high > top + 0.9) {
      const y = min(high - 0.6, top + 1);
      kit.truss([-middle, y, -16.1], [middle, y, -16.1], 0.4, alloy, { finish: "steel" });
      kit.beam([-middle, y - 0.27, -15.95], [middle, y - 0.27, -15.95], 0.07, trim, tube());
    }
  },

  // Curtain walls, a gatehouse with a raised portcullis, and round towers.
  castle(kit, { wide, portal, screen, top, high, accent }) {
    const stone = 0x8b8a86,
      dark = 0x5d5c5a;
    const merlons = (x, y, z, w, d) => {
      const n = max(2, round(w / 0.62));
      for (let i = 0; i < n; i++)
        kit.box(x + ((i + 0.5) / n - 0.5) * w, y + 0.2, z, (w / n) * 0.58, 0.4, d, stone, {
          finish: "stone",
        });
    };
    flanks(kit, { portal }, stone, { finish: "stone" });
    // The arch of the gate stands proud of the wall, over the top of the door.
    const arch = Array.from({ length: 13 }, (_, i) => {
      const a = (PI * i) / 12;
      return [cos(a) * 1.86, 2.45 + sin(a) * 1.02];
    });
    kit.plate(
      [
        [2.32, deck],
        [2.32, 3.66],
        [-2.32, 3.66],
        [-2.32, deck],
        [-1.86, deck],
        ...arch.reverse(),
        [1.86, deck],
      ],
      -16.3,
      0.3,
      dark,
      { finish: "stone" },
    );
    for (const x of steps(-1.5, 1.5, 0.375)) {
      const y = 2.45 + 1.02 * Math.sqrt(1 - (x / 1.86) ** 2);
      kit.beam([x, y + 0.05, -16.48], [x, y - 0.24, -16.48], 0.075, 0x20242b, { finish: "steel" });
      kit.column(x, y - 0.32, -16.48, 0.001, 0.16, 0x20242b, { top: 0.055, seg: 4 });
    }
    // Round towers either side of the screen, then a wall with a walk along it.
    const radius = min(1.15, max(0.62, (wide - screen) * 0.36)),
      tower = max(screen + radius + 0.2, portal + 0.35);
    both((d) => {
      const tall = high - deck - 0.75;
      kit.column(d * tower, deck + tall / 2, -16, radius, tall, stone, {
        finish: "stone",
        seg: 22,
        caps: false,
      });
      kit.column(d * tower, deck + tall, -16, radius, 0.35, dark, {
        finish: "stone",
        top: radius + 0.2,
        seg: 22,
      });
      kit.column(d * tower, deck + tall + 0.25, -16, radius + 0.2, 0.18, stone, { finish: "stone", seg: 22 });
      for (let k = 0; k < 10; k++) {
        const a = (2 * PI * k) / 10;
        kit.box(
          d * tower + sin(a) * (radius + 0.08),
          deck + tall + 0.5,
          -16 + cos(a) * (radius + 0.08),
          0.34,
          0.34,
          0.22,
          stone,
          { finish: "stone", yaw: a },
        );
      }
      // Lit arrow slits, and the show's colours on a long banner.
      for (const y of [0.34, 0.62, 0.86])
        kit.box(
          d * tower - d * radius * 0.5,
          deck + tall * y,
          -16 + radius * 0.87,
          0.1,
          0.5,
          0.08,
          0xffc070,
          { glow: 0.9 },
        );
      const cloth = min(2.9, tall * 0.42);
      kit.box(
        d * tower + d * radius * 0.25,
        deck + tall * 0.6,
        -16 + radius + 0.05,
        radius * 0.95,
        cloth,
        0.03,
        accent,
        { finish: "cloth" },
      );
      kit.box(
        d * tower + d * radius * 0.25,
        deck + tall * 0.6 + cloth / 2,
        -16 + radius + 0.05,
        radius * 1.1,
        0.07,
        0.07,
        0x5a3b20,
        { finish: "planks" },
      );
      kit.plate(
        star(d * tower + d * radius * 0.25, deck + tall * 0.64, radius * 0.3, 0).slice(0, -1),
        -16 + radius + 0.08,
        0.02,
        0xeadfc2,
      );
      const from = tower + radius * 0.8;
      if (wide - from > 0.5) {
        const w = wide - from,
          h = min(4.3, high * 0.52);
        kit.box(d * (from + w / 2), deck + h / 2, -16.05, w, h, 0.8, stone, { finish: "stone" });
        kit.box(d * (from + w / 2), deck + h + 0.04, -16.05, w, 0.12, 0.98, dark, { finish: "stone" });
        merlons(d * (from + w / 2), deck + h + 0.08, -15.68, w, 0.24);
        for (const x of steps(from + 0.55, wide - 0.45, 1.35)) {
          kit.box(d * x, deck + h * 0.62, -15.63, 0.12, 0.72, 0.06, 0xffb060, { glow: 0.85 });
          kit.box(d * x, deck + h * 0.62, -15.63, 0.42, 0.12, 0.055, 0xffb060, { glow: 0.85 });
        }
        // A buttress at the end.
        kit.plate(
          [
            [0, 0],
            [0.8, 0],
            [0.8, h * 0.45],
            [0, h * 0.86],
          ],
          -15.4,
          0.55,
          dark,
          { finish: "stone", x: d * (wide - 0.75), y: deck, yaw: d > 0 ? 0 : PI },
        );
      }
    });
    // The sign hangs in a timber frame on chains.
    const frame = { finish: "planks" };
    both((d) => {
      kit.box(d * (screen + 0.06), (3.71 + top) / 2, -16.6, 0.2, top - 3.6, 0.26, 0x5a3b20, frame);
      kit.beam(
        [d * (screen - 0.5), top, -16.55],
        [d * (tower - radius * 0.4), min(high - 0.6, top + 1.5), -16],
        0.06,
        0x2a2d33,
      );
    });
    kit.box(0, top + 0.05, -16.6, 2 * screen + 0.32, 0.2, 0.28, 0x5a3b20, { ...frame, roll: 0 });
    kit.box(0, 3.66, -16.55, 2 * screen + 0.3, 0.14, 0.24, 0x4a3019, frame);
  },

  // A street at night: blocks with rooms lit, shop fronts and neon.
  city(kit, { wide, portal, screen, top, high, accent }) {
    const pinks = [0xff4fa3, 0x33d6ff, 0xffb02e, 0x7dff6a, 0xb27bff];
    // The far row, across the whole back of the stage.
    let x = -wide,
      i = 0;
    while (x < wide - 0.4) {
      const w = min(1.05 + 1.15 * vary(i * 3 + 1), wide - x);
      const middle = x + w / 2;
      // Its roofs show round the screen and never over the top of it.
      const tall =
        abs(middle) < screen + 0.3
          ? min(high, top + 0.3 + 1.5 * vary(i * 7))
          : mix(4.6, high - 0.2, vary(i * 5 + 2));
      kit.box(
        middle,
        (deck + tall) / 2,
        -18.75 + 0.5 * vary(i),
        w - 0.04,
        tall - deck,
        0.8,
        [0x27304a, 0x342a40, 0x22343e, 0x3a2f35][i % 4],
        { finish: "windows" },
      );
      if (tall > 5 && i % 3 === 0)
        kit.beam([middle, tall, -18], [middle, min(high + 0.1, tall + 0.8), -18], 0.04, 0x56627a);
      x += w;
      i++;
    }
    flanks(kit, { portal }, 0x70392f, { finish: "brick" });
    both((d) => {
      // Shop fronts along the pavement, each with an awning and a sign.
      const fronts = steps(portal, wide, 1.9);
      for (let k = 1; k < fronts.length; k++) {
        const a = fronts[k - 1],
          w = fronts[k] - a,
          mid = d * (a + w / 2),
          tall = min(high - 0.3, 3.7 + 1.9 * vary(k * 3 + (d > 0 ? 1 : 4)));
        const neon = pinks[(k + (d > 0 ? 0 : 2)) % pinks.length];
        kit.box(mid, deck + tall / 2, -16.2, w - 0.05, tall, 0.9, k % 2 ? 0x4a4f5c : 0x6b3a30, {
          finish: "brick",
        });
        kit.box(mid, deck + tall + 0.05, -16.15, w + 0.06, 0.16, 1.05, 0x2d333f);
        kit.box(mid, deck + 0.95, -15.72, w * 0.78, 1.5, 0.05, 0xffd9a0, { glow: 0.8 });
        for (const v of [-0.26, 0, 0.26])
          kit.box(mid + v * w, deck + 0.95, -15.68, 0.05, 1.5, 0.05, 0x1c212b);
        kit.box(mid, deck + 1.93, -15.45, w * 0.86, 0.05, 0.75, k % 2 ? 0x9c2430 : 0x1f6a58, {
          pitch: 0.5,
          finish: "cloth",
          tinted: 1,
        });
        kit.box(mid, deck + 2.42, -15.7, w * 0.8, 0.42, 0.08, 0x131722);
        for (const v of [-1, 1])
          kit.beam(
            [mid - w * 0.38, deck + 2.42 + v * 0.17, -15.62],
            [mid + w * 0.38, deck + 2.42 + v * 0.17, -15.62],
            0.05,
            neon,
            tube(0),
          );
        kit.box(mid, deck + 2.42, -15.65, w * 0.5, 0.1, 0.03, neon, { glow: 0.9 });
        // Windows over the shop.
        for (const y of steps(3.05, tall - 0.55, 0.95))
          if (tall - 0.4 > 3.05)
            for (const v of [-0.22, 0.22])
              kit.box(
                mid + v * w,
                deck + y,
                -15.73,
                0.4,
                0.56,
                0.05,
                vary(k + y * 3) > 0.45 ? 0xffd28a : 0x232c3c,
                { glow: vary(k + y * 3) > 0.45 ? 0.75 : 0 },
              );
        // One neon shape to a building: a star, a ring, an arrow or a bolt.
        const shape = (k + (d > 0 ? 0 : 1)) % 4,
          sy = deck + tall + 0.75,
          z = -15.7;
        if (sy + 0.65 > high) continue;
        const lit = tube(0);
        if (shape === 0) trace(kit, star(mid, sy, 0.6, z), 0.06, neon, lit);
        else if (shape === 1)
          (kit.arc(mid, sy, z, 0.5, 0.06, neon, { ...lit, seg: 28 }),
            kit.arc(mid, sy, z, 0.3, 0.05, white, { ...lit, seg: 24 }));
        else if (shape === 2)
          trace(
            kit,
            [
              [mid - 0.5, sy + 0.5, z],
              [mid + 0.1, sy + 0.5, z],
              [mid + 0.1, sy - 0.1, z],
              [mid + 0.38, sy - 0.1, z],
              [mid - 0.08, sy - 0.58, z],
              [mid - 0.5, sy - 0.1, z],
              [mid - 0.22, sy - 0.1, z],
              [mid - 0.22, sy + 0.18, z],
              [mid - 0.5, sy + 0.18, z],
              [mid - 0.5, sy + 0.5, z],
            ],
            0.055,
            neon,
            lit,
          );
        else
          trace(
            kit,
            [
              [mid + 0.2, sy + 0.6, z],
              [mid - 0.3, sy - 0.05, z],
              [mid + 0.02, sy - 0.05, z],
              [mid - 0.16, sy - 0.6, z],
              [mid + 0.36, sy + 0.14, z],
              [mid + 0.04, sy + 0.14, z],
              [mid + 0.2, sy + 0.6, z],
            ],
            0.055,
            neon,
            lit,
          );
        kit.flare(mid, sy, z + 0.1, 1.6);
        for (const v of [-0.3, 0.3])
          kit.beam([mid + v, deck + tall, z - 0.1], [mid + v, sy + 0.3, z - 0.1], 0.04, 0x2a3140);
      }
      // A street lamp at the corner, and neon round the door.
      kit.beam([d * (portal + 0.05), deck, -14.85], [d * (portal + 0.05), 3.3, -14.85], 0.08, 0x202734, {
        seg: 8,
      });
      kit.beam([d * (portal + 0.05), 3.3, -14.85], [d * (portal - 0.5), 3.45, -14.85], 0.06, 0x202734, {
        seg: 8,
      });
      kit.box(d * (portal - 0.55), 3.4, -14.85, 0.42, 0.1, 0.2, 0xffe2ae, { glow: 1 });
      kit.flare(d * (portal - 0.55), 3.34, -14.75, 1.9);
      kit.beam([d * 1.92, deck, -16.38], [d * 1.92, 3.46, -16.38], 0.07, accent, tube());
      kit.beam([d * 2.08, deck, -16.38], [d * 2.08, 3.6, -16.38], 0.05, 0x33d6ff, tube(0));
    });
    kit.beam([-1.92, 3.46, -16.38], [1.92, 3.46, -16.38], 0.07, accent, tube());
    kit.beam([-2.08, 3.6, -16.38], [2.08, 3.6, -16.38], 0.05, 0x33d6ff, tube(0));
  },

  // Red and gold with rows of bulbs, giant cards, chips and turning wheels.
  casino(kit, { wide, portal, screen, top, high, turning }) {
    flanks(kit, { portal }, 0x6d1220, { finish: "cloth" });
    const lights = { finish: "bulbs" };
    both((d) => {
      kit.box(d * 2.02, 1.9, -16.36, 0.32, 3.26, 0.16, gold, lights);
      kit.box(d * (screen + 0.16), (3.71 + top) / 2, -16.62, 0.3, top - 3.5, 0.2, gold, lights);
    });
    kit.box(0, 3.55, -16.34, 4.36, 0.3, 0.16, gold, lights);
    if (high > top + 0.25) kit.box(0, top + 0.17, -16.62, 2 * screen + 0.6, 0.3, 0.2, gold, lights);
    // A stepped crest with a star, where the roof allows.
    if (high > top + 1.5) {
      for (const [k, w] of [2.6, 1.8, 1].entries()) {
        kit.box(0, top + 0.5 + k * 0.32, -16.75, w * 2, 0.3, 0.3, 0x8c1a2a);
        kit.box(0, top + 0.64 + k * 0.32, -16.62, w * 2, 0.06, 0.12, gilt, { glow: 0.5 });
      }
      kit.plate(star(0, min(high - 0.5, top + 1.75), 0.55, 0).slice(0, -1), -16.55, 0.12, gilt, {
        glow: 0.7,
      });
    }
    const room = wide - portal,
      radius = min(2.05, max(0.62, room * 0.46)),
      hub = [
        min(wide - radius * 0.92, max(screen + radius + 0.45, portal + radius)),
        min(high - radius - 0.1, max(4.15, radius + 2.4)),
      ];
    both((d) => {
      // Cards fanned behind the wheel, with a suit on each.
      const cards = room > 2 ? 5 : 3;
      for (let k = 0; k < cards; k++) {
        const lean = (k - (cards - 1) / 2) * 0.3,
          long = radius * 1.75;
        const x = d * hub[0] + sin(lean) * long * 0.62,
          y = hub[1] - 0.2 + cos(lean) * long * 0.62;
        if (y + long * 0.4 > high || abs(x) > wide - 0.2) continue;
        const o = { roll: -lean };
        kit.box(x, y, -16.55 + k * 0.045, radius * 0.95, long * 0.86, 0.03, 0xf4efe2, o);
        const red = k % 2 ? 0xb01c2c : 0x1a1d24;
        kit.plate(
          [
            [0, 0.34],
            [0.26, 0],
            [0, -0.34],
            [-0.26, 0],
          ].map(([a, b]) => [a * radius, (b + 0.22) * radius]),
          -16.52 + k * 0.045,
          0.02,
          red,
          { x, y, roll: -lean },
        );
      }
      // Stacks of chips and a pair of dice at the corners.
      const pile = wide - 0.55;
      [
        [0, 7, 0xb01c2c],
        [-0.72, 4, 0x1c6b46],
        [-0.34, 2, 0x22408c],
      ].forEach(([dx, n, colour], j) => {
        for (let k = 0; k < n; k++) {
          kit.column(
            d * (pile + dx),
            deck + 0.075 + k * 0.15,
            -15 + (j === 2 ? 0.5 : 0),
            0.33,
            0.135,
            k % 2 ? colour : 0xefe6d2,
            { seg: 18 },
          );
          kit.column(
            d * (pile + dx),
            deck + 0.075 + k * 0.15,
            -15 + (j === 2 ? 0.5 : 0),
            0.335,
            0.05,
            k % 2 ? 0xefe6d2 : colour,
            { seg: 18 },
          );
        }
      });
      const die = [d * (portal + 0.25), deck + 0.36, -14.98];
      kit.at(...die, d * 0.5, () => {
        kit.box(0, 0, 0, 0.72, 0.72, 0.72, 0xc02436, { seed: 0.2 });
        for (const [a, b] of [
          [-0.2, 0.2],
          [0, 0],
          [0.2, -0.2],
          [0.2, 0.2],
          [-0.2, -0.2],
        ])
          kit.column(a, b, 0.365, 0.07, 0.02, 0xfbf6ea, { pitch: PI / 2, seg: 12 });
        for (const [a, b] of [
          [-0.18, 0.18],
          [0.18, -0.18],
        ])
          kit.column(a, 0.365, b, 0.07, 0.02, 0xfbf6ea, { seg: 12 });
        for (const [a, b] of [
          [-0.18, 0.18],
          [0, 0],
          [0.18, -0.18],
        ])
          kit.column(d * -0.365, a, b, 0.07, 0.02, 0xfbf6ea, { roll: PI / 2, seg: 12 });
      });
      // The post and pointer of the wheel, which turns slowly.
      kit.beam([d * hub[0], deck, -16.2], [d * hub[0], hub[1], -16.2], 0.26, gold, { finish: "steel" });
      kit.box(d * hub[0], deck + 0.1, -16.1, radius, 0.2, 0.9, 0x5a1420);
      kit.column(d * hub[0], hub[1] + radius + 0.12, -15.86, 0.001, 0.3, gilt, {
        top: 0.12,
        seg: 4,
        glow: 0.5,
      });
      turning(
        "Prize wheel",
        [d * hub[0], hub[1], -15.95],
        (wheel) => {
          const slices = 16,
            tones = [0xb01c2c, 0xefe6d2, 0x1a1d24, 0xc99b3c];
          for (let k = 0; k < slices; k++) {
            const a = (2 * PI * k) / slices,
              b = (2 * PI * (k + 1)) / slices,
              r = radius * 0.94;
            wheel.plate(
              [
                [0, 0],
                [cos(a) * r, sin(a) * r],
                [cos((a + b) / 2) * r, sin((a + b) / 2) * r],
                [cos(b) * r, sin(b) * r],
              ],
              0,
              0.1,
              tones[k % 4],
              { seed: 0.3 },
            );
            wheel.ball(cos(a) * radius, sin(a) * radius, 0.1, 0.065, 0xffe6a8, { glow: 1, seg: 8, rows: 6 });
          }
          wheel.arc(0, 0, 0.02, radius, 0.16, gold, { seg: 48, glow: 0.2 });
          wheel.arc(0, 0, 0.08, radius * 0.55, 0.05, gilt, { seg: 40, glow: 0.3 });
          wheel.column(0, 0, 0.08, radius * 0.2, 0.2, gilt, { pitch: PI / 2, seg: 20, glow: 0.2 });
        },
        (t) => -d * 0.16 * t,
      );
    });
  },

  // Two storeys of columns and arches, whole on one side and ruined on the other.
  coliseum(kit, { wide, portal, screen, top, high }) {
    const stone = 0xc2a982,
      dark = 0x8d7857,
      o = { finish: "stone" };
    flanks(kit, { portal }, stone, o);
    const column = (x, y, z, tall, r = 0.22) => {
      kit.box(x, y + 0.08, z, r * 2.7, 0.16, r * 2.7, dark, o);
      kit.column(x, y + tall / 2, z, r, tall - 0.3, stone, { top: r * 0.86, seg: 14, caps: false });
      for (let k = 0; k < 7; k++) {
        const a = (k - 3) * 0.42;
        kit.beam(
          [x + sin(a) * r, y + 0.2, z + cos(a) * r],
          [x + sin(a) * r * 0.86, y + tall - 0.2, z + cos(a) * r * 0.86],
          0.03,
          0xdac49c,
        );
      }
      kit.column(x, y + tall - 0.17, z, r * 0.9, 0.14, stone, { top: r * 1.35, seg: 14 });
      kit.box(x, y + tall - 0.05, z, r * 2.9, 0.12, r * 2.9, dark, o);
    };
    // A wall with an arch cut through it.
    const bay = (x, y, w, tall, z) => {
      const r = min(w * 0.3, tall * 0.3),
        spring = tall * 0.56;
      const hole = [
        [-r, 0.02],
        [-r, spring],
        ...Array.from({ length: 9 }, (_, i) => [
          -cos((PI * (i + 1)) / 10) * r,
          spring + sin((PI * (i + 1)) / 10) * r,
        ]),
        [r, spring],
        [r, 0.02],
      ];
      kit.plate(
        [
          [-w / 2, 0],
          [w / 2, 0],
          [w / 2, tall],
          [-w / 2, tall],
        ],
        z,
        0.42,
        stone,
        { ...o, x, y, holes: [hole] },
      );
      kit.arc(x, y + spring, z + 0.2, r + 0.09, 0.15, dark, { from: 0, to: PI, seg: 16, sides: 5 });
      kit.box(x, y + tall * 0.45, z - 0.32, r * 2.1, tall * 0.9, 0.04, 0xff9a4a, { glow: 0.38 });
    };
    both((d) => column(d * 2.06, deck, -16.24, 3.35, 0.2));
    kit.box(0, 3.55, -16.34, 4.8, 0.28, 0.5, dark, o);
    both((d) => {
      const bays = steps(portal, wide, 1.75),
        lower = 3.3,
        upper = min(3, high - deck - lower - 0.7);
      for (let k = 1; k < bays.length; k++) {
        const a = bays[k - 1],
          w = bays[k] - a,
          mid = d * (a + w / 2);
        bay(mid, deck, w, lower, -16.2);
        kit.box(mid, deck + lower + 0.14, -16.1, w + 0.02, 0.28, 0.78, dark, o);
        // The far side has lost its upper storey, a step at a time.
        const kept = d < 0 ? 1 : max(0, 1 - (k - 0.4) / (bays.length - 1));
        const y = deck + lower + 0.28;
        if (upper < 1) continue;
        if (kept > 0.62) {
          bay(mid, y, w, upper, -16.2);
          kit.box(mid, y + upper + 0.12, -16.1, w + 0.02, 0.24, 0.74, dark, o);
        } else if (kept > 0)
          kit.plate(
            [
              [-w / 2, 0],
              [w / 2, 0],
              [w / 2, upper * kept * 0.6],
              [w * 0.2, upper * kept * 0.72],
              [0, upper * kept * 1.1],
              [-w * 0.25, upper * kept * 1.2],
              [-w / 2, upper * kept * 1.5],
            ],
            -16.2,
            0.42,
            stone,
            { ...o, x: mid, y },
          );
      }
      for (const [k, x] of bays.entries()) {
        column(d * min(x, wide - 0.25), deck, -15.72, lower, 0.21);
        if (upper >= 1 && (d < 0 || k < bays.length * 0.45))
          column(d * min(x, wide - 0.25), deck + lower + 0.28, -15.78, upper, 0.17);
      }
      // Fallen blocks at the foot of the ruin.
      if (d > 0)
        for (let k = 0; k < min(5, (wide - portal) / 0.55); k++)
          kit.box(
            wide - 0.4 - k * 0.55,
            deck + 0.16,
            -14.92 + 0.24 * vary(k),
            0.42,
            0.32,
            0.34,
            k % 2 ? stone : dark,
            { ...o, yaw: vary(k * 3) * 1.4 },
          );
      kit.box(d * (screen + 0.14), (3.71 + top) / 2, -16.62, 0.26, top - 3.6, 0.3, dark, o);
    });
    // A pediment over the sign.
    const w = screen + 0.5,
      rise = min(high - top - 0.42, w * 0.3);
    kit.box(0, top + 0.13, -16.62, 2 * w, 0.24, 0.5, dark, o);
    if (rise > 0.4) {
      kit.plate(
        [
          [-w, 0],
          [w, 0],
          [0, rise],
        ],
        -16.7,
        0.34,
        stone,
        { ...o, y: top + 0.25 },
      );
      both((d) =>
        kit.beam([d * (w + 0.1), top + 0.27, -16.55], [0, top + 0.3 + rise, -16.55], 0.18, dark, o),
      );
      kit.arc(0, top + 0.25 + rise * 0.38, -16.5, rise * 0.24, 0.07, gilt, { glow: 0.3, seg: 24 });
    }
  },

  // The side of a great wooden ship, with masts, sails and lanterns.
  galleon(kit, { wide, portal, screen, top, high, accent }) {
    const oak = 0x7a4c28,
      tar = 0x3a2516,
      rope = 0x9a8258,
      canvas = 0xd9cdb0;
    // The line of the rail: low amidships and sweeping up to both ends.
    const rail = (x) => 3.24 + 1.55 * (abs(x) / wide) ** 2.4 * min(1, max(0, wide - 3.5) / 3.5);
    both((d) => {
      const at = steps(1.77, wide, 0.6);
      for (let i = 1; i < at.length; i++) {
        const [a, b] = [at[i - 1], at[i]],
          z = (x) => -16.45 + 0.9 * (x / wide) ** 2;
        kit.plate(
          [
            [d * a, deck],
            [d * b, deck],
            [d * b, rail(b)],
            [d * a, rail(a)],
          ],
          (z(a) + z(b)) / 2 - 0.12,
          0.34,
          oak,
          { finish: "planks", seed: 0.4 },
        );
        for (const [y, thick, colour] of [
          [1, 0.17, tar],
          [0.7, 0.12, gold],
          [0.38, 0.14, tar],
        ])
          kit.beam(
            [d * a, mix(deck, rail(a), y), z(a) + 0.12],
            [d * b, mix(deck, rail(b), y), z(b) + 0.12],
            thick,
            colour,
            colour === gold ? { glow: 0.12 } : { finish: "planks" },
          );
        // Gun ports, with a brass gun in every other one.
        if (i % 2 && a > portal - 0.4) {
          const x = (a + b) / 2,
            y = mix(deck, rail(x), 0.54);
          kit.box(d * x, y, z(x) + 0.06, 0.46, 0.42, 0.06, 0xffa850, { glow: 0.45 });
          kit.box(d * x, y + 0.36, z(x) + 0.26, 0.5, 0.05, 0.42, 0x8f2a22, {
            pitch: -0.35,
            finish: "planks",
          });
          if (i % 4 === 1)
            kit.column(d * x, y - 0.03, z(x) + 0.3, 0.1, 0.62, 0x9c7a3a, {
              top: 0.075,
              pitch: PI / 2,
              seg: 12,
              finish: "steel",
            });
        }
      }
      // Turned posts along the rail.
      for (const x of steps(2.3, wide - 0.1, 0.42)) {
        const z = -16.33 + 0.9 * (x / wide) ** 2;
        kit.beam([d * x, rail(x), z], [d * x, rail(x) + 0.42, z], 0.06, oak, { seg: 6 });
      }
      const top2 = steps(2.1, wide, 0.6);
      for (let i = 1; i < top2.length; i++) {
        const [a, b] = [top2[i - 1], top2[i]];
        kit.beam(
          [d * a, rail(a) + 0.45, -16.33 + 0.9 * (a / wide) ** 2],
          [d * b, rail(b) + 0.45, -16.33 + 0.9 * (b / wide) ** 2],
          0.1,
          tar,
          { finish: "planks" },
        );
      }
      // Masts either side of the sign, with yards, sails and shrouds.
      const mast = min(wide - 0.8, max(screen + 0.75, mix(portal, wide, 0.5))),
        tall = high - 0.1;
      kit.beam([d * mast, deck, -17], [d * mast, tall, -17], 0.3, oak, { seg: 12, finish: "planks" });
      const reach = min(wide - mast, mast - screen + (tall > top + 1 ? 1 : 0), 1.9);
      const yards = [mix(rail(mast) + 0.6, tall, 0.98), mix(rail(mast) + 0.6, tall, 0.5), rail(mast) + 0.62];
      for (const [k, y] of yards.entries()) {
        const half = reach * (0.72 + 0.14 * k);
        kit.beam([d * mast - half, y, -16.82], [d * mast + half, y, -16.82], 0.12, tar, { seg: 8 });
        if (k === yards.length - 1) continue;
        const foot = yards[k + 1] + 0.12,
          drop = y - foot;
        if (drop < 0.5) continue;
        // The sail in slices, bellying out in the middle.
        const slices = 8;
        for (let j = 0; j < slices; j++) {
          const belly = (s) => 0.42 * sin(PI * s);
          const s = (j + 0.5) / slices,
            lean = Math.atan2(belly((j + 1) / slices) - belly(j / slices), drop / slices);
          kit.box(
            d * mast,
            y - s * drop,
            -16.74 + belly(s),
            2 * half * mix(0.9, 1, s),
            drop / slices / cos(lean) + 0.03,
            0.03,
            canvas,
            { finish: "cloth", pitch: -lean, seed: 0.6 },
          );
        }
        if (k === 0)
          kit.plate(star(0, 0, min(half, drop) * 0.42, 0).slice(0, -1), -16.27, 0.02, accent, {
            x: d * mast,
            y: y - drop * 0.52,
          });
      }
      kit.column(d * mast, yards[0] - 0.1, -17, 0.34, 0.3, tar, { top: 0.44, finish: "planks", seg: 14 });
      for (const [k, x] of steps(mast + 0.55, wide - 0.1, 0.45).entries()) {
        kit.beam([d * x, rail(x) + 0.45, -16.1], [d * (mast + 0.06), yards[0] - 0.4, -16.95], 0.03, rope);
        if (!k)
          for (let j = 1; j < 9; j++)
            kit.beam(
              [d * mix(mast + 0.5, mast + 0.1, j / 10), mix(rail(mast), yards[0], j / 10), -16.35],
              [d * mix(wide - 0.1, mast + 0.2, j / 10), mix(rail(wide) + 0.4, yards[0], j / 10), -16.35],
              0.02,
              rope,
            );
      }
      // Lanterns at the door and at the end of the rail.
      for (const [x, y, z] of [
        [2.1, 3.02, -16.05],
        [wide - 0.35, rail(wide) + 0.95, -15.45],
      ]) {
        kit.box(d * x, y, z, 0.2, 0.3, 0.2, 0xffc266, { glow: 1 });
        for (const v of [-0.19, 0.19]) kit.box(d * x, y + v, z, 0.27, 0.06, 0.27, 0x6a4a1c);
        kit.beam([d * x, y - 0.55, z - 0.1], [d * x, y - 0.18, z - 0.02], 0.05, 0x6a4a1c);
        kit.flare(d * x, y, z + 0.14, 2);
      }
    });
    // Carved frame for the sign, and planks over the door.
    kit.box(0, 3.55, -16.3, 4.5, 0.26, 0.3, tar, { finish: "planks" });
    both((d) =>
      kit.box(d * (screen + 0.1), (3.71 + top) / 2, -16.62, 0.2, top - 3.62, 0.24, gold, { glow: 0.1 }),
    );
    kit.box(0, top + 0.08, -16.62, 2 * screen + 0.4, 0.18, 0.26, gold, { glow: 0.1 });
  },

  // A big wheel, a helter-skelter, a striped tent and strings of bulbs.
  fair(kit, { wide, portal, screen, top, high, turning }) {
    kit.stripes(0.34);
    const red = 0xc22a34,
      cream = 0xf4ead2;
    flanks(kit, { portal }, red, { finish: "cloth", tinted: 1 });
    // The mouth of the tent: a scalloped awning over the door.
    const flap = 0.38;
    for (const [k, x] of steps(-portal + flap / 2, portal - flap / 2, flap).entries()) {
      kit.box(x, 3.62, -16.1, flap - 0.02, 0.05, 1.1, k % 2 ? red : cream, { pitch: 0.42 });
      kit.column(x, 3.3, -15.58, flap / 2 - 0.01, 0.05, k % 2 ? red : cream, { pitch: PI / 2, seg: 12 });
    }
    both((d) => {
      kit.beam([d * 2.02, deck, -15.75], [d * 2.02, 3.4, -15.75], 0.12, cream, { seg: 10 });
      kit.beam([d * 2.02, deck, -15.68], [d * 2.02, 3.35, -15.68], 0.05, 0xffd27a, { finish: "bulbs" });
      kit.box(d * (screen + 0.12), (3.71 + top) / 2, -16.6, 0.22, top - 3.55, 0.2, red, { finish: "bulbs" });
    });
    if (high > top + 0.2)
      kit.box(0, top + 0.12, -16.6, 2 * screen + 0.46, 0.22, 0.2, red, { finish: "bulbs" });
    const room = wide - portal;
    // The big wheel, on the left.
    const radius = min(3.4, (high - 1.15) / 2, max(1.1, room * 0.6)),
      hub = [
        -min(wide - radius * 0.72, max(portal + radius * 0.8, screen + radius + 0.2)),
        min(high - radius - 0.15, radius + 1.2),
      ];
    for (const z of [-17.15, -16.25])
      for (const v of [-1, 1])
        kit.beam([hub[0] + v * radius * 0.5, deck, z], [hub[0], hub[1], z], 0.14, 0xe8e2d4, {
          finish: "steel",
        });
    kit.beam([...hub, -17.25], [...hub, -16.15], 0.2, iron, { seg: 10 });
    const cabins = 10,
      speed = 0.13;
    turning(
      "Big wheel",
      [...hub, -16.7],
      (wheel) => {
        for (const z of [-0.3, 0.3]) {
          wheel.arc(0, 0, z, radius * 0.92, 0.07, 0xe8e2d4, { seg: 50, sides: 5 });
          wheel.arc(0, 0, z, radius * 0.6, 0.04, 0xe8e2d4, { seg: 40, sides: 4 });
          for (let k = 0; k < cabins; k++) {
            const a = (2 * PI * k) / cabins;
            wheel.beam([0, 0, z], [cos(a) * radius * 0.92, sin(a) * radius * 0.92, z], 0.045, 0xe8e2d4);
          }
        }
        for (let k = 0; k < 40; k++) {
          const a = (2 * PI * k) / 40;
          wheel.ball(
            cos(a) * radius * 0.92,
            sin(a) * radius * 0.92,
            0.36,
            0.055,
            k % 2 ? 0xffd27a : 0xff6a5a,
            { glow: 1, seg: 6, rows: 5 },
          );
        }
      },
      (t) => speed * t,
    );
    // Each cabin goes round with the wheel and hangs level.
    for (let k = 0; k < cabins; k++)
      turning(
        "Cabin",
        [...hub, -16.7],
        (cabin) => {
          const colour = [0xc22a34, 0x2a6fb0, 0xe0a22c, 0x3c8c52, 0x8a4aa0][k % 5];
          cabin.box(0, -0.3, 0, 0.46, 0.26, 0.5, colour);
          cabin.box(0, 0.02, 0, 0.52, 0.05, 0.56, cream);
          for (const v of [-0.2, 0.2]) cabin.beam([v, -0.2, 0.2], [v, 0.02, 0.2], 0.03, cream);
        },
        null,
        (t) => {
          const a = (2 * PI * k) / cabins + speed * t;
          return [cos(a) * radius * 0.92, sin(a) * radius * 0.92];
        },
      );
    // The helter-skelter, on the right.
    const x = min(wide - (room < 1.5 ? 0.2 : 1), max(portal + 0.9, screen + 1.35)),
      tall = min(high - 1.1, 6.2),
      r = min(0.95, room * 0.42 + 0.2);
    kit.column(x, deck + tall / 2, -16.4, r, tall, red, {
      top: r * 0.6,
      seg: 24,
      finish: "cloth",
      tinted: 1,
      caps: false,
    });
    kit.column(x, deck + tall + 0.42, -16.4, r * 0.95, 0.84, 0x2a6fb0, { top: 0.02, seg: 20 });
    kit.ball(x, deck + tall + 0.9, -16.4, 0.12, 0xffe08a, { glow: 1 });
    const turns = 2.6,
      parts = 54;
    for (let k = 0; k < parts; k++) {
      const spot = (i, out) => {
        const s = i / parts,
          a = s * turns * 2 * PI + 0.6,
          R = mix(r * 0.62, r, s) + out;
        return [x + sin(a) * R, deck + tall * (1 - s) * 0.94 + 0.1, -16.4 + cos(a) * R];
      };
      kit.beam(spot(k, 0.2), spot(k + 1, 0.2), 0.3, 0xe0a22c);
      kit.beam(spot(k, 0.38), spot(k + 1, 0.38), 0.07, 0xffd27a, { finish: "bulbs" });
    }
    // Stalls between them and the ends of the stage, and strings of flags.
    both((d) => {
      for (const s of steps(portal + 0.75, wide - 0.75, 1.6)) {
        if (s > wide - 0.6) continue;
        kit.box(d * s, deck + 0.45, -15.3, 1.2, 0.9, 0.6, d > 0 ? 0x2a6fb0 : 0x3c8c52);
        kit.box(d * s, deck + 0.94, -15.2, 1.3, 0.08, 0.8, cream);
        kit.box(d * s, deck + 1.98, -15.2, 1.36, 0.05, 0.95, red, {
          finish: "cloth",
          tinted: 1,
          pitch: 0.35,
        });
        for (const v of [-0.58, 0.58])
          kit.beam([d * s + v, deck + 0.9, -14.95], [d * s + v, deck + 1.9, -14.95], 0.05, cream);
        kit.box(d * s, deck + 1.42, -15.55, 1.1, 0.6, 0.05, 0xffd9a0, { glow: 0.6 });
      }
      const from = [d * 1.95, 3.75, -15.5],
        to = [d * (wide - 0.3), min(high - 0.6, 5.2), -15.2];
      const flags = round((wide - 2) / 0.36);
      let last = from;
      for (let k = 1; k <= flags; k++) {
        const s = k / flags,
          here = [mix(from[0], to[0], s), mix(from[1], to[1], s) - 0.7 * sin(PI * s), mix(from[2], to[2], s)];
        kit.beam(last, here, 0.02, 0xd8d2c4);
        kit.plate(
          [
            [-0.12, 0],
            [0.12, 0],
            [0, -0.28],
          ],
          here[2],
          0.015,
          [red, 0xe0a22c, 0x2a6fb0, 0x3c8c52][k % 4],
          { x: here[0], y: here[1] },
        );
        last = here;
      }
    });
  },

  // Gears that turn together, pipes, pistons and a furnace behind the plates.
  machine(kit, { wide, portal, screen, top, high, turning }) {
    const brass = 0xa9803c,
      plate = 0x4a4f58,
      copper = 0x9a5a34;
    flanks(kit, { portal }, plate, { finish: "steel" });
    both((d) => {
      // Warning stripes up the door, and furnace light through a grille.
      for (let k = 0; k < 9; k++)
        kit.box(d * 1.95, 0.5 + k * 0.36, -16.4, 0.36, 0.17, 0.08, k % 2 ? 0x15181d : 0xe0a51f, {
          roll: d * 0.5,
        });
      kit.box(d * (portal + 0.35), 0.98, -16.3, 1.5, 1.2, 0.05, 0xff7a24, { glow: 0.85 });
      for (const x of steps(portal - 0.35, portal + 1.05, 0.2))
        kit.box(d * x, 0.98, -16.22, 0.07, 1.3, 0.1, 0x20242a);
      kit.flare(d * (portal + 0.35), 0.9, -16.1, 1.8);
      kit.box(d * (screen + 0.14), (3.71 + top) / 2, -16.62, 0.26, top - 3.6, 0.28, plate, {
        finish: "steel",
      });
      for (const y of steps(3.9, top - 0.2, 0.42))
        kit.ball(d * (screen + 0.14), y, -16.46, 0.05, brass, { seg: 7, rows: 5 });
      kit.box(
        (d * (portal + wide)) / 2,
        (deck + min(high - 1, 5.4)) / 2,
        -17.2,
        wide - portal,
        min(high - 1, 5.4) - deck,
        0.3,
        0x363b44,
        { finish: "rust" },
      );
      // Boilers and pipes to the end of the stage.
      const end = wide - 0.55;
      kit.column(d * end, deck + 1.35, -15.9, 0.52, 2.7, copper, { finish: "steel", seg: 20 });
      kit.ball(d * end, deck + 2.7, -15.9, 0.52, copper, { finish: "steel" });
      for (const y of [0.35, 1.35, 2.35])
        kit.arc(d * end, deck + y, -15.9, 0.53, 0.08, brass, { pitch: PI / 2, seg: 24, finish: "steel" });
      kit.column(d * end, deck + 1.7, -15.36, 0.2, 0.08, 0xf2ead4, { pitch: PI / 2, seg: 18, glow: 0.45 });
      kit.arc(d * end, deck + 1.7, -15.33, 0.21, 0.05, brass, { seg: 20 });
      kit.beam([d * end, deck + 1.7, -15.3], [d * end + 0.1, deck + 1.82, -15.3], 0.025, 0xb01c1c);
      const stack = min(high - 0.1, 7.4);
      for (const [k, x] of [end + 0.1, end - 0.45].entries()) {
        kit.column(d * x, (3 + stack - k * 0.7) / 2, -17, 0.17, stack - k * 0.7 - 3, copper, {
          finish: "steel",
          seg: 12,
        });
        kit.column(d * x, stack - k * 0.7, -17, 0.17, 0.2, brass, { top: 0.26, seg: 12 });
      }
      kit.beam([d * end, deck + 3.1, -15.9], [d * (screen + 0.4), 3.6, -16.3], 0.14, copper, {
        seg: 10,
        finish: "steel",
      });
    });
    kit.box(0, 3.55, -16.32, 4.6, 0.3, 0.2, 0xe0a51f, { finish: "steel" });
    for (const x of steps(-2.1, 2.1, 0.42))
      kit.box(x, 3.55, -16.2, 0.17, 0.31, 0.02, 0x15181d, { roll: 0.6 });
    // A gear as one cut plate. Its teeth are all the same size, so a pair turn at
    // speeds in proportion to their teeth.
    const tooth = 0.2;
    const gear = (part, teeth, colour, thick) => {
      const r = (teeth * tooth) / PI,
        ring = [];
      for (let k = 0; k < teeth; k++)
        for (const [s, out] of [
          [0, -0.09],
          [0.22, -0.09],
          [0.32, 0.09],
          [0.62, 0.09],
          [0.72, -0.09],
        ]) {
          const a = (2 * PI * (k + s)) / teeth;
          ring.push([cos(a) * (r + out), sin(a) * (r + out)]);
        }
      const holes = [];
      const spokes = teeth > 18 ? 6 : 4;
      if (r > 0.5)
        for (let k = 0; k < spokes; k++) {
          const a0 = (2 * PI * (k + 0.14)) / spokes,
            a1 = (2 * PI * (k + 0.86)) / spokes,
            inner = r * 0.34,
            outer = r * 0.76,
            hole = [];
          for (let j = 0; j <= 5; j++)
            hole.push([cos(mix(a0, a1, j / 5)) * outer, sin(mix(a0, a1, j / 5)) * outer]);
          for (let j = 5; j >= 0; j--)
            hole.push([
              cos(mix(a0 + 0.08, a1 - 0.08, j / 5)) * inner,
              sin(mix(a0 + 0.08, a1 - 0.08, j / 5)) * inner,
            ]);
          holes.push(hole);
        }
      part.plate(ring, 0, thick, colour, { finish: "steel", holes, seed: 0.3 });
      part.column(0, 0, thick * 0.4, r * 0.17 + 0.05, thick * 1.6, 0x2a2e35, { pitch: PI / 2, seg: 16 });
      part.arc(0, 0, thick / 2, r * 0.86, 0.045, colour, { seg: 36, sides: 5 });
      return r;
    };
    const size = (teeth) => (teeth * tooth) / PI;
    const free = wide - portal;
    both((d) => {
      // The big gear first, then one that meshes with it above and one below.
      const main = free > 3 ? 30 : free > 2 ? 22 : free > 1.2 ? 14 : 10;
      const x0 = min(wide - size(main) * 0.8, max(portal + size(main) * 0.75, screen + size(main) * 0.95)),
        y0 = min(high - size(main) - 0.2, 2.5 + size(main) * 0.75);
      const train = [[x0, y0, main, 0, brass, -16.05]];
      const mesh = (from, teeth, heading, colour) => {
        const [x, y, t, turn] = from,
          far = size(t) + size(teeth);
        const at = [x + cos(heading) * far, y + sin(heading) * far, teeth];
        // Teeth sit in gaps where the two meet.
        const phase = heading + PI - ((heading - turn) * -t) / teeth - PI / teeth;
        return [...at, phase, colour, from[5]];
      };
      const second = mesh(train[0], free > 2 ? 16 : 10, -2.35, 0x6c7480);
      const third = mesh(train[0], free > 2 ? 12 : 8, 1.05, copper);
      for (const g of [second, third])
        if (g[1] + size(g[2]) < high && g[1] - size(g[2]) > deck && abs(g[0]) + size(g[2]) * 0.6 < wide)
          train.push(g);
      train.forEach(([x, y, teeth, phase, colour, z], i) => {
        const rate = (0.22 * main) / teeth;
        turning(
          "Gear",
          [d * x, y, z],
          (part) => gear(part, teeth, colour, 0.16),
          (t) => {
            const a = phase + (i ? -1 : 1) * rate * t;
            return d > 0 ? a : PI - a;
          },
        );
        kit.beam([d * x, y, -17.1], [d * x, y, z], 0.16, 0x2a2e35, { seg: 10 });
      });
      // A piston beside the door that rises and falls.
      const px = d * (portal - 0.42);
      kit.column(px, 0.62, -15.7, 0.2, 0.7, plate, { finish: "steel", seg: 14 });
      kit.arc(px, 0.98, -15.7, 0.2, 0.06, brass, { pitch: PI / 2, seg: 20 });
      turning(
        "Piston",
        [px, 0, -15.7],
        (part) => {
          part.column(0, 1.25, 0, 0.09, 0.95, 0xc6ced8, { finish: "steel", seg: 12 });
          part.box(0, 1.78, 0, 0.46, 0.16, 0.4, brass, { finish: "steel" });
        },
        null,
        (t) => [0, 0.2 + 0.2 * sin(0.9 * t + (d > 0 ? PI : 0))],
      );
    });
  },

  // Cars piled up, rusty sheets, tyres and a crane over the top.
  scrapyard(kit, { wide, portal, screen, top, high, accent }) {
    flanks(kit, { portal }, 0x6a5a4a, { finish: "rust" });
    const paints = [0xc23a2c, 0x3f8fae, 0xdcb63a, 0x5f9a56, 0xc3cad3, 0x9a5cae];
    // A car seen from the side, `squash` of its height left.
    const car = (x, y, z, yaw, colour, squash = 1, turned = 0) =>
      kit.at(x, y, z, yaw, () => {
        const h = 0.62 * squash,
          o = { finish: "steel", seed: vary(x * 7 + y) };
        const side = [
          [-1.05, 0.12],
          [1.05, 0.12],
          [1.08, h * 0.85],
          [0.62, h],
          [0.36, h * 1.72],
          [-0.42, h * 1.78],
          [-0.72, h * 1.02],
          [-1.08, h * 0.95],
        ];
        const flip = turned ? ([a, b]) => [a, h * 1.8 - b] : (p) => p;
        kit.plate(side.map(flip), 0, 0.86, colour, o);
        const glass = [
            [0.52, h * 1.04],
            [0.31, h * 1.6],
            [-0.05, h * 1.64],
            [-0.05, h * 1.04],
          ].map(flip),
          rear = [
            [-0.12, h * 1.04],
            [-0.12, h * 1.64],
            [-0.38, h * 1.66],
            [-0.6, h * 1.06],
          ].map(flip);
        for (const pane of [glass, rear]) kit.plate(pane, 0.44, 0.02, 0x10161f);
        for (const s of [-0.66, 0.64]) {
          const [a, b] = flip([s, 0.16]);
          kit.arc(a, b, 0.42, 0.17, 0.11, 0x14161a, { seg: 16, sides: 6 });
          kit.column(a, b, 0.42, 0.1, 0.06, 0x8b8f96, { pitch: PI / 2, seg: 10 });
        }
        const [a, b] = flip([1.06, h * 0.62]);
        kit.box(a, b, 0.28, 0.05, 0.12, 0.16, 0xffe9b0, { glow: vary(x * 3) > 0.5 ? 0.9 : 0.1 });
      });
    const tyre = (x, y, z, o = {}) => kit.arc(x, y, z, 0.25, 0.19, 0x17191d, { seg: 18, sides: 7, ...o });
    both((d) => {
      // Corrugated sheets behind, all lengths.
      for (const [k, x] of steps(portal, wide - 0.35, 0.72).entries()) {
        const tall = min(high - 0.4, 3.6 + 2.3 * vary(k * 5 + (d > 0 ? 2 : 0)));
        kit.box(
          d * (x + 0.33),
          deck + tall / 2,
          -17.05 + 0.08 * (k % 2),
          0.78,
          tall,
          0.06,
          [0x4b3f36, 0x39434a, 0x50352a][k % 3],
          { finish: "rust", roll: (vary(k) - 0.5) * 0.07 },
        );
      }
      // Stacks of cars, highest next to the screen.
      const spots = steps(portal + 1.05, wide - 0.85, 1.75).filter((x) => x < wide - 0.7);
      if (!spots.length) spots.push(wide - 1);
      spots.forEach((x, i) => {
        // No higher than the bottom of the screen where they stand in front of it.
        const pile = max(1, min(floor((high - 1.2) / 0.86), x < screen + 1.15 ? 4 : 5, 5 - i));
        for (let k = 0; k < pile; k++)
          car(
            d * x + (vary(k * 3 + i) - 0.5) * 0.25,
            deck + k * 0.86,
            -15.95 + 0.12 * (vary(k + i * 2) - 0.5),
            (vary(k * 7 + i) - 0.5) * 0.35 + (k % 2 ? PI : 0),
            paints[(k + 2 * i + (d > 0 ? 0 : 3)) % 6],
            0.74,
            k === pile - 1 && i % 2,
          );
      });
      // Tyres and a drum at the front.
      for (let k = 0; k < 4; k++) tyre(d * (wide - 0.45), deck + 0.1 + k * 0.19, -14.95, { pitch: PI / 2 });
      for (let k = 0; k < 2; k++) tyre(d * (wide - 1.05), deck + 0.1 + k * 0.19, -14.95, { pitch: PI / 2 });
      kit.column(d * (portal - 0.1), deck + 0.42, -15.05, 0.27, 0.84, d > 0 ? 0x37566b : 0x8a3b26, {
        finish: "rust",
        seg: 16,
      });
      for (const y of [0.24, 0.6])
        kit.arc(d * (portal - 0.1), deck + y, -15.05, 0.275, 0.035, 0x3a3f46, { pitch: PI / 2, seg: 20 });
      // Beams and hazard paint round the door.
      kit.box(d * 2, 1.9, -16.32, 0.3, 3.3, 0.2, 0x59402e, { finish: "rust" });
      for (const y of steps(0.5, 3.2, 0.5)) kit.ball(d * 2, y, -16.2, 0.04, 0x8b8f96, { seg: 6, rows: 5 });
      kit.box(d * (screen + 0.14), (3.71 + top) / 2, -16.62, 0.26, top - 3.62, 0.28, 0x59402e, {
        finish: "rust",
      });
      kit.beam(
        [d * (screen + 0.14), top, -16.6],
        [d * (screen + 0.14), min(high, top + 1), -16.6],
        0.1,
        0x3a3f46,
      );
    });
    kit.box(0, 3.56, -16.28, 4.5, 0.3, 0.26, 0x59402e, { finish: "rust" });
    for (const [k, x] of steps(-1.9, 1.9, 0.38).entries())
      if (k % 2) kit.box(x, 3.56, -16.13, 0.26, 0.29, 0.02, 0xd8a21c, { roll: -0.5 });
    // The arm of a crane with a magnet, over the top where it fits.
    if (high > top + 1.1) {
      const y = min(high - 0.4, top + 1.3),
        end = wide - 1.4;
      kit.truss([-wide + 0.5, y - 0.2, -17], [end, y, -16.4], 0.42, 0xd8a21c, { finish: "steel" });
      kit.beam([end - 0.1, y, -16.3], [end - 0.1, y - 1.1, -16.3], 0.04, 0x2a2e35);
      kit.column(end - 0.1, y - 1.2, -16.3, 0.45, 0.22, 0x2a2e35, { finish: "steel", seg: 18 });
      kit.beam([-wide + 0.7, deck, -17.1], [-wide + 0.7, y + 0.3, -17.1], 0.4, 0xb8881a, { finish: "steel" });
    }
    // The show's colour in spray paint on the header.
    kit.box(0, top + 0.1, -16.6, 2 * screen + 0.5, 0.16, 0.2, accent, { finish: "rust" });
  },

  // Shards of crystal fanning out from the door, lit from inside.
  crystal(kit, { wide, portal, screen, top, high, trim }) {
    const ice = 0x9fd8f2,
      deep = 0x4a86c8;
    flanks(kit, { portal }, 0x24405e, { finish: "stone" });
    const shard = (x, y, z, lean, long, r, colour, tip = 0.28) => {
      const dir = [sin(lean), cos(lean)],
        o = { finish: "crystal", tinted: 0.75, seg: 6, caps: false, roll: -lean };
      const body = long * (1 - tip);
      kit.column(x + (dir[0] * body) / 2, y + (dir[1] * body) / 2, z, r * 0.82, body, colour, {
        ...o,
        top: r,
      });
      kit.column(
        x + dir[0] * (body + (long * tip) / 2),
        y + dir[1] * (body + (long * tip) / 2),
        z,
        r,
        long * tip,
        colour,
        { ...o, top: 0.01 },
      );
    };
    // Each has to end under the roof, inside the deck and off the screen.
    const fits = (x, y, lean, long) => {
      const roof = (high - y) / max(0.05, cos(lean)),
        side = (wide + 0.1 - abs(x)) / max(0.05, abs(sin(lean)));
      return min(long, roof, side);
    };
    both((d) => {
      const from = portal * 0.86;
      steps(0, 1, 1 / max(3, round((wide - from) / 0.55))).forEach((s, i) => {
        const x = mix(from, wide - 0.35, s),
          lean = mix(0.12, 0.62, s) + (vary(i * 3) - 0.5) * 0.16;
        // Those next to the screen go up beside it.
        const start = max(x, x > screen ? 0 : screen + 0.25);
        const long = fits(
          start,
          deck,
          lean,
          mix(high * 0.95, 2.6, s ** 0.8) * (0.82 + 0.3 * vary(i * 5 + 1)),
        );
        shard(
          d * start,
          deck - 0.1,
          -16.35 + 0.25 * vary(i),
          d * lean,
          long,
          0.26 + 0.2 * vary(i * 7),
          i % 2 ? ice : deep,
        );
      });
      // Smaller ones in front, at all angles.
      steps(portal * 0.9, wide - 0.25, 0.42).forEach((x, i) => {
        const lean = (vary(i * 5 + 2) - 0.35) * 1.05;
        shard(
          d * x,
          deck - 0.08,
          -15.3 + 0.35 * vary(i * 3),
          d * lean,
          fits(x, deck, lean, 0.9 + 1.25 * vary(i * 7 + 3)),
          0.12 + 0.1 * vary(i),
          i % 3 ? ice : trim,
        );
      });
      // Round the door, leaning over it.
      for (let k = 0; k < 8; k++) {
        const s = k / 7;
        shard(
          d * mix(1.98, 2.12, s),
          mix(deck, 3.05, s),
          -16.3 + 0.12 * (k % 2),
          d * mix(0.95, 0.5, s),
          mix(0.9, 0.62, s),
          0.13,
          k % 2 ? ice : deep,
        );
      }
    });
    for (const [k, x] of steps(-1.9, 1.9, 0.36).entries())
      shard(x, 3.72, -16.28, PI + 0.12 * sin(k * 2.1), 0.36 + 0.3 * vary(k), 0.1, k % 2 ? ice : deep, 0.6);
    // A crown behind the screen, where there is height for it.
    if (high > top + 0.7)
      for (const [k, x] of steps(-screen + 0.2, screen - 0.2, 0.62).entries()) {
        const lean = (x / screen) * 0.5;
        shard(
          x,
          top - 0.6,
          -17.35,
          lean,
          min((high - top + 0.6) / cos(lean), 1.2 + 1.7 * vary(k * 3 + 1) + 0.8 * (1 - abs(x) / screen)),
          0.22 + 0.1 * vary(k),
          k % 2 ? ice : deep,
        );
      }
  },

  // Columns of screens at every height and depth, one picture across them all.
  screens(kit, { wide, portal, screen, top, high, trim }) {
    const cabinet = (x, y, z, w, h, o = {}) => {
      kit.box(x, y, z - 0.12, w, h, 0.24, black, o);
      kit.box(x, y, z + 0.02, w - 0.05, h - 0.05, 0.05, trim, { finish: "screen", ...o });
    };
    both((d) => {
      cabinet((d * (1.8 + portal)) / 2, (deck + header) / 2, -16.44, portal - 1.8, header - deck);
      const at = steps(portal + 0.04, wide, 0.86);
      for (let i = 1; i < at.length; i++) {
        const w = at[i] - at[i - 1] - 0.09,
          x = (d * (at[i] + at[i - 1])) / 2,
          s = (i - 1) / max(1, at.length - 2);
        const tall = min(high - deck, mix(high * 0.96, 2.7, s) * (0.8 + 0.34 * vary(i * 3)));
        const z = -16 + 0.9 * vary(i * 5 + 1) + s * 0.35;
        cabinet(x, deck + tall / 2, z, w, tall);
        kit.beam([x - w / 2, deck + 0.03, z + 0.12], [x + w / 2, deck + 0.03, z + 0.12], 0.05, trim, tube());
      }
      // Loose panels hang over the outer columns.
      if (high > 7.5)
        for (const [k, x] of steps(screen + 0.8, wide - 0.4, 1.5).entries()) {
          const h = 0.8 + 0.7 * vary(k * 3 + 1),
            y = high - h / 2 - 0.25 - k * 0.55;
          if (y - h / 2 < 4.6) continue;
          cabinet(d * x, y, -15.2 + 0.4 * vary(k), 1.1, h);
          for (const v of [-0.4, 0.4])
            kit.beam([d * x + v, y + h / 2, -15.3], [d * x + v, high + 0.2, -15.3], 0.02, iron);
        }
    });
    if (high > top + 0.7)
      for (const [k, x] of steps(-screen + 0.6, screen - 0.6, 1.25).entries()) {
        const h = min(high - top - 0.15, 0.6 + 1.5 * vary(k * 5 + 2));
        cabinet(x, top + 0.1 + h / 2, -16.9 + 0.3 * vary(k), 1.14, h);
      }
  },

  // Concert stages, from the modular equipment.
  ...concerts,
  ...classics,

  // Lists of pieces that can be taken apart in the Arena Workshop.
  ...Object.fromEntries(
    Object.entries(ideas).map(([id, idea]) => [id, (kit, place) => assemble(kit, place, idea(place))]),
  ),

  // One for each big event, with its emblem where the main screen would be.
  ...Object.fromEntries(
    Object.entries(eventSets).map(([id, plan]) => [
      id,
      (kit, place) => {
        assemble(kit, place, rig(place, plan));
        dress(kit, place, id);
      },
    ]),
  ),
};
// Build a ready-made stage. Returns the update for the parts that move.
// From one bearing to another by the shorter way round.
const turnTo = (from, to, share) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

export function buildStage(kit, id, place, part, pieces) {
  const moving = [];
  // `spin` rolls a part over, `face` turns it about the vertical and `shift` moves
  // it, each by the clock. `shift` is also told how far an entrance has come on.
  const turning = (name, at, build, spin, shift, face) => {
    const mesh = part(name, build, at);
    mesh.position.set(...at);
    moving.push({ mesh, at, spin, shift, face });
  };
  // The same for a wheel put together from the kit, `rate` radians a second.
  const wheel = (at, rate, build) => {
    for (const mesh of place.wheel(at, build)) moving.push({ mesh, at, spin: (t) => rate * t });
  };
  const all = { ...place, turning, wheel };
  // Somebody's own stage is a list of pieces.
  if (pieces) assemble(kit, all, pieces);
  else stages[id](kit, all);
  const { lamps } = place;
  // `cue` is the entrance's light. Without motion the lamps hold still and only
  // take its colour.
  return (t, cue, motion = true) => {
    lamps?.list.forEach((lamp, i) => {
      const { rest } = lamp,
        now = lampAt(rest.look, rest, motion ? t : 0, cue);
      const { aim } = cue;
      // One that follows somebody swings round to whoever is on the walk.
      if (rest.look === "follow" && motion && aim?.weight > 0 && !lamp.turn) {
        const to = aimAt(plus(lamp.at, place.origin), [aim.x, aim.y ?? 1, aim.z], lamp.hang);
        now.pan = turnTo(now.pan, to.pan, aim.weight);
        now.tilt += (to.tilt - now.tilt) * aim.weight;
      }
      lamps.set(i, now);
    });
    const open = motion ? (cue.wash ?? 0) : 0;
    for (const { mesh, at, spin, shift, face } of moving) {
      if (spin) mesh.rotation.z = spin(t);
      if (face) mesh.rotation.y = face(t);
      if (!shift) continue;
      const [x, y, z = 0] = shift(t, open);
      mesh.position.set(at[0] + x, at[1] + y, at[2] + z);
    }
  };
}
