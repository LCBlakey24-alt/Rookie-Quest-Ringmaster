# Supplemental production modules (browser prototype)

Production & Sponsors offers thirteen independently reusable workshop modules.
They are fictional game equipment rather than real purchases. These prototype
prices and rating benefits are balanced separately from the existing Touring
levels and the per-show crew/equipment packages:

| Module | Minimum booked venue | Buy once | Hire per show | Presentation |
| --- | --- | ---: | ---: | ---: |
| Moving-head stage lights (`stage-lamps`) | Community hall | $4,800 | $600 | +0.3 |
| Ramp light bars (`ramp-lights`) | Community hall | $7,200 | $900 | +0.5 |
| Portrait banner screens (`side-banners`) | Home arena | $14,400 | $1,800 | +1 |
| Entrance video wall (`main-screen`) | Home arena | $33,600 | $4,200 | +2 |
| Over-ring lighting frame (`over-ring`) | Special event arena | $60,000 | $7,500 | +3 |
| Standing area by the ramp (`fence`) | Community hall | $5,600 | $700 | +0.4 |
| Electronic ring aprons (`led-apron`) | Home arena | $25,600 | $3,200 | +1.5 |
| Electronic ring posts (`led-posts`) | Home arena | $14,400 | $1,800 | +0.8 |
| Electronic barricade (`led-barricade`) | Home arena | $48,000 | $6,000 | +2 |
| Screen-built centrepiece (`led-crest`) | Home arena | $24,000 | $3,000 | +1 |
| Screen-built scenery (`led-scenery`) | Home arena | $72,000 | $9,000 | +2.5 |
| 18-foot ring (`ring-18`) | Community hall | $9,600 | $1,200 | +0.4 |
| 20-foot ring (`ring-20`) | Home arena | $19,200 | $2,400 | +0.8 |

Every company starts with a 16-foot ring, which costs nothing.

Hire costs match the Arena Workshop's estimates, and buying costs eight hires.
Points from several modules add up to one decimal place.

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

A [ready-made company](WORLD_SHOWS.md#equipment) you take over already owns some of
these. They are recorded as owned at a cost of $0, and `house.equipment` in the
brand profile lists them. They go to every show with room for them until you
remove them from that show. Equipment you buy yourself is still chosen week by
week.

**Rings** differ from the rest in two ways. A show has one ring, so choosing a size
takes the place of any other, and only one is ever paid for. And a ring you have
bought goes to every show with room for it until you leave it out for a night. In a
building too small for it the show has the 16-foot ring. You can also choose the ring
under **Building and ringside** on the booking board, where the plan beside it shows
the size.

The optional version-1 `ringmaster_production_inventory` save section stores
stable owned IDs and purchase week/cost plus current dated reservations.
Malformatted imports fail before replacing the career; older saves lack the
section and start with no modules. A locked GM broadcast prevents plan or
payment edits. Completed reports and history freeze the exact effective
`productionModules` manifest, containing module IDs/modes, date, canonical scene
tier, hire cost and rating. The live and archived Ringside player installation
receives this manifest, which must be treated as read-only. Old reports do not
consult current inventory. The 3D viewer reads those frozen IDs, checks each one
against the venue, and draws the equipment. A show with none of them keeps its
earlier stage. Nothing here flashes or changes results, timing or wrestling
physics.

## What each module shows in a 3D match

**Ramp light bars** are six steady bars along the ramp.

**Entrance video wall** replaces the stage's own wide board with a taller true
16:9 screen standing on the entrance header, as large as the stage and roof
allow. It plays the same [show graphics](RINGSIDE.md#screens-and-wrestler-videos)
as every other screen in the building, at a finer size. In the arena and stadium, the truss sections and lamps that would hang
between the wall and the wide camera are left out while the wall is in use.

**Portrait banner screens** are two 9:16 screens on the stage side flats. They
show the same wrestler as the wall, laid out for their own shape and never
stretched. Older reports with these banners now show the wrestlers on replay as
well.

**Electronic ring aprons** put a screen along each side of the ring in place of
the cloth. There is a face at each end and the name between them. A side that is
[sold to a sponsor](RINGSIDE.md#ring-apron-artwork) shows that sponsor instead,
scrolling or still, and any side can go back to printed cloth.

**Electronic ring posts** put a screen on the outside of all four posts, from the
floor to the top. Names and faces run up them. Each post can have
[its own sponsor](RINGSIDE.md#ring-posts-one-at-a-time), scrolling, still or in print.

A brand that [buys the barricade](RINGSIDE.md#sponsors-at-ringside) gets a turn on
its screens.

A show without electronic posts has printed covers on them, or bare steel posts
if it is a small company.

**Electronic barricade** is one screen all the way round the inside of the
barricade and up both sides of the ramp. It follows the circle, hexagon or
rounded square chosen on the booking board, and one message carries on from
panel to panel. The only break is at the ramp. Without it, the barricade is padded
and printed in the company's colours, or bare steel rails for a small company.

**Screen-built scenery** makes the stage out of screens. The scenery keeps its
shape, whether that is a skyline, a rev counter or a wrestling mask, but each
piece is a screen showing its own artwork. When an entrance starts, the
wrestler's face, name and colours spread out from the doorway over every piece,
as one picture across the whole stage. The artwork comes back as the wrestler
reaches the ring. Frames, lamps, cars and anything else that is not a picture
stay as they are. Without this module the same scenery is painted wood, metal
and cloth, and only the main screen changes.

**Screen-built centrepiece** does the same for what stands over the doorway, and
leaves the rest painted.

With screen-built scenery a stage costs
[half as much to put up](RINGSIDE.md#what-a-look-costs). A show cannot run if its
hired equipment and its look together cost more than there is in the bank.

**18-foot and 20-foot rings** are the real sizes, measured inside the ropes. The mat,
ropes, posts, apron, steps, barricade, cameras and wrestlers all follow. See
[The ring](RINGSIDE.md#the-ring).

**Over-ring lighting frame** is a square truss turned to match the ring, hung
from the roof on cables. The Workshop preview stands the same frame on posts.
Four steady beams cross over the canvas and fade out above head height. They
take each wrestler's colour during entrances and the winner's after the bell. It
stays out of the overhead, hard and mat cameras, and is easiest to see in the
opening shot of an entrance.

**Standing area by the ramp** puts barriers and standing fans on both sides of
the ramp in front of the stage. They are extra to the seats and do not change
attendance or gate income.

Moving-head stage lights hang two fixtures from the ends of the portal header.
During an entrance both beams take that wrestler's colour, meet on them for the
pose and follow them down the ramp. Between entrances they rest on the ramp in
a warm white with a slow sway. Their position and brightness depend only on the
match clock, and brightness only eases with the existing stage wash. With
reduced motion the heads stand still and only the colour changes. The light is
a visible beam and lens: it does not add a new shadow or relight the floor.

A save that owns or reserves a module cannot be imported by a build older than
that module.

A missing or slow wrestler picture never holds up a match. After 2.5 seconds
the screens go ahead with the name and colours alone. All the screens are lit
surfaces: they do not cast light on the ring, the stage or the crowd.

Tests: `npm test`; serve this checkout and run
`node tests/browser/production-inventory.cjs` with Playwright/Chromium. The unit
tests include transaction rollback, duplicate purchase and hire checks, expiry,
save roundtrip and invalid imports. The browser test checks purchase
confirmation, blocked modules, hire/buy transitions, exact settlement and
live/archive player manifests and the actual 3D arena module IDs. The venue
test verifies real fixture positions, portrait aspect and steady light colour,
the wall's shape and clear view in every room, the frame against each camera,
and the standing fans against the ramp, stage and seats.
`tests/browser/entrance-screens.test.cjs` checks what the screens show at each
moment, that a winner never appears before the bell, that no screen names the
week, and that a missing picture does not stop a match.
`tests/browser/ring-sizes.test.cjs` checks each ring's measurements and that the moves
still meet in it, and `node tests/browser/hall-setup.cjs` hires one for a night, runs the
show and replays it.
`tests/browser/led-ring.test.cjs` checks where the electronic aprons, posts and
barricade stand and that they read the right way round.
`tests/browser/stage-screens.cjs` reads real pixels: beams crossing the wall
only add light, the wall and barricade take each wrestler's colours, a seek back
gives the same picture, and no kind of screen flickers.
