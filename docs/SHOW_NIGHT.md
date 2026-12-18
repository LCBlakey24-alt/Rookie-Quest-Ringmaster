# Managing a show

This is the local browser prototype. Use a new browser profile for the walkthrough. Creating or importing a career replaces the active slot.

## Book a first month

1. Start a Booker or General Manager career. On the dashboard, book the fourth week as a special event. Read the deposit and estimated gate before confirming. Use **Studio → Shows** to give weekly broadcasts and the PPV their own identity.
2. Open **Booking**. The running order shows elapsed show time and how many fit wrestlers still have no match. A promo alone leaves someone available for a first match. The **Available and unbooked** filter is stricter and excludes anybody appearing elsewhere on the show.
3. Choose **Edit** on a regular segment. Change the duration, sponsor, lineup, title, story, goal or effort. **Cancel** leaves the card and any unfinished new segment alone. **Apply changes** updates that slot. Use the arrows to reorder it. Check the warnings, projected gate and costs before you start.
4. In **Choose wrestlers**, select in billing order. Select a numbered wrestler again to remove them. Search by name, style or build, then **Use lineup**. Injury odds reflect the current duration, stipulation, effort and condition. Someone carrying an injury may still speak. The board accepts typed names as well.
5. In Booker mode, set the winner and finish. In GM, set the stakes and manage the roster. Starting the broadcast locks the card. Neither the viewing mode nor an effort change selects the GM winner.
6. **Run show** goes to the night report. **Watch live** opens the TV cut on match cards with commentary captions. Watch the active corner and energy bars. Try **Full match** during a reversal to continue at that instant. **Highlights** plays a fixed 27-second recap. Singles, registered teams and one-night tag pairings support the player. You can finish the entire month without loading the 3D arena. Select **Try 3D** and accept the warning for experimental 3D. **Match cards** switches back at the same moment. Closing the player resets the choice.
7. On the night report, open **Match breakdown** under a bout to compare time on offence, energy left at the bell, counters and near falls. Select a time to see that moment in the full replay, then press Play. Return to the report, advance the week once and check the roster, ledger and inbox. Repeat through the PPV. Export the save before switching profiles. Replays in **Show History** leave the saved career unchanged.

## Match effort

| Instruction | Change to performance before the score cap | Fatigue for a 12-minute singles match | Injury chance for a rested wrestler in that match |
| --- | ---: | ---: | ---: |
| Conserve energy | −3 | 2 | 1% |
| Standard | 0 | 6 | 1% |
| Push the pace | +3 | 12 | 3% |

The booking board quotes the workload for each participant. Weekly recovery applies once before the show, then appearances add fatigue. Conserve saves up to four points and Push adds six. Push also adds two percentage points to the individual injury roll. Existing bookings default to Standard. Effort affects the management simulation only. Playback speed stays under the viewer's control.

Singles, triple threats, four-ways and tags require two, three, four and four different wrestlers respectively. An already locked GM show from an older build can finish under the previous entrant rules. Use **Rankings** for tournaments, interim titles and registered tag championship teams. Those bookings and one-off intel reactions keep their dedicated controls. The general editor currently covers ordinary segments and title defences. Only singles and registered two-team title matches have a match player.

See [Creation Studio](CREATION_STUDIO.md) for gear, images and styles and [Ringside](RINGSIDE.md) for playback controls and limitations. A playable single-wrestler story or Legacy mode is future work.

## Regression checks

Run `npm test` and `npm run test:motion` from the repository root. With the local server running as described in the README, `node tests/browser/show-night.cjs` plays four weeks in each mode with WebGL disabled, including a booked PPV, edits, injuries, save import and read-only replay. `node tests/browser/studio-play.cjs` checks gear persistence, consent, seeking, fallback and the GM result. Both are included in `npm run test:browser`.
