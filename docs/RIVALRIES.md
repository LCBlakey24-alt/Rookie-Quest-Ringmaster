# Rivalries across shows

Try **Storylines** in either management mode. In the packaged browser build, import `Rivalry.json` into a spare profile to open Week 4 of a Booker career. **The Last Handshake** follows Kayla Stone and Mara Voltage from their first challenge to a faction split. Kayla now wrestles as Kayla Midnight. Read the three earlier chapters and choose **View booking** to see their pay-per-view match. Only **Advance Week** applies the result.

## Build your own rivalry

1. Select **New rivalry**. Name it, choose two signed wrestlers and set a target week. The first rival initiates challenges, turns and returns. You can link a singles championship. A fresh rivalry starts at 20 heat and 35 clarity.
2. Choose **Book chapter**. The booking board opens an existing segment for the story or prepares an angle for both rivals. Choose the segment type and the optional chapter. **Use cast** restores the planned pair. The shortcut leaves saving and running the show up to you.
3. Run the show. Read the reaction, heat and clarity in the report. Advance the week, then check the chapter history and locker room. A Booker controls the planned finish. In GM mode the simulation determines the winner and going live locks the card.
4. Keep the payoff date in mind. A story left off the show loses 2 heat, or 3 if Hot or Payoff Ready, and 1 clarity. At 75 heat and 60 clarity a rivalry becomes Hot. At 85 and 70 it becomes Payoff Ready.

## Chapter effects

Book one named chapter per rivalry per show, with just the two rivals. Existing story segments can still run without a chapter. Each segment has its ordinary score, finish, title and spectacle effects. These changes are additional.

| Chapter | Booking | Heat | Clarity | Consequence |
| --- | --- | ---: | ---: | --- |
| Public challenge | Promo or angle | +7 | +7 | The first rival calls out the other. |
| Betrayal | Angle | +13 | +3 | The relationship drops 20 points. The second rival loses 3 morale. |
| Faction split | Angle between faction members | +13 | +6 | The first rival leaves the faction. Their relationship drops 30 points. Other members stay. |
| Surprise return | Angle on the first rival’s first appearance of the night | +14 | +5 | They must have appeared before and missed the last two shows. |
| Title pursuit | Match with the linked singles title on the line | +8 | +6 | Normal title and contender rules apply. |
| Feud finale | Match with the End a feud goal and at least 50 heat | +9 | +10 | A decisive result rated 70 or more finishes the rivalry. A successful finale on its target week earns 2 extra fan trust before company limits. |

Repeating the last named challenge, turn, split or title pursuit gives −8 heat and −2 clarity in place of its usual bonus. A failed finale gives −6 heat and −3 clarity, in addition to the missed goal penalty. An unresolved rivalry stays open for another attempt. Only heat actually gained counts towards the usual $1,500 bonus for a gain of five or more.

## Saves and scope

A new rivalry keeps both wrestler IDs through name changes. Each saved chapter keeps the names used that night. The planner shows up to 52 recent chapters per story. Finished rivalries and archived reports are read-only. Older stories still load with their notes. A two-person legacy story acquires IDs on its first settled chapter. Larger legacy casts can still use regular linked segments.

The chapter describes what happens on the show and records its consequences. The 3D viewer plays supported matches. It does not stage promo cutscenes or play out a faction walkout.

For a repeatable check, serve the repository on port 3000 and run `node tests/browser/rivalry.cjs` with Chromium installed. The test plays both modes through four weeks, including a rebrand, a faction departure, a pay-per-view, save import and archive checks. Run `npm test` for the booking rules, heat limits and save validation.
