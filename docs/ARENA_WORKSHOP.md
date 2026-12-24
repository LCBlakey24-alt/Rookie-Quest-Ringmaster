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
- Choose four, five or six ring sides. The same inradius (3.2 scene units)
  gives each ring the same center-to-flat-edge distance. A side always faces
  the ramp. Each shape uses a polygon deck and mat, a separate apron panel
  per side, individually supported floor post bases and posts, three
  turnbuckle pads per corner and three segmented ropes on each side. The
  ring camera has an unobstructed central view even with the overhead rig.
  Every repeated part has a stable asset family and support chain, and the
  per-side `APRON_1` to `APRON_n` slots each carry a printed panel. **Apron
  artwork** puts one of the 40 invented sponsors on every other side, starting
  with the side the Ring view faces. A five-sided ring has one pair of
  neighbours alike. The other sides, or all of them, read YOUR PROMOTION. The
  choice is free, is a preview only and is exported as `apronSponsor`.
  These are procedural scene recipes, not production-ready models, and do not
  simulate different ring shapes in playable matches yet. The exported
  layout v2 adds `ringSides` and includes the individual ring parts.
  Venue changes and style changes preserve the chosen shape and do not charge
  extra for switching it.
- A 16:9 MAIN slot and separate portrait BANNER_LEFT / BANNER_RIGHT slots,
  fitted using contain (letterbox/pillarbox), never cropping a different slot.
  These are sample art labels, not video playback yet.
- Fictional hire estimates, exported versioned layout JSON, three camera
  angles and an equipment list that keeps working if WebGL fails.
- Static preview rendering on interaction/resize only; no animation loop or
  flashing lights. The layout is game art, not real-world rigging advice.

## What reaches a match

All nine optional parts reach a 3D match when bought or hired in Production &
Sponsors for the booked date: moving-head stage lights, ramp light bars, the
16:9 main screen, portrait banners, the over-ring frame, the standing-area
fence, and the electronic ring aprons, ring posts and barricade. See [Supplemental production modules](PRODUCTION_INVENTORY.md).

A downloaded Workshop layout still does not reach a match. The match places each
part on its own stage, so positions can differ from the preview, and the
over-ring frame hangs from the roof instead of standing on posts. Five and
six-sided rings and stage styles are still Workshop previews.

The same [apron artwork](RINGSIDE.md#ring-apron-artwork) hangs in a match, but
the sponsor there is the one sold as **Name on the ring** on the booking board.
The Workshop's choice does not sell or book anything.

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
switches all three shapes in a stadium, changes the apron artwork, checks cost
and exported v2 layout,
retains the shape on a venue downgrade, verifies 360px width and no career
writes, and deliberately disables WebGL to verify the form still works. No physical
device FPS, purchases, match integration or finished assets are claimed.
