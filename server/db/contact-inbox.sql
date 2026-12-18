-- Additive upgrade of the existing contact inbox. No records are rewritten or removed.
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS favorite BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS subject TEXT NOT NULL DEFAULT '';
ALTER TABLE contact_enquiries ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'Contact Form';
CREATE INDEX IF NOT EXISTS contact_enquiries_created_idx ON contact_enquiries (created_at DESC, id);
CREATE INDEX IF NOT EXISTS contact_enquiries_status_idx ON contact_enquiries (archived, status, created_at DESC, id);
CREATE INDEX IF NOT EXISTS contact_enquiries_favorite_idx ON contact_enquiries (created_at DESC, id) WHERE favorite = TRUE;
