# Rookie-Quest-Ringmaster

<img src="assets/branding/ringmaster-logo.png" alt="Ringmaster" width="300">

## Play the browser prototype

Run `python -m http.server 3000` from this repository, then open `http://localhost:3000`. Create a promotion, book a show, review the results, and advance the week. Progress stays in this browser; use **Export save** on the main menu to keep a backup.

The latest visual and gameplay pass is documented in [the review](docs/REVIEW_2026-12-10.md). See [Ringside after dark](docs/design/RINGSIDE_AFTER_DARK.md) for the palette, logo family, promotional images and Rookie Quest website handoff. The visual asset catalogue is at `ui/brand_assets.html`.

### Managing a show

Start with the [opening month walkthrough](docs/SHOW_NIGHT.md). Edit the running order and use **Choose wrestlers** to check style, energy and injury risk. Set each match to **Conserve energy**, **Standard** or **Push the pace**. **Run show** leads to the report. **Watch live** opens the [TV cut](docs/RINGSIDE.md#watch-the-action) on match cards. Watch the wrestlers adapt to fatigue, build combinations and fight for control. Select **Full match** to continue from the same moment. Open **Match breakdown** on the night report to replay the key exchanges. Booker picks the result and the GM simulation locks its own.

### Shows around the world

Choose **Watch world shows** on the main menu to browse 20 companies and watch any of their 80 shows, or **Take over a brand** to run one with its own wrestlers, champion, stages and rivals. Each company has its own lettering, pattern and equipment, from electronic rings and stages built of screens for the biggest to bare posts, rails and painted scenery for the smallest. Every special event has its own title, emblem and stage. Under them are six [underground leagues](docs/WORLD_SHOWS.md#underground-leagues) in places like a car park and a scrapyard, two with no ropes on the ring and two with a cage. See [the companies and their shows](docs/WORLD_SHOWS.md).

### Plan a rivalry

Choose **Storylines** to pair two wrestlers and target a payoff week. [The rivalry guide](docs/RIVALRIES.md) explains chapter choices, crowd reactions and the backstage cost of a betrayal or faction split. For the optional [3D replay](docs/RINGSIDE.md#dropkick-and-top-rope-splash), select **Full match** and look for **Standing dropkick** when a high flyer is on the card.

### Creation Studio and 3D matches

**Arena Workshop (prototype):** design a modular entrance and lighting layout, switch venue size and ring shape, and review fictional costs without altering any career. See [Arena Workshop](docs/ARENA_WORKSHOP.md).

**Stages:** choose from 45 ready-made stages, or one of 60 made for the world's special events, on the booking board under **Stage, lights and fireworks**, with a choice of ramp, floor and moving lights. Or [build your own](docs/ARENA_WORKSHOP.md#build-a-stage) from frames, screens, light tubes and lamps, and hold a show on it. Each has [a price](docs/RINGSIDE.md#what-a-look-costs), the building's own stage is free, and a show can't cost more than there is in the bank. The [asset register](docs/ARENA_ASSETS.md) lists where each model comes from and its licence.

Open **Studio** to create a wrestler or design a weekly show, PPV or one-off event. Pick one of four photo sets, choose **Custom** for a generated portrait, or upload an image. **Ring model** previews the 3D wrestler used in the [ringside player](docs/RINGSIDE.md). On devices without WebGL 2, the Studio shows a sketch and matches use cards and captions. Add a singles match on the booking board and choose **Watch live → Try 3D**. Read the warning and choose **I’ll risk it** to load the arena. Choose **Match cards** to return at the same moment. Switch **Highlights** to **Full match** to watch entrances and the booked bell-to-bell time. Open **Moves / practice** and choose a chapter under **Key moments**. In a standard singles match, look for the standing wristlock, short-arm knee and pin attempt. Try **Orbit** and 0.25× speed to inspect the grips and shoulder lift. In **Timeline**, pick **Running clothesline**, **Powerbomb**, **Chokeslam** or **Vertical suplex** to review the [strike, lift and impact timing](docs/RINGSIDE.md#impact-timing). Follow the [footwork](docs/RINGSIDE.md#footwork-and-weight-transfer) on the entrance ramp, during a turn and under the weight of a powerbomb. Watch the [hands and landings](docs/RINGSIDE.md#hands-and-landings) in the opening lock-up, at the end of a throw and during the referee’s count. Watch the opening jab and cross in **Broadcast** for the [impact reactions](docs/RINGSIDE.md#impact-reactions). Switch to **Ringside** during a powerbomb or vertical suplex to see the [grips and moving canvas](docs/RINGSIDE.md#canvas-and-contact). Let the throw play into the next exchange to watch the receiver get up [favouring the landing](docs/RINGSIDE.md#between-moves-and-getting-up) and both wrestlers walk into the next move. Choose **Arena** to see the [show lighting](docs/RINGSIDE.md#show-lighting-and-sweat), and compare the first minute with the closing stretch to watch both wrestlers start to sweat. To revisit it after advancing, open **Show History** and choose **Review show and replay matches**. The [Creation Studio guide](docs/CREATION_STUDIO.md) covers local artwork, costs, playback and current limits.

### Watch a hit again

In **Booking → Watch live**, choose **Try 3D → I’ll risk it**. After a strike or slam, open **Moves / practice → Replay last impact**. A silent half-speed clip plays from the Impact camera. **Back** or Escape returns to the same point. You can also select **Impact** for the whole match. The [camera and replay guide](docs/RINGSIDE.md#impact-camera-and-replay) covers the controls, performance and known limits.

### Take control in ring practice

In the 3D viewer, select **Moves / practice → Ring practice**. Use WASD or the arrows to move, Shift to sprint, C to hold your facing and Q or E to pivot. Try **Run drill** with and without **Force fatigue**. Escape returns to the paused match. See [ring practice](docs/RINGSIDE.md#ring-practice) for standard controller inputs and replay limits.

Choose the venue under **Booking → Venue and event artwork**. In a bout with an aerial finish, choose **Moves / practice → Turnbuckle climb** and **Broadcast** to follow the climb and dive.

### Compare pinfalls

In **Try 3D**, jump to **Deciding pin** on a match won by pinfall. Pause at the first slap and switch between **Leg hook** and **Tired cover**. **Auto cover** uses the covering wrestler’s fatigue and time in the match. To see a shoulder break at two, choose **Full match → Pin attempt** in a competitive singles match. See the [pinfall guide](docs/RINGSIDE.md#pinfalls) for timings and collision checks.

### Backstage decisions

Open the [backstage guide](docs/BACKSTAGE.md) to try a rematch and a main event request in one booking. The Inbox shows the cost of each reply. Check promises on the running order, follow the outcome in the report and meet wrestlers in **Rankings → Locker room**. Use **Roster → Compare deals** to [compare three contract lengths](docs/CONTRACTS.md).

### Rankings and locker room

Open **Rankings** to see who has earned a title match, book a tournament or meet a wrestler. Try giving Nova Vale a world title shot ahead of Victor Kane, then check the inbox after the show. In GM mode, starting the broadcast locks the card. Use **Resume live broadcast** on the main menu if you leave before advancing.

The [playtest guide](docs/LOCKER_ROOM.md) covers the rules, save compatibility, checks and current limits of this local browser build.

### Career integrity update

This development branch builds on the browser work in PR #9 at `7c1cffe`. The [career integrity notes](docs/CAREER_INTEGRITY.md) cover the changes, test scenarios and remaining limits. Use a fresh browser profile or a separate local port to try the build without sharing a save slot with other builds.

### Checks

```bash
python -m pip install -e ".[dev]"
python -m pytest -q
python tools/validate_wrestlers.py
npm ci
npm test
# With the static server running (set CHROMIUM_PATH to your Chromium executable):
npm run test:browser
```

The browser and Python simulation are still separate prototypes. See the review for the remaining integration and release work. For console preparation and the native runtime feasibility gate, see [Xbox readiness](docs/XBOX_READINESS.md).


A wrestling manager simulation game inspired by the depth of Football Manager, with a focus on storytelling, booking psychology, backstage politics, and business strategy.


## Official logo

[Use the original PNG](assets/branding/ringmaster-logo.png), the exact artwork used on the [Rookie Quest Games page](https://rookie-quest-umber.vercel.app/games#ringmaster). Preserve the full mark and its proportions when using it on the title screen, main menu or promotional artwork. The old WebP and SVG are legacy assets, not alternate primary marks. The [brand note](docs/BRAND.md) lists the logo, colours and fonts for contributors and AI assistants.

## Start here: current build brief

Read the [game specification and prioritised roadmap](docs/GAME_SPEC_AND_ROADMAP.md) for current branch status, mode rules, layout, build order and acceptance tests. AI coding tools should also read [AGENTS.md](AGENTS.md). That roadmap supersedes older phase estimates and the suggested architecture below; those sections remain as historical planning context.

**Current priority:** [Read the playthrough audit](docs/GAME_SPEC_AND_ROADMAP.md#11-december-playthrough-audit-next-decisions). Get read-only reports and locked career modes into one tested build first, then make the first month worth playing.

**Open the browser prototype:** run `python -m http.server 3000` from the repository root, then visit `http://localhost:3000`. The Python simulation below runs separately. Neither a local server nor an open PR is a published playtest.

## Vision

Build the definitive pro wrestling management sim where players can:
- run a promotion from indie startup to global powerhouse,
- craft long-term storylines and protect wrestler momentum,
- manage morale, locker room politics, injuries, and contracts,
- balance creative risk with financial sustainability.

## UI Design Direction

Rookie Quest: Ringmaster now has a locked visual direction for the v0.1 prototypes: a premium dark sports-management dashboard with wrestling broadcast atmosphere.

Core visual principles:
- dark navy and charcoal interface foundations,
- metallic gold accents for prestige, headings, trims, and primary actions,
- clean data-first layouts built for long management sessions,
- teal/green for positive movement, amber for warnings, and crimson for danger,
- fictional-by-default presentation with no real wrestling companies, protected talent names, or copyrighted logos.

The current core UI screens being redesigned around this style are:
- `ui/main_menu.html`
- `ui/campaign_dashboard.html`
- `ui/booking_board.html`
- `ui/brand_creator.html`
- `ui/select_brand.html`
- `ui/weekly_planner.html`

See `docs/UI_STYLE_GUIDE.md` for the full style guide.

## Core Design Pillars

1. **Creative Depth**
   - Segment-level show booking (matches, promos, angles, surprises).
   - Long-term arcs with payoff tracking and narrative coherence scoring.
2. **Human Drama**
   - Wrestler personalities, chemistry, ego, discipline, and loyalty.
   - Dynamic locker room factions and mentor/rival relationships.
3. **Sports-Business Strategy**
   - TV rights, sponsorships, merch, touring, and production spend.
   - Data-driven growth with fan segmentation and market heat maps.
4. **Consequences That Matter**
   - Every decision changes momentum, fan trust, morale, and finances.
   - AI promotions evolve and react to player behavior.

## MVP Scope (First Playable)

### Simulation Systems
- **Roster model**: skills, traits, style compatibility, popularity by region.
- **Booking model**: card structure, segment goals, match agenting, finishes.
- **Fan response model**: crowd reaction + broader audience rating.
- **Economy model**: ticket sales, payroll, venue costs, streaming revenue.
- **Health model**: fatigue, injury risk, medical recovery, time off effects.

### Management Systems
- Contracts (exclusive/non-exclusive, downside guarantees, clauses).
- Talent development (training focus, gimmick tweaks, role assignment).
- Backstage events (conflicts, morale swings, discipline choices).
- Scouting & recruiting (regions, schools, free agents, veteran returns).

### Game Loop
1. Weekly planning (budget + strategy).
2. Talent talks and contract decisions.
3. Show booking (major + minor segments).
4. Simulation + post-show report.
5. Long-term analysis (storyline health, brand growth, roster balance).

## Suggested Technical Architecture

- **Engine**: Unity (C#) for rapid UI tooling and simulation at scale.
- **Data layer**: JSON/SQLite hybrid for moddable content + deterministic sim.
- **Simulation core**:
  - deterministic turn resolver,
  - event bus for backstage/world incidents,
  - weighted narrative evaluator.
- **UI**: dashboard-heavy desktop-first UX (tables, filters, timeline views).
- **Testing**:
  - unit tests for formulas and constraints,
  - snapshot tests for generated show reports,
  - Monte Carlo balance tests for economy and injuries.

## Feature Roadmap

### Phase 1 — Prototype (4–6 weeks)
- Build wrestler schema + basic booking card.
- Simulate one show with a post-show grade.
- Add simple finances and morale impacts.

### Phase 2 — Vertical Slice (6–10 weeks)
- Full weekly loop with contracts and injuries.
- AI competitor promotions and talent poaching.
- Regional popularity simulation and attendance forecasting.

### Phase 3 — Early Access Candidate
- Multiple show brands, championships, and PPV cadence.
- Storyline planner with arc milestones and payoff recommendations.
- Mod support for rosters, companies, events, belts, and arenas.

## Differentiators (How to Beat “Football Manager for Wrestling” Expectations)

- **Booking Psychology Engine**: understands overexposure, rematch fatigue, and payoff timing.
- **Promo & Character System**: voice/style archetypes influence segment outcomes.
- **Wrestler Safety & Style Logic**: risky styles pop ratings but increase burnout/injury.
- **History-Driven Worlds**: records and callbacks influence fan memory and reactions.
- **Creative Assistant Tools**: optional AI-generated feud suggestions and card balancing hints.

## KPIs for Balancing

- Match quality variance by card position and crowd exhaustion.
- Storyline retention (weeks sustained before fan drop-off).
- Roster morale volatility and disciplinary event frequency.
- Revenue mix health (gate vs media vs merch).
- Injury incidence rate per 100 matches by style/risk profile.

## Next 10 Implementation Tasks

1. Define canonical wrestler data schema.
2. Implement deterministic random seed handling.
3. Build segment scoring formula v1.
4. Create weekly budget + cashflow simulation.
5. Add contract expiration and negotiation flow.
6. Build basic roster management UI.
7. Implement injury/fatigue progression system.
8. Add simple AI booking for rival promotions.
9. Generate post-show analytics report.
10. Add save/load with versioned schema migration.

## Development Principles

- Keep formulas transparent and inspectable by players.
- Prefer data-driven tuning over hardcoded behavior.
- Support modding early to grow community content.
- Separate “simulation truth” from “presentation text.”

## Contributing

Open an issue with one of these tags:
- `sim-balance`
- `ai-booking`
- `ui-ux`
- `economy`
- `modding`

Include reproduction steps, expected outcome, and balancing concerns where relevant.

## Detailed Mega Backlog

For a massive checklist of features and production tasks, see **`GAME_FEATURES_AND_BACKLOG.md`**.

## Steam + Console Feature Shortlist

The [release plan](docs/STEAM_READINESS_PLAN.md) says what is done and what comes next. Ringmaster also runs as a [desktop game](docs/DESKTOP_BUILD.md): `cd desktop && npm install && npm start`.

For a market-focused, launch-ready feature list, see **`docs/FEATURES_FOR_STEAM_AND_CONSOLES.md`**.

## Intro Loading Video Prototype

A prototype loading intro video and storyboard are available here:
- `assets/video/loading_intro.mp4`
- `assets/video/intro_loading_storyboard.md`

## Starter Implementation Assets

To turn planning into build-ready execution, use:
- `data/schemas/wrestler.schema.json` (canonical wrestler schema v1)
- `docs/production/FIRST_12_WEEKS_PLAN.md` (execution plan)
- `scripts/generate_loading_intro.sh` (intro video prototype generator)

## Data Validation Quickstart

Validate wrestler sample data against the canonical schema:

```bash
python tools/validate_wrestlers.py
```

If needed, install dependency:

```bash
pip install jsonschema
```

## Framework Prototype (Now Implemented)

A first playable framework has been added in Python under `src/ringmaster/`:
- `models.py` — core domain objects (`Wrestler`, `Segment`, `MatchOutcome`)
- `sim.py` — deterministic seed-based segment simulation engine
- `cli.py` — runnable prototype that simulates a main event and prints results

### Run Prototype

```bash
python -m ringmaster.cli
```

### Run Tests

```bash
python -m pytest -q
```

> Tip: install locally with `pip install -e ".[dev]"` to run commands without setting `PYTHONPATH`.

## New Framework Systems

The prototype now includes:
- `src/ringmaster/weekly.py` — weekly loop orchestration and report generation
- `src/ringmaster/finance.py` — weekly revenue/cost projection
- `src/ringmaster/contracts.py` — basic contract model with expiration alerts
- `src/ringmaster/storylines.py` — feud heat progression engine
- `src/ringmaster/morale.py` — wrestler morale change model from show outcomes

## Global Universe Framework

The framework now supports global competition setup:
- country database (`data/world/countries.json`)
- auto-generated local brand per country
- multi-show setup per brand (weekly + special)
- custom player brand creation for "start your own company" mode

## World Domination Progression

New campaign tracking system:
- `src/ringmaster/campaign.py` computes weekly world rank, market share, and domination score for the player brand.
- Supports long-term progression toward global #1 status.

## Final Design Decision

The project should proceed with the premium dark **Rookie Quest: Ringmaster** design direction captured in `docs/UI_STYLE_GUIDE.md`.

## Save/Load Prototype

A versioned savegame module is now included at `src/ringmaster/savegame.py` to persist campaign progress (player brand, week, brands, and latest campaign snapshot).

## Intro + Start Screen Prototype

Added a playable intro/start concept:
- `assets/branding/ringmaster-logo.png` (official title mark)
- `ui/intro_screen.html`
- `docs/design/INTRO_VIDEO_AND_START_SCREEN.md`

## Fictional Content Policy

To avoid licensing/trademark issues, all promotions, talent names, logos, and storylines in this project are fictional-by-default.
The generator now uses fictional naming (`src/ringmaster/fictional.py`) instead of real-world promotion naming conventions.

## Show/PPV Cadence Balancing

New prototype modules add gameplay rules for promotion setup and scheduling:
- `src/ringmaster/promotion.py` for starting budget, weekly show count, monthly PPV count, expansion affordability checks, and overbooking penalties.
- `src/ringmaster/ppv.py` for customizable monthly PPV event scheduling with theme support.

Design intent: running too many weekly shows or too many PPVs introduces trust/quality penalties to enforce strategic balance.

## Entrance Production and Budgeting

New systems now support lights/lasers/pyro investment and wrestler-specific entrance budgeting:
- `src/ringmaster/production.py` includes production inventory upgrades and cost scaling.
- PPV/show entrance budget can be split per wrestler and evaluated against wrestler minimum demands.
- Underfunding entrances creates morale penalties; over-delivery can improve crowd bonus.

## Weekly Planner Prototype

Added `ui/weekly_planner.html` for interactive planning of show cadence, PPV schedule, and entrance budget pressure with immediate balance feedback.
