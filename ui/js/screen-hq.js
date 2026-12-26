/* Explicit landscape HQ navigation; ordinary portrait and zoomed layouts retain normal document flow. */
(() => {
  const campaign = document.getElementById("campaignContent");
  if (!campaign || campaign.hidden) return;
  const screen = matchMedia("(min-width: 960px) and (min-aspect-ratio: 17/10) and (orientation: landscape)");
  const tabs = document.getElementById("hqTabs");
  const buttons = [...tabs.querySelectorAll("[data-screen-tab]")];
  const panes = [...campaign.querySelectorAll("[data-screen-pane]")];
  let chosen = "overview";
  const lists = [
    ["nextChecklist", 3], ["worldRows", 6], ["inboxRows", 3], ["officeNotes", 5],
  ].map(([id, size]) => {
    const list = document.getElementById(id);
    const bar = document.createElement("nav");
    bar.className = "screen-pages";
    bar.setAttribute("aria-label", list.closest("[data-screen-pane]")?.querySelector("h2")?.textContent + " pages");
    bar.hidden = true;
    bar.innerHTML = '<button type="button">Previous</button><span role="status"></span><button type="button">Next</button>';
    list.after(bar);
    const [prev, label, next] = bar.children;
    const state = { list, bar, prev, label, next, size, offset: 0, take: size, history: [] };
    function turn(delta) {
      if (delta > 0 && !next.disabled) {
        state.history.push(state.offset);
        state.offset += state.take;
      } else if (delta < 0 && !prev.disabled) {
        state.offset = state.history.pop() ?? Math.max(0, state.offset - state.take);
      }
      refreshList(state);
      const active = delta > 0 ? next : prev;
      if (active.disabled) (delta > 0 ? prev : next).focus();
    }
    prev.onclick = () => turn(-1);
    next.onclick = () => turn(1);
    // World rows may redraw asynchronously when the roster artwork loads.
    new MutationObserver(() => { if (screen.matches && !list.closest(".screen-pane-hidden")) refreshList(state); }).observe(list, { childList: true });
    return state;
  });
  function refreshList(s) {
    const rows = [...s.list.children];
    const compact = screen.matches;
    if (!compact) {
      rows.forEach(row => row.classList.remove("screen-row-hidden"));
      s.bar.hidden = true;
      return;
    }
    if (s.list.closest(".screen-pane-hidden")) return;
    // The prior page may have had a smaller number of rows; keep an explicit
    // offset and never hide a row without providing a navigation path to it.
    const total = rows.length;
    const limit = s.size + (innerHeight >= 900 ? 2 : 0);
    s.offset = Math.min(s.offset, Math.max(0, total - 1));
    s.take = Math.min(limit, Math.max(1, total - s.offset));
    const paint = () => {
      rows.forEach((row, index) => row.classList.toggle("screen-row-hidden", index < s.offset || index >= s.offset + s.take));
      s.bar.hidden = total <= s.take && s.offset === 0;
      s.prev.disabled = s.offset === 0;
      s.next.disabled = s.offset + s.take >= total;
      s.label.textContent = total ? `${s.offset + 1}–${Math.min(total, s.offset + s.take)} of ${total}` : "No entries";
    };
    paint();
    // Measure after layout. If a row is long (e.g. a detailed message) show
    // fewer whole rows; never crop copy or remove it. If one item alone does
    // not fit, let the document grow rather than lose information.
    while (s.take > 1 && document.documentElement.scrollHeight > innerHeight + 1) {
      s.take--;
      paint();
    }
  }
  function choose(pane) {
    chosen = pane;
    apply();
  }
  function apply() {
    const compact = screen.matches;
    tabs.hidden = !compact;
    for (const button of buttons) {
      const pane = button.dataset.screenTab;
      const available = panes.some(section => section.dataset.screenPane === pane && !section.hidden);
      button.hidden = !available;
    }
    if (!buttons.some(button => !button.hidden && button.dataset.screenTab === chosen)) chosen = "overview";
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.screenTab === chosen));
    for (const section of panes) section.classList.toggle("screen-pane-hidden", compact && section.dataset.screenPane !== chosen);
    for (const list of lists) refreshList(list);
    if (compact) window.scrollTo(0, 0);
  }
  for (const button of buttons) button.onclick = () => choose(button.dataset.screenTab);
  // Existing checklist shortcuts to #ownerPanel must still open that panel.
  function followHash() {
    if (location.hash === "#ownerPanel" && !document.getElementById("ownerPanel").hidden) choose("owner");
  }
  campaign.addEventListener("click", event => {
    if (screen.matches && event.target.closest('a[href="#ownerPanel"]')) {
      event.preventDefault();
      choose("owner");
      buttons.find(button => button.dataset.screenTab === "owner").focus();
    }
  });
  screen.addEventListener("change", apply);
  window.addEventListener("resize", apply);
  window.addEventListener("hashchange", followHash);
  followHash();
  apply();
})();
