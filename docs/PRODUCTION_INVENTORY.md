# Supplemental production modules (browser prototype)

Production & Sponsors now offers three independently reusable workshop modules.
They are fictional game equipment rather than real purchases. These prototype
prices and rating benefits are balanced separately from the existing Touring
levels and the per-show crew/equipment packages:

| Module | Minimum booked venue | Buy once | Hire per show | Presentation |
| --- | --- | ---: | ---: | ---: |
| Moving-head stage lights (`stage-lamps`) | Community hall | $4,800 | $600 | +0.3 |
| Ramp light bars (`ramp-lights`) | Community hall | $7,200 | $900 | +0.5 |
| Portrait banner screens (`side-banners`) | Home arena | $14,400 | $1,800 | +1 |

Buying requires a confirmation and sufficient campaign cash. The debit and
ownership record occur atomically. Buying replaces a reservation for the same
module, so the purchased module cannot also charge a hire fee. A purchase
includes its first night's use. On subsequent weeks use it again for $0 hire,
or leave it out. Hiring is a reservation for the current week, not a prepaid
charge. Both kinds of reservation expire after the show; ownership survives
reload/export and does not disappear when removed from a show. Hire is quoted
separately in the booking forecast, charged once in the actual show ledger,
and contributes the displayed presentation points when used. A smaller booked
venue can invalidate a reservation; Run and Watch are blocked until it is
removed or the venue upgraded. Selecting an independent arena design cannot
override the financial venue.

The optional version-1 `ringmaster_production_inventory` save section stores
stable owned IDs and purchase week/cost plus current dated reservations.
Malformatted imports fail before replacing the career; older saves lack the
section and start with no modules. A locked GM broadcast prevents plan or
payment edits. Completed reports and history freeze the exact effective
`productionModules` manifest, containing module IDs/modes, date, canonical scene
tier, hire cost and rating. The live and archived Ringside player installation
receives this manifest, which must be treated as read-only. Old reports do not
consult current inventory. The actual 3D viewer uses read-only, date-and-venue-validated IDs to add six
steady ramp bars or two portrait displays mounted on the existing stage side flats in the entrance shot.
It keeps legacy scenes unchanged, preserves the separate portrait aspect,
and introduces no animation loops, flashing effects or changes to wrestling
physics.

Moving-head stage lights hang two fixtures from the ends of the portal header.
During an entrance both beams take that wrestler's colour, meet on them for the
pose and follow them down the ramp. Between entrances they rest on the ramp in
a warm white with a slow sway. Their position and brightness depend only on the
match clock, and brightness only eases with the existing stage wash. With
reduced motion the heads stand still and only the colour changes. The light is
a visible beam and lens: it does not add a new shadow or relight the floor.
A save that uses this module cannot be imported by an older build.

Tests: `npm test`; serve this checkout and run
`node tests/browser/production-inventory.cjs` with Playwright/Chromium. The unit
tests include transaction rollback, duplicate purchase and hire checks, expiry,
save roundtrip and invalid imports. The browser test checks purchase
confirmation, blocked modules, hire/buy transitions, exact settlement and
live/archive player manifests and the actual 3D arena module IDs. The venue
test verifies real fixture positions, portrait aspect and steady light colour.
