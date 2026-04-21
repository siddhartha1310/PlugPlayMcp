-- Make api_key_hash nullable (API key generation is in spec 011)
ALTER TABLE mcp_servers
ALTER COLUMN api_key_hash DROP NOT NULL;