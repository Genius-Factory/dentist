const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
require('express-async-errors');
const { createRecordsRouter } = require('../routes/records');
const { normalizeRole } = require('../lib/roles');

test('record API enforces patient ownership and staff access', async (t) => {
  const profiles = [{ id: 'mine', user_id: 'client-a' }, { id: 'other', user_id: 'client-b' }];
  const appointments = [
    { id: 'staff-booked', user_id: 'secretary', profile_id: 'mine', status: 'approved' },
    { id: 'foreign-profile', user_id: 'client-a', profile_id: 'other', status: 'approved' },
    { id: 'legacy-mine', user_id: 'client-a', profile_id: null, status: 'archived' },
    { id: 'legacy-other', user_id: 'client-b', profile_id: null, status: 'declined' },
  ];
  const queries = [];
  const db = { query: async (sql, params = []) => {
    queries.push(sql);
    let rows;
    if (sql.includes('FROM appointments a')) {
      assert.match(sql, /LEFT JOIN patient_profiles pp ON pp.id = a.profile_id/);
      assert.match(sql, /CASE WHEN a.profile_id IS NULL THEN a.user_id ELSE pp.user_id END/);
      rows = appointments.map((a) => ({ ...a, owner_user_id: a.profile_id ? profiles.find((p) => p.id === a.profile_id)?.user_id : a.user_id }));
      if (sql.includes('WHERE a.id = $1')) rows = rows.filter((a) => a.id === params[0]);
      else if (params.length) {
        assert.match(sql, /WHERE CASE WHEN a.profile_id IS NULL THEN a.user_id ELSE pp.user_id END = \$1/);
        rows = rows.filter((a) => a.owner_user_id === params[0]);
      }
    } else if (sql.includes('FROM patient_profiles')) {
      rows = sql.includes('WHERE id = $1') ? profiles.filter((p) => p.id === params[0])
        : params.length ? profiles.filter((p) => p.user_id === params[0]) : profiles;
    } else throw new Error(`Unexpected query: ${sql}`);
    return { rows, rowCount: rows.length };
  } };
  const auth = {
    authenticate: (req, res, next) => {
      if (!req.headers['x-user']) return res.sendStatus(401);
      req.auth = { userId: req.headers['x-user'] }; next();
    },
    syncUser: (req, res, next) => { req.userRole = normalizeRole(req.headers['x-role']); next(); },
    requireRole: (...roles) => (req, res, next) => roles.includes(req.userRole) ? next() : res.sendStatus(403),
  };
  const app = express();
  app.use(express.json());
  app.use(createRecordsRouter(db, auth));
  app.use((error, req, res, next) => res.status(error.status || 500).json({ error: error.message }));
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const call = async (path, { role = 'client', user = 'client-a', method = 'GET' } = {}) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method, headers: { ...(user ? { 'x-user': user } : {}), 'x-role': role, 'Content-Type': 'application/json' },
      ...(method === 'PUT' ? { body: '{}' } : {}),
    });
    return { status: response.status, data: await response.json().catch(() => null) };
  };
  await t.test('clients only receive their profiles and appointments, including archives and staff bookings', async () => {
    assert.deepEqual((await call('/profiles')).data.map((p) => p.id), ['mine']);
    const result = await call('/appointments?userId=client-b&role=admin');
    assert.deepEqual(result.data.map((a) => a.id), ['staff-booked', 'legacy-mine']);
    assert.ok(result.data.every((a) => a.userId === 'client-a'));
    assert.deepEqual((await call('/appointments', { user: 'client-b' })).data.map((a) => a.id), ['foreign-profile', 'legacy-other']);
  });
  for (const role of ['secretary', 'admin', 'superadmin']) {
    await t.test(`${role} can see all profiles and appointments`, async () => {
      assert.equal((await call('/profiles', { role })).data.length, 2);
      assert.equal((await call('/appointments', { role })).data.length, 4);
    });
  }
  await t.test('unknown roles default to client and anonymous reads are rejected', async () => {
    assert.equal((await call('/appointments', { role: 'doctor' })).data.length, 2);
    assert.equal((await call('/appointments', { user: null })).status, 401);
    assert.equal((await call('/profiles', { user: null })).status, 401);
  });
  await t.test('direct updates, deletes and photo changes cannot access another patient', async () => {
    for (const [path, method] of [['/appointments/foreign-profile', 'PUT'], ['/appointments/foreign-profile', 'DELETE'], ['/profiles/other', 'PUT'], ['/profiles/other/profile-picture', 'DELETE']]) {
      assert.equal((await call(path, { method })).status, 403);
    }
    assert.ok(!queries.some((sql) => /^(UPDATE|DELETE)/.test(sql)));
  });
});
