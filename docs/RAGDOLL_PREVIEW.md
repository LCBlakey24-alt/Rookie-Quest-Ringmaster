# Ringside physics lab (isolated viewer)

Open `ui/ragdoll_viewer.html` from a local server, or follow the link from the
standing pop-up comparison. The left pane shows the current scripted pose
plus the existing partial reaction. The right pane experiments with the
previously parked fixed-step full-body solver. This concerns fictional
digital bodies only. It is not instruction for doing a real wrestling move.

Both panes sample precisely the same booked fixture and landing marker with
one fixed camera, using the same existing skinned assets. No career or
settlement scripts load. No live match imports the lab. No new asset credits
were used. The pop-up comparison and the match timeline remain as before.

## The actual change

- Select one detached dropkick fixture. The unheld receiving actor alone can
  acquire experimental motion strictly after the contact frame, over 0.18 s.
  The other rig remains on the original animation. A hold, count or cover
  cannot activate this viewer effect. On completion at 0.72 s, the pose matches
  the authored recovery again, including seek/replay.
- The parked solver internally reconstructs its short history at a fixed
  240 Hz. The new optional blend control reduces its authority during handoff.
  It never visibly changes the pose before the original contact cue. It
  retains the booked clock and result.
- Joint centres do not guarantee skin clearance. A local correction checks
  the base body mesh's weighted vertices and boot sole contours, then lifts
  only enough to avoid *additional* penetration of the flat viewer canvas.
  The existing authored pose may already have a small overlap; the experiment
  cannot increase it beyond the tested 1 mm tolerance. Nothing changes the
  physical venue or canvas mesh.
- Paused by default, no flashes/audio/camera shake. Pick 1× or ¼×, step
  1/60 s, scrub, or jump directly to the contact marker. Reduced-motion
  preference starts paused at ¼×. No WebGL means the lab displays a readable
  failure status; no hidden match fallback is attempted.

## Measured fixture results

The raw parked solver with instant post-contact ownership differs by about
19.4 cm from the authored posed rig 10 µs after contact; guarded ownership
keeps that initial deviation below 0.1 mm and the first 60 Hz frame's deviation
at about 6 mm. At 0.2 s the visible settle differs by more than 20 cm from the
authored receiver, so this is not merely the same animation copied. The
authored pose is exactly restored at the end, the other athlete's pose is
unchanged, and repeated reverse/cold seeks match.

Over 44 samples at 60 Hz the main male/female fixture's **additional** base
skin/sole penetration relative to the existing floor overlap drops from
13.7 mm with immediate unguarded ownership to about 0.2 mm. With the
male/female rigs swapped, the unguarded addition is about 0.9 mm, guarded
under 0.1 mm. This is a bounded rendering experiment, not a claim of physical
human accuracy, full-collision realism or medical safety.

## Reproduce

```
npm test
python -m http.server 3000
# Separate terminal:
CHROMIUM_PATH=/path/to/chromium node tests/browser/ragdoll-viewer.cjs
```

`tests/browser/ragdoll-preview.test.cjs` checks the discontinuity, grounded
mesh and sole, difference in weighted settle, exact recovery, unchanged
second wrestler, different sampling order and cold cache. The browser test
renders the comparison and steps/seeks/plays it at both speeds, checks the
reduced-motion default and WebGL fallback, and confirms no local storage
writes.

## Limits / next gates

No actual in-match enablement. Only one fixture and two rig orders sampled.
Floor correction is viewer-only, against a flat mat. It does not cover
hair, fabric, detailed hand/boot intersections with other meshes, sustained
grips, ropes, cage or supported covers. Visual appeal is not quantified by
the geometry tests. Future work needs a broader bench of released limbs,
receiver recoveries, collisions, gear, fatigue, varied bodies and actual
hardware performance before a controlled match-playback opt-in.
