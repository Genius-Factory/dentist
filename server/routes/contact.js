const express = require('express');
const { randomUUID } = require('crypto');
const inboxUpgrade = require('fs').readFileSync(require('path').join(__dirname, '../db/contact-inbox.sql'), 'utf8');
const schema = `CREATE TABLE IF NOT EXISTS contact_enquiries (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
function createContactRouter(db, { authenticate, requireRole }) {
  const router = express.Router();
  let ready;
  const ensure = () => ready || (ready = db.query(`${schema};\n${inboxUpgrade}`).catch(error => { ready = null; throw error; }));
  const attempts = new Map();
  router.get('/clinic', async (req, res) => {
    const result = await db.query('SELECT working_days, opening_time, closing_time FROM clinic_settings WHERE id = 1');
    const row = result.rows[0];
    res.json({ phone: process.env.CLINIC_PHONE || '', email: process.env.CLINIC_EMAIL || '', address: process.env.CLINIC_ADDRESS || 'Family Clinic, Saida', mapsUrl: process.env.CLINIC_MAPS_URL || 'https://www.google.com/maps/search/?api=1&query=Family+Clinic+Saida+Lebanon', workingDays: row ? (typeof row.working_days === 'string' ? JSON.parse(row.working_days) : row.working_days) : [], openingTime: row?.opening_time?.slice(0, 5), closingTime: row?.closing_time?.slice(0, 5) });
  });
  router.post('/', express.json({ limit: '16kb' }), async (req, res) => {
    const now = Date.now();
    for (const [key, value] of attempts) if (value.until < now) attempts.delete(key);
    const key = req.ip;
    const count = attempts.get(key) || { count: 0, until: now + 900000 };
    if (++count.count > 5 || attempts.size > 10000) return res.status(429).json({ error: 'Too many enquiries. Please try again in 15 minutes.' });
    attempts.set(key, count);
    const fields = ['name', 'email', 'phone', 'service', 'message'];
    const data = Object.fromEntries(fields.map(field => [field, typeof req.body[field] === 'string' ? req.body[field].trim() : '']));
    if (req.body.website) return res.status(400).json({ error: 'Unable to submit this enquiry.' });
    if (data.name.length < 2 || data.name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.email.length > 254 || data.phone.length > 40 || data.service.length > 160 || data.message.length < 10 || data.message.length > 4000) return res.status(400).json({ error: 'Enter your name, a valid email, and a message between 10 and 4,000 characters.' });
    await ensure();
    const id = randomUUID();
    await db.query('INSERT INTO contact_enquiries (id, name, email, phone, service, message) VALUES ($1,$2,$3,$4,$5,$6)', [id, ...fields.map(field => data[field])]);
    // The saved enquiry is authoritative; notification failure must not lose it.
    let notification = 'not_configured';
    if (process.env.RESEND_API_KEY && process.env.CONTACT_NOTIFY_EMAIL && process.env.CONTACT_FROM_EMAIL) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          signal: AbortSignal.timeout(8000),
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': id },
          body: JSON.stringify({ from: process.env.CONTACT_FROM_EMAIL, to: [process.env.CONTACT_NOTIFY_EMAIL], reply_to: data.email, subject: 'New clinic contact enquiry', text: `Reference: ${id}\nName: ${data.name}\nEmail: ${data.email}\nPhone: ${data.phone}\nService: ${data.service}\n\n${data.message}\n\nManage enquiries in /contact/inbox.` }),
        });
        notification = response.ok ? 'sent' : 'failed';
      } catch { notification = 'failed'; }
    }
    if (notification === 'failed') require('../lib/logger').warn('Contact notification failed', { enquiryId: id });
    res.status(201).json({ id });
  });
  router.get('/unread-count', authenticate, requireRole('admin', 'superadmin', 'secretary'), async (req, res) => {
    await ensure();
    res.set('Cache-Control', 'no-store');
    const result = await db.query("SELECT count(*)::int AS unread FROM contact_enquiries WHERE status = 'new' AND NOT archived");
    res.json(result.rows[0]);
  });
  router.get('/', authenticate, requireRole('admin', 'superadmin', 'secretary'), async (req, res) => {
    await ensure();
    res.set('Cache-Control', 'no-store');
    const tab = req.query.tab || 'all';
    const sort = req.query.sort || 'newest';
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    if (!['all', 'unread', 'read', 'archived'].includes(tab) || !['newest', 'oldest', 'unread'].includes(sort) || !Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || (req.query.favorite !== undefined && !['true', 'false'].includes(req.query.favorite))) return res.status(400).json({ error: 'Invalid inbox filters or pagination.' });
    const values = [], filters = [];
    const bind = value => { values.push(value); return `$${values.length}`; };
    if (req.query.search) {
      const search = bind(`%${String(req.query.search).slice(0, 200).replace(/[\\%_]/g, '\\$&')}%`);
      filters.push(`(name || ' ' || email || ' ' || message || ' ' || subject) ILIKE ${search}`);
    }
    if (req.query.favorite === 'true') filters.push('favorite = TRUE');
    if (req.query.source) filters.push(`source = ${bind(String(req.query.source).slice(0, 100))}`);
    const tabWhere = { all: 'NOT archived', unread: "NOT archived AND status = 'new'", read: "NOT archived AND status <> 'new'", archived: 'archived' }[tab];
    const order = { newest: 'created_at DESC, id ASC', oldest: 'created_at ASC, id ASC', unread: "(status = 'new') DESC, created_at DESC, id ASC" }[sort];
    const result = await db.query(`WITH filtered AS NOT MATERIALIZED (SELECT * FROM contact_enquiries ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}),
      selected AS NOT MATERIALIZED (SELECT * FROM filtered WHERE ${tabWhere}),
      counts AS (SELECT count(*) FILTER (WHERE NOT archived)::int AS all,
        count(*) FILTER (WHERE NOT archived AND status = 'new')::int AS unread,
        count(*) FILTER (WHERE NOT archived AND status <> 'new')::int AS read,
        count(*) FILTER (WHERE archived)::int AS archived FROM filtered),
      stats AS (SELECT count(*)::int AS total, count(*) FILTER (WHERE status = 'new')::int AS unread,
        count(*) FILTER (WHERE status <> 'new')::int AS read FROM contact_enquiries),
      page_items AS (SELECT * FROM selected ORDER BY ${order} LIMIT ${bind(limit)} OFFSET ${bind((page - 1) * limit)})
      SELECT (SELECT row_to_json(stats) FROM stats) AS stats, (SELECT row_to_json(counts) FROM counts) AS counts,
        (SELECT count(*)::int FROM selected) AS total,
        COALESCE((SELECT json_agg(page_items ORDER BY ${order}) FROM page_items), '[]'::json) AS items,
        (SELECT COALESCE(json_agg(source ORDER BY source), '[]'::json) FROM (SELECT DISTINCT source FROM contact_enquiries) sources) AS sources`, values);
    const data = result.rows[0];
    res.json({ ...data, pagination: { page, limit, total: data.total, totalPages: Math.ceil(data.total / limit) }, clinicEmail: process.env.CLINIC_EMAIL || '' });
  });
  router.post('/manual', authenticate, requireRole('admin', 'superadmin', 'secretary'), async (req, res) => {
    const fields = ['name', 'email', 'phone', 'subject', 'message'];
    const data = Object.fromEntries(fields.map(key => [key, typeof req.body[key] === 'string' ? req.body[key].trim() : '']));
    if (data.name.length < 2 || data.name.length > 120 || data.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.phone.length > 40 || data.subject.length > 160 || data.message.length < 10 || data.message.length > 4000) return res.status(400).json({ error: 'Enter a name, valid email, and a message between 10 and 4,000 characters.' });
    await ensure();
    const result = await db.query("INSERT INTO contact_enquiries (id, name, email, phone, subject, message, source) VALUES ($1,$2,$3,$4,$5,$6,'Manual Entry') RETURNING *", [randomUUID(), ...fields.map(key => data[key])]);
    res.set('Cache-Control', 'no-store');
    res.status(201).json(result.rows[0]);
  });
  router.patch('/:id', authenticate, requireRole('admin', 'superadmin', 'secretary'), async (req, res) => {
    const body = req.body || {};
    const allowed = ['status', 'archived', 'favorite'];
    if (!Object.keys(body).length || Object.keys(body).some(key => !allowed.includes(key)) || ('status' in body && !['new', 'handled', 'read'].includes(body.status)) || ['archived', 'favorite'].some(key => key in body && typeof body[key] !== 'boolean')) return res.status(400).json({ error: 'Invalid inquiry update.' });
    if (!req.params.id || req.params.id.length > 200) return res.status(400).json({ error: 'Invalid inquiry ID.' });
    await ensure();
    const values = [], sets = [];
    for (const key of allowed) if (key in body) { values.push(key === 'status' && body[key] === 'read' ? 'handled' : body[key]); sets.push(`${key}=$${values.length}`); }
    values.push(req.params.id);
    const result = await db.query(`UPDATE contact_enquiries SET ${sets.join(', ')} WHERE id=$${values.length} RETURNING *`, values);
    res.set('Cache-Control', 'no-store');
    res.status(result.rows.length ? 200 : 404).json(result.rows.length ? { updated: true, item: result.rows[0] } : { error: 'Inquiry not found.' });
  });
  return router;
}
module.exports = { createContactRouter };
