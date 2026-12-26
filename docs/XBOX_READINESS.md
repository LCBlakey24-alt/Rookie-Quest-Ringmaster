# Ringmaster: Xbox Series X|S preparation

Status: **browser/desktop groundwork, not an Xbox build**. The current user entry
point is the static HTML/JS application (`ui/`) using local browser storage.
The Electron wrapper (`desktop/`) packages the same app for Windows, macOS and
Linux and maintains recoverable on-disk saves. The Python prototype is separate.
Neither the Electron package nor the Python prototype is a native console XVC.

## Stage 1 — controller and TV interaction
- Build from the existing directional-focus layer (`ui/js/gamepad.js`); retain
  mouse and keyboard support, visible focus, platform Back conventions, and the
  report/replay and practice distinction.
- This slice introduces cancellable dialog Back, blocks shoulder page shortcuts
  in modal/editing states, discards staged controls when they lose focus or the
  pad disappears, and re-arms controls on reconnect/visibility changes so a held
  button does not trigger a second action. It also excludes hidden, disabled
  and negative-tab-index controls from directional candidates.
- Run `node --test tests/browser/gamepad.test.cjs` for deterministic input
  lifecycle tests. A real 1920×1080 browser test is in
  `tests/browser/controller-navigation.cjs` (included in `npm run test:browser`).
  Synthetic pads are not hardware certification.
- Next: prove no controller traps across career creation, promotion selection,
  booking, talent search, report and 3D spectator mode; test the safe area,
  large text, native text entry, controller removal/reconnection and pause/resume
  while a show is locked. Repeat on Xbox hardware. Existing TV zoom is not proof
  that every panel fits a TV or respects title-safe boundaries.
- Console launch priority is the management/spectator experience, not promising
  full playable wrestling or a real-world brand/roster.

## Stage 2 — runtime feasibility gate
- Register ID@Xbox and complete Microsoft onboarding. Developer programme access
  and supported tools/agreements are required to choose a viable console runtime.
- Prototype a minimal title that opens a management menu, receives controller
  inputs, renders one representative 3D match and saves/reloads a synthetic
  career. Establish hardware frame time, memory and suspend/resume behavior.
- Evaluate a supported engine/native runtime or port with Microsoft guidance.
  Do **not** assume Electron, WebView, browser Gamepad or browser WebGL can be
  shipped unchanged as Xbox console APIs. No engine migration is approved by
  this document. Keep portable simulation fixtures separate from the shell.

## Stage 3 — identity, saves and release engineering
- Replace shell-specific save access via an adapter for platform-supported
  identity, storage, user switching, sign-out, lost connectivity and cloud
  conflict handling. Keep Ringmaster accounts separate from Hardwood Champions.
  Do not reuse browser local storage as a console storage implementation.
- Preserve immutable career identity, exactly-once show settlement, Promoter
  versus GM outcome rules and read-only report replay. Test interrupted writes,
  multiple profiles, import/migration and no cross-user leakage.
- Audit every shipped asset and license, age rating/content declarations,
  privacy, accessibility, Xbox achievement design and supported online features.
- Build native XVC for console, test via Partner Center private Playtest, then
  satisfy certification. It is not a public Store release until approved and
  published. Do not generate/claim real promo codes before platform access.

Official starting points:
- [Series X|S development](https://docs.xbox.com/paths/series-xs/overview)
- [Packaging](https://docs.xbox.com/publishing/game-publishing/tutorial-xbox-managed/how-to-create-a-package)
- [XR-052](https://docs.xbox.com/publishing/certification/fma/xr-052)
- [XR-115](https://docs.xbox.com/publishing/certification/fma/xr-115)
- [December 2026 developer announcement](https://news.xbox.com/en-us/2026/12/02/making-easier-build-and-ship-games-xbox/)
