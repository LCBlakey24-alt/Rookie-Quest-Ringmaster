# Working backstage

In either management mode, **Inbox** shows requests after you finish a show. Each letter shows who asked, the result or condition behind the request, the deadline and the possible effects. Search by name or subject. **To reply** filters unanswered mail and **Promises** finds outstanding commitments. Use **All** to review decisions. You can open a particular letter from the dashboard or the wrestler’s profile.

## Two promises in one match

For a quick start, import the packaged `Backstage.json` in a fresh browser profile and open **Inbox**. This fictional Booker save starts in Week 2. Import replaces the active slot. To make a similar scenario from a new Booker career, edit the first singles match, select **Push the pace**, give Raven Blade the win by dirty pinfall, keep a second match after it, run the show and advance. A score of 75 or better and two available wrestlers set up the following requests.

1. Raven wants to headline. J. Strike wants another one-on-one match after the dirty finish. Reply to each. Read the trade-offs before committing. Immediate changes apply when you reply.
2. In **Booking**, the opening singles bout already covers the rematch. Select **Make main event** to move it after the other matches. Both checks should point to the same segment. A closing promo can follow it. Reordering changes the whole card, so review goals and risks again.
3. Run the show and check **Consequences**. Only **Advance Week** settles the results. Check both letters for the actual morale changes. Reopening the archived report leaves the week, cash and morale alone.
4. Try leaving the opener where it was. There is one more show to find Raven a spot at the top of the bill. Missing the deadline costs nine morale. Nobody has to win a match to fulfil a rematch or main event promise.

## How the requests work

| Request | What triggers it | What fulfils the promise | Kept | Broken |
| --- | --- | --- | ---: | ---: |
| Recovery | Worked a match and ended at 60+ fatigue, or 50+ with professionalism of 75 or higher. Injured wrestlers do not ask. | No matches this week. Promos and interviews are fine. | +4 morale and 8 extra fatigue removed | −10 morale |
| Rematch | A non-title singles loss to interference, a dirty finish or a referee mistake, or a loss that split two consecutive singles meetings. Both must be available. | The same two wrestlers face each other one on one within two shows. | +6 morale | −9 morale |
| Main event | At least 70 ambition or ego. Won two matches in a row, or won a pushed match scoring 75 or more. The wrestler must be available and must have missed the last match that night. | Appear in the final match of either of the next two shows. | +6 morale | −9 morale |
| Two losses | Two consecutive defeats. A draw interrupts the streak. | A Booker can promise a win. A GM can only guarantee a match. Both have two shows. | +6 morale | −10 morale |
| Title opportunity | A top contender was passed over. | A shot at the exact championship within two shows. | +7 morale | −12 morale |
| Guaranteed date | At least 50 momentum and two shows idle. | An appearance within two shows. | +4 morale | −8 morale |
| Owner’s budget | A GM’s show lost money. | A positive net on the next show. Breaking even falls short. | +$5,000 | −$5,000 |

The displayed changes are before stat limits. A single show raises up to two requests, with priority for title disputes, recovery and the owner. A repeat of the same type for a wrestler normally waits four weeks. An unanswered letter is closed after the next show. The game retains the latest 100 letters. Saved deadlines on older letters still apply.

## Follow up in person

Open **Rankings → Locker room** and filter **Needs attention**, or choose a name in **Roster**. Review the wrestler’s availability, personal relationships, title ambitions and dated requests. Meetings use the selected person’s weekly meeting slot. Use **Compare contract offers** to see [three extension options](CONTRACTS.md) on the roster. A backstage acceptance and a roster extension share the same weekly renewal limit. The roster comparison shows how much cash will remain, including the immediate bonus, and what the new weekly payroll will be.

In ordinary tag bookings use two pairs such as `Raven Blade & J. Strike vs. L. Cross & Victor Kane`. Either winner represents both partners. Both get their win, goal and promise credit. Use Rankings for registered team title matches. Standard tag matches have a results report. The match player supports singles and registered tag championship bouts.

## Scope and checks

The browser simulation uses rule-based requests and fixed response options. It retains saved wrestler IDs and falls back to names on older records without IDs. Old letters with duplicate identifiers can be answered independently. Only new exit requests have dates. Changing a ring name does not rewrite a filed letter. A single-wrestler story career remains future work.

Run `npm test`, then serve the game locally as in the README. Run `node tests/browser/backstage.cjs` and `node tests/browser/locker-profile.cjs` with Chromium. Both use disposable saves. The former checks signing, booking, promise forecasts, export and import, archived results and narrow and TV layouts in both modes. The latter checks the office filters, relationships, keyboard focus, mediated grudges and legacy links.
