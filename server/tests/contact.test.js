const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
require('express-async-errors');
const { createContactRouter } = require('../routes/contact');
test('contact validates, persists, limits requests and protects inbox', async () => {
  const writes = [];
  const db = { query: async (sql, values) => { if (sql.startsWith('INSERT')) writes.push(values); return { rows: [] }; } };
  const deny = (req, res) => res.sendStatus(401);
  const app = express(); app.use(express.json());
  app.use('/contact', createContactRouter(db, { authenticate: deny, requireRole: () => deny }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.on('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/contact`;
  const post = body => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await post({})).status, 400);
    const valid = { name: 'Test Patient', email: 'test@example.com', message: 'A general enquiry about clinic access.' };
    assert.equal((await post(valid)).status, 201);
    assert.equal(writes.length, 1); assert.equal(writes[0][2], valid.email);
    assert.equal((await post({ ...valid, website: 'spam' })).status, 400);
    await post({}); await post({});
    assert.equal((await post(valid)).status, 429);
    assert.equal(writes.length, 1);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
