// Ready-made stages that are nothing but frames, screens, light tubes and
// moving lights, set out in shapes: chevrons, a honeycomb, a wave. Each is a
// list of pieces worked out from the size of the building, under the same rules
// as a stage made in the stage builder, where any of them can be opened and
// changed. `wings` is the clear space at each side, and every design fills it.
import { between, clearOf, deck, flatOn, front } from "./stage-build.mjs";

const { PI, sin, cos, tan, atan, max, min, round, floor } = Math;
export const mix = (a, b, t) => a + (b - a) * t;
export const both = (draw) => [-1, 1].forEach(draw);
// The same scatter every time.
export function dice(seed) {
  let s = seed;
  return (low = 0, high = 1) => {
    s = (s * 16807) % 2147483647;
    return mix(low, high, (s - 1) / 2147483646);
  };
}
// The clear space at each side of the stage. A narrow stage has none beside the
// screen, so there the space is in front of the wall below it.
export function wings({ portal, screen, wide, high }) {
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
export function footlights(list, place, look = "fan") {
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

// One side of the stage to draw on: x outwards from the middle of the stage, y
// up from the hall's own zero. Everything is mirrored for the other side.
function draw(place, thick) {
  const list = [],
    space = wings(place);
  const size = thick ?? (space.slim ? 0.2 : space.room < 3 ? 0.26 : 0.32);
  const sheet = (d) => {
    const at = (x, y, out = 0) => [d * x, y, space.z + out];
    const sheet = {
      at,
      put: (piece) => (list.push(piece), piece),
      bar: (a, b, more = {}) =>
        sheet.put(between(at(...a), at(...b), { kind: "truss", thick: size, ...more })),
      // A tube along the front of a frame, or of nothing in particular.
      tube: (a, b, more = {}) =>
        sheet.put(
          between(
            at(a[0], a[1], (a[2] ?? 0) + size / 2 + 0.055),
            at(b[0], b[1], (b[2] ?? 0) + size / 2 + 0.055),
            {
              kind: "tube",
              thick: space.slim ? 0.06 : 0.08,
              glow: "wave",
              ...more,
            },
          ),
        ),
      // A screen flat on a frame that is already there, `spin` as seen from the
      // ring on the right, and the other way about on the left.
      screen: (frame, [x, y, out = 0], w, h, { spin = 0, shows, ...more } = {}) => {
        const flat = flatOn(
          { kind: "screen", w, h, ...(shows ? { shows } : {}), ...more },
          frame,
          at(x, y, out),
          { spin: d * spin },
        );
        const screen = clearOf(flat, list);
        return screen && sheet.put(screen);
      },
      // A lamp hung under a frame at a point of its line, or stood on top of it.
      lamp: (x, y, more = {}) => {
        const up = more.hang === false;
        return sheet.put({
          kind: "mover",
          size: space.slim ? 0.7 : 0.9,
          pan: d * 20,
          tilt: 34,
          look: "sweep",
          ...more,
          at: at(x, y + (up ? 1 : -1) * (size / 2 + 0.01), more.out ?? 0),
        });
      },
    };
    return sheet;
  };
  return { list, space, size, side: (work) => both((d) => work(sheet(d), d)), middle: sheet(1) };
}
const evenly = (from, to, count) =>
  Array.from({ length: count }, (_, i) => (count > 1 ? mix(from, to, i / (count - 1)) : (from + to) / 2));

export const shapes = {
  // Arrowheads one behind the other, pointing in at the door, with the light
  // running through them.
  chevrons(place) {
    const { list, space, size, side } = draw(place);
    const { from, to, room, top, slim } = space;
    const low = deck + size * 0.3,
      high = top - size / 2 - 0.05,
      half = (high - low) / 2;
    const count = slim ? 2 : max(2, min(4, floor(room / 1.15))),
      lean = min(half * 0.62, room * 0.48);
    const tips = evenly(from + size, to - lean - size * 0.7, count);
    side((s) => {
      for (const [i, tip] of tips.entries()) {
        const point = [tip, low + half];
        for (const end of [
          [tip + lean, high],
          [tip + lean, low],
        ]) {
          s.bar(point, end);
          s.tube(point, end);
        }
        s.lamp(tip + lean * 0.8, mix(low + half, high, 0.8), { look: "fan", tilt: 30 + 8 * i });
      }
    });
    footlights(list, place, "wave");
    return list;
  },

  // Towers of screens that grow from the door out to the edge of the stage,
  // with a beam of light on top of each.
  skyline(place) {
    const { list, space, size, side } = draw(place);
    const { from, to, room, top, slim } = space;
    const step = slim ? 1 : room < 3 ? 1.1 : 1.25,
      count = max(2, floor((room + 0.15) / step)),
      w = slim ? 0.5 : min(1, step - 0.25);
    const xs = evenly(from + w / 2 + 0.05, to - w / 2 - 0.1, count);
    side((s, d) => {
      for (const [i, x] of xs.entries()) {
        const tall = mix(0.4, 0.93, count > 1 ? i / (count - 1) : 1) * (top - deck),
          head = deck + tall;
        const post = s.bar([x, deck], [x, head]);
        const h = floor((tall - 0.35) / 0.5) * 0.5;
        s.screen(post, [x, head - 0.15 - h / 2], w, h, i % 2 ? { shows: "video" } : {});
        s.lamp(x, head - size / 2, {
          kind: "beam",
          hang: false,
          size: slim ? 0.6 : 0.8,
          pan: d * 90,
          tilt: 14,
          look: "wave",
        });
        if (i) {
          const between = (xs[i - 1] + x) / 2;
          s.put({
            kind: "tube",
            at: s.at(between, deck + tall * 0.4, 0.3),
            turn: [0, 0, 90],
            long: tall * 0.8 - 0.02,
            thick: 0.07,
            glow: "wave",
          });
        }
      }
    });
    footlights(list, place, "cross");
    return list;
  },

  // Frames spread like the rays of the sun from low down beside the door.
  sunburst(place) {
    const { list, space, size, side } = draw(place);
    const { from, to, top, slim } = space;
    const hub = [from + 0.35, deck + size],
      count = slim ? 4 : 6;
    const spread = evenly(90, 14, count);
    side((s, d) => {
      s.put({ kind: "block", at: s.at(...hub), w: size * 2 });
      for (const [i, degrees] of spread.entries()) {
        const a = (degrees * PI) / 180;
        const far = min(
          (top - 0.2 - hub[1]) / max(0.01, sin(a)),
          (to - 0.15 - hub[0]) / max(0.01, cos(a)),
          slim ? 4 : 8.2 + 0.6 * (i % 2),
        );
        const on = (share) => [hub[0] + cos(a) * far * share, hub[1] + sin(a) * far * share];
        const ray = s.bar(hub, on(1), { thick: size * 0.8 });
        const wide = slim ? 0.5 : min(1, far * 0.22);
        s.tube(on(0.12), on(slim ? 0.6 : 0.66), { glow: "run" });
        s.screen(ray, on(slim ? 0.78 : 0.83), wide, wide, {
          spin: degrees,
          ...(i % 2 ? {} : { shows: "video" }),
        });
        if (i % 2 === 0)
          s.lamp(...on(0.99), {
            kind: "beam",
            size: slim ? 0.6 : 0.8,
            pan: d * (90 - degrees),
            tilt: 50,
            look: "nod",
          });
      }
    });
    footlights(list, place, "fan");
    return list;
  },

  // A wall of squares: every other one is a screen, and the ones between are
  // open frames with a light in each.
  checks(place) {
    const { list, space, size, side } = draw(place, wings(place).slim ? 0.16 : 0.24);
    const { from, to, room, top, slim } = space;
    const across = slim ? 2 : max(1, round(room / 1.6)),
      cell = (room - size) / across,
      up = max(2, floor((top - deck - size) / cell));
    const xs = evenly(from + size / 2, to - size / 2, across + 1),
      ys = Array.from({ length: up + 1 }, (_, i) => deck + size / 2 + i * cell);
    const w = floor((cell + 0.02) / 0.25) * 0.25;
    side((s, d) => {
      for (const x of xs) s.bar([x, deck], [x, ys.at(-1) + size / 2]);
      const rails = ys.map((y) => s.bar([xs[0], y], [xs.at(-1), y]));
      for (let i = 0; i < across; i++)
        for (let j = 0; j < up; j++) {
          const x = (xs[i] + xs[i + 1]) / 2,
            y = (ys[j] + ys[j + 1]) / 2;
          if ((i + j) % 2) {
            s.lamp(x, ys[j + 1], { look: "circle", pan: d * 15 * (i - 1), tilt: 40 });
            continue;
          }
          const flat = flatOn({ kind: "screen", w, h: w }, rails[j], s.at(x, ys[j]));
          s.put({ ...flat, at: [flat.at[0], y, flat.at[2]], ...((i + j) % 4 ? {} : { shows: "video" }) });
        }
    });
    footlights(list, place, "cross");
    return list;
  },

  // Glass tubes hung at every height, so their ends draw a wave across the
  // stage, with another rising from the floor to meet it.
  wave(place) {
    const { list, space, size, side } = draw(place);
    const { from, to, room, top, slim } = space;
    const gap = slim ? 0.42 : 0.44,
      count = max(5, round((room - 0.7) / gap));
    side((s, d) => {
      const bar = top - size / 2 - 0.03,
        clear = bar - size / 2 - deck;
      for (const x of [from + size / 2, to - size / 2]) s.bar([x, deck], [x, bar]);
      s.bar([from, bar], [to, bar]);
      for (const [i, x] of evenly(from + size + 0.2, to - size - 0.2, count).entries()) {
        const swell = 0.5 + 0.5 * sin((i / (count - 1)) * 1.5 * PI + 0.4);
        const down = clear * mix(0.2, 0.62, swell),
          rise = clear * mix(0.08, 0.26, swell);
        s.tube([x, bar], [x, bar - down], { thick: 0.09 });
        s.put({
          kind: "tube",
          at: s.at(x, deck + 0.02 + rise / 2, 0.35),
          turn: [0, 0, 90],
          long: rise,
          thick: 0.09,
          glow: "wave",
        });
      }
      for (const x of evenly(from + 0.6, to - 0.6, slim ? 2 : 4))
        s.lamp(x, bar, { out: -0.02, look: "wave", tilt: 20, pan: d * 30 });
    });
    footlights(list, place, "wave");
    return list;
  },

  // Square frames one inside another, each nearer the ring than the last, like
  // looking down a tunnel, with a screen at the end of it.
  frames(place) {
    const { list, space, size, side } = draw(place, wings(place).slim ? 0.16 : 0.22);
    const { from, to, top, slim } = space;
    const low = deck + size / 2,
      high = top - size / 2 - 0.05,
      right = to - size / 2,
      left = from + size / 2;
    const count = slim ? 2 : 3,
      deep = slim ? 0.35 : 0.5;
    side((s) => {
      const square = (k) => {
        const share = (k / count) * 0.66,
          mid = [(left + right) / 2, (low + high) / 2];
        const [w, h] = [((right - left) / 2) * (1 - share), ((high - low) / 2) * (1 - share)];
        const z = k * deep - deep * 0.8;
        return [
          [mid[0] - w, mid[1] - h, z],
          [mid[0] + w, mid[1] - h, z],
          [mid[0] + w, mid[1] + h, z],
          [mid[0] - w, mid[1] + h, z],
        ];
      };
      for (let k = 0; k < count; k++) {
        const now = square(k),
          next = k + 1 < count ? square(k + 1) : null;
        now.forEach((a, i) => {
          const b = now[(i + 1) % 4];
          s.bar(a, b);
          s.tube(a, b, { glow: "breathe" });
          // Stays from each corner to the one inside it.
          if (next) s.bar(a, next[i], { thick: 0.16 });
        });
      }
      const [a, , c, e] = square(count - 1);
      const across = s.bar([a[0], (a[1] + c[1]) / 2, a[2]], [c[0], (a[1] + c[1]) / 2, a[2]], { thick: 0.16 });
      const w = floor((c[0] - a[0] - size - 0.1) / 0.25) * 0.25,
        h = floor((c[1] - a[1] - size - 0.1) / 0.25) * 0.25;
      if (w >= 0.5) {
        const flat = flatOn({ kind: "screen", w, h, shows: "video" }, across, across.at);
        const screen = clearOf(flat, list);
        if (screen) s.put(screen);
      }
      for (const x of [a[0] + 0.35, c[0] - 0.35])
        s.lamp(x, e[1], { out: e[2], look: "nod", tilt: 45, size: slim ? 0.6 : 0.8 });
    });
    footlights(list, place, "fan");
    return list;
  },

  // Six-sided cells packed together. Some hold a screen, some a ring of light
  // and some a moving light.
  honeycomb(place) {
    const { list, space, size, side } = draw(place, wings(place).slim ? 0.16 : 0.2);
    const { from, to, room, top, tall, slim } = space;
    const columns = slim || room < 2.6 ? 1.5 : 2;
    // As wide across the points as fits, with every other column half a cell up.
    const r = min((room - size) / (columns === 2 ? 3.5 : 2), (tall - size) / (sin(PI / 3) * 4)),
      high = r * sin(PI / 3);
    const xs = columns === 2 ? [from + size / 2 + r, from + size / 2 + 2.5 * r] : [(from + to) / 2];
    side((s, d) => {
      const drawn = new Set(),
        lit = new Set(),
        cells = [];
      for (const [i, x] of xs.entries())
        for (let j = 0; ; j++) {
          const y = deck + size / 2 + high * (1 + 2 * j + (i % 2));
          if (y + high > top - size / 2) break;
          cells.push([x, y, i + j]);
        }
      // Down to the floor under the raised column.
      if (columns === 2) s.bar([xs[1] + r / 2, deck], [xs[1] + r / 2, deck + high + size / 2]);
      for (const [x, y, kind] of cells) {
        const open = kind % 3 === 1;
        const corner = (n) => [x + r * cos((n * PI) / 3), y + r * sin((n * PI) / 3)];
        for (let n = 0; n < 6; n++) {
          const [a, b] = [corner(n), corner(n + 1)],
            key = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2].map((v) => round(v * 20)).join();
          if (open && !lit.has(key)) s.tube(a, b, { thick: 0.06, glow: "wave" });
          if (open) lit.add(key);
          if (drawn.has(key)) continue;
          drawn.add(key);
          s.bar(a, b);
        }
        if (open) {
          s.lamp(x, y + high, { look: "circle", pan: d * 20, size: slim ? 0.7 : 1 });
          continue;
        }
        const post = s.bar([x, y - high], [x, y + high], { thick: 0.16 });
        const w = floor((r * 1.12) / 0.25) * 0.25;
        s.screen(post, [x, y], w, w, kind % 3 ? { shows: "video" } : {});
      }
    });
    footlights(list, place, "circle");
    return list;
  },

  // Round frames of every size, like bubbles, each with a ring of light in it
  // and moving lights round the biggest.
  circles(place) {
    const { list, space, size, side } = draw(place, wings(place).slim ? 0.16 : 0.24);
    const { from, to, room, top, tall, slim } = space;
    side((s, d) => {
      const most = min(room / 2 - 0.1, slim ? tall / 2 : tall * 0.27);
      const lots = [
        [to - most - 0.05, deck + most + size / 2 + 0.06, most, 0],
        ...(slim
          ? []
          : [
              [from + most * 0.68 + 0.1, deck + tall * 0.6, most * 0.66, 0.35],
              [to - most * 0.55 - 0.1, top - most * 0.55 - 0.2, most * 0.5, 0.1],
              [from + most * 0.4 + 0.1, top - most * 0.38 - 0.25, most * 0.36, -0.2],
            ]),
      ];
      const post = (x, y) => s.bar([x, deck, -0.55], [x, y, -0.55]);
      for (const [i, [x, y, big, out]] of lots.entries()) {
        const r = max(0.6, big);
        s.put({ kind: "hoop", at: s.at(x, y, out), r, thick: size });
        s.put({
          kind: "ring",
          at: s.at(x, y, out + size / 2 + 0.05),
          r: r - 0.01,
          thick: 0.08,
          glow: "breathe",
        });
        s.put({ kind: "ring", at: s.at(x, y, out + size / 2 + 0.05), r: r * 0.72, thick: 0.05, glow: "run" });
        // Each is held from behind by a post of its own, on a bar across it.
        post(x, y);
        const across = s.bar([x - r, y, out], [x + r, y, out], { thick: 0.16 });
        s.bar([x, y, -0.55], [x, y, out], { thick: 0.16 });
        const w = floor((r * 1.02) / 0.25) * 0.25;
        if (w >= 0.5 && i !== 1) s.screen(across, [x, y, out], w, w, i ? {} : { shows: "video" });
        if (i < 2)
          for (const a of evenly(180, 360, slim ? 2 : 4)) {
            const rim = y + r * sin((a * PI) / 180);
            // Nothing hangs down through the deck.
            if (rim < deck + 0.75) continue;
            s.lamp(x + r * cos((a * PI) / 180), rim, {
              out,
              look: i ? "wave" : "circle",
              tilt: 40,
              pan: d * (a - 270) * 0.5,
              size: slim ? 0.6 : 0.8,
            });
          }
      }
    });
    footlights(list, place, "circle");
    return list;
  },

  // Long low screens stacked like lines of writing, each pushed along from the
  // one below, with a tube of light under every one.
  lines(place) {
    const { list, space, size, side } = draw(place);
    const { from, to, room, slim } = space,
      top = space.top - (slim ? 0.5 : 0.65);
    const h = 0.5,
      gap = slim ? 0.42 : 0.62,
      rows = floor((top - deck - 0.6) / (h + gap));
    const w = floor((room * 0.72) / 0.25) * 0.25,
      slack = room - w - 0.1;
    side((s, d) => {
      const posts = [from + room * 0.32, to - room * 0.32].map((x) => s.bar([x, deck], [x, top]));
      for (let i = 0; i < rows; i++) {
        const share = 0.5 + 0.5 * sin(i * 1.25 + 0.3),
          x = from + 0.05 + w / 2 + slack * share,
          y = deck + 0.55 + i * (h + gap);
        const flat = flatOn({ kind: "screen", w, h }, posts[0], s.at(from + room * 0.32, y));
        s.put({ ...flat, at: [d * x, y, flat.at[2]] });
        s.tube([x - w / 2, y - h / 2 - gap * 0.4], [x + w / 2, y - h / 2 - gap * 0.4], { glow: "run" });
      }
      for (const post of [0, 1])
        s.lamp(from + room * (post ? 0.68 : 0.32), top - size / 2, {
          kind: "beam",
          hang: false,
          size: slim ? 0.6 : 0.8,
          pan: d * 90,
          tilt: 20,
          look: "cross",
        });
    });
    footlights(list, place, "sweep");
    return list;
  },

  // Everything leans the same way, as if in a hard wind.
  slant(place) {
    const { list, space, size, side } = draw(place);
    const { from, to, room, top, tall, slim } = space;
    const lean = slim ? 14 : min(18, (atan((room * 0.36) / tall) * 180) / PI),
      long = (tall - 0.25) / cos((lean * PI) / 180),
      shift = (tall - 0.25) * tan((lean * PI) / 180);
    const count = slim ? 3 : max(2, round((room - shift) / 1.05) + 1);
    const feet = evenly(from + size * 0.8, to - shift - size * 0.8, count);
    side((s, d) => {
      for (const [i, x] of feet.entries()) {
        const foot = [x, deck + size * 0.3],
          on = (share) => [x + shift * share, mix(foot[1], top - size / 2 - 0.05, share)];
        const pole = s.bar(foot, on(1));
        if (i % 2) {
          s.tube(on(0.05), on(0.95), { thick: 0.1, glow: "run" });
          s.lamp(...on(0.97), { look: "nod", pan: d * 35, tilt: 40 });
          continue;
        }
        const w = slim ? 0.5 : 0.75,
          h = floor((long * (0.62 - 0.1 * (i % 4))) / 0.5) * 0.5;
        s.screen(pole, on(i % 4 ? 0.36 : 0.62), w, h, { spin: -lean, ...(i % 4 ? { shows: "video" } : {}) });
      }
    });
    footlights(list, place, "wave");
    return list;
  },

  // Screens turned on their corners, on frames that cross behind them.
  diamonds(place) {
    const { list, space, size, side } = draw(place, wings(place).slim ? 0.16 : 0.24);
    const { from, to, room, top, slim } = space;
    const across = slim ? 1 : max(1, round(room / 2.9)),
      cell = (room - size) / across,
      up = max(1, min(4, floor((top - deck - size) / cell)));
    const high = min(cell, (top - deck - size) / up);
    const w = floor((min(cell, high) * 0.6) / 0.25) * 0.25;
    side((s, d) => {
      const x = (i) => from + size / 2 + i * cell,
        y = (j) => deck + size / 2 + j * high;
      for (let i = 0; i < across; i++)
        for (let j = 0; j < up; j++) {
          const one = s.bar([x(i), y(j)], [x(i + 1), y(j + 1)]);
          s.bar([x(i + 1), y(j)], [x(i), y(j + 1)]);
          s.tube([x(i), y(j)], [mix(x(i), x(i + 1), 0.24), mix(y(j), y(j + 1), 0.24)]);
          s.tube([x(i + 1), y(j)], [mix(x(i), x(i + 1), 0.76), mix(y(j), y(j + 1), 0.24)]);
          s.tube([x(i), y(j + 1)], [mix(x(i), x(i + 1), 0.24), mix(y(j), y(j + 1), 0.76)]);
          s.tube([x(i + 1), y(j + 1)], [mix(x(i), x(i + 1), 0.76), mix(y(j), y(j + 1), 0.76)]);
          s.screen(one, [mix(x(i), x(i + 1), 0.5), mix(y(j), y(j + 1), 0.5)], w, w, {
            spin: 45,
            ...((i + j) % 2 ? { shows: "video" } : {}),
          });
        }
      // Upright by the edges, and lights where the frames meet.
      for (const edge of [x(0), x(across)]) s.bar([edge, deck], [edge, y(up) + size / 2]);
      for (let j = 1; j <= up; j++)
        for (let i = 0; i <= across; i++)
          s.lamp(x(i), y(j) - size * 0.2, {
            look: (i + j) % 2 ? "cross" : "circle",
            pan: d * 30,
            tilt: 45,
            size: 0.7,
          });
    });
    footlights(list, place, "cross");
    return list;
  },
};
