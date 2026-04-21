-- Add external_api_config_id to tools table
ALTER TABLE tools
ADD COLUMN IF NOT EXISTS external_api_config_id UUID REFERENCES external_api_configs(id) ON DELETE
SET NULL;
-- Index for foreign key
CREATE INDEX IF NOT EXISTS idx_tools_external_api_config_id ON tools(external_api_config_id);