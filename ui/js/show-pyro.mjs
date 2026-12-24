// The fireworks that open a show. A plan lists what fires, where and when, and
// every spark is worked out from the plan alone: where it starts, how fast it
// leaves and how it slows and falls. The 3D arena and the match cards draw the
// same sparks, and a seek or a pause shows the same picture as playback.
//
// Positions are metres in the hall: the ring is at the middle, the stage is
// down -z and y is measured from the canvas.

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x, a, b) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const tau = 2 * Math.PI;
export const gravity = 9.81;

const gold = [1, 0.7, 0.28],
  silver = [1, 0.94, 0.84],
  amber = [1, 0.5, 0.16];

// How big a night it is: a training school's roof is too low for any, and a
// special event in a stadium uses the sky.
export const pyroSize = { school: 0, hall: 1, fieldhouse: 2, theatre: 2, arena: 3, stadium: 4 };
// The displays a show can pay for (FIREWORKS in arena-layout.js), by size.
export const displays = ["none", "small", "big", "full", "sky"];
// What a show fires: the display it chose, if the building has the height for it.
// A show from before there was a choice has all that its building can take.
export function displaySize({ venueTier, arena }) {
  const most = pyroSize[venueTier] ?? 1,
    chosen = displays.indexOf(arena?.fireworks);
  return chosen < 0 ? most : Math.min(most, chosen);
}

// What each size fires. `place` gives the room: `deck` and `front` for the
// stage floor and its front edge, `half` its half width, `back` the wall of the
// set, `top` the highest edge of the screen (`falls` when a curtain can hang from
// it), `sky` the height the shells over an open stage are measured from, `roof`
// the ceiling, `ramp(z)` its height, `end` where it meets ringside and `posts`
// the tops of the ring posts.
export function pyroPlan(size, place, colour = gold) {
  if (!size) return [];
  const { deck, front, half, back, top, sky = top, roof, ramp, end, posts, falls = true } = place;
  const room = (height) => Math.min(height, roof - 0.7 - deck);
  const plan = [];
  const add = (kind, at, x, y, z, more) => plan.push({ kind, at, x, y, z, ...more });
  // Fountains along the front of the stage, clear of the door.
  const row = (at, count, height, length, tone = gold) => {
    for (let i = 0; i < count; i++) {
      const u = (Math.floor(i / 2) + 0.5) / (count / 2);
      const x = (i % 2 ? 1 : -1) * (1.75 + (half - 2.1) * u);
      add("gerb", at + 0.05 * Math.floor(i / 2), x, deck, front, { height: room(height), length, tone });
    }
  };
  // Shots from both ends of the stage that cross over the door.
  const fan = (at, count, height, gap) => {
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1,
        k = Math.floor(i / 2) / Math.max(1, count / 2 - 1);
      add("comet", at + gap * Math.floor(i / 2), side * (half - 0.5), deck + 0.2, front - 0.5, {
        height: room(height) * (0.72 + 0.28 * k),
        across: -side * half * (0.5 + 0.9 * k),
        tone: colour,
      });
    }
  };
  if (size === 1) {
    row(0.9, 4, 2.6, 1.7);
    fan(2.7, 6, 2.8, 0.22);
    return plan;
  }
  // The curtain pours from the top of the set across the whole of it.
  const curtain = (at, length) =>
    falls && add("curtain", at, 0, top, back + 0.6, { half: half - 0.4, length, floor: deck });
  if (size === 2) {
    row(0.8, 6, 4.4, 2);
    fan(3.1, 8, 5, 0.18);
    curtain(3.7, 2.1);
    row(5, 6, 3.6, 1.1, silver);
    return plan;
  }
  const chase = (at, gap) => {
    const steps = Math.round((end - front - 1.4) / 1.55);
    for (let i = 0; i < steps; i++) {
      const z = front + 1.1 + i * 1.55;
      for (const side of [-1, 1])
        add("gerb", at + gap * i, side * 2.05, ramp(z), z, { height: room(2.6), length: 0.85, tone: silver });
    }
    return at + gap * steps;
  };
  const jets = (at, length) => {
    for (const [x, y, z] of posts) add("gerb", at, x, y, z, { height: 3.4, length, tone: gold, out: 1.7 });
  };
  // Shells climb and open. `far` ones are for the sky over an open-air stage.
  const shells = (at, count, gap, far) => {
    for (let i = 0; i < count; i++) {
      const u = (((i * 0.618) % 1) - 0.5) * 2;
      const tone = [colour, gold, silver][i % 3];
      if (far)
        add(
          "shell",
          at + gap * i,
          u * (half + 12),
          sky + 15 + 9 * ((i * 0.382) % 1),
          back - 12 - 9 * ((i * 0.77) % 1),
          {
            size: 12,
            tone,
            from: deck,
          },
        );
      else {
        const y = Math.min(top + 1.6, roof - 2.3) - 1.2 * ((i * 0.382) % 1);
        add("shell", at + gap * i, u * (half + 0.5), y, front - 0.3 - 0.8 * ((i * 0.77) % 1), {
          size: 2.3,
          tone,
          from: deck,
        });
      }
    }
  };
  const open = size === 4;
  row(0.8, 8, 5.4, 2.4);
  if (open) shells(1.5, 6, 0.42, true);
  chase(2.3, open ? 0.09 : 0.16);
  // The stage from the ramp.
  const b = shotStarts(size);
  fan(b[1] + 0.3, 16, 6.4, 0.13);
  curtain(b[1] + 0.8, 2.4);
  shells(b[1] + 1.2, open ? 7 : 5, 0.36, open);
  // The ring from ringside.
  jets(b[2] + 0.5, 2);
  row(b[2] + 0.9, 8, 4, 1.6, amber);
  // Everything at once.
  row(b[3] + 0.4, 10, 5.6, 2.6);
  fan(b[3] + 0.7, 16, 6.8, 0.12);
  jets(b[3] + 1, 1.8);
  shells(b[3] + 0.8, open ? 13 : 9, open ? 0.24 : 0.22, open);
  curtain(b[3] + 1.3, 2.2);
  return plan.sort((x, y) => x.at - y.at);
}

// When each picture of the arena starts, by the size of the night, ending with
// how long it all takes.
export const shotStarts = (size) =>
  [
    [0, 4.2],
    [0, 2.5, 5.4],
    [0, 3, 7.4],
    [0, 3.6, 7, 10, 14.2],
    [0, 4.4, 8, 11, 16],
  ][size];

// Small and repeatable noise.
function dice(seed) {
  let h = (seed * 2654435761) >>> 0 || 1;
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
}

// Every spark of a plan in flat arrays. `share` thins them out for a slower
// screen.
export function sparks(plan, share = 1) {
  const list = [];
  plan.forEach((one, n) => {
    const roll = dice(n + 11);
    const put = (at, origin, speed, life, drag, fall, tone, wide) =>
      list.push({ at, origin, speed, life, drag, fall, tone, wide });
    const { kind, at, x, y, z, tone } = one;
    const dim = (by, warm = 0) =>
      tone.map((v, i) => clamp(v * by + warm * (i === 0 ? 0.4 : i === 1 ? 0.2 : 0.05)));
    if (kind === "gerb") {
      const count = Math.round(300 * one.length * share * Math.sqrt(one.height / 3));
      // Fast enough to reach the height against the drag of the air.
      const lift = Math.sqrt(2 * gravity * one.height) * 1.14;
      const away = one.out ? Math.atan2(x, z) : 0;
      for (let i = 0; i < count; i++) {
        const turn = roll() * tau,
          open = 0.13 * lift * Math.sqrt(roll()) * 0.6;
        const up = lift * (0.62 + 0.38 * roll());
        const lean = one.out ? one.out * (0.6 + 0.6 * roll()) : 0;
        put(
          at + one.length * roll(),
          [x, y, z],
          [Math.cos(turn) * open + Math.sin(away) * lean, up, Math.sin(turn) * open + Math.cos(away) * lean],
          0.5 + (up / gravity) * (0.75 + 0.5 * roll()),
          0.25,
          gravity,
          dim(0.7 + 0.3 * roll(), 0.25 * roll()),
          0.02,
        );
      }
    } else if (kind === "comet") {
      const up = Math.sqrt(2 * gravity * one.height),
        life = (up / gravity) * 1.18,
        across = one.across / life;
      put(at, [x, y, z], [across, up, 0.3], life, 0.02, gravity, dim(1), 0.085);
      const shed = Math.round(90 * share);
      for (let i = 0; i < shed; i++) {
        const t = (i / shed) * life * 0.94;
        put(
          at + t,
          [x + across * t, y + up * t - (gravity / 2) * t * t, z + 0.3 * t],
          [
            across * 0.16 + (roll() - 0.5) * 0.7,
            (up - gravity * t) * 0.14 + (roll() - 0.5) * 0.5,
            (roll() - 0.5) * 0.7,
          ],
          0.35 + 0.45 * roll(),
          1.2,
          3.2,
          dim(0.75 + 0.25 * roll(), 0.2),
          0.024,
        );
      }
    } else if (kind === "curtain") {
      const count = Math.round(1100 * one.length * share);
      const drop = y - one.floor;
      for (let i = 0; i < count; i++) {
        // A row of nozzles, whose strands fray on the way down.
        const strand = Math.floor(roll() * 44) + 0.5;
        put(
          at + one.length * roll(),
          [(strand / 22 - 1) * one.half, y, z],
          [(roll() - 0.5) * 0.28, -0.7 - 0.6 * roll(), (roll() - 0.2) * 0.4],
          Math.min(1.7, 0.45 * drop) * (0.65 + 0.35 * roll()),
          1.5,
          6.5,
          [1, 0.72 + 0.18 * roll(), 0.34 + 0.24 * roll()],
          0.02,
        );
      }
    } else if (kind === "shell") {
      const big = one.size > 4;
      // It climbs for most of a second, slowing to a stop where it opens.
      const rise = big ? 1.3 : 0.7,
        climb = y - one.from;
      put(
        at,
        [x * 0.9, one.from, z],
        [(x * 0.1) / rise, (2 * climb) / rise, 0],
        rise,
        0.001,
        (2 * climb) / rise ** 2,
        dim(0.6, 0.3),
        big ? 0.07 : 0.025,
      );
      const count = Math.round((big ? 420 : 260) * share);
      const drag = big ? 1.5 : 2.4;
      for (let i = 0; i < count; i++) {
        // Even over the sphere, with a little unevenness in the speed. One in
        // three stays close in and burns gold.
        const h = 1 - (2 * (i + 0.5)) / count,
          r = Math.sqrt(1 - h * h),
          a = i * 2.39996,
          heart = i % 3 === 0;
        const v = one.size * drag * (heart ? 0.45 : 0.86 + 0.14 * roll());
        put(
          at + rise,
          [x, y, z],
          [r * Math.cos(a) * v, h * v, r * Math.sin(a) * v],
          (big ? 2.3 : 1.25) * (0.75 + 0.25 * roll()),
          drag,
          big ? 2.6 : 2.2,
          heart ? [1, 0.82, 0.5] : dim(0.85 + 0.15 * roll(), 0.15 * roll()),
          big ? 0.17 : 0.035,
        );
      }
    }
  });
  return list.sort((a, b) => a.at - b.at);
}

// The soft light round the sparks: a column over each fountain, a sheet behind
// the curtain and a ball in the heart of each shell. They swell and sink over
// most of a second, so nothing here flashes.
export function glows(plan) {
  return plan.flatMap((one) => {
    const { kind, at, x, y, z, tone, length = 0 } = one;
    if (kind === "gerb")
      return [
        { shape: 0, at, stay: length, x, y, z, w: 0.34 + 0.05 * one.height, h: one.height * 0.92, tone },
      ];
    if (kind === "curtain")
      return [
        {
          shape: 1,
          at,
          stay: length,
          x,
          y,
          z: z - 0.1,
          w: 2 * one.half,
          h: Math.min(3.2, (y - one.floor) * 0.6),
          tone: [1, 0.72, 0.36],
        },
      ];
    if (kind === "shell") {
      const big = one.size > 4;
      return [
        {
          shape: 2,
          at: at + (big ? 1.3 : 0.7),
          stay: 0.35,
          x,
          y,
          z,
          w: one.size * 1.7,
          h: one.size * 1.7,
          tone,
        },
      ];
    }
    return [];
  });
}

// Where a spark is `age` seconds after it was lit, or null before and after.
export function sparkAt({ origin, speed, drag, fall }, age) {
  const e = (1 - Math.exp(-drag * age)) / drag;
  return [
    origin[0] + speed[0] * e,
    origin[1] + speed[1] * e - (fall * (age - e)) / drag,
    origin[2] + speed[2] * e,
  ];
}
// How bright it is through its life, from 0 to 1. It lights quickly, holds and
// burns out.
export const sparkGlow = (u) => (u <= 0 || u >= 1 ? 0 : smooth(u, 0, 0.05) * (1 - u ** 3) * (1 - 0.35 * u));

// How much the whole hall is lit by them. It swells and sinks slowly, however
// many go off, so the crowd is never lit by a flash.
export function pyroGlow(plan, t) {
  let sum = 0;
  for (const { kind, at, length = 0, size = 1 } of plan) {
    const start = at + (kind === "shell" ? (size > 4 ? 1.3 : 0.7) : 0),
      stay = kind === "gerb" || kind === "curtain" ? length : 0.4;
    const share = { gerb: 0.13, comet: 0.05, curtain: 0.4, shell: size > 4 ? 0.3 : 0.16 }[kind];
    sum +=
      share * smooth(t, start - 0.2, start + 0.8) * (1 - smooth(t, start + stay + 0.3, start + stay + 1.9));
  }
  return 1 - Math.exp(-1.3 * sum);
}

// The bangs that go with it: one for each salvo rather than each tube.
export function pyroSounds(plan) {
  const out = [];
  for (const { kind, at, size = 1, height = 1 } of plan) {
    const when = at + (kind === "shell" ? (size > 4 ? 1.3 : 0.7) : 0);
    if (kind === "curtain") continue;
    const near = out.findLast((one) => Math.abs(one.at - when) < 0.24);
    const gain = kind === "shell" ? (size > 4 ? 1 : 0.7) : Math.min(0.9, 0.3 + height * 0.1);
    if (near) near.gain = Math.max(near.gain, gain);
    else out.push({ at: when, gain });
  }
  return out.sort((a, b) => a.at - b.at);
}
