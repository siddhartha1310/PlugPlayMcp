/**
 * Tool Service
 * Handles tool-related database operations
 */

import { query } from '../db';

export interface Tool {
    id: string;
    server_id: string;
    tool_name: string;
    description: string;
    input_schema: object | null;
    url_template: string;
    http_method: string;
    response_filter: any | null;
    external_api_config_id: string | null;
    created_at: Date;
}

/**
 * Create a new tool for an MCP server
 * @param serverId - Server UUID
 * @param name - Tool name
 * @param description - Tool description
 * @param urlTemplate - URL template string
 * @param httpMethod - HTTP Method (optional, default GET)
 * @param inputSchema - JSON schema for inputs (optional)
 * @param responseFilter - Response filter (optional)
 * @param externalApiConfigId - External API Config ID (optional)
 * @returns Created tool object
 */
export async function createTool(
    serverId: string,
    name: string,
    description: string,
    urlTemplate: string,
    httpMethod: string = 'GET',
    inputSchema: object | null = null,
    responseFilter: any | null = null,
    externalApiConfigId: string | null = null
): Promise<Tool> {
    const result = await query<Tool>(
        `INSERT INTO tools (server_id, tool_name, description, input_schema, url_template, http_method, response_filter, external_api_config_id) 
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
     RETURNING *`,
        [serverId, name, description, inputSchema, urlTemplate, httpMethod, responseFilter, externalApiConfigId]
    );

    console.log(`Tool created: ${name} for server ${serverId}`);
    return result.rows[0];
}

/**
 * Update tool details
 * @param toolId - Tool UUID
 * @param serverId - Server UUID (for ownership verification)
 * @param updates - Object containing fields to update
 * @returns Updated tool or null if not found/unauthorized
 */
export async function updateTool(
    toolId: string,
    serverId: string,
    updates: {
        tool_name?: string;
        description?: string;
        url_template?: string;
        http_method?: string;
        input_schema?: object | null;
        response_filter?: any | null;
        external_api_config_id?: string | null;
    }
): Promise<Tool | null> {
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    // Helper to conditionally add fields
    const addField = (col: string, val: any) => {
        if (val !== undefined) {
            fields.push(`${col} = $${idx++}`);
            values.push(val);
        }
    };

    addField('tool_name', updates.tool_name);
    addField('description', updates.description);
    addField('url_template', updates.url_template);
    addField('http_method', updates.http_method);
    addField('input_schema', updates.input_schema);
    addField('response_filter', updates.response_filter);
    addField('external_api_config_id', updates.external_api_config_id);

    if (fields.length === 0) return null; // Nothing to update

    values.push(toolId);
    values.push(serverId);

    const result = await query<Tool>(
        `UPDATE tools 
         SET ${fields.join(', ')}
         WHERE id = $${idx++} AND server_id = $${idx++}
         RETURNING *`,
        values
    );

    return result.rows.length > 0 ? result.rows[0] : null;
}


/**
 * Get all tools for an MCP server
 * @param serverId - Server UUID
 * @returns Array of tools
 */
export async function getToolsByServer(serverId: string): Promise<Tool[]> {
    const result = await query<Tool>(
        'SELECT * FROM tools WHERE server_id = $1 ORDER BY created_at DESC',
        [serverId]
    );

    return result.rows;
}

/**
 * Get tool by ID
 * @param toolId - Tool UUID
 * @returns Tool or null if not found
 */
export async function getToolById(toolId: string): Promise<Tool | null> {
    const result = await query<Tool>(
        'SELECT * FROM tools WHERE id = $1',
        [toolId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
}

/**
 * Delete tool
 * @param toolId - Tool UUID
 * @param serverId - Server UUID (for ownership verification)
 * @returns true if deleted, false if not found
 */
export async function deleteTool(
    toolId: string,
    serverId: string
): Promise<boolean> {
    const result = await query(
        'DELETE FROM tools WHERE id = $1 AND server_id = $2',
        [toolId, serverId]
    );

    return result.rowCount !== null && result.rowCount > 0;
}
