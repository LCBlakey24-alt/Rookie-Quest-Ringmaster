# Season cash reconciliation (browser prototype)

A night's ledger deliberately records the cash applied at settlement. It
does not include expenses already paid, such as a PPV booking deposit,
contract renewals, signing costs, independent equipment purchases or inbox
budget decisions. Summing the night ledgers was therefore not the same as
the promotion's actual season cash gain.

New careers capture a financial opening snapshot at creation, before any
first-page transactions. Each finale records both the closing bank and the
following season's opening bank. A last-night inbox budget adjustment is
settled before that snapshot, not carried into the next season by mistake.
No individual show debit, credit, or archived night ledger changes.

The Season Review now records:

- **Opening and closing bank**, and the difference (total bank change).
- **Night ledger total**: unchanged cash settled by shows in the observed interval.
- **Prepaid venue deposits**: actual deposits whose recorded confirmation
  weeks are in the interval; never subtracted again at show settlement.
- **New loan advances**: cumulatively tracked principal received between
  the opening and closing snapshots.
- **Other cash movements**: the remaining net cash difference after night
  ledgers, deposits and tracked loan proceeds; e.g. renewals, signings,
  purchases, advertising and owner budget decisions. This is a residual
  reconciliation, not an itemised accounting journal.
- **Season cash result**: total bank change minus new loan proceeds. This
  is the figure used for the season money grade and the GM's money target.

Repayment remains a cash outflow already recorded by the existing night
ledger. Borrowed funds cannot on their own satisfy the money objective.
This is a measure of cash performance, not accrual operating profit or
a balance-sheet valuation.

An already filed review and its owner verdict are immutable. A legacy
review predating this change is labelled *Show ledger total (legacy)*.
An active older season with a recorded opening bank but no cumulative
loan counter uses the observed raw bank change and explicitly labels
its incomplete loan history. If tracking begins part-way through an older
save, the observed week is recorded; earlier expenditures cannot be
reconstructed. If there is no opening bank at all, the known night ledger
less recorded deposits is labelled as a partial result, not total bank
growth. Subsequent full seasons use the new complete opening record.

Regression: `npm test` covers loan exclusion, pre-HQ deposits, purchases,
legacy saves and subsequent season openings. Serve the checkout and run
`node tests/browser/season-finances.cjs` with Playwright/Chromium to play a
full 12-week campaign in Promoter and GM modes, with three confirmed PPV
deposits, contract renewals, archive/reload checks and a final ignored
owner budget message. The browser test checks the actual filed review,
closing bank, unchanged nightly ledgers and GM objective.
