// What a show puts at the end of the walk: a ready-made stage or the building's
// own, the kind of ramp and its floor, and where each kind of light and
// decoration goes. Plain numbers and names, free of the renderer. The booking
// page has the same lists, with their descriptions, in arena-layout.js.

import { looks } from "./lamp-plan.mjs";
import { cleanBuild } from "./stage-build.mjs";

// Where each part can go. "all" is every place at once.
export const places = ["off", "ramp", "stage", "overhead", "all"];
export const parts = ["tubes", "lamps", "lasers", "fire", "screens", "struts"];
export const ramps = ["slope", "level", "runway", "high"];
// A raised walkway needs a building long enough for it. Anywhere smaller has a
// runway in its place.
export const longHalls = ["arena", "stadium"];
export const floors = ["house", "steel", "screen", "squares", "lit", "carpet", "boards", "matting"];
// Moving lights down both sides of the ramp: what they shine on, and how they
// move. The movements are the ones every other lamp has.
export const beams = ["off", "ramp", "sky", "both"];
export const moves = looks;

// Each ready-made stage comes with a ramp, a floor and its own lights. A `tall`
// one reaches well over the screen, so the camera takes it from further back. The
// building's own stage keeps the floor that goes with the building. A `round`
// stage draws the front of its deck itself.
export const stages = {
  house: { ramp: "slope", floor: "house", parts: {} },
  // Shapes made of frames, screens, tubes and moving lights, in stage-shapes.mjs.
  chevrons: { ramp: "slope", floor: "squares", beams: "both", moves: "wave", parts: {}, tall: true },
  skyline: { ramp: "slope", floor: "screen", beams: "sky", moves: "fan", parts: {}, tall: true },
  sunburst: { ramp: "runway", floor: "squares", beams: "sky", moves: "fan", parts: {}, tall: true },
  checks: { ramp: "slope", floor: "screen", beams: "ramp", moves: "cross", parts: {}, tall: true },
  wave: { ramp: "slope", floor: "lit", beams: "both", moves: "wave", parts: {}, tall: true },
  frames: { ramp: "slope", floor: "steel", beams: "ramp", moves: "nod", parts: {}, tall: true },
  honeycomb: { ramp: "slope", floor: "squares", beams: "ramp", moves: "circle", parts: {}, tall: true },
  circles: { ramp: "runway", floor: "lit", beams: "sky", moves: "circle", parts: {}, tall: true },
  lines: { ramp: "slope", floor: "steel", beams: "both", moves: "sweep", parts: {}, tall: true },
  slant: { ramp: "slope", floor: "steel", beams: "sky", moves: "cross", parts: {}, tall: true },
  diamonds: { ramp: "slope", floor: "screen", beams: "ramp", moves: "follow", parts: {}, tall: true },
  tunnel: { ramp: "slope", floor: "lit", parts: { tubes: "ramp" } },
  gantry: { ramp: "slope", floor: "steel", parts: { lamps: "overhead", struts: "ramp" } },
  curve: { ramp: "slope", floor: "lit", parts: { screens: "ramp" } },
  towers: { ramp: "slope", floor: "steel", parts: { lasers: "stage", lamps: "ramp" } },
  castle: { ramp: "slope", floor: "boards", parts: { fire: "all" } },
  city: { ramp: "level", floor: "matting", parts: { lamps: "stage" } },
  casino: { ramp: "slope", floor: "carpet", parts: { lamps: "ramp" } },
  coliseum: { ramp: "slope", floor: "carpet", parts: { fire: "ramp", lamps: "stage" } },
  galleon: { ramp: "runway", floor: "boards", parts: { lamps: "ramp" } },
  fair: { ramp: "level", floor: "boards", parts: { tubes: "ramp" } },
  machine: { ramp: "slope", floor: "steel", parts: { fire: "stage", lasers: "overhead" } },
  scrapyard: { ramp: "level", floor: "steel", parts: { fire: "ramp" } },
  crystal: { ramp: "runway", floor: "lit", parts: { lasers: "stage" } },
  screens: { ramp: "runway", floor: "lit", parts: { screens: "ramp", lasers: "overhead" } },
  concert: { ramp: "slope", floor: "steel", parts: {} },
  catwalk: { ramp: "high", floor: "lit", parts: { lamps: "ramp" } },
  bow: { ramp: "slope", floor: "lit", parts: { tubes: "ramp" }, round: true },
  petals: { ramp: "slope", floor: "lit", parts: {}, round: true },
  whirl: { ramp: "runway", floor: "lit", parts: {} },
  shatter: { ramp: "slope", floor: "lit", parts: {}, tall: true },
  wreck: { ramp: "level", floor: "steel", parts: {}, tall: true },
  upside: { ramp: "runway", floor: "carpet", parts: {}, tall: true },
  robots: { ramp: "slope", floor: "steel", parts: {} },
  spider: { ramp: "slope", floor: "steel", parts: {}, tall: true },
  serpent: { ramp: "slope", floor: "matting", parts: {}, tall: true },
  // Laid out like the great television sets, in stage-classics.mjs. The main
  // screen is a `share` of its usual size, so that there is room round it. The
  // giant faces of an entrance stand this many metres lower where the top of the
  // stage would cut across them.
  revs: { ramp: "slope", floor: "steel", beams: "both", moves: "fan", parts: {}, tall: true, share: 0.74 },
  header: {
    ramp: "slope",
    floor: "screen",
    beams: "both",
    moves: "sweep",
    parts: {},
    tall: true,
    share: 0.74,
    faces: 1,
  },
  ovals: {
    ramp: "slope",
    floor: "squares",
    beams: "ramp",
    moves: "circle",
    parts: {},
    tall: true,
    share: 0.72,
  },
  quarters: {
    ramp: "slope",
    floor: "steel",
    beams: "both",
    moves: "follow",
    parts: {},
    tall: true,
    share: 0.72,
  },
  split: { ramp: "slope", floor: "screen", beams: "sky", moves: "cross", parts: {}, tall: true, share: 0.74 },
  pixels: {
    ramp: "slope",
    floor: "squares",
    beams: "ramp",
    moves: "wave",
    parts: {},
    tall: true,
    share: 0.72,
  },
  tunnels: {
    ramp: "slope",
    floor: "lit",
    beams: "both",
    moves: "circle",
    parts: {},
    tall: true,
    share: 0.78,
  },
  letters: { ramp: "slope", floor: "steel", beams: "ramp", moves: "nod", parts: {}, tall: true, share: 0.78 },
  // One for each big event, in event-stages.mjs. The emblem of the event is over
  // the door, as its `crest`, and the screens are at the sides.
  ...Object.fromEntries(
    [
      ["targets", "slope", "boards", "both", "cross"],
      ["glassjaw", "slope", "lit", "sky", "nod"],
      ["lighthouse", "runway", "boards", "sky", "circle"],
      ["blackice", "slope", "lit", "ramp", "sweep"],
      ["snowflake", "slope", "lit", "sky", "wave"],
      ["shipsbow", "slope", "steel", "both", "sweep"],
      ["masks", "slope", "squares", "both", "circle"],
      ["volcano", "slope", "matting", "ramp", "fan"],
      ["eclipse", "runway", "squares", "sky", "circle"],
      ["parachutes", "slope", "matting", "sky", "sweep"],
      ["scales", "slope", "carpet", "ramp", "nod"],
      ["shockwave", "slope", "screen", "both", "wave"],
      ["whitewind", "slope", "lit", "off", "wave"],
      ["raisedfist", "slope", "boards", "ramp", "cross"],
      ["thermometer", "slope", "lit", "sky", "nod"],
      ["tavern", "level", "boards", "ramp", "sweep"],
      ["padlock", "slope", "steel", "both", "cross"],
      ["clock", "slope", "steel", "both", "circle"],
      ["anvil", "slope", "steel", "ramp", "nod"],
      ["wreckingball", "slope", "steel", "both", "follow"],
      ["furnace", "slope", "steel", "both", "fan"],
      ["corner", "slope", "carpet", "ramp", "cross"],
      ["curtain", "slope", "carpet", "ramp", "fan"],
      ["giants", "slope", "matting", "both", "sweep"],
      ["countdown", "slope", "squares", "ramp", "follow"],
      ["cards", "slope", "carpet", "ramp", "circle"],
      ["matches", "slope", "boards", "both", "nod"],
      ["swords", "slope", "matting", "off", "cross"],
      ["carnival", "level", "squares", "ramp", "circle"],
      ["crown", "slope", "carpet", "both", "fan"],
      ["taiko", "slope", "boards", "both", "nod"],
      ["typhoon", "slope", "screen", "sky", "circle"],
      ["bell", "runway", "boards", "both", "sweep"],
      ["bluefire", "slope", "lit", "ramp", "wave"],
      ["neontiger", "slope", "squares", "both", "cross"],
      ["goblin", "slope", "matting", "sky", "circle"],
      ["jade", "slope", "lit", "ramp", "wave"],
      ["dragon", "slope", "screen", "sky", "circle"],
      ["lanterns", "runway", "carpet", "both", "sweep"],
      ["wardrums", "slope", "matting", "both", "nod"],
      ["hardrain", "slope", "screen", "sky", "wave"],
      ["elephant", "slope", "carpet", "both", "fan"],
      ["craneyard", "level", "steel", "ramp", "follow"],
      ["windpump", "slope", "boards", "sky", "sweep"],
      ["scorched", "slope", "matting", "both", "fan"],
      ["goalposts", "level", "matting", "off", "cross"],
      ["owl", "slope", "boards", "off", "circle"],
      ["faultline", "slope", "matting", "ramp", "nod"],
      ["goldmine", "level", "boards", "ramp", "sweep"],
      ["hail", "slope", "steel", "sky", "cross"],
      ["bigbolt", "slope", "lit", "both", "wave"],
      ["hotsun", "slope", "matting", "ramp", "fan"],
      ["tablets", "slope", "matting", "ramp", "nod"],
      ["pharaoh", "slope", "carpet", "both", "sweep"],
      ["loudhailer", "slope", "squares", "ramp", "wave"],
      ["powercut", "slope", "steel", "off", "follow"],
      ["beads", "slope", "carpet", "both", "circle"],
      ["falcon", "slope", "matting", "both", "sweep"],
      ["vertigo", "slope", "squares", "sky", "circle"],
      ["domes", "slope", "carpet", "both", "fan"],
    ].map(([id, ramp, floor, beams, moves]) => [id, { ramp, floor, beams, moves, parts: {}, crest: true }]),
  ),
};

// A show may have a stage of the promotion's own, put together in the Arena
// Workshop. The show names it, and the designs are kept once, with the career.
const designOf = ({ stage, design, build }) =>
  stage === "custom" ? cleanBuild(build ?? globalThis.window?.RingmasterStageDesigns?.get(design)) : null;

const own = (map, key) => (typeof key === "string" && Object.hasOwn(map, key) ? key : undefined);

// Everything about a show's stage, with anything not chosen filled in from the
// ready-made design. A show saved before there was a choice has the house stage.
export function stagePlan(show, tier = show?.venueTier) {
  const chosen = show?.arena ?? {};
  const id = own(stages, chosen.stage) ?? "house",
    build = designOf(chosen),
    usual = build ? { ramp: "slope", floor: "house", ...build, parts: {} } : stages[id];
  const floor = floors.includes(chosen.floor) ? chosen.floor : usual.floor;
  const spots = Object.fromEntries(
    parts.map((part) => {
      const place = chosen.parts?.[part];
      return [part, places.includes(place) ? place : (usual.parts[part] ?? "off")];
    }),
  );
  const ramp = ramps.includes(chosen.ramp) ? chosen.ramp : usual.ramp;
  return {
    id: build ? "custom" : id,
    ...(build ? { build } : {}),
    ramp: ramp === "high" && tier && !longHalls.includes(tier) ? "runway" : ramp,
    // The building's own floor is for the room to say.
    floor: floor === "house" ? null : floor,
    round: Boolean(usual.round),
    crest: Boolean(usual.crest),
    share: usual.share ?? 1,
    faces: usual.faces ?? 0,
    tall: Boolean(build ? build.pieces.some(({ over, at }) => !over && at[1] > 9) : usual.tall),
    parts: spots,
    beams: beams.includes(chosen.beams) ? chosen.beams : (usual.beams ?? "off"),
    moves: moves.includes(chosen.moves) ? chosen.moves : (usual.moves ?? "sweep"),
  };
}
export const isAt = (plan, part, place) => plan.parts[part] === place || plan.parts[part] === "all";
