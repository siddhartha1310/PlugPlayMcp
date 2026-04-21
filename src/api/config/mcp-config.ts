/**
 * MCP Client Configuration Generator
 * Generates standard MCP client configuration JSON for any MCP-compatible client
 * (Claude Desktop, Antigravity, Cline, etc.)
 */

import { Request, Response } from 'express';
import { query } from '../../db';

/**
 * GET /api/config/mcp/:serverId?apiKey=<key>
 * Generates MCP client configuration JSON for the specified server
 * 
 * Note: API key must be provided as query parameter since it's stored as a hash
 * and cannot be retrieved from the database
 */
export async function getMCPConfig(req: Request, res: Response) {
    try {
        const { serverId } = req.params;
        const { apiKey } = req.query;

        if (!apiKey || typeof apiKey !== 'string') {
            return res.status(400).json({ error: 'API key is required as query parameter: ?apiKey=<key>' });
        }

        // Fetch server details
        const serverResult = await query(
            'SELECT id, name, user_id FROM mcp_servers WHERE id = $1',
            [serverId]
        );

        if (serverResult.rows.length === 0) {
            return res.status(404).json({ error: 'MCP server not found' });
        }

        const server = serverResult.rows[0];

        // Get runtime server URL from environment or use default
        const runtimeUrl = process.env.RUNTIME_SERVER_URL || 'http://localhost:3001/sse';

        // Generate MCP client configuration
        const config = {
            mcpServers: {
                [server.name]: {
                    url: runtimeUrl,
                    headers: {
                        Authorization: `Bearer ${apiKey}`
                    }
                }
            }
        };

        res.json(config);
    } catch (error) {
        console.error('Error generating MCP config:', error);
        res.status(500).json({ error: 'Failed to generate MCP configuration' });
    }
}
