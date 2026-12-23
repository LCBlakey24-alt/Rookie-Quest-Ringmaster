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
| France | Alliance Catch France | Touring | ACF Choc | Dernier Round | Rideau Rouge | La Nuit des Colosses | Three bands |
| Spain | Liga Española de Wrestling | Touring | LEW Sin Frenos | Cuenta Atrás | Última Apuesta | Todo Arde | Two by two |
| Italy | Lega Wrestling Italia | Local | LWI Scontro | Resa dei Conti | Carnevale di Botte | Re per una Notte | Championship |
| Japan | Japan Ring Wrestling | National | JRW Zenkai | Thunder Drum | Red Storm | Final Bell | Red and cream |
| South Korea | Korea Wrestling Stars | Touring | KWS Overload | Blue Fire | Neon Tiger | Night of the Goblin | Night club |
| China | China Wrestling Union | Touring | CWU Firepower | Jade Rush | Dragon Night | Red Lantern War | Lattice |
| India | Bharat Pro Wrestling | National | BPW Dhamaka | Drums of War | Hard Rain | Thunder Season | Sashes |
| Australia | Australian National Wrestling | Touring | ANW Full Bore | Scrap Iron | Big Sky Showdown | Scorched Earth | Hemp and timber |
| New Zealand | Tasman Pro Wrestling | Local | TPW Haymaker | Hard Yards | After Dark | Fault Line | Blackout |
| South Africa | South Africa Wrestling Union | Local | SAWU Throwdown | Strike Gold | Hailstorm | Lightning Strike | Night club |
| Egypt | Egypt Wrestling League | Local | EWL Crossfire | Sunstroke | Set in Stone | Fall of the Pharaohs | Black and bright |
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
- its colours, lettering, pattern and logo on the screens, ring and barricade;
- the [equipment](#equipment) it owns;
- its set-up for the weekly show and for each month's special event. A change on the booking board stays with that kind of show and leaves the other three alone;
- four rival companies, the nearest ones first and never your own. Each has its own ten wrestlers and signs 14 more from outside the featured group.

All of this is written into the save when the career starts, under `house` in the brand profile. A later change to these lists never moves a career that is under way, and a rebrand keeps it. A save with a damaged `house` is refused with a reason. **Careers of your own, and every save from before this, have no `house` and are unchanged**: the eight founders, the four usual rivals and the same seeded draws.

Four of the companies used to be rivals under other names. An old save shows the new names, with the same popularity, wrestlers, dates and results. Finished reports keep the words they were saved with.

A 12-week trial with `tools/balance_run.cjs`, on default cards and $150,000, ended with $183,000 for AWU, $176,000 for DWL and $186,000 for TPW, against $127,000 for a career of your own. AWU's figure is the same with and without its screen-built scenery. Before it owned any equipment it ended with $93,000: the extra rating points win a TV deal sooner. These are single runs of each, not a tuned balance. **Take over a brand** gives each company its own starting budget.

## Each company's design

No two companies look alike. Each has its own:

- **lettering**, on every screen, apron, post and barricade panel;
- **pattern**, such as stars for AWU, diamonds for RBW and hazard stripes for DCL;
- **apron layout**, one of six ways to arrange the show's name, the logo and the pattern;
- **colours and logo**.

A promotion of your own has pinstripes, slanted Inter lettering and its initials for a logo. It has bare posts and rails while it plays community halls, and printed ones in bigger buildings.

If you rename a company you took over, its old logo goes, because the logo has the old initials in it. The initials of the new name take its place. The lettering and pattern stay. A show designed in the Studio changes the colour only.

`ui/js/show-brands.mjs` lists the designs and `ui/js/show-patterns.mjs` draws the patterns.

## Special events

Each of the 60 special events has a design made from its name:

- **a title** in lettering of its own, set in the event's own pair of colours;
- **an emblem**, such as a target for Hit List, a lighthouse for No Safe Harbor or a tiger for Neon Tiger, on the screens, the apron and the barricade;
- **a pattern** behind the title, such as rain for Hard Rain and clock gears for Time’s Up;
- **a stage** built round the same idea and sized to the building and the company. The emblem stands over the doorway of companies with a video wall. A small company has it cut from board, with the building's own message board in place of the wall.

The event stages are on the [booking board](RINGSIDE.md#stages-ramps-and-lights) in a list of their own, and any show can use one in its own colours.

In a career, a special event keeps its design for as long as it keeps its name. Rename it and it goes out in the company's own look, on the same stage.

## Equipment

What a company takes to a show follows its size:

| Size | Ring posts | Barricade | Apron | Owns |
| --- | --- | --- | --- | --- |
| National | Screens | Screens | Screens | Moving lights, video wall, electronic aprons, posts and barricade, screen-built scenery |
| Touring | Printed covers | Padded and printed | Printed cloth | Moving lights and video wall |
| Local | Bare steel | Steel rails with a few banners | Printed cloth | Nothing |

The stage follows the money too. A national company's scenery is [built from screens](PRODUCTION_INVENTORY.md#what-each-module-shows-in-a-3d-match) that each entrance takes over. A touring company paints its scenery, and hires a screen-built centrepiece for special events. A local company builds everything by hand.

On World shows, companies hire more for big nights. A touring company has electronic aprons and posts for its season finale only, and a local one hires lamps for its last two events.

When you take over a company it keeps what it owns, at no cost, and uses it at every show in a building with room for it. You can leave any of it out on **Production & Sponsors**. The equipment adds to the show's rating as if you had bought it, so a national company starts with 9.1 points and a touring one with 2.3.

## Rings

**Building and ringside** on the booking board changes the ropes, pads and posts, the mat, its edge and the logo on it. There are 18 sets of ropes, three plain mats and five edges, free for any career, in the show's own colours. A show with one colour uses cream for the second. A finished show keeps the ropes, mat and edge it was saved with. Until you choose, you get the usual ring, or the company's own.

## Files

| File | What it holds |
| --- | --- |
| `ui/js/world-art.js` | Countries, company names, initials, weekly and finale names, logos |
| `ui/js/world-shows.js` | Colours, rosters, the 80 shows, `night()` for the player and `career()` for a new career |
| `ui/world_shows.html`, `ui/js/world-shows-page.js`, `ui/css/world-shows.css` | The page |
| `ui/js/show-brands.mjs`, `ui/js/show-patterns.mjs` | Each company's lettering, pattern and layout |
| `ui/js/show-events.mjs`, `ui/js/event-emblems.mjs`, `ui/js/event-patterns.mjs` | Each special event's title, emblem and pattern |
| `ui/js/event-stages.mjs`, `ui/js/event-scenery.mjs`, `ui/js/stage-props.mjs` | The 60 event stages |
| `ui/js/ring-looks.mjs` | What each ring looks like |
| `assets/fonts/` | The 20 company typefaces and 60 event ones, cut down by `tools/build_fonts.py` |
| `assets/world/promotions/` | Logos, drawn by `tools/build_world_logos.cjs` |
| `assets/world/shows/` | Stage pictures, taken in the game's own halls by `tools/render_world_shows.cjs` |

The logos are drawn in code. Their lettering is set in open fonts from [Google Fonts](https://github.com/google/fonts) under the SIL Open Font License. The game ships a small copy of each with only the characters it needs, listed with their authors in [`assets/fonts/CREDITS.md`](../assets/fonts/CREDITS.md).

## Checks

- `tests/browser/world-shows.test.cjs`: names and initials, rosters, building sizes, main events, all 20 opening careers, saves and set-ups.
- `tests/browser/show-brands.test.cjs`: 20 different designs, fonts and licences, plain mats, saved mat choices, and equipment by size.
- `tests/browser/show-events.test.cjs`: 60 titles, fonts and licences, emblems, patterns, and event colours in a career.
- `tests/browser/event-stages.test.cjs`: every event stage in every building, its colours and how it moves.
- `tests/browser/led-ring.test.cjs`: rails, printed panels and post covers in the 3D hall.
- `tests/browser/world-shows-page.cjs`: opens every company in Chromium, watches a show in 3D and compares the career before and after.
- `tests/browser/company-career.cjs`: takes over a company, runs a weekly show and a special event, and replays the first.
- `tests/browser/state-sim.test.cjs`: a career from before the rivals were renamed.

## Limits

- Wrestlers at the 16 companies that aren't your rivals can still be signed from Scouting as free agents.
- The finale's title match is fixed on the World shows page. In a career, you book it.
- The name check was a web search for companies with the same names. It is not a trademark search.
- Most of the roster has drawn portraits. Few have a photo.
