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
- **No show spends more on its look than it can afford.** See [Budgets](#budgets).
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

A 12-week trial with `tools/balance_run.cjs`, on default cards and $150,000, ended with $154,000 for AWU, $175,000 for DWL and $182,000 for TPW, against $127,000 for a career of your own. Before stages had [a price](RINGSIDE.md#what-a-look-costs), AWU ended with $183,000: it pays for the grandest look. These are single runs of each, not a tuned balance. **Take over a brand** gives each company its own starting budget.

## Underground leagues

Below the 20 companies are six small leagues, where a wrestler starts out before a company with a building will look at them. Pick **Underground** on **Watch world shows**. Each has two nights to watch, a regular one and a big one, with three matches each.

| League | Place | Ring | Regular night | Big night |
| --- | --- | --- | --- | --- |
| OMW, Open Mat Wrestling | Empty warehouse | No ropes | Loading Bay | Long Way Down |
| LGW, Locked Gate Wrestling | Underground car park | Eight sides and a cage | Barrier Down | Level Minus Two |
| DEW, Deep End Wrestling | Drained swimming pool | Old ring with ropes | Cold Water | No Lifeguard |
| RYW, Rust Yard Wrestling | Scrapyard | No ropes | Weighed In | Written Off |
| OBW, Old Barn Wrestling | Old barn | Old ring with ropes | Barn Night | The Last Straw |
| NSW, Night Shift Wrestling | Boiler house | Eight sides and a cage | Clocking On | Nobody Leaves |

- **There is no money.** A league has a ring, a ramp and a crowd. It has no stage, screens, moving lights, fireworks, sponsors or hired equipment. Its name is painted on the wall over the door and sprayed on the cloth round the ring.
- **It is rough.** The ring stands on bare concrete with no mats, and rusty fence runs up both sides of the ramp and all the way round the crowd barrier. The six places are described under [Underground places](RINGSIDE.md#underground-places).
- **The rings change the fight.** See [Fights underground](RINGSIDE.md#fights-underground).
- **The wrestlers** come from the scouting directory, past the 200 the companies have signed. There are eight to a league, and nobody is in two. They are less skilled than the smallest company's roster.
- The results are fixed, as they are for the companies. The names on the card are in no particular order, so the first one is not always the winner.

You cannot take over a league, and a career cannot book one of these places or take the ropes down. The career of a single wrestler, working up from here, is [planned and not built](GAME_SPEC_AND_ROADMAP.md#wrestler-career-from-the-underground-up).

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

| Size | Ring | Ring posts | Barricade | Apron | Owns |
| --- | --- | --- | --- | --- | --- |
| National | 20 feet | Screens | Screens | Screens | The ring, moving lights, video wall, electronic aprons, posts and barricade, screen-built scenery |
| Touring | 18 feet | Printed covers | Padded and printed | Printed cloth | The ring, moving lights and video wall |
| Local | 16 feet | Bare steel | Steel rails with a few banners | Printed cloth | Nothing beyond the ring everybody starts with |

The stage follows the money too. A national company's scenery is [built from screens](PRODUCTION_INVENTORY.md#what-each-module-shows-in-a-3d-match) that each entrance takes over. A touring company paints its scenery, and hires a screen-built centrepiece for special events. A local company builds everything by hand.

National and touring companies sell sides of the ring as well, more of them for a bigger night. A national company sells one at a weekly show and three at its season finale. A touring one sells one at a special event and two at its finale. On screens the names scroll, except on the left of the main camera, where they stay still. Local companies keep every side for themselves.

On World shows, companies hire more for big nights. A touring company has electronic aprons and posts for its season finale only, and a local one hires lamps for its last two events.

When you take over a company it keeps what it owns, at no cost, and uses it at every show in a building with room for it. You can leave any of it out on **Production & Sponsors**. The equipment adds to the show's rating as if you had bought it, so a national company starts with 9.9 points and a touring one with 2.7.

## Budgets

Each show's stage, lights, hired equipment and fireworks have to fit a budget worked out from what the night brings in: a well-filled building at that venue's usual ticket price, plus the television money.

| Size | Seats filled | TV, weekly / special | Fireworks, weekly to finale |
| --- | ---: | ---: | --- |
| National | 95% | $40,000 / $60,000 | Fountains and a curtain, then the full display, then a stadium sky |
| Touring | 85% | $5,000 / $12,000 | A few fountains, then fountains and a curtain, then the full display |
| Local | 75% | None | None, then a few fountains, then fountains and a curtain |

A weekly show can spend 15% of its takings on how it looks, a special event 20% and a season finale 30%. The rest pays for the building, the wrestlers and the crew. So a national finale in a stadium has the most to spend, and a local weekly show in a school gym has a few hundred dollars for a hand-built set and a plain floor. The gym shows gave up moving lights to stay inside it, and Australia's Scrap Iron has a smaller display.

Each show on **Watch world shows** says what it spends, with the list behind it. The prices are the ones [on the booking board](RINGSIDE.md#what-a-look-costs), and hired equipment costs what it does on **Production & Sponsors**. A stage is charged at its full price, as if it were new. What a company owns costs nothing on the night.

A company you take over starts with these looks and pays for them out of its own bank. You can change any of it.

## Sponsors

Each show carries invented sponsors: seven at a national company's finale, one at a local weekly show. **Sponsors at ringside** under a show lists who is where. They are in the [same places as in a career](RINGSIDE.md#sponsors-at-ringside). A company you take over starts with no deals of its own.

## Rings

**Building and ringside** on the booking board changes the ropes, pads and posts, the mat, its edge and the logo on it. There are 18 sets of ropes, three plain mats and five edges, free for any career, in the show's own colours. A show with one colour uses cream for the second. A finished show keeps the ropes, mat and edge it was saved with. Until you choose, you get the usual ring, or the company's own.

## Files

| File | What it holds |
| --- | --- |
| `ui/js/world-art.js` | Countries, company names, initials, weekly and finale names, logos |
| `ui/js/world-shows.js` | Colours, rosters, the 80 shows, `budget()`, `night()` for the player and `career()` for a new career |
| `ui/js/underground.js` | The six leagues, their wrestlers and their 12 nights |
| `ui/js/den-plan.mjs`, `ui/js/ringside-den.mjs` | The six underground places: sizes, lamps and colours, and what is built in them |
| `ui/world_shows.html`, `ui/js/world-shows-page.js`, `ui/css/world-shows.css` | The page |
| `ui/js/show-brands.mjs`, `ui/js/show-patterns.mjs` | Each company's lettering, pattern and layout |
| `ui/js/show-events.mjs`, `ui/js/event-emblems.mjs`, `ui/js/event-patterns.mjs` | Each special event's title, emblem and pattern |
| `ui/js/event-stages.mjs`, `ui/js/event-scenery.mjs`, `ui/js/stage-props.mjs` | The 60 event stages |
| `ui/js/ring-looks.mjs` | What each ring looks like |
| `assets/fonts/` | The 20 company typefaces, six league ones and 60 event ones, cut down by `tools/build_fonts.py` |
| `assets/world/promotions/` | Logos, drawn by `tools/build_world_logos.cjs` |
| `assets/world/shows/` | Stage pictures, taken in the game's own halls by `tools/render_world_shows.cjs` |

The logos are drawn in code. Their lettering is set in open fonts from [Google Fonts](https://github.com/google/fonts) under the SIL Open Font License. The game ships a small copy of each with only the characters it needs, listed with their authors in [`assets/fonts/CREDITS.md`](../assets/fonts/CREDITS.md).

## Checks

- `tests/browser/world-shows.test.cjs`: names and initials, rosters, building sizes, main events, all 20 opening careers, saves and set-ups.
- `tests/browser/show-brands.test.cjs`: 20 different designs, fonts and licences, plain mats, saved mat choices, and equipment by size.
- `tests/browser/ringside-sponsors.test.cjs`: which sponsors each show has, and where.
- `tests/browser/show-budget.test.cjs`: every show inside its budget, and what each size can and cannot have.
- `tests/browser/show-events.test.cjs`: 60 titles, fonts and licences, emblems, patterns, and event colours in a career.
- `tests/browser/event-stages.test.cjs`: every event stage in every building, its colours and how it moves.
- `tests/browser/led-ring.test.cjs`: rails, printed panels and post covers in the 3D hall.
- `tests/browser/underground.test.cjs`: six leagues, their wrestlers, repeatable nights, no money spent, pictures, lettering and licences.
- `tests/browser/underground-fights.test.cjs`: what happens in a ring without ropes and in a cage. See [Fights underground](RINGSIDE.md#fights-underground).
- `tests/browser/world-shows-page.cjs`: opens every company and league in Chromium, watches a company's show and two league nights in 3D, and compares the career before and after.
- `tests/browser/company-career.cjs`: takes over a company, runs a weekly show and a special event, and replays the first.
- `tests/browser/state-sim.test.cjs`: a career from before the rivals were renamed.

## Limits

- Wrestlers at the 16 companies that aren't your rivals can still be signed from Scouting as free agents.
- The seats filled and television money on World shows are set by company size. They are not a simulated season.
- The finale's title match is fixed on the World shows page. In a career, you book it.
- The name check was a web search for companies with the same names. It is not a trademark search.
- Most of the roster has drawn portraits. Few have a photo.
- The six league names and six of their 12 night names were part of the web search. The other six night names, Loading Bay, Barrier Down, Cold Water, Weighed In, Barn Night and Clocking On, were not looked up.
- A league has no champion, no season and no story yet. It is two nights to watch.
