// Deparse both schemas on the same server, each with its own search_path.
// Constraint names and physical column order can differ on older installations.
async function inventory(client) {
  const { rows } = await client.query(`
    WITH tables AS (
      SELECT oid, relname FROM pg_class
      WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r'
    )
    SELECT t.relname || '.' || a.attname AS key,
           concat_ws('|', format_type(a.atttypid,a.atttypmod), a.attnotnull,
                     pg_get_expr(d.adbin,d.adrelid)) AS definition
    FROM tables t JOIN pg_attribute a ON a.attrelid=t.oid
    LEFT JOIN pg_attrdef d ON d.adrelid=t.oid AND d.adnum=a.attnum
    WHERE a.attnum > 0 AND NOT a.attisdropped
    UNION ALL
    SELECT t.relname || ' constraint ' || pg_get_constraintdef(c.oid), 'valid'
    FROM tables t JOIN pg_constraint c ON c.conrelid=t.oid WHERE c.convalidated
    UNION ALL
    SELECT 'index ' || i.relname, replace(replace(pg_get_indexdef(i.oid), current_schema() || '.', ''), 'public.gin_trgm_ops', 'gin_trgm_ops')
    FROM tables t JOIN pg_index x ON x.indrelid=t.oid
    JOIN pg_class i ON i.oid=x.indexrelid WHERE x.indisvalid
    UNION ALL
    SELECT 'trigger ' || t.relname || '.' || g.tgname, replace(pg_get_triggerdef(g.oid), current_schema() || '.', '') || g.tgenabled::text
    FROM tables t JOIN pg_trigger g ON g.tgrelid=t.oid WHERE NOT g.tgisinternal
    UNION ALL
    SELECT 'function ' || proname, replace(pg_get_functiondef(oid), current_schema() || '.', '')
    FROM pg_proc WHERE pronamespace=current_schema()::regnamespace
      AND proname IN ('preserve_appointment_service','protect_service_deactivation') AND pronargs=0
  `);
  return new Map(rows.map(({ key, definition }) => [key, definition.replace(/\r\n/g, '\n')]));
}

async function baseline(client, sql) {
  await client.query('CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public');
  await client.query(`
    SAVEPOINT reference_schema;
    CREATE SCHEMA migration_reference;
    SET LOCAL search_path = migration_reference;
  `);
  await client.query(sql);
  const expected = await inventory(client);
  await client.query('ROLLBACK TO reference_schema');

  // Never replace a different legacy trigger or function, even temporarily.
  const before = await inventory(client);
  for (const [key, value] of expected) {
    if (before.has(key) && before.get(key) !== value) return key;
  }
  // A complete legacy installation only needs a ledger entry.
  if ([...expected.keys()].every(key => before.has(key))) {
    const { rowCount } = await client.query(`
      SELECT 1 FROM clinic_settings WHERE id = 1
      AND EXISTS (SELECT 1 FROM clinics WHERE id = '00000000-0000-4000-8000-000000000001')
    `);
    if (rowCount) return;
  }
  await client.query(sql);
  const after = await inventory(client);
  for (const [key, value] of expected) {
    if (after.get(key) !== value) return key;
  }
}

module.exports = baseline;
