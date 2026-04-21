-- Create external_api_configs table
CREATE TABLE IF NOT EXISTS external_api_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    encrypted_headers TEXT NOT NULL,
    -- JSON string of headers, encrypted
    created_at TIMESTAMP DEFAULT NOW()
);
-- Index for faster lookups by user
CREATE INDEX IF NOT EXISTS idx_external_api_configs_user_id ON external_api_configs(user_id);