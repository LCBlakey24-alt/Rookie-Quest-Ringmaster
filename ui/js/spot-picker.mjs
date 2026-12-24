// Putting sponsors round a ring by pointing at it. A picture of the ring from above
// has a button on every place that can carry a name, and there is one button for
// each whole set of places. Pick a brand, then a place. A place that already has
// that brand gives it up. Whoever uses this keeps the choice and draws the picture.
import { spotsOn } from "./ring-spots.mjs";
import { matSizes } from "./sponsor-prints.mjs";

const sets = {
  middle: "Middle",
  corner: "Every corner",
  side: "Every side",
  apron: "Every apron side",
  pad: "All the pads",
  post: "Every post",
};
const one = {
  middle: "the middle",
  corner: "corner",
  side: "side",
  apron: "apron side",
  pad: "the pads on corner",
  post: "post",
};

// How far out each kind of place is in the picture, in the shape's own units.
export function farOut(shape, spots = []) {
  const sizes = matSizes(shape, spots);
  return {
    middle: 0,
    corner: sizes.corner.foot + sizes.corner.deep / 2,
    side: sizes.side.from,
    apron: shape.apothem * 1.21,
    pad: shape.out + shape.apothem * 0.04,
    post: shape.out + shape.apothem * 0.24,
  };
}

/*
  `root` takes the controls and `picture` is the box round the canvas. `state()`
  gives what there is now: the ring's `shape`, the `kinds` of place on offer, the
  `brands` as { id, name }, who has each spot as `owners`, and `across`, the width
  of the picture in the shape's units. `change(owners)` saves a new set and may
  answer with a line to show.
*/
export function spotPicker(root, picture, { state, change, label = "Sponsor to place" }) {
  root.innerHTML = `<label>${label} <select data-spot-brand></select></label><div class="spot-sets" role="group" aria-label="Whole sets of places"></div><p class="small" data-spot-note role="status"></p>`;
  const choice = root.querySelector("select"),
    row = root.querySelector(".spot-sets"),
    note = root.querySelector("[data-spot-note]");
  const map = document.createElement("div");
  map.className = "spot-map";
  picture.append(map);
  let now;
  const nameOf = (id) => now.brands.find((brand) => brand.id === id)?.name;

  function put(spots) {
    const brand = choice.value,
      owners = { ...now.owners };
    if (!brand) {
      note.textContent = "Choose a sponsor first.";
      return;
    }
    const all = spots.every(({ id }) => owners[id] === brand);
    for (const { id } of spots) {
      if (all) delete owners[id];
      else owners[id] = brand;
    }
    const said = change(owners);
    draw();
    const [{ kind, n }] = spots,
      where = spots.length > 1 ? sets[kind].toLowerCase() : `${one[kind]}${n ? ` ${n}` : ""}`;
    note.textContent = said || `${nameOf(brand)} is ${all ? "off" : "on"} ${where}.`;
  }

  function draw() {
    now = state();
    const { shape, kinds, brands, owners, across } = now,
      kept = choice.value;
    choice.replaceChildren(...brands.map(({ id, name }) => new Option(name, id)));
    if (brands.some(({ id }) => id === kept)) choice.value = kept;
    const spots = spotsOn(shape, kinds),
      out = farOut(shape, Object.keys(owners)),
      focus = document.activeElement?.dataset?.spot;
    map.replaceChildren(
      ...spots.map((spot) => {
        const button = document.createElement("button"),
          far = (out[spot.kind] / across) * 100,
          owner = nameOf(owners[spot.id]);
        button.type = "button";
        button.dataset.spot = spot.id;
        button.dataset.kind = spot.kind;
        button.dataset.owner = owner ? owners[spot.id] : "";
        button.style.left = 50 + far * Math.sin(spot.heading) + "%";
        button.style.top = 50 - far * Math.cos(spot.heading) + "%";
        button.title = `${spot.name}: ${owner ?? "empty"}`;
        button.setAttribute("aria-label", button.title);
        button.onclick = () => put([spot]);
        return button;
      }),
    );
    if (focus) map.querySelector(`[data-spot="${focus}"]`)?.focus({ preventScroll: true });
    row.replaceChildren(
      ...kinds.map((kind) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary";
        button.dataset.set = kind;
        button.textContent = sets[kind];
        button.onclick = () => put(spots.filter((spot) => spot.kind === kind));
        return button;
      }),
    );
  }
  draw();
  return { draw, choice, say: (text) => (note.textContent = text) };
}
