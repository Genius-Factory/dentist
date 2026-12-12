const express = require('express');
const { randomUUID } = require('crypto');
const schema = `CREATE TABLE IF NOT EXISTS contact_enquiries (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
function createContactRouter(db, { authenticate, requireRole }) {
  const router = express.Router();
  let ready;
  const ensure = () => ready || (ready = db.query(schema).catch(error => { ready = null; throw error; }));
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
  router.get('/', authenticate, requireRole('admin', 'superadmin', 'secretary'), async (req, res) => {
    await ensure();
    res.json((await db.query('SELECT * FROM contact_enquiries ORDER BY created_at DESC LIMIT 100')).rows);
  });
  router.patch('/:id', authenticate, requireRole('admin', 'superadmin', 'secretary'), async (req, res) => {
    if (!['new', 'handled'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid status' });
    await ensure();
    const result = await db.query('UPDATE contact_enquiries SET status=$1 WHERE id=$2 RETURNING id', [req.body.status, req.params.id]);
    res.status(result.rows.length ? 200 : 404).json({ updated: Boolean(result.rows.length) });
  });
  return router;
}
module.exports = { createContactRouter };
