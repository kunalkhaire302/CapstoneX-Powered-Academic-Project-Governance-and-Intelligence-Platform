'use strict';
// Disposable local distribution for development and browser acceptance tests.
const { spawn, spawnSync } = require('child_process');
const {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  unlinkSync,
  realpathSync,
  rmSync,
  existsSync,
} = require('fs');
const os = require('os'),
  path = require('path');
const { randomBytes } = require('crypto');
const { Client } = require('pg');
const backend = path.resolve(__dirname, '..');
const runDir = mkdtempSync(path.join(os.tmpdir(), 'cx-academic-demo-'));
const data = path.join(runDir, 'postgres'),
  bin = process.env.PG_BIN || '';
const port = Number(process.env.DEMO_DB_PORT || 54977),
  api = Number(process.env.DEMO_API_PORT || 5096),
  web = Number(process.env.DEMO_WEB_PORT || 3096);
const password = randomBytes(32).toString('hex');
const children = [];
let started = false;
function pg(command, args) {
  const r = spawnSync(path.join(bin, command), args, { stdio: 'inherit', windowsHide: true });
  if (r.error || r.status !== 0) throw r.error || new Error(command + ' failed');
}
function child(executable, args, cwd, env) {
  const p = spawn(executable, args, { cwd, env, stdio: 'inherit', windowsHide: true });
  children.push(p);
  return p;
}
function stop() {
  for (const p of children) p.kill();
  if (started) {
    pg('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    started = false;
  }
  if (!existsSync(runDir)) return;
  const ownedPath = path.join(realpathSync(os.tmpdir()), path.basename(runDir));
  if (
    realpathSync(runDir) !== ownedPath ||
    !/^cx-academic-demo-[a-z0-9]{6}$/i.test(path.basename(runDir))
  ) {
    throw new Error('Unexpected temporary cluster path');
  }
  rmSync(ownedPath, { recursive: true, maxRetries: 5, retryDelay: 150 });
}
process.once('SIGINT', () => {
  stop();
  process.exit(0);
});
process.once('SIGTERM', () => {
  stop();
  process.exit(0);
});
async function main() {
  const pwfile = path.join(runDir, 'init.pw');
  writeFileSync(pwfile, password, { mode: 0o600 });
  try {
    pg('initdb', [
      '-D',
      data,
      '-U',
      'cx_demo_owner',
      '-A',
      'scram-sha-256',
      '--pwfile=' + pwfile,
      '--encoding=UTF8',
      '--locale=C',
    ]);
  } finally {
    unlinkSync(pwfile);
  }
  pg('pg_ctl', [
    '-D',
    data,
    '-l',
    path.join(runDir, 'postgres.log'),
    '-o',
    `-h 127.0.0.1 -p ${port}`,
    '-w',
    'start',
  ]);
  started = true;
  const config = { user: 'cx_demo_owner', password, host: '127.0.0.1', port };
  async function query(database, sql) {
    const c = new Client({ ...config, database });
    await c.connect();
    try {
      await c.query(sql);
    } finally {
      await c.end();
    }
  }
  await query('postgres', 'CREATE DATABASE demo_control');
  for (const sql of readFileSync(path.join(backend, '../ops/demo-init.sql'), 'utf8')
    .split(';')
    .filter((x) => x.trim()))
    await query('demo_control', sql);
  const safe = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot || '',
    TEMP: runDir,
    TMP: runDir,
    DB_SSL_MODE: 'disable',
    NODE_ENV: 'production',
  };
  const migrate = child(process.execPath, ['src/scripts/bootstrapDatabase.js'], backend, {
    ...safe,
    DATABASE_URL: '',
    DB_NAME: 'demo_template_v1',
    DB_HOST: config.host,
    DB_USER: config.user,
    DB_PASS: password,
    DB_PORT: String(port),
    CAPSTONEX_BOOTSTRAP_DEMO: 'false',
  });
  if ((await new Promise((r) => migrate.once('exit', r))) !== 0)
    throw new Error('Template migration failed');
  let aiSecret = process.env.DEMO_AI_INTERNAL_SECRET || '',
    aiUrl = process.env.DEMO_AI_SERVICE_URL || '';
  if (process.env.DEMO_AI_PYTHON) {
    const aiPort = Number(process.env.DEMO_AI_PORT || 8096);
    aiSecret = randomBytes(32).toString('hex');
    aiUrl = 'http://127.0.0.1:' + aiPort;
    const ai = child(
      process.env.DEMO_AI_PYTHON,
      ['-m', 'uvicorn', 'app.demo_api:app', '--host', '127.0.0.1', '--port', String(aiPort)],
      path.resolve(backend, '../ai-service'),
      {
        ...safe,
        PYTHONUTF8: '1',
        PYTHONPATH: process.env.PYTHONPATH || '',
        LLM_PROVIDER: 'fallback',
        EMBEDDING_PROVIDER: 'hashing',
        DEMO_AI_SIGNING_SECRET: aiSecret,
        DEMO_BUDGET_DB: path.join(runDir, 'budget.sqlite'),
        FAISS_INDEX_PATH: path.join(runDir, 'catalog'),
      }
    );
    let ready = false;
    for (let n = 0; n < 90 && ai.exitCode === null; n++) {
      try {
        const response = await fetch(aiUrl + '/api/ai/health');
        ready = (await response.json()).service === 'capstonex-demo-ai';
      } catch {}
      if (ready) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    if (!ready) throw new Error('Private AI service did not become ready');
  }
  const checks = process.env.DEMO_CHECKS === '1';
  const gateway = child(process.execPath, ['src/demo/gateway.js'], backend, {
    ...safe,
    CAPSTONEX_DEMO_HOST: '1',
    DEMO_SIZE: process.env.DEMO_SIZE || 'standard',
    DEMO_REFERENCE_DATE: process.env.DEMO_REFERENCE_DATE || '',
    DEMO_TTL_MINUTES: checks ? '1' : process.env.DEMO_TTL_MINUTES || '45',
    DEMO_CAPACITY: checks ? '1' : process.env.DEMO_CAPACITY || '4',
    DEMO_AI_INTERNAL_SECRET: aiSecret,
    DEMO_AI_SERVICE_URL: aiUrl,
    DEMO_DB_HOST: config.host,
    DEMO_DB_PORT: String(port),
    DEMO_DB_PASSWORD: password,
    FRONTEND_URL: 'http://localhost:' + web,
    PORT: String(api),
  });
  if (checks) {
    try {
      await require('./demoLifecycle')(`http://127.0.0.1:${api}/api`, config);
      await query('demo_control', 'CREATE DATABASE gate_interactive TEMPLATE demo_template_v1');
      const suite = child(
        process.execPath,
        [require.resolve('jest/bin/jest'), '--runInBand', '--forceExit'],
        backend,
        {
          ...safe,
          NODE_ENV: 'test',
          GOVERNANCE_TEST_DB: '1',
          DB_NAME: 'gate_interactive',
          DB_HOST: config.host,
          DB_USER: config.user,
          DB_PASS: password,
          DB_PORT: String(port),
          AI_INTERNAL_SECRET: randomBytes(32).toString('hex'),
          JWT_SECRET: randomBytes(32).toString('hex'),
          JWT_REFRESH_SECRET: randomBytes(32).toString('hex'),
        }
      );
      if ((await new Promise((resolve) => suite.once('exit', resolve))) !== 0)
        throw new Error('Database regression tests failed');
    } finally {
      stop();
    }
    return;
  }
  if (process.env.DEMO_API_ONLY !== '1') {
    const frontend = path.resolve(backend, '../frontend');
    child(
      process.execPath,
      [
        path.join(frontend, 'node_modules/next/dist/bin/next'),
        ...(process.env.DEMO_WEB_MODE === 'production' ? ['start'] : ['dev', '--webpack']),
        '--hostname',
        '127.0.0.1',
        '--port',
        String(web),
      ],
      frontend,
      {
        ...process.env,
        NEXT_PUBLIC_API_URL: `http://localhost:${api}/api`,
        NEXT_PUBLIC_DEMO_API_URL: `http://localhost:${api}/api`,
      }
    );
  }
  console.log(`Local workspace: http://localhost:${web}/demo (API ${api}). Database directory: ${data}`);
  gateway.once('exit', (code) => {
    stop();
    process.exit(code || 0);
  });
}
main().catch((err) => {
  console.error(err.message);
  stop();
  process.exitCode = 1;
});
