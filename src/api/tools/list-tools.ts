/**
 * List Tools Handler
 * GET /api/tools
 */

import { Request, Response } from 'express';
import { query } from '../../db';

export async function listToolsHandler(req: Request, res: Response) {
    try {
        const userId = req.user?.user_id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        // Fetch all tools for servers owned by the user
        const result = await query(
            `SELECT 
                t.id, 
                t.tool_name as name, 
                t.description, 
                t.url_template,
                t.http_method,
                t.input_schema as "inputSchema",
                t.response_filter as "responseFilter",
                t.external_api_config_id,
                t.created_at, 
                t.server_id, 
                s.name as server_name 
             FROM tools t
             JOIN mcp_servers s ON t.server_id = s.id
             WHERE s.user_id = $1
             ORDER BY t.created_at DESC`,
            [userId]
        );

        console.log(`[DEBUG] Sending ${result.rows.length} tools for user ${userId}`);
        if (result.rows.length > 0) {
            console.log(`[DEBUG] Sample tools field check:`, {
                name: result.rows[0].name,
                url: result.rows[0].url_template,
                method: result.rows[0].http_method,
                schemaKeys: result.rows[0].inputSchema ? Object.keys(result.rows[0].inputSchema) : 'none',
                responseFilter: result.rows[0].responseFilter
            });
        }

        res.json({
            success: true,
            tools: result.rows
        });
    } catch (error) {
        console.error('Error listing tools:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}
