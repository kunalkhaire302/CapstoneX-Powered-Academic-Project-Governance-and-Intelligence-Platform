'use strict';
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const http = require('http');
const path = require('path');
const { Worker } = require('worker_threads');
const { randomUUID, randomBytes, createHmac } = require('crypto');
const databases = require('./databases');
const app = express(),
  leases = new Map(),
  starts = new Map();
const bounded = (key, def, max) => {
  const value = Number(process.env[key] || def);
  if (!Number.isInteger(value) || value < 1 || value > max) throw new Error('Invalid ' + key);
  return value;
};
const capacity = bounded('DEMO_CAPACITY', 4, 24),
  ttl = bounded('DEMO_TTL_MINUTES', 45, 120) * 60000;
const version = 'academic-v1';
function inferenceToken(budget, expiry) {
  if (!process.env.DEMO_AI_SERVICE_URL) return '';
  const secret = process.env.DEMO_AI_INTERNAL_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('Private demo inference requires a dedicated signing key.');
  const payload = budget.id + '.' + Math.floor(expiry / 1000);
  return payload + '.' + createHmac('sha256', secret).update(payload).digest('hex');
}
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));
app.use(
  helmet(),
  cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }),
  (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }
);
app.use(
  '/api',
  rateLimit({
    windowMs: 60000,
    max: 240,
    message: { error: 'Request limit reached. Try again in a minute.' },
  })
);
const creationLimit = rateLimit({
  windowMs: 3600000,
  max: 16,
  message: { error: 'Workspace creation limit reached. Try again later.' },
});
app.use('/api/demo', express.json({ limit: '4kb' }));
const roleNames = ['admin', 'mentor', 'student'];
async function close(l) {
  if (l.closing) return l.closing;
  l.ready = false;
  l.closing = (async () => {
    if (l.worker) await l.worker.terminate();
    await databases.retire(l.id);
    leases.delete(l.id);
    if (l.key) starts.delete(l.key);
  })().catch((err) => {
    l.closing = null;
    l.expiry = 0;
    throw err;
  });
  return l.closing;
}
async function provision(
  key,
  expiry = Date.now() + ttl,
  budget = { id: randomUUID(), writes: 250, ai: 12, resets: 2 },
  replacing = false
) {
  if (leases.size >= capacity + Number(replacing))
    fail(503, 'All demo workspaces are in use. Please try again shortly.');
  const l = {
    id: randomUUID(),
    proxyKey: randomBytes(32).toString('hex'),
    secret: randomBytes(40).toString('hex'),
    epoch: 0,
    expiry,
    key,
    budget,
  };
  leases.set(l.id, l);
  try {
    const db = await databases.allocate(l.id, new Date(expiry), version);
    const env = {
      ...db,
      CAPSTONEX_SANDBOX: '1',
      NODE_ENV: 'production',
      JWT_SECRET: l.secret,
      JWT_REFRESH_SECRET: randomBytes(40).toString('hex'),
      DEMO_SIZE: process.env.DEMO_SIZE || 'standard',
      DEMO_REFERENCE_DATE: process.env.DEMO_REFERENCE_DATE || '',
      AI_SERVICE_URL: process.env.DEMO_AI_SERVICE_URL || 'http://127.0.0.1:1',
      AI_INTERNAL_SECRET: inferenceToken(budget, expiry),
      DEMO_PROXY_KEY: l.proxyKey,
      AGENT_TEAM_TIMEOUT_MS: '45000',
      FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',
    };
    for (const k of ['SystemRoot', 'PATH', 'TEMP', 'TMP']) if (process.env[k]) env[k] = process.env[k];
    l.worker = new Worker(path.join(__dirname, 'worker.js'), { env });
    const info = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Provisioning timed out')), 90000);
      l.worker.once('message', (v) => {
        clearTimeout(timer);
        resolve(v);
      });
      l.worker.once('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      l.worker.once('exit', () => {
        clearTimeout(timer);
        l.ready = false;
        l.expiry = 0;
        reject(new Error('Workspace stopped'));
      });
    });
    Object.assign(l, info, { ready: true });
    return l;
  } catch (err) {
    await close(l);
    throw err;
  }
}
function session(l, person) {
  l.epoch++;
  const accessToken = jwt.sign(
    { wid: l.id, epoch: l.epoch, id: person.id, sv: 0, exp: Math.floor(l.expiry / 1000) },
    l.secret,
    { algorithm: 'HS256' }
  );
  return {
    accessToken,
    role: person.role,
    personId: person.id,
    people: l.people,
    expiresAt: new Date(l.expiry),
    datasetVersion: version,
  };
}
app.post(
  '/api/demo/start',
  creationLimit,
  wrap(async (req, res) => {
    const { role, key } = req.body;
    if (!roleNames.includes(role) || typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key))
      fail(400, 'Select a demo role and provide a private entry key.');
    if (!starts.has(key))
      starts.set(
        key,
        provision(key).catch((err) => {
          starts.delete(key);
          throw err;
        })
      );
    const l = await starts.get(key);
    if (!l.ready || l.expiry <= Date.now()) fail(410, 'Demo workspace has expired.');
    if (l.epoch === 0)
      l.initial = session(
        l,
        l.people.find((p) => p.role === role)
      );
    if (l.epoch !== 1 || l.initial.role !== role)
      fail(409, 'Use your active demo session to change identities.');
    res.status(201).json(l.initial);
  })
);
app.get('/api/health', (_req, res) =>
  res.json({ service: 'capstonex-demo', available: capacity - leases.size })
);
app.use('/api', (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  try {
    const l = leases.get(jwt.decode(token)?.wid);
    if (!l?.ready || Date.now() >= l.expiry) throw new Error();
    const claims = jwt.verify(token, l.secret, { algorithms: ['HS256'] });
    if (claims.epoch !== l.epoch) throw new Error();
    if (l.resetting) return res.status(409).json({ error: 'The demo workspace is being reset.' });
    req.lease = l;
    req.person = l.people.find((p) => p.id === claims.id);
    if (!req.person) throw new Error();
    next();
  } catch {
    return res.status(401).json({ error: 'This demo session has ended.' });
  }
});
app.post('/api/demo/role', (req, res) => {
  const p = req.lease.people.find((u) => u.id === req.body.personId);
  if (!p) return res.status(403).json({ error: 'Choose an identity from this workspace.' });
  res.json(session(req.lease, p));
});
app.post(
  '/api/demo/reset',
  creationLimit,
  wrap(async (req, res) => {
    const l = req.lease;
    if (l.budget.resets <= 0) fail(429, 'The reset limit for this visit has been reached.');
    l.resetting = true;
    let fresh;
    try {
      fresh = await provision(null, l.expiry, l.budget, true);
      l.budget.resets--;
      const next = session(
        fresh,
        fresh.people.find((p) => p.label === req.person.label)
      );
      await close(l);
      res.json(next);
    } catch (err) {
      if (fresh) await close(fresh);
      throw err;
    } finally {
      l.resetting = false;
    }
  })
);
app.post(
  ['/api/demo/exit', '/api/auth/logout'],
  wrap(async (req, res) => {
    await close(req.lease);
    res.sendStatus(204);
  })
);
app.use('/api', express.json({ limit: '128kb' }));
app.use('/api', (req, res) => {
  const l = req.lease;
  // Forward only a canonical application path and a bounded JSON body to the private listener.
  const endpoint = req.path;
  if (
    !/^\/[a-zA-Z0-9_/-]+$/.test(endpoint) ||
    /\/\/|\/$/.test(endpoint) ||
    (/^\/(?:demo|auth(?:\/|$)|metrics|users\/bulk-import|academic\/invitations)/i.test(endpoint) &&
      endpoint !== '/auth/profile')
  )
    return res.status(403).json({ error: 'This operation is unavailable in a public demo.' });
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return res.sendStatus(405);
  if (
    !['GET', 'DELETE'].includes(req.method) &&
    !req.is('application/json') &&
    (Number(req.headers['content-length'] || 0) > 0 || req.headers['transfer-encoding'])
  )
    return res
      .status(415)
      .json({ error: 'Only JSON academic operations are supported in this workspace.' });
  if (req.method !== 'GET' && --l.budget.writes < 0)
    return res.status(429).json({ error: 'Workspace write limit reached.' });
  const heavy =
    req.method === 'POST' &&
    /^\/(?:ai\/|agent-team\/|recommend|problem\/|student\/advisor|topics)/.test(endpoint);
  if (heavy && (l.busy || l.budget.ai <= 0))
    return res
      .status(429)
      .json({ error: 'Demo analysis limit reached or another analysis is in progress.' });
  if (heavy) {
    l.budget.ai--;
    l.busy = true;
  }
  const proxy = http.request(
    {
      hostname: '127.0.0.1',
      port: l.port,
      path: '/api' + req.url,
      method: req.method,
      headers: {
        'x-demo-proxy': l.proxyKey,
        authorization: req.headers.authorization,
        'content-type': 'application/json',
        'accept-encoding': 'identity',
      },
    },
    (out) => {
      res.status(out.statusCode);
      for (const header of ['content-type', 'content-disposition', 'cache-control'])
        if (out.headers[header]) res.set(header, out.headers[header]);
      out.pipe(res);
    }
  );
  proxy.setTimeout(60000, () => proxy.destroy(new Error('Demo request timed out')));
  res.once('close', () => {
    if (heavy) l.busy = false;
    proxy.destroy();
  });
  proxy.on('error', () => {
    if (!res.headersSent) res.status(503).json({ error: 'The workspace request could not finish.' });
    else res.end();
  });
  proxy.end(['GET', 'DELETE'].includes(req.method) ? undefined : JSON.stringify(req.body || {}));
});
app.use((err, _req, res, _next) => {
  console.error('Demo host:', err.message);
  res
    .status(err.status || 503)
    .json({ error: err.status ? err.message : 'Workspace provisioning failed. Please try again.' });
});
databases
  .start()
  .then(() => {
    setInterval(() => {
      for (const l of leases.values())
        if (l.expiry <= Date.now()) close(l).catch((err) => console.error('Demo cleanup:', err.message));
    }, 15000).unref();
    app.listen(Number(process.env.PORT || 5050), process.env.DEMO_BIND || '127.0.0.1');
  })
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
