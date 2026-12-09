'use strict';
// Runs only from localDemo.js with an isolated test cluster and one-minute leases.
const assert = require('node:assert/strict');
const { randomBytes } = require('crypto');
const { Client } = require('pg');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function lifecycle(base, db) {
  const client = new Client({ ...db, database: 'demo_control' });
  await client.connect();
  async function call(url, body, token, expected) {
    const r = await fetch(base + url, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    assert.equal(r.status, expected, `${url} ${text.slice(0, 120)}`);
    return text ? JSON.parse(text) : null;
  }
  const key = randomBytes(32).toString('hex');
  try {
    for (let n = 0; n < 60; n++) {
      try {
        if ((await fetch(base + '/health')).ok) break;
      } catch {}
      await sleep(500);
    }
    const [a, duplicate] = await Promise.all(
      [1, 2].map(() => call('/demo/start', { key, role: 'student' }, null, 201))
    );
    assert.equal(a.accessToken, duplicate.accessToken);
    const leases = await client.query('SELECT id FROM demo_leases');
    assert.equal(leases.rowCount, 1);
    const tables = await client.query(
      "SELECT datname FROM pg_database WHERE datname ~ '^demo_[0-9a-f]{32}$'"
    );
    assert.equal(tables.rowCount, 1);
    const g = (await call('/groups', null, a.accessToken, 200)).data[0];
    await call('/demo/start', { key: randomBytes(32).toString('hex'), role: 'admin' }, null, 503);
    for (let i = 0; i < 12; i++)
      await call(
        '/agent-team/assistant/chat',
        { group_id: g.id, message: 'Summarize the recorded project progress.' },
        a.accessToken,
        200
      );
    await call(
      '/agent-team/assistant/chat',
      { group_id: g.id, message: 'Review this project again.' },
      a.accessToken,
      429
    );
    const reset = await call('/demo/reset', {}, a.accessToken, 200);
    await call('/auth/profile', null, a.accessToken, 401);
    const fresh = (await call('/groups', null, reset.accessToken, 200)).data[0];
    assert.notEqual(g.id, fresh.id);
    await call(
      '/agent-team/assistant/chat',
      { group_id: fresh.id, message: 'Summarize the new workspace.' },
      reset.accessToken,
      429
    );
    await sleep(Math.max(0, Date.parse(reset.expiresAt) - Date.now() + 100));
    await call('/auth/profile', null, reset.accessToken, 401);
    for (let i = 0; i < 25; i++) {
      if (!(await client.query('SELECT id FROM demo_leases')).rowCount) break;
      await sleep(1000);
    }
    assert.equal((await client.query('SELECT id FROM demo_leases')).rowCount, 0);
    assert.equal(
      (await client.query("SELECT datname FROM pg_database WHERE datname ~ '^demo_[0-9a-f]{32}$'"))
        .rowCount,
      0
    );
    assert.equal(
      (await client.query("SELECT rolname FROM pg_roles WHERE rolname ~ '^demo_[0-9a-f]{32}$'"))
        .rowCount,
      0
    );
    console.log(
      'Passed: simultaneous entry, capacity, analysis quota across reset, expiry, database and credential cleanup.'
    );
  } finally {
    await client.end();
  }
}
module.exports = lifecycle;
