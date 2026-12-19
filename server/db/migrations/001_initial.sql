-- 1. Users (synced from Clerk on first authenticated request)
CREATE TABLE IF NOT EXISTS users (
  id         VARCHAR(255) PRIMARY KEY,            -- Clerk user ID
  username   VARCHAR(255),
  email      VARCHAR(255) UNIQUE NOT NULL,
  role       VARCHAR(50)  DEFAULT 'client',       -- 'superadmin' | 'admin' | 'secretary' | 'client'
  created_at TIMESTAMP    DEFAULT NOW()
);

-- Ensure existing installations get the new `username` column
ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(255);
-- Add a unique index for username if it doesn't exist
CREATE UNIQUE INDEX IF NOT EXISTS users_username_idx ON users(username);

-- One clinic-wide booking policy, managed from the admin panel.
CREATE TABLE IF NOT EXISTS clinic_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  working_days JSONB NOT NULL DEFAULT '[1,2,3,4,5]'::jsonb,
  opening_time TIME NOT NULL DEFAULT '08:00',
  closing_time TIME NOT NULL DEFAULT '17:00',
  days_off JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMP DEFAULT NOW()
);
INSERT INTO clinic_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Patient details are application data, not browser-local state.
CREATE TABLE IF NOT EXISTS patient_profiles (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name VARCHAR(255) NOT NULL DEFAULT '',
  last_name VARCHAR(255) NOT NULL DEFAULT '',
  date_of_birth DATE,
  gender VARCHAR(100), phone VARCHAR(100), email VARCHAR(255), address TEXT,
  profile_picture BYTEA, profile_picture_type VARCHAR(100),
  guardian_name VARCHAR(255), guardian_relationship VARCHAR(255), guardian_phone VARCHAR(100),
  emergency_contact_name VARCHAR(255), emergency_contact_relationship VARCHAR(255), emergency_contact_phone VARCHAR(100),
  allergies TEXT, notes TEXT, preferred_contact_method VARCHAR(100), communication_preference VARCHAR(100), language VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE patient_profiles ADD COLUMN IF NOT EXISTS profile_picture BYTEA;
ALTER TABLE patient_profiles ADD COLUMN IF NOT EXISTS profile_picture_type VARCHAR(100);

CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  profile_id VARCHAR(255) REFERENCES patient_profiles(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL, date_of_birth DATE, guardian_contact TEXT,
  medical_issue TEXT NOT NULL, emergency_level VARCHAR(50) NOT NULL,
  duration INTEGER NOT NULL, appointment_date DATE NOT NULL, appointment_time TIME NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending', requested_by_role VARCHAR(50),
  editable_until TIMESTAMPTZ, approved_at TIMESTAMP, approved_by VARCHAR(255),
  declined_at TIMESTAMP, declined_by VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW()
);

-- The bookable service catalog. Only active services are exposed to patients.
CREATE TABLE IF NOT EXISTS services (
  id VARCHAR(255) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(255) NOT NULL DEFAULT 'General Dentistry',
  description TEXT NOT NULL DEFAULT '',
  duration INTEGER NOT NULL CHECK (duration > 0),
  price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMP DEFAULT NOW(), updated_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE services ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';

-- A service can be provided by many dentists and a dentist can provide many services.
CREATE TABLE IF NOT EXISTS service_dentists (
  service_id VARCHAR(255) NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  dentist_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (service_id, dentist_id)
);

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS service_id VARCHAR(255) REFERENCES services(id) ON DELETE RESTRICT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS dentist_id VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL;

-- Doctor directory and scheduling. The legacy clinic is the existing clinic_settings row.
CREATE TABLE IF NOT EXISTS clinics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(255) NOT NULL,
  timezone VARCHAR(100) NOT NULL DEFAULT 'Asia/Beirut', status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO clinics (id, name) VALUES ('00000000-0000-4000-8000-000000000001', 'Main Clinic') ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS specialties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(160) NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '', active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id VARCHAR(255) UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  first_name VARCHAR(120) NOT NULL, last_name VARCHAR(120) NOT NULL, gender VARCHAR(10) CHECK (gender IS NULL OR gender IN ('male','female')), email VARCHAR(255), phone VARCHAR(100),
  profile_image_url TEXT NOT NULL DEFAULT '', license_number VARCHAR(160) NOT NULL, license_jurisdiction VARCHAR(160) NOT NULL DEFAULT 'default',
  specialty_id UUID REFERENCES specialties(id) ON DELETE SET NULL, years_of_experience INTEGER NOT NULL DEFAULT 0 CHECK (years_of_experience >= 0),
  bio TEXT NOT NULL DEFAULT '', status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  service_ids JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(service_ids) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (license_jurisdiction, license_number)
);
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS service_ids JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(service_ids) = 'array');
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS gender VARCHAR(10) CHECK(gender IS NULL OR gender IN ('male','female'));
CREATE TABLE IF NOT EXISTS doctor_clinics (
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE, clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (doctor_id, clinic_id)
);
CREATE TABLE IF NOT EXISTS doctor_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE, weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TIME NOT NULL, end_time TIME NOT NULL, CHECK (start_time < end_time), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS doctor_time_off (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  clinic_id UUID REFERENCES clinics(id) ON DELETE CASCADE, starts_at TIMESTAMPTZ NOT NULL, ends_at TIMESTAMPTZ NOT NULL,
  reason VARCHAR(500) NOT NULL DEFAULT '', CHECK (starts_at < ends_at), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS doctor_id UUID REFERENCES doctors(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS doctors_specialty_status_idx ON doctors(specialty_id, status);
CREATE INDEX IF NOT EXISTS doctor_clinics_clinic_idx ON doctor_clinics(clinic_id, doctor_id);
CREATE INDEX IF NOT EXISTS doctor_availability_lookup_idx ON doctor_availability(doctor_id, clinic_id, weekday);
CREATE INDEX IF NOT EXISTS doctor_time_off_lookup_idx ON doctor_time_off(doctor_id, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS appointments_doctor_date_idx ON appointments(doctor_id, appointment_date, appointment_time);

CREATE INDEX IF NOT EXISTS patient_profiles_user_id_idx ON patient_profiles(user_id);
CREATE INDEX IF NOT EXISTS appointments_user_id_idx ON appointments(user_id);
CREATE INDEX IF NOT EXISTS appointments_profile_id_idx ON appointments(profile_id);
CREATE INDEX IF NOT EXISTS appointments_service_id_idx ON appointments(service_id);
CREATE INDEX IF NOT EXISTS appointments_dentist_id_idx ON appointments(dentist_id);
CREATE INDEX IF NOT EXISTS service_dentists_dentist_id_idx ON service_dentists(dentist_id);

-- Additive billing migration; existing appointments remain unbilled.
CREATE TABLE IF NOT EXISTS appointment_charges (
  appointment_id VARCHAR(255) PRIMARY KEY REFERENCES appointments(id) ON DELETE RESTRICT,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  service_name TEXT NOT NULL,
  issued_date DATE NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS appointment_payments (
  id UUID PRIMARY KEY,
  appointment_id VARCHAR(255) NOT NULL REFERENCES appointment_charges(appointment_id) ON DELETE RESTRICT,
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  received_date DATE NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  voided_at TIMESTAMPTZ,
  voided_by VARCHAR(255),
  void_reason TEXT,
  CHECK ((voided_at IS NULL AND voided_by IS NULL AND void_reason IS NULL)
    OR (voided_at IS NOT NULL AND voided_by IS NOT NULL AND length(trim(void_reason)) > 0))
);
CREATE INDEX IF NOT EXISTS appointment_charges_date_idx ON appointment_charges(issued_date);
CREATE INDEX IF NOT EXISTS appointment_payments_appointment_idx ON appointment_payments(appointment_id);
CREATE INDEX IF NOT EXISTS appointment_payments_date_idx ON appointment_payments(received_date) WHERE voided_at IS NULL;

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS service_name_snapshot TEXT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS service_price_snapshot NUMERIC(10,2);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS dentist_name_snapshot TEXT;

CREATE OR REPLACE FUNCTION preserve_appointment_service() RETURNS trigger AS $$
DECLARE booked_service services%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.service_id IS DISTINCT FROM OLD.service_id THEN
    SELECT * INTO booked_service FROM services WHERE id = NEW.service_id FOR SHARE;
    IF NOT FOUND OR booked_service.status <> 'active' THEN
      RAISE EXCEPTION 'This service is unavailable for new bookings. Please choose another service.' USING ERRCODE = '23514';
    END IF;
    NEW.service_name_snapshot := booked_service.name;
    IF TG_OP = 'UPDATE' AND current_setting('app.service_transfer', true) = 'true' THEN
      NEW.service_price_snapshot := COALESCE(OLD.service_price_snapshot, booked_service.price);
    ELSE
      NEW.service_price_snapshot := booked_service.price;
    END IF;
    NEW.duration := booked_service.duration;
  ELSE
    NEW.service_name_snapshot := OLD.service_name_snapshot;
    NEW.service_price_snapshot := OLD.service_price_snapshot;
    NEW.duration := OLD.duration;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.dentist_id IS DISTINCT FROM OLD.dentist_id OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id THEN
    IF NEW.doctor_id IS NOT NULL THEN
      SELECT concat_ws(' ', first_name, last_name) INTO NEW.dentist_name_snapshot FROM doctors WHERE id = NEW.doctor_id;
    ELSE
      SELECT COALESCE(username, email) INTO NEW.dentist_name_snapshot FROM users WHERE id = NEW.dentist_id;
    END IF;
  ELSE
    NEW.dentist_name_snapshot := OLD.dentist_name_snapshot;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER appointment_service_history
BEFORE INSERT OR UPDATE ON appointments
FOR EACH ROW EXECUTE FUNCTION preserve_appointment_service();

CREATE TABLE IF NOT EXISTS service_transfers (
  id BIGSERIAL PRIMARY KEY,
  appointment_id VARCHAR(255) NOT NULL REFERENCES appointments(id) ON DELETE RESTRICT,
  from_service_id VARCHAR(255) NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  to_service_id VARCHAR(255) NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  from_service_name TEXT NOT NULL,
  to_service_name TEXT NOT NULL,
  transferred_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION protect_service_deactivation() RETURNS trigger AS $$
BEGIN
  IF NEW.status = 'inactive' AND EXISTS (
    SELECT 1 FROM appointments WHERE service_id = NEW.id AND status IN ('pending', 'approved')
    AND appointment_date + appointment_time >= LOCALTIMESTAMP
  ) THEN
    RAISE EXCEPTION 'Transfer upcoming appointments before deactivating this service.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE OR REPLACE TRIGGER service_deactivation_guard
BEFORE UPDATE OF status ON services
FOR EACH ROW EXECUTE FUNCTION protect_service_deactivation();

CREATE TABLE IF NOT EXISTS contact_enquiries (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', service TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
-- Additive upgrade of the existing contact inbox. No records are rewritten or removed.
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS favorite BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT '';
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'Contact Form';
CREATE INDEX IF NOT EXISTS contact_enquiries_created_idx ON contact_enquiries (created_at DESC, id);
CREATE INDEX IF NOT EXISTS contact_enquiries_status_idx ON contact_enquiries (archived, status, created_at DESC, id);
CREATE INDEX IF NOT EXISTS contact_enquiries_favorite_idx ON contact_enquiries (created_at DESC, id) WHERE favorite = TRUE;

CREATE INDEX IF NOT EXISTS contact_enquiries_search_idx ON contact_enquiries USING GIN ((name || ' ' || email || ' ' || message || ' ' || subject) public.gin_trgm_ops);
