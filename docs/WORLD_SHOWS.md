# Ready-made companies and their shows

Twenty wrestling companies, one in each country of the game, each with a logo, ten wrestlers, a champion and four shows of a season. Open **Watch world shows** on the main menu to browse them, or **Take over a brand** to run one.

Every name, logo, wrestler and event is invented. See the [fictional content policy](FICTIONAL_CONTENT_POLICY.md).

| Country | Company | Size | Weekly show | First month | Second month | Season finale | Ring |
| --- | --- | --- | --- | --- | --- | --- | --- |
| United States | American Wrestling Union | National | AWU Uproar | Hit List | Glass Jaw | No Safe Harbor | Tricolour |
| Canada | Dominion Wrestling League | Touring | DWL Breakaway | Black Ice | Cold Front | Icebreaker | Frost |
| Mexico | Lucha Nacional Mexicana | National | LNM En Llamas | Noche de Rivales | Erupción | Sol de Medianoche | Festival |
| Brazil | Força Brasil Wrestling | National | FBW Pancada | Queda Livre | Acerto de Contas | Onda de Choque | Tide |
| Argentina | Unión Argentina de Catch | Local | UAC Furia | Viento Blanco | Sin Rendición | Bajo Cero | Sashes |
| United Kingdom | Royal British Wrestling | National | RBW Ruckus | Last Orders | Locked In | Time’s Up | Velvet |
| Germany | Deutsche Catch Liga | National | DCL Vollgas | Stahlhart | Schwerkraft | Feuertaufe | Steelworks |
| France | Alliance Catch France | Touring | ACF Choc | Dernier Round | Rideau Rouge | La Nuit des Colosses | Two halves |
| Spain | Liga Española de Wrestling | Touring | LEW Sin Frenos | Cuenta Atrás | Última Apuesta | Todo Arde | Chequers |
| Italy | Lega Wrestling Italia | Local | LWI Scontro | Resa dei Conti | Carnevale di Botte | Re per una Notte | Championship |
| Japan | Japan Ring Wrestling | National | JRW Zenkai | Thunder Drum | Red Storm | Final Bell | Rising disc |
| South Korea | Korea Wrestling Stars | Touring | KWS Overload | Blue Fire | Neon Tiger | Night of the Goblin | Night club |
| China | China Wrestling Union | Touring | CWU Firepower | Jade Rush | Dragon Night | Red Lantern War | Lattice |
| India | Bharat Pro Wrestling | National | BPW Dhamaka | Drums of War | Hard Rain | Thunder Season | Sashes |
| Australia | Australian National Wrestling | Touring | ANW Full Bore | Scrap Iron | Big Sky Showdown | Scorched Earth | Red earth |
| New Zealand | Tasman Pro Wrestling | Local | TPW Haymaker | Hard Yards | After Dark | Fault Line | Blackout |
| South Africa | South Africa Wrestling Union | Local | SAWU Throwdown | Strike Gold | Hailstorm | Lightning Strike | Night club |
| Egypt | Egypt Wrestling League | Local | EWL Crossfire | Sunstroke | Set in Stone | Fall of the Pharaohs | Linen |
| Nigeria | Lagos Wrestling Entertainment | Local | LWE Wahala | Big Noise | Power Cut | Crown of Lagos | Stripes |
| United Arab Emirates | Gulf Wrestling Alliance | Touring | GWA High Rise | Falcon Strike | Vertigo | City of Gold | Velvet |

## The rules

- A company is known by its initials, and its weekly show carries them: AWU Uproar, RBW Ruckus. Only a special event has a name of its own.
- **A weekly show is never in an arena or a stadium.** Those are for special events. A national company runs its weekly show in a fieldhouse or a theatre and its finale in a stadium. A touring company goes up to an arena. A local company runs its weekly show in a school gym or a community hall and books a fieldhouse or a theatre for its finale.
- Each show has its own building, stage, ramp, lights, barricade and ringside space, all from the choices on the [booking board](RINGSIDE.md#stages-ramps-and-lights). No two shows have the same set-up, and no two companies have the same ring.
- The wrestlers are the featured 200 of the scouting directory, RM009 to RM208, ten to a company and nobody in two.

## Watching one

**Watch world shows** lists the companies by region. Each has a page with its champion, its roster and a picture of every stage. **Watch** opens the [ringside player](RINGSIDE.md) on that night: a show opening, two matches and the main event. The results are fixed for each show, so a night is the same every time you watch it. The usual question comes up before anything in 3D loads. Watching never reads or changes a career.

## Running one

**Take over a brand** starts a career with that company:

- its ten wrestlers. The first eight have the same popularity, energy and momentum as the eight in a career of your own, and there are two beginners;
- its champion, a second title and a tag team title, two running stories and three or four tag teams;
- its colours on the screens, ropes and aprons;
- its set-up for the weekly show and for each month's special event. A change on the booking board stays with that kind of show and leaves the other three alone;
- four rival companies, the nearest ones first and never your own. Each has its own ten wrestlers and signs 14 more from outside the featured group.

All of this is written into the save when the career starts, under `house` in the brand profile. A later change to these lists never moves a career that is under way, and a rebrand keeps it. A save with a damaged `house` is refused with a reason. **Careers of your own, and every save from before this, have no `house` and are unchanged**: the eight founders, the four usual rivals and the same seeded draws.

Four of the companies used to be rivals under other names. An old save shows the new names, with the same popularity, wrestlers, dates and results. Finished reports keep the words they were saved with.

A 12-week trial with `tools/balance_run.cjs`, on default cards and $150,000, ended with $93,000 for AWU, $186,000 for TPW and $191,000 for JRW as a General Manager, against $127,000 for a career of your own. These are single runs of each, not a tuned balance. **Take over a brand** gives each company its own starting budget.

## Rings

**Ring** under **Building and ringside** on the booking board changes the canvas, ropes, pads and posts. There are 18 to choose from, free for any career, in the show's own colours. A show with one colour uses cream for the second. A finished show keeps the ring it had. The usual ring is still what you get until you choose another.

## Files

| File | What it holds |
| --- | --- |
| `ui/js/world-art.js` | Countries, company names, initials, weekly and finale names, logos |
| `ui/js/world-shows.js` | Colours, rosters, the 80 shows, `night()` for the player and `career()` for a new career |
| `ui/world_shows.html`, `ui/js/world-shows-page.js`, `ui/css/world-shows.css` | The page |
| `ui/js/ringside-ringlook.mjs` | What each ring looks like |
| `assets/world/promotions/` | Logos, drawn by `tools/build_world_logos.cjs` |
| `assets/world/shows/` | Stage pictures, taken in the game's own halls by `tools/render_world_shows.cjs` |

The logos are drawn in code. Their lettering is set in open fonts from [Google Fonts](https://github.com/google/fonts) under the SIL Open Font License, listed under `FACES` in the tool. The fonts themselves are not in the project.

## Checks

- `tests/browser/world-shows.test.cjs`: names and initials, rosters, building sizes, main events, all 20 opening careers, saves and set-ups.
- `tests/browser/world-shows-page.cjs`: opens every company in Chromium, watches a show in 3D and compares the career before and after.
- `tests/browser/company-career.cjs`: takes over a company, runs a weekly show and a special event, and replays the first.
- `tests/browser/state-sim.test.cjs`: a career from before the rivals were renamed.

## Limits

- Wrestlers at the 16 companies that aren't your rivals can still be signed from Scouting as free agents.
- The finale's title match is fixed on the World shows page. In a career, you book it.
- The name check was a web search for companies with the same names. It is not a trademark search.
- Most of the roster has drawn portraits. Few have a photo.
