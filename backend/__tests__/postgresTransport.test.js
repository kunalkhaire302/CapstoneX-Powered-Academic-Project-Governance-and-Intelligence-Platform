const { databaseUrl, dialectOptions } = require('../src/config/postgresTransport');

beforeEach(() => {
  jest.replaceProperty(process, 'env', { NODE_ENV: 'production', RENDER: 'true' });
});

afterEach(() => jest.restoreAllMocks());

test('external database URLs retain certificate verification, including URLs with sslmode=require', () => {
  process.env.DATABASE_URL = 'postgres://role:secret@dpg-test-a.oregon-postgres.render.com/app?sslmode=require';
  expect(dialectOptions().ssl.rejectUnauthorized).toBe(true);
  expect(new URL(databaseUrl()).searchParams.has('sslmode')).toBe(false);
});

test('the explicit Render private mode requires TLS in both the URL and discrete host configurations', () => {
  process.env.DB_SSL_MODE = 'render-private-require';
  process.env.DATABASE_URL = 'postgres://role:secret@dpg-test-a/app?sslmode=require';
  expect(dialectOptions()).toEqual({ ssl: { require: true, rejectUnauthorized: false } });
  delete process.env.DATABASE_URL;
  process.env.DB_HOST = 'dpg-test-a';
  expect(dialectOptions()).toEqual({ ssl: { require: true, rejectUnauthorized: false } });
});

test.each([
  { DATABASE_URL: 'postgres://dpg-test-a.oregon-postgres.render.com/app' },
  { DATABASE_URL: 'postgres://dpg-test-a/app?sslmode=disable' },
  { DATABASE_URL: 'postgres://dpg-test-a/app?sslmode=verify-full' },
  { DB_CA_CERT: 'configured-ca' },
  { RENDER: 'false' },
])('the private exception rejects invalid or conflicting configuration %o', overrides => {
  Object.assign(process.env, { DB_HOST: 'dpg-test-a', DB_SSL_MODE: 'render-private-require' }, overrides);
  expect(dialectOptions).toThrow('render-private-require needs a Render internal Postgres hostname');
});
