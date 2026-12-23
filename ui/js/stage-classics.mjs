// Ready-made stages laid out the way the great television sets were: a wall
// that fans out like a rev counter, a header that sweeps over the whole stage,
// ovals inside ovals, screens that turn, a wall that parts, a scatter of small
// screens, a lit tunnel at each side, and letters as tall as a house. Only the
// way they are laid out is borrowed. The shapes, the colours and whatever is
// shown on them are the show's own, and no real promotion is named or copied.
//
// `place` is what ringside-stages.mjs gives every stage. A company that owns
// screens has every board here as one; anybody else has it painted.
import { blend, hoop, spread, tone, tube, vary } from "./stage-props.mjs";

const deck = 0.27,
  header = 3.41;
const { PI, sin, cos, max, min, round, abs, hypot } = Math;
const both = (draw) => [-1, 1].forEach(draw);
const mix = (a, b, t) => a + (b - a) * t;
const iron = 0x2c3646,
  alloy = 0x9aa7b8;

// A board in one of the show's colours. The ones a company builds from screens
// have their own light; the painted ones are lit a little from the front.
const board = ({ built }) => (built === "all" ? { finish: "screen" } : { finish: "plain", glow: 0.24 });

// The front of the building either side of the door, and a wall of screens
// behind it all for whoever has them.
function shell(kit, { portal, wide, top, built }, colour = 0x1a2230) {
  both((d) =>
    kit.box(
      (d * (1.77 + portal)) / 2,
      (deck + header) / 2,
      -16.76,
      portal - 1.77,
      header - deck,
      0.62,
      colour,
      {
        finish: "steel",
      },
    ),
  );
  if (built !== "all") return;
  const out = wide + 0.6,
    wall = (x, y, w, h) => kit.box(x, y, -17.62, w, h, 0.08, 0x0c1220, { finish: "backing" });
  both((d) => wall((d * (out + 1.77)) / 2, (deck + top) / 2, out - 1.77, top - deck));
  wall(0, (header + top) / 2, 3.54, top - header);
}

// A low sports car, about four and a half metres long at full size. It is a real
// car whoever has it, never a picture of one.
function car(kit, x, y, z, yaw, size, colour, stripe) {
  kit.at(x, y, z, yaw, () => {
    const s = size,
      at = (list) => list.map(([a, b]) => [a * s, b * s]);
    const body = at([
      [-2.2, 0.32],
      [2.18, 0.26],
      [2.24, 0.52],
      [1.95, 0.7],
      [0.95, 0.84],
      [-1.4, 0.92],
      [-2.12, 0.94],
      [-2.26, 0.7],
    ]);
    const real = { real: true };
    kit.plate(body, 0, 1.78 * s, colour, { ...real, finish: "plain", glow: 0.12 });
    const cabin = at([
      [0.98, 0.83],
      [0.2, 1.24],
      [-0.75, 1.27],
      [-1.62, 0.92],
    ]);
    kit.plate(cabin, 0, 1.4 * s, 0x0d131c, { ...real, finish: "steel" });
    const roof = at([
      [0.22, 1.22],
      [-0.76, 1.25],
      [-0.72, 1.3],
      [0.16, 1.28],
    ]);
    kit.plate(roof, 0, 1.3 * s, colour, { ...real, glow: 0.12 });
    for (const end of [-1, 1])
      for (const axle of [-1.36, 1.38]) {
        kit.arc(axle * s, 0.36 * s, end * 0.82 * s, 0.27 * s, 0.18 * s, 0x101216, {
          ...real,
          seg: 18,
          sides: 6,
        });
        kit.column(axle * s, 0.36 * s, end * 0.86 * s, 0.17 * s, 0.05 * s, 0xb9c2cc, {
          ...real,
          pitch: PI / 2,
          seg: 12,
          finish: "steel",
        });
      }
    // A stripe down the side, the lamps and a wing.
    both((d) => {
      kit.box(-0.05 * s, 0.6 * s, d * 0.895 * s, 3.4 * s, 0.09 * s, 0.02 * s, stripe, {
        ...real,
        glow: 0.35,
      });
      kit.box(2.1 * s, 0.56 * s, d * 0.62 * s, 0.22 * s, 0.1 * s, 0.34 * s, 0xf4f7ff, {
        ...real,
        glow: 0.95,
      });
      kit.box(-2.22 * s, 0.76 * s, d * 0.6 * s, 0.08 * s, 0.1 * s, 0.44 * s, 0xff3a2c, {
        ...real,
        glow: 0.9,
      });
      kit.box(-1.95 * s, 1.06 * s, d * 0.6 * s, 0.1 * s, 0.26 * s, 0.05 * s, iron, real);
    });
    kit.box(-1.98 * s, 1.21 * s, 0, 0.36 * s, 0.05 * s, 1.7 * s, colour, { ...real, glow: 0.12 });
  });
}

// Capitals and figures five squares wide and seven high, a row to a number.
const squares = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 14],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 17, 17, 17, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [18, 18, 18, 31, 2, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [14, 16, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 1, 14],
};
// What a company of that name has standing on its stage: its initials, or the
// first letter alone of one that goes by a single word.
export function lettersOf(short) {
  const list = [...String(short ?? "").normalize("NFD")]
    .map((c) => c.toUpperCase())
    .filter((c) => squares[c]);
  if (!list.length) return ["X"];
  return list.length > 4 ? [list[0]] : list;
}
// The runs of squares in each row, as [row, first column, how many].
export const runs = (letter) =>
  squares[letter].flatMap((bits, row) => {
    const out = [];
    for (let col = 0; col < 5; col++) {
      if (!((bits >> (4 - col)) & 1)) continue;
      if (out.length && out.at(-1)[1] + out.at(-1)[2] === col) out.at(-1)[2]++;
      else out.push([row, col, 1]);
    }
    return out;
  });

export const classics = {
  // Bars of light fan out from behind the screen like the dial of a rev counter,
  // with the last quarter in the red, a pointer that climbs round the edge of
  // it, and a car on each side of the door.
  revs(kit, place) {
    const { wide, screen, top, high, a, b, turning } = place;
    shell(kit, place);
    const on = board(place),
      foot = 1.7,
      across = wide + 0.78,
      up = high - foot - 0.1;
    // How far out the dial goes on a bearing.
    const reach = (t) => 1 / hypot(cos(t) / across, sin(t) / up);
    const point = (r, t) => [cos(t) * r, foot + sin(t) * r];
    const bars = 2 * round((PI * max(across, up)) / 1.05 / 2) + 1,
      wedge = (PI * 1.12) / bars;
    for (let i = 0; i < bars; i++) {
      const share = i / (bars - 1),
        t = PI * 1.03 - PI * 1.06 * share,
        r = reach(t),
        red = share > 0.74;
      // The show's second colour, then its first, then the red.
      const colour = red ? 0xe0261c : blend(b, a, min(1, share / 0.6));
      const cuts = [0.3, 0.46, 0.61, 0.75, 0.88, 1];
      for (let k = 1; k < cuts.length; k++) {
        const near = r * cuts[k - 1] + 0.07,
          far = r * cuts[k],
          half = wedge * 0.41;
        const corners = [
          point(near, t - half),
          point(far, t - half),
          point(far, t + half),
          point(near, t + half),
        ];
        // Nothing where the door, the front of the building or the screen hides it.
        if (corners.some(([, y]) => y < deck + 0.05)) continue;
        if (corners.every(([x, y]) => abs(x) < screen - 0.05 && y < top - 0.05)) continue;
        if (corners.some(([x, y]) => abs(x) < 1.95 && y < header)) continue;
        // Each step stands out a little further, so that the dial is a bowl.
        kit.plate(corners, -17.36 + 0.1 * k, 0.14, tone(colour, 0.6 + 0.1 * k), on);
      }
      const [from, to] = [point(r + 0.04, t - wedge * 0.4), point(r + 0.04, t + wedge * 0.4)];
      if (min(from[1], to[1]) > deck + 0.05)
        tube(kit, [...from, -16.72], [...to, -16.72], red ? 0.1 : 0.07, red ? 0xff4a36 : 0xf2f6ff, 5);
    }
    // The pointer runs round the rim, up through the gears and back.
    const bearing = (t) => PI * (0.62 - 0.38 * sin(0.13 * t + 0.6)),
      size = min(0.75, (up - (top - foot)) * 0.62);
    const stand = (t) => point(reach(bearing(t)) - 0.06, bearing(t));
    turning(
      "Turning piece",
      [0, 0, -16.5],
      (part) =>
        part.plate(
          [
            [0.05, -size * 0.34],
            [0.05, size * 0.34],
            [-size, 0],
          ],
          0,
          0.12,
          0xffffff,
          { glow: 0.9, real: true },
        ),
      (t) => bearing(t),
      (t) => stand(t),
    );
    const room = wide + 0.55 - 2.1,
      long = min(1, room / 4.2);
    both((d) => {
      const x = d * (2.1 + room / 2);
      // Up on a stand, over the heads of whoever is in front.
      kit.at(x, deck, -15.68, d > 0 ? 0.42 : -0.42, () => {
        kit.box(0, 0.42, 0, 4.1 * long, 0.84, 1.7 * long, 0x18202c, { finish: "steel", real: true });
        kit.box(0, 0.44, 0.86 * long, 3.7 * long, 0.5, 0.04, d > 0 ? a : b, on);
        for (const y of [0.12, 0.78])
          tube(kit, [-2.02 * long, y, 0.87 * long], [2.02 * long, y, 0.87 * long], 0.05, 0xf2f6ff);
      });
      car(
        kit,
        x,
        deck + 0.84,
        -15.68,
        d > 0 ? PI + 0.42 : -0.42,
        long,
        d > 0 ? a : tone(b, 0.8),
        d > 0 ? 0xf2f6ff : a,
      );
    });
  },

  // One great header sweeps over the whole stage and comes forward at its ends.
  // Below it are a chequered column either side of the screen and walls of fins
  // set at an angle.
  header(kit, place) {
    const { wide, portal, screen, top, high, a, b, trim } = place;
    shell(kit, place);
    const on = board(place),
      end = wide + 0.72,
      thin = max(0.3, min(1.5, high - top - 0.2));
    // Level over the screen, and forward and down from there to the ends.
    const swing = (x) => (max(0, abs(x) - screen * 0.85) / (end - screen * 0.85)) ** 1.6;
    const at = (x) => ({
      z: -16.95 + 1.75 * swing(x),
      y: high - 0.08 - thin / 2 - min(1.5, thin * 1.1) * swing(x),
      h: thin * (1 + 0.5 * swing(x)),
    });
    const seams = spread(-end, end, 2 * round(end / 0.72) + 1);
    for (let i = 1; i < seams.length; i++) {
      const [l, r] = [seams[i - 1], seams[i]],
        [p, q] = [at(l), at(r)],
        mid = at((l + r) / 2);
      const run = hypot(r - l, q.z - p.z);
      kit.box((l + r) / 2, mid.y, mid.z, run + 0.01, mid.h, 0.22, i % 2 ? a : tone(a, 0.8), {
        ...on,
        yaw: -Math.atan2(q.z - p.z, r - l),
        roll: Math.atan2(q.y - p.y, run) * 0.6,
      });
      for (const [up, colour] of [
        [0.5, b],
        [-0.5, 0xf2f6ff],
      ])
        tube(
          kit,
          [l, p.y + (p.h / 2) * (up * 2) + up * 0.08, p.z + 0.13],
          [r, q.y + (q.h / 2) * (up * 2) + up * 0.08, q.z + 0.13],
          0.07,
          colour,
          5,
        );
    }
    const under = (x) => at(x).y - at(x).h / 2 - 0.16;
    both((d) => {
      const from = screen + 0.22,
        w = min(0.72, (end - from) * 0.17),
        rows = round((under(from + w) - deck) / w),
        h = (under(from + w) - deck) / rows;
      // The header is held up by a frame behind each column.
      kit.truss([d * (from + w), deck, -17.2], [d * (from + w), under(from + w) + 0.3, -17.2], 0.3, alloy, {
        finish: "steel",
      });
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < 2; col++) {
          const odd = (row + col) % 2,
            x = from + w * (col + 0.5),
            y = deck + h * (row + 0.5);
          // Below the header of the door they stand in front of the wall.
          kit.box(d * x, y, -16.3 + (odd ? 0.1 : 0), w * 0.96, h * 0.96, 0.24, odd ? b : 0x141b28, {
            ...on,
            ...(odd ? {} : { glow: 0.1 }),
          });
        }
      const start = max(from + 2 * w + 0.35, portal * 0.7),
        fins = max(2, round((end - start) / 0.62));
      spread(start, end - 0.1, fins).forEach((x, i) => {
        const tall = min(under(x) - deck, mix(under(start) - deck, 3.1, (i / max(1, fins - 1)) ** 1.4)),
          z = -16.15 + (0.75 * i) / fins;
        kit.box(d * x, deck + tall / 2, z, 0.56, tall, 0.14, i % 2 ? tone(a, 0.75) : a, {
          ...on,
          yaw: -d * 0.62,
        });
        tube(kit, [d * (x - 0.24), deck, z + 0.24], [d * (x - 0.24), deck + tall, z + 0.24], 0.06, trim, 3);
      });
    });
  },

  // Ovals stood on end one inside another round the door, with a great round
  // screen on one side of them and two smaller ones on the other.
  ovals(kit, place) {
    const { wide, screen, top, high, a, b } = place;
    shell(kit, place);
    const on = board(place),
      out = wide + 0.76,
      up = high - deck - 0.1,
      band = min(0.75, 0.14 * out);
    const arch = (k, z, thick, colour, lit) => {
      const [rx, ry] = [out * k, up * k],
        count = 44;
      const edge = (inner) =>
        Array.from({ length: count + 1 }, (_, i) => {
          const t = (PI * i) / count;
          return [cos(t) * (rx - inner), deck + sin(t) * (ry - inner)];
        });
      kit.plate([...edge(0), ...edge(thick).reverse()], z, 0.2, colour, on);
      const line = edge(thick + 0.05).map(([x, y]) => [x, max(deck, y), z + 0.08]);
      for (let i = 2; i < line.length; i += 2) tube(kit, line[i - 2], line[i], 0.07, lit, 5);
    };
    arch(1, -16.86, band, a, 0xf2f6ff);
    arch(0.8, -17.3, band * 0.9, b, a);
    arch(0.62, -17.48, band * 0.8, tone(a, 0.7), b);
    const disc = (x, y, r, colour, rim) => {
      const ring = Array.from({ length: 40 }, (_, i) => [cos((i * PI) / 20) * r, sin((i * PI) / 20) * r]);
      kit.truss([x, deck, -16.75], [x, y, -16.75], 0.26, alloy, { finish: "steel" });
      kit.plate(ring, -16.32, 0.3, colour, { ...on, x, y });
      hoop(kit, x, y, -16.14, r + 0.04, 0.09, rim);
      kit.arc(x, y, -16.4, r + 0.13, 0.13, iron, { finish: "steel", seg: 36, real: true });
    };
    const from = screen + 0.45,
      room = out - from,
      r = min(2, room / 2 - 0.08),
      mid = (from + out) / 2 - 0.05;
    const y = min(top - r - 0.1, deck + 1.35 + r);
    disc(mid, max(y, deck + r + 0.3), r, b, a);
    const less = r * 0.62;
    disc(-mid + less * 0.35, deck + less + 0.35, less, b, a);
    disc(-mid - less * 0.1, deck + 3.2 * less + 0.55, less * 0.8, a, b);
  },

  // Four tall screens on masts, turning slowly from side to side.
  quarters(kit, place) {
    const { wide, portal, screen, top, high, a, b, turning } = place;
    shell(kit, place);
    const on = board(place),
      from = screen + 0.35,
      out = wide + 0.62,
      room = out - from,
      head = min(high - 0.35, top + 0.75);
    // Side by side where there is room for it, and otherwise one over the other.
    const pair = room > 3.3,
      w = min(3, pair ? room / 2 - 0.2 : room - 0.1),
      tall = pair ? head - deck - 0.75 : (head - deck - 1) / 2;
    both((d) => {
      const spots = pair
        ? [
            [from + w / 2, deck + 0.55 + tall / 2, head],
            [out - w / 2, deck + 0.35 + tall * 0.42, deck + 0.4 + tall * 0.84],
          ]
        : [
            [from + room / 2, deck + 0.4 + tall / 2, head],
            [from + room / 2, deck + 0.75 + tall * 1.5, head],
          ];
      spots.forEach(([x, y, mast], i) => {
        const h = pair && i ? tall * 0.84 : tall;
        if (pair || !i) {
          kit.column(d * x, (deck + mast + 0.2) / 2, -16.2, 0.07, mast + 0.2 - deck, alloy, {
            finish: "steel",
            seg: 10,
            real: true,
          });
          kit.column(d * x, deck + 0.09, -16.2, min(0.75, w * 0.3), 0.18, iron, {
            finish: "steel",
            seg: 20,
            real: true,
          });
        }
        turning(
          "Turning piece",
          [d * x, y, -16.2],
          (part) => {
            part.box(0, 0, 0, w, h, 0.26, i === (d > 0) * 1 ? a : b, on);
            both((e) => {
              for (const f of [-1, 1])
                tube(
                  part,
                  [e * (w / 2 + 0.03), -h / 2, f * 0.1],
                  [e * (w / 2 + 0.03), h / 2, f * 0.1],
                  0.05,
                  0xf2f6ff,
                );
              part.box(0, e * (h / 2 + 0.05), 0, w + 0.1, 0.1, 0.34, iron, { finish: "steel", real: true });
            });
          },
          null,
          null,
          (t) => d * 0.62 * sin(0.34 * t + i * 1.9 + (d > 0 ? 0 : 0.5)),
        );
      });
    });
    // A bridge of frame over the screen, with a lamp above every seam of it.
    const over = min(high - 0.12, head + 0.18);
    if (over > top + 0.35)
      kit.truss([-out, over - 0.2, -17.1], [out, over - 0.2, -17.1], 0.34, alloy, { finish: "steel" });
    both((d) => {
      kit.truss([d * (portal + 0.2), deck, -17.3], [d * (portal + 0.2), over, -17.3], 0.3, alloy, {
        finish: "steel",
      });
      for (const x of spread(from, out - 0.1, 5))
        tube(kit, [d * x, deck, -17.42], [d * x, over - 0.4, -17.42], 0.08, x % 1 > 0.5 ? a : b, 2);
    });
  },

  // A wall torn down the middle. It parts when somebody's entrance begins, and
  // the light behind it shows.
  split(kit, place) {
    const { wide, screen, top, high, a, b, turning } = place;
    shell(kit, place);
    const on = board(place),
      slide = min(1.15, (wide - 1.9) * 0.24),
      out = wide + 0.88 - slide,
      head = high - 0.12,
      over = top + 0.18;
    // The tear: the same ragged line for both halves.
    const teeth = max(3, 2 * round((head - over) / 0.9) + 1);
    const tear = spread(over, head, teeth).map((y, i) => [
      (i % 2 ? 0.25 + 0.5 * vary(i) : -0.2 - 0.45 * vary(i + 4)) * min(1, head - over),
      y,
    ]);
    both((d) => {
      const half = [
        [d * out, deck + 0.02],
        [d * 1.98, deck + 0.02],
        [d * 2.16, 1.4],
        [d * 1.98, 2.3],
        [d * 2.1, header + 0.2],
        [d * (screen + 0.12), header + 0.2],
        [d * (screen + 0.12), over],
        ...tear.map(([x, y]) => [x + 0.02 * d, y]),
        [d * out * 0.62, head],
        [d * out, max(3.4, head - 1.5)],
      ];
      turning(
        "Sliding piece",
        [0, 0, -16.1],
        (part) => {
          part.plate(half, 0, 0.3, d > 0 ? a : b, on);
          // Broad slashes across it in the other colour.
          const room = out - screen - 0.2;
          for (const k of [0, 1, 2]) {
            const x = screen + 0.3 + room * (0.1 + 0.3 * k),
              w = room * 0.13,
              lean = room * 0.2,
              low = deck + 0.5 + 0.5 * k,
              up = min(head - 1.7, 6.2) - 0.45 * k;
            if (up < low + 1) continue;
            part.plate(
              [
                [d * x, low],
                [d * (x + w), low],
                [d * (x + w + lean), up],
                [d * (x + lean), up],
              ],
              0.2,
              0.08,
              k === 1 ? 0xf2f6ff : d > 0 ? b : a,
              on,
            );
          }
          // The torn edges are lit.
          const line = [...half.slice(1, 5), ...half.slice(7, 7 + tear.length)].map(([x, y]) => [x, y, 0.17]);
          line.forEach((p, i) => i && i !== 4 && tube(part, line[i - 1], p, 0.07, 0xf2f6ff));
        },
        null,
        (t, open) => [d * slide * open, 0],
      );
    });
    // What it was hiding.
    for (const x of spread(-wide, wide, 2 * round(wide / 0.42) + 1)) {
      if (abs(x) < 2.02 || abs(x) < screen + 0.05) {
        if (head - over > 0.5)
          tube(kit, [x, over, -16.75], [x, head - 0.1, -16.75], 0.12, vary(x * 9) > 0.5 ? a : b, 2);
        if (abs(x) < 2.02) continue;
      }
      const low = abs(x) < screen + 0.05;
      tube(
        kit,
        [x, deck, -16.38],
        [x, low ? header : max(3.6, head - 0.3 - 0.2 * abs(x)), -16.38],
        0.12,
        vary(x * 9) > 0.5 ? a : b,
        2,
      );
    }
  },

  // Sixteen small screens round the big one, no two at the same depth, drifting
  // slowly in and out.
  pixels(kit, place) {
    const { wide, screen, top, high, a, b, turning } = place;
    shell(kit, place);
    const on = board(place),
      from = screen + 0.3,
      out = wide + 0.74,
      over = high - top - 0.3;
    const row = over > 0.7 ? 4 : 0,
      down = row ? 3 : 4,
      head = min(high - 0.2, top + (row ? 0.2 : 0.1));
    const cells = [];
    both((d) => {
      const w = (out - from) / 2,
        h = (head - deck - 0.25) / down;
      for (let c = 0; c < 2; c++)
        for (let r = 0; r < down; r++)
          cells.push({
            x: d * (from + w * (c + 0.5)),
            y: deck + 0.25 + h * (r + 0.5),
            w: w - 0.16,
            h: h - 0.18,
            c,
            r,
          });
      for (let r = 0; r < down; r++) {
        const y = deck + 0.25 + h * (r + 0.5);
        kit.truss([d * from, y, -17.3], [d * out, y, -17.3], 0.24, alloy, { finish: "steel" });
      }
    });
    for (let c = 0; c < row; c++) {
      const w = (2 * out * 0.74) / row;
      const h = min(over - 0.05, w * 0.6);
      cells.push({ x: w * (c - (row - 1) / 2), y: top + 0.2 + h / 2, w: w - 0.16, h: h - 0.04, c, r: 9 });
    }
    cells.forEach(({ x, y, w, h, c, r }, i) => {
      const share = vary(i * 3 + 1),
        z = -16.55 + 0.75 * share;
      turning(
        "Sliding piece",
        [x, y, z],
        (part) => {
          part.box(0, 0, 0, w, h, 0.3, (c + r + (x > 0)) % 2 ? a : b, on);
          part.box(0, 0, -0.3, w * 0.5, h * 0.3, 0.4, iron, { finish: "steel", real: true });
          for (const [p, q] of [
            [
              [-1, 1],
              [1, 1],
            ],
            [
              [-1, -1],
              [1, -1],
            ],
          ])
            tube(
              part,
              [(p[0] * w) / 2, p[1] * (h / 2 + 0.03), 0.12],
              [(q[0] * w) / 2, q[1] * (h / 2 + 0.03), 0.12],
              0.05,
              0xf2f6ff,
            );
        },
        null,
        (t) => [0, 0, 0.3 * sin(0.45 * t + 6.28 * share)],
      );
    });
  },

  // A round tunnel of light at each side of the door, and a wall of tall boards
  // rising behind them.
  tunnels(kit, place) {
    const { wide, screen, high, top, a, b } = place;
    shell(kit, place);
    const on = board(place),
      out = wide + 0.72,
      r = min(2.45, (out - 2.02) / 2),
      mid = out - r,
      y = deck + r * 0.93;
    const circle = (big) =>
      Array.from({ length: 36 }, (_, i) => [cos((i * PI) / 18) * big, sin((i * PI) / 18) * big]);
    both((d) => {
      const [near, far] = d > 0 ? [a, b] : [b, a];
      // Collars one behind another, each smaller than the last.
      [0, 1, 2, 3, 4].forEach((k) => {
        const big = r * (1 - 0.13 * k),
          z = -15.35 - 0.3 * k;
        kit.plate(circle(big), z, 0.16, k % 2 ? far : near, {
          ...on,
          x: d * mid,
          y,
          holes: [circle(big * 0.86)],
        });
        hoop(kit, d * mid, y, z + 0.12, big * 0.87, 0.07, k % 2 ? near : 0xf2f6ff, { glow: 5 });
      });
      kit.plate(circle(r * 0.5), -16.88, 0.05, far, { ...on, x: d * mid, y });
      // The boards behind, tallest beside the screen.
      const from = screen + 0.2,
        count = max(3, round((out - from) / 0.74)),
        w = (out - from) / count;
      for (let i = 0; i < count; i++) {
        const x = from + w * (i + 0.5),
          share = i / (count - 1),
          head = mix(high - 0.12, max(deck + 2 * r + 0.7, high - 2.6), share ** 1.3) - (i % 2 ? 0.45 : 0);
        kit.box(
          d * x,
          (deck + head) / 2,
          -17.2 + (i % 2 ? 0.14 : 0),
          w - 0.06,
          head - deck,
          0.2,
          i % 2 ? far : tone(near, 0.7),
          on,
        );
        kit.beam(
          [d * (x - w / 2), head + 0.05, -17.05],
          [d * (x + w / 2), head + 0.05, -17.05],
          0.07,
          0xf2f6ff,
          {
            finish: "tube",
            seg: 7,
            glow: 5,
          },
        );
      }
    });
    if (high - top > 0.6) {
      const h = high - top - 0.4;
      kit.box(0, top + 0.2 + h / 2, -17.1, 2 * screen + 0.2, h, 0.2, tone(a, 0.8), on);
      both((e) => {
        const line = top + 0.2 + (e > 0 ? h + 0.04 : -0.04);
        tube(kit, [-screen, line, -16.96], [screen, line, -16.96], 0.07, 0xf2f6ff, 4);
      });
    }
  },

  // The company's initials as great blocks, one over another at both sides. Bulbs
  // on boards for a small company, and screens for a big one.
  letters(kit, place) {
    const { wide, screen, high, top, a, b } = place;
    shell(kit, place);
    const list = lettersOf(place.letters),
      from = screen + 0.32,
      room = wide + 0.76 - from,
      head = min(high - 0.15, top + 0.5),
      each = (head - deck - 0.12) / list.length,
      cell = min(room / 5.1, each / 7.7),
      deep = min(0.6, cell * 1.5);
    const lit = place.built === "all";
    both((d) => {
      const x = d * (from + room / 2);
      list.forEach((letter, i) => {
        const base = head - each * (i + 1) + (each - 7 * cell) * 0.4,
          colour = (i + (d > 0)) % 2 ? a : b,
          lean = (vary(i * 2 + 1) - 0.5) * 0.24;
        for (const [row, col, count] of runs(letter)) {
          const at = [x + (col + count / 2 - 2.5) * cell, base + (6.5 - row) * cell, -16.35 + lean];
          kit.box(...at, count * cell, cell * 1.01, deep, colour, board(place));
          if (!lit)
            kit.box(at[0], at[1], at[2] + deep / 2 + 0.03, count * cell - 0.07, cell * 0.62, 0.05, 0xffd27a, {
              finish: "bulbs",
            });
        }
        // The shelf it stands on.
        kit.box(x, base - 0.05, -16.4, 5 * cell + 0.3, 0.1, deep + 0.35, iron, {
          finish: "steel",
          real: true,
        });
      });
      for (const e of [-1, 1])
        kit.truss([x + e * 2.2 * cell, deck, -17.2], [x + e * 2.2 * cell, head, -17.2], 0.26, alloy, {
          finish: "steel",
        });
    });
  },
};
