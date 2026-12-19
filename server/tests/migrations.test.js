const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { Client } = require('pg');
const { migrations, run } = require('../db/migrate');

const db = path.join(__dirname, '../db');
const files = migrations();
const sql = name => fs.readFileSync(path.join(db, name + '.sql'), 'utf8');

function fixture(t, statements) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'migration-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, files[0].name), files[0].sql);
  statements.forEach((s, i) => fs.writeFileSync(path.join(dir, `00${i + 2}_example.sql`), s));
  return dir;
}

test('reject unsafe SQL, transaction escapes and version gaps', t => {
  const dir = fixture(t, []);
  for (const statement of ['DROP TABLE users', 'TRUNCATE users', 'DELETE FROM users',
    'ALTER TABLE users ADD COLUMN x int, DROP COLUMN email',
    'CREATE TABLE x(id int); COMMIT', 'UPDATE users SET role = NULL', '']) {
    fs.writeFileSync(path.join(dir, '002_test.sql'), statement);
    assert.throws(() => migrations(dir), /Review required/);
  }
  fs.renameSync(path.join(dir, '002_test.sql'), path.join(dir, '003_test.sql'));
  assert.throws(() => migrations(dir), /consecutive/);
});

// Only run on a disposable cluster. Each case owns a newly created database.
async function database(t) {
  const url = new URL(process.env.MIGRATION_TEST_URL);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.search, '');
  const admin = new Client({ connectionString: url.href });
  await admin.connect();
  const name = 'ci_' + randomUUID().replaceAll('-', '');
  try {
    await admin.query('CREATE DATABASE ' + name);
  } finally {
    await admin.end();
  }
  url.pathname = '/' + name;
  const client = new Client({ connectionString: url.href });
  await client.connect();
  t.after(() => client.end());
  return { client, url: url.href };
}

test('fresh install, preview, concurrency, immutable history and no-op retry', async t => {
  const { client, url } = await database(t);
  const ledger = async () => (await client.query('SELECT *, xmin::text FROM schema_migrations ORDER BY name')).rows;
  await run(client, files, 'status');
  await run(client, files, '--dry-run');
  assert.deepEqual((await client.query("SELECT to_regclass('public.users') u, to_regclass('public.schema_migrations') m")).rows,
    [{ u: null, m: null }]);
  const other = new Client({ connectionString: url });
  await other.connect();
  t.after(() => other.end());
  const counts = await Promise.all([run(client, files), run(other, files)]);
  assert.deepEqual(counts.sort(), [0, files.length]);
  const before = await ledger();
  assert.deepEqual(before.map(r => r.name), files.map(f => f.name));
  assert.equal(await run(client, files), 0);
  assert.deepEqual(await ledger(), before);
  assert.equal((await client.query('SELECT * FROM doctors')).rowCount, 0);
  await client.query("UPDATE schema_migrations SET checksum='changed'");
  await assert.rejects(run(client, files), /history mismatch/);
});

test('upgrade partial legacy inbox without changing users, appointments or billing', async t => {
  const { client } = await database(t);
  await client.query(sql('schema'));
  await client.query(sql('billing'));
  await client.query(`
    INSERT INTO users(id,email,role) VALUES ('p','p@example.test','legacy');
    INSERT INTO services(id,name,duration,price) VALUES ('s','Cleaning',30,40);
    INSERT INTO appointments(id,user_id,service_id,name,medical_issue,emergency_level,duration,appointment_date,appointment_time)
      VALUES ('a','p','s','Patient','Cleaning','low',30,CURRENT_DATE,'10:00');
    INSERT INTO appointment_charges(appointment_id,amount,service_name,issued_date,created_by)
      VALUES ('a',35,'Booked',CURRENT_DATE,'p');
    CREATE TABLE contact_enquiries(id text PRIMARY KEY, name text NOT NULL, email text NOT NULL,
      phone text NOT NULL DEFAULT '', service text NOT NULL DEFAULT '', message text NOT NULL,
      status text NOT NULL DEFAULT 'new', created_at timestamptz NOT NULL DEFAULT now());
    INSERT INTO contact_enquiries(id,name,email,message) VALUES ('old','Pat','p@example.test','Keep this');
  `);
  await client.query(sql('service-history'));
  const records = async () => (await client.query(`
    SELECT to_jsonb(u) AS patient, to_jsonb(a) AS booking, to_jsonb(c) AS charge
    FROM users u JOIN appointments a ON a.user_id=u.id JOIN appointment_charges c ON c.appointment_id=a.id
  `)).rows;
  const before = await records();
  assert.equal(before.length, 1);
  await run(client, files);
  assert.equal(await run(client, files), 0);
  assert.deepEqual(await records(), before);
  assert.deepEqual((await client.query('SELECT message, archived FROM contact_enquiries')).rows,
    [{ message: 'Keep this', archived: false }]);
});

test('complete untracked installation is baselined without replaying triggers', async t => {
  const { client } = await database(t);
  await client.query('CREATE EXTENSION pg_trgm');
  await client.query(files[0].sql);
  const triggers = async () => (await client.query(`
    SELECT tgname, xmin::text FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname
  `)).rows;
  const before = await triggers();
  assert.equal(before.length, 2);
  assert.equal(await run(client, files.slice(0, 1)), 1);
  assert.deepEqual(await triggers(), before);
  assert.equal(await run(client, files.slice(0, 1)), 0);
});

test('legacy SET NULL relationship cannot pass as RESTRICT', async t => {
  const { client } = await database(t);
  await client.query(sql('schema'));
  await assert.rejects(run(client, files), /appointments constraint FOREIGN KEY .*service_id.*RESTRICT/);
  assert.deepEqual((await client.query(`
    SELECT confdeltype, to_regclass('schema_migrations') AS ledger
    FROM pg_constraint WHERE conname='appointments_service_id_fkey'
  `)).rows, [{ confdeltype: 'n', ledger: null }]);
});

test('incompatible schema blocks CLI without leaving changes or leaking credentials', async t => {
  const { client, url } = await database(t);
  await client.query("CREATE TABLE users(id int PRIMARY KEY); INSERT INTO users VALUES (7)");
  const result = spawnSync(process.execPath, [path.join(db, 'migrate.js')], {
    env: { ...process.env, DATABASE_URL: url }, encoding: 'utf8'
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Baseline mismatch: users.id/);
  assert.ok(!result.stderr.includes(new URL(url).password));
  assert.deepEqual((await client.query("SELECT id, to_regclass('schema_migrations') AS ledger FROM users")).rows,
    [{ id: 7, ledger: null }]);
});

test('failed pending batch rolls back earlier DDL and ledger writes', async t => {
  const { client } = await database(t);
  const batch = migrations(fixture(t, [
    'ALTER TABLE users ADD COLUMN nickname text;',
    'CREATE INDEX invalid_idx ON users (missing_column);'
  ]));
  await run(client, batch.slice(0, 1));
  await client.query("INSERT INTO users(id,email) VALUES ('keep','keep@example.test')");
  await assert.rejects(run(client, batch), { code: '42703' });
  assert.deepEqual((await client.query('SELECT id FROM users')).rows, [{ id: 'keep' }]);
  assert.equal((await client.query('SELECT * FROM schema_migrations')).rowCount, 1);
  assert.equal(await run(client, batch.slice(0, 2)), 1);
  assert.equal(await run(client, batch.slice(0, 2)), 0);
});
