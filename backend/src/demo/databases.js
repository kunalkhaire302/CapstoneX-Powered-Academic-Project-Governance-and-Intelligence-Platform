'use strict';
const { Client } = require('pg');
const { randomBytes } = require('crypto');
const db = {
  host: process.env.DEMO_DB_HOST,
  port: Number(process.env.DEMO_DB_PORT || 5432),
  user: 'cx_demo_owner',
  password: process.env.DEMO_DB_PASSWORD,
};
const control = new Client({ ...db, database: 'demo_control' });
function name(id) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id))
    throw new Error('Invalid lease identifier');
  return 'demo_' + id.replace(/-/g, '');
}
async function start() {
  if (!db.host || !db.password || process.env.DATABASE_URL || process.env.CAPSTONEX_DEMO_HOST !== '1')
    throw new Error('Dedicated demo cluster required');
  await control.connect();
  const { rows } = await control.query(
    "SELECT pg_try_advisory_lock(61209020) AS acquired, to_regclass('public.demo_leases') AS registry"
  );
  if (!rows[0].acquired || !rows[0].registry)
    throw new Error('Demo host is already running or registry missing');
  control.on('error', () => process.exit(1));
  // Workers terminate with this process. Its exclusive successor reaps any abandoned databases.
  for (const row of (await control.query('SELECT id FROM demo_leases')).rows) await retire(row.id);
}
async function allocate(id, expiry, version) {
  const database = name(id);
  const password = randomBytes(32).toString('hex');
  await control.query('INSERT INTO demo_leases(id,expires_at,dataset_version) VALUES($1,$2,$3)', [
    id,
    expiry,
    version,
  ]);
  await control.query(`CREATE ROLE ${database} LOGIN PASSWORD '${password}' CONNECTION LIMIT 12`);
  await control.query(`CREATE DATABASE ${database} TEMPLATE demo_template_v1 ALLOW_CONNECTIONS false`);
  await control.query(`REVOKE ALL ON DATABASE ${database} FROM PUBLIC`);
  await control.query(`GRANT CONNECT ON DATABASE ${database} TO ${database}`);
  await control.query(`ALTER DATABASE ${database} ALLOW_CONNECTIONS true`);
  const client = new Client({ ...db, database });
  await client.connect();
  try {
    await client.query(`REVOKE CREATE ON SCHEMA public FROM PUBLIC;
      GRANT USAGE ON SCHEMA public TO ${database};
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${database};
      REVOKE ALL ON "SequelizeMeta" FROM ${database};
      GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO ${database}`);
  } finally {
    await client.end();
  }
  return {
    DB_NAME: database,
    DB_USER: database,
    DB_PASS: password,
    DB_HOST: db.host,
    DB_PORT: String(db.port),
    DB_SSL_MODE: 'disable',
  };
}
async function retire(id) {
  const database = name(id);
  const lease = await control.query('SELECT id FROM demo_leases WHERE id=$1', [id]);
  if (!lease.rowCount) return;
  await control.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
  await control.query(`DROP ROLE IF EXISTS ${database}`);
  await control.query('DELETE FROM demo_leases WHERE id=$1', [id]);
}
module.exports = { start, allocate, retire };
