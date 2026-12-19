const { Client } = require('pg');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const baseline = require('./baseline');

class MigrationError extends Error {}

// Conservative review gate for trusted, code-reviewed files, not a SQL parser.
function additive(sql) {
  const statement = sql.replace(/^\s*--.*$/gm, '').trim().replace(/;$/, '');
  if (/;|\/\*|\b(drop|truncate|delete|update|insert|rename|disable|reset|execute|commit|rollback|schema_migrations|select|if\s+not\s+exists)\b/i.test(statement)) {
    return false;
  }
  if (/^CREATE\s+TABLE\s+\w+\s*\(/i.test(statement)) return true;
  if (/^CREATE\s+INDEX\s+\w+\s+ON\s+\w+\s*\(/i.test(statement)) return true;
  // A single nullable column with a simple type, no secondary ALTER actions.
  return /^ALTER\s+TABLE\s+\w+\s+ADD\s+COLUMN\s+\w+\s+\w+(?:\(\d+(?:,\s*\d+)?\))?$/i.test(statement);
}

function migrations(directory = path.join(__dirname, 'migrations')) {
  const files = fs.readdirSync(directory).sort();
  if (files[0] !== '001_initial.sql') throw new MigrationError('Missing initial migration');
  return files.map((name, i) => {
    if (!/^\d{3}_[a-z][a-z0-9_]*\.sql$/.test(name) || Number(name.slice(0, 3)) !== i + 1) {
      throw new MigrationError(`Expected consecutive NNN_description.sql at position ${i + 1}`);
    }
    const sql = fs.readFileSync(path.join(directory, name), 'utf8').replace(/\r\n/g, '\n');
    const checksum = createHash('sha256').update(sql).digest('hex');
    if (!i) {
      // Only this reviewed bootstrap may contain multiple statements and trigger bodies.
      if (checksum !== '3024e666d0af0dd21ec0ca6050fe08a30dc336b2841f13574a6a56ece732586d') {
        throw new MigrationError('Initial migration changed');
      }
    } else if (!additive(sql)) {
      throw new MigrationError(`Review required for unsupported SQL in ${name}`);
    }
    return { name, sql, checksum };
  });
}

async function run(client, files, mode) {
  await client.query(mode === 'status' ? 'BEGIN READ ONLY' : 'BEGIN');
  try {
    await client.query(`
      SET LOCAL search_path = public;
      SET LOCAL lock_timeout = '10s';
      SET LOCAL statement_timeout = '120s';
      SELECT pg_advisory_xact_lock(76491821);
    `);
    const exists = await client.query("SELECT to_regclass('public.schema_migrations') AS ledger");
    const applied = exists.rows[0].ledger
      ? (await client.query('SELECT name, checksum, executed_at FROM public.schema_migrations ORDER BY name')).rows
      : [];
    for (const [i, row] of applied.entries()) {
      if (files[i]?.name !== row.name || files[i].checksum !== row.checksum || !row.executed_at) {
        throw new MigrationError(`Migration history mismatch at position ${i + 1}`);
      }
    }
    if (mode === 'status') {
      files.forEach(({ name }, i) => console.log(applied[i] ? 'applied' : 'pending', name));
    } else {
      if (!exists.rows[0].ledger) await client.query(`
        CREATE TABLE public.schema_migrations (
          name text PRIMARY KEY, checksum text NOT NULL,
          executed_at timestamptz NOT NULL DEFAULT clock_timestamp()
        )`);
      for (const { name, sql, checksum } of files.slice(applied.length)) {
        console.log('Checking', name);
        if (name === '001_initial.sql') {
          const mismatch = await baseline(client, sql);
          if (mismatch) throw new MigrationError(`Baseline mismatch: ${mismatch}`);
        } else {
          // Extended protocol also enforces one statement at the database boundary.
          await client.query({ text: sql, queryMode: 'extended' });
        }
        await client.query('INSERT INTO public.schema_migrations(name, checksum) VALUES ($1,$2)', [name, checksum]);
      }
    }
    await client.query(mode === '--dry-run' ? 'ROLLBACK' : 'COMMIT');
    return files.length - applied.length;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  }
}

async function main(mode = 'apply') {
  const files = migrations();
  if (mode === 'validate') return console.log('Validated migrations:', files.length);
  if (!['apply', 'status', '--dry-run'].includes(mode) || process.argv.length > 3) throw new MigrationError('Invalid arguments');
  const connectionString = process.env.DATABASE_URL;
  if (!/^postgres(ql)?:\/\//.test(connectionString)) throw new MigrationError('Set DATABASE_URL explicitly');
  const client = new Client({ connectionString, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    const count = await run(client, files, mode);
    if (mode !== 'status') console.log(mode === '--dry-run' ? 'Rolled back preview:' : 'Applied:', count);
  } finally {
    await client.end();
  }
}

if (require.main === module) main(process.argv[2]).catch(error => {
  // Driver errors can contain connection strings, SQL and patient data.
  const code = /^[A-Z0-9]{5}$/.test(error.code) ? error.code : 'connection or execution error';
  console.error('Migration failed:', error instanceof MigrationError ? error.message : code);
  process.exitCode = 1;
});

module.exports = { migrations, run };
