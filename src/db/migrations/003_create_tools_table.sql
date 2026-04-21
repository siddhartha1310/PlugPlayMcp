-- Create tools table
CREATE TABLE IF NOT EXISTS tools (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    server_id UUID NOT NULL REFERENCES mcp_servers(id) ON DELETE CASCADE,
    tool_name TEXT NOT NULL,
    description TEXT NOT NULL,
    input_schema JSONB NOT NULL,
    url_template TEXT NOT NULL,
    response_filter JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    -- Ensure tool_name is unique per server
    CONSTRAINT unique_tool_per_server UNIQUE (server_id, tool_name)
);
-- Create index on server_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_tools_server_id ON tools(server_id);