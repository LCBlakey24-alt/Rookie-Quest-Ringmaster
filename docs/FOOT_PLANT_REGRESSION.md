# Digital foot planting at exchange blends

A small authored-animation correction, independent of the experimental
full-body reaction lab. The pose solver uses a deterministic blend clock and
already supplies sequential foot transfers in ring space. Previously it
started horizontal displacement immediately as the boot first rose. Slow
start/end portions of the transfer still read as a boot sliding close to the
mat. The transfer now gives a brief lift before horizontal progress, then
lowers the boot after horizontal progress finishes. A tiny reach gets only
a tiny lift; there is no additional motion when the target has no travel.

The booked action, frame duration, pause/seek math, motion preference and
result calculation are unchanged. This is animation of fictional digital
rigs, not instruction for real human movement. Existing handovers still
blend independent stance shifts and authored recovery. A recovering pose
can still shift along the mat; this change does not solve every contact.

## Measured

Sample the actual solved ankle pivots in ring metres at 60 Hz over the
12% edge windows on both sides of each joined exchange. A boot within 12 mm
of its lowest sampled ankle point is counted as low. Sum its horizontal
travel while both samples remain below that threshold. This is a proxy for
visible planted slide, not a full weighted-skin or sole-collision test.

| Fictional styles | Boot handovers | Mean before | Mean after |
| --- | ---: | ---: | ---: |
| Striker / Technician | 120 | 6.88 cm | 4.93 cm |
| Powerhouse / High flyer | 120 | 6.67 cm | 4.78 cm |
| Brawler / Powerhouse | 120 | 7.10 cm | 5.08 cm |

Worst observed case remains 34.92 cm (vs 37.96 cm before); a recovery from a
lower authored pose still needs better transfer and contact modelling.

The new Node regressions inspect lift/transfer/land ordering directly and
require the measured mean below 5.6 cm across all three fixture sets.
Existing handover, joint limits, contact and settling checks remain active.

```
npm test
npm run test:motion
npm run test:pins
python -m http.server 3000
# In another terminal:
CHROMIUM_PATH=/path/to/chromium node tests/browser/foot-plant-viewer.cjs
```

The standalone browser regression uses a disposable locked GM show, actual
3D playback, quarter and normal speed, deterministic seeking and unchanged
saved outcome. Device/GPU performance, all pairings, fabric/gear and complete
floor physics remain outside this patch.
