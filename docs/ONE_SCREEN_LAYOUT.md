# Single-screen desktop, console and landscape mobile layout

Design requirement (24 December 2026): every game page should fit the user's
screen, with no vertical/horizontal scrolling needed for ordinary information
and actions. Long lists use real pages; separate tasks use tabs. Keep readable
type, reachable controller/touch actions, and ordinary zoom/portrait behavior.
Never claim compliance by putting `overflow:hidden` on the document.

## Bounded surfaces only: not a complete visual audit

Source-only audit of main `ad0b902`: the menu was at least 620 px tall before
its three lower tiles/footer; HQ stacked metrics, calendar, inbox, notes and
territory; every filtered brand was rendered simultaneously. The viewer's
canvas size allowed wrapping controls to extend beyond the modal height. TV
mode also applied 1.15–1.75x CSS zoom. These are source-level findings, not
screenshots. The separate drafts later passed real hosted Chromium checks; the consolidated
release candidate requires a fresh complete test of its own exact revision.

| Route / surface | First-pass behavior | Remaining verification |
| --- | --- | --- |
| `main_menu.html` | Landscape hero + career summary side by side, compact actions, footer reserves controller-hint space. | 720p and 1080p actual Windows/TV screenshots; settings dialog and long brand names. |
| `campaign_dashboard.html` | Eight navigable section buttons: overview, checklist, calendar, results/roster, owner (GM only), inbox (when needed), territory, office. Whole checklist/territory/inbox/office records paginate; dynamically reduce page count when measured content would exceed the screen. Keep links, calendar confirmation and existing save semantics. | Every tab at 720p/1080p with long names, late-season records, controller mode and large text; single oversized content may require further layout or pagination. |
| `select_brand.html` | 3 cards per page at 720p and 6 at 1080p; stable rank across pages, search/filter resets page, previous/next keep each brand accessible. Portrait/non-target viewport retains full list. | Real browser: all brands reachable, filter and gamepad focus, no overflow. |
| `roster_momentum.html` | Paginated actual roster, searchable/sortable, full notes and contract actions. Phone landscape uses a compact summary toggle. | Unusually long custom names, large text, all paths on hardware. |
| `booking_board_v2.html` | Optional running-order desk with one genuine segment per page, existing actions, separate phone analysis/context tabs. Full editor remains available and is not yet bounded. | Full editor, venue/staff dialogs, longer customised cards. |
| `finances.html` | Eight sections, paginated records, real settled ledger and original rescue/TV actions. | Unusually large records, all hardware. |
| `#ringside` shared spectator viewer | Landscape grid gives full match canvas remaining available height after the range, status and controls; canvas is contained rather than clipped. Applies at 640px landscape. | 1280x720, 1920x1080, 844x390, ordinary cards and 3D, two-row controls, practice, warning and report return on actual hardware. |

Scope: menu/HQ/brand pages opt in at landscape width >=960px and aspect
>=1.7. Roster, finance and opt-in booking desk additionally support narrow
landscape phones, as does the spectator viewport. Narrow menu/HQ/brand and
portrait management still need redesign; do not hide content or make it unreadable.

## Remaining route groups (source inventory, not a pass)

- Career setup/flow: intro_screen, brand_creator, career_over, select_brand
  settings/dialog follow-up, wrestler_career_mode.
- Booking and broadcasting: booking_board, booking_board_v2, show_assignment,
  weekly_planner, post_show_report, post_show_report_v2, show_history,
  world_shows. Prioritise booking board composition and report: page-sized
  card editors, persistent Run/Watch/Advance controls, nested dialogs, no
  mutation to locked/settled reports.
- Roster and relationships: roster_management_v2, roster_momentum,
  talent_management, roster_pipeline, scouting, locker_room, performance,
  development_center, storyline_management, title_management, dialogue_hub,
  inbox, referee_team, staff_office. Use list pagination plus detail tabs.
- Business and facilities: finances, touring, season_review, sponsors,
  production_team, broadcast_team, creation_studio, arena_workshop,
  stage_builder. Preserve purchase/contract confirmation and previews.
- Standalone/testing/art routes: brand_assets, ragdoll_viewer, ringside_viewer.
  Audit accessibility and determine shipping status separately.

## Acceptance gate

Run the new `tests/browser/one-screen.cjs` (part of `npm run test:browser`) on
a working Chromium with the static server. It asserts actual viewport bounds
for the converted pages at 720p and 1080p, all HQ tabs, complete brand list
pagination and portrait fallback, and the spectator dialog at 844x390. Run
`node --test tests/browser/screen-page-range.test.cjs` for deterministic
pagination boundaries and markup contract. Existing screenshot baselines
must be visually reviewed, not automatically accepted. Add one case per route
when converted; check focus and all controls, not only scroll metrics.
