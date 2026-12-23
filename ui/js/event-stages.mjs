// The stages built for one big event each: the event's emblem cut from thick
// sheet over the door, screens on frames to either side of it, and scenery that
// goes with the name. event-scenery.mjs has the scenery. Any show may use any
// of them, and each fits every building, from a school gym to a stadium.
//
// `place` is what ringside-stages.mjs gives every stage. With one of these the
// emblem takes the main screen's place, so `screen` is half as wide as the
// emblem and `top` is its upper edge.
import { between, clearOf, flatOn, front } from "./stage-build.mjs";
import { deck, sign, spread } from "./stage-props.mjs";
import { scenery } from "./event-scenery.mjs";

const { PI, max, min, floor, round } = Math;
export const both = (draw) => [-1, 1].forEach(draw);

// Each stage with the emblem it carries. `wall` is what the front of the
// doorway is made of, `look` how the lamps move and `screens` how the screens
// at each side are set out.
const set = (event, wall, finish, look = "fan", screens = "wide") => ({ event, wall, finish, look, screens });
export const eventSets = {
  targets: set("us-first", 0x3a2a22, "planks", "cross"),
  glassjaw: set("us-second", 0x16222c, "crystal", "nod", "twin"),
  lighthouse: set("us-finale", 0x4b3a2c, "planks", "circle"),
  blackice: set("ca-first", 0x141b2a, "stone", "sweep"),
  snowflake: set("ca-second", 0x5f7f9f, "plain", "wave", "twin"),
  shipsbow: set("ca-finale", 0x4a5c6c, "steel", "sweep"),
  masks: set("mx-first", 0x7a2350, "plain", "circle", "twin"),
  volcano: set("mx-second", 0x2a1d1a, "stone", "fan"),
  eclipse: set("mx-finale", 0x2a1c44, "plain", "circle"),
  parachutes: set("br-first", 0x33506e, "cloth", "sweep"),
  scales: set("br-second", 0x174c37, "stone", "nod", "twin"),
  shockwave: set("br-finale", 0x121a30, "steel", "wave"),
  whitewind: set("ar-first", 0x9fb2c4, "plain", "wave"),
  raisedfist: set("ar-second", 0x5a5148, "brick", "cross"),
  thermometer: set("ar-finale", 0x86a5c4, "plain", "nod", "twin"),
  tavern: set("gb-first", 0x5b3a20, "planks", "sweep"),
  padlock: set("gb-second", 0x39424f, "steel", "cross"),
  clock: set("gb-finale", 0x5a4224, "steel", "circle"),
  anvil: set("de-first", 0x3f4854, "steel", "nod"),
  wreckingball: set("de-second", 0x8a4a34, "brick", "follow"),
  furnace: set("de-finale", 0x5c2f22, "brick", "fan"),
  corner: set("fr-first", 0x23376e, "cloth", "cross"),
  curtain: set("fr-second", 0x8a1524, "cloth", "fan"),
  giants: set("fr-finale", 0x6d7078, "stone", "sweep"),
  countdown: set("es-first", 0x2b1d20, "steel", "follow"),
  cards: set("es-second", 0x14523a, "cloth", "circle", "twin"),
  matches: set("es-finale", 0x6b3a22, "planks", "nod"),
  swords: set("it-first", 0x77706a, "stone", "cross"),
  carnival: set("it-second", 0x5a2a78, "cloth", "circle", "twin"),
  crown: set("it-finale", 0x4a2470, "cloth", "fan"),
  taiko: set("jp-first", 0x5c2018, "planks", "nod"),
  typhoon: set("jp-second", 0x3a1218, "plain", "circle"),
  bell: set("jp-finale", 0x4c2c1c, "planks", "sweep"),
  bluefire: set("kr-first", 0x101c3c, "stone", "wave"),
  neontiger: set("kr-second", 0x1b1226, "steel", "cross", "twin"),
  goblin: set("kr-finale", 0x26351f, "stone", "circle"),
  jade: set("cn-first", 0x1d5a48, "stone", "wave"),
  dragon: set("cn-second", 0x1f2a66, "plain", "circle"),
  lanterns: set("cn-finale", 0x8a1a18, "planks", "sweep"),
  wardrums: set("in-first", 0x7a3a1c, "stone", "nod"),
  hardrain: set("in-second", 0x32404f, "steel", "wave"),
  elephant: set("in-finale", 0x3b2a5c, "stone", "fan"),
  craneyard: set("au-first", 0x7d4a26, "rust", "follow"),
  windpump: set("au-second", 0x8c4a24, "rust", "sweep"),
  scorched: set("au-finale", 0x3a2018, "stone", "fan"),
  goalposts: set("nz-first", 0x1f5a34, "cloth", "cross"),
  owl: set("nz-second", 0x2a2446, "planks", "circle"),
  faultline: set("nz-finale", 0x4d565e, "stone", "nod"),
  goldmine: set("za-first", 0x5e4026, "planks", "sweep"),
  hail: set("za-second", 0x5f7893, "steel", "cross"),
  bigbolt: set("za-finale", 0x1c1838, "steel", "wave"),
  hotsun: set("eg-first", 0xb87f3e, "stone", "fan"),
  tablets: set("eg-second", 0x8a7352, "stone", "nod"),
  pharaoh: set("eg-finale", 0xa88346, "stone", "sweep", "twin"),
  loudhailer: set("ng-first", 0x431c38, "steel", "wave"),
  powercut: set("ng-second", 0x26303a, "steel", "follow"),
  beads: set("ng-finale", 0x1e3f8a, "cloth", "circle", "twin"),
  falcon: set("ae-first", 0x8a6236, "stone", "sweep"),
  vertigo: set("ae-second", 0x241a48, "plain", "circle", "twin"),
  domes: set("ae-finale", 0xb08a48, "stone", "fan"),
};
export const stageOfEvent = Object.fromEntries(
  Object.entries(eventSets).map(([id, { event }]) => [event, id]),
);

// Half the width of the emblem: as large as the ceiling and the deck allow.
const header = 3.71;
export const crestSize = (ceiling, wide) => max(1.3, min((ceiling - header - 0.25) / 2, wide * 0.42));

// Where everything goes. `from` and `to` are the ends of the clear deck beside
// the doorway, and `under` is how high scenery there can be without covering
// a screen.
export function measure(place, { screens }) {
  const { wide, portal, screen: r, top, hired } = place;
  const from = portal + 0.2,
    to = wide + 0.55,
    left = r + 0.38,
    room = to - left;
  const across = (w) => floor(w / 0.25) * 0.25;
  const upright = screens === "twin" && hired;
  const w = upright ? across((room - 0.2) / 2) : across(room),
    h = upright ? min((w * 16) / 9, top - 3.95) : w * (hired ? 9 / 16 : 0.436);
  const middle = min(
    top - h / 2,
    max(header + 0.12 + h / 2, header + (top - header) * (upright ? 0.55 : 0.64)),
  );
  const lots = upright ? [left + w / 2, to - w / 2] : [(left + to) / 2];
  return {
    r,
    crest: header + r,
    from,
    to,
    mid: (from + to) / 2,
    room: to - from,
    // One in an arena, less in anything smaller.
    k: min(1.2, (to - from) / 4.7),
    under: middle - h / 2 - 0.2,
    left,
    panels: lots.map((x) => ({ x, y: middle, w: upright ? (h * 9) / 16 : w, h })),
    upright,
    xs: (count, spare = 0.35) => spread(from + spare, to - spare, count),
    // Nothing `half` as wide as that goes over the end of the stage.
    keep: (x, half) => min(x, wide + 0.9 - half),
    many: (gap, least = 1) => max(least, round((to - from) / gap)),
  };
}

// The frames, the screens on them and the lamps.
export function rig(place, plan) {
  const at = measure(place, plan),
    list = [],
    { r, crest, left, to, panels } = at;
  const small = at.k < 0.75,
    size = small ? 0.2 : 0.3,
    back = -17.35;
  const bar = (a, b, thick = size) => {
    const piece = between(a, b, { kind: "truss", thick });
    list.push(piece);
    return piece;
  };
  // Two posts behind the doorway hold the emblem up.
  const hold = max(2.05, r * 0.6);
  both((d) => bar([d * hold, deck, back], [d * hold, crest + r * 0.45, back]));
  for (const y of [crest - r * 0.4, crest + r * 0.4]) bar([-hold, y, back], [hold, y, back]);
  const { y, h } = panels[0],
    ends = [max(left + 0.25, hold + size + 0.3), to - size / 2 - 0.02];
  both((d) => {
    const head = y + h / 2;
    for (const x of ends) bar([d * x, deck, back], [d * x, head, back]);
    const rail = bar([d * ends[0], y, back], [d * ends[1], y, back]);
    bar([d * ends[0], head - size / 2, back], [d * ends[1], head - size / 2, back]);
    for (const { x, w } of panels) {
      const flat = flatOn(
        { kind: "screen", w, h, shows: "video", ...(place.hired ? {} : { board: true }) },
        rail,
        [d * x, y, back],
      );
      const screen = clearOf(flat, list);
      if (screen) list.push(screen);
    }
    // Lamps along the top of the frame, and along the front of the deck.
    const lamps = small ? 2 : 3;
    for (const x of spread(ends[0] + 0.3, ends[1] - 0.3, lamps))
      list.push({
        kind: "mover",
        at: [d * x, head + 0.01, back],
        hang: false,
        size: small ? 0.7 : 1,
        pan: d * 60,
        tilt: 26,
        look: plan.look,
      });
    for (const x of spread(2.7, place.wide - 0.45, small ? 2 : 4))
      list.push({
        kind: "mover",
        at: [d * x, deck, front - 0.32],
        hang: false,
        size: small ? 0.7 : 0.9,
        pan: d * 62,
        tilt: 24,
        look: plan.look,
      });
  });
  return list;
}

// The doorway, the emblem and the scenery.
export function dress(kit, place, id) {
  const plan = eventSets[id],
    at = measure(place, plan);
  const { portal, a, b } = place,
    { r, crest } = at;
  const more = { finish: plan.finish, ...(plan.finish === "crystal" ? { tinted: 0.4 } : {}) };
  if (plan.finish === "cloth") kit.stripes(0.3);
  // A stage built of screens has a wall of them behind it, up to the top of the
  // emblem, with a gap where the doorway is.
  if (place.built === "all") {
    const wall = (x, y, w, h) => kit.box(x, y, -17.62, w, h, 0.08, 0x0c1220, { finish: "backing" });
    both((d) => wall((d * (at.to + 1.77)) / 2, (deck + place.top) / 2, at.to - 1.77, place.top - deck));
    wall(0, (3.41 + place.top) / 2, 3.54, place.top - 3.41);
  }
  both((d) => {
    kit.box(
      (d * (1.77 + portal)) / 2,
      (deck + 3.41) / 2,
      -16.76,
      portal - 1.77,
      3.41 - deck,
      0.62,
      plan.wall,
      more,
    );
    kit.box(d * 1.82, (deck + 3.41) / 2, -16.38, 0.16, 3.41 - deck, 0.16, a, { glow: 0.5 });
  });
  kit.box(0, 3.56, -16.37, 2 * portal, 0.3, 0.06, plan.wall, more);
  kit.box(0, 3.41, -16.33, 3.8, 0.05, 0.05, a, { glow: 0.9 });
  sign(kit, plan.event, { y: crest, z: -17.18, r, a, b, depth: min(0.34, 0.12 + r * 0.06) });
  scenery[id](kit, { ...place, ...at, id: plan.event, PI });
}
