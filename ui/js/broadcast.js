/*
  Ringmaster broadcast graphics: the on-screen match card a televised show
  puts up before the bell. Each side's wrestlers with their portraits and
  nameplates, the kind of match, what is at stake and who is presenting it.

  The same card is drawn in the night report for every match and, when
  motion is on, shown full screen before that match's result arrives.
*/
(function () {
  const State = window.RingmasterState,
    Talent = window.RingmasterTalent;
  const e = State.escapeHtml;

  // "A & B vs. C" becomes [["A", "B"], ["C"]].
  function sides(participants) {
    return String(participants || "")
      .split(/\s+(?:vs\.?|versus)\s+/i)
      .map((side) =>
        side
          .split(/\s*(?:,|&|\band\b)\s*/i)
          .map((name) => name.trim())
          .filter((name) => name && name !== "—"),
      )
      .filter((side) => side.length);
  }

  function wrestler(name, roster) {
    const id = Talent.resolve(name, roster),
      billed = roster?.find((w) => w.name === name)?.ringName || name,
      style = Talent.portraitStyle(id);
    return `<figure class="tv-wrestler" data-talent="${e(id)}"><div class="tv-photo${style ? "" : " tv-photo-empty"}" style="${style}" aria-hidden="true">${style ? "" : e(billed.slice(0, 1))}</div><figcaption class="tv-name">${e(billed)}</figcaption></figure>`;
  }

  // The match card for one segment, or "" if it is not a match between two sides.
  function matchCard(segment, roster, sponsor = null) {
    if (!segment || segment.type !== "Match") return "";
    const corners = sides(segment.participants);
    if (corners.length < 2) return "";
    const kind = segment.matchType && segment.matchType !== "None" ? segment.matchType : "Match",
      stake = segment.titleMatch && segment.titleName ? segment.titleName : segment.storylineName || "";
    return `<div class="tv-card" data-tv-card style="${sponsor ? `--tv-sponsor:${e(sponsor.colour)}` : ""}">
      <div class="tv-banner"><span class="tv-kind">${e(kind)}</span>${stake ? `<span class="tv-stake">${e(stake)}</span>` : ""}</div>
      <div class="tv-sides">${corners
        .map((side) => `<div class="tv-side">${side.map((name) => wrestler(name, roster)).join("")}</div>`)
        .join('<div class="tv-vs" aria-hidden="true">VS</div>')}</div>
      ${sponsor ? `<div class="tv-sponsor" data-sponsor="${e(sponsor.id)}"><span>Presented by</span> <b>${e(sponsor.name)}</b> <i>${e(sponsor.tagline)}</i></div>` : ""}
    </div>`;
  }

  window.RingmasterBroadcast = Object.freeze({ sides, matchCard });
})();
