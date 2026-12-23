// Ready-made stages that put the equipment to uses it was never meant for. Each
// is only a list of pieces worked out from the size of the building, so any of
// them can be opened in the Arena Workshop, pulled apart and changed. They keep
// the same rules as anybody else's: every screen and hanging light is on a frame.
import {
  between,
  clearOf,
  deck,
  flatOn,
  front,
  inTheWay,
  openRoof,
  piercedBy,
  plus,
  standing,
  support,
  turned,
} from "./stage-build.mjs";

const { PI, sin, cos, max, min, abs, round } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const both = (draw) => [-1, 1].forEach(draw);
// The same scatter every time.
function dice(seed) {
  let s = seed;
  return (low = 0, high = 1) => {
    s = (s * 16807) % 2147483647;
    return mix(low, high, (s - 1) / 2147483646);
  };
}
// The clear space at each side of the stage. A narrow stage has none beside the
// screen, so there the space is in front of the wall below it.
function wings({ portal, screen, wide, high }) {
  const beside = max(portal, screen) + 0.2;
  const slim = wide + 0.7 - beside < 1.9;
  const from = slim ? 2.1 : beside,
    to = wide + 0.7,
    top = slim ? 3.85 : high - 0.15;
  return {
    from,
    to,
    mid: (from + to) / 2,
    room: to - from,
    top,
    tall: top - deck,
    slim,
    z: slim ? -15.5 : -16.1,
  };
}
// Low lights across the front, where every one of these has some.
function footlights(list, place, look = "fan") {
  const { from, to } = { from: 2.6, to: place.wide - 0.4 };
  const count = max(1, round((to - from) / 1.9));
  both((d) => {
    for (let i = 0; i <= count; i++)
      list.push({
        kind: "mover",
        at: [d * mix(from, to, i / count), deck, front - 0.35],
        hang: false,
        size: 0.9,
        pan: d * 62,
        tilt: 24,
        look,
      });
  });
}

export const ideas = {
  // Two giant robots guard the door, put together out of screens and speakers.
  robots(place) {
    const list = [];
    const { mid, room, tall, z } = wings(place);
    const u = min(room / 3.7, tall / 9.1, (place.top + 0.35 - deck) / 9.1);
    both((d) => {
      const at = (x, y, out = 0) => [d * mid + x * u, deck + y * u, z + out * u];
      const bar = (a, b, o) =>
        list.push(between(at(...a), at(...b), { kind: "truss", thick: 0.42 * u, ...o }));
      const add = (kind, where, o) => list.push({ kind, at: at(...where), ...o });
      for (const s of [-1, 1]) {
        add("deck", [s * 0.86, 0.22, 0.2], { w: 1.15 * u, h: 0.44 * u, d: 1.6 * u });
        bar([s * 0.86, 0.44, 0], [s * 0.8, 1.9, 0.08]);
        add("orb", [s * 0.8, 2, 0.1], { r: 0.3 * u });
        bar([s * 0.8, 1.9, 0.08], [s * 0.62, 3.65, 0]);
        // Shoulders: speakers on their sides.
        add("speaker-wide", [s * 1.45, 6.7, 0], { size: 0.72 * u, turn: [0, 0, s * 12] });
      }
      add("sheet", [0, 3.8, 0], { w: 1.9 * u, h: 0.5 * u, d: 0.7 * u, finish: "steel" });
      // The chest is a screen on a frame that runs up the middle.
      bar([0, 3.6, -0.1], [0, 7.2, -0.1], { thick: 0.5 * u });
      for (const y of [4.45, 6.35]) bar([-1.6, y, -0.1], [1.6, y, -0.1], { thick: 0.36 * u });
      add("screen", [0, 5.35, 0.15 + 0.19 / u], { w: 2.1 * u, h: 2.5 * u });
      // The head, with lamps for eyes and a lit grin.
      add("sheet", [0, 7.65, 0.02], {
        w: 1.6 * u,
        h: 1.2 * u,
        d: 0.9 * u,
        finish: "steel",
        colour: 0x4b586b,
      });
      for (const s of [-1, 1]) {
        add("orb", [s * 0.36, 7.85, 0.46], { r: 0.2 * u });
        add("spike", [s * 0.95, 7.75, 0], {
          r: 0.18 * u,
          long: 0.4 * u,
          turn: s > 0 ? undefined : [0, 0, 180],
        });
      }
      add("tube", [0, 7.3, 0.5], { long: 0.9 * u, thick: 0.12 * u });
      add("spike", [0.3, 8.5, 0], { long: 0.7 * u, r: 0.05 * u, turn: [0, 0, 90] });
      add("orb", [0.3, 8.9, 0], { r: 0.1 * u });
      // The arm by the door hangs down, and the outside one holds up a lamp.
      bar([-d * 1.62, 6.4, 0.05], [-d * 1.72, 5.1, 0.25], { thick: 0.34 * u });
      bar([-d * 1.72, 5.1, 0.25], [-d * 1.5, 3.9, 0.95], { thick: 0.3 * u });
      add("block", [-d * 1.5, 3.8, 1], { w: 0.5 * u, turn: [20, 30, 10] });
      bar([d * 1.62, 6.4, 0.05], [d * 1.8, 5.2, 0.3], { thick: 0.34 * u });
      bar([d * 1.8, 5.2, 0.3], [d * 1.62, 6.3, 1.25], { thick: 0.3 * u });
      add("spot", [d * 1.6, 6.42, 1.32], {
        hang: false,
        size: max(0.5, 1.15 * u),
        pan: d * 40,
        tilt: 38,
        look: "cross",
      });
    });
    footlights(list, place);
    return list;
  },

  // A spider made of lighting frame stands over the doorway, watching. Under a
  // low ceiling there are two smaller ones, one each side of the door.
  spider(place) {
    const list = [];
    const { top, high, wide, portal, screen } = place;
    const over = high - top;
    // `legs` are where each knee, ankle and foot goes on the side `d`.
    const spider = ([x, y, z], big, thick, legs) => {
      const put = (piece) => list.push(piece);
      const at = (a, b, c) => [x + a * big, y + b * big, z + c * big];
      put({
        kind: "sheet",
        at: at(0, 0, 0),
        w: big * 2.6,
        h: big,
        d: big * 1.1,
        finish: "rust",
        colour: 0x2b2f38,
      });
      put({
        kind: "sheet",
        at: at(0, 0.12, -1.2),
        w: big * 3.3,
        h: big * 1.3,
        d: big * 1.4,
        finish: "rust",
        colour: 0x23272f,
      });
      // A frame through the middle carries it all.
      put(between(at(-1.7, -0.1, -0.1), at(1.7, -0.1, -0.1), { kind: "truss", thick: big * 0.4 }));
      for (const [i, v] of [-0.95, -0.55, -0.18, 0.18, 0.55, 0.95].entries())
        put({ kind: "orb", at: at(v, 0.16 - 0.1 * abs(v), 0.6), r: max(0.08, big * (i % 5 ? 0.18 : 0.12)) });
      both((d) => {
        put(
          between(at(d * 0.3, -0.35, 0.5), at(d * 0.5, -0.52, 0.9), {
            kind: "spike",
            r: big * 0.12,
            finish: "steel",
          }),
        );
        legs(d).forEach(({ hip, knee, ankle, foot, look = "wave" }, i) => {
          const size = thick * [1, 0.9, 0.85, 0.8][i];
          put(between(at(d * 1.35, -0.05, hip), knee, { kind: "truss", thick: size }));
          put(between(knee, ankle, { kind: "truss", thick: size * 0.9 }));
          put(standing(between(ankle, foot, { kind: "truss", thick: size * 0.72 })));
          for (const joint of [knee, ankle]) put({ kind: "orb", at: joint, r: size * 0.62 });
          // A lamp hangs from every knee.
          put({
            kind: "mover",
            at: plus(knee, [0, -size * 0.6, 0]),
            size: big > 0.6 ? 1 : 0.7,
            pan: d * (24 + 14 * i),
            tilt: 30,
            look,
          });
        });
      });
    };
    if (over > 1.2) {
      const inner = max(portal, screen) + 0.25,
        reach = wide + 0.6;
      const big = min(1, over * 0.46);
      spider([0, top + big * 0.62 + 0.1, -16.95], big, 0.42, (d) =>
        [
          { hip: 0.35, knee: 0.22, foot: 0.9, z: -14.98 },
          { hip: 0.1, knee: 0.44, foot: 0.68, z: -15.6 },
          { hip: -0.4, knee: 0.6, foot: 0.41, z: -17.6 },
          { hip: -0.8, knee: 0.76, foot: 0.92, z: -18.8 },
        ].map((leg, i) => ({
          hip: leg.hip,
          knee: [d * mix(inner, reach, leg.knee), high - 0.42 - 0.12 * i, mix(-16.9, leg.z, 0.45)],
          ankle: [d * mix(inner, reach, leg.foot * 1.05), mix(deck, high, 0.36), mix(-16.9, leg.z, 0.9)],
          foot: [d * mix(inner + 0.2, wide - 0.1, leg.foot), deck + 0.1, leg.z],
        })),
      );
    } else {
      const { mid, room, z } = { ...wings({ ...place, wide: place.wide }), z: -15.75 };
      const half = min(room / 2 - 0.1, wide - 0.12 - mid);
      both((side) =>
        spider([side * mid, 2.15, z], min(0.5, half * 0.3), 0.18, (d) =>
          [
            { hip: 0.35, knee: 0.62, foot: 1, z: 0.75 },
            { hip: 0, knee: 0.8, foot: 0.86, z: 0.2 },
            { hip: -0.4, knee: 0.7, foot: 0.96, z: -0.6 },
          ].map((leg, i) => ({
            hip: leg.hip,
            knee: [side * mid + d * half * leg.knee, 3.5 - 0.14 * i, z + leg.z * 0.7],
            ankle: [side * mid + d * half * (leg.foot - 0.04), 1.5, z + leg.z],
            foot: [side * mid + d * half * (leg.foot - 0.12), deck + 0.1, z + leg.z * 1.05],
          })),
        ),
      );
    }
    footlights(list, place, "cross");
    return list;
  },

  // Small screens fly outwards in spirals from the hub of a great wheel, which
  // goes slowly round.
  whirl(place) {
    const list = [];
    const { mid, room, tall, z, slim } = wings(place);
    const r = min(room / 2 - 0.16, tall / 2 - 0.1, 3),
      y = slim ? deck + 0.1 + r : min(deck + tall - r - 0.3, max(deck + r + 0.6, place.top - r));
    const thin = max(0.16, min(0.26, r * 0.1));
    both((d) => {
      const at = [d * mid, y, z];
      // The post it turns on.
      list.push(
        between([at[0], deck, z - 0.95], [at[0], y + 0.3, z - 0.95], {
          kind: "truss",
          thick: min(0.44, r * 0.2),
        }),
      );
      list.push(between([at[0], y, z - 0.95], [at[0], y, z - 0.25], { kind: "truss", thick: thin }));
      const wheel = { about: at, spin: d * 0.8 };
      const put = (piece) => list.push({ ...piece, ...wheel });
      put({ kind: "hoop", at: plus(at, [0, 0, -0.3]), r: r - thin / 2, thick: thin });
      put({ kind: "ring", at: plus(at, [0, 0, -0.1]), r: r - thin / 2, thick: 0.06 });
      const arms = r > 1.6 ? 4 : 3,
        steps = r > 1.6 ? 6 : 3;
      const spiral = (arm, share) => {
        const a = d * ((arm * 2 * PI) / arms + share * 1.9);
        return [cos(a) * r * 0.93 * share, sin(a) * r * 0.93 * share, a];
      };
      for (let arm = 0; arm < arms; arm++)
        for (let i = 0; i < steps; i++) {
          const [ax, ay] = spiral(arm, i / steps),
            [bx, by, a] = spiral(arm, (i + 1) / steps);
          const share = (i + 1) / steps;
          put(
            between(plus(at, [ax, ay, -0.3]), plus(at, [bx, by, -0.3]), { kind: "truss", thick: thin * 0.8 }),
          );
          const side = mix(0.42, 0.95, share) * min(1, r / 2.5),
            [x, sy] = spiral(arm, share * 0.93);
          put({
            kind: "screen",
            at: plus(at, [x, sy, 0.52 - 0.32 * share]),
            w: side,
            h: side,
            turn: [cos(a) * 20, -sin(a) * 20, (a * 180) / PI + 20],
          });
        }
      put({ kind: "orb", at: plus(at, [0, 0, 0.05]), r: min(0.42, r * 0.16) });
    });
    footlights(list, place);
    return list;
  },

  // The big screen has burst, and pieces of it hang in the air all round, each
  // on an arm of its own from the frame behind.
  shatter(place) {
    const list = [];
    const { portal, screen, wide, high, top } = place;
    const roll = dice(4177);
    const { slim } = wings(place);
    const half = max(portal, screen) + 0.15;
    const back = -17.45,
      out = slim ? half + 0.35 : wide + 0.25,
      over = high - top > 1;
    const bar = (a, b, thick) => list.push(between([...a, back], [...b, back], { kind: "truss", thick }));
    const levels = slim ? 0 : max(3, round((high - deck) / 2.1));
    both((d) => {
      for (const x of slim ? [out] : [half + 0.35, out]) bar([d * x, deck], [d * x, high - 0.1], 0.32);
      for (let i = 1; i <= levels; i++) {
        const y = mix(deck, high - 0.3, i / levels);
        bar([d * (half + 0.35), y], [d * out, y], 0.26);
      }
    });
    if (over) bar([-half - 0.35, high - 0.3], [half + 0.35, high - 0.3], 0.32);
    const frame = [...list];
    const taken = [];
    let tries = 0;
    while (taken.length < (slim ? 14 : 46) && tries++ < 1400) {
      const x = roll(-wide - 0.3, wide + 0.3),
        y = roll(deck + 0.45, high - 0.4);
      if (abs(x) < half + 0.3 && y < top + 0.4) continue;
      // Bigger and straighter by the screen, smaller and wilder further out.
      const away = min(1, max(abs(x) - half, y - top, 0) / (slim ? 1.4 : 3.8));
      const side = max(0.34, mix(1.3, 0.45, away) * roll(0.8, 1.15));
      if (taken.some((t) => Math.hypot(t.x - x, t.y - y) < (t.side + side) * 0.56)) continue;
      const wild = 12 + 46 * away;
      const piece = {
        kind: "screen",
        at: [x, y, back + mix(0.35, 1.7, away * roll(0.35, 1))],
        w: side,
        h: side * roll(0.7, 1),
        turn: [roll(-wild, wild), roll(-wild, wild), roll(-2 * wild, 2 * wild)],
      };
      if (inTheWay(piece, place) || piercedBy(piece, frame) >= 0) continue;
      if (support([...frame, piece], place).loose.length) continue;
      taken.push({ x, y, side });
      list.push(piece);
    }
    footlights(list, place, "cross");
    return list;
  },

  // The lighting rig has come down. Everything still works.
  wreck(place) {
    const list = [];
    const { high, portal, screen, top } = place;
    const { from, to, slim, top: limit } = wings(place);
    const roll = dice(90210);
    both((d) => {
      const p = (x, y, z) => [d * mix(from + 0.1, to - 0.25, x), mix(deck + 0.15, limit - 0.2, y), z];
      const lean = d > 0 ? 0 : 0.12;
      const bars = [
        [p(0.05, 0.02, -15.3), p(0.62, 0.95 - lean, -17.2)],
        [p(0.95, 0.02, -15.5), p(0.22, 0.72 + lean, -16.9)],
        [p(0.5, 0.02, -17.6), p(0.92, 0.95, -17.4)],
        [p(0.02, 0.4 + lean, -17), p(0.97, 0.56 - lean, -16.2)],
      ];
      const frames = [];
      for (const [i, [a, b]] of bars.entries()) {
        const bar = between(a, b, { kind: "truss", thick: slim ? 0.24 : [0.44, 0.4, 0.36, 0.34][i] });
        frames[i] = i < 3 ? standing(bar, deck + 0.03) : bar;
        // The bar goes up a little when it is set down, and what is on it too.
        const lift = frames[i].at[1] - bar.at[1];
        for (const end of [a, b]) end[1] += lift;
        list.push(frames[i]);
        const count = slim ? 1 : 3;
        for (let k = 1; k <= count; k++) {
          const at = a.map((v, j) => mix(v, b[j], k / (count + 0.7)));
          list.push({
            kind: ["can", "mover", "barn", "beam"][(i + k) % 4],
            at: plus(at, [0, slim ? -0.12 : -0.24, 0.06]),
            turn: [roll(-40, 40), roll(-25, 25), roll(-35, 35)],
            pan: roll(-50, 50),
            tilt: roll(20, 70),
            look: ["still", "wave", "nod"][k % 3],
          });
        }
      }
      // Screens that have slipped round on the bars they are fixed to.
      const w = min(2.5, (to - from) * 0.5);
      const roof = place.grid === null ? openRoof(place).legs : [];
      const slipped = (k, share, size, spin) => {
        const [a, b] = bars[k];
        const at = a.map((v, j) => mix(v, b[j], share));
        const flat = flatOn({ kind: "screen", ...size }, frames[k], at, { facing: [d * -0.2, 0, 1], spin });
        const screen = clearOf(flat, [...list, ...roof]);
        if (screen && !inTheWay(screen, place)) list.push(screen);
      };
      slipped(1, slim ? 0.3 : 0.24, { w: w * 0.9, h: w * 0.9 }, d * 41);
      slipped(0, 0.62, { w, h: w * 0.62 }, d * 23);
      if (!slim) slipped(1, 0.93, { w: w * 0.8, h: w * 0.5 }, d * -31);
      // Speakers, barriers and sheets of rusty steel in a heap at the bottom.
      const heap = slim ? 3 : 7;
      for (let k = 0; k < heap; k++) {
        const kind = [
          "speaker-wide",
          "sheet",
          "speaker-top",
          "barrier",
          "speaker-tall",
          "sheet",
          "speaker-top",
        ][k];
        const piece = {
          kind,
          at: p((k + 0.5) / heap, 0, roll(-15.9, -15.4)),
          size: slim ? 0.6 : 0.8,
          ...(kind === "sheet" ? { w: slim ? 0.8 : 1.3, h: 0.8, d: 0.06, finish: "rust" } : {}),
          turn: [roll(-60, 60), roll(-22, 22), roll(-70, 70)],
        };
        list.push(standing(piece));
      }
    });
    // The bar across the top hangs by one end.
    if (high - top > 0.9) {
      const half = max(portal, screen) + 0.3;
      const ends = [
        [-half, high - 0.3, -16.9],
        [half, top + 0.75, -16.75],
      ];
      list.push(between(...ends, { kind: "truss", thick: 0.4 }));
      for (let k = 1; k < 6; k++)
        list.push({
          kind: k % 2 ? "bank" : "mover",
          at: plus(
            ends[0].map((v, i) => mix(v, ends[1][i], k / 6)),
            [0, -0.1, 0.25],
          ),
          size: 0.7,
          pan: roll(-30, 30),
          tilt: 60,
          look: "still",
        });
    }
    footlights(list, place, "wave");
    return list;
  },

  // A great serpent of lighting frame, coiled round the whole stage, with its
  // head reared out over the fans.
  serpent(place) {
    const list = [];
    const { portal, screen, wide, high } = place;
    const { slim } = wings(place);
    const half = max(portal, screen) + 0.55,
      out = wide + 0.2,
      side = (share) => mix(half, out, share);
    const back = -17.45,
      arch = high - (slim ? 0.46 : 0.76);
    // From the tail on the left, up, across the top, and down to the head.
    const spine = slim
      ? [
          [-out + 0.2, deck + 0.17, -15.2],
          [-out, 1.9, -16.2],
          [-half, high * 0.6, back],
          [-half * 0.75, arch, back],
          [0, arch, back - 0.35],
          [half * 0.75, arch, back],
          [half, high * 0.66, -16.9],
          [out - 0.4, 3.9, -15.3],
          [half * 0.86, 3.3, -13.9],
        ]
      : [
          [-half + 0.3, deck + 0.17, -15.05],
          [-side(0.75), deck + 0.3, -15.05],
          [-out, 1.5, -16.2],
          [-side(0.4), 2.7, -17.5],
          [-side(0), 3.9, -16.6],
          [-side(0.55), 5, -15.8],
          [-out, 6.3, -16.9],
          [-side(0.45), arch - 0.3, back],
          [-half * 0.5, arch, back],
          [half * 0.2, arch, back],
          [half * 0.8, arch, back],
          [side(0.6), arch - 0.3, -17],
          [out - 0.1, high * 0.68, -16.4],
          [side(0.75), 5.6, -15.3],
          [side(0.35), 4.3, -13.6],
        ];
    // A smooth curve through those places.
    const at = (t) => {
      const i = min(spine.length - 2, Math.floor(t)),
        u = t - i;
      const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => spine[max(0, min(spine.length - 1, k))]);
      return b.map(
        (v, k) =>
          0.5 *
          (2 * v +
            (c[k] - a[k]) * u +
            (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * u * u +
            (3 * v - a[k] - 3 * c[k] + d[k]) * u ** 3),
      );
    };
    const each = 3,
      count = (spine.length - 1) * each,
      fat = slim ? 0.36 : 0.7;
    for (let i = 0; i < count; i++) {
      const share = (i + 0.5) / count,
        a = at(i / each),
        b = at((i + 1) / each);
      const thick = fat * (0.35 + 0.65 * sin(PI * min(0.55, share * 0.8 + 0.06)));
      const bone = between(a, b, { kind: "truss", thick });
      list.push(bone);
      // Rings of light round it, all the way along.
      const [yaw, , rise] = bone.turn;
      if (bone.at[1] < deck + 0.7) continue;
      list.push({
        kind: "ring",
        at: bone.at,
        r: max(0.18, thick * 0.78),
        thick: 0.05,
        turn: [yaw + 90, rise, 0],
      });
    }
    // The head: two jaws of rusty steel, spikes for teeth and lamps for eyes.
    const neck = spine.at(-1),
      s = slim ? 0.55 : 1.15,
      face = [slim ? -24 : -20, 0, 0];
    const h = (x, y, z) => plus(neck, turned([x * s, y * s, z * s], face));
    const plate = (y, w, tall, d, tip) =>
      list.push({
        kind: "sheet",
        at: h(0, y, 0.5),
        w: w * s,
        h: tall * s,
        d: d * s,
        finish: "rust",
        colour: 0x55606c,
        turn: [face[0], tip, 0],
      });
    plate(0.36, 1.25, 0.5, 1.7, -10);
    plate(-0.44, 1.1, 0.24, 1.5, 22);
    for (const x of [-0.45, -0.15, 0.15, 0.45])
      list.push(
        between(h(x, 0.24, 1.22), h(x, -0.24, 1.3), { kind: "spike", r: 0.08 * s, finish: "crystal" }),
      );
    for (const x of [-1, 1]) {
      list.push({ kind: "orb", at: h(x * 0.42, 0.72, 0.9), r: 0.18 * s });
      list.push(
        between(h(x * 0.42, 0.55, 0.15), h(x * 0.8, 1.15, -0.65), {
          kind: "spike",
          r: 0.14 * s,
          finish: "steel",
        }),
      );
    }
    list.push({ kind: "bank", at: h(0, 0.02, 0.35), size: 0.75 * s, pan: face[0], tilt: 74 });
    footlights(list, place, "wave");
    return list;
  },

  // Half of the stage hangs upside down from the ceiling.
  upside(place) {
    const list = [];
    const { from, to, mid, room, top, slim } = wings(place);
    const w = room - 0.25;
    both((d) => {
      const x = (share) => d * mix(from + 0.15, to - 0.15, share);
      const set = (y, over) => {
        const way = over ? -1 : 1;
        // The same things in the same places, one lot standing and one hanging.
        const put = (kind, share, high, z, o = {}) =>
          list.push({
            kind,
            at: [x(share), y + way * high, z],
            ...o,
            turn: [o.yaw ?? 0, 0, over ? 180 : 0],
          });
        const s = slim ? 0.62 : 1;
        put("deck", 0.5, 0.2 * s, -15.75, { w, h: 0.4 * s, d: 1.5 });
        put("speaker-tall", 0.86, (0.4 + 1.1) * s, -15.72, { size: s, yaw: -d * 8 });
        put("speaker-wide", slim ? 0.2 : 0.55, (0.4 + 0.71) * s, -15.72, { size: s });
        if (!slim) {
          put("speaker-top", 0.56, 0.4 + 1.38 + 0.48, -15.72, { size: 1 });
          put("microphone", 0.2, 0.4 + 0.82, -15.4, { size: 1 });
          put("barrier", 0.38, 0.55, -14.98, { size: 0.85 });
        }
        // The lamps that hang need a bar to hang on.
        if (over)
          list.push({ kind: "truss", at: [d * mid, y - 0.4 * s - 0.09, -15.2], long: w * 0.94, thick: 0.18 });
        for (const [i, share] of (slim ? [0.55] : [0.06, 0.36, 0.72]).entries())
          list.push({
            kind: "mover",
            at: [x(share), y + way * (over ? 0.6 : 0.42) * s, over ? -15.2 : -15.3],
            hang: over,
            size: 0.9 * s,
            pan: d * (30 + 20 * i),
            tilt: 34,
            look: "fan",
          });
      };
      set(deck, false);
      set(top, true);
      if (!slim) {
        // In between, one screen the right way up and one that isn't.
        const h = min(2.1, (top - deck - 6.2) / 2 + 0.9),
          y = (deck + top) / 2;
        list.push({
          kind: "screen",
          at: [d * mid, y + h * 0.56, -16.15],
          w: min(w, h * 1.78),
          h,
          shows: "video",
        });
        list.push({
          kind: "screen",
          at: [d * mid, y - h * 0.56, -16.15],
          w: min(w, h * 1.78),
          h,
          shows: "video",
          turn: [0, 0, 180],
        });
        list.push(
          between([d * mid, deck + 0.35, -16.5], [d * mid, top - 0.35, -16.5], {
            kind: "truss",
            thick: 0.36,
          }),
        );
      }
    });
    footlights(list, place);
    return list;
  },
};
