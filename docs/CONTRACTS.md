# Contract talks

Both Promoter and General Manager can use **Roster → Compare deals**. Select an offer to see the cash left after signing, the new weekly payroll, the final paid week and the total cost for that wrestler. **Close** or Escape cancels without spending anything. **Renew** on the roster still offers the standard extension with a confirmation prompt.

| Offer | Weeks added | Paid at signing | Weekly wage |
| --- | ---: | ---: | ---: |
| Short term | 6 | Half a week of standard pay | Standard plus 12–18% |
| Standard | 12 | Two weeks of standard pay | Existing renewal rate |
| Long term | 24 | 2.5–3.5 weeks of standard pay | Existing renewal rate |

The standard rate meets the current wage demand and preserves the existing wage floor. With ambition at least 15 points above loyalty, the wrestler prefers flexibility. A short deal takes a 12% raise and a long one costs 3.5 weeks of pay up front. When loyalty leads by at least 15, those figures are 18% and 2.5 weeks. In between, they are 15% and three weeks. Short-term wages and alternative bonuses round up to whole dollars.

The bonus comes out of cash immediately. The new wage applies to every remaining week, including weeks on the previous deal. At each show settlement the game pays payroll and ticks down the contract once. The comparison assumes the wrestler stays through the final paid week at the agreed wage. A later release, wage cut or extension can change the total. Only the signing bonus must be affordable today.

## Reproduce the checks

1. Open a disposable career with $150,000 in a fresh browser profile. Find Raven Blade on the roster. Eight weeks remain at $1,500 a week. Select the six-week offer and close it. The cash balance, payroll and contract stay unchanged.
2. Reopen and sign. Expect $149,250 in cash and $11,230 weekly payroll. The deal now has 14 weeks at $1,680, costing $24,270 with the bonus. That adds $12,270 to the old commitment. Reload. A second roster renewal for Raven is unavailable this week.
3. Use **Renew** for Kayla Stone and confirm the standard 12-week extension. Her weekly wage stays at $1,400. The bonus costs $2,800. In Booking check payroll, run the show and advance. The ledger charges $11,230 and Raven has 13 weeks left. Repeat in the other mode.
4. Run `node --test tests/browser/contracts.test.cjs` for cost calculations, expired contracts, personality differences, refusal, insufficient cash, duplicate submissions, stale tabs, live GM locks, save import and a failed write followed by a retry.

## Scope

These are fixed offers in the browser prototype. Each wrestler can accept one extension per week across the roster and the locker room. Morale below 40 blocks renewal, as before. A roster renewal records the latest term, date and bonus on the contract. Older saves work without this record. A meeting can still satisfy a wage demand and raise morale. A roster offer changes pay and term only. There is no agent conversation, delayed counteroffer, exclusive rights negotiation or guaranteed appearance clause.
