// The booking page's choice of stage: a picture of each ready-made one, the
// ramp and its floor, and where each kind of light goes. Every change is saved
// with the date at once.
const text = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function stagePicker(root, { layout, arena, save }) {
  const { STAGES, RAMPS, FLOORS, PARTS, PLACES, stageOf } = layout;
  const byId = (list, id) => list.find((item) => item.id === id);
  let now = stageOf(arena);
  const art = (id) => `../assets/stages/${id}.webp`;
  const select = (id, name, list) =>
    `<label>${text(name)} <select id="${id}">${list
      .map((item) => `<option value="${item.id}">${text(item.name)}</option>`)
      .join("")}</select></label>`;
  root.innerHTML = `<legend>Stage, ramp and lights</legend>
<div class="stage-now"><img id="stageArt" width="480" height="270" alt=""><div><b id="stageName"></b><p class="small" id="stageNote" aria-live="polite"></p><p class="small">The picture shows an arena. Each stage is built to fit the building you book. For 3D matches, at no cost. Later shows keep it until you change it.</p></div></div>
<details class="stage-list"><summary>Choose from ${STAGES.length} stages</summary><div class="stage-grid">${STAGES.map(
    ({ id, name, note }) =>
      `<button type="button" data-stage="${id}" title="${text(note)}"><img src="${art(id)}" width="480" height="270" loading="lazy" alt=""><span>${text(name)}</span></button>`,
  ).join("")}</div></details>
<div class="stage-parts">${select("rampChoice", "Ramp", RAMPS)}${select("floorChoice", "Floor of the ramp", FLOORS)}${PARTS.map(
    ({ id, name }) => select("part-" + id, name, PLACES),
  ).join("")}</div>
<p class="small">Lights sweep slowly and never flash. <button type="button" class="secondary" id="stageReset">Put back this stage's own ramp and lights</button></p>`;
  const get = (id) => root.querySelector("#" + id);

  function show() {
    const chosen = byId(STAGES, now.stage);
    get("stageArt").src = art(now.stage);
    get("stageName").textContent = chosen.name;
    get("stageNote").textContent = chosen.note + ".";
    get("rampChoice").value = now.ramp;
    get("floorChoice").value = now.floor;
    get("rampChoice").title = byId(RAMPS, now.ramp).note;
    for (const { id, note } of PARTS) {
      get("part-" + id).value = now.parts[id];
      get("part-" + id).title = note;
    }
    for (const button of root.querySelectorAll("[data-stage]"))
      button.setAttribute("aria-pressed", String(button.dataset.stage === now.stage));
    get("stageReset").disabled = !now.changed;
  }
  const change = (part) => {
    now = stageOf(save(part));
    show();
  };
  for (const button of root.querySelectorAll("[data-stage]"))
    button.onclick = () => change({ stage: button.dataset.stage });
  get("rampChoice").onchange = (event) => change({ ramp: event.target.value });
  get("floorChoice").onchange = (event) => change({ floor: event.target.value });
  for (const { id } of PARTS)
    get("part-" + id).onchange = (event) => change({ parts: { [id]: event.target.value } });
  get("stageReset").onclick = () => change({ stage: now.stage });
  show();
}
