-- Create tool_executions table
CREATE TABLE IF NOT EXISTS tool_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tool_id UUID NOT NULL REFERENCES tools(id) ON DELETE CASCADE,
    inputs JSONB NOT NULL,
    output JSONB,
    status TEXT NOT NULL,
    error_message TEXT,
    duration_ms INTEGER,
    created_at TIMESTAMP DEFAULT NOW()
);
-- Create index on tool_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_tool_executions_tool_id ON tool_executions(tool_id);
-- Create index on status for filtering by execution status
CREATE INDEX IF NOT EXISTS idx_tool_executions_status ON tool_executions(status);
-- Create index on created_at for time-based queries
CREATE INDEX IF NOT EXISTS idx_tool_executions_created_at ON tool_executions(created_at);