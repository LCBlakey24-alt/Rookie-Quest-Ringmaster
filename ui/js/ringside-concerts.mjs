// Ready-made concert stages put together from the modular equipment: lighting
// frames on their own feet, lamps that swing, speakers, barriers, steps and
// decks with a lit edge. Everything is placed piece by piece from the size of
// the building, so nothing here is a fixed set.
//
// They work in the same axes as the other ready-made stages, and `place` also
// holds:
//   kit      the modular pieces, see ringside-kit.mjs
//   lamps    lamps that turn and take colour one by one
//   ground   the height of the hall's floor
//   picture  puts the show's video on a screen, see ringside-venue.mjs
//   standing whether a standing area with its own barriers is booked
const deck = 0.27,
  header = 3.41,
  // The front of the deck, and as far as anything may stand before the fans.
  front = -14.7,
  line = -13.9;
const { PI, sin, cos, max, min, round, abs } = Math;
const both = (draw) => [-1, 1].forEach(draw);
const mix = (a, b, t) => a + (b - a) * t;
const row = (from, to, gap) => {
  const count = max(1, round(abs(to - from) / gap));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
};
const black = 0x0c1018,
  slate = 0x171e2a,
  iron = 0x3a4556;
const lit = { finish: "tube", tinted: 1, seg: 6 };

// The walls either side of the door, up to the header.
function flanks(set, { portal }, to = portal) {
  both((d) => {
    set.box((d * (1.77 + to)) / 2, (deck + header) / 2, -16.76, to - 1.77, header - deck, 0.62, slate, {
      finish: "steel",
    });
  });
}
// A run of lit line through points.
function glow(set, points, colour, thick = 0.05) {
  for (let i = 1; i < points.length; i++) set.beam(points[i - 1], points[i], thick, colour, lit);
}
// A wall of screen cabinets with a pattern of light across it.
function wall(set, { kit, trim }, x, y, z, w, h, o = {}) {
  kit.cabinets(x, y, z, w, h, o);
  set.box(x, y, z + 0.008, w - 0.012, h - 0.012, 0.012, trim, { finish: "screen", ...o });
}
// The show's own video in the most of a space that an upright or a wide picture
// can fill whole, on cabinets of its own and held by two posts behind.
function video(set, { kit, picture }, x, [low, high], z, room, o = {}) {
  const tall = high - low;
  const [shape, ratio] = room < tall ? ["banner", 9 / 16] : ["wall", 16 / 9];
  const w = min(room, tall * ratio),
    h = w / ratio,
    y = o.foot ? low + h / 2 : (low + high) / 2;
  const { across, up } = kit.cabinets(x, y, z, w, h);
  picture(shape, x, y, z + 0.012, w, h, [across, up]);
  for (const d of [-0.36, 0.36])
    set.box(
      x + d * w,
      (o.stand ?? deck + 0) / 2 + (y + h / 2) / 2,
      z - 0.2,
      0.09,
      y + h / 2 - (o.stand ?? deck),
      0.09,
      iron,
      {
        finish: "steel",
      },
    );
  return { w, h, y };
}
// Where the frame overhead goes: over the screen, under the roof.
const headroom = ({ high, top }) => min(high - 0.32, max(top + 1.25, 6));
// Whether something that reaches down to `y` hangs in front of the picture. Low
// halls have no room above it, so there the frame goes behind the screen and the
// lamps keep to the sides.
const covers = ({ top, screen }, y, x = 0) => y < top + 0.04 && abs(x) < screen + 0.35;
// Lamps hung along a beam, turned a little outwards towards the ends. Movers
// and still cans take turns.
function hang(place, xs, height, z, o = {}) {
  const { lamps, wide } = place;
  const last = max(...xs.map(abs), 0.01);
  xs.forEach((x, i) => {
    if (covers(place, height - (wide < 5.2 ? 0.75 : 0.95), x)) return;
    const kind = o.kinds[i % o.kinds.length],
      swings = kind === "mover";
    lamps.add({
      // The large lamps need a large room.
      kind: !swings ? kind : wide < 5.2 ? "mover" : i % 4 ? "beam" : "spot",
      at: [x, height, typeof z === "function" ? z(x) : z],
      size: swings && wide >= 5.2 ? 0.86 : 1,
      beam: (swings ? 1 : 0.62) * (o.long ?? min(7.5, height - 0.6)),
      spread: swings ? 0.085 : 0.14,
      look: swings ? (o.look ?? "cross") : "still",
      share: x / last,
      order: i,
      pan: (o.pan ?? 0) + 0.55 * (x / last),
      tilt: o.tilt ?? 0.42,
      swing: 0.24,
    });
  });
}
// Lamps along the front of the deck, shining up over the ends of the set.
function footlights({ lamps, portal, wide }, z = front - 0.35) {
  both((d) =>
    row(portal + 0.2, wide - 0.35, 1.5).forEach((x, i) =>
      lamps.add({
        kind: "mover",
        at: [d * x, deck, z],
        hang: false,
        size: 0.95,
        beam: 6.2,
        spread: 0.08,
        look: "fan",
        share: (d * x) / wide,
        order: i + 1,
        pan: d * 1.15,
        tilt: 0.42,
        swing: 0.26,
      }),
    ),
  );
}
// Barriers across the front of the deck, unless the fans have their own there.
function rail({ kit, ground, standing, wide }) {
  if (standing) return;
  const from = 2.5,
    count = max(1, round((wide - from) / 2.3));
  both((d) => {
    for (let i = 0; i < count; i++) {
      const w = (wide - from) / count;
      kit.put("barrier", [d * (from + w * (i + 0.5)), ground, -14.24], { size: [w / 2.34, 1, 0.92] });
    }
  });
}
// Speakers stood on the deck: a wide pair low down, tall ones at the ends.
function stacks({ kit }, x, z = -15.05) {
  both((d) => {
    kit.put("speaker-tall", [d * x, deck, z], { yaw: -d * 0.12 });
    kit.put(d < 0 ? "speaker-left" : "speaker-right", [d * (x - 0.86), deck, z + 0.06], { yaw: -d * 0.06 });
  });
}
// A line of speakers hung from a beam, curving in towards the front rows.
function flown({ kit }, set, x, y, z, count) {
  both((d) => {
    let lean = -0.02,
      at = [y - 0.32, z];
    for (const v of [-0.3, 0.3]) set.beam([d * x + v, y + 0.3, z], [d * x + v, y - 0.06, z], 0.025, iron);
    set.box(d * x, y - 0.04, z, 0.9, 0.07, 0.3, iron);
    for (let i = 0; i < count; i++) {
      kit.put("speaker-line", [d * x, at[0] - 0.13, at[1]], { pitch: lean, size: 0.86 });
      lean += 0.02 + 0.012 * i;
      at = [at[0] - 0.285 * cos(lean), at[1] - 0.285 * sin(lean) * 0.7];
    }
  });
}

export const concerts = {
  // Four towers and a square of frame overhead, hung with lamps, with a wall of
  // screens behind and speakers on the deck.
  concert(set, place) {
    const { kit, lamps, wide, portal, screen, high, trim } = place;
    const roof = headroom(place),
      size = wide > 5 ? 0.42 : 0.34,
      x = wide - size * 0.75,
      near = -14.98,
      far = -17.1;
    flanks(set, place);
    both((d) => {
      for (const z of [near, far]) {
        kit.tower(d * x, z, deck, min(high, roof + 0.62), { size });
        kit.put("truss-block", [d * x, roof, z], { size: size / 0.4 });
      }
      kit.frame([d * x, roof, far + size * 0.6], [d * x, roof, near - size * 0.6], { size });
    });
    kit.frame([-x + size * 0.6, roof, far], [x - size * 0.6, roof, far], { size });
    if (!covers(place, roof - size / 2))
      kit.frame([-x + size * 0.6, roof, near], [x - size * 0.6, roof, near], { size });
    else
      both((d) => kit.frame([d * (x - size * 0.6), roof, near], [d * (screen + size), roof, near], { size }));
    // Screens fill the back between the door and the towers.
    const from = max(portal, screen + 0.12) + 0.06,
      to = x - size * 0.7;
    both((d) => {
      if (to - from > 0.7)
        video(set, place, (d * (from + to)) / 2, [deck + 0.5, roof - 0.75], -16.95, to - from);
      if (portal - 1.9 > 0.4)
        wall(
          set,
          place,
          (d * (1.86 + portal)) / 2,
          (deck + header) / 2 + 0.06,
          -16.4,
          portal - 1.9,
          header - deck - 0.3,
        );
      glow(
        set,
        [
          [d * 1.92, deck + 0.03, front],
          [d * wide, deck + 0.03, front],
          [d * wide, deck + 0.03, -16.4],
        ],
        trim,
        0.055,
      );
    });
    const under = roof - size * 0.62;
    hang(place, row(-x + 0.75, x - 0.75, wide > 5 ? 1.25 : 1.05), under, near, {
      kinds: ["mover", "can"],
      tilt: 0.3,
    });
    // A row of broad lamps over the screen, shining out over the ring.
    for (const [i, at] of row(-x + 1.2, x - 1.2, 1.9).entries())
      if (!covers(place, under - 0.6, at))
        lamps.add({
          kind: "bank",
          at: [at, under, far + 0.05],
          size: 1.1,
          look: "still",
          order: i,
          pan: 0,
          tilt: 1.2,
        });
    if (wide > 5.4) stacks(place, x - 0.95);
    else kit.put("speaker-wide", [-(x - 0.75), deck, -15.1]).put("speaker-wide", [x - 0.75, deck, -15.1]);
    if (roof > 7 && wide > 6.4) flown(place, set, x - 1.55, under, near - 0.1, 7);
    rail(place);
  },

  // A long catwalk to the ring. Raised blocks with their own steps stand either
  // side of the door, each in front of a screen framed by two towers.
  catwalk(set, place) {
    const { kit, lamps, wide, portal, screen, high, trim } = place;
    const roof = headroom(place),
      size = wide > 5 ? 0.4 : 0.32,
      outer = wide - size * 0.7,
      inner = max(portal, screen + 0.1) + size * 0.75;
    flanks(set, place);
    // Lower at the sides, so that the main screen stands out.
    const side = min(roof - 0.7, 6.6);
    const framed = outer - inner > 1.1;
    both((d) => {
      kit.tower(d * outer, -16.75, deck, min(high, side + 0.55), { size });
      kit.put("truss-block", [d * outer, side, -16.75], { size: size / 0.4 });
      if (framed) {
        kit.tower(d * inner, -16.75, deck, min(high, roof + 0.5), { size });
        kit.put("truss-block", [d * inner, side, -16.75], { size: size / 0.4 });
        kit.frame([d * (inner + size * 0.6), side, -16.75], [d * (outer - size * 0.6), side, -16.75], {
          size,
        });
        const middle = (d * (inner + outer)) / 2,
          { w, h, y } = video(
            set,
            place,
            middle,
            [1.15, side - size * 0.75],
            -16.7,
            outer - inner - size * 1.2,
          );
        // Hung from the frame above by two bars.
        for (const v of [-0.3, 0.3]) {
          kit.put("hang-bar", [middle + v * w, y + h / 2, -16.7], { size: [0.6, 1, 1] });
          set.beam(
            [middle + v * w, y + h / 2 + 0.16, -16.745],
            [middle + v * w, side - size * 0.45, -16.745],
            0.02,
            iron,
          );
        }
      } else kit.frame([d * outer, side, -16.75], [d * outer, roof, -16.75], { size, cap: false });
      if (framed) kit.put("truss-block", [d * inner, roof, -16.75], { size: size / 0.4 });
      if (portal - 1.9 > 0.4)
        wall(
          set,
          place,
          (d * (1.86 + portal)) / 2,
          (deck + header) / 2 + 0.06,
          -16.4,
          portal - 1.9,
          header - deck - 0.3,
        );
    });
    const span = framed ? inner - size * 0.6 : outer;
    const over = covers(place, roof - size / 2) ? -17.12 : -16.75;
    kit.frame([-span, roof, over], [span, roof, over], { size });
    // The raised blocks: a dark deck, a line of light round the top and steps
    // up from the middle.
    const from = 2.75,
      to = wide - 0.15,
      tall = 0.56,
      back = -16.35,
      ahead = -14.98;
    both((d) => {
      const mid = (d * (from + to)) / 2;
      set.box(mid, deck + tall / 2, (back + ahead) / 2, to - from, tall, ahead - back, slate, {
        finish: "steel",
      });
      set.box(
        mid,
        deck + tall + 0.015,
        (back + ahead) / 2,
        to - from + 0.05,
        0.05,
        ahead - back + 0.05,
        black,
      );
      const ends = [
        [d * from, back],
        [d * from, ahead],
        [d * to, ahead],
        [d * to, back],
      ].map(([x, z]) => [x, deck + tall + 0.01, z]);
      glow(
        set,
        ends.map(([x, y, z], i) => [x + d * (i < 2 ? -0.035 : 0.035), y, i % 3 ? z + 0.035 : z]),
        trim,
        0.05,
      );
      kit.put("steps", [d * from, deck, (back + ahead) / 2], {
        yaw: -d * (PI / 2),
        size: [0.78, tall / 1.3, 0.42],
        lens: trim,
      });
      glow(
        set,
        [
          [d * 1.92, deck + 0.03, front],
          [d * wide, deck + 0.03, front],
        ],
        trim,
        0.055,
      );
      const top = deck + tall + 0.04,
        room = to - from;
      kit.put("speaker-wide", [d * (to - 0.65), top, -15.55], { yaw: -d * 0.12 });
      if (room > 2.3)
        kit.put("speaker-top", [d * (to - 0.65), top + 1.38, -15.6], { yaw: -d * 0.12, size: 1.15 });
      if (room > 1.9)
        row(from + 0.75, to - 1.5, 1).forEach((x, i) =>
          lamps.add({
            kind: "mover",
            at: [d * x, top, -15.45],
            hang: false,
            size: 0.95,
            beam: 6,
            spread: 0.08,
            look: "fan",
            share: (d * x) / wide,
            order: i,
            pan: d * 1.25,
            tilt: 0.36,
            swing: 0.26,
          }),
        );
    });
    const under = roof - size * 0.62;
    hang(place, row(-span + 0.55, span - 0.55, 1.15), under, -16.7, {
      kinds: ["mover", "barn"],
      tilt: 0.62,
      look: "wave",
    });
    rail(place);
  },

  // A frame that bows out over the walk, above a deck that bows with it.
  bow(set, place) {
    const { kit, wide, portal, screen, high, trim, ground } = place;
    const roof = headroom(place),
      size = wide > 5 ? 0.4 : 0.32,
      x = wide - size * 0.7,
      back = -16.95,
      ends = -15.1,
      out = min(2.4, wide * 0.34);
    flanks(set, place);
    // Part of a circle through both ends and the furthest point.
    const radius = (x * x + out * out) / (2 * out);
    const at = (u) => ends + out - radius + Math.sqrt(max(0, radius * radius - u * u));
    const arc = Math.asin(x / radius);
    const count = max(8, round((2 * arc * radius) / 0.5));
    const curve = Array.from({ length: count + 1 }, (_, i) => {
      const u = radius * sin(mix(-arc, arc, i / count));
      return [u, roof, at(u)];
    });
    if (!covers(place, roof - size / 2)) kit.bend(curve, { size });
    else
      both((d) =>
        kit.bend(
          curve.filter(([u]) => d * u > screen + size / 2),
          { size },
        ),
      );
    both((d) => {
      for (const z of [ends, back]) {
        kit.tower(d * x, z, deck, min(high, roof + 0.6), { size });
        kit.put("truss-block", [d * x, roof, z], { size: size / 0.4 });
      }
      kit.frame([d * x, roof, back + size * 0.6], [d * x, roof, ends - size * 0.6], { size });
    });
    kit.frame([-x + size * 0.6, roof, back], [x - size * 0.6, roof, back], { size });
    // Tall upright screens step down from the middle to the towers.
    const from = max(portal, screen + 0.1) + 0.05,
      to = x - size * 0.65,
      many = max(1, round((to - from) / 0.95));
    both((d) => {
      for (let i = 0; i < many; i++) {
        const w = (to - from) / many,
          h = mix(roof - 1.1, 3.1, many > 1 ? i / (many - 1) : 0.4);
        if (w < 0.35) continue;
        wall(set, place, d * (from + w * (i + 0.5)), deck + 0.16 + h / 2, -16.9 + 0.16 * i, w - 0.1, h, {
          tall: true,
        });
        set.box(d * (from + w * (i + 0.5)), deck + 0.08, -16.95 + 0.16 * i, w * 0.7, 0.16, 0.5, black);
      }
      if (portal - 1.9 > 0.4)
        wall(
          set,
          place,
          (d * (1.86 + portal)) / 2,
          (deck + header) / 2 + 0.06,
          -16.4,
          portal - 1.9,
          header - deck - 0.3,
        );
      // The front of the deck in two bowed steps, each with a line of light.
      const reach = line - front - 0.06;
      for (const [share, part] of [
        [1, 0.47],
        [0.52, 0.81],
      ]) {
        const y = mix(ground, deck, part);
        if (y - ground < 0.1) continue;
        const edge = row(1.86, wide, 0.4).map((u) => [
          u,
          front + reach * share * (1 - (0.9 * u * u) / (wide * wide)),
        ]);
        const shape = [[d * 1.86, -front], ...edge.map(([u, z]) => [d * u, -z]), [d * wide, -front]];
        set.plate(shape, -0.0001, y - ground, slate, {
          y: (y + ground) / 2,
          pitch: -PI / 2,
          finish: "steel",
        });
        glow(
          set,
          edge.map(([u, z]) => [d * u, y - 0.05, z + 0.02]),
          trim,
          0.055,
        );
      }
    });
    const under = roof - size * 0.62;
    hang(place, row(-x + 0.8, x - 0.8, 1.2), under, at, {
      kinds: ["mover", "can", "mover"],
      tilt: 0.24,
      look: "fan",
    });
    if (wide > 5.4) stacks(place, x - 0.95, -15.3);
    else footlights(place);
  },

  // Rounded steps of light that open like petals round the foot of the walk,
  // with one broad frame of lamps behind.
  petals(set, place) {
    const { kit, lamps, wide, portal, screen, high, trim, ground } = place;
    const roof = headroom(place),
      size = wide > 5 ? 0.44 : 0.34,
      x = wide - size * 0.7,
      z = -16.72;
    flanks(set, place);
    both((d) => {
      kit.tower(d * x, z, deck, min(high, roof + 0.62), { size });
      kit.put("truss-block", [d * x, roof, z], { size: size / 0.4 });
      if (portal - 1.9 > 0.4)
        wall(
          set,
          place,
          (d * (1.86 + portal)) / 2,
          (deck + header) / 2 + 0.06,
          -16.4,
          portal - 1.9,
          header - deck - 0.3,
        );
    });
    const over = covers(place, roof - size / 2) ? z - 0.38 : z;
    kit.frame([-x + size * 0.6, roof, over], [x - size * 0.6, roof, over], { size });
    // The wall behind: one dark sheet with a rounded picture on each side.
    const from = max(portal, screen + 0.1) + 0.05,
      to = x - size * 0.65;
    both((d) => {
      const w = to - from;
      if (w < 0.5) return;
      const mid = (d * (from + to)) / 2,
        base = deck + 0.2,
        h = min(roof - 1, 5.6),
        r = w / 2;
      const arch = [
        [-r, base],
        ...Array.from({ length: 13 }, (_, i) => {
          const a = PI - (PI * i) / 12;
          return [cos(a) * r, base + h - r + sin(a) * min(r, h * 0.45)];
        }),
        [r, base],
      ];
      set.plate(arch, -16.98, 0.16, black, { x: mid });
      const inside = arch.map(([u, y]) => [u * 0.94, base + 0.05 + (y - base) * 0.975]);
      set.plate(inside, -16.88, 0.03, trim, { x: mid, finish: "screen" });
      glow(
        set,
        arch.map(([u, y]) => [mid + u, y, -16.86]),
        trim,
        0.06,
      );
    });
    // Petals: three round fronts to each step, the middle one under the walk.
    const reach = line - front - 0.06;
    const lobes = [
      { mid: 0, half: 3.1, deep: 1 },
      { mid: mix(3.1, wide, 0.5) + 0.12, half: (wide - 3.1) / 2 + 0.3, deep: 0.94 },
    ];
    const edge = (u, grow) =>
      max(
        0,
        ...lobes.map(({ mid, half, deep }) => {
          const s = (abs(u) - mid) / (half * (0.86 + 0.14 * grow));
          return abs(s) < 1 ? deep * Math.sqrt(1 - s * s) : 0;
        }),
      ) *
      reach *
      grow;
    both((d) => {
      for (const [grow, part] of [
        [1, 0.32],
        [0.7, 0.64],
        [0.38, 0.92],
      ]) {
        const y = mix(ground, deck, part);
        if (y - ground < 0.1) continue;
        const rim = row(1.86, wide, 0.13).map((u) => [u, front + 0.015 + edge(u, grow)]);
        set.plate(
          [[d * 1.86, -front + 0.02], ...rim.map(([u, at]) => [d * u, -at]), [d * wide, -front + 0.02]],
          -0.0001,
          y - ground,
          slate,
          { y: (y + ground) / 2, pitch: -PI / 2, finish: "steel" },
        );
        glow(
          set,
          rim.map(([u, at]) => [d * u, y - 0.035, at + 0.015]),
          trim,
          0.05,
        );
      }
    });
    const under = roof - size * 0.62;
    const across = row(-x + 0.8, x - 0.8, 1.1);
    hang(place, across, under, z + 0.12, { kinds: ["mover", "bank"], tilt: 0.7, look: "wave" });
    // A second, lower row of still lamps on the towers.
    both((d) => {
      for (const y of row(2.2, roof - 1.2, 1.3))
        lamps.add({
          kind: "barn",
          at: [d * (x - size * 0.2), y, z + size * 0.62],
          size: 1,
          beam: 3.2,
          spread: 0.12,
          look: "still",
          order: round(y),
          pan: -d * 0.35,
          tilt: 1.05,
        });
    });
    if (wide > 5)
      kit.put("speaker-tall", [-(wide - 1.5), deck, -15.2]).put("speaker-tall", [wide - 1.5, deck, -15.2]);
    else kit.put("speaker-top", [-(wide - 0.8), deck, -15.2]).put("speaker-top", [wide - 0.8, deck, -15.2]);
  },
};
