# Ringmaster layout-only release candidate

Base is exact main ad0b9020b1adc676a1847dceeb318e4eabf56c96. This is a separate draft from #60, which remains held for 3D retry and strict renderer replay investigation. Nothing deployed, merged into main, or closed.

| Source | Exact branch head | Disposition |
| --- | --- | --- |
| #52 | 7f9552b485c19443a1fd83ce6616d5bffe3ee9e2 | Controller cancellation, reconnect, focus, Xbox readiness documentation, inherited through #57. |
| #53 | a58d72b4159bb09bd9f2d030688098b7c8b009c9 | Landscape main menu, HQ, brand, spectator layout CSS only, inherited through #57. |
| #56 | f151dbff5f490ced5bdf685e7d998ae0d0674ec0 | Roster pagination, actions and links inherited through #57; combined browser QA includes original roster test. |
| #57 | 4152d94cb83263a4a5a556dab56f962c0b8577bf | Combined source parent, corrected async-resize test. |
| #58 | 9cd7f921a79751b7000d7630bd6eb2e2476b92da | Opt-in bounded booking order desk; original full editor retained. |
| #59 | 447ead3ddd43bffcac3c63a934224391e5429479 | Bounded finance tabs, genuine settled ledger/actions, board/loan/wage/release/TV. |
| #54 | 1e7c16c1c00614244ebf0ea2ef515f81d2cb75cf | **Excluded entirely**; 3D WebGL retry preserved in held #60. |

Actual parents are main and #57/#58/#59. All production renderer JavaScript files ('ui/js/ringside*'), vendor and assets are byte-identical to main. The only ringside change is layout CSS from #53, not renderer logic. The original standard package script's 33 browser checks are preserved; this draft adds five controller/layout/roster/booking/finance checks. Existing focused source workflows are unchanged. Full CI runs every browser script across four jobs, including the inherited strict renderer tests, and the unit/physics/Python/asset checks. The same focused visual adjustments and actual UI roster/HQ navigation test changes from #60 before its renderer-test experiments are preserved. No tolerant pixel comparator or test instrumentation is imported.

## Existing strict renderer check failures

Pristine main and the previous combined candidate failed the same original strict pixel-repeat checks in celebration/entrance/fight/breaks; stronger paired matrix instrumentation found the same studio replay failure on pristine main. Exact actual scene/actor bone/camera states were equal but sparse local raster variation was detected. See #60 and runs 51871539942, 51873502836, 51876373200, 51878558446. These are a separate non-release investigation, not a silent exemption: this candidate runs the original strict renderer tests and does not suppress red checks. Hold if any gate fails.

No native console certification or claim that every page is one screen. Supported bounded routes are tested at 720p/1080p and applicable landscape phones; portrait retains reflow; original full booking editor retained.
