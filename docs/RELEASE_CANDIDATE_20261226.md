# Combined Ringmaster layout and spectator candidate

This staged candidate starts from exact main `ad0b9020b1adc676a1847dceeb318e4eabf56c96`. No deployed or existing career data is changed. The browser and Python prototypes remain distinct.

| Source draft | Exact head | Disposition |
| --- | --- | --- |
| #52 | `7f9552b485c19443a1fd83ce6616d5bffe3ee9e2` | Controller fixes, tests and Xbox readiness doc inherited through #53/#57. |
| #53 | `a58d72b4159bb09bd9f2d030688098b7c8b009c9` | Landscape desktop menu, HQ, brand list and spectator layout inherited through #57. |
| #54 | `1e7c16c1c00614244ebf0ea2ef515f81d2cb75cf` | Independent WebGL retry repair and test, merged in stage. |
| #56 | `f151dbff5f490ced5bdf685e7d998ae0d0674ec0` | All three roster production/test file blobs verified byte-identical in #57. Its standalone CI is superseded by combined QA which runs the exact roster test. |
| #57 | `4152d94cb83263a4a5a556dab56f962c0b8577bf` | QA parent, not a separate feature release; includes #52-53 and the #56 production/test content with a corrected asynchronous resize test. |
| #58 | `9cd7f921a79751b7000d7630bd6eb2e2476b92da` | Opt-in booking running-order desk; full original editor retained. |
| #59 | `447ead3ddd43bffcac3c63a934224391e5429479` | Bounded finance overview, genuine settled ledger and existing transaction actions. |

The four draft heads #57/#54/#58/#59 are actual parents of the integration commit. Their changed paths were disjoint against main; original branches remain intact. This stage adds consolidated workflow and screenshots, registers the source browser acceptance tests in `npm run test:browser`, and updates documentation. The first exact consolidated run passed the entire unit/physics suite, Python tests and all bounded-route checks, but the older playthrough, integrity, studio and backstage browser scripts assumed every roster record or HQ pane was already visible. These tests now traverse genuine roster pages or open the checklist before checking their original assertions. TV mode still scales legacy routes; fixed finance TV layout instead requires the full screen to fit. Final checks must be run against the exact candidate. No native console support, blanket no-scroll coverage, real controller/hardware test, or visual polish guarantee is implied.

## Gates

- JavaScript unit suite, motion and pin audit, Python prototype tests and wrestler data validation.
- Existing full browser regression suite distributed across four independent runs on disposable static servers; targeted controller, layout, roster, booking, finance and actual WebGL context-loss/retry tests. All assertions preserved.
- Inspect screenshot artifacts at 720p/1080p and target phone landscape for supported routes before release; portrait uses ordinary reflow.
- Verify legacy export/import, simulated GM vs Booker distinction, exact settlement, original booking/finance actions. Do not merge if a source feature has regressed. Long-record and all remaining management routes are future work, not masked with document overflow clipping.

The first full broadcast run also found four strict same-frame pixel checks with identical scene/caption/action but small luminance changes. Preserve those checks until an exact same-browser comparison with unchanged main determines whether the variance is inherited. The baseline diagnostic job is evidence only; the candidate browser job remains the gate. Mobile booking and finance focus rings are contained inside buttons to keep the text alongside them clear, and the owner cash result uses the original currency formatter.


## Renderer repeat evidence

The original baseline/candidate diagnostic (run 51871539942, job 160369680138) proved that exact pixel/hash assertions failed on unchanged main in celebration, entrance-gear, ringside-fight and ringside-breaks on the exact same Chromium. Candidate celebration was intermittently green; both trees passed stage-comfort, stage-screens and foot-plant-viewer. In studio the sampled ring luminosity differed by only 3 on roughly 885,545. To retain a strict frame oracle while avoiding tiny 8-bit raster rounding instability, the new test probe compares every RGBA channel in each existing sampled region. It permits at most 3/255 per channel, no alpha differences, at most 0.1% pixels changed, and a total absolute channel delta at most 0.003 per pixel. Scene/action/shot/camera/timestamp/caption and direct program sample where available remain exact; save and gameplay assertions stay exact. A synthetic equal-sum changed image must fail, and actual different scene events and alternate cover poses must explicitly fail this pixel oracle. The workflow runs identical test-only instrumentation against pristine main's unchanged production UI and candidate on one pinned browser. Both paired and full candidate gates must pass. Do not adjust caps without measured evidence.

The next paired run 51876373200/job 160385160841 used browser-only instrumentation at the production arena draw boundary. The renderer files on both checkouts remained unchanged. Exact world/view/projection camera matrices, visible wrestler body/bone palette matrices, belt and stage transforms, frame timing and scene/readout were equal in every repeat tested up to the pixel failure. Both trees failed strict raw-pixel repeat while rejecting deliberate different rendered frames, including their different scene matrices. The worst observed pristine-main single-channel edge delta was 101, with no broad changes. This supports one narrowly bounded local-raster gate: only after exact scene-state equality, high-delta pixels must correspond bidirectionally to a real gradient within a 5×5 neighborhood; edge max112/255, non-edge max6/255 and at most 0.002% non-edge pixels, at most 0.02% edge pixels, max 0.1% changed pixels, zero alpha, summed absolute delta <=0.006/pixel and <=800 in any 16×16 tile. A flat-region material change, changed scene matrix, area shift and same-sum changed image are explicitly rejected. Every changed-pose demo must fail the same local-pixel comparator as well. Exact baseline and candidate gates must pass; hold if they do not.
