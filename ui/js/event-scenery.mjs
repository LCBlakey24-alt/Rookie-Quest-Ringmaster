// The scenery of the stages in event-stages.mjs, one set for each event, drawn
// on both sides of the doorway. Everything stands on the deck between `from`
// and `to` from the middle, and stays lower than `under`, where the screens
// begin. `k` is one in an arena and less in a smaller building, which gets
// fewer and smaller pieces of the same thing.
import {
  barrel,
  black,
  blend,
  bolt,
  bone,
  bulbs,
  chain,
  cloud,
  curve,
  deck,
  dome,
  drum,
  ember,
  fire,
  flag,
  gear,
  girder,
  gold,
  hoop,
  icicle,
  iron,
  lantern,
  mix,
  move,
  palm,
  pillar,
  pts,
  rock,
  sand,
  sea,
  sign,
  spark,
  speakers,
  spike,
  spread,
  star,
  steel,
  stone,
  stroke,
  tone,
  tree,
  tube,
  vary,
  wood,
  zap,
} from "./stage-props.mjs";

const { PI, sin, cos, max, min, round, floor } = Math;
const both = (draw) => [-1, 1].forEach(draw);
const lit = { glow: 0.35 };
const flat = { pitch: PI / 2 };
// How tall a piece may be: as asked, or as much as there is room for.
const tall = (p, metres) => min(metres * (0.45 + 0.55 * p.k), p.under - deck - 0.1);

// Rings of colour on a round board, with its middle at the origin.
function bull(kit, r, colours) {
  colours.forEach((colour, i) =>
    kit.column(0, 0, 0.03 * i, r * (1 - i / colours.length), 0.08, colour, { ...flat, seg: 28, glow: 0.45 }),
  );
}
// A clump of crystal points leaning away from one another.
function clump(kit, x, z, high, colours, count = 6, y = deck) {
  for (let i = 0; i < count; i++) {
    const s = count > 1 ? (i / (count - 1)) * 2 - 1 : 0,
      far = 1 - 0.55 * Math.abs(s) - 0.12 * (i % 2);
    spike(
      kit,
      x + s * high * 0.22,
      z + (i % 2 ? 0.16 : 0) * high * 0.4,
      high * far,
      high * 0.105,
      colours[i % colours.length],
      {
        roll: -s * 0.55,
        y,
        glow: i % 3 === 1 ? 0.75 : 0.25,
      },
    );
  }
}
const crate = (kit, x, y, z, size, colour = wood, yaw = 0) => {
  kit.box(x, y + size / 2, z, size, size, size, colour, { finish: "planks", yaw });
  for (const v of [0.06, 0.94])
    kit.box(x, y + size * v, z, size * 1.03, size * 0.1, size * 1.03, tone(colour, 0.65), {
      finish: "planks",
      yaw,
    });
};
// A heap of soft snow, sand or earth along the front.
const drift = (kit, x, z, wide, high, colour, o = {}) =>
  kit.ball(x, deck, z, wide / 2, colour, { seg: 16, rows: 8, tall: (2 * high) / wide, glow: 0.25, ...o });
// A snowflake about the origin.
function flake(kit, r, colour) {
  for (let i = 0; i < 3; i++)
    kit.box(0, 0, 0, 2 * r, r * 0.1, 0.08, colour, { roll: (i * PI) / 3, glow: 0.8 });
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    for (const [far, long] of [
      [0.5, 0.36],
      [0.76, 0.24],
    ])
      for (const d of [-1, 1]) {
        const from = [cos(a) * r * far, sin(a) * r * far, 0];
        kit.beam(
          from,
          [from[0] + cos(a + d) * r * long, from[1] + sin(a + d) * r * long, 0],
          r * 0.08,
          colour,
          { glow: 0.8 },
        );
      }
  }
}
// A small copy of the event's emblem on a post.
function post(kit, p, x, z, y, r, { a = p.a, b = p.b, flip = false, pole = iron } = {}) {
  kit.beam([x, deck, z - 0.12], [x, y, z - 0.12], 0.1, pole, { finish: "steel", seg: 8 });
  sign(kit, p.id, { x, y, z: z - 0.05, r, a, b, depth: 0.09, flip });
}
// A burning bowl on a stand.
function brazier(kit, x, z, high, r, a = ember, b = 0xffc04a) {
  for (const s of [-1, 0, 1])
    kit.beam([x + s * r * 0.8, deck, z + (s ? 0.1 : -0.3)], [x - s * r * 0.3, deck + high, z], 0.06, iron, {
      finish: "steel",
    });
  kit.column(x, deck + high + r * 0.25, z, r * 0.55, r * 0.5, iron, { top: r, seg: 14, finish: "steel" });
  fire(kit, x, z + 0.05, r * 1.5, a, b, deck + high + r * 0.35);
}
const sway =
  (much, pace, late = 0) =>
  (t) =>
    much * sin(t * pace + late);

export const scenery = {
  // Bullseyes on easels, and one row that slides like a shooting range at a fair.
  targets(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.7, 1), 0.6 * p.k + 0.1).entries()) {
        const r = min(0.95, 0.55 + 0.4 * p.k) * (i % 2 ? 0.72 : 1),
          y = deck + tall(p, i % 2 ? 2.9 : 1.9) - (i % 2 ? r : 0);
        for (const s of [-1, 1])
          kit.beam([d * x + s * r * 0.85, deck, -15.85], [d * x, y + r * 0.5, -16], 0.09, wood, {
            finish: "planks",
          });
        kit.beam([d * x, deck, -16.7], [d * x, y + r * 0.4, -16.05], 0.09, wood, { finish: "planks" });
        kit.at(d * x, y, -15.85, 0, (k) => bull(k, r, [p.a, bone, p.a, bone, p.a]));
        const stuck = [d * x + r * 0.22, y + r * 0.16];
        kit.beam([...stuck, -15.75], [stuck[0] + 0.12, stuck[1] + 0.2, -14.95], 0.04, bone);
      }
      const y = p.under - 0.55 * p.k - 0.15,
        reach = p.room * 0.16;
      if (p.k < 0.6) return;
      kit.box(d * p.mid, y - 0.42, -16.2, p.room, 0.14, 0.3, wood, { finish: "planks" });
      p.turning(
        "Sliding piece",
        [d * p.mid, y, -16.1],
        (k) => {
          for (const x of spread(-p.room * 0.28, p.room * 0.28, 4))
            k.at(x, 0, 0, 0, (one) => bull(one, 0.34 * p.k + 0.08, [bone, p.a, bone, p.a]));
        },
        null,
        (t) => [d * reach * sin(t * 0.35), 0],
      );
    });
  },

  // Teeth along the doorway and splinters of plate glass standing in the floor.
  glassjaw(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(0.5, 3), 0.45 * p.k + 0.2).entries()) {
        // Broken panes, each with a bright edge, thrown every way.
        const high = tall(p, 1.9 + 3.6 * vary(i + 3)),
          w = (0.42 + 0.34 * vary(i, 3)) * (0.45 + 0.6 * p.k),
          tip = w * (vary(i, 5) - 0.5),
          z = -15.4 - 0.32 * (i % 4),
          way = { x: d * x, y: deck, roll: d * (0.3 - 0.52 * vary(i, 4)) };
        const pane = (by) => [
          [-w * 0.5 * by, 0],
          [w * 0.5 * by, 0],
          [w * 0.62 * by, high * 0.42],
          [tip, high * (0.9 + 0.1 * by)],
          [-w * 0.55 * by, high * 0.62],
        ];
        kit.plate(pane(1), z, 0.05, 0xeafcff, { ...way, glow: 0.75 });
        kit.plate(pane(0.78), z + 0.04, 0.04, i % 3 ? p.a : tone(p.a, 0.6), { ...way, glow: 0.5 });
      }
      for (const [i, x] of spread(2.1, p.portal - 0.2, max(3, round(5 * p.k))).entries())
        kit.plate(
          pts("-.5 0, .5 0, .42 .7, .2 1, -.2 1, -.42 .7").map(([u, v]) => [
            u * 0.42,
            v * (0.5 + 0.12 * (i % 2)),
          ]),
          -16.1,
          0.2,
          bone,
          { x: d * x, y: deck, glow: 0.45 },
        );
      kit.box((d * (1.9 + p.portal)) / 2, deck + 0.05, -16.05, p.portal - 1.9, 0.2, 0.42, p.b, lit);
    });
  },

  // A quay: red and white light towers, piles tied with rope, crates and a sea
  // that moves.
  lighthouse(kit, p) {
    both((d) => {
      const x = d * (p.to - 0.9 * p.k - 0.1),
        high = tall(p, 5.4),
        r = 0.62 * p.k + 0.12;
      for (let i = 0; i < 6; i++)
        kit.column(
          x,
          deck + (high * 0.74 * (i + 0.5)) / 6,
          -16.2,
          r * (1 - i * 0.07),
          (high * 0.74) / 6,
          i % 2 ? bone : 0xd8392f,
          { top: r * (1 - (i + 1) * 0.07), seg: 20, glow: 0.3, caps: false },
        );
      kit.column(x, deck + high * 0.76, -16.2, r * 0.95, high * 0.035, iron, { seg: 20 });
      kit.column(x, deck + high * 0.84, -16.2, r * 0.42, high * 0.12, 0xffd97a, { seg: 14, glow: 1 });
      kit.column(x, deck + high * 0.95, -16.2, r * 0.62, high * 0.1, 0xd8392f, {
        top: 0.03,
        seg: 16,
        glow: 0.3,
      });
      kit.flare(x, deck + high * 0.84, -15.7, 2.2 * p.k + 0.6);
      const piles = p.xs(p.many(0.9, 2), 0.25).slice(0, -1);
      for (const [i, at] of piles.entries()) {
        const up = tall(p, 1.5 + 0.7 * vary(i + 2));
        kit.column(d * at, deck + up / 2, -15.7, 0.17, up, wood, { seg: 10, finish: "planks" });
        kit.column(d * at, deck + up * 0.8, -15.7, 0.2, 0.16, 0xcdb48a, { seg: 10 });
        if (i)
          chain(
            kit,
            [d * piles[i - 1], deck + up * 0.8, -15.6],
            [d * at, deck + up * 0.8, -15.6],
            0.18,
            0.16,
            0xcdb48a,
          );
      }
      if (p.k > 0.6) {
        crate(kit, d * (p.from + 0.7), deck, -16.5, 1);
        crate(kit, d * (p.from + 0.6), deck + 1, -16.5, 0.75, 0x6f4a2a, 0.3);
        barrel(kit, d * (p.from + 1.7), deck, -16.5, 0.38, 1.05, 0x3f6f8a);
      }
      for (const [i, z] of [-15.35, -15.1].entries())
        p.turning(
          "Sliding piece",
          [d * p.mid, 0, z],
          (k) =>
            sea(k, -p.room / 2, p.room / 2, deck + 0.22 - i * 0.12, 0, i ? 0x2f86c0 : 0x1d5f92, {
              shift: i * 0.4,
            }),
          null,
          (t) => [0.12 * sin(t * 0.7 + i * 2), 0.04 * sin(t * 0.9 + i)],
        );
    });
  },

  // Black crystal, blue inside.
  blackice(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.5, 1), 1.6 * p.k + 0.1).entries())
        clump(
          kit,
          d * x,
          -15.9 + 0.35 * (i % 2),
          min(tall(p, i % 2 ? 2.4 : 4.2), p.room),
          [0x2c3c5e, p.a, 0x3b5488, 0x24324f, p.b],
          7,
        );
      for (const x of spread(2.3, p.portal - 0.1, 3))
        clump(kit, d * x, -16.05, 0.9, [p.a, 0x1a2438, 0x27395c], 4);
      kit.box(d * p.mid, deck + 0.04, -15.7, p.room, 0.08, 1.5, 0x0d1524, { finish: "crystal", tinted: 0.3 });
    });
  },

  // Great flakes that turn slowly, over drifts of snow.
  snowflake(kit, p) {
    both((d) => {
      const list = p.xs(p.many(1.6, 1), 0.7 * p.k + 0.3);
      for (const [i, x] of list.entries()) {
        const r = (i % 2 ? 0.62 : 0.95) * (0.35 + 0.65 * p.k),
          y = max(deck + r + 0.45, deck + tall(p, i % 2 ? 3.9 : 2.6) - r);
        kit.beam([d * x, deck, -16.05], [d * x, y, -16.05], 0.07, 0x9db4cc, { finish: "steel" });
        p.turning(
          "Turning piece",
          [d * x, y, -15.85],
          (k) => flake(k, r, i % 2 ? 0xffffff : p.a),
          (t) => d * (i % 2 ? -0.1 : 0.08) * t,
        );
      }
      for (const [i, x] of p.xs(p.many(1.1, 2), 0.4).entries())
        drift(
          kit,
          d * p.keep(x, (1.5 * p.k + 0.4) / 2),
          -15.55 + 0.3 * (i % 2),
          1.5 * p.k + 0.4,
          0.42 + 0.25 * (i % 2),
          0xe8f2ff,
        );
      for (const [i, x] of spread(1.95, p.portal, max(5, round(10 * p.k))).entries())
        icicle(kit, d * x, 3.42, -16.25, 0.35 + 0.55 * vary(i + 5), 0.07, 0xcfeaff);
    });
  },

  // Floes pushed up on end, an anchor on its chain and a mast with signal flags.
  shipsbow(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(0.95, 2), 0.5 * p.k + 0.1).entries()) {
        const h = tall(p, 1 + 1.9 * vary(i + 4)),
          w = 0.9 * p.k + 0.35;
        kit.plate(
          [
            [-w * 0.6, 0],
            [w * 0.55, 0],
            [w * 0.5, h * 0.7],
            [w * 0.1, h],
            [-w * 0.45, h * 0.62],
          ],
          -15.5 - 0.5 * (i % 2),
          0.4,
          i % 2 ? 0xbfe6f5 : 0x8fcfe8,
          {
            x: d * x,
            y: deck - 0.05,
            finish: "crystal",
            roll: d * (0.28 - 0.5 * vary(i, 2)),
            glow: 0.35,
          },
        );
      }
      const x = d * (p.mid + p.room * 0.12),
        top = deck + tall(p, 5.6);
      kit.beam([x, deck, -16.4], [x, top, -16.4], 0.16, 0xc9b38a, { seg: 10, finish: "planks" });
      kit.beam([x - p.room * 0.3, top * 0.8, -16.4], [x + p.room * 0.3, top * 0.8, -16.4], 0.1, 0xc9b38a, {
        seg: 8,
      });
      for (const s of [-1, 1]) {
        kit.beam([x, top, -16.4], [x + s * p.room * 0.42, deck + 0.4, -16.4], 0.03, 0xd8d8d0);
        const flags = max(3, round(6 * p.k));
        for (let i = 1; i <= flags; i++) {
          const t = i / (flags + 1.5);
          kit.box(
            x + s * p.room * 0.42 * t,
            mix(top, deck + 0.4, t) - 0.16,
            -16.36,
            0.3,
            0.26,
            0.03,
            [p.b, 0xf4ecd8, 0x2f6fb0, 0xe0ae45][i % 4],
            { glow: 0.45 },
          );
        }
      }
      const ax = d * (p.from + 0.55 * p.k + 0.1),
        s = 0.55 * p.k + 0.25,
        ay = deck + s * 1.35;
      kit.beam([ax, ay - s, -15.3], [ax, ay + s, -15.3], s * 0.22, 0x55637a, { finish: "steel" });
      kit.arc(ax, ay - s * 0.1, -15.3, s * 0.85, s * 0.24, 0x55637a, {
        from: PI * 1.05,
        to: PI * 1.95,
        finish: "steel",
        seg: 16,
      });
      kit.beam([ax - s * 0.5, ay + s * 0.7, -15.3], [ax + s * 0.5, ay + s * 0.7, -15.3], s * 0.18, 0x55637a, {
        finish: "steel",
      });
      kit.arc(ax, ay + s * 1.2, -15.3, s * 0.2, s * 0.1, 0x55637a, { finish: "steel", seg: 14 });
    });
  },

  // Masks in other colours, looking at one another, under strings of cut paper.
  masks(kit, p) {
    const pairs = [
      [0x2f6fd6, 0xf2c230],
      [0xe8402c, 0xf4ecd8],
      [0x7a3bb8, 0x5fd06a],
      [0xf08a24, 0x12a3a3],
    ];
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.9, 1), 0.6 * p.k + 0.35).entries()) {
        const [a, b] = pairs[(i + (d > 0 ? 2 : 0)) % 4],
          r = (i % 2 ? 0.72 : 0.95) * (0.4 + 0.6 * p.k);
        post(kit, p, d * x, -15.7, max(deck + r + 0.25, deck + tall(p, i % 2 ? 4.4 : 2.7) - r), r, {
          a,
          b,
          flip: d < 0,
          pole: gold,
        });
      }
      for (const [row, y] of [p.under - 0.1, p.under - 0.75].slice(0, p.k > 0.6 ? 2 : 1).entries()) {
        const count = p.many(0.52, 3);
        kit.beam([d * p.from, y, -16.5], [d * p.to, y, -16.5], 0.025, bone);
        for (const [i, x] of p.xs(count, 0.25).entries())
          kit.plate(
            pts("-.22 0, .22 0, .22 -.36, .11 -.46, 0 -.36, -.11 -.46, -.22 -.36"),
            -16.48,
            0.02,
            [p.a, p.b, 0xf2c230, 0x2f6fd6][(i + row) % 4],
            { x: d * x, y, holes: [pts("0 -.08, .08 -.18, 0 -.28, -.08 -.18")], glow: 0.5 },
          );
      }
    });
  },

  // Black cones with lava running down them, and burning rocks.
  volcano(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(2.2, 1), 0.9 * p.k + 0.3).entries()) {
        const h = tall(p, i % 2 ? 2.5 : 3.9),
          r = min(h * 0.42, p.room * 0.32);
        kit.column(d * x, deck + h / 2, -16.1, r, h, 0x6a4c44, {
          top: r * 0.24,
          seg: 9,
          finish: "stone",
          caps: false,
          glow: 0.3,
        });
        kit.column(d * x, deck + h, -16.1, r * 0.24, 0.05, 0xffb03a, { seg: 9, glow: 1 });
        for (const [j, s] of [-0.5, 0.06, 0.55].entries()) {
          const run = curve(
            [
              [0, 1],
              [s * 0.3 + 0.06, 0.72],
              [s * 0.55 - 0.05, 0.45],
              [s, j === 1 ? 0.02 : 0.24],
            ],
            { closed: false },
          );
          run.slice(1).forEach(([u, v], n) => {
            const at = ([m, y]) => {
              const out = mix(r, r * 0.24, y) + 0.03,
                a = m * 0.9;
              return [d * x + sin(a) * out, deck + y * h, -16.1 + cos(a) * out];
            };
            const [from, to] = [at(run[n]), at([u, v])];
            kit.beam(from, to, 0.2 * p.k + 0.06, p.a, { glow: 0.85 });
            // Hottest in the middle.
            const near = ([a, b, c]) => [a, b, c + 0.09 * p.k + 0.03];
            kit.beam(near(from), near(to), 0.08 * p.k + 0.03, 0xffc04a, { glow: 1 });
          });
        }
        fire(kit, d * x, -16.1, r * 0.55, p.a, 0xffc04a, deck + h - 0.1);
      }
      for (const [i, x] of p.xs(p.many(0.8, 2), 0.2).entries()) {
        rock(
          kit,
          d * x,
          deck + 0.14,
          -15.1 + 0.3 * vary(i),
          0.2 + 0.18 * vary(i, 2),
          i % 3 ? 0x33241f : p.a,
          { glow: i % 3 ? 0.05 : 0.8 },
        );
      }
    });
  },

  // Rays round the emblem, and suns and moons that turn on their posts.
  eclipse(kit, p) {
    const rays = 28;
    for (let i = 0; i < rays; i++) {
      const a = (2 * PI * i) / rays,
        far = p.r * (i % 2 ? 1.2 : 1.32);
      const y = p.crest + sin(a) * far;
      if (y < 3.8 || y > p.high || Math.abs(cos(a) * far) < 0.1) continue;
      tube(
        kit,
        [cos(a) * p.r * 1.05, p.crest + sin(a) * p.r * 1.05, -17.25],
        [cos(a) * far, y, -17.25],
        0.07,
        i % 2 ? p.b : p.a,
        5,
      );
    }
    both((d) => {
      for (const [i, x] of p.xs(p.many(2.1, 1), 0.7 * p.k + 0.35).entries()) {
        const r = 0.8 * (0.4 + 0.6 * p.k) * (i % 2 ? 0.8 : 1),
          y = max(deck + r + 0.2, deck + tall(p, i % 2 ? 4.3 : 2.7) - r);
        kit.beam([d * x, deck, -16.05], [d * x, y, -16.05], 0.1, gold, { finish: "steel" });
        const sun = i % 2 === (d > 0 ? 0 : 1);
        p.turning(
          "Turning piece",
          [d * x, y, -15.8],
          (k) => {
            if (sun) {
              k.plate(star(0, 0, r, r * 0.68, 14), 0, 0.1, p.a, { glow: 0.7 });
              k.column(0, 0, 0.08, r * 0.55, 0.1, 0xffe08a, { ...flat, seg: 26, glow: 0.8 });
            } else {
              const moon = Array.from({ length: 25 }, (_, n) => [
                cos(0.9 + (n * 4.5) / 24) * r,
                sin(0.9 + (n * 4.5) / 24) * r,
              ]);
              const cut = Array.from({ length: 21 }, (_, n) => [
                r * 0.42 + cos(5.12 - (n * 3.95) / 20) * r * 0.8,
                sin(5.12 - (n * 3.95) / 20) * r * 0.8,
              ]);
              k.plate([...moon, ...cut], 0, 0.12, bone, { glow: 0.75 });
            }
          },
          (t) => (sun ? 0.07 * t : 0.18 * sin(t * 0.4)),
        );
      }
      for (let i = 0; i < round(9 * p.k) + 2; i++)
        spark(
          kit,
          d * mix(p.from, p.to, vary(i + 3)),
          mix(deck + 0.6, p.under - 0.2, vary(i, 2)),
          -16.7,
          0.07 + 0.09 * vary(i, 3),
          i % 2 ? bone : p.b,
          4,
        );
      for (const [i, x] of p.xs(p.many(1.1, 2), 0.3).entries())
        kit.column(d * x, deck + 0.2, -15.2, 0.16, 0.4 - 0.1 * (i % 2), i % 2 ? p.b : p.a, {
          seg: 12,
          glow: 0.5,
        });
    });
  },

  // Canopies that ride up and down, with a crate or a sandbag under each.
  parachutes(kit, p) {
    both((d) => {
      const list = p.xs(p.many(1.7, 1), 0.65 * p.k + 0.35);
      for (const [i, x] of list.entries()) {
        const r = 0.85 * (0.4 + 0.6 * p.k) * (i % 2 ? 0.82 : 1),
          y = deck + max(r * 2.1, tall(p, i % 2 ? 4.7 : 3.2) - r);
        p.turning(
          "Sliding piece",
          [d * x, y, -15.85],
          (k) => {
            const cells = 6;
            for (let n = 0; n < cells; n++) {
              const edge = (s) => PI * (1 - s / cells);
              const [f, t] = [edge(n), edge(n + 1)];
              const rim = [0, 0.5, 1].map((s) => mix(f, t, s)).map((a) => [cos(a) * r, sin(a) * r * 0.8]);
              const foot = [mix(rim[0][0], rim[2][0], 0.5), 0.07 * r + 0.12 * r * Math.min(1, 1)];
              k.plate(
                [
                  rim[0],
                  rim[1],
                  rim[2],
                  ...(n === cells - 1 ? [] : [[cos(t) * r * 0.98, 0]]),
                  foot,
                  ...(n ? [[cos(f) * r * 0.98, 0]] : []),
                ],
                n % 2 ? 0.02 : 0,
                0.14,
                [p.a, p.b, bone][(n + i) % 3],
                { glow: 0.5 },
              );
              k.beam([cos(t) * r * 0.95, 0, 0], [0, -r * 0.95, 0], 0.02, bone);
            }
            k.box(0, -r * 1.12, 0, r * 0.4, r * 0.36, r * 0.36, wood, { finish: "planks" });
          },
          (t) => 0.05 * sin(t * 0.6 + i * 1.7),
          (t) => [0.1 * sin(t * 0.45 + i), 0.16 * p.k * sin(t * 0.5 + i * 2.1)],
        );
      }
      for (const [i, x] of p.xs(p.many(1.4, 1), 0.4).entries())
        crate(
          kit,
          d * x,
          deck,
          -15.3 - 0.5 * (i % 2),
          0.45 + 0.25 * vary(i + 2) * p.k,
          i % 2 ? 0x8a6239 : 0x5f6f45,
          0.3 * i,
        );
      for (const x of spread(2.42, p.portal - 0.3, 3)) cloud(kit, d * x, deck + 0.3, -16.05, 0.55, 0xdfeaf5);
    });
  },

  // A great pair of scales on each side, tipping slowly, between marble columns.
  scales(kit, p) {
    both((d) => {
      const h = tall(p, 4.4),
        x = d * p.mid,
        arm = min(p.room * 0.32, 1.5);
      kit.column(x, deck + 0.12, -15.9, 0.6 * p.k + 0.2, 0.24, gold, { seg: 20, glow: 0.2 });
      kit.column(x, deck + h * 0.45, -15.9, 0.1 * p.k + 0.04, h * 0.9, gold, { seg: 12, glow: 0.25 });
      kit.ball(x, deck + h * 0.93, -15.9, 0.17 * p.k + 0.06, 0xffe08a, { glow: 0.4 });
      const tip = (t) => 0.13 * sin(t * 0.4 + d);
      p.turning(
        "Turning piece",
        [x, deck + h * 0.85, -15.75],
        (k) => k.box(0, 0, 0, 2 * arm, 0.1 * p.k + 0.03, 0.1, gold, { glow: 0.3 }),
        tip,
      );
      for (const s of [-1, 1])
        p.turning(
          "Sliding piece",
          [x, deck + h * 0.85, -15.75],
          (k) => {
            const w = arm * 0.42,
              drop = h * 0.4;
            for (const e of [-1, 1]) k.beam([0, 0, 0], [e * w, -drop, 0], 0.025, 0xe8d9a0);
            k.column(0, -drop - 0.06, 0, w * 0.5, 0.14, gold, { top: w * 1.08, seg: 18, glow: 0.3 });
            if (s < 0)
              for (let i = 0; i < 4; i++)
                k.column(0, -drop + 0.06 + i * 0.09, 0, w * (0.6 - 0.07 * i), 0.08, 0xffd35a, {
                  seg: 16,
                  glow: 0.4,
                });
            else k.ball(0, -drop + w * 0.42, 0, w * 0.5, 0x9aa7b8, { finish: "steel" });
          },
          null,
          (t) => [s * arm * (cos(tip(t)) - 0), s * arm * sin(tip(t))],
        );
      for (const at of [p.from + 0.3, p.to - 0.3])
        pillar(kit, d * at, -16.4, tall(p, 4.9), 0.24 * p.k + 0.06, 0x3f8a6a, lit);
      for (const [i, at] of p.xs(p.many(1, 2), 0.25).entries())
        for (let n = 0; n < 2 + round(4 * vary(i + 2)); n++)
          kit.column(d * at, deck + 0.05 + n * 0.09, -15.15, 0.2, 0.075, n % 2 ? 0xe0ae45 : 0xffd35a, {
            seg: 16,
            glow: 0.3,
          });
    });
  },

  // Broken rings one outside another, opening out from the emblem, and turning
  // against each other.
  shockwave(kit, p) {
    const rings = p.k < 0.6 ? 2 : 4;
    for (let i = 0; i < rings; i++) {
      const r = p.r * 1.06 + 0.22 + i * 0.26 * (0.5 + 0.5 * p.k);
      if (p.crest + r > p.high - 0.1) break;
      const cut = p.crest - 3.75 < r ? Math.asin((p.crest - 3.85) / r) : PI / 2;
      hoop(kit, 0, p.crest, -17.3 - i * 0.12, r, 0.09, i % 2 ? p.b : p.a, {
        from: -cut,
        to: PI + cut,
        glow: 5,
      });
    }
    both((d) => {
      const r = min(p.room * 0.4, (p.under - deck) * 0.46),
        y = deck + r + 0.15,
        x = d * p.mid;
      for (const s of [-1, 1])
        kit.beam([x + s * r * 0.6, deck, -16.3], [x, y, -16.3], 0.14, iron, { finish: "steel" });
      for (let i = 0; i < 4; i++)
        p.turning(
          "Turning piece",
          [x, y, -16 + 0.12 * i],
          (k) => {
            const ring = r * (1 - i * 0.24),
              parts = 5 - i;
            for (let n = 0; n < max(2, parts); n++) {
              const from = (n * 2 * PI) / max(2, parts);
              k.arc(0, 0, 0, ring, 0.17 * p.k + 0.05, i % 2 ? p.b : p.a, {
                from,
                to: from + (1.45 * PI) / max(2, parts),
                glow: 0.85,
                seg: 18,
              });
            }
          },
          (t) => (i % 2 ? -1 : 1) * (0.1 + 0.03 * i) * t,
        );
      p.turning(
        "Turning piece",
        [x, y, -15.5],
        (k) => k.plate(star(0, 0, r * 0.3, r * 0.14, 12), 0, 0.1, 0xffffff, { glow: 0.9 }),
        (t) => 0.12 * t,
      );
    });
  },

  // Ribbons of wind curling over drifts of snow.
  whitewind(kit, p) {
    both((d) => {
      const rows = p.k < 0.6 ? 3 : 5;
      for (let i = 0; i < rows; i++) {
        const y = mix(deck + 0.9, p.under - 0.5, rows > 1 ? i / (rows - 1) : 0.5),
          r = (0.24 + 0.16 * vary(i + 2)) * (0.5 + 0.6 * p.k),
          far = p.room * (0.6 + 0.35 * vary(i, 3));
        p.turning(
          "Sliding piece",
          [d * p.from, y, -16 + 0.22 * (i % 3)],
          (k) => {
            const wave = Array.from({ length: 13 }, (_, n) => [
              d * (far - r) * (n / 12),
              0.1 * sin((n / 12) * 7 + i),
              0,
            ]);
            for (let n = 1; n < wave.length; n++)
              k.beam(wave[n - 1], wave[n], 0.09 * p.k + 0.03, i % 2 ? p.a : 0xffffff, { seg: 8, glow: 0.85 });
            const [ex, ey] = wave.at(-1),
              curl = Array.from({ length: 19 }, (_, n) => {
                const a = -PI / 2 + (n / 18) * 1.6 * PI,
                  s = r * (1 - 0.45 * (n / 18));
                return [ex + d * cos(a) * s, ey + r + sin(a) * s, 0];
              });
            for (let n = 1; n < curl.length; n++)
              k.beam(
                curl[n - 1],
                curl[n],
                (0.09 * p.k + 0.03) * (1 - 0.4 * (n / 18)),
                i % 2 ? p.a : 0xffffff,
                { seg: 8, glow: 0.85 },
              );
          },
          null,
          (t) => [d * 0.12 * sin(t * 0.5 + i * 1.3), 0.05 * sin(t * 0.7 + i)],
        );
        kit.beam(
          [d * (p.from + 0.05), y - 0.03, -16.55],
          [d * (p.from + 0.05), y - 0.03, -15.6],
          0.07,
          0x9db4cc,
        );
      }
      kit.beam(
        [d * (p.from + 0.05), deck, -16.5],
        [d * (p.from + 0.05), p.under - 0.3, -16.5],
        0.1,
        0x9db4cc,
        { finish: "steel" },
      );
      for (const [i, x] of p.xs(p.many(1, 2), 0.4).entries())
        drift(
          kit,
          d * p.keep(x, (1.6 * p.k + 0.35) / 2),
          -15.5 + 0.25 * (i % 2),
          1.6 * p.k + 0.35,
          0.5 - 0.18 * (i % 2),
          0xf2f7ff,
        );
    });
  },

  // Barricades of crates and sandbags with flags flying over them.
  raisedfist(kit, p) {
    both((d) => {
      const count = p.many(0.75, 2),
        size = min(0.72, p.room / count);
      for (const [i, x] of p.xs(count, size / 2 + 0.05).entries()) {
        const up = 1 + round((p.k > 0.6 ? 2.2 : 1) * vary(i + 5));
        for (let n = 0; n < up; n++)
          crate(
            kit,
            d * x,
            deck + n * size,
            -16.1,
            size * 0.96,
            [wood, 0x6a5232, 0x855c34][(i + n) % 3],
            0.14 * (vary(i + n) - 0.5),
          );
      }
      for (let row = 0; row < 3; row++)
        for (const [i, x] of p.xs(p.many(0.5, 3) - row, 0.3 + 0.24 * row).entries())
          kit.ball(d * x, deck + 0.13 + row * 0.2, -15.3, 0.27, 0xb09a6c, {
            seg: 10,
            rows: 6,
            tall: 0.46,
            yaw: 0.1 * i,
            finish: "cloth",
          });
      for (const [i, x] of p.xs(p.many(1.35, 2), 0.35).entries())
        flag(kit, d * x, -15.8, tall(p, 4.6 - 0.9 * (i % 2)), i % 2 ? bone : p.a, {
          d: x > p.mid ? -d : d,
          wide: 0.95 * p.k + 0.25,
          high: 0.6 * p.k + 0.16,
          pole: 0xc9b38a,
        });
    });
  },

  // Tubes of blue that have dropped to nothing, and ice on everything.
  thermometer(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.15, 2), 0.35).entries()) {
        const h = tall(p, 4.5 - 0.7 * (i % 3)),
          r = 0.17 * p.k + 0.07;
        kit.column(d * x, deck + r * 1.9, -15.9, r * 1.9, r * 3.4, 0xdcecf8, {
          seg: 18,
          top: r * 1.9,
          glow: 0.35,
        });
        kit.ball(d * x, deck + r * 1.9, -15.6, r * 1.5, p.a, { glow: 0.9 });
        kit.column(d * x, deck + h / 2 + r * 2, -15.95, r * 1.25, h - r * 4, 0xeaf4ff, {
          seg: 14,
          glow: 0.4,
        });
        const fill = (h - r * 5) * (0.62 - 0.14 * i);
        kit.column(d * x, deck + r * 3.4 + max(0.2, fill) / 2, -15.72, r * 0.62, max(0.2, fill), p.a, {
          seg: 10,
          glow: 0.95,
        });
        for (let n = 0; n < 6; n++)
          kit.box(
            d * x + r * 0.9,
            deck + r * 5 + ((h - r * 8) * n) / 5,
            -15.72,
            r * 0.9,
            0.03,
            0.05,
            0x22303f,
          );
      }
      for (const [i, x] of p.xs(p.many(0.45, 4), 0.1).entries())
        icicle(kit, d * x, p.under + 0.12, -16.75, 0.4 + 0.9 * vary(i + 3) * p.k, 0.09, 0xcfeaff);
      for (const [i, x] of p.xs(p.many(1.1, 2), 0.35).entries())
        drift(
          kit,
          d * p.keep(x, (1.2 * p.k + 0.3) / 2),
          -15.3,
          1.2 * p.k + 0.3,
          0.3 + 0.12 * (i % 2),
          0xeef5ff,
        );
      for (const [i, x] of spread(1.95, p.portal, max(5, round(9 * p.k))).entries())
        icicle(kit, d * x, 3.42, -16.25, 0.3 + 0.6 * vary(i + 9), 0.07, 0xcfeaff);
    });
  },

  // The bar: barrels, taps and a shelf of bottles under a hanging sign.
  tavern(kit, p) {
    const glass = [0x3f8a4a, 0xd98a2a, 0x8a2a2a, 0xe8d9a0, 0x2f6f8a];
    both((d) => {
      const x = d * p.mid,
        w = p.room - 0.2,
        h = tall(p, 4);
      kit.box(x, deck + h / 2, -16.75, w, h, 0.12, 0x4a2c18, { finish: "planks" });
      for (const s of [-1, 1])
        kit.box(x + (s * w) / 2, deck + h / 2, -16.6, 0.2, h, 0.3, 0x2f1c10, { finish: "planks" });
      kit.box(x, deck + h, -16.5, w + 0.3, 0.22, 0.6, 0x2f1c10, { finish: "planks" });
      bulbs(kit, x, deck + h - 0.16, -16.18, w, 0.07);
      const shelves = p.k > 0.6 ? 3 : 2;
      for (let n = 0; n < shelves; n++) {
        const y = deck + 1.25 + ((h - 1.5) * n) / shelves;
        kit.box(x, y, -16.5, w - 0.3, 0.06, 0.4, 0x7a4d2a, { finish: "planks" });
        for (const [i, at] of spread(-w / 2 + 0.35, w / 2 - 0.35, max(4, round(w / 0.27))).entries()) {
          const tallness = 0.3 + 0.14 * vary(i + n * 9);
          kit.column(
            x + at,
            y + 0.03 + tallness / 2,
            -16.48,
            0.065,
            tallness,
            glass[floor(vary(i + n * 4, 2) * 5)],
            { seg: 8, glow: 0.55 },
          );
          kit.column(x + at, y + tallness + 0.09, -16.48, 0.025, 0.14, 0x20140c, { seg: 6 });
        }
      }
      kit.box(x, deck + 0.52, -15.6, w * 0.92, 1.04, 0.5, 0x5f3a1f, { finish: "planks" });
      kit.box(x, deck + 1.08, -15.55, w * 0.96, 0.09, 0.72, 0x8a5a30, { finish: "planks" });
      for (const at of spread(-w * 0.3, w * 0.3, max(2, round(4 * p.k)))) {
        kit.column(x + at, deck + 1.35, -15.6, 0.045, 0.46, gold, { seg: 10, glow: 0.3 });
        kit.box(x + at, deck + 1.52, -15.48, 0.05, 0.05, 0.22, gold);
        kit.column(x + at, deck + 1.72, -15.6, 0.035, 0.3, bone, { top: 0.06, seg: 10, glow: 0.35 });
      }
      for (const [i, at] of spread(2.35, p.portal - 0.1, max(1, round(2.4 * p.k))).entries())
        barrel(kit, d * at, deck, -15.95, 0.36, 0.95 + 0.1 * (i % 2));
      if (p.k > 0.6) barrel(kit, d * mix(2.35, p.portal - 0.1, 0.5), deck + 1, -15.95, 0.34, 0.9, 0x6f4a2a);
    });
  },

  // Chains across bars of steel, and a vault door's wheel turning.
  padlock(kit, p) {
    both((d) => {
      const h = tall(p, 4.6),
        gap = 0.42;
      for (const y of [deck + 0.1, deck + h * 0.5, deck + h])
        kit.box(d * p.mid, y, -16.4, p.room, 0.16, 0.2, 0x4a5665, { finish: "steel" });
      for (const x of p.xs(p.many(gap, 4), 0.12))
        kit.column(d * x, deck + h / 2, -16.4, 0.055, h, 0x7d8a9a, { seg: 10, finish: "steel" });
      const links = p.k > 0.6 ? 0.3 : 0.22;
      chain(
        kit,
        [d * (p.from + 0.1), deck + h * 0.92, -15.95],
        [d * (p.to - 0.1), deck + h * 0.12, -15.95],
        0.25,
        links,
        0xaab4bf,
      );
      chain(
        kit,
        [d * (p.from + 0.1), deck + h * 0.12, -15.8],
        [d * (p.to - 0.1), deck + h * 0.92, -15.8],
        0.25,
        links,
        p.b,
      );
      const r = min(p.room * 0.26, h * 0.3);
      p.turning(
        "Turning piece",
        [d * p.mid, deck + h * 0.52, -15.45],
        (k) => {
          k.arc(0, 0, 0, r, r * 0.15, p.a, { finish: "steel", glow: 0.35, seg: 36 });
          for (let i = 0; i < 6; i++) {
            const a = (i * PI) / 3;
            k.beam([0, 0, 0], [cos(a) * r * 1.22, sin(a) * r * 1.22, 0], r * 0.11, 0xc3ccd6, {
              seg: 8,
              finish: "steel",
            });
            k.ball(cos(a) * r * 1.24, sin(a) * r * 1.24, 0, r * 0.1, p.a, lit);
          }
          k.column(0, 0, 0.05, r * 0.3, 0.2, 0x55637a, { ...flat, seg: 20, finish: "steel" });
        },
        (t) => d * 0.16 * t,
      );
    });
  },

  // Hands that move over the clock's face, and its works out in the open: a
  // train of wheels each side and a pendulum.
  clock(kit, p) {
    const hand = (name, long, thick, z, rate, colour) =>
      p.turning(
        name,
        [0, p.crest, z],
        (k) =>
          k.plate(
            [
              [-thick, -long * 0.18],
              [thick, -long * 0.18],
              [thick * 0.8, long * 0.82],
              [0, long],
              [-thick * 0.8, long * 0.82],
            ],
            0,
            0.07,
            colour,
            { glow: 0.12 },
          ),
        // They creep up to midnight, and back again before it strikes.
        (t) => rate * (0.5 + 0.5 * cos(t * 0.12)),
      );
    const front = -16.55;
    hand("Hour hand", p.r * 0.46, p.r * 0.035, front, 0.0375, black);
    hand("Minute hand", p.r * 0.68, p.r * 0.026, front + 0.1, 0.45, black);
    kit.column(0, p.crest, front + 0.1, p.r * 0.06, 0.3, gold, { ...flat, seg: 18, glow: 0.3 });
    both((d) => {
      const h = tall(p, 5.4),
        big = min(p.room * 0.3, h * 0.3),
        rate = 0.16;
      const train = [
        [p.from + big + 0.05, deck + big + 0.1, big, 16, 1],
        [p.from + big * 2.55 + 0.05, deck + big * 1.75 + 0.1, big * 0.72, 12, -16 / 12],
        [p.from + big * 1.25 + 0.05, deck + big * 2.62 + 0.1, big * 0.66, 10, 16 / 10],
        [p.to - big * 0.5, deck + big * 0.55, big * 0.46, 8, 2],
      ];
      for (const [i, [x, y, r, teeth, ratio]] of train.entries()) {
        if (x + r > p.to + 0.2 || y + r > p.under) continue;
        kit.beam([d * x, deck, -16.65], [d * x, y, -16.65], 0.14, iron, { finish: "steel" });
        kit.beam([d * x, y, -16.7], [d * x, y, -15.9], 0.12, iron, { seg: 10, finish: "steel" });
        p.turning(
          "Gear",
          [d * x, y, -16.05 + 0.24 * (i % 2)],
          (k) => gear(k, r, teeth, [0xc98a3a, 0x9c6a30, p.b, 0xb7793a][i]),
          (t) => d * rate * ratio * t,
        );
      }
      const x = d * (p.to - 0.35 * p.k - 0.15),
        long = h * 0.72;
      if (p.k < 0.6) return;
      kit.box(x, deck + h, -15.9, 0.8, 0.2, 0.4, 0x5a3a20, { finish: "planks" });
      kit.beam([x + 0.36, deck, -16.4], [x + 0.36, deck + h, -16.1], 0.14, 0x5a3a20, { finish: "planks" });
      p.turning(
        "Swinging piece",
        [x, deck + h - 0.1, -15.75],
        (k) => {
          k.beam([0, 0, 0], [0, -long, 0], 0.05, 0xe0ae45, { glow: 0.3 });
          k.column(0, -long, 0, 0.34, 0.12, 0xffd35a, { ...flat, seg: 26, glow: 0.4 });
          k.column(0, -long, 0.08, 0.22, 0.06, 0xb7793a, { ...flat, seg: 26, glow: 0.3 });
        },
        sway(0.14, 1.2, d),
      );
    });
  },

  // Girders crossed and stacked, with sparks where they meet.
  anvil(kit, p) {
    both((d) => {
      const h = tall(p, 4.8),
        size = 0.3 * p.k + 0.12;
      const [l, r] = [p.from + 0.2, p.to - 0.2];
      girder(kit, [d * l, deck], [d * r, deck + h], -16.4, size, 0x55637a);
      girder(kit, [d * r, deck], [d * l, deck + h], -16.1, size, p.a, { glow: 0.2 });
      for (const x of [l, r]) girder(kit, [d * x, deck], [d * x, deck + h], -16.7, size, 0x3f4a5a);
      girder(kit, [d * (l - 0.1), deck + h], [d * (r + 0.1), deck + h], -16.7, size, 0x55637a);
      spark(kit, d * p.mid, deck + h / 2, -15.7, 0.75 * p.k + 0.2, 0xffc04a, 8);
      spark(kit, d * p.mid, deck + h / 2, -15.6, 0.4 * p.k + 0.1, 0xfff3cf, 8);
      for (let i = 0; i < 10; i++) {
        const a = vary(i + 2) * 2 * PI,
          far = (0.9 + 1.1 * vary(i, 2)) * (0.3 + 0.7 * p.k);
        spark(
          kit,
          d * p.mid + cos(a) * far,
          deck + h / 2 + sin(a) * far * 0.8,
          -15.55,
          0.06 + 0.06 * vary(i, 3),
          i % 2 ? p.a : 0xffc04a,
          4,
        );
      }
      for (let row = 0; row < (p.k > 0.6 ? 3 : 2); row++)
        for (const x of p.xs(max(1, p.many(1.25) - row), 0.6 + 0.3 * row)) {
          kit.box(d * x, deck + 0.14 + row * 0.3, -15.35, 1.1 * min(1, p.k + 0.35), 0.05, 0.3, 0x7d8a9a, {
            finish: "steel",
          });
          kit.box(d * x, deck + 0.02 + row * 0.3, -15.35, 1.1 * min(1, p.k + 0.35), 0.05, 0.3, 0x7d8a9a, {
            finish: "steel",
          });
          kit.box(d * x, deck + 0.08 + row * 0.3, -15.35, 1.1 * min(1, p.k + 0.35), 0.12, 0.08, 0x55637a, {
            finish: "steel",
          });
        }
    });
  },

  // A ball on a chain swinging at a wall that is already half down.
  wreckingball(kit, p) {
    both((d) => {
      const h = tall(p, 4.4),
        brick = [0.62, 0.27],
        across = max(2, floor((p.room * 0.95) / brick[0])),
        rows = floor(h / brick[1]);
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < across; i++) {
          // The wall is whole at the outside and broken down towards the door.
          const edge = 1 - (i + 0.5) / across,
            left = 1 - edge * 0.95 - 0.16 * vary(row * 7 + i);
          if ((row + 1) / rows > left) continue;
          kit.box(
            d * (p.to - 0.1 - p.room * 0.95 + (i + 0.5 + (row % 2 ? 0.25 : -0.12)) * brick[0]),
            deck + (row + 0.5) * brick[1],
            -16.35,
            brick[0] - 0.03,
            brick[1] - 0.03,
            0.34,
            blend(0x9c4a32, 0x6f3324, vary(row * 3 + i, 2)),
            { finish: "stone", yaw: 0.05 * (vary(i + row) - 0.5) },
          );
        }
      for (let i = 0; i < 12 * p.k + 3; i++)
        kit.box(
          d * mix(p.from, p.mid, vary(i + 1)),
          deck + 0.12 + 0.12 * vary(i, 3),
          -15.2 - 0.7 * vary(i, 2),
          0.42,
          0.22,
          0.28,
          0x8a4230,
          { finish: "stone", yaw: vary(i, 4) * 3, roll: vary(i, 5) - 0.5 },
        );
      const top = p.under - 0.1,
        r = 0.42 * p.k + 0.16,
        long = top - deck - r - 0.45 - 0.7 * p.k,
        x = d * (p.from + p.room * 0.3);
      kit.beam([d * (p.to - 0.2), deck, -16.8], [d * (p.to - 0.2), top, -16.8], 0.24, 0xe0a22c, {
        finish: "steel",
      });
      girder(kit, [d * (p.to - 0.2), top], [x - d * 0.2, top], -16, 0.3 * p.k + 0.1, 0xe0a22c);
      p.turning(
        "Swinging piece",
        [x, top - 0.1, -15.65],
        (k) => {
          chain(k, [0, 0, 0], [0.001, -long + r, 0], 0, 0.2 * p.k + 0.1, 0x9aa7b8);
          k.ball(0, -long, 0, r, 0x4a5464, { seg: 20, rows: 14, finish: "steel" });
          k.arc(0, -long, 0, r * 1.01, 0.05, p.a, { glow: 0.8, pitch: PI / 2 });
        },
        sway(0.2, 0.8, d),
      );
    });
  },

  // Furnaces with their doors open, and burning bowls between them.
  furnace(kit, p) {
    both((d) => {
      const h = tall(p, 4.3),
        w = min(p.room * 0.62, 2.6),
        x = d * (p.to - w / 2 - 0.05);
      kit.box(x, deck + h * 0.42, -16.3, w, h * 0.84, 0.9, 0x6b3526, { finish: "brick" });
      kit.box(x, deck + h * 0.87, -16.3, w * 1.1, h * 0.08, 1, 0x3f4854, { finish: "steel" });
      kit.column(x, deck + h * 0.97, -16.3, w * 0.2, h * 0.16, 0x4a2a20, { seg: 14, finish: "brick" });
      const mouth = Array.from({ length: 15 }, (_, i) => [
        cos((PI * i) / 14) * w * 0.3,
        h * 0.36 + sin((PI * i) / 14) * w * 0.3,
      ]);
      const arch = (by) => [
        [w * 0.3 * by, 0.12],
        ...mouth.map(([u, v]) => [u * by, h * 0.36 + (v - h * 0.36) * by]),
        [-w * 0.3 * by, 0.12],
      ];
      kit.plate(arch(1.22), -15.8, 0.12, 0x55637a, { x, y: deck, finish: "steel" });
      kit.plate(arch(1), -15.72, 0.06, 0xff5a14, { x, y: deck, glow: 1 });
      for (const [i, s] of [-0.16, 0.14, 0].entries())
        fire(kit, x + s * w, -15.62 + i * 0.05, w * (0.2 + 0.07 * i), p.a, 0xffc04a, deck + 0.16);
      for (const s of spread(-0.24, 0.24, 5))
        kit.column(x + s * w, deck + h * 0.24, -15.35, 0.035, h * 0.46, iron, { seg: 8, finish: "steel" });
      kit.flare(x, deck + h * 0.35, -15.2, 1.6 * p.k + 0.6);
      for (const [i, at] of spread(2.4, p.to - w - 0.55, max(1, round(2.6 * p.k))).entries())
        if (at < p.to - w - 0.3)
          brazier(kit, d * at, -15.7, (i % 2 ? 1.5 : 1) * (0.5 + 0.5 * p.k), 0.34 * p.k + 0.14, p.a);
      if (p.k > 0.6)
        chain(
          kit,
          [d * p.from, p.under - 0.2, -16.5],
          [d * p.to, p.under - 0.2, -16.5],
          0.45,
          0.24,
          0x7d8a9a,
        );
    });
  },

  // A boxer's corner on each side: post, ropes, stool, bucket and gloves, and
  // the three round lights over it.
  corner(kit, p) {
    both((d) => {
      const h = tall(p, 3.4),
        x = d * (p.to - 0.35),
        z = -16.4;
      const side = d < 0 ? p.a : p.b;
      kit.column(x, deck + h / 2, z, 0.12 * p.k + 0.06, h, 0xc3ccd6, { seg: 14, finish: "steel" });
      kit.column(x, deck + h * 0.55, z + 0.02, 0.26 * p.k + 0.08, h * 0.72, side, { seg: 14, glow: 0.35 });
      kit.ball(x, deck + h + 0.06, z, 0.17 * p.k + 0.08, gold, lit);
      kit.box(d * p.mid, deck + 0.12, -16.1, p.room, 0.24, 1.6, 0xd8dde2, { glow: 0.15 });
      kit.box(d * p.mid, deck + 0.12, -15.27, p.room, 0.24, 0.06, side, { glow: 0.5 });
      for (const [i, y] of [0.3, 0.55, 0.8].entries()) {
        kit.beam(
          [x, deck + h * y + 0.1, z],
          [d * p.from, deck + h * y + 0.1, z],
          0.07,
          i === 1 ? bone : side,
          { seg: 8, glow: 0.45 },
        );
        kit.beam(
          [x, deck + h * y + 0.1, z],
          [x - d * 0.2, deck + h * y + 0.1, -15.35],
          0.07,
          i === 1 ? bone : side,
          { seg: 8, glow: 0.45 },
        );
      }
      const sx = d * (p.mid + 0.1);
      kit.column(sx, deck + 0.78, -15.75, 0.3 * p.k + 0.1, 0.1, side, { seg: 18, glow: 0.35 });
      for (const s of [-1, 1])
        for (const e of [-1, 1])
          kit.beam(
            [sx + s * 0.22, deck + 0.75, -15.75 + e * 0.12],
            [sx + s * 0.32, deck + 0.24, -15.75 + e * 0.2],
            0.045,
            0xc3ccd6,
            { finish: "steel" },
          );
      if (p.k > 0.5) {
        const bx = d * (p.from + 0.45);
        kit.column(bx, deck + 0.46, -15.65, 0.17, 0.42, 0x9aa7b8, { top: 0.23, seg: 16, finish: "steel" });
        kit.column(bx, deck + 0.66, -15.65, 0.21, 0.03, bone, { seg: 16, glow: 0.4 });
      }
      const r = 0.5 * p.k + 0.22,
        gy = p.under - r * 1.1;
      if (p.k > 0.6)
        for (const [i, s] of [-1, 1].entries()) {
          const gx = d * p.mid + s * r * 0.95;
          kit.beam([d * p.mid, p.under, -16.2], [gx, gy + r * 0.8, -16.05], 0.05, bone);
          sign(kit, p.id, {
            x: gx,
            y: gy,
            z: -16.1 + i * 0.12,
            r,
            a: side,
            b: p.b,
            depth: 0.12,
            flip: s > 0,
          });
        }
      for (const [i, at] of spread(2.35, p.portal - 0.25, 3).entries()) {
        kit.column(d * at, 2.95, -16.35, 0.2, 0.1, black, { ...flat, seg: 18 });
        kit.column(d * at, 2.95, -16.29, 0.15, 0.06, i === 2 ? p.a : 0xffd97a, { ...flat, seg: 18, glow: 1 });
      }
    });
  },

  // Red velvet hung from top to bottom, tied back with gold, over footlights.
  curtain(kit, p) {
    kit.stripes(0.26);
    both((d) => {
      const h = p.under - deck,
        folds = p.many(0.26, 8);
      for (const [i, x] of p.xs(folds, 0.1).entries()) {
        // Gathered in at the tie, two thirds of the way down.
        const s = i / (folds - 1),
          tie = p.to - 0.35 - p.room * 0.2 * (1 - s),
          low = deck + h * 0.32;
        const shade = i % 2 ? tone(p.a, 0.62) : p.a;
        kit.beam(
          [d * x, p.under, -16.35 - 0.1 * (i % 2)],
          [d * tie, low, -16.2 - 0.05 * (i % 2)],
          0.27,
          shade,
          { seg: 8, glow: 0.22 },
        );
        kit.beam(
          [d * tie, low, -16.2 - 0.05 * (i % 2)],
          [d * mix(tie, p.to - 0.2 - p.room * 0.32 * (1 - s), 1), deck, -16.1 - 0.1 * (i % 2)],
          0.25,
          shade,
          { seg: 8, glow: 0.22 },
        );
      }
      const ty = deck + h * 0.32;
      kit.box(d * (p.to - 0.35 - p.room * 0.1), ty, -15.98, p.room * 0.2 + 0.4, 0.15, 0.32, gold, {
        glow: 0.4,
      });
      kit.column(d * (p.to - 0.5 - p.room * 0.2), ty - 0.3, -15.85, 0.09, 0.5, 0xffd35a, {
        top: 0.03,
        seg: 10,
        glow: 0.4,
      });
      const swags = max(2, p.many(1.1));
      for (const x of p.xs(swags, p.room / swags / 2)) {
        const half = p.room / swags / 2,
          sag = Array.from({ length: 11 }, (_, i) => [
            half * (i / 5 - 1),
            -0.5 * p.k - 0.12 + 0.42 * p.k * (i / 5 - 1) ** 2,
          ]);
        kit.plate([[-half, 0.12], [half, 0.12], ...sag.reverse()], -16, 0.12, tone(p.a, 0.85), {
          x: d * x,
          y: p.under,
          glow: 0.3,
        });
        sag
          .slice(1)
          .forEach(([u, v], i) =>
            kit.beam(
              [d * x + sag[i][0], p.under + sag[i][1], -15.93],
              [d * x + u, p.under + v, -15.93],
              0.06,
              gold,
              { glow: 0.5 },
            ),
          );
      }
      for (const x of spread(2.2, p.to - 0.3, max(3, round(6 * p.k)))) {
        const shell = Array.from({ length: 11 }, (_, i) => [
          cos((PI * i) / 10) * 0.22,
          sin((PI * i) / 10) * 0.26,
        ]);
        kit.plate(shell, -15.12, 0.06, gold, { x: d * x, y: deck, glow: 0.45 });
        kit.flare(d * x, deck + 0.2, -15.3, 0.6);
      }
    });
  },

  // Stone knights as tall as the screens they hold up.
  giants(kit, p) {
    both((d) => {
      const count = p.room > 4 ? 2 : 1;
      for (const x of p.xs(count, count > 1 ? p.room * 0.24 : p.room / 2)) {
        const h = tall(p, 6.2),
          u = min(h / 6.2, p.room / count / 2.3),
          X = d * x;
        const st = (px, py, w, tallness, deep, shade = 1, o = {}) =>
          kit.box(
            X + px * u,
            deck + py * u * (h / 6.2 / u),
            -16.2 + (o.z ?? 0),
            w * u,
            tallness * (h / 6.2),
            deep * u,
            tone(0x8d9098, shade),
            { finish: "stone", roll: o.roll },
          );
        for (const s of [-1, 1]) {
          st(s * 0.42, 1, 0.62, 2, 0.7, 0.9);
          st(s * 0.46, 0.15, 0.78, 0.3, 1, 0.75, { z: 0.12 });
          st(s * 1, 3.75, 0.6, 0.62, 0.75, 1.05);
          // One arm up under the screen, the other on the hilt of a sword.
          if (s === d) {
            st(s * 1.06, 4.7, 0.42, 1.5, 0.5, 0.95);
            st(s * 1.06, 5.6, 0.58, 0.44, 0.62, 1.1);
          } else {
            st(s * 1.02, 2.95, 0.42, 1.2, 0.5, 0.95);
            st(s * 0.62, 2.4, 0.95, 0.4, 0.5, 1, { z: 0.35 });
          }
        }
        st(0, 2.75, 1.5, 1.7, 0.85, 1);
        st(0, 2.02, 1.3, 0.24, 0.95, 0.55);
        st(0, 3.2, 1.1, 0.5, 0.92, 1.12, { z: 0.06 });
        kit.beam(
          [X - d * 0.18 * u, deck, -15.5],
          [X - d * 0.18 * u, deck + 2.5 * (h / 6.2), -15.5],
          0.18 * u,
          0xb7c0cb,
          { finish: "steel" },
        );
        sign(kit, p.id, {
          x: X,
          y: deck + 4.75 * (h / 6.2),
          z: -16.15,
          r: 0.82 * min(u, h / 6.2),
          a: p.a,
          b: p.b,
          depth: 0.45 * u,
          lit: 0.3,
        });
      }
      for (const [i, x] of p.xs(p.many(0.9, 2), 0.3).entries())
        rock(kit, d * x, deck + 0.1, -15.05, 0.2 + 0.14 * vary(i + 3), 0x6d7078);
    });
  },

  // The clock wipe from the start of a film, and the rest of the count.
  countdown(kit, p) {
    const two = pts("-.42 .38, -.34 .68, 0 .84, .36 .66, .4 .32, .16 -.08, -.42 -.72"),
      one = pts("-.26 .46, .06 .8, .06 -.8");
    both((d) => {
      const r = min(p.room * 0.4, (p.under - deck) * 0.44, 1.9),
        x = d * p.mid,
        y = min(p.under - r - 0.1, deck + r + 0.5 * p.k + 0.1);
      for (const s of [-1, 1])
        kit.beam([x + s * r * 0.7, deck, -16.3], [x + s * r * 0.4, y, -16.3], 0.13, iron, {
          finish: "steel",
        });
      kit.column(x, y, -16.05, r, 0.16, bone, { ...flat, seg: 44, glow: 0.45 });
      kit.arc(x, y, -15.95, r, 0.12, black, { seg: 48 });
      kit.arc(x, y, -15.95, r * 0.84, 0.05, black, { seg: 48 });
      p.turning(
        "Turning piece",
        [x, y, -15.93],
        (k) => {
          const wedge = Array.from({ length: 13 }, (_, i) => [
            cos((PI * 0.66 * i) / 12) * r * 0.97,
            sin((PI * 0.66 * i) / 12) * r * 0.97,
          ]);
          k.plate([[0, 0], ...wedge], 0, 0.03, p.a, { glow: 0.6 });
          k.beam([0, 0, 0.03], [r * 0.97, 0, 0.03], 0.05, black);
        },
        (t) => -0.35 * t,
      );
      const digit = d < 0 ? two : one,
        put = (list, thick, z, colour, glow) =>
          kit.plate(
            stroke(d < 0 ? [...curve(list.slice(0, 6), { closed: false }), list[6]] : list, thick),
            z,
            0.06,
            colour,
            { x, y, glow },
          );
      const by = r * 0.86,
        fit = digit.map(([u, v]) => [u * by, v * by]);
      put(fit, r * 0.36, -15.84, black, 0);
      put(fit, r * 0.24, -15.78, bone, 0.85);
      if (d < 0)
        for (const [thick, z, colour] of [
          [r * 0.36, -15.84, black],
          [r * 0.24, -15.78, bone],
        ])
          kit.box(x, y - 0.72 * by, z, by * 0.98 + thick * 0.4, thick, 0.06, colour, {
            glow: colour === bone ? 0.85 : 0,
          });
      const lamps = p.many(0.62, 3);
      for (const [i, at] of p.xs(lamps, 0.25).entries()) {
        kit.column(d * at, deck + 0.3, -15.2, 0.17, 0.12, black, { ...flat, seg: 16 });
        kit.column(d * at, deck + 0.3, -15.12, 0.13, 0.06, i < lamps * 0.66 ? p.a : 0xffd21f, {
          ...flat,
          seg: 16,
          glow: 1,
        });
      }
    });
  },

  // A house of cards, stacks of chips and a wheel that turns.
  cards(kit, p) {
    const pips = [
      ["0 .9, .7 0, 0 -.9, -.7 0"],
      ["0 -.95, .85 .2, .7 .7, .3 .75, 0 .4, -.3 .75, -.7 .7, -.85 .2"],
    ].map(([s]) => pts(s));
    const card = (k, x, y, z, w, roll, i) => {
      k.plate(
        [
          [-w / 2, -w * 0.72],
          [w / 2, -w * 0.72],
          [w / 2, w * 0.72],
          [-w / 2, w * 0.72],
        ],
        z,
        0.05,
        bone,
        { x, y, roll, glow: 0.5 },
      );
      k.plate(
        pips[i % 2].map(([u, v]) => [u * w * 0.28, v * w * 0.28]),
        z + 0.045,
        0.03,
        i % 3 ? p.b : 0x141a24,
        { x, y, roll, glow: 0.4 },
      );
    };
    both((d) => {
      const h = tall(p, 4.6),
        rows = p.k > 0.6 ? 3 : 2,
        w = min(p.room / (rows * 1.25), h / (rows * 1.45)) * 0.92;
      for (let row = 0; row < rows; row++) {
        const y = deck + w * 0.76 + row * w * 1.42,
          n = rows - row;
        for (let i = 0; i < n; i++) {
          const x = d * p.mid + (i - (n - 1) / 2) * w * 1.18;
          for (const s of [-1, 1])
            card(kit, x + s * w * 0.28, y, -16.05 + 0.08 * s, w * 0.92, s * 0.32, i + row + (s > 0 ? 1 : 0));
        }
        if (n > 1) kit.box(d * p.mid, y + w * 0.7, -16.05, (n - 1) * w * 1.3, 0.05, 0.4, bone, lit);
      }
      for (const [i, x] of p.xs(p.many(0.62, 3), 0.22).entries())
        for (let n = 0; n < 2 + round(6 * vary(i + 2) * (0.4 + 0.6 * p.k)); n++)
          kit.column(
            d * x,
            deck + 0.05 + n * 0.1,
            -15.15,
            0.24,
            0.085,
            n % 3 === 1 ? bone : [p.a, p.b, 0x1a7a4a][i % 3],
            { seg: 18, glow: 0.4 },
          );
      const r = min(0.68 * p.k + 0.2, (p.portal - 1.95) / 2);
      kit.beam([d * (1.95 + r), deck, -16.2], [d * (1.95 + r), deck + 1.7, -16.2], 0.12, gold);
      p.turning(
        "Turning piece",
        [d * (1.95 + r), deck + 1.75, -16.02],
        (k) => {
          const parts = 16;
          for (let i = 0; i < parts; i++)
            k.plate(
              [
                [0, 0],
                ...[0, 0.5, 1].map((s) => [
                  cos(((i + s) * 2 * PI) / parts) * r * 0.92,
                  sin(((i + s) * 2 * PI) / parts) * r * 0.92,
                ]),
              ],
              0,
              0.08,
              i ? (i % 2 ? 0x1a2030 : p.b) : 0x1a9a5a,
              { glow: 0.45 },
            );
          k.arc(0, 0, 0.04, r, 0.1, gold, { glow: 0.4, seg: 36 });
          k.column(0, 0, 0.08, r * 0.3, 0.12, gold, { ...flat, seg: 18, glow: 0.35 });
        },
        (t) => 0.2 * d * t,
      );
    });
  },

  // Matches as tall as a house, some alight and some burnt out.
  matches(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(0.82, 2), 0.3).entries()) {
        const h = tall(p, 2.6 + 2 * vary(i + 1)),
          thick = 0.15 * p.k + 0.08,
          lean = d * 0.16 * (vary(i, 2) - 0.5);
        const out = i % 3 === 2,
          at = (t) => [
            d * x + sin(lean) * h * t + (out ? d * 0.35 * p.k * t * t : 0),
            deck + h * t * (out ? 0.72 : 0.84),
            -16.1 + 0.25 * (i % 2),
          ];
        const parts = out ? 6 : 1;
        for (let n = 0; n < parts; n++)
          kit.beam(
            at(n / parts),
            at((n + 1) / parts),
            thick * (out ? 1 - 0.5 * (n / parts) : 1),
            out ? blend(0xd8b27a, 0x14100e, n / parts) : 0xd8b27a,
            { finish: "planks", glow: out ? 0 : 0.15 },
          );
        const [hx, hy, hz] = at(1);
        kit.ball(hx, hy, hz, thick * (out ? 0.7 : 1.05), out ? 0x14100e : 0x8a1f16, {
          seg: 12,
          rows: 9,
          tall: 1.3,
          glow: out ? 0 : 0.4,
        });
        if (!out)
          fire(kit, hx, hz + 0.1, (0.5 * p.k + 0.22) * (i % 2 ? 1.2 : 0.95), p.a, p.b, hy - thick * 0.5);
      }
      const w = min(p.room * 0.55, 2);
      kit.box(d * (p.from + w / 2 + 0.05), deck + 0.36, -15.35, w, 0.62, 0.55, p.a, { glow: 0.3 });
      kit.box(d * (p.from + w / 2 + 0.05), deck + 0.36, -15.06, w * 0.96, 0.24, 0.02, 0x3a2418, {
        finish: "stone",
      });
      for (let i = 0; i < 9 * p.k + 3; i++)
        spark(
          kit,
          d * mix(p.from, p.to, vary(i + 8)),
          mix(deck + 1, p.under - 0.2, vary(i, 5)),
          -15.6,
          0.05 + 0.05 * vary(i, 6),
          i % 2 ? ember : 0xffc04a,
          4,
        );
    });
  },

  // Swords driven into the rock, shields between broken columns.
  swords(kit, p) {
    const sword = (x, z, high, lean) => {
      const at = (t, out = 0) => [
        x + sin(lean) * high * t + cos(lean) * out,
        deck + cos(lean) * high * t - sin(lean) * out,
        z,
      ];
      kit.beam(at(0), at(0.72), high * 0.05 + 0.03, 0xc3ccd6, { finish: "steel", glow: 0.2 });
      kit.beam(at(0.72, -high * 0.13), at(0.72, high * 0.13), high * 0.035 + 0.02, gold, lit);
      kit.beam(at(0.72), at(0.94), high * 0.03 + 0.02, 0x5a2a20);
      kit.ball(...at(0.97), high * 0.03 + 0.02, gold, lit);
    };
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.45, 1) + 1, 0.3).entries()) {
        const h = tall(p, i % 2 ? 2.4 : 4.5);
        pillar(kit, d * x, -16.45, h, 0.27 * p.k + 0.07, 0xb7aea0, { glow: 0.12 });
      }
      for (const [i, x] of p.xs(p.many(1.45, 1), 0.85 * p.k + 0.25).entries()) {
        const s = (0.75 * p.k + 0.25) * (i % 2 ? 0.85 : 1),
          y = deck + tall(p, 2.9) * 0.62;
        const outline = (by) =>
          pts("-.62 .7, 0 .84, .62 .7, .6 0, .34 -.55, 0 -.86, -.34 -.55, -.6 0").map(([u, v]) => [
            u * s * by,
            v * s * by,
          ]);
        kit.beam([d * x, deck, -16.05], [d * x, y, -16.05], 0.1, wood);
        kit.plate(outline(1.1), -15.98, 0.12, gold, { x: d * x, y, glow: 0.3 });
        kit.plate(outline(0.98), -15.9, 0.08, i % 2 ? p.b : p.a, { x: d * x, y, glow: 0.4 });
        kit.plate(
          [
            [-s * 0.09, -s * 0.8],
            [s * 0.09, -s * 0.8],
            [s * 0.09, s * 0.76],
            [-s * 0.09, s * 0.76],
          ],
          -15.84,
          0.05,
          bone,
          { x: d * x, y, glow: 0.45 },
        );
      }
      for (const [i, x] of p.xs(p.many(1.05, 2), 0.35).entries()) {
        rock(kit, d * x, deck + 0.12, -15.3, 0.4 * p.k + 0.16, 0x6d6a66);
        sword(d * x, -15.3, tall(p, 1.7 + 0.5 * (i % 2)), 0.3 * (vary(i + 3) - 0.5));
      }
    });
  },

  // Barber poles, balloons and streamers, with masks looking out between them.
  carnival(kit, p) {
    const paper = [p.a, p.b, 0xf2c230, 0xe8402c, 0x2f8fd6];
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.5, 2), 0.25).entries()) {
        const h = tall(p, 4.9 - 0.8 * (i % 2)),
          r = 0.13 * p.k + 0.05,
          turns = 16;
        kit.column(d * x, deck + h / 2, -16.2, r, h, bone, { seg: 14, glow: 0.35 });
        for (let n = 0; n < turns * 6; n++) {
          const at = (m) => [
            d * x + sin((m * PI) / 6) * r * 1.02,
            deck + (h * m) / (turns * 6),
            -16.2 + cos((m * PI) / 6) * r * 1.02,
          ];
          if (cos(((n + 0.5) * PI) / 6) > -0.35)
            kit.beam(at(n), at(n + 1), r * 0.42, i % 2 ? p.a : p.b, { glow: 0.45 });
        }
        kit.ball(d * x, deck + h + r, -16.2, r * 1.7, gold, { glow: 0.45 });
      }
      for (const [i, x] of p.xs(p.many(1.5, 2) - 1, 0.95 * p.k + 0.25).entries()) {
        const r = 0.68 * p.k + 0.24;
        post(kit, p, d * x, -15.75, deck + tall(p, i % 2 ? 1.9 : 2.7), r, {
          a: paper[(i + 1) % 5],
          b: paper[(i + 3) % 5],
          flip: d < 0,
          pole: gold,
        });
      }
      const n = p.many(0.42, 4);
      for (let row = 0; row < (p.k > 0.6 ? 2 : 1); row++) {
        let last = null;
        for (const [i, x] of p.xs(n, 0.05).entries()) {
          const y = p.under - 0.15 - row * 0.8 - 0.42 * p.k * sin((PI * i * 2) / (n - 1)) ** 2,
            here = [d * x, y, -16 + 0.1 * row];
          if (last) kit.beam(last, here, 0.03, bone);
          kit.plate(
            [
              [-0.14, 0],
              [0.14, 0],
              [0, -0.34],
            ],
            here[2],
            0.02,
            paper[(i + row) % 5],
            { x: here[0], y: y, glow: 0.5 },
          );
          last = here;
        }
      }
      for (const [i, x] of p.xs(p.many(0.42, 4), 0.15).entries()) {
        const r = 0.15 + 0.08 * vary(i + 2);
        kit.ball(d * x, deck + r + 0.3 * vary(i, 3), -15.15, r, paper[i % 5], {
          seg: 14,
          rows: 9,
          tall: 1.15,
          glow: 0.45,
        });
      }
    });
  },

  // Gold columns and purple drapes, with a crown on every cushion.
  crown(kit, p) {
    kit.stripes(0.24);
    both((d) => {
      const h = tall(p, 5),
        posts = p.many(1.7, 1) + 1,
        xs = p.xs(posts, 0.3);
      for (const x of xs) {
        const r = 0.19 * p.k + 0.06;
        pillar(kit, d * x, -16.3, h, r, 0xe0ae45, { finish: "steel", glow: 0.32 });
        kit.ball(d * x, deck + h + r * 1.2, -16.3, r * 1.2, 0xffd97a, { glow: 0.5 });
      }
      for (let i = 1; i < xs.length; i++) {
        const [l, r] = [xs[i - 1], xs[i]],
          mid = (l + r) / 2,
          w = r - l - 0.3 * p.k;
        kit.box(d * mid, deck + h * 0.52, -16.55, w, h * 0.86, 0.08, p.b, { finish: "cloth", glow: 0.25 });
        const n = 9,
          sag = Array.from({ length: n }, (_, m) => [
            d * mix(l, r, m / (n - 1)),
            deck + h * 0.95 - 0.5 * p.k * sin((PI * m) / (n - 1)),
            -16.05,
          ]);
        for (let m = 1; m < n; m++)
          kit.beam(sag[m - 1], sag[m], 0.16 * p.k + 0.05, tone(p.b, 1.15), { seg: 8, glow: 0.35 });
        // A cushion with a small crown on it.
        const s = 0.55 * p.k + 0.24;
        kit.box(d * mid, deck + 0.5, -15.6, s * 1.4, 1, s * 0.9, 0x4a2470, { finish: "cloth", glow: 0.2 });
        kit.ball(d * mid, deck + 1.08, -15.6, s * 0.78, p.b, { seg: 14, rows: 8, tall: 0.34, glow: 0.35 });
        sign(kit, p.id, {
          x: d * mid,
          y: deck + 1.2 + s * 0.72,
          z: -15.65,
          r: s,
          a: p.a,
          b: p.b,
          depth: 0.16,
        });
      }
      for (const [i, x] of p.xs(p.many(0.55, 3), 0.2).entries()) {
        const jewel = [0xe03a4a, 0x3fb06a, 0x3f7fe0, 0xf4ecd8][i % 4];
        kit.column(d * x, deck + 0.12, -15.12, 0.13, 0.13, jewel, {
          top: 0.02,
          seg: 6,
          finish: "crystal",
          glow: 0.7,
        });
      }
    });
  },

  // Drums as tall as a wrestler, on timber frames, with their sticks crossed.
  taiko(kit, p) {
    both((d) => {
      const list = p.xs(p.many(1.9, 1), 0.85 * p.k + 0.3);
      for (const [i, x] of list.entries()) {
        const r = (i % 2 ? 0.72 : 1.05) * (0.35 + 0.65 * p.k),
          y = deck + (i % 2 ? tall(p, 3.6) - r : r + 0.4);
        for (const s of [-1, 1]) {
          kit.beam(
            [d * x + s * r * 1.05, deck, -15.9],
            [d * x + s * r * 0.8, y + r * 0.6, -15.9],
            0.13 * p.k + 0.05,
            0x5a2a18,
            { finish: "planks" },
          );
          kit.beam(
            [d * x + s * r * 1.05, deck, -16.6],
            [d * x + s * r * 0.8, y + r * 0.6, -16.6],
            0.13 * p.k + 0.05,
            0x5a2a18,
            { finish: "planks" },
          );
        }
        kit.box(d * x, y - r * 1.02, -16.2, r * 2.1, 0.12, 0.9, 0x5a2a18, { finish: "planks" });
        drum(kit, d * x, y, -16.2, r, 1, p.a, 0x20140f);
        for (let n = 0; n < 16; n++) {
          const a = (n * PI) / 8;
          kit.ball(d * x + cos(a) * r * 0.99, y + sin(a) * r * 0.99, -15.7, 0.045 * p.k + 0.02, gold, {
            seg: 8,
            rows: 6,
            glow: 0.4,
          });
        }
        zap(kit, d * x, y, -15.66, r * 0.62, p.b);
        for (const s of [-1, 1]) {
          const lean = s * 0.55;
          kit.beam(
            [d * x - sin(lean) * r * 1.35, y - cos(lean) * r * 1.0, -15.45],
            [d * x + sin(lean) * r * 1.35, y + cos(lean) * r * 1.2, -15.45],
            0.08 * p.k + 0.03,
            0xd8b27a,
            { seg: 8, glow: 0.2 },
          );
        }
      }
      for (const [i, x] of p.xs(p.many(0.8, 2), 0.3).entries())
        flagpole(kit, d * x, -16.75, tall(p, 4.9), i % 2 ? p.a : bone, p.k);
    });
  },

  // Storms seen from above, turning, over a sea that is getting up.
  typhoon(kit, p) {
    const arm = (r, turn) =>
      stroke(
        Array.from({ length: 22 }, (_, i) => {
          const a = turn + (i / 21) * 2.5,
            s = r * (0.16 + 0.84 * (i / 21));
          return [cos(a) * s, sin(a) * s];
        }),
        r * 0.42,
        r * 0.03,
      );
    both((d) => {
      for (const [i, x] of p.xs(p.many(2.2, 1), 0.85 * p.k + 0.35).entries()) {
        const r = 1.15 * (0.32 + 0.68 * p.k) * (i % 2 ? 0.72 : 1),
          y = i % 2 ? deck + tall(p, 5) - r : max(deck + r + 0.35, deck + tall(p, 2.6) - r * 0.4);
        kit.beam([d * x, deck, -16.4], [d * x, y, -16.4], 0.12, iron, { finish: "steel" });
        for (const [n, colour] of [p.a, bone].entries())
          p.turning(
            "Turning piece",
            [d * x, y, -16.1 + 0.14 * n],
            (k) => {
              for (let m = 0; m < 3; m++)
                k.plate(arm(r * (n ? 0.8 : 1), (m * 2 * PI) / 3 + n), 0, 0.08, colour, { glow: 0.7 });
              if (n) k.column(0, 0, 0.05, r * 0.16, 0.08, black, { ...flat, seg: 18 });
            },
            (t) => -d * (0.12 + 0.06 * n) * t,
          );
      }
      for (let n = 0; n < 3; n++)
        p.turning(
          "Sliding piece",
          [d * p.mid, 0, -15.55 + 0.2 * n],
          (k) =>
            sea(
              k,
              -p.room / 2,
              p.room / 2,
              deck + 0.42 - 0.16 * n,
              0,
              [tone(p.a, 0.55), tone(p.a, 0.8), bone][n],
              { tall: 0.42 * p.k + 0.14, long: 1.25, shift: n * 0.33, glow: 0.45 },
            ),
          null,
          (t) => [0.12 * sin(t * 0.8 + n * 2), 0.05 * sin(t * 1.1 + n)],
        );
    });
  },

  // Bells hung in timber frames, swinging a little.
  bell(kit, p) {
    const half = pts(".1 1, .34 .92, .46 .6, .52 .1, .66 -.36, .92 -.7, .92 -.86");
    both((d) => {
      const h = tall(p, 5),
        wide = p.room - 0.3,
        n = p.many(2.1, 1);
      for (const x of [p.from + 0.15, p.to - 0.15])
        kit.beam([d * x, deck, -16.2], [d * x, deck + h, -16.2], 0.24 * p.k + 0.08, 0x6a2a1c, {
          finish: "planks",
          glow: 0.1,
        });
      for (const [y, by] of [
        [h, 1.12],
        [h * 0.86, 1],
      ])
        kit.box(d * p.mid, deck + y, -16.2, wide * by, 0.24 * p.k + 0.07, 0.34, 0x6a2a1c, {
          finish: "planks",
          glow: 0.1,
        });
      for (const [i, x] of p.xs(n, p.room / n / 2).entries()) {
        const s = min((p.room / n) * 0.42, h * 0.27) * (i % 2 ? 0.84 : 1),
          top = deck + h * 0.84;
        p.turning(
          "Swinging piece",
          [d * x, top, -15.95],
          (k) => {
            k.beam([0, 0, 0], [0, -s * 0.5, 0], 0.08, iron, { finish: "steel" });
            // Turned like the real thing, in rings.
            for (let m = 1; m < half.length; m++) {
              const [[r0, y0], [r1, y1]] = [half[m - 1], half[m]];
              if (y0 - y1 > 0.01)
                k.column(
                  0,
                  -s * 1.5 + ((y0 + y1) / 2) * s,
                  0,
                  r1 * s,
                  (y0 - y1) * s,
                  m % 2 ? 0xe0ae45 : 0xcf9a38,
                  { top: r0 * s, seg: 24, glow: 0.3, caps: m === 1 },
                );
            }
            k.column(0, -s * 2.32, 0, s * 0.94, s * 0.09, 0xffd97a, { seg: 24, glow: 0.4 });
            k.column(0, -s * 1.55, 0, s * 0.6, s * 0.07, p.a, { seg: 24, glow: 0.5 });
            k.ball(0, -s * 2.4, 0, s * 0.2, 0x8f6420, lit);
          },
          sway(0.09, 0.9, i + d),
        );
      }
      for (const [i, x] of p.xs(p.many(1.2, 2), 0.35).entries()) {
        kit.box(d * x, deck + 0.35, -15.2, 0.38, 0.6, 0.38, 0x2a1410, { finish: "planks" });
        kit.box(d * x, deck + 0.38, -15.2, 0.3, 0.42, 0.4, i % 2 ? p.a : 0xffd9a0, { glow: 0.85 });
        kit.box(d * x, deck + 0.7, -15.2, 0.52, 0.08, 0.52, 0x2a1410, { finish: "planks" });
      }
    });
  },

  // Walls of blue flame, and small fires that hang in the air.
  bluefire(kit, p) {
    both((d) => {
      for (const [row, [z, high]] of [
        [-16.4, 3.8],
        [-15.95, 2.7],
        [-15.5, 1.6],
      ].entries())
        for (const [i, x] of p.xs(p.many(0.95, 2) + (row % 2), 0.15 + 0.22 * (row % 2)).entries()) {
          const size = (tall(p, high) * (0.72 + 0.28 * vary(i + row * 5))) / 1.7;
          fire(
            kit,
            d * p.keep(x, size * 0.6 + 0.05),
            z,
            size,
            row === 0 ? tone(p.a, 0.55) : p.a,
            row === 0 ? p.a : p.b,
            deck - 0.05,
          );
        }
      for (const [i, x] of p.xs(p.many(1.35, 2), 0.35).entries())
        p.turning(
          "Sliding piece",
          [d * x, 0, -15.25],
          (k) => fire(k, 0, 0, 0.24 * p.k + 0.1, p.b, 0xffffff, deck + tall(p, 3 + 1.5 * vary(i + 3))),
          null,
          (t) => [0.14 * sin(t * 0.5 + i * 2), 0.2 * p.k * sin(t * 0.6 + i)],
        );
      for (const x of spread(2.2, p.portal - 0.1, max(2, round(4 * p.k))))
        fire(kit, d * x, -16.05, 0.36, p.a, p.b);
    });
  },

  // Neon: claw marks, stripes and an outline of glowing tube on dark sheet.
  neontiger(kit, p) {
    both((d) => {
      const h = tall(p, 4.9),
        w = p.room - 0.25,
        x = d * p.mid;
      kit.box(x, deck + h / 2, -16.4, w, h, 0.12, 0x120c1c, { finish: "steel" });
      const frame = (by, z, colour, glow) => {
        const [u, v] = [(w / 2) * by, (h / 2) * by],
          cut = 0.35 * p.k;
        const list = [
          [-u + cut, -v],
          [u, -v],
          [u, v - cut],
          [u - cut, v],
          [-u, v],
          [-u, -v + cut],
        ].map(([m, n]) => [x + d * m, deck + h / 2 + n, z]);
        list.forEach((at, i) => tube(kit, at, list[(i + 1) % list.length], 0.075, colour, glow));
      };
      frame(0.98, -16.28, p.a, 2);
      frame(0.88, -16.28, p.b, 2);
      // Stripes come in from both edges like the coat, and four claws across.
      const stripes = p.k > 0.6 ? 5 : 3;
      for (let i = 0; i < stripes; i++)
        for (const s of [-1, 1]) {
          const y = deck + h * (0.16 + (0.68 * (i + (s > 0 ? 0.5 : 0))) / stripes),
            long = w * (0.2 + 0.07 * (i % 2));
          kit.plate(
            curve(
              [
                [0, 0.11],
                [long * 0.5, 0.05],
                [long, -0.1],
                [long * 0.45, -0.1],
                [0, -0.13],
              ].map(([u, v]) => [s * u, v * (0.5 + p.k)]),
            ),
            -16.26,
            0.05,
            p.b,
            { x: x - s * w * 0.42, y, glow: 0.95 },
          );
        }
      for (let i = 0; i < 4; i++) {
        const at = (i - 1.5) * w * 0.115,
          run = [
            [0.12, 0.33 - 0.05 * Math.abs(i - 1)],
            [0.03, 0.02],
            [-0.12, -0.32 + 0.04 * Math.abs(i - 2)],
          ].map(([u, v]) => [x + d * (u * w + at), deck + h * (0.5 + v), -16.14]);
        for (let m = 1; m < 3; m++)
          tube(kit, run[m - 1], run[m], 0.13 * p.k + 0.05, i % 2 ? 0xffffff : p.a, 5);
      }
      for (const [i, at] of p.xs(p.many(0.5, 3), 0.2).entries())
        tube(
          kit,
          [d * at, deck, -15.3],
          [d * at, deck + 0.35 + 0.5 * vary(i + 1) * p.k, -15.3],
          0.07,
          i % 2 ? p.b : p.a,
          5,
        );
    });
  },

  // A wood at night: bare trees, a pot that bubbles, spiked clubs and lights
  // that wander about.
  goblin(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.9, 1), 1.15 * p.k + 0.1).entries())
        tree(kit, d * x, -16.4, tall(p, 4.9 - (i % 2)), 0x4a3a2a, i + (d > 0 ? 4 : 1), 1.5 * p.k + 0.3);
      const r = 0.6 * p.k + 0.22,
        x = d * (p.from + r + 0.25);
      kit.ball(x, deck + r * 0.95, -15.65, r, 0x20262c, { seg: 18, rows: 12, tall: 0.9, finish: "steel" });
      kit.column(x, deck + r * 1.72, -15.65, r * 0.82, 0.1, 0x39424c, { seg: 20, finish: "steel" });
      kit.column(x, deck + r * 1.79, -15.65, r * 0.74, 0.05, p.a, { seg: 20, glow: 1 });
      fire(kit, x - r * 0.4, -15.3, r * 0.4, p.a, 0xd8ff8a);
      fire(kit, x + r * 0.4, -15.3, r * 0.4, p.a, 0xd8ff8a);
      for (let i = 0; i < 4; i++)
        p.turning(
          "Sliding piece",
          [x + (i - 1.5) * r * 0.36, deck + r * 1.95, -15.6],
          (k) => k.ball(0, 0, 0, r * (0.12 + 0.07 * vary(i)), i % 2 ? p.a : 0xd8ff8a, { glow: 0.95 }),
          null,
          (t) => [0.05 * sin(t + i), r * 0.9 * (0.5 - 0.5 * cos(t * 0.45 + i * 1.6))],
        );
      const cx = d * (p.to - 0.6 * p.k - 0.2),
        high = tall(p, 2.6);
      kit.beam([cx, deck, -15.6], [cx + d * 0.18, deck + high * 0.45, -15.6], 0.12 * p.k + 0.05, wood, {
        seg: 8,
        finish: "planks",
      });
      kit.beam(
        [cx + d * 0.18, deck + high * 0.42, -15.6],
        [cx + d * 0.36, deck + high, -15.6],
        0.34 * p.k + 0.1,
        0x5a4632,
        { seg: 9, finish: "planks" },
      );
      for (let i = 0; i < 10; i++)
        kit.column(
          cx + d * mix(0.22, 0.34, (i % 5) / 4) + (i % 2 ? 0.19 : -0.19) * p.k,
          deck + high * mix(0.5, 0.94, (i % 5) / 4),
          -15.5,
          0.05,
          0.14,
          bone,
          { top: 0.005, seg: 6, roll: i % 2 ? -PI / 2 : PI / 2, glow: 0.3 },
        );
      for (const [i, at] of p.xs(p.many(0.62, 3), 0.2).entries()) {
        const s = 0.14 + 0.12 * vary(i + 3);
        kit.column(d * at, deck + s, -15.1, s * 0.28, s * 2, bone, { seg: 8, glow: 0.35 });
        kit.ball(d * at, deck + s * 2, -15.1, s, i % 2 ? 0xff8a1f : p.a, {
          seg: 12,
          rows: 8,
          tall: 0.62,
          glow: 0.7,
        });
      }
      for (let i = 0; i < 5 * p.k + 2; i++)
        p.turning(
          "Sliding piece",
          [d * mix(p.from + 0.3, p.to - 0.3, vary(i + 7)), mix(deck + 1.4, p.under - 0.4, vary(i, 7)), -15.5],
          (k) => k.ball(0, 0, 0, 0.08 + 0.05 * vary(i, 8), 0xd8ff8a, { glow: 1 }),
          null,
          (t) => [0.22 * sin(t * 0.4 + i), 0.18 * sin(t * 0.55 + i * 2)],
        );
    });
  },

  // Discs of jade that roll to and fro on the crest of a wave.
  jade(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.9, 1), 0.85 * p.k + 0.35).entries()) {
        const r = (i % 2 ? 0.75 : 1.15) * (0.34 + 0.66 * p.k),
          y = i % 2 ? deck + tall(p, 5) - r : deck + r + 0.5 * p.k;
        if (i % 2) kit.beam([d * x, deck, -16.5], [d * x, y - r * 0.8, -16.4], 0.14, 0x1d5a48);
        p.turning(
          "Turning piece",
          [d * x, y, -16.05],
          (k) => {
            const rim = (by, n = 40) =>
              Array.from({ length: n }, (_, m) => [
                cos((m * 2 * PI) / n) * r * by,
                sin((m * 2 * PI) / n) * r * by,
              ]);
            k.plate(rim(1), 0, 0.26, p.a, { holes: [rim(0.4)], glow: 0.35 });
            k.arc(0, 0, 0.13, r * 0.97, 0.08, tone(p.a, 1.35), { glow: 0.45, seg: 44 });
            k.arc(0, 0, 0.13, r * 0.42, 0.08, tone(p.a, 1.35), { glow: 0.45, seg: 30 });
            for (let m = 0; m < 10; m++)
              k.arc(
                cos((m * PI) / 5) * r * 0.7,
                sin((m * PI) / 5) * r * 0.7,
                0.14,
                r * 0.12,
                0.05,
                tone(p.a, 1.5),
                { glow: 0.5, seg: 14 },
              );
          },
          (t) => 0.5 * sin(t * 0.22 + i),
        );
      }
      for (let n = 0; n < 3; n++)
        p.turning(
          "Sliding piece",
          [d * p.mid, 0, -15.6 + 0.2 * n],
          (k) =>
            sea(k, -p.room / 2, p.room / 2, deck + 0.5 - 0.18 * n, 0, [0x125a78, 0x1d86a8, 0xd5f2ee][n], {
              tall: 0.44 * p.k + 0.14,
              long: 1.3,
              shift: n * 0.35,
              glow: 0.4,
            }),
          null,
          (t) => [0.14 * sin(t * 0.6 + n * 2), 0.05 * sin(t * 0.9 + n)],
        );
      for (const x of [p.from + 0.12, p.to - 0.12]) {
        kit.beam([d * x, deck, -16.75], [d * x, deck + tall(p, 5.2), -16.75], 0.16 * p.k + 0.06, gold, {
          glow: 0.3,
        });
      }
    });
  },

  // One long dragon that dives in and out of the clouds from side to side.
  dragon(kit, p) {
    both((d) => {
      const humps = p.many(1.75, 1),
        w = p.room / humps,
        thick = 0.46 * p.k + 0.16;
      for (const [i, x] of p.xs(humps, w / 2).entries()) {
        const r = w * 0.3,
          up = (tall(p, 4.4 - 1.1 * i) * 0.92 - thick * 0.6) / r,
          z = -16.15;
        kit.arc(d * x, deck, z, r, thick, p.a, { from: 0, to: PI, tall: up, seg: 26, sides: 9, glow: 0.35 });
        for (let n = 1; n < 15; n++) {
          const a = (PI * n) / 15,
            at = (by) => [d * x + cos(a) * r * by, deck + sin(a) * r * up * by];
          const [ex, ey] = at(1),
            way = Math.atan2(sin(a) * r, cos(a) * r * up);
          // Fins along the back, and gold plates down the belly.
          kit.plate(
            [
              [-0.16, 0],
              [0.16, 0],
              [0.05, 0.38],
            ].map(([u, v]) => [u * (0.4 + 0.8 * p.k), v * (0.4 + 0.8 * p.k)]),
            z,
            0.07,
            p.b,
            {
              x: ex + (cos(way) * thick) / 2.2,
              y: ey + (sin(way) * thick) / 2.2,
              roll: way - PI / 2,
              glow: 0.55,
            },
          );
          kit.arc(ex, ey, z, thick * 0.51, 0.045, n % 2 ? p.b : tone(p.a, 1.35), {
            yaw: PI / 2,
            pitch: 0,
            roll: 0,
            seg: 14,
            sides: 4,
            glow: 0.35,
          });
        }
      }
      for (const [i, x] of p.xs(p.many(1.1, 2) + 1, 0.72 * p.k + 0.1).entries())
        p.turning(
          "Sliding piece",
          [d * x, deck + 0.32 + 0.12 * (i % 2), -15.5 + 0.25 * (i % 2)],
          (k) => cloud(k, 0, 0, 0, 0.72 * p.k + 0.24, i % 2 ? 0xe6ecff : 0xb9c6f2, { glow: 0.45 }),
          null,
          (t) => [0.12 * sin(t * 0.35 + i), 0],
        );
      for (const [i, x] of p.xs(p.many(1.9, 1), 0.55 * p.k + 0.2).entries())
        cloud(kit, d * x, p.under - 0.4 - 0.5 * (i % 2), -16.5, 0.55 * p.k + 0.2, 0xb9c6f2, { glow: 0.4 });
      const ball = 0.24 * p.k + 0.1;
      kit.ball(d * (p.from + ball + 0.1), p.under - ball - 0.5, -15.7, ball, 0xfff0c0, {
        glow: 1,
        seg: 16,
        rows: 10,
      });
    });
  },

  // Lanterns at every height, and red posts with gold feet.
  lanterns(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(0.82, 3), 0.42).entries())
        for (let n = 0; n < (p.k > 0.6 ? 3 : 2); n++) {
          const r = (0.34 - 0.05 * ((i + n) % 3)) * (0.45 + 0.7 * p.k),
            y = mix(deck + 1.1, p.under - 0.6, (n + 0.25 + 0.5 * vary(i * 3 + n)) / 3);
          p.turning(
            "Swinging piece",
            [d * x + 0.2 * (vary(i + n, 4) - 0.5), p.under + 0.05, -16.3 + 0.28 * ((i + n) % 3)],
            (k) => lantern(k, 0, y - p.under, 0, r, (i + n) % 4 === 3 ? 0xf2b53a : p.a, gold, 0.001),
            sway(0.02, 0.8, i * 1.7 + n),
          );
        }
      for (const x of [p.from + 0.12, p.to - 0.12]) {
        const h = p.under - deck,
          r = 0.15 * p.k + 0.06;
        kit.column(d * x, deck + h / 2, -16.7, r, h, 0xa81f1a, { seg: 16, glow: 0.2 });
        kit.column(d * x, deck + r, -16.7, r * 1.5, r * 2, gold, { seg: 16, glow: 0.3 });
      }
      kit.box(d * p.mid, p.under + 0.05, -16.4, p.room, 0.12, 0.7, 0xa81f1a, { glow: 0.2 });
      kit.box(d * p.mid, p.under + 0.05, -16.02, p.room, 0.05, 0.05, gold, { glow: 0.5 });
      for (const [i, x] of p.xs(p.many(1.3, 1), 0.5).entries())
        drum(kit, d * x, deck + 0.42, -15.35, 0.36, 0.6, 0xa81f1a, gold, { upright: true });
    });
  },

  // Kettle drums in rows, spears, and torches at both ends.
  wardrums(kit, p) {
    both((d) => {
      const rows = p.k > 0.6 ? 2 : 1;
      for (let row = 0; row < rows; row++) {
        const n = p.many(1.45, 2) - row;
        const lift = row * 1.35;
        if (row)
          kit.box(d * p.mid, deck + lift / 2, -16.55, p.room - 0.3, lift, 0.9, 0x5a3018, {
            finish: "planks",
          });
        for (const [i, x] of p.xs(n, 0.62 + 0.35 * row).entries()) {
          const r = 0.52 * p.k + 0.17,
            z = row ? -16.5 : -15.6,
            y = deck + lift;
          kit.ball(d * x, y + r * 1.25, z, r, 0xb5522a, { seg: 20, rows: 12, tall: 1.25, glow: 0.2 });
          kit.column(d * x, y + r * 1.9, z, r * 0.99, r * 1.2, 0xb5522a, { seg: 20, glow: 0.2 });
          kit.column(d * x, y + r * 2.5, z, r * 1.06, r * 0.16, gold, { seg: 20, glow: 0.35 });
          kit.column(d * x, y + r * 2.6, z, r * 0.96, 0.03, bone, { seg: 20, glow: 0.45 });
          for (let m = 0; m < 9; m++) {
            const a = -PI / 2 + (m * PI) / 8,
              b = a + PI / 16;
            for (const e of [a, a + PI / 8])
              kit.beam(
                [d * x + sin(b) * r * 0.6, y + r * 0.55, z + cos(b) * r * 0.6],
                [d * x + sin(e) * r * 1.05, y + r * 2.45, z + cos(e) * r * 1.05],
                0.03,
                bone,
              );
          }
          for (const s of [-1, 1]) {
            kit.beam(
              [d * x + s * r * 0.15, y + r * 2.7, z + 0.1],
              [d * x + s * r * 1.1, y + r * 3.9, z + 0.15],
              0.055,
              wood,
              { seg: 8 },
            );
            kit.ball(d * x + s * r * 0.12, y + r * 2.72, z + 0.1, 0.1 * p.k + 0.03, i % 2 ? p.a : bone, lit);
          }
        }
      }
      for (const [i, x] of p.xs(p.many(1.1, 2), 0.2).entries()) {
        const h = tall(p, 4.9 - 0.3 * (i % 2));
        kit.beam([d * x, deck, -17], [d * x, deck + h, -17], 0.06, wood, { seg: 8 });
        kit.plate(
          [
            [-0.13, 0],
            [0, 0.55],
            [0.13, 0],
            [0, -0.14],
          ],
          -17,
          0.05,
          0xc3ccd6,
          { x: d * x, y: deck + h, finish: "steel", glow: 0.25 },
        );
        kit.plate(
          [
            [0, 0],
            [0.55, -0.2],
            [0, -0.5],
          ].map(([u, v]) => [d * u, v]),
          -16.95,
          0.03,
          i % 2 ? p.a : p.b,
          { x: d * x, y: deck + h - 0.2, glow: 0.45 },
        );
      }
      for (const x of [2.35, p.portal - 0.1].slice(0, p.k > 0.6 ? 2 : 1))
        brazier(kit, d * x, -15.9, 1.1 * (0.5 + 0.5 * p.k), 0.3 * p.k + 0.12, p.a);
    });
  },

  // Rain made of light, falling from clouds on to a wet floor.
  hardrain(kit, p) {
    both((d) => {
      const clouds = p.many(1.9, 1),
        size = min(1.15, (p.room / clouds) * 0.52),
        y = p.under - size * 0.55;
      for (const [i, x] of p.xs(clouds, p.room / clouds / 2).entries()) {
        cloud(kit, d * x + 0.2, y + size * 0.22, -16.65, size * 0.95, 0x55637a, { glow: 0.25 });
        cloud(kit, d * x, y, -16.3, size, 0x9fb0c4, { glow: 0.4 });
      }
      const drops = p.many(0.27, 7);
      for (const [i, x] of p.xs(drops, 0.2).entries()) {
        const from = y - size * 0.25 - 0.5 * vary(i + 2),
          to = deck + 0.35 + 1.3 * vary(i, 3) * p.k,
          z = -16.2 + 0.5 * vary(i, 4);
        const lean = d * 0.12;
        // The light runs down each tube, from the cloud to the floor.
        tube(
          kit,
          [d * x + lean, to, z],
          [d * x + lean + (from - to) * 0.1, from, z],
          0.05 + 0.03 * vary(i, 5),
          i % 3 ? p.a : 0xd5ecff,
          i % 2 ? 3 : 4,
        );
      }
      for (const [i, x] of p.xs(p.many(0.95, 2), 0.45).entries())
        for (const s of [0.5, 0.95])
          kit.arc(d * x, deck + 0.03, -15.35, (0.24 + 0.1 * (i % 2)) * s, 0.04, 0xd5ecff, {
            pitch: PI / 2,
            glow: 0.85,
            seg: 22,
            sides: 5,
          });
      const r = 0.62 * p.k + 0.26,
        x = d * (p.to - r - 0.15);
      // An umbrella that has been blown inside out.
      kit.beam([x, deck, -15.4], [x + d * 0.3, deck + r * 2.3, -15.4], 0.05, 0xc3ccd6);
      for (let n = 0; n < 6; n++) {
        const [u, v] = [mix(-1, 1, n / 6), mix(-1, 1, (n + 1) / 6)],
          rise = (s) => r * 0.62 * s * s;
        kit.plate(
          [
            [0, 0],
            [u * r, rise(u) + 0.12 * r],
            [v * r, rise(v) + 0.12 * r],
          ],
          -15.4,
          0.05,
          n % 2 ? p.b : 0x22303f,
          { x: x + d * 0.3, y: deck + r * 2.2, roll: -d * 0.35, glow: 0.4 },
        );
      }
    });
  },

  // Tusks as high as the screens, with the storm behind them.
  elephant(kit, p) {
    both((d) => {
      const pairs = p.many(2.4, 1);
      for (const [i, x] of p.xs(pairs, p.room / pairs / 2).entries()) {
        const h = tall(p, 5.1 - 0.9 * (i % 2)),
          w = min(p.room / pairs / 2, 1.2) * 0.92;
        for (const s of [-1, 1]) {
          const at = (t) => [
            d * x + s * w * (0.5 + 0.5 * sin(t * PI * 0.92)) - s * w * 0.42 * t,
            deck + h * t * 0.97,
            -16.2 + 0.5 * sin(t * PI),
          ];
          for (let n = 0; n < 12; n++)
            kit.beam(at(n / 12), at((n + 1.15) / 12), mix(0.42, 0.06, n / 12) * (0.4 + 0.65 * p.k), bone, {
              seg: 12,
              glow: 0.35,
            });
          for (const t of [0.12, 0.2, 0.42]) {
            const [a, b, c] = at(t);
            kit.column(a, b, c, mix(0.24, 0.13, t) * (0.4 + 0.65 * p.k) * 1.08, 0.13 * p.k + 0.04, gold, {
              seg: 16,
              roll: -s * (0.5 - t),
              glow: 0.4,
            });
          }
        }
        kit.column(d * x, deck + 0.24, -16.2, w * 0.85, 0.48, tone(p.a, 0.5), { seg: 20, finish: "stone" });
        kit.column(d * x, deck + 0.5, -16.2, w * 0.88, 0.07, gold, { seg: 20, glow: 0.4 });
        zap(kit, d * x, deck + h * 0.55, -16.55, h * 0.3, p.b, { glow: 0.9 });
      }
      for (const [i, x] of p.xs(p.many(1.35, 2), 0.75 * p.k + 0.1).entries())
        cloud(
          kit,
          d * x,
          p.under - 0.45 * p.k - 0.15 - 0.25 * (i % 2),
          -16.75,
          0.75 * p.k + 0.24,
          i % 2 ? 0x4a3f78 : 0x6a5aa8,
          { glow: 0.35 },
        );
      for (const [i, x] of spread(2.25, p.portal - 0.1, max(2, round(3 * p.k))).entries())
        lamp(kit, d * x, -15.95, 0.24, p.a);
    });
  },

  // A scrap heap with a crane's claw hanging over it.
  craneyard(kit, p) {
    const paint = [0x9c4a2a, 0x4a6f7a, 0xb08a2c, 0x6a6f76, 0x7a3a2a];
    both((d) => {
      const n = p.many(1.05, 2),
        w = p.room / n;
      for (const [i, x] of p.xs(n, w / 2).entries())
        // Cars pressed into blocks, stacked higher towards the outside.
        for (
          let row = 0;
          row < 1 + round((p.k > 0.6 ? 2.4 : 1) * (i / max(1, n - 1)) + 0.5 * vary(i + 1));
          row++
        ) {
          const h = 0.62 * p.k + 0.16,
            y = deck + h * (row + 0.5),
            colour = paint[floor(vary(i * 3 + row, 2) * 5)];
          kit.box(d * x, y, -16.25, w * 0.96, h * 0.94, 0.95, colour, {
            finish: "rust",
            yaw: 0.12 * (vary(i + row) - 0.5),
          });
          for (let m = 0; m < 3; m++)
            kit.box(
              d * x + 0.05 * m,
              y + h * (0.28 - 0.26 * m),
              -15.74,
              w * (0.92 - 0.14 * m),
              h * 0.12,
              0.1,
              tone(colour, m === 1 ? 0.6 : 1.25),
              { finish: "rust", roll: 0.08 * (vary(i, m + 2) - 0.5) },
            );
        }
      const top = p.under - 0.15,
        s = 0.5 * p.k + 0.2,
        x = d * (p.from + p.room * 0.36);
      kit.beam([d * (p.to - 0.15), deck, -16.95], [d * (p.to - 0.15), top, -16.95], 0.26, 0xe0a22c, {
        finish: "steel",
      });
      girder(kit, [d * (p.to - 0.1), top], [d * (p.from + 0.1), top], -16.3, 0.28 * p.k + 0.1, 0xe0a22c);
      p.turning(
        "Swinging piece",
        [x, top, -15.95],
        (k) => {
          const drop = (top - deck) * 0.3;
          k.beam([0, 0, 0], [0, -drop, 0], 0.06, iron);
          k.box(0, -drop, 0, s * 0.8, s * 0.35, s * 0.6, 0xe0a22c, { finish: "steel", glow: 0.2 });
          for (const e of [-1, 0, 1]) {
            const claw = pts("0 0, .5 -.35, .62 -.9, .22 -1.5").map(([u, v]) => [
              e * u * s,
              -drop + v * s,
              e ? 0 : 0.2,
            ]);
            for (let m = 1; m < claw.length; m++)
              k.beam(claw[m - 1], claw[m], s * (0.24 - 0.05 * m), 0x8d99a8, { finish: "steel" });
          }
          k.at(0, -drop - s * 1.05, 0, 0.4, (one) => gear(one, s * 0.52, 9, 0xc2602a));
        },
        sway(0.07, 0.6, d),
        (t) => [d * p.room * 0.12 * sin(t * 0.25), 0],
      );
      for (const [i, at] of p.xs(p.many(1, 2), 0.35).entries())
        kit.at(d * at, deck + 0.3, -15.2, 0.5 - i * 0.4, (k) =>
          k.arc(0, 0, 0, 0.24, 0.17, 0x1b2028, { seg: 22 }),
        );
    });
  },

  // Wind pumps turning over a tank and a wire fence, with the sun going down.
  windpump(kit, p) {
    both((d) => {
      const n = p.many(2.5, 1);
      for (const [i, x] of p.xs(n, p.room / n / 2).entries()) {
        const r = min((p.room / n) * 0.44, 1.05) * (i % 2 ? 0.8 : 1),
          hub = max(deck + r + 0.5, deck + tall(p, i % 2 ? 3.9 : 5.2) - r),
          foot = r * 0.62;
        for (const s of [-1, 1])
          for (const e of [-1, 1])
            kit.beam(
              [d * x + s * foot, deck, -16.3 + e * 0.3],
              [d * x + s * 0.07, hub, -16.3 + e * 0.05],
              0.06,
              0x8d99a8,
              { finish: "steel" },
            );
        for (let m = 0; m < 4; m++) {
          const at = (s, t) => [d * x + s * mix(foot, 0.07, t), mix(deck, hub, t), -16];
          kit.beam(at(-1, m / 4), at(1, (m + 1) / 4), 0.035, 0x8d99a8);
          kit.beam(at(1, m / 4), at(-1, (m + 1) / 4), 0.035, 0x8d99a8);
        }
        kit.plate(
          [
            [0, 0.05],
            [r * 0.9, 0.06],
            [r * 1.25, r * 0.28],
            [r * 1.25, -r * 0.24],
            [r * 0.9, -0.06],
            [0, -0.05],
          ].map(([u, v]) => [d * u, v]),
          -16.4,
          0.04,
          p.a,
          { x: d * x, y: hub, glow: 0.4 },
        );
        p.turning(
          "Turning piece",
          [d * x, hub, -15.85],
          (k) => {
            for (let m = 0; m < 14; m++) {
              const a = (m * PI) / 7,
                b = a + 0.3;
              k.plate(
                [
                  [cos(a) * r * 0.3, sin(a) * r * 0.3],
                  [cos(a) * r, sin(a) * r],
                  [cos(b) * r, sin(b) * r],
                  [cos(b) * r * 0.3, sin(b) * r * 0.3],
                ],
                0,
                0.03,
                m % 2 ? 0xe8ecef : 0xc3ccd6,
                { glow: 0.35 },
              );
            }
            k.arc(0, 0, 0, r * 0.66, 0.035, 0x55637a, { seg: 30, sides: 4 });
            k.column(0, 0, 0.04, r * 0.12, 0.12, 0x3f4a5a, { ...flat, seg: 12 });
          },
          (t) => -d * (0.3 + 0.08 * i) * t,
        );
      }
      const r = 0.62 * p.k + 0.22,
        x = d * (p.from + r + 0.05);
      for (let m = 0; m < 5; m++)
        kit.column(
          x,
          deck + 0.13 + m * 0.24 * (0.5 + 0.5 * p.k),
          -15.75,
          r * (m % 2 ? 1 : 1.03),
          0.24 * (0.5 + 0.5 * p.k),
          m % 2 ? 0x9a5a34 : 0xb06a3c,
          { seg: 24, finish: "rust" },
        );
      for (const [i, at] of p.xs(p.many(0.8, 3), 0.1).entries())
        kit.beam([d * at, deck, -15.15], [d * at + 0.03 * (i % 2), deck + 0.85, -15.15], 0.08, 0x6b4a30, {
          finish: "planks",
        });
      for (const y of [0.35, 0.6, 0.8])
        kit.beam([d * p.from, deck + y, -15.12], [d * p.to, deck + y, -15.12], 0.018, 0xb8c2ce);
      const s = 0.9 * p.k + 0.35;
      kit.plate(
        Array.from({ length: 19 }, (_, i) => [cos((PI * i) / 18) * s, sin((PI * i) / 18) * s]),
        -16.95,
        0.05,
        p.b,
        { x: d * (p.to - s - 0.1), y: deck + 0.6 * p.k, glow: 0.75 },
      );
    });
  },

  // Cracked ground with fire under it, and what is left of the trees.
  scorched(kit, p) {
    both((d) => {
      const n = p.many(0.95, 2);
      kit.box(d * p.mid, deck + 0.05, -15.85, p.room, 0.1, 2, p.a, { glow: 1 });
      for (const [i, x] of p.xs(n, p.room / n / 2).entries())
        for (let row = 0; row < 3; row++) {
          const w = (p.room / n) * 0.47,
            q = (m) => 0.86 + 0.14 * vary(i * 7 + row * 3 + m);
          // Plates of dry earth with a gap all round, tipped a little.
          kit.at(
            d * x + 0.12 * (row % 2 ? 1 : -1),
            deck + 0.16 + 0.05 * vary(i + row),
            -16.5 + row * 0.64,
            0.2 * (vary(i, row + 2) - 0.5),
            (k) =>
              k.plate(
                [
                  [-w * q(1), -0.27],
                  [w * q(2), -0.29],
                  [w * q(3), 0.27],
                  [-w * 0.1, 0.31],
                  [-w * q(4), 0.25],
                ],
                0,
                0.2,
                0x3a241a,
                { pitch: -PI / 2 + 0.06, finish: "stone" },
              ),
          );
        }
      for (const [i, x] of p.xs(p.many(1.8, 1), 1.15 * p.k + 0.1).entries())
        tree(kit, d * x, -16.3, tall(p, 5.3 - 1.2 * (i % 2)), 0x4a3026, i + (d > 0 ? 7 : 2), 1.5 * p.k + 0.3);
      for (const [i, x] of p.xs(p.many(1.3, 2), 0.3).entries())
        fire(kit, d * x, -15.2 - 0.9 * (i % 2), 0.32 * p.k + 0.14 + 0.1 * vary(i), p.a, p.b, deck + 0.12);
      for (let i = 0; i < 12 * p.k + 3; i++)
        spark(
          kit,
          d * mix(p.from, p.to, vary(i + 4)),
          mix(deck + 0.8, p.under - 0.2, vary(i, 6)),
          -15.6,
          0.04 + 0.04 * vary(i, 3),
          i % 2 ? p.a : p.b,
          4,
        );
      for (const x of spread(2.2, p.portal - 0.1, max(2, round(3 * p.k))))
        rock(kit, d * x, deck + 0.14, -15.95, 0.32, 0x3a241a);
    });
  },

  // Posts at both ends of a pitch, floodlights and corner flags.
  goalposts(kit, p) {
    both((d) => {
      const h = tall(p, 5),
        half = min(p.room * 0.3, 1.2),
        x = d * p.mid;
      kit.box(d * p.mid, deck + 0.05, -15.9, p.room, 0.1, 2.1, 0x1f7a3f, { finish: "cloth", glow: 0.15 });
      for (const [i, at] of spread(p.from + 0.3, p.to - 0.3, max(2, p.many(1.1))).entries())
        if (i % 2 === 0) kit.box(d * at, deck + 0.105, -15.9, 0.07, 0.02, 2.1, bone, { glow: 0.5 });
      for (const s of [-1, 1]) {
        kit.beam([x + s * half, deck, -16.2], [x + s * half, deck + h, -16.2], 0.11, bone, {
          seg: 12,
          glow: 0.45,
        });
        kit.box(
          x + s * half,
          deck + 0.85 * (0.5 + 0.5 * p.k),
          -16.12,
          0.36 * p.k + 0.12,
          1.5 * (0.5 + 0.5 * p.k),
          0.36 * p.k + 0.1,
          p.a,
          { glow: 0.3 },
        );
      }
      kit.beam([x - half, deck + h * 0.42, -16.2], [x + half, deck + h * 0.42, -16.2], 0.11, bone, {
        seg: 12,
        glow: 0.45,
      });
      const s = 0.42 * p.k + 0.16;
      p.turning(
        "Turning piece",
        [x, deck + h * 0.7, -15.9],
        (k) => {
          k.ball(0, 0, 0, s * 0.62, 0xf4ecd8, { seg: 18, rows: 12, tall: 1.7, glow: 0.35 });
          for (const y of [-0.62, 0.62])
            k.arc(0, y * s, 0, s * 0.42, s * 0.09, p.a, { pitch: PI / 2, seg: 20, glow: 0.4 });
          k.box(0, 0, s * 0.62, s * 0.06, s * 0.7, 0.03, black);
        },
        (t) => 0.9 + d * 0.22 * t,
      );
      const lx = d * (p.to - 0.2);
      if (p.k > 0.5) {
        kit.truss([lx, deck, -16.7], [lx, p.under - 0.3, -16.7], 0.26, 0x8d99a8, { finish: "steel" });
        for (let m = 0; m < 6; m++) {
          kit.column(
            lx + ((m % 3) - 1) * 0.28 - d * 0.28,
            p.under - 0.35 - 0.3 * floor(m / 3),
            -16.45,
            0.12,
            0.1,
            0xffffff,
            { ...flat, seg: 14, glow: 1 },
          );
        }
        kit.flare(lx - d * 0.28, p.under - 0.5, -16.2, 2);
      }
      for (const at of [p.from + 0.15, p.to - 0.15])
        flag(kit, d * at, -15, 1.25, p.a, { d: at < p.mid ? d : -d, wide: 0.4, high: 0.28 });
      sign(kit, p.id, {
        x: d * mix(1.95, p.portal, 0.5),
        y: deck + 1.25,
        z: -16.42,
        r: min(0.8, (p.portal - 1.9) * 0.42),
        a: p.a,
        b: p.b,
        depth: 0.06,
        flip: d < 0,
      });
    });
  },

  // Eyes in the trees, stars above and old street lamps.
  owl(kit, p) {
    both((d) => {
      for (const [i, x] of p.xs(p.many(1.7, 1), 1.15 * p.k + 0.1).entries()) {
        const h = tall(p, 4.9 - 0.8 * (i % 2));
        tree(kit, d * x, -16.5, h, 0x4a3f5c, i + (d > 0 ? 3 : 6), 1.5 * p.k + 0.3);
        // An owl on a branch, looking slowly from side to side.
        const r = 0.34 * p.k + 0.16,
          y = deck + h * (i % 2 ? 0.44 : 0.56),
          ox = d * x + (i % 2 ? -1 : 1) * 0.36 * p.k;
        kit.ball(ox, y, -16, r * 0.8, 0x5a5f78, { seg: 16, rows: 10, tall: 1.4, glow: 0.25 });
        kit.beam([ox - r * 1.4, y - r * 1.1, -16], [ox + r * 1.4, y - r * 1.05, -16], 0.09, 0x3a3048, {
          seg: 8,
        });
        p.turning(
          "Turning piece",
          [ox, y + r * 1.05, -15.85],
          (k) => {
            k.ball(0, 0, -0.1, r * 0.78, 0x6c7290, { seg: 18, rows: 10, tall: 0.86, glow: 0.3 });
            for (const s of [-1, 1]) {
              k.plate(
                [
                  [s * r * 0.2, r * 0.42],
                  [s * r * 0.72, r * 0.95],
                  [s * r * 0.74, r * 0.2],
                ],
                0,
                0.08,
                0x6c7290,
                lit,
              );
              k.column(s * r * 0.34, r * 0.05, r * 0.66, r * 0.3, 0.05, bone, {
                ...flat,
                seg: 20,
                glow: 0.7,
              });
              k.column(s * r * 0.34, r * 0.05, r * 0.7, r * 0.23, 0.05, p.b, { ...flat, seg: 20, glow: 1 });
              k.column(s * r * 0.34, r * 0.05, r * 0.74, r * 0.11, 0.05, black, { ...flat, seg: 16 });
            }
            k.plate(
              [
                [-r * 0.1, -r * 0.1],
                [r * 0.1, -r * 0.1],
                [0, -r * 0.38],
              ],
              r * 0.74,
              0.08,
              0xe0a22c,
              lit,
            );
          },
          (t) => 0.2 * sin(t * 0.5 + i * 2 + d),
        );
      }
      for (let i = 0; i < 9 * p.k + 3; i++)
        spark(
          kit,
          d * mix(p.from, p.to, vary(i + 6)),
          mix(p.under - 1.6 * p.k - 0.3, p.under, vary(i, 5)),
          -16.95,
          0.05 + 0.08 * vary(i, 2),
          i % 2 ? bone : p.a,
          i % 2 ? 4 : 5,
        );
      const x = d * mix(1.95, p.portal, 0.55),
        h = 2.75;
      kit.beam([x, deck, -15.95], [x, deck + h, -15.95], 0.09, 0x20262f, { seg: 10 });
      kit.column(x, deck + h + 0.14, -15.95, 0.12, 0.3, 0xffd97a, { top: 0.17, seg: 6, glow: 1 });
      kit.column(x, deck + h + 0.35, -15.95, 0.21, 0.13, 0x20262f, { top: 0.03, seg: 6 });
      kit.flare(x, deck + h + 0.15, -15.7, 1.1);
    });
  },

  // The ground split in two: slabs thrown up on both sides of a glowing crack.
  faultline(kit, p) {
    both((d) => {
      const n = p.many(0.72, 2);
      for (const [i, x] of p.xs(n, 0.3).entries()) {
        const s = n > 1 ? i / (n - 1) : 0.5,
          h = tall(p, mix(1.3, 5, s) * (0.82 + 0.25 * vary(i + 2))),
          w = (p.room / n) * 0.62;
        kit.plate(
          [
            [-w, 0],
            [w * 1.1, 0],
            [w * 0.92, h * 0.82],
            [w * 0.3, h],
            [-w * 0.55, h * 0.9],
            [-w * 0.95, h * 0.5],
          ].map(([u, v]) => [d * u, v]),
          -16.4 + 0.3 * (i % 2),
          0.6,
          tone(0x69737c, 0.75 + 0.45 * vary(i, 3)),
          { x: d * x, y: deck - 0.05, roll: d * 0.13, finish: "stone" },
        );
      }
      // The crack runs up through the slabs from the front of the stage.
      const run = Array.from({ length: 9 }, (_, i) => [
        d * mix(p.from, p.to - 0.2, i / 8),
        deck + tall(p, 4) * (i / 8) ** 1.25 * 0.86 + 0.15 + (i % 2 ? 0.2 : -0.04) * p.k,
        -15.72,
      ]);
      for (let i = 1; i < run.length; i++) {
        kit.beam(run[i - 1], run[i], 0.26 * p.k + 0.08, p.a, { glow: 0.85 });
        kit.beam(
          [...run[i - 1].slice(0, 2), -15.62],
          [...run[i].slice(0, 2), -15.62],
          0.11 * p.k + 0.04,
          0xffe0a0,
          { glow: 1 },
        );
      }
      for (const [i, x] of p.xs(p.many(0.6, 3), 0.2).entries())
        rock(kit, d * x, deck + 0.12, -15.15, 0.17 + 0.17 * vary(i + 5), 0x69737c);
      for (const [i, x] of spread(2.15, p.portal - 0.05, max(2, round(4 * p.k))).entries())
        rock(kit, d * x, deck + 0.2, -16, 0.3 + 0.16 * vary(i), 0x59636c);
    });
  },

  // The way into a mine, a loaded cart and gold in the rock.
  goldmine(kit, p) {
    both((d) => {
      const n = p.many(0.9, 2);
      for (const [i, x] of p.xs(n, 0.62 * p.k + 0.1).entries())
        for (let row = 0; row < (p.k > 0.6 ? 4 : 3); row++) {
          const y = deck + (tall(p, 4.6) * (row + 0.4)) / 4,
            nugget = vary(i * 5 + row, 3) > 0.62;
          kit.ball(
            d * x + 0.2 * (row % 2 ? 1 : -1),
            y,
            -16.75 + 0.2 * vary(i + row),
            0.62 * p.k + 0.22,
            blend(0x6b5846, 0x4a3b30, vary(i + row * 2)),
            { seg: 7, rows: 5, finish: "stone", yaw: i + row },
          );
          if (nugget)
            kit.ball(d * x + 0.1, y + 0.1, -16.2 + 0.1 * vary(i), 0.2 * p.k + 0.08, 0xffc93a, {
              seg: 6,
              rows: 4,
              glow: 0.5,
            });
        }
      const w = min(p.room * 0.42, 1.25),
        h = tall(p, 2.9),
        x = d * (p.mid + p.room * 0.1);
      kit.box(x, deck + h * 0.46, -16.08, w * 1.7, h * 0.92, 0.1, 0x07080c);
      for (const s of [-1, 1])
        kit.beam([x + s * w, deck, -15.95], [x + s * w * 0.86, deck + h, -15.95], 0.22 * p.k + 0.08, wood, {
          finish: "planks",
        });
      kit.beam([x - w * 1.15, deck + h, -15.9], [x + w * 1.15, deck + h, -15.9], 0.26 * p.k + 0.08, wood, {
        finish: "planks",
      });
      kit.column(x, deck + h - 0.36, -15.75, 0.09, 0.2, 0xffd97a, { seg: 8, glow: 1 });
      kit.flare(x, deck + h - 0.36, -15.6, 1.1);
      for (const s of [-0.24, 0.24])
        kit.box(d * p.mid, deck + 0.05, -15.35 + s, p.room, 0.07, 0.06, 0x8d99a8, { finish: "steel" });
      for (const at of p.xs(p.many(0.5, 3), 0.15))
        kit.box(d * at, deck + 0.02, -15.35, 0.14, 0.05, 0.75, 0x5a3f28, { finish: "planks" });
      const c = 0.42 * p.k + 0.2;
      p.turning(
        "Sliding piece",
        [d * p.mid, deck + c * 0.95, -15.35],
        (k) => {
          k.plate(
            [
              [-c, c * 0.5],
              [c, c * 0.5],
              [c * 0.72, -c * 0.5],
              [-c * 0.72, -c * 0.5],
            ],
            0,
            0.62,
            0x5f6b7a,
            { finish: "rust" },
          );
          for (const s of [-1, 1])
            k.column(s * c * 0.45, -c * 0.6, 0.3, c * 0.26, 0.08, 0x2c3542, {
              ...flat,
              seg: 16,
              finish: "steel",
            });
          for (let i = 0; i < 7; i++)
            k.ball(
              (vary(i + 1) - 0.5) * c * 1.5,
              c * (0.55 + 0.22 * vary(i, 2)),
              0.25 * (vary(i, 3) - 0.5),
              c * 0.28,
              i % 3 ? 0xffc93a : 0xffe08a,
              { seg: 6, rows: 4, glow: 0.45 },
            );
        },
        null,
        (t) => [d * p.room * 0.26 * sin(t * 0.2), 0],
      );
    });
  },

  // Hailstones as big as footballs coming down through a tin roof.
  hail(kit, p) {
    both((d) => {
      const h = tall(p, 2.5),
        sheets = p.many(0.42, 4);
      for (const [i, x] of p.xs(sheets, 0.2).entries()) {
        kit.box(
          d * x,
          deck + h + 0.12 * sin(i * 2.1) * p.k,
          -16.1,
          (p.room / sheets) * 0.94,
          0.05,
          1.5,
          i % 2 ? 0x7d8a9a : 0x95a2b2,
          { finish: "steel", pitch: 0.42, roll: 0.12 * (vary(i + 1) - 0.5) },
        );
      }
      for (const x of [p.from + 0.15, p.mid, p.to - 0.15])
        kit.beam([d * x, deck, -16.4], [d * x, deck + h, -16.4], 0.13, 0x55637a, { finish: "steel" });
      for (let i = 0; i < 5 * p.k + 3; i++) {
        const r = (0.2 + 0.24 * vary(i + 2)) * (0.4 + 0.65 * p.k),
          x = d * mix(p.from + 0.35, p.to - 0.5 * p.k - 0.1, (i + 0.5) / (5 * p.k + 3)),
          y = mix(deck + h + r + 0.3, p.under - r - 0.1, vary(i, 3));
        kit.ball(x, y, -15.8, r, 0xf2f8ff, { seg: 8, rows: 6, finish: "crystal", glow: 0.55 });
        // A tail of light behind each, on the wire that holds it up.
        const tail = min(p.under - y, 1.4 * p.k + 0.3);
        kit.plate(
          [
            [-r * 0.7, 0],
            [r * 0.7, 0],
            [d * tail * 0.42, tail],
          ],
          -15.95,
          0.04,
          p.a,
          { x, y: y + r * 0.2, glow: 0.65 },
        );
      }
      for (const [i, x] of p.xs(p.many(0.4, 4), 0.15).entries()) {
        const r = 0.1 + 0.15 * vary(i + 7);
        kit.ball(d * x, deck + r * 0.8, -15.2 + 0.2 * vary(i), r, i % 3 ? 0xf2f8ff : p.a, {
          seg: 7,
          rows: 5,
          finish: "crystal",
          glow: 0.45,
        });
      }
    });
  },

  // Bolts from the screens to the floor, and coils that drew them.
  bigbolt(kit, p) {
    both((d) => {
      const n = p.many(2.1, 1);
      for (const [i, x] of p.xs(n, p.room / n / 2 + 0.2 * p.k).entries()) {
        const h = tall(p, 5.4) * (i % 2 ? 0.8 : 1),
          s = h / 2.05,
          y = i % 2 ? p.under - s : deck + s;
        kit.plate(bolt(0, 0, s * 1.08), -16.3, 0.12, p.a, { x: d * x, y, glow: 0.8 });
        kit.plate(bolt(0, 0, s * 0.94), -16.18, 0.1, p.b, { x: d * x, y, glow: 1 });
        kit.plate(bolt(0, 0, s * 0.55), -16.1, 0.06, 0xffffff, { x: d * x, y, glow: 1 });
        if (i % 2) kit.beam([d * x, deck, -16.7], [d * x, y, -16.5], 0.1, iron);
      }
      for (const [i, x] of p.xs(p.many(1.6, 1) + 1, 0.3).entries()) {
        const h = tall(p, 1.7 - 0.3 * (i % 2)),
          r = 0.17 * p.k + 0.07;
        kit.column(d * x, deck + 0.1, -15.4, r * 2, 0.2, 0x2c3542, { seg: 16, finish: "steel" });
        for (let m = 0; m < 9; m++)
          kit.column(
            d * x,
            deck + 0.24 + ((h - 0.4) * m) / 8,
            -15.4,
            r * (m % 2 ? 1 : 1.18),
            (h - 0.4) / 9,
            m % 2 ? 0x6a4a2a : 0xc9803a,
            { seg: 14, finish: "steel" },
          );
        kit.arc(d * x, deck + h, -15.4, r * 1.9, r * 1.05, 0xc3ccd6, {
          pitch: PI / 2,
          seg: 22,
          finish: "steel",
        });
        kit.ball(d * x, deck + h + r * 0.4, -15.4, r * 0.9, p.a, { glow: 0.95 });
      }
      for (const x of p.xs(p.many(1.5, 1), 0.72 * p.k + 0.1))
        cloud(kit, d * x, p.under - 0.45 * p.k - 0.15, -16.8, 0.72 * p.k + 0.25, 0x3a3560, { glow: 0.35 });
    });
  },

  // Palms, dunes and suns that turn in the heat.
  hotsun(kit, p) {
    both((d) => {
      const n = p.many(1.9, 1);
      for (const [i, x] of p.xs(n, 1.2 * p.k + 0.12).entries())
        palm(kit, d * x, -16.35, tall(p, 4.3 - 0.9 * (i % 2)) * 0.84, d * (i % 2 ? -0.1 : 0.12));
      for (const [i, x] of p.xs(n + 1, 0.8 * p.k + 0.05).entries()) {
        if (i % 2) continue;
        const r = 0.55 * p.k + 0.22,
          y = min(p.under - r * 1.5, deck + tall(p, 3.6));
        p.turning(
          "Turning piece",
          [d * x, y, -16.7],
          (k) => {
            k.plate(star(0, 0, r * 1.45, r * 1.02, 12), 0, 0.06, p.a, { glow: 0.8 });
            k.column(0, 0, 0.06, r, 0.08, p.b, { ...flat, seg: 28, glow: 0.8 });
          },
          (t) => d * 0.06 * t,
        );
        kit.beam([d * x, deck, -16.85], [d * x, y, -16.85], 0.08, 0xb87f3e);
      }
      for (const [i, x] of p.xs(p.many(1.5, 2), 0.5).entries())
        drift(
          kit,
          d * p.keep(x, (2 * p.k + 0.5) / 2),
          -15.4 - 0.3 * (i % 2),
          2 * p.k + 0.5,
          0.42 + 0.2 * (i % 2),
          i % 2 ? 0xd9ad68 : 0xe6bd78,
        );
      for (const [i, x] of p.xs(p.many(1.6, 1), 0.9 * p.k + 0.2).entries()) {
        // Prickly plants in the sand.
        const s = 0.42 * p.k + 0.2;
        kit.ball(d * x, deck + s + 0.2, -15, s * 0.42, 0x3f8a4a, { seg: 12, rows: 9, tall: 1.8, glow: 0.2 });
        kit.ball(d * x + (i % 2 ? 1 : -1) * s * 0.5, deck + s * 1.3 + 0.2, -15, s * 0.24, 0x4a9a55, {
          seg: 10,
          rows: 8,
          tall: 1.6,
          glow: 0.2,
        });
        kit.ball(d * x, deck + s * 1.8 + 0.2, -15, s * 0.1, 0xff5a7a, { glow: 0.8 });
      }
    });
  },

  // Standing stones cut with rings, spirals and hands.
  tablets(kit, p) {
    both((d) => {
      const n = p.many(1.35, 1);
      for (const [i, x] of p.xs(n, p.room / n / 2).entries()) {
        const h = tall(p, 4.9 - 1.3 * vary(i + 1)),
          w = (p.room / n) * 0.42;
        const slab = [
          [-w, 0],
          [w, 0],
          [w * 0.94, h * 0.86],
          [w * 0.62, h],
          [-w * 0.7, h * 0.97],
          [-w * 0.98, h * 0.8],
        ];
        kit.plate(slab, -16.2, 0.55, tone(0xb09a78, 0.82 + 0.3 * vary(i)), {
          x: d * x,
          y: deck - 0.03,
          roll: 0.07 * (vary(i, 2) - 0.5),
          finish: "stone",
          glow: 0.1,
        });
        const cut = 0x4a3d2c,
          z = -15.9;
        const y = deck + h * 0.66,
          r = w * 0.55;
        if (i % 3 === 0)
          for (const s of [1, 0.66, 0.32])
            kit.arc(d * x, y, z, r * s, 0.07 * p.k + 0.03, i ? cut : p.b, { seg: 28, glow: i ? 0 : 0.4 });
        else if (i % 3 === 1) {
          const curl = Array.from({ length: 34 }, (_, m) => [
            d * x + cos(m * 0.42) * r * (0.1 + (0.9 * m) / 33),
            y + sin(m * 0.42) * r * (0.1 + (0.9 * m) / 33),
            z,
          ]);
          for (let m = 1; m < curl.length; m++)
            kit.beam(curl[m - 1], curl[m], 0.07 * p.k + 0.03, p.b, { glow: 0.4 });
        } else
          sign(kit, p.id, { x: d * x, y, z: z - 0.05, r: r * 1.1, a: p.a, b: p.b, depth: 0.06, lit: 0.3 });
        for (let m = 0; m < 3; m++)
          kit.beam(
            [d * x - w * 0.6, deck + h * (0.16 + 0.09 * m), z],
            [d * x + w * 0.6, deck + h * (0.16 + 0.09 * m), z],
            0.06 * p.k + 0.02,
            cut,
          );
      }
      for (const [i, x] of p.xs(p.many(0.8, 2), 0.3).entries())
        kit.box(
          d * x,
          deck + 0.2,
          -15.2,
          0.46,
          0.4 + 0.12 * (i % 2),
          0.42,
          tone(0xb09a78, 0.8 + 0.2 * (i % 2)),
          { finish: "stone", yaw: 0.4 * vary(i + 2), roll: i % 3 === 2 ? 0.25 : 0 },
        );
      for (const [i, x] of spread(2.3, p.portal - 0.2, max(1, round(2 * p.k))).entries())
        brazier(kit, d * x, -15.9, 0.8 * (0.6 + 0.4 * p.k), 0.26 * p.k + 0.12, 0xff8a2a);
    });
  },

  // Columns, some down, a fallen needle of stone and the pyramids behind.
  pharaoh(kit, p) {
    both((d) => {
      const base = min(p.room * 0.72, 3.4),
        high = tall(p, 3.4),
        px = d * (p.to - base / 2 - 0.05),
        steps = 9;
      for (let i = 0; i < steps; i++) {
        const w = base * (1 - i / steps);
        kit.box(
          px,
          deck + (high * (i + 0.5)) / steps,
          -16.75,
          w,
          high / steps - 0.015,
          0.5 * (1 - i / steps) + 0.12,
          tone(i === steps - 1 ? 0xffd35a : 0xc9a05a, 0.9 + 0.12 * (i % 2)),
          { finish: "stone", glow: i === steps - 1 ? 0.6 : 0.12 },
        );
      }
      for (const [i, x] of p.xs(p.many(1.35, 2), 0.3).entries()) {
        const broken = i % 3 === 1,
          h = tall(p, broken ? 1.9 : 5),
          r = 0.23 * p.k + 0.07;
        kit.box(d * x, deck + r * 0.3, -16.05, r * 2.8, r * 0.6, r * 2.8, 0xb8924e, { finish: "stone" });
        for (let m = 0; m < (broken ? 3 : 7); m++) {
          const part = h / (broken ? 3 : 7);
          kit.column(
            d * x + (broken && m === 2 ? 0.06 : 0),
            deck + part * (m + 0.5),
            -16.05,
            r * (1 - 0.02 * m),
            part * 0.97,
            [0xd8b06a, 0xc99f58][m % 2],
            { seg: 16, finish: "stone", glow: 0.12, roll: broken && m === 2 ? 0.12 : 0 },
          );
        }
        if (broken) continue;
        kit.column(d * x, deck + h * 0.94, -16.05, r * 0.95, h * 0.12, p.b, {
          top: r * 1.75,
          seg: 18,
          glow: 0.35,
        });
        for (const y of [0.24, 0.62])
          kit.column(d * x, deck + h * y, -16.05, r * 1.05, h * 0.035, y < 0.5 ? p.b : 0x1fa7a0, {
            seg: 16,
            glow: 0.4,
          });
      }
      const long = min(p.room * 0.8, 3.2);
      const [ax, ay, bx, by] = [
        d * (p.from + 0.1),
        deck + 0.25,
        d * (p.from + 0.1 + long),
        deck + 0.45 + 0.4 * p.k,
      ];
      kit.beam([ax, ay, -15.35], [bx, by, -15.35], 0.42 * p.k + 0.12, 0xd8b06a, {
        finish: "stone",
        glow: 0.12,
      });
      kit.plate(
        [
          [0, -0.24],
          [0.45, 0],
          [0, 0.24],
        ].map(([u, v]) => [d * u * (0.4 + 0.7 * p.k), v * (0.4 + 0.7 * p.k)]),
        -15.35,
        0.36 * p.k + 0.1,
        0xffd35a,
        { x: bx, y: by, roll: Math.atan2(by - ay, long) * d, glow: 0.45 },
      );
      for (const [i, x] of p.xs(p.many(1.4, 2), 0.4).entries())
        drift(
          kit,
          d * p.keep(x, (1.4 * p.k + 0.4) / 2),
          -15.05,
          1.4 * p.k + 0.4,
          0.24 + 0.1 * (i % 2),
          0xe0b970,
        );
    });
  },

  // Walls of loudspeakers and a row of bars that rise and fall.
  loudhailer(kit, p) {
    both((d) => {
      const size = 0.85 * p.k + 0.32,
        n = max(1, floor((p.room - 0.1) / (size + 0.06)));
      for (const [i, x] of p.xs(n, size / 2 + 0.05).entries())
        speakers(
          kit,
          d * x,
          -16.3,
          size,
          max(1, floor(tall(p, 3.1 + 1.9 * (i % 2 ? 0.5 : 1)) / (size * 1.12))),
          i % 2 ? p.b : p.a,
        );
      const bars = p.many(0.27, 6);
      for (const [i, x] of p.xs(bars, 0.15).entries())
        p.turning(
          "Sliding piece",
          [d * x, deck - 0.55, -15.35],
          (k) => {
            for (let m = 0; m < 6; m++)
              k.box(0, 0.08 + m * 0.19, 0, 0.19, 0.15, 0.12, m > 4 ? 0xffffff : m > 2 ? p.b : p.a, {
                glow: 0.95,
              });
          },
          null,
          (t) => [0, 0.5 * (0.5 + 0.5 * sin(t * (0.9 + 0.35 * vary(i + 2)) + i * 1.9)) * (0.6 + 0.4 * p.k)],
        );
      kit.box(d * p.mid, deck - 0.1, -15.2, p.room, 0.3, 0.12, black);
      const s = min(0.95, (p.portal - 1.9) * 0.42);
      sign(kit, p.id, {
        x: d * mix(1.95, p.portal, 0.5),
        y: deck + 1.7,
        z: -16.42,
        r: s,
        a: p.a,
        b: p.b,
        depth: 0.08,
        flip: d < 0,
      });
    });
  },

  // Pylons with their cables down, and bulbs with only a few still lit.
  powercut(kit, p) {
    both((d) => {
      const n = p.many(2.6, 1),
        xs = p.xs(n, p.room / n / 2);
      const heads = [];
      for (const [i, x] of xs.entries()) {
        const h = tall(p, 5.1 - 0.6 * i),
          w = min(p.room / n / 2, 0.8) * 0.9,
          z = -16.45;
        const leg = (s, t) => [d * x + s * mix(w, 0.09, min(1, t * 1.25)), deck + h * t, z];
        for (const s of [-1, 1])
          for (let m = 0; m < 6; m++) {
            kit.beam(leg(s, m / 6), leg(s, (m + 1) / 6), 0.07, 0x8d99a8, { finish: "steel" });
            kit.beam(leg(s, m / 6), leg(-s, (m + 1) / 6), 0.04, 0x8d99a8, { finish: "steel" });
          }
        for (const [t, by] of [
          [0.76, 1.15],
          [0.92, 0.8],
        ]) {
          kit.beam([d * x - w * by, deck + h * t, z], [d * x + w * by, deck + h * t, z], 0.07, 0x8d99a8, {
            finish: "steel",
          });
          for (const s of [-1, 1]) {
            kit.column(d * x + s * w * by, deck + h * t - 0.16, z, 0.05, 0.26, 0x9fd0c8, {
              seg: 8,
              glow: 0.4,
            });
            heads.push([d * x + s * w * by, deck + h * t - 0.3, z]);
          }
        }
      }
      // One cable has come down and lies sparking on the floor.
      const [cx, cy, cz] = heads[0],
        down = Array.from({ length: 12 }, (_, i) => {
          const t = i / 11;
          return [cx + 0.7 * p.k * d * t * t, mix(cy, deck + 0.08, t ** 1.6), mix(cz, -15.25, t)];
        });
      for (let i = 1; i < down.length; i++) kit.beam(down[i - 1], down[i], 0.045, 0x141a22);
      spark(kit, down.at(-1)[0], deck + 0.25, -15.15, 0.36 * p.k + 0.14, p.a, 7);
      spark(kit, down.at(-1)[0], deck + 0.25, -15.08, 0.18 * p.k + 0.08, 0xffffff, 7);
      for (const [i, x] of p.xs(p.many(0.85, 2), 0.35).entries()) {
        const on = i % 3 === 1,
          r = 0.24 * p.k + 0.1,
          y = p.under - 0.6 - 0.9 * vary(i + 3) * p.k;
        kit.beam([d * x, p.under + 0.1, -15.9], [d * x, y + r * 1.7, -15.9], 0.03, 0x141a22);
        kit.column(d * x, y + r * 1.35, -15.9, r * 0.45, r * 0.7, 0x8d99a8, { seg: 12, finish: "steel" });
        kit.ball(d * x, y, -15.9, r, on ? 0xffe08a : 0x46525c, {
          seg: 16,
          rows: 12,
          tall: 1.2,
          glow: on ? 1 : 0.15,
        });
        if (on) kit.flare(d * x, y, -15.5, 1.4 * p.k + 0.3);
      }
      const gx = d * mix(1.95, p.portal, 0.55);
      kit.box(gx, deck + 0.5, -15.95, min(1.5, p.portal - 2.1), 1, 0.7, 0x4a5a3c, { finish: "steel" });
      p.turning(
        "Turning piece",
        [gx, deck + 0.55, -15.55],
        (k) => {
          for (let m = 0; m < 5; m++) k.box(0, 0.16, 0, 0.12, 0.3, 0.03, 0xc3ccd6);
          gear(k, 0.36, 10, 0x55637a, 0, 0.05);
        },
        (t) => 0.4 * t,
      );
    });
  },

  // Curtains of beads in the two colours, and a crown on a stand.
  beads(kit, p) {
    const paint = [p.a, p.b, 0xe0532c, bone, 0xf2b53a];
    both((d) => {
      const strands = p.many(0.3, 6),
        r = 0.075 * p.k + 0.045;
      kit.box(d * p.mid, p.under + 0.02, -16.3, p.room, 0.14, 0.3, gold, { glow: 0.35 });
      for (const [i, x] of p.xs(strands, 0.14).entries()) {
        const s = i / (strands - 1),
          long = (p.under - deck) * (0.36 + 0.4 * Math.abs(2 * s - 1) ** 1.4);
        const count = floor(long / (r * 2.15));
        for (let n = 0; n < count; n++)
          // The colours run in points across the curtain.
          kit.ball(
            d * x,
            p.under - 0.1 - r - n * r * 2.15,
            -16.3,
            r,
            paint[floor((n + Math.abs(i - (strands - 1) / 2) * 1.6) / 3) % 5],
            { seg: 7, rows: 5, glow: 0.55 },
          );
        kit.column(d * x, p.under - 0.1 - count * r * 2.15 - r * 1.6, -16.3, 0.01, r * 3.4, gold, {
          top: r,
          seg: 7,
          glow: 0.45,
        });
      }
      const s = min(p.room * 0.24, 0.95),
        y = deck + 0.75 * (0.5 + 0.5 * p.k);
      kit.column(d * p.mid, deck + (y - deck) / 2, -15.75, s * 0.8, y - deck, tone(p.a, 0.7), {
        seg: 22,
        glow: 0.2,
      });
      kit.column(d * p.mid, y, -15.75, s * 0.92, 0.1, gold, { seg: 22, glow: 0.4 });
      sign(kit, p.id, { x: d * p.mid, y: y + s * 1.02, z: -15.8, r: s, a: p.a, b: p.b, depth: 0.2 });
      for (const [i, x] of [p.from + 0.32, p.to - 0.32].entries())
        if (p.k > 0.5) drum(kit, d * x, deck + 0.6, -15.4, 0.27, 1.1, paint[i], gold, { upright: true });
    });
  },

  // Wings spread on both sides, feather over feather.
  falcon(kit, p) {
    both((d) => {
      const h = p.under - deck,
        hx = p.from + 0.15,
        hy = deck + h * 0.42;
      for (const [row, [count, far, colour, z]] of [
        [p.k > 0.6 ? 11 : 7, 1, 0x6b4526, -16.6],
        [p.k > 0.6 ? 9 : 6, 0.74, p.a, -16.38],
        [p.k > 0.6 ? 7 : 4, 0.48, bone, -16.16],
      ].entries())
        for (let i = 0; i < count; i++) {
          const a = mix(-0.62, 1.32, i / (count - 1)),
            most = min(
              (p.to - hx) / max(0.05, cos(a)),
              a > 0 ? (p.under - hy - 0.05) / max(0.05, sin(a)) : (hy - deck - 0.05) / max(0.05, sin(-a)),
            ),
            long = min(most, h * 0.95) * far,
            w = (h * 0.075 + 0.05) * (1 - 0.12 * row);
          kit.plate(
            [
              [0.2 * long, -w * 0.45],
              [long * 0.86, -w],
              [long, 0],
              [long * 0.86, w * 0.75],
              [0.2 * long, w * 0.45],
            ].map(([u, v]) => [d * u, v]),
            z + 0.012 * i,
            0.05,
            tone(colour, 0.88 + 0.24 * (i % 2)),
            { x: d * hx, y: hy, roll: d * a, glow: 0.4 },
          );
        }
      kit.ball(d * hx, hy, -16.05, 0.32 * p.k + 0.12, p.a, { seg: 14, rows: 10, tall: 1.5, glow: 0.3 });
      kit.beam([d * hx, deck, -16.7], [d * hx, hy, -16.7], 0.16, gold);
      for (const [i, x] of p.xs(p.many(1.5, 2), 0.5).entries())
        drift(
          kit,
          d * p.keep(x, (1.9 * p.k + 0.5) / 2),
          -15.3 - 0.3 * (i % 2),
          1.9 * p.k + 0.5,
          0.36 + 0.16 * (i % 2),
          i % 2 ? 0xc9985a : 0xdcb070,
        );
    });
  },

  // Towers that lean the wrong way, and spirals that never stop.
  vertigo(kit, p) {
    both((d) => {
      const n = p.many(1.5, 1);
      for (const [i, x] of p.xs(n, p.room / n / 2).entries()) {
        const h = tall(p, 5.1 - 1.3 * vary(i + 2)) * 0.96,
          w = min((p.room / n) * 0.5, 0.95),
          lean = (i % 2 ? 1 : -1) * 0.13,
          at = d * x;
        kit.at(at, deck, -16.45, 0, (k) => {
          const parts = 7;
          for (let m = 0; m < parts; m++) {
            const t = (m + 0.5) / parts;
            // Each floor is turned a little on the one below.
            k.box(
              Math.sin(lean) * h * t,
              h * t,
              0,
              w * (1 - 0.35 * t),
              (h / parts) * 0.97,
              0.5 * (1 - 0.3 * t),
              m % 2 ? 0x2a2450 : 0x3a3270,
              { roll: -lean, yaw: 0.16 * m, finish: "windows" },
            );
            k.box(
              Math.sin(lean) * h * (t + 0.5 / parts),
              h * (t + 0.5 / parts),
              0,
              w * (1 - 0.35 * t) + 0.04,
              0.04,
              0.54 * (1 - 0.3 * t),
              i % 2 ? p.a : p.b,
              { roll: -lean, yaw: 0.16 * m, glow: 0.9 },
            );
          }
        });
      }
      const r = min(p.room * 0.24, 0.95),
        list = p.k > 0.6 ? [p.from + r + 0.1, p.to - r - 0.1] : [p.mid];
      for (const [i, x] of list.entries()) {
        const y = i ? min(p.under - r - 0.05, deck + tall(p, 3.7)) : deck + r + 0.25;
        kit.beam([d * x, deck, -16], [d * x, y, -16], 0.09, gold);
        p.turning(
          "Turning piece",
          [d * x, y, -15.75],
          (k) => {
            k.column(0, 0, 0, r, 0.06, 0x120e28, { ...flat, seg: 34 });
            for (const [m, colour] of [p.a, p.b, 0xffffff].entries())
              k.plate(
                stroke(
                  Array.from({ length: 40 }, (_, q) => {
                    const a = (m * 2 * PI) / 3 + (q / 39) * 3.4 * PI,
                      s = r * 0.96 * (q / 39);
                    return [cos(a) * s, sin(a) * s];
                  }),
                  r * 0.03,
                  r * 0.17,
                ),
                0.06,
                0.05,
                colour,
                { glow: 0.85 },
              );
          },
          (t) => (i ? -1 : 1) * d * 0.25 * t,
        );
      }
    });
  },

  // Gold domes and pointed arches with lamps burning in them.
  domes(kit, p) {
    both((d) => {
      const n = p.many(1.6, 1),
        w = p.room / n;
      for (const [i, x] of p.xs(n, w / 2).entries()) {
        const h = tall(p, 5.3) * (i % 2 ? 0.72 : 1),
          r = w * 0.36,
          body = h - r * 2.35;
        kit.box(d * x, deck + body / 2, -16.35, w * 0.86, body, 0.7, 0xd9b366, {
          finish: "stone",
          glow: 0.15,
        });
        kit.box(d * x, deck + body, -16.35, w * 0.94, 0.12, 0.82, p.a, { glow: 0.3 });
        kit.column(d * x, deck + body + 0.14, -16.35, r * 0.9, 0.26, 0xd9b366, { seg: 20, glow: 0.2 });
        dome(kit, d * x, deck + body + 0.2, -16.35, r, 0xe8b640, { glow: 0.38 });
        // The doorway: a pointed arch with a warm light inside.
        const a = w * 0.25,
          ah = min(body * 0.8, a * 4.2);
        const arch = (by) => [
          [-a * by, 0],
          [a * by, 0],
          [a * by, ah * 0.58],
          [a * by * 0.72, ah * 0.8],
          [0, ah * (0.94 + 0.08 * by)],
          [-a * by * 0.72, ah * 0.8],
          [-a * by, ah * 0.58],
        ];
        kit.plate(arch(1.2), -15.98, 0.08, p.a, { x: d * x, y: deck, glow: 0.35 });
        kit.plate(arch(1), -15.92, 0.06, 0x3a2412, { x: d * x, y: deck });
        kit.plate(arch(0.86), -15.87, 0.04, p.b, { x: d * x, y: deck, glow: 0.7 });
        lantern(kit, d * x, deck + ah * 0.55, -15.7, 0.13 * p.k + 0.06, 0xffd97a, gold, deck + ah * 0.9);
      }
      for (const x of [p.from + 0.02, p.to - 0.05]) {
        const h = tall(p, 5.6),
          r = 0.14 * p.k + 0.05;
        kit.column(d * x, deck + h * 0.42, -15.85, r, h * 0.84, 0xe6c680, {
          top: r * 0.8,
          seg: 14,
          glow: 0.2,
        });
        for (const y of [0.3, 0.6, 0.82])
          kit.column(d * x, deck + h * y, -15.85, r * 1.45, 0.09, gold, { seg: 14, glow: 0.4 });
        kit.ball(d * x, deck + h * 0.88, -15.85, r * 1.15, 0xe8b640, { seg: 14, rows: 8, glow: 0.4 });
        kit.column(d * x, deck + h * 0.95, -15.85, 0.03, h * 0.08, gold, { top: 0.005, seg: 6, glow: 0.4 });
      }
    });
  },
};

// A long upright banner on a pole.
function flagpole(kit, x, z, high, colour, k) {
  kit.beam([x, deck, z], [x, deck + high, z], 0.05, 0x5a2a18, { seg: 8 });
  kit.box(x + 0.17 * k + 0.08, deck + high * 0.68, z, 0.34 * k + 0.1, high * 0.58, 0.03, colour, {
    finish: "cloth",
    glow: 0.35,
  });
}
// A small oil lamp on a post.
function lamp(kit, x, z, r, colour) {
  kit.beam([x, deck, z], [x, deck + 0.7, z], 0.1, gold, { seg: 10, glow: 0.25 });
  kit.column(x, deck + 0.8, z, r * 0.5, r * 0.8, gold, { top: r, seg: 16, glow: 0.35 });
  fire(kit, x, z + 0.04, r * 0.9, colour, 0xffe08a, deck + 0.85);
}
