-- Add timezone to users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'UTC';