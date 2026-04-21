-- Add encrypted_api_key to mcp_servers
ALTER TABLE mcp_servers
ADD COLUMN IF NOT EXISTS encrypted_api_key TEXT;