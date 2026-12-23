# Ringmaster playtest guide

This local browser build on `codex/locker-room` follows the career integrity changes at `bcc0d17`, based on PR #9 at `7c1cffe`. Use a fresh browser profile or a different local port for test careers. Export your existing save before importing a different one.

## Try the first three shows

1. Start a GM career. Open **Rankings** and select the RQ World Championship. Pick Nova Vale as challenger. The warning identifies the higher-ranked wrestler and shows the morale cost before you commit. Add the match, run the show, reload the report and advance once.
2. Check **Inbox**. Promise Victor Kane the world title match within two shows. Check his profile under **Rankings → Locker room** for his standing, rivals and current morale. A Breakout title match leaves that promise outstanding.
3. Give him the promised shot. Check **Inbox** again and look up the result under **Rankings → Title history**. On a separate playthrough, miss the deadline and compare morale.
4. In a fresh Promoter career try **Four-person tournament** instead. Plan two semi-final winners, advance and book their final. The winner earns the next title shot. A champion can win another belt without giving up their existing one.

## What counts

- **Standings** shows up to ten challengers per belt. A small roster can have fewer. Contract, fatigue, injury and morale rules determine availability. The picker includes eligible challengers below the top ten.
- **Points** use 70% momentum and 30% popularity. The win and loss difference adds three points per match, capped at ±15. A winning streak adds up to 12 more. An appearance for this belt costs 12, eight and four points over the next three weeks. A mandatory challenger takes priority.
- **Title rights** come from a number one contender match, a tournament win, being passed over twice for the same singles belt or losing a championship. An available mandatory challenger must be included in the next regular defence. Each belt tracks one claim. A draw or no contest gives no win and no title change.
- **Interim champions** can be crowned with two singles challengers when the regular champion is unavailable. The next defence requires unification. If the unification match has no decisive result both holders remain.
- **Tag teams** start with Iron Wolves, Heavy Weather and Second Wind. Register a new pair in a meeting. Title matches require two teams with four distinct members. Both winners receive credit. Holders of tag, singles and interim titles are protected from release and rival offers.
- **Prestige** changes with title match quality and finishes. The existing ten physical belt grades are visible alongside prestige. Upgrade the physical belt in **Titles**.
- **History** records title matches, entrants, winners, finishes, scores and prestige changes. Changes made outside a match in the Promoter title editor are administrative edits. They do not add matches to the record.

## Backstage

- Ambition and ego increase the cost of overlooking the leading available singles contender. Loyalty and professionalism soften it. A promised shot gives three morale immediately, seven on delivery or a loss of twelve for missing the deadline. A promise does not override a mandatory challenger.
- A snub costs 25 relationship points with the chosen challenger. Repeated incidents can lead to a fight at −50. Attend mediation to ease the grudge. Tag partnerships, faction membership and mentoring can build friendships. Faction allies lose one morale when a member is passed over.
- A wrestler with at least 75 ego and under 43 morale can refuse an unprotected singles loss in Promoter mode. Change the finish, protect the loser or improve morale. Below 35 morale the existing refusal to wrestle applies in both modes.
- Each wrestler can lead one meeting per week. A more popular mentor coaches one wrestler at a time. Each completed show adds one technique for the student and two fatigue for the mentor. Current popularity determines who can coach.
- **Entrance music** on a wrestler's profile sets [what they come out to](RINGSIDE.md#entrance-music-and-sound). It is free, needs no meeting and has no effect on morale or results.
- Wage demands appear with three or fewer contract weeks left or an outstanding exit request. Both the roster and the meeting use the same wage floor. Accepting a demand backstage costs two weeks of wages immediately, adds twelve weeks to the contract and raises morale by 15.
- Below 38 morale at settlement, a wrestler can request a transfer or release. A transfer sends the wrestler to the strongest active rival. A release uses the usual severance and roster rules. A meeting can also restore morale or secure a new deal.

## Career and save behaviour

**Promoter** chooses winners and can revise a preview. **GM** chooses the stakes. When a valid GM broadcast opens, the game locks the career until Advance Week. Reloading, returning to an editor or importing that live save resumes the deterministic show. The final settlement stores the results and releases the lock together. A failed write leaves the live show available to retry. Archived reports stay read-only.

This is an offline save. The lock covers normal play in the same build. It cannot prevent someone from restoring an earlier backup, changing browser storage or running different simulation code. The existing browser storage limits and crash recovery limits still apply.

Version 1 saves remain supported. The first use derives old records from the available show archive, at most 100 shows, with names as a fallback when historical IDs are missing. New records and title results persist separately beyond that archive. Missing historical shows cannot be reconstructed. Older saves with a missing holder or an unrecognised tag team can need manual repair.

The initial rules use open singles eligibility across divisions, four seeded entrants in singles tournaments and two-person teams for tag championships. An injured finalist can wait or the player can cancel the bracket. Tag tournaments, competing claims on one belt and age-based coaching rules are outside this build.

## Reproduce the checks

Run `npm ci` once and `npm test` from the repository root. Serve that directory with `python3 -m http.server 3000 --bind 127.0.0.1`. Run these commands in another terminal with Chromium installed.

```bash
export CHROMIUM_PATH=/usr/bin/chromium
export RINGMASTER_URL=http://127.0.0.1:3000/ui/
npm run test:browser
MODE=booker node tools/balance_run.cjs 32 default
MODE=gm node tools/balance_run.cjs 32 default
npm run test:visual
```

The focused browser scenarios in `tests/browser/locker-play.cjs` use disposable saves at 390, 768 and 1440 pixels. The two 32-week default-card runs began with $150,000 each. Both averaged 74 for show quality and reported zero page errors. The Promoter finished with $95,921 and the GM with $110,041. Average show net was +$385 and +$963 respectively. Show net excludes between-show spending such as renewal bonuses. These runs exercise one strategy per mode.

The screenshot comparison on this host differs in all nine existing reference views. The shared header gained Rankings, the board gained a link and the finance page shows additional protected champions. The previous build also differed on this host. Reference images are unchanged pending review. Physical controllers, Steam packaging and console certification still need separate testing.
