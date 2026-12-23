# Browser career integrity

This is a local development build based on [PR #9](https://github.com/LCBlakey24-alt/Rookie-Quest-Ringmaster/pull/9) at `7c1cffe`. It keeps the version 1 save format. The separate Python game has its own rules.

The [rankings and locker room build](LOCKER_ROOM.md) follows this revision. It adds a GM broadcast lock and two-person tag title ownership. The checks and open issues below describe the earlier build.

## What changed

- A save slot now has a revision. An old page cannot submit a show after a new career, import, change of date or card edit in another tab. Advance Week checks again inside a Web Lock in supporting browsers. Opening a completed report remains read-only.
- Show settlement stages the changes to roster, titles, stories, finances, inbox, owner, TV, world and season together. If a storage write throws, completed writes are reversed. A retry starts from the saved values. This also protects multi-step actions such as loans, PPV deposits, buyouts, renewals and belt upgrades.
- Imports check both saved week values and validate roster entries, contracts, card and history structure, and championship and story IDs before replacing the career. An intentionally empty roster stays empty.
- An import must agree with its own records about the career mode. Only a General Manager has an owner, and each settled show now stores the mode it was played in. If a save says Promoter but holds owner records or GM shows, or says General Manager but holds Promoter shows, the menu refuses it and explains why. The career being played is untouched. Shows settled before this stamp existed have none, so older honest saves still load. An older Promoter save edited to General Manager cannot be detected, because nothing in it shows the original mode.
- In GM, title holders, prestige, defence counts and status cannot be edited directly. A new championship starts vacant. Use a title match to crown someone. Promoters can still set outcomes. The existing paid prestige campaign and physical belt upgrades remain available.
- GM matches use permanent wrestler IDs where available. Changing capitalisation or reversing the entrants does not give another roll. A draw or no contest cannot give someone the win.
- The contender list explains unavailable wrestlers. A title defence must include the holder, and each championship and feud ending can be booked once per show. A finished feud stays off the next house card.
- The house card substitutes eligible wrestlers when someone leaves or cannot compete. With two or three available wrestlers it prioritises the main event. With fewer than two it leaves a blank card and explains what is needed.
- Production changes only when applied. The booking board and dashboard share an estimate including production, overtime, booked sponsors and TV. A PPV quote uses the special venue and expected competition. Owner penalties can deepen an overdraft.
- Scouting sorts the full directory against one snapshot of the rival promotions. Signing still checks the current employer and price.

## Reproduce the checks

Follow the setup in the [README](../README.md). Run `npm test` and, with the local server running on port 3000, `npm run test:browser`. The latter runs the existing playthrough and [the career integrity checks](../tests/browser/integrity.cjs). The tests use temporary browser profiles and fictional careers.

The following commands repeat the default-card endurance runs on Linux with Chromium installed at the indicated location.

```bash
export CHROMIUM_PATH=/usr/bin/chromium
export RINGMASTER_URL=http://127.0.0.1:3000/ui/
MODE=booker node tools/balance_run.cjs 32 default
MODE=gm node tools/balance_run.cjs 32 default
```

| Check | Observed in the development build |
| --- | --- |
| Browser simulation | 86 tests passed |
| Chromium playthrough and integrity scenarios | Passed, including an older save, a failed final storage write, simultaneous requests to advance, vacant championship, short roster and a simulated gamepad |
| Default-card Promoter and GM runs | Both reached 32 completed shows with zero page errors. The runner renews contracts and takes TV deals when available |
| Scouting after 24 rival weeks | One world read each for sorting the 1,000 entries by record or rating |
| Python and wrestler samples | 46 tests and both sample validations passed |
| Screenshot comparison | Nine views differed from the checked-in images on this host. Eight already differed on the base revision. The finance page now wraps the extra champion release warnings. Baselines left unchanged |

## Remaining work

- The mode check stops a save with only its mode changed. It is not tamper-proof: someone who edits every record, or the browser's own storage, can still change the mode. A save file on the player's machine cannot be fully protected without a server.
- The rollback covers caught storage errors. Browser shutdown during a write can interrupt it. Web Locks coordinate participating operations in supporting browsers. Other editors rely on revision checks, which do not serialise simultaneous writes. Use Export save for backups.
- The import checks cover key game sections. A full versioned schema with migrations for every nested record is still needed. Historical custom wrestlers without an ID fall back to a normalised name.
- Advance Week still commits the result. A GM can leave a preview and change the card before committing. A future change should lock the GM card when the player starts the broadcast, with a recoverable in-progress show.
- Full tag-team title ownership, division eligibility, and reconciliation of between-show spending with season totals remain open. A holder missing from an old save cannot defend that belt.
- PC and TV layouts were exercised in Chromium. Hardware controller, Steam build and console certification checks remain outstanding.

### Career identity and long archives

A new career retains its founding promotion name as the territory seed. Changing the display name, colours or branding never reassigns the rival rosters, changes their saved results, or rerolls already-determined future rival dates. Version 1 saves without a seed use their current brand until import or the next rebrand, when the existing seed is retained. Previously changed historical rival assignments cannot be reconstructed from an old save that did not record its founding name.

The replay archive remains limited to the 100 most recent completed shows. Once that archive is full, the most recent completed week identifies the lifetime show count (one show is settled per week). The standings and career totals no longer stop counting at 100; archive score statistics and playback still use available reports only. Short older archives with missing reports cannot establish a larger total.

Regression check: `npm test`, then serve the repository and run `CHROMIUM_PATH=/path/to/chromium node tests/browser/territory-career.cjs`. The browser fixture settles one real show in each mode, performs a normal rebrand via its menu, exports/imports and verifies unchanged world/calendar; a synthetic long archive checks the distinction between lifetime and available replay totals.
