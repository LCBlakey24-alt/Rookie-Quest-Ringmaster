// The booking page's choice of stage: a picture of each ready-made one and of
// the promotion's own from the stage builder, the ramp, its floor and the lights
// beside it, and where each kind of light goes. Every change is saved with the
// date at once.
const text = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function stagePicker(root, { layout, designs, arena, save }) {
  const { STAGES, RAMPS, FLOORS, BEAMS, MOVES, PARTS, PLACES, stageOf } = layout;
  const byId = (list, id) => list.find((item) => item.id === id);
  let now = stageOf(arena);
  const own = designs?.list() ?? [];
  const art = (id) => `../assets/stages/${id}.webp`;
  const select = (id, name, list) =>
    `<label>${text(name)} <select id="${id}">${list
      .map((item) => `<option value="${item.id}">${text(item.name)}</option>`)
      .join("")}</select></label>`;
  const card = (data, name, note, picture) =>
    `<button type="button" ${data} title="${text(note)}">${picture ? `<img src="${text(picture)}" width="480" height="270" loading="lazy" alt="">` : ""}<span>${text(name)}</span></button>`;
  root.innerHTML = `<legend>Stage, ramp and lights</legend>
<div class="stage-now"><img id="stageArt" width="480" height="270" alt=""><div><b id="stageName"></b><p class="small" id="stageNote" aria-live="polite"></p><p class="small">Each stage is built to fit the building you book, in your show's two colours. For 3D matches, at no cost. Scenery is painted unless you bring screen-built scenery from Production &amp; Sponsors. Later shows keep the stage until you change it.</p></div></div>
${[
  ["Choose from", STAGES.filter(({ group }) => group !== "event"), "stages"],
  ["Or one of the", STAGES.filter(({ group }) => group === "event"), "built for the world's big events"],
]
  .map(
    ([before, list, after]) =>
      `<details class="stage-list"><summary>${before} ${list.length} ${after}</summary><div class="stage-grid">${list
        .map(({ id, name, note }) => card(`data-stage="${id}"`, name, note, art(id)))
        .join("")}</div></details>`,
  )
  .join("")}
<div class="stage-own"><p><b>Your own stages</b> <a id="stageBuilder" href="stage_builder.html">Build a stage →</a></p>${
    own.length
      ? `<div class="stage-grid">${own.map(({ id, name, art: picture }) => card(`data-design="${id}"`, name, "Made in the stage builder", picture)).join("")}</div>`
      : `<p class="small">Put frames, screens and lights wherever you like, then use the stage here.</p>`
  }</div>
<div class="stage-parts">${select("rampChoice", "Ramp", RAMPS)}${select("floorChoice", "Floor of the ramp", FLOORS)}${select("beamsChoice", "Moving lights beside the ramp", BEAMS)}${select("movesChoice", "How they move", MOVES)}${PARTS.map(
    ({ id, name }) => select("part-" + id, name, PLACES),
  ).join("")}</div>
<p class="small">Lights sweep and fade slowly and never flash. <button type="button" class="secondary" id="stageReset">Put back this stage's own ramp and lights</button></p>`;
  const get = (id) => root.querySelector("#" + id);
  const buttons = [...root.querySelectorAll("[data-stage], [data-design]")];
  // The stage itself, by its place on the list or the name of its design.
  const itself = ({ stage, design }) => (stage === "custom" ? { stage, design } : { stage });

  function show() {
    const custom = now.stage === "custom";
    // One taken off the list still belongs to the dates it was chosen for.
    const mine = custom && {
      name: designs?.get(now.design)?.name ?? "Your own stage",
      note: "Made in the stage builder",
    };
    const chosen = mine || byId(STAGES, now.stage),
      picture = custom ? own.find(({ id }) => id === now.design)?.art : art(now.stage);
    get("stageArt").hidden = !picture;
    if (picture) get("stageArt").src = picture;
    get("stageName").textContent = chosen.name;
    get("stageNote").textContent = chosen.note + ".";
    get("stageBuilder").href =
      "stage_builder.html" + (custom ? "?stage=" + encodeURIComponent(now.design) : "");
    get("stageBuilder").textContent = custom ? "Change it in the stage builder →" : "Build a stage →";
    for (const [id, list, value] of [
      ["rampChoice", RAMPS, now.ramp],
      ["floorChoice", FLOORS, now.floor],
      ["beamsChoice", BEAMS, now.beams],
      ["movesChoice", MOVES, now.moves],
    ]) {
      get(id).value = value;
      get(id).title = byId(list, value).note;
    }
    get("movesChoice").disabled = now.beams === "off";
    for (const { id, note } of PARTS) {
      get("part-" + id).value = now.parts[id];
      get("part-" + id).title = note;
    }
    for (const button of buttons)
      button.setAttribute(
        "aria-pressed",
        String(custom ? button.dataset.design === now.design : button.dataset.stage === now.stage),
      );
    get("stageReset").disabled = !now.changed;
  }
  const change = (part) => {
    now = stageOf(save(part));
    show();
  };
  for (const button of buttons)
    button.onclick = () =>
      change(
        button.dataset.stage
          ? { stage: button.dataset.stage }
          : { stage: "custom", design: button.dataset.design },
      );
  for (const [id, part] of [
    ["rampChoice", "ramp"],
    ["floorChoice", "floor"],
    ["beamsChoice", "beams"],
    ["movesChoice", "moves"],
  ])
    get(id).onchange = (event) => change({ [part]: event.target.value });
  for (const { id } of PARTS)
    get("part-" + id).onchange = (event) => change({ parts: { [id]: event.target.value } });
  get("stageReset").onclick = () => change(itself(now));
  show();
}
