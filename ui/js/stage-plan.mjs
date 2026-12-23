// What a show puts at the end of the walk: a ready-made stage or the building's
// own, the kind of ramp and its floor, and where each kind of light and
// decoration goes. Plain numbers and names, free of the renderer. The booking
// page has the same lists, with their descriptions, in arena-layout.js.

import { cleanBuild } from "./stage-build.mjs";

// Where each part can go. "all" is every place at once.
export const places = ["off", "ramp", "stage", "overhead", "all"];
export const parts = ["tubes", "lamps", "lasers", "fire", "screens", "struts"];
export const ramps = ["slope", "level", "runway", "high"];
// A raised walkway needs a building long enough for it. Anywhere smaller has a
// runway in its place.
export const longHalls = ["arena", "stadium"];
export const floors = ["house", "steel", "carpet", "boards", "matting", "lit"];

// Each ready-made stage comes with a ramp, a floor and its own lights. A `tall`
// one reaches well over the screen, so the camera takes it from further back. The
// building's own stage keeps the floor that goes with the building. A `round`
// stage draws the front of its deck itself.
export const stages = {
  house: { ramp: "slope", floor: "house", parts: {} },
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
  robots: { ramp: "slope", floor: "steel", parts: {} },
  spider: { ramp: "slope", floor: "steel", parts: {}, tall: true },
  whirl: { ramp: "runway", floor: "lit", parts: {} },
  shatter: { ramp: "slope", floor: "lit", parts: {}, tall: true },
  wreck: { ramp: "level", floor: "steel", parts: {}, tall: true },
  serpent: { ramp: "slope", floor: "matting", parts: {}, tall: true },
  upside: { ramp: "runway", floor: "carpet", parts: {}, tall: true },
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
    usual = stages[id],
    build = designOf(chosen);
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
    tall: Boolean(build ? build.pieces.some(({ over, at }) => !over && at[1] > 9) : usual.tall),
    parts: spots,
  };
}
export const isAt = (plan, part, place) => plan.parts[part] === place || plan.parts[part] === "all";
