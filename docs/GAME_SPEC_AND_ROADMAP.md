# Ringmaster: game specification and build order

Read this before planning or coding a feature. This is the current product direction, not a list of things already shipped. The [mega backlog](../GAME_FEATURES_AND_BACKLOG.md) is an idea bank; the order and acceptance tests below take priority over older schedules and engine proposals.

**Official game logo:** Use the [original Rookie Quest Games artwork](../assets/branding/ringmaster-logo.png) for the title and menu when integrating the gameplay draft. Older draft artwork and in-game promotion crests are not the primary Ringmaster mark.

## What exists, and where

| Track | Evidence and limits |
| --- | --- |
| GitHub `main` (reviewed at `eb32c98`) | Static HTML/JS browser prototype in `ui/`, with new Ringmaster wordmark and Rookie Quest Games credit. Serve the repository and open `/ui/intro_screen.html`. Do not assume a route, control, or animated marketing mockup is a working feature. |
| Browser gameplay draft [#4](https://github.com/LCBlakey24-alt/Rookie-Quest-Ringmaster/pull/4) (reviewed at `acc3ee2`) | Development track only. Includes work on shared browser navigation, validated booking, save import/export, report replay safeguards, a GM resolver, and a directory with 1,000 proposed casting records (including eight starter names) and a signing flow. Signing and persistence were exercised with mocked page/storage at an earlier draft revision, not the complete browser-to-booking/export loop. Fees and some attributes are placeholders; a thousand rows and portrait references do not prove a thousand deep playable wrestlers. Reconcile with current main; retain the approved WebP and publisher mark without restoring outdated gameplay. |
| Python prototype | `src/ringmaster/` and `tests/`: separate CLI/domain prototype with seeded simulation, finances, morale, stories, contracts, geographic scope and saves. Its rules and persisted state do not automatically power the browser. |
| Public and private tracks | The [Rookie Quest Games hub](https://rookie-quest-umber.vercel.app/games) points to source, not to an independently verified hosted Ringmaster browser build. Do not count separately reported private scouting snapshots as features on main or pile their roster counts on top of the draft. The older RQW WWE 2K/YouTube project is unrelated. |

## The pitch

Run a fictional wrestling promotion and make decisions with consequences across the ring, locker room, box office and wider wrestling world. One show should be fun to book. Several weeks should reveal consequences and create new choices. New depth should change a decision, not just add another number or screen. Keep the management screens plain and readable until the season loop is reliable.

### Mode boundaries

| Mode | The player controls | The player does not control |
| --- | --- | --- |
| **Promoter / Show Creator** (first playable) | In the behind-the-scenes world, choose match participants, winners and finishes; decide who to protect, build stories, allocate airtime and manage shows, venues, talent and risk. Start offline with solo/private play and AI rival promotions. | Crowd reaction, locker-room response, demand, injuries or the business outcome. A planned finish is distinct from an actual finish if a later, approved incident mechanic changes it. |
| **GM** (first playable) | In the wrestling fiction, book matches, set stakes and manage the roster, egos, wages, trades/loans, hiring/release and owner objectives. Eventually move between promotions without losing the career. | Winners and finishes. Booking and save import must reject scripted outcome fields in this mode; the engine resolves and saves them. The UI must not expose an override. |
| **Wrestler Career** (later) | Create a wrestler and follow an open career: training, travel, contracts, relationships, rivalries and important match decisions. | Promotion-wide booking and guaranteed match results. |
| **Story career** (later; “Legendary” working title) | Create a wrestler, then follow a branching written story with texts, email, travel scenes and optional short challenges. Add chapters without restarting a save. | The latest chapter is not part of the management MVP. No requirement for full-time character control. |

Use one world, calendar, identity model and save contract where possible. Keep selected mode explicit in the save. Private offline/AI competition comes before ranked online. Consider cosmetic rank rewards first; keep competitive power and mode rules fair. Text event logs come before 3D highlights; full match animation is not a prerequisite for release.

## Phase 0: stabilise before expanding

- Inspect main, active draft and owning workspace; pin the intended base and preserve existing saves. Resolve only actual conflicts and preserve the approved company/game marks.
- Give each wrestler, show, match, promotion, title and storyline an immutable ID. A ring name, mask or look can change; identify competitors by ID, keep historical alias snapshots, and surface ambiguous legacy names for repair rather than silently booking phantom wrestlers.
- Settle a show exactly once. Apply results, title state, dated injuries, match history, attendance, cash, momentum and calendar once or roll back cleanly. Reject stale tabs/retries and malformed imports; report archives never mutate the career. Keep old saves readable using tested migrations; use disposable test copies.
- Specify versioned save inputs and outputs before deeply extending both prototypes. Start with a documented browser state interface and deterministic fixtures; compare Python behavior where useful without quietly replacing either engine. Any engine migration or cloud account flow needs a separate decision.
- Completed show events should include wrestler IDs, alias snapshots, match stakes, actions and outcomes. A fixed seed plus inputs and IDs must reproduce the same result after a pure alias change and reload. Do not rely on browser tab order or list order.

## 11 December playthrough audit: next decisions

**Revisions:** `main` at `eb32c98`, gameplay draft [#4](https://github.com/LCBlakey24-alt/Rookie-Quest-Ringmaster/pull/4) at `acc3ee2`. Disposable Chromium saves only. The separate Python suite passed 46 tests on each revision. The draft passed 11 JavaScript tests plus its browser suite, including 21 responsive layout checks.

| Priority | Finding | Done when |
| --- | --- | --- |
| P0 · confirmed on main | The dashboard's **Open Last Report** opens a writable legacy page. After one show, reopening it and clicking Advance Week moved Week 2 to Week 3, added a second show and credited another $4,000 without booking a new event. The equivalent read-only archive worked in the draft. | Reconcile the draft with main and keep every historic link read-only. A stale tab, repeated click, refresh or reopened report cannot alter cash, roster, title history or the calendar. Run the check against old saves too. |
| Reconciled build · branch `claude/intelligent-dijkstra-42fbly`, not merged or published | Draft #4 (`acc3ee2`) merged onto main (`9633e10`) on this branch, resolving the three P0 rows around it. Gameplay pages and state come from the draft, including its read-only report archive; the official PNG mark is on the title screen and shared header. Career mode is now fixed when a career starts: rebranding keeps the mode, saves without a mode stay Booker, and import rejects an unknown mode or a GM card carrying a winner, finish or protected loser, leaving the current career untouched. Passed 46 Python tests, 14 JS tests and the browser playthrough (now also a GM rebrand attempt) on disposable saves. **Limits:** not run against older real saves or physical devices; the brand creator's default promotion/show preview still uses the legacy SVG; GM match results in a *completed* report are not re-validated on import. | Review, then merge by explicit approval. Repeat the checks on whatever lands on main. |
| P0 · confirmed on draft | Editing an existing GM promotion's branding allows switching it to Booker/Promoter. The booking board then exposes winner selection in the same save. Save validation also does not currently check mode-specific booking fields on import. | Store the ruleset as career identity, not branding. Keep changing name/colour possible, but never unlock scripted finishes; reject incompatible saved cards clearly without altering the existing career. |
| P0 · integration blocker | A trial merge conflicts in `README.md` and `ui/main_menu.html`. Main holds approved branding; #4 holds the playable browser work. | Preserve the approved artwork and one active start/booking/report route. Repeat the browser checks on the reconciled build before calling it playable publicly. |
| P1 · depth, not a missing button | The draft supports a one-time sign-and-book flow. The 1,000 scouting records and name-derived prices do not yet establish deep, persistent wrestler histories or a contract economy. | Give wrestlers stable IDs across renamed aliases. A signed worker can be booked, stage an actual performance, collect a recurring contract cost, and reopen or import correctly. Scout judgments cite dated events. |
| P1 · feature work | Five shows can be settled in each mode, but the test uses valid default cards, not a developing rivalry or a working multi-show calendar. | Book a four-week rivalry into a special event with a real budget and believable differences between modes. See title lineage, exposure, locker-room reaction and gate changes after reload. |

**Draft browser checks:** New campaigns in Booker and GM each progressed four regular shows and a user-selected pay-per-view to Week 6. Lux Warden signed for $28,500, appeared once in the booking picker, and remained signed in a fresh browser profile after export/import. Both runs kept their five reports, week and cash. Historical reports in the draft did not expose Advance Week. This is two test careers in a single promotion, not a full audit of all 1,000 wrestler records or long-term AI worlds.

### The next useful features, in order

1. **Booking with a purpose.** Give each match a goal (build a challenger, protect a loser, end a feud) and show what actually happened. A Promoter gets to choose the finish; a GM can set the stakes but must handle the result.
   - *First slice on branch `claude/intelligent-dijkstra-42fbly` (not merged):* a match can carry one goal (build a challenger, protect a wrestler, end a feud). The card will not run if the goal names a wrestler outside the match or has no storyline to end. The night report and its read-only archive state whether each goal was achieved and why, judged on the actual winner, finish and match score in both modes; each result moves story clarity by one point. Passed 16 JS tests and the browser playthrough (GM goal booked, reported live and in the archive, export/import round trip). **Limits:** goals do not yet change momentum, morale or the storyline's status; default matches often score 80+, so goals are currently easy to hit; a goal cannot be edited after the segment is added.
2. **A small working calendar.** One home arena, a competing date and one special event. Show cost and talent conflicts before confirming. Add a second weekly show or touring only once the calendar correctly charges and advances each date.
   - *First slice on branch `claude/intelligent-dijkstra-42fbly` (not merged):* each four-week month has four home-arena dates, one seeded rival date and at most one special event. The dashboard lists the month with projected crowd, gate and hire; confirming the special event shows deposit, balance, rival clash and fatigue risks first, charges a $10,000 deposit once and cannot be moved. The calendar, not the card, now sets Weekly show or Pay-per-view on the booking board and in the report. Each settled show charges venue hire and banks its gate once, recorded on the report and history entry. Passed 21 JS tests and the browser playthrough (deposit, three dates run, special event charged once, archive reopen unchanged). **Limits:** venue sizes, prices and the rival's 25% draw are fixed placeholder numbers; the rival is a calendar entry, not a simulated promotion; a month can pass with no special event and no consequence; a skipped week cannot occur yet because the week only advances by running a show; the cosmetic arena-tier picker is unrelated to the charged venue.
3. **A credible roster.** Contracts, fatigue/recovery, morale and refusals should affect who can work. Start with a useful roster and a handful of recruits; do not treat portrait count as readiness.
4. **A backstage inbox.** Link messages to real booking decisions: a wrestler objects to losing twice, an agent wants guaranteed dates, or an owner asks for a costed plan. Decisions leave a record the next show can use.
5. **Then expand the world.** Add independent rival promotions, venue economics, scouting from real results and seasonal play. Park ranked online, 3D and both wrestler career modes until Promoter and GM saves are stable.

## Phase 1: one month worth playing

Use one promotion, a champion and challenger, a small usable roster, four weekly shows and one special event. Keep the core flow short: open the office, read urgent news, plan, book, simulate, review, then advance. Both modes should use this loop, with distinct outcome controls.

| Page | Minimum functional layout |
| --- | --- |
| Start | New Career (choose Promoter or GM), Continue, Load/Import, Settings; identify prototype vs unavailable features. |
| Office / Desk | Date, next show, cash and commitments, inbox, owner goal where relevant, primary Book/Review control. Calendar shows booked shows, travel, recovery, contracts and deadlines. |
| Booking | Available talent and segment types, running order with reorder controls, time and conflicts, selected segment settings and consequences. Match stakes/eligibility in both modes; winner/finish only in Promoter. Allow promos, angles and matches to set up the big event. |
| Roster & Scouting | Search/sort by style, region, availability, cost and scout confidence where known; detail panel for profile, traits, health, wage/expiry and dated evidence. Record deal terms, prevent double signings, link a signing to booking. |
| Stories & Titles | Feud beats and payoff dates, title eligibility, champion and full title lineage; archived aliases remain readable. A feud not booked should not get imaginary heat or a fabricated report. |
| Results | Short segment-by-segment show report, risks, gate/cost/profit, crowd, morale, injuries, changes to stories, and next actionable choice. Distinguish hard results from staff opinion. Older reports open read-only. |

Define rules as fixtures: missing participants, booked twice in conflicting segments, bad duration, champion absent, protected defeat, draw/no contest, count-out or DQ where title rules require retention. Match types define their own eligible finishes and title handling. Keep GM results deterministic and apply Promoter's valid choices.

## Phase 2: meaningful management

1. **Talent and health.** Profiles tie origin, primary/secondary style, in-ring technique, psychology, stamina, promo skills, chemistry, ambition, reliability, injury risk and travel tolerance to outcomes. Add injuries, recovery, training and opportunities; show availability at booking. Different personalities should create trade-offs, not a universally best type.
2. **Scout the world.** Academy, regional shows and free agents yield information based on actually saved performances. Date and attribute each observation, indicate confidence, and separate public history from inferred ratings and medical unknowns. Do not claim an academy or rival show occurred unless world simulation produced it. Expand portrait/name variety after identity and roster flows work.
3. **Contracts, wages and agents.** Term, guarantee, appearance fees, bonuses, exclusivity, touring availability, role promises, renewals, opt-outs, loans/trades where permitted, early release and budgets. A deal may counter, stall or be declined. Show costs before confirming and send expiry messages; save negotiation state. Distinguish one-off scouting offers from recurring commitments.
4. **Venue, cadence and travel.** Book capacity/availability, operating/travel costs, regional demand, ticket prices, staffing and production. Home-base vs tour affects reach, fatigue and spend; a second weekly show is a trade-off rather than free money. Let expenses and demand turn a full venue into a bad financial decision or a small hall into a good one.
5. **Story and popularity.** Transfer momentum through opponents, build feuds toward payoffs and track overexposure/rematch fatigue. Separate wrestler popularity, momentum, regional draw and morale. Explain what happened without revealing the engine's hidden truth. Monitor repeat bookings, exhausting crowds and consecutive dates.
6. **Owners and rival promotions.** Add GM objectives, praise, escalating warnings, dismissal and applications in the same career. Rivals book their own shows, employ talent and compete for regions/slots even when unattended; world news links to real saved events. Promoter mode finances/reputation remain distinct from GM owner requests.
7. **Long-career economics.** Gate, TV/streaming, merch, sponsorship, venue costs, payroll and travel are separate ledgers; show weekly runway and season summaries. Add promotions, graduates, retirements and new prospects without changing established identities. Require controlled multi-season tests for impossible rosters, bankruptcies, absent champions and runaway cash.

## Phase 3 and later

- First-hour onboarding, accessible keyboard focus and readable large-screen controls. Use approved master wordmark/credit, calm sports-management screens and optional short skippable transitions; no long intro blocking Continue. Controller, Windows/Steam packaging and testing are distinct from browser simulation. Any console or mobile release is separately validated.
- Private multiplayer and then ranked online only after closed, trustworthy outcomes, reconciliation, moderation, abuse prevention and concurrency are proven. Offline play should remain usable without an account.
- Later: full open Wrestler Career, branching chapter-based story, structured replay/highlights and eventual 3D. Planned features should not appear as enabled buttons or public copy saying they already work.

## Release gates and regression checklist

- Run the relevant Python suite, available JS regressions and browser checks from the target branch. Run both modes through the opening month, including a career replacement, safe archive reopen and export/import. Confirm cash, titles, injuries/availability, morale, standings/history and week counts survive.
- Signing case on a draft with scouting: choose Lux Warden (RM009) or another pinned test fixture; offer below required budget, then sign exactly once with sufficient cash. Book and run a show, cold reload and import in fresh storage, verify signed wrestler ID, finance entry and dated result, then reopen old report without advancing or recharging. Repeat after a pure alias/mask change: same simulated inputs and ID, old report retains old alias. Name-derived seed/fee placeholders should not regress into production identity.
- Verify keyboard only, 390/768/1440 px as appropriate and readable desktop/TV layout; physical devices and native builds are separate evidence. Test stale UI and interrupted writes using disposable data.
- Keep fictional names, logos, rosters and marks by default. Avoid cloning licensed properties and shipping third-party assets without explicit permission/licensing. Keep private saves and fixtures out of public bundles.
- No “Play” link on the hub until a public browser build is verified. Test and report what ran, at what revision and with which save; do not equate a PR, local server or test schedule with a live release.
