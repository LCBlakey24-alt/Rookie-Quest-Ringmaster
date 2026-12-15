#!/usr/bin/env node
/*
  Browser acceptance check: a settled show can never be settled again.

  Serves the repository on a throwaway local port, plays disposable fictional
  careers in headless Chromium and asserts that reopened reports, direct
  report URLs, stale tabs, repeated clicks and pre-guard saves cannot move the
  week, cash or show history.

  Run from the repository root:  node tests/browser/report_replay_check.js
  Requires the `playwright` package and a Chromium it can launch.
*/
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const PROFILE = { brand_name: 'Test Harbour Wrestling', show_name: 'Harbour Lights', country: 'US', starting_cash: 500000 };

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const snapshot = (page) => page.evaluate(() => {
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  return {
    week: Number(localStorage.getItem('ringmaster_week') || 1),
    cash: read('ringmaster_campaign_state', {}).cash ?? null,
    shows: read('ringmaster_show_history', []).length,
    roster: localStorage.getItem('ringmaster_roster_state'),
    titles: localStorage.getItem('ringmaster_titles'),
    stories: localStorage.getItem('ringmaster_storylines')
  };
});

async function newCareer(browser, base, seed = {}) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${base}/ui/show_history.html`);
  await page.evaluate(([profile, extra]) => {
    localStorage.clear();
    localStorage.setItem('ringmaster_brand_profile', JSON.stringify(profile));
    Object.entries(extra).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
  }, [PROFILE, seed]);
  return { context, page };
}

async function runShowToReport(page, base) {
  await page.goto(`${base}/ui/booking_board_v2.html`);
  await page.click('#runShow');
  await page.waitForURL('**/post_show_report_v2.html');
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const done = [];
  const check = async (name, fn) => { await fn(); done.push(name); console.log(`ok - ${name}`); };
  try {
    await check('a booked show settles once and the reopened last report is read-only', async () => {
      const { context, page } = await newCareer(browser, base);
      await runShowToReport(page, base);
      await page.click('#advanceWeek');
      await page.waitForURL('**/campaign_dashboard.html');
      const settled = await snapshot(page);
      assert.strictEqual(settled.week, 2);
      assert.strictEqual(settled.shows, 1);

      await page.click('#openLastReport');
      await page.waitForURL('**/show_history.html*');
      assert.strictEqual(await page.locator('#advanceWeek').count(), 0, 'archive must not offer Advance Week');
      assert.deepStrictEqual(await snapshot(page), settled);

      for (const legacy of ['post_show_report.html', 'post_show_report_v2.html']) {
        await page.goto(`${base}/ui/${legacy}`);
        await page.waitForURL('**/show_history.html*');
        assert.deepStrictEqual(await snapshot(page), settled, `${legacy} changed a settled career`);
      }

      await page.goBack(); // history entry of the settled report, if the browser kept one
      await page.waitForLoadState();
      if (await page.locator('#advanceWeek').count()) {
        page.once('dialog', (d) => d.accept());
        await page.evaluate(() => document.getElementById('advanceWeek')?.click());
        await page.waitForTimeout(300);
      }
      await page.goto(`${base}/ui/show_history.html`);
      assert.deepStrictEqual(await snapshot(page), settled, 'back navigation re-settled the show');
      await context.close();
    });

    await check('a stale second tab and a repeated click cannot settle the same show', async () => {
      const { context, page: tabA } = await newCareer(browser, base);
      await runShowToReport(tabA, base);
      const tabB = await context.newPage();
      await tabB.goto(`${base}/ui/post_show_report_v2.html`);
      await tabB.waitForSelector('#advanceWeek');

      await tabA.evaluate(() => { const b = document.getElementById('advanceWeek'); b.click(); b.click(); });
      await tabA.waitForURL('**/campaign_dashboard.html');
      const settled = await snapshot(tabA);
      assert.strictEqual(settled.week, 2);
      assert.strictEqual(settled.shows, 1);

      tabB.once('dialog', (d) => d.accept());
      await tabB.click('#advanceWeek');
      await tabB.waitForURL('**/show_history.html*');
      assert.deepStrictEqual(await snapshot(tabB), settled, 'stale tab settled the show again');
      await context.close();
    });

    await check('re-running an edited card invalidates the older report tab', async () => {
      const { context, page: tabA } = await newCareer(browser, base);
      await runShowToReport(tabA, base);
      const tabB = await context.newPage();
      await runShowToReport(tabB, base);
      const before = await snapshot(tabB);
      tabA.once('dialog', (d) => d.accept());
      await tabA.click('#advanceWeek');
      await tabA.waitForURL('**/show_history.html*');
      assert.deepStrictEqual(await snapshot(tabA), before, 'superseded report settled');
      await tabB.click('#advanceWeek');
      await tabB.waitForURL('**/campaign_dashboard.html');
      assert.strictEqual((await snapshot(tabB)).week, 2);
      await context.close();
    });

    await check('a save from before the guard opens its old report read-only, then plays on', async () => {
      const oldSave = {
        ringmaster_week: '2',
        ringmaster_campaign_state: { week: 2, popularity: 69, fanTrust: 70, morale: 73, storyClarity: 66, cash: 504000 },
        ringmaster_booking_card: [{ name: 'Opener', type: 'Match', matchType: 'Singles', participants: 'Raven Blade vs. J. Strike', mins: 10, winner: 'Raven Blade', finish: 'Clean Pin' }],
        ringmaster_last_show_report: { week: 1, overall: 70, wrestler: 70, announcer: 60, commentary: 60 },
        ringmaster_show_history: [{ id: 'week-1-1', week: 1, showName: 'Harbour Lights', overall: 70, fallout: { cash: 4000, notes: [] } }]
      };
      const { context, page } = await newCareer(browser, base, oldSave);
      await page.goto(`${base}/ui/campaign_dashboard.html`);
      const before = await snapshot(page);
      await page.click('#openLastReport');
      await page.waitForURL('**/show_history.html*');
      await page.goto(`${base}/ui/post_show_report.html`);
      await page.waitForURL('**/show_history.html*');
      assert.deepStrictEqual(await snapshot(page), before);

      await runShowToReport(page, base);
      await page.click('#advanceWeek');
      await page.waitForURL('**/campaign_dashboard.html');
      const after = await snapshot(page);
      assert.strictEqual(after.week, 3);
      assert.strictEqual(after.shows, 2);
      await context.close();
    });

    await check('the legacy booking board also opens exactly one settleable show', async () => {
      const { context, page } = await newCareer(browser, base);
      await page.goto(`${base}/ui/booking_board.html`);
      await page.click('#runShow');
      await page.waitForURL('**/post_show_report_v2.html');
      await page.click('#advanceWeek');
      await page.waitForURL('**/campaign_dashboard.html');
      const settled = await snapshot(page);
      assert.strictEqual(settled.week, 2);
      await page.goto(`${base}/ui/post_show_report_v2.html`);
      await page.waitForURL('**/show_history.html*');
      assert.ok(await page.locator('#readOnlyNotice').isVisible());
      assert.deepStrictEqual(await snapshot(page), settled);
      await context.close();
    });

    console.log(`\n${done.length} browser checks passed.`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => { console.error(error); process.exit(1); });
