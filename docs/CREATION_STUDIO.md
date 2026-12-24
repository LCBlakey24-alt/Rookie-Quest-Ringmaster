# Creation Studio and ringside playback

## See a match

Start or load a career and open **Studio**. Create a wrestler, then open **Booking**. Clear the house card if you want to start fresh. Use **Choose wrestlers** or enter two signed names in Participants with ` vs. ` between them. For a Booker career, choose a winner and finish. Add the segment and select **Watch live**.

**Watch live** starts a show under the same validation and GM broadcast lock as **Run show**. Use the playback controls to pause, scrub, change speed, choose another match or jump to the result. With reduced motion enabled, press **Play** to start. Close the player to see the night report. Only **Advance Week** applies the results.

For a two-on-two championship, book registered teams through **Rankings**. Open a completed show from **Show History** to replay it without changing your career.

## Wrestlers

- Pick **Tempest**, **Rush**, **Summit** or **Frost** under **Photo sets** for a paired portrait and full-length cutout. Each comes with initial ring gear, build and style. **Custom** uses the illustrated headshot. An upload replaces the selected set. Each set belongs to one created wrestler per career, including after release or a name change.
- Choose a unique ring name, one of ten wrestling styles, alignment, personality, starting popularity, body model, build, skin tone, hair or mask, hair colour, facial hair, ring wear, gear design and waist gear. **Gear design** is a main, second and trim colour, a print, a name, initials or logo on the gear, a style of lettering and one of 36 logos. Their [entrance screens](RINGSIDE.md#screens-and-wrestler-videos) use the same colours and logo. **Ring wear** is a singlet, trunks, tights, shorts, or a top with tights. The female model wears a singlet or a top with tights. **Classic** waist gear is fitted. **Sash** adds two side panels and **Fringe** adds moving strips. Older custom designs without these fields keep the look they were signed with. Use **Ring model** to preview the same 3D wrestler that appears in the match. The studio photograph stays fixed. Use **Development** to change a ring alias or personality later.
- The game reserves the names in the 1,000-person directory. Created wrestlers have independent permanent IDs. A custom wrestler released from your roster remains in the career's scouting pool.
- Popularity 35, 50 and 65 cost $17,500, $25,000 and $32,500 respectively. The signing fee and twelve-week contract use the scouting rules. The studio shows the weekly wage before you sign.
- In a new career the first available photo set is selected. To preview Sol Tormenta, choose the masked Tempest set, enter that name and sign. For a matching event banner, upload [Midnight Circuit](../assets/marketing/midnight-circuit.webp) in **Shows** and book Sol Tormenta against Victor Kane.

## Wrestler photography

The founding eight use higher-resolution crops of the existing fictional portraits. The next 36 directory entries have new AI-generated headshots based on the existing casting prompts. The other 956 retain directory art. Their 3D palettes use skin, shirt, trim, hair and beard samples from those portraits. To regenerate the palette table with ImageMagick, run `node tools/scan-scouting-looks.cjs`. The body, hairstyle, ring wear and clothing pattern are procedural and may differ from the portrait. Hair colour and beards follow it. The four additional creator sets are separate from the directory. The full-length cutouts, creator headshots and Midnight Circuit artwork were generated for this build. These assets depict fictional adults.

- The roster, scouting, reports and broadcast use WebP portraits keyed by ID. The eight founders and four studio sets also have transparent cutouts in `assets/portraits/figures` for locker room profiles, main-event entrances, opening matchups and closing results. Other match participants use their headshots.
- For new directory art, add a square WebP named by ID in `assets/portraits/talent` and refresh the manifest with `python3 -c 'from tools.add_portraits import write_manifest; write_manifest()'`. Keep the ID in sync with the directory. Use `ui/js/ringside-art.js` for palette and costume choices.
- Saves include a compact WebP headshot for each created wrestler. The optional photo key selects a bundled full-length asset. Existing saves with generated or uploaded portraits keep their original art. The broadcast player never selects photos by the wrestler's display name.

## Shows and artwork

- Name a show, choose a broadcast colour and use a venue backdrop or a custom banner. Save it for a date in the next twelve weeks, all weekly shows or all PPVs. A date assignment takes priority. Select a slot and use **Use for slot** next to a saved design to assign it again.
- The calendar still determines the venue, actual PPV dates and deposits. The studio changes the branding on those dates. Make a new show design for a fresh edition. Previous designs stay in the save so older events can replay their original artwork.
- Upload a PNG, JPEG or WebP of up to 8 MB and 32 megapixels. The browser centre-crops portraits to 256 × 256 and banners to 640 × 360, then re-encodes them locally. Studio data uses up to 1.5 million JSON characters per career within browser storage. The remaining space also depends on existing saves and history.
- **Export save** includes the images. Anyone you give that file to can see them. Back up your active career before importing another.

## Limits and verification

The player opens in match card mode. Choose **Try 3D → I’ll risk it** for [experimental 3D action](RINGSIDE.md). Both views close with the same result. Choose a 27-second highlight or a full program with entrances, exchanges and the booked duration for a singles match or registered tag championship. It uses a shared opening exchange with aerial, strike and power finishes, submission holds and decision endings. Other segments and larger matches remain in the report. The animation follows resolved match results. It does not independently simulate each move or offer direct combat controls. Archived shows created before the studio may lack identity and appearance details.

Use `npm test` for rules, including the signing transaction, calendar precedence, storage failures, saved aliases and finish paths. With the server running as described in the README, run `npm run test:browser` or `node tests/browser/studio-play.cjs` for the focused Chromium checks. They use disposable careers and exercise both modes, both editors at three widths, image decoding, photo sets, upload priority, save round trips, roster and booking, 3D playback, the WebGL fallback and read-only history.

The browser and Python games remain separate. The existing visual reference images need review on a consistent host. Steam, physical controller and console builds are outside this playtest.
