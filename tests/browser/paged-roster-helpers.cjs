// Only exercise the public roster navigation; never bypass actual UI paging.
const assert = require("node:assert/strict");
async function start(page) {
  const previous = page.locator("#rosterPrev");
  if (!(await page.locator("#rosterPages").isVisible())) return;
  let visits = 0;
  while (!(await previous.isDisabled())) {
    assert.ok(++visits <= 1000, "roster previous navigation terminates");
    await previous.click();
  }
}
async function findRoster(page, selector) {
  await start(page);
  for (let i = 0; i < 1000; i++) {
    const target = page.locator(selector).first();
    if (await target.isVisible()) return target;
    const next = page.locator("#rosterNext");
    if (!(await next.isVisible()) || await next.isDisabled()) break;
    await next.click();
  }
  assert.fail("Roster record was not reachable via real pagination: " + selector);
}
async function countRoster(page, selector) {
  await start(page);
  let n = 0;
  const seen = new Set();
  for (let i = 0; i < 1000; i++) {
    const rows = await page.locator(selector).evaluateAll(els => els.map(el => el.closest("tr[data-talent]")?.dataset.talent));
    for (const id of rows) {
      assert.ok(id && !seen.has(id), "each matching wrestler appears once across pages");
      seen.add(id); n++;
    }
    const next = page.locator("#rosterNext");
    if (!(await next.isVisible()) || await next.isDisabled()) return n;
    await next.click();
  }
  assert.fail("Roster pagination did not terminate");
}
module.exports = { findRoster, countRoster };
