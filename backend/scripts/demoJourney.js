'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const origin = process.env.DEMO_TEST_WEB || 'http://localhost:3096';
if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
  throw new Error('Use a local demo host.');
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(40000);
  const button = (name) => page.getByRole('button', { name });
  async function as(label) {
    const select = page.getByLabel('Switch demo identity');
    const option = select.locator('option').filter({ hasText: label });
    await select.selectOption(await option.getAttribute('value'));
    const role =
      label === 'Administrator' ? 'admin' : label === 'Assigned mentor' ? 'mentor' : 'student';
    await page.waitForURL('**/' + role);
    await select.waitFor();
  }
  async function result(pattern, action) {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          pattern.test(r.url()) && r.request().method() !== 'GET' && r.request().method() !== 'OPTIONS'
      ),
      action(),
    ]);
    if (!response.ok()) throw new Error(response.status() + ' ' + (await response.text()));
    return response.json();
  }
  try {
    await page.goto(origin + '/demo');
    const [entry] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/demo/start') && r.request().method() === 'POST'),
      button('Open administration').click(),
    ]);
    assert.equal(entry.status(), 201);
    await page.getByLabel('Switch demo identity').waitFor();
    async function analytics() {
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            new URL(r.url()).pathname.endsWith('/analytics/system') && r.request().method() === 'GET'
        ),
        page.goto(origin + '/admin/analytics'),
      ]);
      assert.ok(response.ok());
      return (await response.json()).overview;
    }
    const baseline = await analytics();
    await page.goto(origin + '/admin/teams');
    await button(/Inspect Eligible Roster|Student Roster/)
      .first()
      .click();
    await page
      .getByLabel('Filter by department')
      .selectOption({ label: 'Computer Science and Engineering' });
    await page.locator('tbody input[type=checkbox]').first().waitFor();
    for (const i of [129, 130, 131, 132]) {
      const row = page.getByRole('row').filter({ hasText: 'student.' + i + '@example.invalid' });
      await row.getByRole('checkbox').check();
    }
    await button(/Use Cohort in Workspace/).click();
    await result(/\/ai\/teams\/drafts$/, () => button('Generate Draft Teams').click());
    await button('Confirm & Finalize Teams').click();
    const finalized = await result(/\/finalize$/, () => button('Confirm & Create Groups').click());
    const group = finalized.groups[0];
    assert.ok(group.id);
    await as('Unassigned student');
    await page.goto(origin + '/student/topics');
    await page.getByPlaceholder('Enter project title').first().fill('Studio water use survey');
    await page
      .locator('textarea')
      .first()
      .fill(
        'Measure water use at four refill stations and compare student waiting time with the available opening hours.'
      );
    await page.getByPlaceholder('e.g., AI/ML, Web, IoT').first().fill('Sustainability');
    await page.getByPlaceholder('e.g., Python, React').first().fill('Python, React');
    await result(/\/topics$/, () => button('Submit Topics').click());
    await as('Administrator');
    await page.goto(origin + '/admin/academics');
    const mentorOption = page
      .getByLabel('Switch demo identity')
      .locator('option')
      .filter({ hasText: 'Assigned mentor' });
    const assignForm = page.locator('form').filter({ has: button('Assign mentor') });
    await assignForm.locator('select[name=group]').selectOption(group.id);
    await assignForm
      .locator('select[name=mentor_id]')
      .selectOption(await mentorOption.getAttribute('value'));
    await result(/\/allocate-mentor$/, () => button('Assign mentor').click());
    await as('Assigned mentor');
    await page.goto(origin + '/mentor/review-inbox');
    const article = page.getByRole('heading', { name: 'Studio water use survey' }).locator('..');
    await article.locator('select').selectOption('approve');
    await result(/\/approve$/, () => article.getByRole('button', { name: 'Record decision' }).click());
    await as('Unassigned student');
    await page.goto(origin + '/student/workspace');
    await page.getByText('Studio water use survey', { exact: true }).waitFor();
    await page.getByText('approved', { exact: true }).waitFor();
    await page.goto(origin + '/student/logbook');
    await button('+ New Entry').click();
    const form = page.locator('form').filter({ has: button('Save draft') });
    await form.locator('input[type=number]').fill('12');
    await form.locator('input[type=text]').fill('Refill station field notes');
    await form
      .locator('textarea')
      .fill('Compared two lunchtime queues and mapped the difference in opening hours.');
    await result(/\/logbooks$/, () => form.getByRole('button', { name: 'Save draft' }).click());
    await result(/\/submit$/, () => button('Submit for review').click());
    await as('Assigned mentor');
    await page.goto(origin + '/mentor/logbook-review?group_id=' + group.id);
    await button('Review', { exact: true }).first().click();
    await page.locator('textarea').fill('Repeat the survey on a second weekday.');
    await result(/\/feedback$/, () => button('Save review').click());
    await page.goto(origin + '/mentor/ai-team');
    await page.locator('#agent-group-select').selectOption(group.id);
    await page.getByRole('button', { name: 'Workflows', exact: true }).click();
    await button(/Check project progress/).click();
    const launched = await result(/\/agent-team\/runs$/, () => button('Run Analysis').click());
    assert.equal(launched.data.group_id, group.id);
    await page
      .getByText(/Evidence coverage:/)
      .first()
      .waitFor({ timeout: 65000 });
    await as('Unassigned student');
    await page.goto(origin + '/student/logbook');
    await page.getByText('Repeat the survey on a second weekday.', { exact: false }).waitFor();
    await as('Administrator');
    const updated = await analytics();
    for (const metric of ['totalGroups', 'topicsSubmitted', 'totalLogbooks']) {
      assert.equal(updated[metric], baseline[metric] + 1, metric);
    }
    const [audit] = await Promise.all([
      page.waitForResponse(
        (r) => new URL(r.url()).pathname.endsWith('/audit-logs') && r.request().method() === 'GET'
      ),
      page.goto(origin + '/admin/audit'),
    ]);
    assert.ok((await audit.text()).includes('group.mentor_allocated'));
    await page.getByLabel('Switch demo identity').waitFor();
    page.once('dialog', (d) => d.accept());
    await button('Reset demo').click();
    await page.waitForURL('**/admin');
    assert.equal((await analytics()).totalGroups, baseline.totalGroups);
    await button('Exit demo').click();
    await page.waitForURL('**/demo');
    console.log(
      'Chromium passed team selection, draft generation, finalization, student submission, mentor allocation, proposal decision, feedback, evidence-linked analysis, analytics, audit and reset.'
    );
  } catch (error) {
    console.error(
      'Journey stopped at',
      page.url(),
      await page
        .getByRole('alert')
        .allTextContents()
        .catch(() => [])
    );
    throw error;
  } finally {
    const exit = page.getByRole('button', { name: 'Exit demo', exact: true });
    if (await exit.isVisible().catch(() => false)) {
      await exit.click().catch(() => {});
      await page.waitForURL('**/demo', { timeout: 5000 }).catch(() => {});
    }
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
