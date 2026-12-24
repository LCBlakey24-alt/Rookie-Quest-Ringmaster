// The booking page's choice of stage: a picture of each ready-made one and of
// the promotion's own from the stage builder, the ramp, its floor and the lights
// beside it, where each kind of light goes, and the fireworks. Every change is
// saved with the date at once. `price(arena, part)` is the bill with one part of
// the look changed, and `purse()` what the night and the bank can pay.
const text = (value) =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const dollars = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");

export function stagePicker(root, { layout, designs, arena, tier, price, purse, save }) {
  const { STAGES, RAMPS, FLOORS, BEAMS, MOVES, PARTS, PLACES, stageOf } = layout;
  // Only what the building has the height for.
  const DISPLAYS = layout.FIREWORKS.slice(0, (layout.FIREWORKS_ROOM[tier] ?? 4) + 1);
  const byId = (list, id) => list.find((item) => item.id === id);
  let look = arena,
    now = stageOf(arena);
  const own = designs?.list() ?? [];
  const art = (id) => `../assets/stages/${id}.webp`;
  const select = (id, name, list) =>
    `<label>${text(name)} <select id="${id}">${list
      .map((item) => `<option value="${item.id}">${text(item.name)}</option>`)
      .join("")}</select></label>`;
  const card = (data, name, note, picture) =>
    `<button type="button" ${data} title="${text(note)}">${picture ? `<img src="${text(picture)}" width="480" height="270" loading="lazy" alt="">` : ""}<span>${text(name)}</span><small data-price></small></button>`;
  root.innerHTML = `<legend>Stage, lights and fireworks</legend>
<div class="stage-now"><img id="stageArt" width="480" height="270" alt=""><div><b id="stageName"></b><p class="small" id="stageNote" aria-live="polite"></p><p class="small">Each stage is built to fit the building you book, in your show's two colours. A bigger building costs more to fill. Set again at a later show, the same stage costs a quarter. Scenery is painted unless you bring screen-built scenery from Production &amp; Sponsors, which halves the price of a stage. Later shows keep the stage until you change it.</p></div></div>
<div class="stage-money" id="stageMoney" aria-live="polite"></div>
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
  ).join("")}${select("fireworksChoice", "Fireworks tonight", DISPLAYS)}</div>
<p class="small" id="fireworksNote"></p>
<p class="small">Lights sweep and fade slowly and never flash. <button type="button" class="secondary" id="stageReset">Put back this stage's own ramp and lights</button></p>`;
  const get = (id) => root.querySelector("#" + id);
  const buttons = [...root.querySelectorAll("[data-stage], [data-design]")];
  // The stage itself, by its place on the list or the name of its design.
  const itself = ({ stage, design }) => (stage === "custom" ? { stage, design } : { stage });
  const partOf = ({ dataset }) =>
    dataset.stage ? { stage: dataset.stage } : { stage: "custom", design: dataset.design };

  // What everything on the page would cost, and what tonight's look comes to.
  function priceUp() {
    const { items, cost, rating } = price(look, {}),
      { net, cash, hire } = purse(),
      over = cost > 0 && cost + hire > Math.max(0, cash);
    for (const button of buttons) {
      const bill = price(look, partOf(button)),
        set = bill.items.find(({ id }) => id === "stage"),
        dear = Boolean(set) && bill.cost + hire > Math.max(0, cash);
      button.classList.toggle("dear", dear);
      button.querySelector("[data-price]").textContent = set
        ? dollars(set.cost) + (dear ? " · too much" : set.built ? " · used before" : "")
        : "Free";
    }
    // Next to each choice, how much more or less the night would cost with it.
    const options = (select, list, part) =>
      [...select.options].forEach((option, i) => {
        const more = price(look, part(option.value)).cost - cost;
        option.textContent = list[i].name + (more ? ` (${more > 0 ? "+" : ""}${dollars(more)})` : "");
      });
    options(get("rampChoice"), RAMPS, (ramp) => ({ ramp }));
    options(get("floorChoice"), FLOORS, (floor) => ({ floor }));
    options(get("beamsChoice"), BEAMS, (beams) => ({ beams }));
    options(get("fireworksChoice"), DISPLAYS, (fireworks) => ({ fireworks }));
    for (const { id } of PARTS) options(get("part-" + id), PLACES, (place) => ({ parts: { [id]: place } }));
    get("stageMoney").classList.toggle("over", over);
    get("stageMoney").innerHTML =
      `<dl><div><dt>Tonight's look</dt><dd id="stageCost" data-cost="${cost}">${cost ? dollars(cost) : "Free"}</dd></div>
<div><dt>In the bank</dt><dd>${dollars(cash)}</dd></div>
<div><dt>A steady night leaves</dt><dd id="stageLeaves">${dollars(net)}</dd></div>
<div><dt>Presentation</dt><dd>+${rating}</dd></div></dl>
<p class="small">${
        items.length
          ? items.map((item) => `${text(item.name)} ${dollars(item.cost)}`).join(" · ")
          : "The building's own stage and the crew's own fireworks cost nothing extra."
      }</p>${
        over
          ? `<p class="small stage-over"><b>You can't pay for this.</b> Choose something cheaper before you run the show.</p>`
          : cost && net < 0
            ? `<p class="small stage-over">${net + cost < 0 ? "The night should lose money even without this look." : "This look costs more than the night should make."}</p>`
            : ""
      }${cost ? `<button type="button" class="secondary" id="stagePlain">Use the building's own stage, free</button>` : ""}`;
    get("stagePlain")?.addEventListener("click", () => {
      change({ stage: "house", fireworks: "none" });
      get("stageName").closest("fieldset").querySelector("summary").focus({ preventScroll: true });
    });
  }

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
    const display = DISPLAYS.find(({ id }) => id === look.fireworks) ?? DISPLAYS.at(-1);
    get("fireworksChoice").value = display.id;
    get("fireworksChoice").disabled = DISPLAYS.length < 2;
    get("fireworksNote").textContent =
      `${display.note}. Fireworks are for this show only: the next one goes back to its usual display.`;
    priceUp();
  }
  const change = (part) => {
    look = save(part);
    now = stageOf(look);
    show();
  };
  for (const button of buttons) button.onclick = () => change(partOf(button));
  for (const [id, part] of [
    ["rampChoice", "ramp"],
    ["floorChoice", "floor"],
    ["beamsChoice", "beams"],
    ["movesChoice", "moves"],
    ["fireworksChoice", "fireworks"],
  ])
    get(id).onchange = (event) => change({ [part]: event.target.value });
  for (const { id } of PARTS)
    get("part-" + id).onchange = (event) => change({ parts: { [id]: event.target.value } });
  get("stageReset").onclick = () => change(itself(now));
  show();
}
