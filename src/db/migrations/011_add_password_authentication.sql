-- Migration 011: Add Email/Password Authentication Support
-- Make google_id nullable and add password_hash column
-- Make google_id nullable (allow non-Google users)
ALTER TABLE users
ALTER COLUMN google_id DROP NOT NULL;
-- Add password_hash column for email/password authentication
ALTER TABLE users
ADD COLUMN IF NOT EXISTS password_hash TEXT;
-- Ensure email is unique (required for email/password login)
-- Note: This may already exist, but adding IF NOT EXISTS equivalent via DO block
DO $$ BEGIN IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_email_key'
) THEN
ALTER TABLE users
ADD CONSTRAINT users_email_key UNIQUE (email);
END IF;
END $$;