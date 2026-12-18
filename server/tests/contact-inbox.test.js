const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
require('express-async-errors');
const { createContactRouter } = require('../routes/contact');

async function serve(db, t) {
  const auth = {
    authenticate: (req, res, next) => req.headers['x-role'] ? next() : res.sendStatus(401),
    requireRole: (...roles) => (req, res, next) => roles.includes(req.headers['x-role']) ? next() : res.sendStatus(403),
  };
  const app = express(); app.use(express.json());
  app.use(createContactRouter(db, auth));
  app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
  const server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  return async (path = '/', { role = 'admin', method = 'GET', body } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers: { ...(role ? { 'x-role': role } : {}), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, data: await response.json().catch(() => null), cache: response.headers.get('cache-control') };
  };
}

test('inbox protects reads and writes, rejects invalid input before data access', async t => {
  const queries = [];
  const call = await serve({ query: async sql => { queries.push(sql); return { rows: [] }; } }, t);
  for (const [path, method, body] of [['/', 'GET'], ['/unread-count', 'GET'], ['/one', 'PATCH', { status: 'handled' }], ['/manual', 'POST', { name: 'Jane' }]]) {
    assert.equal((await call(path, { role: null, method, body })).status, 401);
    assert.equal((await call(path, { role: 'client', method, body })).status, 403);
  }
  assert.equal(queries.length, 0);
  for (const body of [{}, { archived: 'true' }, { favorite: 1 }, { status: 'deleted' }, { name: 'overwritten' }, { id: 'other', status: 'new' }]) assert.equal((await call('/one', { method: 'PATCH', body })).status, 400);
  assert.equal(queries.length, 0);
  for (const filter of ['page=1.5', 'limit=101', 'sort=DROP', 'tab=missing', 'favorite=1']) assert.equal((await call(`/?${filter}`)).status, 400);
  assert.equal(queries.length, 0);
});

// Uses a session-local legacy table inside a rolled-back transaction. The search
// path excludes public so these tests cannot read or change real clinic records.
test('PostgreSQL: legacy records, persistent actions, filters, counts and paging', { skip: process.env.CONTACT_DB_TEST !== '1' }, async t => {
  require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
  const { Client } = require('pg');
  const client = new Client({ connectionString: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL, ssl: process.env.PG_TEST_NO_SSL ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 10000 });
  await client.connect();
  t.after(async () => { await client.query('ROLLBACK'); await client.end(); });
  await client.query('BEGIN');
  await client.query('SET LOCAL search_path = pg_temp');
  await client.query("CREATE TEMP TABLE contact_enquiries (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()) ON COMMIT DROP");
  await client.query(`INSERT INTO contact_enquiries(id,name,email,message,status,created_at) VALUES
    ('old','Alice Old','alice@example.com','I need dental cleaning.','handled','2026-01-01'),
    ('new','Jad Makke','jad@example.com','Question about implants and 100% coverage.','new','2026-12-12'),
    ('mid','Bob Smith','bob@example.com','A general message for the clinic.','new','2026-06-01')`);
  await client.query(require('fs').readFileSync(require('path').join(__dirname, '../db/contact-inbox.sql'), 'utf8'));
  const call = await serve(client, t);
  let result = await call();
  assert.equal(result.status, 200); assert.equal(result.cache, 'no-store');
  assert.deepEqual(result.data.items.map(x => x.id), ['new','mid','old']);
  assert.deepEqual(result.data.stats, { total: 3, unread: 2, read: 1 });
  assert.deepEqual((await call('/unread-count')).data, { unread: 2 });
  assert.equal(result.data.items.find(x => x.id === 'old').status, 'handled');
  for (const role of ['admin', 'superadmin', 'secretary']) assert.equal((await call('/', { role })).status, 200);
  assert.deepEqual((await call('/?sort=oldest')).data.items.map(x => x.id), ['old','mid','new']);
  assert.deepEqual((await call('/?tab=read')).data.items.map(x => x.id), ['old']);
  assert.equal((await call('/?search=IMPLANTS')).data.total, 1);
  assert.equal((await call('/?search=alice%40example.com')).data.total, 1);
  assert.equal((await call('/?search=Bob')).data.total, 1);
  assert.equal((await call('/?search=100%25')).data.total, 1);
  assert.equal((await call('/?search=%27%20OR%201%3D1--')).data.total, 0);
  assert.equal((await call('/new', { method: 'PATCH', body: { status: 'read', favorite: true, archived: true } })).status, 200);
  result = await call('/?tab=archived');
  assert.equal(result.data.items[0].id, 'new'); assert.equal(result.data.items[0].favorite, true); assert.equal(result.data.items[0].status, 'handled');
  assert.deepEqual(result.data.counts, { all: 2, unread: 1, read: 1, archived: 1 });
  assert.deepEqual(result.data.stats, { total: 3, unread: 1, read: 2 });
  assert.deepEqual((await call('/unread-count')).data, { unread: 1 });
  await call('/mid', { method: 'PATCH', body: { archived: true } });
  assert.deepEqual((await call('/unread-count')).data, { unread: 0 });
  await call('/mid', { method: 'PATCH', body: { archived: false } });
  assert.equal((await call('/?tab=archived&favorite=true')).data.total, 1);
  assert.equal((await call('/missing', { method: 'PATCH', body: { archived: true } })).status, 404);
  await call('/new', { method: 'PATCH', body: { archived: false } });
  result = await call('/?sort=unread'); assert.equal(result.data.items[0].id, 'mid');
  const manual = await call('/manual', { method: 'POST', body: { name: 'Manual Sender', email: 'sender@example.com', subject: 'Appointment question', message: 'Can I book an appointment?' } });
  assert.equal(manual.status, 201); assert.equal(manual.data.source, 'Manual Entry');
  assert.equal((await call('/?source=Manual%20Entry')).data.total, 1);
  assert.equal((await call('/?search=Appointment%20question')).data.total, 1);
  // Repeat initialization via another router: additive migration is idempotent.
  const secondCall = await serve(client, t);
  assert.equal((await secondCall()).data.stats.total, 4);
  await client.query("INSERT INTO contact_enquiries(id,name,email,message) SELECT 'bulk-' || n,'Bulk Sender','bulk@example.com','A paging test message.' FROM generate_series(1,105) n");
  result = await call('/?limit=20&page=6');
  assert.equal(result.data.items.length, 9); assert.equal(result.data.pagination.totalPages, 6); assert.equal(result.data.stats.total, 109);
});
