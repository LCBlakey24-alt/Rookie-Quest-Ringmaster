/*
  World shows: browse the ready-made promotions and the underground leagues, and
  watch any of their shows. The address says what is open (?company=US or OMW, and
  &show=us-weekly to start one), so Back works. Nothing here reads or changes a
  career.
*/
(async () => {
  const Shows = window.RingmasterShows,
    Under = window.RingmasterUnderground,
    Layout = window.RingmasterArenaLayout,
    Talent = window.RingmasterTalent,
    World = RingmasterWorld;
  const find = (id) => document.getElementById(id),
    chosen = new URLSearchParams(location.search);
  const escaped = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  const e = (text) => String(text).replace(/[&<>"]/g, (c) => escaped[c]);
  const countries = World.countries.map((country) => ({
    ...country,
    art: World.promotions.find((p) => p.country === country.code),
    ...Shows.promotions[country.code],
  }));
  const leagues = Object.values(Under.leagues),
    UNDERGROUND = "Underground";
  const link = (code) => `world_shows.html?company=${code}`,
    paint = ({ colours }) => `--main:${colours[0]};--second:${colours[1]}`;

  function grid(region) {
    for (const button of find("regions").children)
      button.setAttribute("aria-pressed", String(button.dataset.region === region));
    const card = (one, { name, logo }, where, show) => `<li><a href="${link(one.code)}" style="${paint(one)}">
          <img src="../assets/world/${logo}" alt="" width="512" height="512" loading="lazy">
          <b>${e(name)}</b><span>${e(where)}</span><span>${e(show)}</span></a></li>`;
    find("grid").innerHTML = countries
      .filter((c) => !region || c.region === region)
      .map((c) => card(c, c.art, c.name, c.art.weekly))
      .join("");
    // The leagues come after the companies, or by themselves.
    find("underground").hidden = Boolean(region) && region !== UNDERGROUND;
    find("leagues").innerHTML = leagues
      .map((one) => card(one, one, one.where, Under.FRAMES[one.frame].ring))
      .join("");
  }

  const nav = (one, list, all) => {
    const at = list.indexOf(one),
      [before, after] = [list.at(at - 1), list[(at + 1) % list.length]],
      short = (c) => e((c.art ?? c).short);
    return `<nav class="world-nav" aria-label="${all}">
        <a href="world_shows.html">All companies</a>
        <span><a href="${link(before.code)}" rel="prev">← ${short(before)}</a>
        <a href="${link(after.code)}" rel="next">${short(after)} →</a></span>
      </nav>`;
  };
  // Show the page of one company or league.
  function reveal(one, name, html, people) {
    document.title = `${name} · Ringmaster`;
    const page = find("company");
    page.style.cssText = paint(one);
    page.innerHTML = html;
    page.addEventListener("click", (event) => {
      const id = event.target.closest("[data-watch]")?.dataset.watch;
      if (id) watch(Shows.find(id) ?? Under.find(id), people);
    });
    find("companies").hidden = true;
    page.hidden = false;
  }
  // The faces and names on a page.
  function cast(people) {
    const name = (id) => e(people.get(id)?.name ?? id),
      face = (id) => `<span class="face" aria-hidden="true" style="${e(Talent.portraitStyle(id))}"></span>`;
    const side = (ids) =>
      `<span class="side">${ids.map(face).join("")}<b>${ids.map(name).join(" & ")}</b></span>`;
    return {
      name,
      face,
      billing: (sides) => sides.map(side).join('<i aria-label="versus">vs</i>'),
      wrestlers: (roster) => `<section aria-labelledby="rosterTitle"><h2 id="rosterTitle">The wrestlers</h2>
        <ul class="world-roster">${roster
          .flat()
          .map((id) => `<li>${face(id)}<b>${name(id)}</b><span>${e(people.get(id)?.style ?? "")}</span></li>`)
          .join("")}</ul></section>`,
    };
  }

  function company(c, people) {
    const { name, face, billing, wrestlers } = cast(people);
    // What the night takes, and what goes on the way it looks.
    const money = (n) => "$" + n.toLocaleString("en-US");
    const purse = (show) => {
      const { gate, television, budget, items, spent } = Shows.budget(show);
      const line = ([label, amount]) => `<div><dt>${e(label)}</dt><dd>${money(amount)}</dd></div>`;
      return `<details class="purse" data-budget="${budget}" data-spent="${spent}">
            <summary>Spends ${money(spent)} of a ${money(budget)} budget on its look</summary>
            <div><dl><dt class="head">Coming in</dt>${[
              ["Tickets", gate],
              ...(television ? [["Television", television]] : []),
            ]
              .map(line)
              .join("")}</dl>
            <dl><dt class="head">Spent on the look</dt>${items.map(({ name, cost }) => line([name, cost])).join("")}</dl></div>
            <p>The rest of the night's takings pays for the building, the wrestlers and the crew.</p>
          </details>`;
    };
    // Who pays to be there, and where to look for them.
    const backers = (show) => {
      const { ringside, presenter, apron } = Shows.sponsors(show),
        { PLACES } = window.RingmasterSponsors;
      const list = [
        ...(presenter ? [["Main event", presenter]] : []),
        ...Object.values(apron).map((brand) => [PLACES.ring.name, brand]),
        ...Object.entries(ringside).map(([place, brand]) => [PLACES[place].name, brand]),
      ];
      return `<details class="purse" data-sponsors="${list.length}">
            <summary>${list.length === 1 ? "One sponsor" : `${list.length} sponsors`} at ringside</summary>
            <dl>${list.map(([where, brand]) => `<div data-brand="${brand.id}"><dt>${e(where)}</dt><dd>${e(brand.name)}</dd></div>`).join("")}</dl>
          </details>`;
    };
    const row = (show) => {
      const [tier, hall] = Object.entries(show.arena.halls)[0],
        building = Layout.HALLS[tier].find((h) => h.id === hall),
        stage = Layout.STAGES.find((s) => s.id === show.arena.stage),
        { PRODUCTION_MODULES: modules } = window.RingmasterState,
        feet = Math.max(16, ...Shows.equipment(show).map((id) => modules[id].ring ?? 0));
      return `<article class="world-show" id="${show.id}">
        <img src="../assets/world/shows/${show.id}.webp" alt="The ${e(stage.name.toLowerCase())} stage in a ${e(building.name.toLowerCase())}" width="640" height="360" loading="lazy">
        <div>
          <p class="kind">${e(Shows.KINDS[show.kind])}</p>
          <h3>${e(show.name)}</h3>
          <p class="place">${e(building.name)} · ${e(stage.name)} stage · ${feet}-foot ring</p>
          <div class="bill">${billing(show.main)}</div>
          <p class="terms">${e(show.format)}${show.forTitle ? ` for the ${e(c.title)}` : ""}</p>
          <p>${e(show.line)}</p>
          ${purse(show)}
          ${backers(show)}
          <button type="button" class="primary" data-watch="${show.id}">Watch ${e(show.name)}</button>
        </div>
      </article>`;
    };
    reveal(
      c,
      c.art.name,
      `${nav(c, countries, "Companies")}
      <header class="company-top">
        <img src="../assets/world/${c.art.logo}" alt="${e(c.art.short)} logo" width="512" height="512">
        <div>
          <h1>${e(c.art.name)}</h1>
          <p>${e(Shows.SIZES[c.size].name)} · ${e(c.name)}</p>
          <p class="champion">${face(c.champion)}<span><b>${name(c.champion)}</b>${e(c.title)} holder</span></p>
        </div>
      </header>
      <section aria-labelledby="season"><h2 id="season">The season</h2>${c.shows.map(row).join("")}</section>
      ${wrestlers(c.roster)}`,
      people,
    );
  }

  function league(one, people) {
    const { name, face, billing, wrestlers } = cast(people),
      { ring, about } = Under.FRAMES[one.frame];
    const row = (show) => `<article class="world-show" id="${show.id}">
        <img src="../assets/world/shows/${show.id}.webp" alt="The ring and the crowd. ${e(one.where)}." width="640" height="360" loading="lazy">
        <div>
          <p class="kind">${e(Under.KINDS[show.kind])}</p>
          <h3>${e(show.name)}</h3>
          <div class="bill">${billing(Under.bill(show).at(-1).main)}</div>
          <p>${e(show.line)}</p>
          <button type="button" class="primary" data-watch="${show.id}">Watch ${e(show.name)}</button>
        </div>
      </article>`;
    reveal(
      one,
      one.name,
      `${nav(one, leagues, "Leagues")}
      <header class="company-top">
        <img src="../assets/world/${one.logo}" alt="${e(one.short)} logo" width="512" height="512">
        <div>
          <h1>${e(one.name)}</h1>
          <p>Underground league · ${e(one.where)}</p>
          <p class="about">${e(one.about)}</p>
          <p class="champion">${face(one.best)}<span><b>${name(one.best)}</b>The one to beat</span></p>
        </div>
      </header>
      <section aria-labelledby="season"><h2 id="season">The nights</h2>
        <p class="rules"><b>${e(ring)}.</b> ${e(about)}</p>${one.shows.map(row).join("")}</section>
      ${wrestlers(one.roster)}`,
      people,
    );
  }

  // One player to a page. A second show opens on a page of its own, so the hall
  // of the first is not left behind in memory.
  let playing = null;
  async function watch(show, people) {
    if (playing && playing !== show.id) {
      location.href = `${link(show.country ?? show.league)}&show=${show.id}`;
      return;
    }
    const trigger = find("playMatches");
    if (!playing) {
      playing = show.id;
      window.RingsidePlayer.install((show.league ? Under : Shows).night(show, people));
      trigger.hidden = true;
      find("returnReport").textContent = "Back to the shows";
    }
    await trigger.onclick();
    // These shows are here for their stages, so offer the 3D view straight away.
    if (find("ringside").open) find("matchView").click();
  }

  const regions = [...new Set(countries.map((c) => c.region))];
  find("regions").innerHTML = ["", ...regions, UNDERGROUND]
    .map((r) => `<button type="button" data-region="${e(r)}">${e(r || "Everywhere")}</button>`)
    .join("");
  find("regions").onclick = (event) => {
    const button = event.target.closest("button");
    if (button) grid(button.dataset.region);
  };
  const open = [...countries, ...leagues].find((c) => c.code === chosen.get("company"));
  if (!open) return grid("");
  try {
    const people = await Talent.load();
    (leagues.includes(open) ? league : company)(open, people);
    const show = open.shows.find((s) => s.id === chosen.get("show"));
    if (show) {
      find(show.id).scrollIntoView();
      // Coming back to this address later should show the page, not start the match again.
      history.replaceState(null, "", link(open.code));
      watch(show, people);
    }
  } catch (error) {
    console.error(error);
    grid("");
    find("grid").insertAdjacentHTML(
      "beforebegin",
      '<p role="alert">The wrestlers could not be loaded. Check your connection and refresh the page.</p>',
    );
  }
})();
