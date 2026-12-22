# Ringside physics lab (isolated viewer)

Open `ui/ragdoll_viewer.html` from a local server, or follow the link from the
standing pop-up comparison. The left pane shows the scripted pose plus the
partial reaction. The right pane uses the fixed-step full-body solver. This
concerns fictional digital bodies only. It is not instruction for doing a
real wrestling move.

The match view now uses the same solver for its landings, with a switch back
to the script. See [Landing physics](RINGSIDE.md#landing-physics). The lab
keeps its own softer blend and its flat mat, so the right pane is close to
the match but not identical to it.

Both panes sample precisely the same booked fixture and landing marker with
one fixed camera, using the same existing skinned assets. No career or
settlement scripts load. No live match imports the lab page. No new asset credits
were used. The pop-up comparison and the match timeline remain as before.

## The actual change

- Select one detached dropkick fixture. The unheld receiving actor alone can
  acquire experimental motion strictly after the contact frame, over 0.18 s.
  The other rig remains on the original animation. A hold, count or cover
  cannot activate this viewer effect. On completion at 0.72 s, the pose matches
  the authored recovery again, including seek/replay.
- The solver internally reconstructs its short history at a fixed
  240 Hz. The optional blend control reduces its authority during handoff.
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

The solver starts from the booked body at the contact. With instant ownership
it differs from the authored rig by less than 0.1 mm 10 µs after contact. An
earlier version started 0.4 s before the mat and was about 19.4 cm away at
that point, which the guard had to hide. At 0.2 s the visible settle differs
by more than 20 cm from the authored receiver, so this is not merely the same
animation copied. The authored pose is exactly restored at the end, the other
athlete's pose is unchanged, and repeated reverse/cold seeks match.

Over 44 samples at 60 Hz the main male/female fixture's **additional** base
skin/sole penetration relative to the existing floor overlap drops from
5.0 mm with immediate unguarded ownership to about 0.1 mm. With the
male/female rigs swapped neither adds any. This is a bounded rendering
experiment, not a claim of physical human accuracy, full-collision realism or
medical safety.

## Reproduce

```
npm test
python -m http.server 3000
# Separate terminal:
CHROMIUM_PATH=/path/to/chromium node tests/browser/ragdoll-viewer.cjs
```

`tests/browser/ragdoll-preview.test.cjs` checks the handover, grounded
mesh and sole, difference in weighted settle, exact recovery, unchanged
second wrestler, different sampling order and cold cache. The browser test
renders the comparison and steps/seeks/plays it at both speeds, checks the
reduced-motion default and WebGL fallback, and confirms no local storage
writes.

## Limits / next gates

The lab samples one fixture and two rig orders, against a flat mat. It does
not cover hair, fabric, detailed hand/boot intersections with other meshes,
sustained grips, ropes, cage or supported covers. Visual appeal is not
quantified by the geometry tests. The match view covers five moves, varied
bodies and the moving canvas. Timing on real graphics hardware is still to do.
