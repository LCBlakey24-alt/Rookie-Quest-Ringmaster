# Arena Workshop v0.1 — development prototype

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
- A 16:9 MAIN slot and separate portrait BANNER_LEFT / BANNER_RIGHT slots,
  fitted using contain (letterbox/pillarbox), never cropping a different slot.
  These are sample art labels, not video playback yet.
- Fictional hire estimates, exported versioned layout JSON, three camera
  angles and an equipment list that keeps working if WebGL fails.
- Static preview rendering on interaction/resize only; no animation loop or
  flashing lights. The layout is game art, not real-world rigging advice.

## Next implementation milestones

1. Add individual asset variants and a snap-point editor: 1/2/3 m truss
   modules, corners/arches, baseplates, wall/roof supports, PAR/spot/flood
   fixtures, static LED bars, landscape/portrait/ribbon video panels, ramps,
   steps, independently repeatable apron/ring posts and pads. Use shared mesh
   IDs, consistent pivots, materials, scene units and 4/5/6-sided ring recipes.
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

The pure test covers every subset of available equipment per tier (including
locks, unique placement/support references, room bounds, clear entrance and
screen aspect). The browser test changes the stadium and school styles,
checks cost and exported layout, verifies 360px width and no career writes,
and deliberately disables WebGL to verify the form still works. No physical
device FPS, purchases, match integration or finished assets are claimed.
