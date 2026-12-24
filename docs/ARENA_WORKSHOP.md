# Arena Workshop v0.2 — development prototype

Open **Creation Studio → Arena Workshop** in a local browser build, or serve the
repository and visit `/ui/arena_workshop.html`. This is a planning studio, not a
shipped game feature or an equipment purchase. It does not use or write career
saves, apply charges, change the booking ledger, or alter a completed report.

## What works

- Six existing Ringside venue sizes: school, hall, fieldhouse, theatre, arena
  and stadium. Size limits control availability; reducing venue size drops
  incompatible draft components.
- Three starter styles: Local, Underground / Foundry and Broadcast / Main
  Event. Choose any eligible set independently and preview it instantly.
- Reusable truss posts/headers, backdrop flats, curtains, a platform, ramp,
  moving-head lights, ramp light bars, main video screen, portrait banner
  screens, supported over-ring truss and standing-area fences. Every placement
  has a stable ID, fixed dimensions in scene units, named support references
  and a transform. No procedural parts require Meshy credits.
- Choose four, five, six or eight ring sides. The same inradius (3.2 scene units)
  gives each ring the same center-to-flat-edge distance. A side always faces
  the ramp. Each shape uses a polygon deck and mat, a separate apron panel
  per side, individually supported floor post bases and posts, three
  turnbuckle pads per corner and three segmented ropes on each side. The
  ring camera has an unobstructed central view even with the overhead rig.
  Every repeated part has a stable asset family and support chain, and the
  per-side `APRON_1` to `APRON_n` slots each carry a printed panel. **Apron
  artwork** puts one of the 100 invented sponsors on every other side, starting
  with the side the Ring view faces. A five-sided ring has one pair of
  neighbours alike. The other sides, or all of them, read YOUR PROMOTION. The
  choice is free, is a preview only and is exported as `apronSponsor`.
- **Sponsors on the ring** puts any of the 100 brands anywhere on a ring of any
  shape. Pick a brand, then point at a place on the plan of the ring: the middle
  of the mat, a corner, a side, an apron side or a corner's pads. Point again to
  clear it, or fill a whole set at once. The plan has the stage at the top and
  the main camera at the foot, and the **Mat** view shows the ring from above.
  Sizes follow the shape, so names never touch, even with every place taken. A
  place the new shape does not have is left empty and comes back with the old
  shape. The choice is free, is a preview only and is exported as `sponsors`.
  These are procedural scene recipes, not production-ready models, and do not
  simulate different ring shapes in playable matches yet. The exported
  layout v2 adds `ringSides` and includes the individual ring parts.
  Venue changes and style changes preserve the chosen shape and do not charge
  extra for switching it.
- An 18-foot or a 20-foot ring in place of the usual 16-foot one, with any number
  of sides. Each extra foot adds 0.15 to the inradius. A layout has one ring,
  so ticking a size clears the other, and the export gives it as `ringFeet`.
- A 16:9 MAIN slot and separate portrait BANNER_LEFT / BANNER_RIGHT slots,
  fitted using contain (letterbox/pillarbox), never cropping a different slot.
  These are sample art labels, not video playback yet.
- Fictional hire estimates, exported versioned layout JSON, four camera
  angles and an equipment list that keeps working if WebGL fails.
- Static preview rendering on interaction/resize only; no animation loop or
  flashing lights. The layout is game art, not real-world rigging advice.

## Build a stage

Open **Arena Workshop → Build your own stage, piece by piece**, or **Stage, lights and fireworks → Build a stage** on the booking board. The page shows the real 3D building, and everything in it is what a match will draw.

1. **Pick a building and a start.** Begin with nothing or with any of the ready-made stages that are made of separate pieces.
2. **Put up a frame.** Screens, lamps and tubes stay switched off until there is a frame to hold them.
3. **Add pieces.** Pieces come from the [stage kit](ARENA_ASSETS.md): frames, screens, light tubes, moving lamps, speakers, decks and steps. Drag a piece, or type its place, turn, lean, size and colour. **Copy to the other side** makes the matching piece.
4. **Clip lights on.** A lamp or tube can go anywhere along its frame, at any angle, and moves with it. A lamp keeps still or follows one of seven movements. A tube keeps still, breathes, runs or waves.
5. **Set the ramp.** Choose its shape, its floor (metal, video screen, lighting squares and more) and the lights along it.
6. **Hang things over the ring.** The **Over the ring** area holds frames, screens and lamps on cables from the roof. Low buildings have no room for it.
7. **Save.** The stage goes to the booking board under **Stage, lights and fireworks → Your own stages**, with a picture of it.

A promotion can keep twelve stages, each with up to 160 pieces. Designing is free. Using a stage at a show costs [by the piece](RINGSIDE.md#what-a-look-costs), and a quarter of that when it is used again. It changes no match result or ticket sale. A show keeps the stage it was held on, even if you change or delete the design later. A stage made in a big building is cut down to fit a smaller one, and the page says how many pieces were left out. On a computer without 3D graphics the page says so and leads back to the booking board.

The rules are game art, not rigging advice. A screen always sits flat against its frame. If a change would push a frame through a screen, the screen comes out in front on brackets, or the change is refused with a reason.

To check a change, run `node --test tests/browser/stage-build.test.cjs` and, with the server running, `node tests/browser/stage-builder.cjs`. The second one builds a stage, books it, runs the show and finds it in the 3D match.

## What reaches a match

All thirteen optional parts reach a 3D match when bought or hired in Production &
Sponsors for the booked date: moving-head stage lights, ramp light bars, the
16:9 main screen, portrait banners, the over-ring frame, the standing-area
fence, the electronic ring aprons, ring posts and barricade, the screen-built
centrepiece and scenery, and the 18-foot and 20-foot rings. See [Supplemental production modules](PRODUCTION_INVENTORY.md).

A downloaded Workshop layout still does not reach a match. A stage from the [stage builder](#build-a-stage) does. The match places each
part on its own stage, so positions can differ from the preview, and the
over-ring frame hangs from the roof instead of standing on posts. Five and
six-sided rings, eight-sided rings with ropes and the three starter styles are
still Workshop previews.

The same [apron artwork](RINGSIDE.md#ring-apron-artwork) hangs in a match, but
each side's sponsor there is chosen on the booking board. The Workshop's choice
does not sell or book anything.

Every side and every post can have its own sponsor, on a ring of any shape. With
the electronic aprons or posts ticked, **Screens on the ring** lists each one:
its sponsor's name can scroll, stay still or be printed instead. The preview is a
still picture, so it shows one moment of a scrolling name. The download has the
choices as `ringFaces`.

## Next implementation milestones

1. Add individual asset variants and a snap-point editor: 1/2/3 m truss
   modules, corners/arches, baseplates, wall/roof supports, PAR/spot/flood
   fixtures, static LED bars, landscape/portrait/ribbon video panels, ramps,
   steps, and selectable materials and model variants for the existing
   4/5/6-sided ring recipe. Use shared mesh IDs, consistent pivots and scene
   units.
   Preview a venue constraint before purchase and show why a part is locked.
2. Link the same stable catalog to Production and calendar venue capacity.
   Own vs hire, installation cost, crew requirements and ongoing costs must
   reconcile with the existing forecast, running costs and one-time settlement.
   Preview is free, purchase requires a clear confirmation. Block insufficient
   funds/unsupported venue before commit; validate imports and prevent repeat
   charges on refresh. No early write to active saves.
3. Freeze the approved venue layout and media mapping in the show's snapshot
   before the first segment; later purchases must not change past replays.
   Connect the match viewer to the same validated layout, preserve existing
   result/timing/GM boundaries, and gracefully fall back on older saves.
4. Digital PPV intro: user-selected show titles, music, wide camera establishing
   shots and optional gradual colored light/spark effects, with cost/capability
   limits. No strobe or full-screen flash, including default mode and replay.
   Support an abrupt-sound-reduction option and test accessibility.
5. Create customizable underground environments separately from venue tier:
   standing/caged spectator sections, industrial walls, local gym and warehouse
   variants. Then full show spectator playback with entrances, matches and
   highlights. Test desktop, tablet and lower-spec devices before expanding art.

## How to test

```
npm test
python -m http.server 3000
# separate terminal, using installed Chromium/Playwright
CHROMIUM_PATH=/path/to/chromium node tests/browser/arena-workshop.cjs
```

The pure tests cover every subset of available equipment per tier and ring
shape (locks, unique placement/support references, room bounds, clear
entrance, media aspect and cost), plus polygon dimensions, distinct apron
slots, post clearance, corners and rope-to-pad connections. The browser test
switches all four shapes in a stadium, places brands on each by pointing at the
plan, changes the apron artwork, checks cost
and exported v2 layout,
retains the shape on a venue downgrade, verifies 360px width and no career
writes, and deliberately disables WebGL to verify the form still works. No physical
device FPS, purchases, match integration or finished assets are claimed.
