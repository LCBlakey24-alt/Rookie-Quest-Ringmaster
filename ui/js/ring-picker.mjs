// The booking page's choice of ring: its ropes, pads and posts, the cloth of the
// mat, what runs round the edge of it and whether the logo is on it. A picture of
// the ring from above shows the choice, and any sponsor on the mat. Every change is saved with the date.
import { hasArt, printMatLogo } from "./ring-art.mjs";
import { ringLook } from "./ring-looks.mjs";
import { loadBrand } from "./show-brands.mjs";
import { printMatCorners, printMatSponsor } from "./sponsor-prints.mjs";

const text = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// The ring from above, with the side that faces the stage at the top.
export function drawRing(canvas, arena, show) {
  const { width: w } = canvas,
    c = canvas.getContext("2d"),
    accent = show.colour || "#d4af37";
  const look = ringLook(arena.ring, accent, show.second, arena);
  const mat = w * 0.8,
    r = mat / 2;
  c.clearRect(0, 0, w, w);
  c.save();
  c.translate(w / 2, w / 2);
  const wash = c.createRadialGradient(0, 0, 4, 0, 0, r * 1.4);
  look.canvas.forEach((tone, i) => wash.addColorStop(i / 2, tone));
  c.fillStyle = wash;
  c.fillRect(-r, -r, mat, mat);
  c.save();
  c.scale(r / 768, r / 768);
  look.print(c, 768);
  // Everything on it is upright here, as it is to the match's main camera.
  const { mat: middle, corners } = show.sponsors ?? {};
  if (hasArt(corners)) printMatCorners(c, corners, 768, 0);
  if (hasArt(middle)) printMatSponsor(c, middle, 820, look.canvas[0]);
  else if (arena.logo === true)
    printMatLogo(c, 0, 0, 560, { name: show.name, accent, second: show.second, brand: show.look }, look.ink);
  c.restore();
  // Three ropes side by side, though in the hall they are one above another.
  look.ropes.forEach((rope, i) => {
    const out = r + w * (0.014 + 0.022 * i);
    c.lineWidth = w * 0.013;
    c.strokeStyle = rope;
    c.strokeRect(-out, -out, 2 * out, 2 * out);
  });
  for (const [x, y] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const at = r + w * 0.036;
    c.fillStyle = look.post;
    c.beginPath();
    c.arc(x * at, y * at, w * 0.05, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = look.pads[2];
    c.fillRect(x * (at - w * 0.03) - w * 0.022, y * (at - w * 0.03) - w * 0.022, w * 0.044, w * 0.044);
  }
  c.restore();
  return look;
}

export function ringPicker(root, { layout, arena, show, save }) {
  const { RINGS, MATS, EDGES } = layout;
  const select = (id, name, list) =>
    `<label>${name} <select id="${id}">${list
      .map((item) => `<option value="${item.id}">${text(item.name)}</option>`)
      .join("")}</select></label>`;
  root.innerHTML = `${select("ringChoice", "Ropes, pads and posts", RINGS)}${select("matChoice", "Mat", MATS)}${select("edgeChoice", "Edge of the mat", EDGES)}<label class="mat-logo"><input type="checkbox" id="logoChoice"> Put the logo in the middle of the mat</label><p class="small" id="ringNote" aria-live="polite"></p>`;
  const get = (id) => root.querySelector("#" + id);
  const picture = document.getElementById("matPicture");
  let now = arena,
    look = null;
  function draw() {
    const { mat, edge } = drawRing(picture, now, { ...show, look });
    const ring = RINGS.find(({ id }) => id === (now.ring || "house"));
    get("ringChoice").value = ring.id;
    get("matChoice").value = mat;
    get("edgeChoice").value = edge;
    get("logoChoice").checked = now.logo === true;
    const cloth = MATS.find(({ id }) => id === mat).name,
      line = EDGES.find(({ id }) => id === edge).name.toLowerCase();
    const middle = show.sponsors?.mat;
    get("ringNote").textContent =
      `${ring.note}.${middle ? ` ${middle.name} has the middle of the mat for this show.` : ""}`;
    picture.setAttribute(
      "aria-label",
      `The ring from above: ${cloth.toLowerCase()} mat, ${line === "plain" ? "plain edge" : line}${middle ? `, with ${middle.name} in the middle` : now.logo === true ? ", with the logo" : ""}.`,
    );
  }
  for (const [id, part] of [
    ["ringChoice", "ring"],
    ["matChoice", "mat"],
    ["edgeChoice", "edge"],
  ])
    get(id).onchange = (event) => {
      now = save({ [part]: event.target.value });
      draw();
    };
  get("logoChoice").onchange = (event) => {
    now = save({ logo: event.target.checked });
    draw();
  };
  // The company's own logo and lettering take a moment to arrive.
  return loadBrand(show).then((brand) => {
    look = brand;
    draw();
  });
}
