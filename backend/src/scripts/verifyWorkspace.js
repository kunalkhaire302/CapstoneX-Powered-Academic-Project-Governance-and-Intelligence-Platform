'use strict';

// Run against a disposable, migrated database and a production frontend build.
// Build with NEXT_PUBLIC_API_URL=http://localhost:55039/api before running.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');

async function main() {
  if (process.env.NODE_ENV !== 'test' || !process.env.DB_NAME?.startsWith('gate_') ||
      process.env.DATABASE_URL || process.env.DB_HOST !== 'localhost') throw new Error('A local gate_ test database is required.');
  const frontend = 'http://localhost:31039';
  const api = 'http://localhost:55039/api';
  process.env.FRONTEND_URL = frontend;
  const { User, Group, GroupMember, Institution, sequelize } = require('../models');
  const backendApp = require('../app');
  const frontendRoot = path.resolve(__dirname, '../../../frontend');
  const next = require(require.resolve('next', { paths: [frontendRoot] }))({ dev: false, dir: frontendRoot });
  const servers = [];
  let browser;
  async function listen(handler, port) {
    const server = http.createServer(handler);
    await new Promise((resolve, reject) => server.once('error', reject).listen(port,'localhost',resolve));
    servers.push(server);
  }
  try {
    await next.prepare();
    await listen(backendApp,55039);
    await listen(next.getRequestHandler(),31039);
    const tag = randomUUID();
    const institution = await Institution.create({ name: `Browser test ${tag}` });
    const password = randomUUID();
    const password_hash = await require('bcryptjs').hash(password,10);
    const users = {};
    for (const role of ['student','mentor','admin']) users[role] = await User.create({
      name: `Gate ${role}`, role, institution_id: institution.id, email: `${role}-${tag}@example.org`, password_hash,
    });
    const group = await Group.create({ name: `Group ${tag}`, mentor_id: users.mentor.id, institution_id: institution.id });
    await GroupMember.create({ group_id: group.id, student_id: users.student.id, role_in_group: 'leader', status: 'accepted' });
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    const sessions = {};
    for (const [role, user] of Object.entries(users)) {
      const context = await browser.newContext({ viewport: { width: role === 'student' ? 390 : 1280, height: 900 } });
      const page = await context.newPage();
      await page.goto(frontend + '/login');
      await page.locator('#login-email').fill(user.email);
      await page.locator('#login-email').press('Tab');
      assert(await page.getByRole('link',{ name: 'Forgot password?' }).evaluate(el => el === document.activeElement));
      await page.keyboard.press('Tab');
      assert(await page.locator('#login-password').evaluate(el => el === document.activeElement));
      await page.locator('#login-password').fill(password);
      const signedIn = page.waitForResponse(r => r.url() === api + '/auth/login');
      await page.locator('#login-password').press('Enter');
      assert.equal((await signedIn).status(),200);
      await page.waitForURL(frontend + '/' + role);
      const route = { student: '/student/groups', mentor: '/mentor/reports', admin: '/admin/users' }[role];
      await page.goto(frontend + route);
      if (role === 'student') {
        await page.getByText(group.name,{ exact: true }).first().waitFor();
        await page.goto(frontend + '/student/workspace');
        await page.getByRole('heading',{ name: group.name,exact:true }).waitFor();
        assert.equal(await page.getByRole('button',{name:'Publish result'}).count(),0);
      }
      if (role === 'admin') {
        await page.getByText(users.mentor.email,{ exact: true }).first().waitFor();
        await page.goto(frontend + '/admin/academics');
        await page.getByLabel('Unit name').fill('North campus');
        await page.getByRole('button',{name:'Add unit',exact:true}).click();
        await page.getByRole('cell',{name:'North campus',exact:true}).waitFor();
        await page.getByLabel('Rubric name').fill('Final review');
        await page.getByLabel('Criterion 1').fill('Evidence');
        await page.getByLabel('Maximum points').fill('10');
        await page.getByRole('button',{name:'Save rubric version'}).click();
        await page.getByText('Rubric version saved.',{exact:true}).waitFor();
      }
      if (role === 'mentor') {
        for (const [name, magic] of [['Download Excel export','PK'],['Download PDF report','%PDF']]) {
          const event = page.waitForEvent('download');
          await page.getByRole('button',{ name }).click();
          const download = await event;
          const bytes = await fs.readFile(await download.path());
          assert.equal(bytes.subarray(0,magic.length).toString(),magic);
        }
      }
      if (role === 'mentor') {
        await page.goto(frontend+'/mentor/schedule');
        await page.getByLabel('Meeting title').fill('Proposal discussion');
        const start=new Date(Date.now()+86400000);
        const local=new Date(start.getTime()-start.getTimezoneOffset()*60000).toISOString().slice(0,16);
        await page.getByLabel(/Start time/).fill(local);
        await page.getByRole('button',{name:'Schedule meeting',exact:true}).click();
        await page.getByRole('heading',{name:'Proposal discussion',exact:true}).waitFor();
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), role + ' layout overflows');
      sessions[role] = await page.evaluate(() => sessionStorage.getItem('capstonex_access_token'));
      assert(sessions[role]);
      console.log('Browser passed:',role,route);
      await context.close();
    }
    const paths = {
      student: ['/groups','/topics','/logbooks','/notifications'],
      mentor: ['/groups','/evaluations','/logbooks','/export/groups/excel'],
      admin: ['/users','/analytics/system','/audit-logs','/groups'],
    };
    const timings = [];
    const statuses = {};
    const started = performance.now();
    await Promise.all(Array.from({ length: 9 }, async (_, lane) => {
      const role = ['student','mentor','admin'][lane % 3];
      for (let i = 0; i < 12; i++) {
        const start = performance.now();
        const response = await fetch(api + paths[role][i % 4], { headers: { Authorization: 'Bearer ' + sessions[role] } });
        await response.arrayBuffer();
        statuses[response.status] = (statuses[response.status] || 0) + 1;
        timings.push(performance.now()-start);
      }
    }));
    const seconds = (performance.now()-started)/1000;
    timings.sort((a,b) => a-b);
    const percentile = p => +timings[Math.ceil(p*timings.length)-1].toFixed(1);
    console.log(JSON.stringify({ requests: timings.length, concurrency: 9, sessions: 3, statuses,
      seconds: +seconds.toFixed(2), requestsPerSecond: +(timings.length/seconds).toFixed(1),
      p50ms: percentile(.50), p95ms: percentile(.95), p99ms: percentile(.99) }));
    assert.equal(statuses[200],timings.length);
  } finally {
    if (browser) await browser.close();
    for (const server of servers) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    await next.close();
    await sequelize.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
