/*
  Plays whole careers in the real browser pages and reports how the money and
  the promotion hold up, one booking style per run.

  Usage (from the repository root, with a static server on port 3000):
    python -m http.server 3000 &
    node tools/balance_run.cjs [weeks] [style,style,...]
    MODE=gm node tools/balance_run.cjs ...   (General Manager careers, with an owner)
    COMPANY=GB node tools/balance_run.cjs ...   (take over that country's ready-made company)

  Styles:
    default   - the board's default card every week, home arena, standard tickets
    sponsored - default card, two presented segments and a ring sponsor
    ringside  - default card, every sponsor who asks for a place at ringside
    cheap     - community hall, value tickets
    premium   - civic centre, premium tickets, sponsors
  Every style signs a TV deal when the network offers one.
  Every style swaps out wrestlers who cannot wrestle for rested ones, so a
  career only stalls when the whole roster is unavailable. Careers use
  disposable fictional saves and never touch a real save in another browser.
*/
const { chromium } = require("playwright");

const WEEKS = Number(process.argv[2] || 16);
const STYLES = (process.argv[3] || "default,sponsored,cheap,premium").split(",");
const BASE = process.env.RINGMASTER_URL || "http://localhost:3000/ui/";
const MODE = process.env.MODE === "gm" ? "gm" : "booker";
const COMPANY = process.env.COMPANY || "";
const LAUNCH = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};

async function play(browser, style) {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.on("dialog", (d) => d.accept());
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "booking_board_v2.html");
  if (COMPANY) await page.addScriptTag({ url: BASE + "js/world-shows.js" });
  await page.evaluate(async ([name, mode, company]) => {
    const opening = company ? RingmasterShows.career(company, await RingmasterTalent.load(), name) : null;
    RingmasterState.startCampaign({ brand_name: name, mode, country: company || undefined, starting_cash: 150000 }, opening);
  }, [`Balance ${style}`, MODE, COMPANY]);
  const weeks = [], renewals = [];
  let ended = "";
  for (let i = 0; i < WEEKS; i++) {
    await page.goto(BASE + "booking_board_v2.html");
    if (await page.evaluate(() => RingmasterFinance.status().code === "insolvent")) { ended = "bank closed the promotion"; break; }
    // Renew anyone whose deal is about to run out, as a player would, if the bonus is affordable.
    const renewed = await page.evaluate(() => {
      const out = [];
      for (const w of RingmasterRoster.load())
        if (w.contract.weeksLeft <= 2) {
          try { RingmasterRoster.renew(w.name); out.push(w.name); } catch (error) { out.push(`${w.name} refused: ${error.message}`); }
        }
      return out;
    });
    if (renewed.length) renewals.push(...renewed.map((r) => `week ${i + 1}: ${r}`));
    await page.reload();
    await page.locator("#resetDefault").click();
    // Book the style: swap tired or unhappy wrestlers for rested ones, then set venue, price and sponsors.
    const booked = await page.evaluate((style) => {
      const R = RingmasterRoster, S = RingmasterState, Sim = RingmasterSim, week = S.getWeek();
      const roster = R.load();
      const can = (w) => R.status(w).canWrestle;
      const card = S.getBookingCard();
      const used = new Set();
      for (const seg of card) {
        const names = Sim.splitParticipants(seg.participants);
        const swapped = names.map((n) => {
          const w = roster.find((x) => x.name === n);
          if (w && (seg.type === "Match" ? can(w) : R.status(w).canAppear)) { used.add(n); return n; }
          const spare = roster.filter((x) => can(x) && !used.has(x.name) && !card.some((s) => Sim.splitParticipants(s.participants).includes(x.name))).sort((a, b) => a.fatigue - b.fatigue)[0];
          if (!spare) return n;
          used.add(spare.name);
          if (seg.winner === n) seg.winner = spare.name;
          if (seg.goalTarget === n) seg.goalTarget = spare.name;
          return spare.name;
        });
        seg.participants = names.length > 1 ? swapped.join(" vs. ") : swapped[0] || seg.participants;
        if (seg.titleMatch && !names.every((n, i) => n === swapped[i])) { seg.titleMatch = false; seg.titleId = ""; seg.titleName = ""; }
        if (seg.storylineId && !names.every((n, i) => n === swapped[i])) { seg.storylineId = ""; seg.storylineName = ""; seg.goal = seg.goal === "end" ? "" : seg.goal; }
        if (seg.goal && seg.goalTarget && !Sim.splitParticipants(seg.participants).includes(seg.goalTarget)) seg.goal = "";
      }
      const sponsors = RingmasterSponsors.available();
      if (style === "sponsored" || style === "premium") {
        const matches = card.filter((s) => s.type === "Match");
        matches.slice(0, 2).forEach((s, i) => (s.sponsorId = sponsors[i]?.id || ""));
        if (sponsors[2]) RingmasterSponsors.setRing(week, sponsors[2].id);
      }
      S.setBookingCard(card);
      // Every style signs a TV deal when one is offered, as a player would.
      if (RingmasterTv.offer().available) RingmasterTv.accept();
      const date = RingmasterCalendar.dateFor(week);
      if (style === "ringside") RingmasterSponsors.offers(date).forEach(({ place, sponsor }) => RingmasterSponsors.accept(date, place, sponsor.id));
      if (!date.special) {
        if (style === "cheap") RingmasterCalendar.setPlan(week, { venue: "hall", price: "value" });
        if (style === "premium") RingmasterCalendar.setPlan(week, { venue: "civic", price: "premium" });
      }
      return { problems: Promotion.bookingProblems(card) };
    }, style);
    await page.reload();
    if (await page.locator("#runShow").isDisabled()) { ended = `could not run week ${i + 1}: ${booked.problems.slice(0, 2).join(" | ")}`; break; }
    await page.locator("#runShow").click();
    await page.waitForURL("**/post_show_report_v2.html");
    await page.locator("#advanceWeek").click();
    await page.waitForURL(/campaign_dashboard|career_over|season_review/);
    const row = await page.evaluate(() => {
      const h = RingmasterState.getShowHistory()[0], s = RingmasterState.getCampaignState(), roster = RingmasterState.getRoster().map((w) => ({ ...w, contract: w.contract || { weeksLeft: 1 } }));
      return {
        week: h.week, overall: h.overall, net: h.fallout.cash, cash: s.cash, popularity: s.popularity, fanTrust: s.fanTrust, morale: s.morale,
        attendance: h.calendar?.attendance, special: Boolean(h.calendar?.special), sponsors: h.sponsors?.total || 0, tv: h.tv?.fee || 0,
        tired: roster.filter((w) => w.fatigue >= 60).length, unhappy: roster.filter((w) => (w.morale ?? 60) < 50).length,
        expired: roster.filter((w) => w.contract.weeksLeft <= 0).length,
        poached: (h.poached || []).map((w) => `${w.name} → ${w.rivalName || w.rival}`), rosterSize: roster.length,
        folded: (RingmasterState.readJson("ringmaster_world", null)?.folded || []).length, counter: Boolean(h.calendar?.counter),
        owner: RingmasterState.readJson("ringmaster_owner", null)?.confidence ?? null,
      };
    });
    weeks.push(row);
    const fired = await page.evaluate(() => RingmasterState.readJson("ringmaster_owner", null)?.dismissed || null);
    if (fired) { ended = `the owner dismissed the GM in Week ${fired.week} (${fired.reason}, confidence ${fired.confidence})`; break; }
    if (page.url().includes("career_over")) { ended = "bank closed the promotion"; break; }
  }
  const seasons = await page.evaluate(() => {
    const verdicts = RingmasterState.readJson("ringmaster_owner", null)?.verdicts || [];
    return (RingmasterState.readJson("ringmaster_seasons", null)?.reviews || []).map((r) => {
      const v = verdicts.find((x) => x.season === r.season);
      return `S${r.season} ${r.grade} (${r.score})${v ? ` owner ${v.met}/3, ${v.before}→${v.after}` : ""}`;
    });
  });
  await page.close();
  return { style, weeks, ended, errors, renewals, seasons };
}

function summarise({ style, weeks, ended, errors, renewals, seasons }) {
  const nets = weeks.map((w) => w.net), last = weeks[weeks.length - 1] || {};
  const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  return {
    style,
    weeksRun: weeks.length,
    ended: ended || "still running",
    avgRating: avg(weeks.map((w) => w.overall)),
    avgNet: avg(nets),
    worstNet: Math.min(...nets),
    bestNet: Math.max(...nets),
    finalCash: last.cash,
    popularity: `${weeks[0]?.popularity} → ${last.popularity}`,
    fanTrust: `${weeks[0]?.fanTrust} → ${last.fanTrust}`,
    morale: `${weeks[0]?.morale} → ${last.morale}`,
    maxTired: Math.max(0, ...weeks.map((w) => w.tired)),
    expiredAtEnd: last.expired,
    renewals: renewals.length,
    refusals: renewals.filter((r) => /refused/.test(r)).length,
    tvShows: weeks.filter((w) => w.tv).length,
    poached: weeks.flatMap((w) => w.poached).join(", ") || "none",
    rosterAtEnd: last.rosterSize,
    rivalsFolded: last.folded,
    counteredShows: weeks.filter((w) => w.counter).length,
    ...(MODE === "gm" ? { mode: "gm", ownerConfidence: weeks.map((w) => w.owner).join(" ") } : {}),
    seasons: seasons.join(", ") || "none finished",
    pageErrors: errors.length,
  };
}

(async () => {
  const browser = await chromium.launch(LAUNCH);
  const results = [];
  try {
    for (const style of STYLES) results.push(await play(browser, style));
  } finally {
    await browser.close();
  }
  for (const r of results) {
    console.log(JSON.stringify(summarise(r)));
    if (process.env.VERBOSE) {
      for (const w of r.weeks) console.log("   ", JSON.stringify(w));
      for (const n of r.renewals) console.log("    renewal", n);
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
