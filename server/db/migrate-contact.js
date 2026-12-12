require('dotenv').config();
const fs = require('fs');
const path = require('path');
const db = require('./index');
async function main() {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query("CREATE TABLE IF NOT EXISTS contact_enquiries (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
    await client.query(fs.readFileSync(path.join(__dirname, 'contact-inbox.sql'), 'utf8'));
    // pg_trgm supports indexed substring matching, including email and message content.
    await client.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    await client.query("CREATE INDEX IF NOT EXISTS contact_enquiries_search_idx ON contact_enquiries USING GIN ((name || ' ' || email || ' ' || message || ' ' || subject) gin_trgm_ops)");
    await client.query('COMMIT');
    console.log('Contact inbox migration applied. Existing inquiries preserved.');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); await db.end(); }
}
main().catch(error => { console.error('Contact inbox migration failed:', error.message); process.exitCode = 1; });
