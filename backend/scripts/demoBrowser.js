'use strict';
const { chromium } = require('playwright');
const { mkdirSync, readdirSync } = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const origin = process.env.DEMO_TEST_WEB || 'http://localhost:3096';
if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
  throw new Error('Use a local disposable demo.');
const output = path.resolve(__dirname, '../../docs/demo');
const results = [];
async function main() {
  mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 980 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() >= 500)
      errors.push(r.status() + ' ' + new URL(r.url()).pathname);
  });
  try {
    await page.goto(origin + '/demo');
    await page.getByRole('heading', { name: 'Choose your workspace' }).waitFor();
    await page.screenshot({ path: path.join(output, 'desktop-entry.png') });
    await page.getByRole('button', { name: 'Open administration' }).click();
    await page.getByLabel('Switch demo identity').waitFor();
    for (const role of ['admin', 'mentor', 'student']) {
      if (role !== 'admin') {
        const choice = page.getByLabel('Switch demo identity');
        const opt = choice
          .locator('option')
          .filter({ hasText: role === 'mentor' ? 'Assigned mentor' : 'Active project student' });
        await choice.selectOption(await opt.getAttribute('value'));
        await page.waitForURL('**/' + role);
      }
      const base = path.resolve(__dirname, '../../frontend/app/(dashboard)', role);
      const dirs = readdirSync(base, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);
      for (const route of ['', ...dirs]) {
        const url = '/' + role + (route ? '/' + route : '');
        const t = Date.now();
        errors.length = 0;
        await page.goto(origin + url, { waitUntil: 'domcontentloaded' });
        await page.getByLabel('Switch demo identity').waitFor();
        await page.locator('#main-content').waitFor();
        await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
        const body = await page.locator('#main-content').innerText();
        assert.ok(body.trim().length > 20, url + ' empty');
        assert.ok(!body.includes('Application error'), url);
        if (route === 'analytics' && role === 'admin')
          await page.screenshot({ path: path.join(output, 'desktop-analytics.png') });
        if (role === 'admin' && route === 'users') {
          await page.getByRole('button', { name: /Next →/ }).click();
          await page.getByRole('button', { name: /← Prev/ }).click();
          await page.getByRole('button', { name: 'student', exact: true }).click();
          await page.locator('#search-users').fill('student.129@example.invalid');
          await page.getByText('student.129@example.invalid', { exact: true }).first().waitFor();
          await page.locator('#search-users').fill('thisstudentdoesnotexist');
          await page.getByText('No users found', { exact: true }).waitFor();
        }
        results.push({ url, ms: Date.now() - t, errors: [...errors] });
        console.log(url, errors.length ? errors.join(', ') : 'loaded');
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + '/student/workspace');
    await page.getByText('Milestones and project documents').waitFor();
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      'mobile overflow'
    );
    await page.getByRole('status', { name: /Opening/ }).waitFor({ state: 'hidden' });
    await page.screenshot({ path: path.join(output, 'mobile-workspace.png') });
    await page.goto(origin + '/student/logbook');
    await page.getByRole('button', { name: '+ New Entry' }).click();
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save draft' }) });
    await form.locator('input[type=number]').fill('10');
    await form.locator('input[type=text]').fill('Pilot route observations');
    await form
      .locator('textarea')
      .fill('The team recorded walking times at the two busiest campus entrances.');
    await form.getByRole('button', { name: 'Save draft' }).click();
    await page.getByRole('button', { name: 'Submit for review' }).first().click();
    await page.getByRole('button', { name: 'Submit for review' }).waitFor({ state: 'hidden' });
    const picker = page.getByLabel('Switch demo identity');
    await picker.selectOption(
      await picker.locator('option').filter({ hasText: 'Assigned mentor' }).getAttribute('value')
    );
    await page.waitForURL('**/mentor');
    await page.goto(origin + '/mentor/logbook-review');
    await page.getByRole('heading', { name: 'Pilot route observations' }).waitFor();
    await page.getByRole('button', { name: 'Review', exact: true }).first().click();
    await page.locator('textarea').fill('Use the same timing method for the next campus survey.');
    await page.getByRole('button', { name: 'Save review' }).click();
    await page
      .getByText('Use the same timing method for the next campus survey.', { exact: false })
      .first()
      .waitFor();
    await picker.selectOption(
      await picker.locator('option').filter({ hasText: 'Active project student' }).getAttribute('value')
    );
    await page.waitForURL('**/student');
    await page.goto(origin + '/student/logbook');
    await page
      .getByText('Use the same timing method for the next campus survey.', { exact: false })
      .first()
      .waitFor();
    await page.getByRole('button', { name: 'Reset demo', exact: true }).waitFor();
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Reset demo', exact: true }).click();
    await page.waitForURL('**/student');
    await page.getByLabel('Switch demo identity').waitFor();
    await page.getByRole('button', { name: 'Exit demo', exact: true }).click();
    await page.waitForURL('**/demo');
    console.log('Verified routes:', results.length);
    const failures = results.filter((r) => r.errors.length > 0);
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
