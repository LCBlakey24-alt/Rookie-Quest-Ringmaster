// The booking page's sides of the ring and its posts. Each has its own sponsor, or the
// promotion's name, in print or on a screen, and a sponsor's name can run along a screen
// or stand still on it. Each has a small picture of what will be there.
import { panel, printPanel, printPost, printSponsor } from "./ring-art.mjs";
import { partFaces, partNames, partOrder } from "./ring-parts.mjs";
import { loadBrand } from "./show-brands.mjs";
import { graphics } from "./show-graphics.mjs";
import { printLoop, printPostSponsor } from "./sponsor-prints.mjs";
export { hasArt } from "./ring-art.mjs";

const text = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// What is different between the two. `long` is how many metres the picture is of.
const kinds = {
  ring: {
    shape: "apron",
    saved: "apron",
    long: 5.39,
    size: [1152, 168],
    printed: "Printed cloth",
    all: "Same on every side",
    moves: "Scrolls along",
  },
  posts: {
    shape: "post",
    saved: "posts",
    long: 2.6,
    size: [1152, 115],
    printed: "Printed cover",
    all: "Same on every post",
    moves: "Scrolls up the post",
  },
};
const speed = 0.42;

// Draws one part, as partFaces() has it, and returns a function that draws it again
// at another time if the picture moves. `bare` is for a post with nothing on it.
export function drawPart(place, canvas, { brand, face }, show, { motion = true, bare = false } = {}) {
  const c = canvas.getContext("2d"),
    { width: w, height: h } = canvas,
    { shape, long } = kinds[place];
  if (face === "cloth") {
    const own = {
      name: show.name.toUpperCase(),
      accent: show.colour || "#d4af37",
      second: show.second,
      brand: show.look,
    };
    if (place === "ring") printPanel(canvas, brand ? { sponsor: brand } : own);
    else if (brand) printPostSponsor(c, w, h, brand);
    else if (bare) {
      const steel = c.createLinearGradient(0, 0, 0, h);
      ["#39424f", "#aab4c0", "#5d6875", "#262d37"].forEach((tone, i) => steel.addColorStop(i / 3, tone));
      c.fillStyle = steel;
      c.fillRect(0, 0, w, h);
    } else printPost(c, w, h, own);
    return null;
  }
  if (!brand) {
    graphics(show, null, { motion: false }).paint(c, w, h, { card: "title", s: 0 }, shape);
    return null;
  }
  if (face === "still" || !motion) {
    if (place === "posts") printPostSponsor(c, w, h, brand);
    else {
      // The artwork is laid out for a whole panel.
      c.save();
      c.scale(w / panel.width, h / panel.height);
      printSponsor(c, panel.width, panel.height, brand, false);
      c.restore();
    }
    return null;
  }
  const loop = document.createElement("canvas");
  printLoop(loop, h, brand);
  const pace = (speed * w) / long;
  const draw = (seconds) => {
    for (let x = -((seconds * pace) % loop.width); x < w; x += loop.width) c.drawImage(loop, x, 0);
  };
  draw(0);
  return draw;
}

/*
  `place` is "ring" for the sides or "posts". `owners` is who has bought which, as
  { n: brand }, and `brands` who could, as { id, name, note, adds } where `adds[k]` is
  what a brand would pay more for one when it has `k` others. `screens` is { on, note,
  action, button }: whether the ring has the screens for it, what to say about them, and
  what one press of a button would do about it. `sell` takes { n: id }, `save` the part
  of the hall's set-up to keep.
*/
export function partPicker(root, place, { show, arena, owners, brands, screens, money, sell, save }) {
  const kind = kinds[place],
    order = place === "ring" ? [3, 4, 2, 1] : partOrder[place],
    [width, height] = kind.size,
    moving = window.RingmasterMotion?.enabled() ?? false;
  let now = arena,
    look = null,
    runs = [];
  const faces = () =>
    partFaces(place, { [place === "ring" ? "apron" : "posts"]: owners, arena: now }, screens.on);
  const others = (id, n) =>
    Object.entries(owners).filter(([other, brand]) => brand.id === id && Number(other) !== n).length;
  root.innerHTML = `<div class="part-screens"><p class="small">${text(screens.note)}</p>${screens.button ? `<button type="button" class="secondary" data-screens>${text(screens.button)}</button>` : ""}</div>
    <div class="part-grid">${order
      .map(
        (n) => `<article class="ring-part" data-part="${n}">
        <canvas width="${width}" height="${height}" role="img"></canvas>
        <h4>${partNames[place][n]}</h4>
        <label>Sponsor <select data-set="sponsor"><option value="">Your own show</option>${brands
          .map(
            ({ id, name, note, adds }) =>
              `<option value="${text(id)}" ${owners[n]?.id === id ? "selected" : ""}>${text(name)} · about ${money(adds[others(id, n)])}${text(note)}</option>`,
          )
          .join("")}</select></label>
        <div class="part-made"><label>Made of <select data-set="made"><option value="cloth">${kind.printed}</option><option value="screen" ${screens.on ? "" : "disabled"}>Electronic panel</option></select></label>
        <label>Picture <select data-set="motion"><option value="scroll"></option><option value="still">Stays still</option></select></label></div>
        <button type="button" class="secondary" data-all>${kind.all}</button>
      </article>`,
      )
      .join("")}</div>`;
  const cards = [...root.querySelectorAll("[data-part]")].map((card) => ({
    card,
    n: Number(card.dataset.part),
    set: (name) => card.querySelector(`[data-set="${name}"]`),
  }));

  function draw() {
    // The smallest companies leave the steel of an unsold post bare.
    const styled = { ...show, look },
      bare = place === "posts" && look.level === "local",
      all = faces();
    runs = [];
    for (const { card, n, set } of cards) {
      const one = all.find((face) => face.n === n),
        lit = one.face !== "cloth",
        canvas = card.querySelector("canvas"),
        plain = bare && !one.brand && !lit;
      const run = drawPart(place, canvas, one, styled, { motion: moving, bare });
      if (run) runs.push(run);
      card.dataset.face = one.face;
      card.dataset.sponsor = one.brand?.id ?? "";
      set("made").value = lit ? "screen" : "cloth";
      set("motion").closest("label").hidden = !lit;
      set("motion").options[0].textContent = one.brand ? kind.moves : "Follows the show";
      set("motion").value = one.face === "still" ? "still" : "scroll";
      const how = {
        cloth: "in print",
        scroll: "scrolling along a screen",
        still: "still on a screen",
        programme: "on a screen that follows the show",
      }[one.face];
      const who = one.brand?.name ?? show.name;
      canvas.setAttribute(
        "aria-label",
        `${partNames[place][n]}: ${plain ? "bare steel, with no cover" : `${who} ${how}`}`,
      );
    }
  }
  // What every one is made of now, with some of them changed.
  const make = (change) => {
    const all = Object.fromEntries(faces().map(({ n, face }) => [n, face === "programme" ? "scroll" : face]));
    // Without screens everything is in print tonight, which is no reason to forget the choice.
    now = save({ [kind.saved]: { ...(screens.on ? all : {}), ...now[kind.saved], ...change } });
    draw();
  };
  for (const { n, set, card } of cards) {
    set("sponsor").onchange = ({ target }) =>
      sell({ [n]: target.value }, `[data-part="${n}"] [data-set="sponsor"]`);
    const choice = () => (set("made").value === "cloth" ? "cloth" : set("motion").value);
    set("made").onchange = () => make({ [n]: choice() });
    set("motion").onchange = () => make({ [n]: choice() });
    card.querySelector("[data-all]").onclick = () => {
      if (screens.on) make(Object.fromEntries(order.map((other) => [other, choice()])));
      sell(
        Object.fromEntries(order.map((other) => [other, owners[n]?.id ?? ""])),
        `[data-part="${n}"] [data-all]`,
      );
    };
  }
  root.querySelector("[data-screens]")?.addEventListener("click", () => screens.action());

  const started = performance.now();
  let last = 0;
  // Stops by itself when the page draws the money again and this set is thrown away.
  function tick(at) {
    if (!root.isConnected) return;
    if (at - last > 40 && !document.hidden) {
      last = at;
      for (const run of runs) run((at - started) / 1000);
    }
    requestAnimationFrame(tick);
  }
  if (moving) requestAnimationFrame(tick);
  return loadBrand(show).then((brand) => {
    look = brand;
    draw();
  });
}
