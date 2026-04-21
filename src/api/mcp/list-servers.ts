/**
 * List MCP Servers Handler
 * GET /api/mcp/servers
 */

import { Request, Response } from 'express';
import { query } from '../../db';

export async function listServersHandler(req: Request, res: Response) {
    try {
        const userId = req.user?.user_id;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        // Fetch servers for the user
        const result = await query(
            'SELECT id, name, created_at, api_key_hash FROM mcp_servers WHERE user_id = $1 ORDER BY created_at DESC',
            [userId]
        );


        // Get runtime server URL from environment or use default
        const runtimeUrl = process.env.RUNTIME_SERVER_URL || 'http://localhost:3001/sse';

        res.json({
            success: true,
            runtimeUrl,
            servers: result.rows.map(server => ({
                id: server.id,
                name: server.name,
                created_at: server.created_at,
                // Don't return full hash, but maybe a boolean indicating if key exists
                has_api_key: !!server.api_key_hash
            }))
        });
    } catch (error) {
        console.error('Error listing servers:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}
