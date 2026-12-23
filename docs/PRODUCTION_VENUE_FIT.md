# Production equipment and venue compatibility (browser prototype)

The booking calendar's **financial venue**, not an independent presentation-art selector,
controls whether a production equipment package can be hired for a show.

| Existing equipment selection | Community hall (600) | Home arena (1,200) | Civic centre (2,500) | Special event arena (5,000) |
| --- | --- | --- | --- | --- |
| House setup (no extra hire) | Yes | Yes | Yes | Yes |
| Basic Indie Setup | Yes | Yes | Yes | Yes |
| Old-School Road Kit | Yes | Yes | Yes | Yes |
| Standard Arena Setup | Locked | Yes | Yes | Yes |
| Premium Stage Build | Locked | Locked | Yes | Yes |

These are fictional game-balancing limits for the existing hire bundles.
They are not real venue rigging or safety guidance. The Premium Stage Build
is not a purchase or an individual overhead-ring rig.

On Production & Sponsors, previewing any package is free. The page names
the current booked venue, shows the reason an equipment choice is locked, and
disables applying an incompatible choice. An existing saved setup remains
unchanged if a venue becomes smaller. On the Booking Board, venue changes
immediately update validation and the Run Show/Watch Show buttons. The
player may choose a venue that fits or change equipment (including the free
house setup). A direct visit to the report cannot start an incompatible show.

Eligibility uses `RingmasterCalendar.equipmentProblem(date, setup)` and the
existing equipment IDs, with the old `equipmentId` and nested `equipment.id`
both recognised. It does not change any stored costs or introduce a save
schema. An unrecognised older package is not migrated or silently deleted.
The check is not imposed on an already-locked legacy GM broadcast, which
must be allowed to finish. No other booking policy is loosened.

The existing settlement continues to debit hire (and an applicable overrun
fine) only when the show completes. The actual amount and selected equipment
name are frozen in the ledger. Changing the setup for the next week does not
change or replay a historical ledger. No winner-selection logic, result,
rendering, or pay-per-view settlement was changed.

## Integration seam for individual modular assets

- The calendar already builds the authoritative `date.venueId` and capacity
  and freezes the date into the report/history at settlement. Use calendar
  compatibility rather than a player's choice of static background art.
- The five financial venues map authoritatively to existing scene tiers:
  hall -> hall, home -> fieldhouse, civic -> theatre, special -> arena,
  stadium -> stadium.
  The Booking Board displays the tier (read-only). A new report normalises
  old draft tier data, and the GM card is stamped atomically with the
  broadcast lock. Existing locked broadcasts and completed archives retain
  their recorded presentation. The six workshop preview tiers remain a
  separate sandbox. Future module hires should share this calendar mapping
  and derive limits from the asset catalogue.
- Individual owned/hired inventory must have stable versioned IDs and a
  validated per-show manifest. Check venue requirements immediately when a
  date is booked or upgraded, when starting a show, and before settling.
  Never charge previews. Coordinate the hire line with
  `RingmasterFinance.forecast`, `productionShowEffects` and the existing
  report transaction; purchases would require a separate explicit transaction.
- Freeze the manifest, actual costs and show-specific media bindings for
  playback; old completed reports should not consult current equipment.

This patch deliberately does **not** add real module purchases or change 3D
staging according to selected equipment. It only keeps the already-existing
arena tier consistent with the financial venue.

## Tests

`node --test tests/browser/state-sim.test.cjs` exercises the venue/package
matrix and previous saves, including a locked GM broadcast.

With the static server running, `node tests/browser/integrity.cjs` exercises
the actual pages: artwork and card follow the financial venue and GM resume
stays consistent, apply is disabled for incompatible hires, a venue downgrade
locks the card, a direct report is rejected without writes, an upgrade
restores the card, selection does not change cash, a supported premium hire
is charged once, and its archived expense remains unchanged after switching
back to the house setup. The tests use disposable fictional careers.
