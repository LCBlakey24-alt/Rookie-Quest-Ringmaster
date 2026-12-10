(() => {
  const page = location.pathname.split("/").pop();
  const header = document.createElement("header");
  header.className = "rm-header";
  const links = [
    ["campaign_dashboard.html", "Overview"],
    ["booking_board_v2.html", "Booking"],
    ["roster_momentum.html", "Roster"],
    ["storyline_management.html", "Storylines"],
    ["title_management.html", "Titles"],
    ["performance.html", "Development"],
    ["scouting.html", "Scouting"],
  ];
  header.innerHTML = `<a href="main_menu.html" aria-label="Ringmaster main menu"><img src="../assets/branding/ringmaster-lockup-gold.svg" alt="Rookie Quest Ringmaster" width="210" height="42"></a><nav class="rm-nav" aria-label="Main navigation">${links.map(([url, label]) => `<a href="${url}" ${page === url ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav><span class="rm-edition">WRESTLING MANAGEMENT · ALPHA</span>`;
  document.body.prepend(header);
  const footer = document.createElement("footer");
  footer.className = "rm-footer";
  footer.innerHTML =
    '<span>ROOKIE QUEST GAMES <span style="color:var(--gold)"> / </span> RINGMASTER</span><span>Build the brand. Book the show. Rule the ring.</span>';
  document.body.append(footer);
  try {
    const settings = JSON.parse(
      localStorage.getItem("ringmaster_settings") || "{}",
    );
    document.body.classList.toggle("reduce-motion", !!settings.reduceMotion);
    document.body.classList.toggle("a11y-large", !!settings.largeText);
  } catch {}
})();
