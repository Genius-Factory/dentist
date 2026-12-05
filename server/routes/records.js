const { directory } = require('../lib/dentistDirectory');
const express = require('express');
const { billingColumns, billingJoins } = require('../lib/appointmentBilling');

function createRecordsRouter(db, { authenticate, requireRole, syncUser }) {
const router = express.Router();

const profileColumns = ['firstName', 'lastName', 'dateOfBirth', 'gender', 'phone', 'email', 'address', 'profilePicture', 'profilePictureType', 'guardianName', 'guardianRelationship', 'guardianPhone', 'emergencyContactName', 'emergencyContactRelationship', 'emergencyContactPhone', 'allergies', 'notes', 'preferredContactMethod', 'communicationPreference', 'language'];
const profileDbColumns = ['first_name', 'last_name', 'date_of_birth', 'gender', 'phone', 'email', 'address', 'profile_picture', 'profile_picture_type', 'guardian_name', 'guardian_relationship', 'guardian_phone', 'emergency_contact_name', 'emergency_contact_relationship', 'emergency_contact_phone', 'allergies', 'notes', 'preferred_contact_method', 'communication_preference', 'language'];
const appointmentColumns = ['profileId', 'serviceId', 'dentistId', 'name', 'dateOfBirth', 'guardianContact', 'medicalIssue', 'emergencyLevel', 'duration', 'date', 'time', 'status', 'requestedByRole', 'editableUntil', 'approvedAt', 'approvedBy', 'declinedAt', 'declinedBy'];
const appointmentDbColumns = ['profile_id', 'service_id', 'dentist_id', 'name', 'date_of_birth', 'guardian_contact', 'medical_issue', 'emergency_level', 'duration', 'appointment_date', 'appointment_time', 'status', 'requested_by_role', 'editable_until', 'approved_at', 'approved_by', 'declined_at', 'declined_by'];
const appointmentStatuses = new Set(['pending', 'approved', 'declined', 'archived']);
const appointmentEditWindowMs = 24 * 60 * 60 * 1000;

const dateOnly = (value) => value ? (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10) : '';
const camelProfile = (row) => ({
  id: row.id,
  userId: row.user_id,
  firstName: row.first_name || '',
  lastName: row.last_name || '',
  dateOfBirth: dateOnly(row.date_of_birth),
  gender: row.gender || '',
  phone: row.phone || '',
  email: row.email || '',
  address: row.address || '',
  profilePicture: row.profile_picture ? row.profile_picture.toString('base64') : '',
  profilePictureType: row.profile_picture_type || '',
  guardianName: row.guardian_name || '',
  guardianRelationship: row.guardian_relationship || '',
  guardianPhone: row.guardian_phone || '',
  emergencyContactName: row.emergency_contact_name || '',
  emergencyContactRelationship: row.emergency_contact_relationship || '',
  emergencyContactPhone: row.emergency_contact_phone || '',
  allergies: row.allergies || '',
  notes: row.notes || '',
  preferredContactMethod: row.preferred_contact_method || '',
  communicationPreference: row.communication_preference || '',
  language: row.language || '',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});
const camelAppointment = (row) => ({ ...row, userId: row.user_id, profileId: row.profile_id, serviceId: row.service_id, serviceName: row.service_name_snapshot || row.service_name || '', servicePrice: row.service_price_snapshot, dentistName: row.dentist_name_snapshot || '', dentistId: row.dentist_id ?? row.doctor_id, dateOfBirth: dateOnly(row.date_of_birth), guardianContact: row.guardian_contact, medicalIssue: row.medical_issue, emergencyLevel: row.emergency_level, date: dateOnly(row.appointment_date), time: String(row.appointment_time).slice(0, 5), requestedByRole: row.requested_by_role, editableUntil: row.editable_until, approvedAt: row.approved_at, approvedBy: row.approved_by, declinedAt: row.declined_at, declinedBy: row.declined_by, createdAt: row.created_at, updatedAt: row.updated_at });
const canManageAll = (req) => ['superadmin', 'admin', 'secretary'].includes(req.userRole);
const ownOrStaff = (req, userId) => canManageAll(req) || Boolean(userId && userId === req.auth.userId);
// A linked patient's account owns the record, even when staff made the booking.
// Only legacy appointments without a profile fall back to the booking account.
const appointmentOwner = `CASE WHEN a.profile_id IS NULL THEN a.user_id ELSE pp.user_id END`;
const appointmentWithOwner = `SELECT a.*, ${appointmentOwner} AS owner_user_id
  FROM appointments a LEFT JOIN patient_profiles pp ON pp.id = a.profile_id`;
const appointmentResponse = (row) => ({ ...camelAppointment(row), userId: row.owner_user_id });
const allowedProfilePictureTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const maxProfilePictureBytes = 2 * 1024 * 1024;
const profilePictureBody = express.raw({
  limit: maxProfilePictureBytes,
  type: (req) => allowedProfilePictureTypes.has(String(req.headers['content-type'] || '').split(';')[0]),
});

function validateFutureAppointment(date, time) {
  const appointmentAt = new Date(`${date || ''}T${time || ''}`);
  if (!date || !time || Number.isNaN(appointmentAt.getTime())) {
    const error = new Error('A valid appointment date and time are required');
    error.status = 400;
    throw error;
  }
  if (appointmentAt.getTime() <= Date.now()) {
    const error = new Error('Appointments must be scheduled for a future time');
    error.status = 400;
    throw error;
  }
}

const defaultClinicSettings = { workingDays: [1, 2, 3, 4, 5], openingTime: '08:00', closingTime: '17:00', daysOff: [] };
function arraySetting(value, fallback) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return value.split(',').map((item) => item.trim());
    }
  }
  return fallback;
}
function camelSettings(row) {
  if (!row) return defaultClinicSettings;
  const workingDays = arraySetting(row.working_days, defaultClinicSettings.workingDays)
    .map(Number)
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  const daysOff = arraySetting(row.days_off, []).map(String);
  return {
    workingDays: workingDays.length ? [...new Set(workingDays)] : defaultClinicSettings.workingDays,
    openingTime: String(row.opening_time || defaultClinicSettings.openingTime).slice(0, 5),
    closingTime: String(row.closing_time || defaultClinicSettings.closingTime).slice(0, 5),
    daysOff,
  };
}
async function getClinicSettings() {
  const result = await db.query('SELECT working_days, opening_time, closing_time, days_off FROM clinic_settings WHERE id = 1');
  return camelSettings(result.rows[0]);
}
function minutes(value) { const [hour, minute] = String(value || '').slice(0, 5).split(':').map(Number); return hour * 60 + minute; }
function isClinicOpen(date, time, duration, settings) {
  const day = new Date(`${date}T00:00:00`).getDay();
  if (!settings.workingDays.includes(day)) return 'The clinic is closed on this day';
  if (settings.daysOff.includes(date)) return 'The clinic is closed on this date';
  const start = minutes(time); const end = start + Number(duration);
  if (start < minutes(settings.openingTime) || end > minutes(settings.closingTime)) return `Appointments must fit within clinic hours (${settings.openingTime}–${settings.closingTime})`;
  return '';
}
async function ensureAppointmentAvailable({ date, time, duration, dentistId, excludeId }) {
  const settings = await getClinicSettings();
  const closedMessage = isClinicOpen(date, time, duration, settings);
  if (closedMessage) throw appointmentError(400, closedMessage);
  const result = await db.query(
    `SELECT id FROM appointments
     WHERE COALESCE(dentist_id, doctor_id::text) = $1 AND appointment_date = $2 AND status IN ('pending', 'approved')
       AND ($3::time < appointment_time + (duration || ' minutes')::interval)
       AND ($3::time + ($4 || ' minutes')::interval > appointment_time)
       AND ($5::varchar IS NULL OR id <> $5) LIMIT 1`,
    [dentistId, date, time, Number(duration), excludeId || null]
  );
  if (result.rowCount) throw appointmentError(409, 'That dentist is no longer available at this time. Please choose another time.');
}

function appointmentLocked(appointment) {
  if (appointment.status === 'approved') return true;
  const editableUntil = new Date(appointment.editable_until).getTime();
  return !Number.isFinite(editableUntil) || editableUntil <= Date.now();
}

function appointmentError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function requireUsableProfile(req, profileId) {
  if (!profileId) return req.auth.userId;
  const profile = await db.query('SELECT user_id FROM patient_profiles WHERE id = $1', [profileId]);
  if (!profile.rowCount) throw appointmentError(404, 'Profile not found');
  if (!ownOrStaff(req, profile.rows[0].user_id)) {
    throw appointmentError(403, 'You cannot use another patient\'s profile');
  }
  return profile.rows[0].user_id;
}

async function requireBookableService(serviceId, dentistId) {
  if (!serviceId || !dentistId) throw appointmentError(400, 'An active service and one of its dentists are required');
  const result = await db.query(
    `SELECT s.duration, p.doctor_id, p.user_id FROM services s JOIN (${directory}) p ON p.service_ids ? s.id
     WHERE s.id = $1 AND p.id = $2 AND s.status = 'active'`,
    [serviceId, dentistId]
  );
  if (!result.rowCount) throw appointmentError(400, 'This service is unavailable or cannot be booked with that dentist');
  return result.rows[0];
}

function appointmentValues(body, existing, req) {
  const isStaff = canManageAll(req);
  const bodyStatus = body.status || (existing ? existing.status : 'pending');
  if (!appointmentStatuses.has(bodyStatus)) throw appointmentError(400, 'Invalid appointment status');

  if (!isStaff && body.status && body.status !== (existing ? existing.status : 'pending')) {
    throw appointmentError(403, 'Only staff can change appointment status');
  }

  const values = appointmentColumns.map((column) => body[column] ?? (existing ? existing[appointmentDbColumns[appointmentColumns.indexOf(column)]] : null));
  const index = (column) => appointmentColumns.indexOf(column);

  // Workflow metadata is authoritative server state. A client may create and
  // edit a pending request, but can never turn it into an approved request.
  if (!isStaff) {
    values[index('status')] = existing ? existing.status : 'pending';
    values[index('requestedByRole')] = existing ? existing.requested_by_role : req.userRole;
    values[index('editableUntil')] = existing ? existing.editable_until : new Date(Date.now() + appointmentEditWindowMs).toISOString();
    values[index('approvedAt')] = existing ? existing.approved_at : null;
    values[index('approvedBy')] = existing ? existing.approved_by : null;
    values[index('declinedAt')] = existing ? existing.declined_at : null;
    values[index('declinedBy')] = existing ? existing.declined_by : null;
  } else if (bodyStatus === 'approved' && (!existing || existing.status !== 'approved')) {
    values[index('approvedAt')] = new Date().toISOString();
    values[index('approvedBy')] = req.auth.userId;
  } else if (bodyStatus === 'declined' && (!existing || existing.status !== 'declined')) {
    values[index('declinedAt')] = new Date().toISOString();
    values[index('declinedBy')] = req.auth.userId;
  }

  return values;
}

function profileValue(body, column) {
  if (column === 'profilePicture') {
    const value = body.profilePicture;
    if (!value) return null;
    const match = String(value).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/);
    const pictureType = match ? match[1] : body.profilePictureType;
    const base64 = match ? match[2] : String(value);

    if (!allowedProfilePictureTypes.has(pictureType)) {
      const error = new Error('Profile picture must be a JPEG, PNG, WebP, or GIF image');
      error.status = 400;
      throw error;
    }

    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length > maxProfilePictureBytes) {
      const error = new Error('Profile picture must be smaller than 2 MB');
      error.status = 400;
      throw error;
    }

    return buffer;
  }

  if (column === 'profilePictureType') {
    if (!body.profilePicture) return null;
    const match = String(body.profilePicture).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,/);
    return match ? match[1] : body.profilePictureType;
  }

  if (column === 'dateOfBirth') return body[column] || null;

  return body[column] ?? null;
}

function profileValues(body, existingProfile = null) {
  return profileColumns.map((column) => {
    if (existingProfile && column === 'profilePicture' && !Object.prototype.hasOwnProperty.call(body, 'profilePicture')) {
      return existingProfile.profile_picture || null;
    }

    if (existingProfile && column === 'profilePictureType' && !Object.prototype.hasOwnProperty.call(body, 'profilePicture')) {
      return existingProfile.profile_picture_type || null;
    }

    return profileValue(body, column);
  });
}

router.use(authenticate, syncUser);
router.get('/settings', async (req, res) => res.json(await getClinicSettings()));
router.put('/settings', requireRole('admin', 'superadmin'), async (req, res) => {
  const workingDays = [...new Set((req.body.workingDays || []).map(Number))].filter((day) => Number.isInteger(day) && day >= 0 && day <= 6).sort();
  const daysOff = [...new Set((req.body.daysOff || []).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)))].sort();
  const openingTime = String(req.body.openingTime || '').slice(0, 5); const closingTime = String(req.body.closingTime || '').slice(0, 5);
  if (!workingDays.length || !/^\d{2}:\d{2}$/.test(openingTime) || !/^\d{2}:\d{2}$/.test(closingTime) || minutes(openingTime) >= minutes(closingTime)) throw appointmentError(400, 'Choose at least one working day and valid opening and closing times');
  const result = await db.query('UPDATE clinic_settings SET working_days=$1, opening_time=$2, closing_time=$3, days_off=$4, updated_at=NOW() WHERE id=1 RETURNING working_days, opening_time, closing_time, days_off', [JSON.stringify(workingDays), openingTime, closingTime, JSON.stringify(daysOff)]);
  res.json(camelSettings(result.rows[0]));
});
router.get('/availability', async (req, res) => {
  const { date, dentistId, serviceId, excludeId } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !dentistId || !serviceId) throw appointmentError(400, 'Date, service, and dentist are required');
  const { duration } = await requireBookableService(serviceId, dentistId);
  const settings = await getClinicSettings();
  const closedMessage = isClinicOpen(date, settings.openingTime, 0, settings);
  if (closedMessage) return res.json({ duration, settings, availableTimes: [], unavailableReason: closedMessage });
  const result = await db.query("SELECT appointment_time, duration FROM appointments WHERE COALESCE(dentist_id, doctor_id::text)=$1 AND appointment_date=$2 AND status IN ('pending', 'approved') AND ($3::varchar IS NULL OR id <> $3)", [dentistId, date, excludeId || null]);
  const availableTimes = [];
  for (let start = minutes(settings.openingTime); start + duration <= minutes(settings.closingTime); start += 30) {
    const available = !result.rows.some((item) => start < minutes(item.appointment_time) + Number(item.duration) && start + duration > minutes(item.appointment_time));
    if (available) availableTimes.push(`${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`);
  }
  res.json({ duration, settings, availableTimes, unavailableReason: availableTimes.length ? '' : 'This dentist is fully booked on this day' });
});
router.get('/profiles', async (req, res) => {
  const result = await db.query(canManageAll(req) ? 'SELECT * FROM patient_profiles ORDER BY created_at DESC' : 'SELECT * FROM patient_profiles WHERE user_id = $1 ORDER BY created_at DESC', canManageAll(req) ? [] : [req.auth.userId]);
  res.json(result.rows.map(camelProfile));
});
router.post('/profiles', async (req, res) => {
  const id = req.body.id;
  if (!id) return res.status(400).json({ error: 'Profile ID is required' });
  const values = profileValues(req.body);
  const result = await db.query(`INSERT INTO patient_profiles (id, user_id, ${profileDbColumns.join(', ')}) VALUES ($1, $2, ${profileColumns.map((_, i) => `$${i + 3}`).join(', ')}) RETURNING *`, [id, req.auth.userId, ...values]);
  res.status(201).json(camelProfile(result.rows[0]));
});
router.put('/profiles/:id/profile-picture', profilePictureBody, async (req, res) => {
  const contentType = String(req.headers['content-type'] || '').split(';')[0];
  console.log('[profile-picture] upload request', {
    profileId: req.params.id,
    userId: req.auth?.userId,
    contentType,
    isBuffer: Buffer.isBuffer(req.body),
    bytes: Buffer.isBuffer(req.body) ? req.body.length : 0,
  });
  if (!allowedProfilePictureTypes.has(contentType)) return res.status(400).json({ error: 'Profile picture must be a JPEG, PNG, WebP, or GIF image' });
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Profile picture file is required' });
  if (req.body.length > maxProfilePictureBytes) return res.status(400).json({ error: 'Profile picture must be smaller than 2 MB' });

  const existing = await db.query('SELECT user_id FROM patient_profiles WHERE id = $1', [req.params.id]);
  if (!existing.rowCount) return res.status(404).json({ error: 'Profile not found' });
  if (!ownOrStaff(req, existing.rows[0].user_id)) return res.status(403).json({ error: 'Insufficient permissions' });

  const result = await db.query('UPDATE patient_profiles SET profile_picture = $1, profile_picture_type = $2, updated_at = NOW() WHERE id = $3 RETURNING *', [req.body, contentType, req.params.id]);
  console.log('[profile-picture] upload saved', {
    profileId: req.params.id,
    rowCount: result.rowCount,
    storedType: result.rows[0]?.profile_picture_type || '',
    storedBytes: result.rows[0]?.profile_picture?.length || 0,
  });
  res.json(camelProfile(result.rows[0]));
});
router.delete('/profiles/:id/profile-picture', async (req, res) => {
  console.log('[profile-picture] delete request', {
    profileId: req.params.id,
    userId: req.auth?.userId,
  });
  const existing = await db.query('SELECT user_id FROM patient_profiles WHERE id = $1', [req.params.id]);
  if (!existing.rowCount) return res.status(404).json({ error: 'Profile not found' });
  if (!ownOrStaff(req, existing.rows[0].user_id)) return res.status(403).json({ error: 'Insufficient permissions' });

  const result = await db.query('UPDATE patient_profiles SET profile_picture = NULL, profile_picture_type = NULL, updated_at = NOW() WHERE id = $1 RETURNING *', [req.params.id]);
  console.log('[profile-picture] deleted', {
    profileId: req.params.id,
    rowCount: result.rowCount,
  });
  res.json(camelProfile(result.rows[0]));
});
router.put('/profiles/:id', async (req, res) => {
  const existing = await db.query('SELECT user_id, profile_picture, profile_picture_type FROM patient_profiles WHERE id = $1', [req.params.id]);
  if (!existing.rowCount) return res.status(404).json({ error: 'Profile not found' });
  if (!ownOrStaff(req, existing.rows[0].user_id)) return res.status(403).json({ error: 'Insufficient permissions' });
  const values = profileValues(req.body, existing.rows[0]);
  const assignments = profileDbColumns.map((column, i) => `${column} = $${i + 1}`).join(', ');
  const result = await db.query(`UPDATE patient_profiles SET ${assignments}, updated_at = NOW() WHERE id = $${values.length + 1} RETURNING *`, [...values, req.params.id]);
  res.json(camelProfile(result.rows[0]));
});
router.get('/appointments', async (req, res) => {
  const select = `SELECT a.*, ${appointmentOwner} AS owner_user_id, s.name AS service_name${canManageAll(req) ? `, ${billingColumns}` : ''}
    FROM appointments a LEFT JOIN patient_profiles pp ON pp.id = a.profile_id LEFT JOIN services s ON s.id = a.service_id ${canManageAll(req) ? billingJoins : ''}`;
  const result = await db.query(canManageAll(req) ? `${select} ORDER BY a.appointment_date, a.appointment_time` : `${select} WHERE ${appointmentOwner} = $1 ORDER BY a.appointment_date, a.appointment_time`, canManageAll(req) ? [] : [req.auth.userId]);
  res.json(result.rows.map(appointmentResponse));
});
router.post('/appointments', async (req, res) => {
  const id = req.body.id;
  if (!id) return res.status(400).json({ error: 'Appointment ID is required' });
  validateFutureAppointment(req.body.date, req.body.time);
  const ownerId = await requireUsableProfile(req, req.body.profileId);
  const provider = await requireBookableService(req.body.serviceId, req.body.dentistId);
  req.body.duration = Number(provider.duration);
  await ensureAppointmentAvailable({ ...req.body });
  const values = appointmentValues(req.body, null, req);
  values[appointmentColumns.indexOf('dentistId')] = provider.user_id;
  const result = await db.query(`INSERT INTO appointments (id, user_id, doctor_id, ${appointmentDbColumns.join(', ')}) VALUES ($1, $2, $3, ${appointmentColumns.map((_, i) => `$${i + 4}`).join(', ')}) RETURNING *`, [id, ownerId, provider.doctor_id, ...values]);
  res.status(201).json(camelAppointment(result.rows[0]));
});
router.put('/appointments/:id', async (req, res) => {
  const existing = await db.query(`${appointmentWithOwner} WHERE a.id = $1`, [req.params.id]);
  if (!existing.rowCount) return res.status(404).json({ error: 'Appointment not found' });
  if (!ownOrStaff(req, existing.rows[0].owner_user_id)) return res.status(403).json({ error: 'Insufficient permissions' });
  if (appointmentLocked(existing.rows[0])) return res.status(403).json({ error: 'Approved or expired appointments cannot be edited' });
  const date = req.body.date ?? dateOnly(existing.rows[0].appointment_date);
  const time = req.body.time ?? String(existing.rows[0].appointment_time).slice(0, 5);
  validateFutureAppointment(date, time);
  const profileId = req.body.profileId ?? existing.rows[0].profile_id;
  const ownerId = profileId ? await requireUsableProfile(req, profileId) : existing.rows[0].owner_user_id;
  const provider = await requireBookableService(req.body.serviceId ?? existing.rows[0].service_id, req.body.dentistId ?? existing.rows[0].dentist_id ?? existing.rows[0].doctor_id);
  req.body.duration = Number(provider.duration);
  await ensureAppointmentAvailable({ date, time, duration: req.body.duration, dentistId: req.body.dentistId ?? existing.rows[0].dentist_id ?? existing.rows[0].doctor_id, excludeId: existing.rows[0].id });
  const values = appointmentValues(req.body, existing.rows[0], req);
  values[appointmentColumns.indexOf('dentistId')] = provider.user_id;
  const assignments = appointmentDbColumns.map((column, i) => `${column} = $${i + 1}`).join(', ');
  const result = await db.query(`UPDATE appointments SET ${assignments}, doctor_id = $${values.length + 1}, user_id = $${values.length + 2}, updated_at = NOW() WHERE id = $${values.length + 3} RETURNING *`, [...values, provider.doctor_id, ownerId, req.params.id]);
  res.json(appointmentResponse({ ...result.rows[0], owner_user_id: ownerId }));
});
router.delete('/appointments/:id', async (req, res) => {
  const existing = await db.query(`${appointmentWithOwner} WHERE a.id = $1`, [req.params.id]);
  if (!existing.rowCount) return res.status(404).json({ error: 'Appointment not found' });
  if (!ownOrStaff(req, existing.rows[0].owner_user_id)) return res.status(403).json({ error: 'Insufficient permissions' });
  const billing = await db.query('SELECT appointment_id FROM appointment_charges WHERE appointment_id=$1', [req.params.id]);
  if (billing.rowCount) return res.status(409).json({ error: 'Appointments with billing history cannot be deleted' });
  if (appointmentLocked(existing.rows[0])) return res.status(403).json({ error: 'Approved or expired appointments cannot be deleted' });
  try {
    await db.query('DELETE FROM appointments WHERE id = $1 RETURNING id', [req.params.id]);
  } catch (error) {
    if (['23503', '23001'].includes(error.code) && error.constraint === 'appointment_charges_appointment_id_fkey') {
      return res.status(409).json({ error: 'Appointments with billing history cannot be deleted' });
    }
    throw error;
  }
  res.json({ success: true });
});

router.get('/admin/database', requireRole('admin', 'superadmin'), async (req, res) => {
  const tables = await db.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
  const names = tables.rows.map(({ tablename }) => tablename);
  const table = req.query.table || names[0];
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) return res.status(400).json({ error: 'Invalid page' });
  if (!table) return res.json({ tables: names, table: null, records: [], page, hasMore: false });
  if (!names.includes(table)) return res.status(400).json({ error: 'Unknown table' });
  // Only allow catalog-listed tables and quote every identifier. Never fetch photo blobs.
  const quote = (name) => '"' + name.replaceAll('"', '""') + '"';
  const columns = await db.query(`SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = $1 AND data_type <> 'bytea'
    ORDER BY ordinal_position`, [table]);
  const primaryKey = await db.query(`SELECT a.attname FROM pg_index i
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
    WHERE i.indrelid = $1::regclass AND i.indisprimary ORDER BY a.attnum`, [`public.${quote(table)}`]);
  const selection = columns.rows.map(({ column_name }) => quote(column_name)).join(', ');
  const order = primaryKey.rows.length ? primaryKey.rows.map(({ attname }) => `${quote(attname)} DESC`).join(', ') : 'ctid DESC';
  const result = await db.query(`SELECT ${selection || 'NULL AS empty'} FROM public.${quote(table)} ORDER BY ${order} LIMIT $1 OFFSET $2`, [51, (page - 1) * 50]);
  res.json({ tables: names, table, records: result.rows.slice(0, 50), page, hasMore: result.rows.length > 50 });
});

return router;
}

module.exports = createRecordsRouter(require('../db'), require('../middleware/auth'));
module.exports.createRecordsRouter = createRecordsRouter;
