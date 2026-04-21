-- Add http_method column to tools table
ALTER TABLE tools
ADD COLUMN IF NOT EXISTS http_method TEXT NOT NULL DEFAULT 'GET';
-- Update Tool interface requirement: method should be one of GET, POST, PUT, DELETE, PATCH
-- We won't add a hard check constraint yet to keep it flexible, but will enforce in API layer.