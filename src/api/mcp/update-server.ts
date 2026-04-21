/**
 * Update MCP Server Handler
 * Handles PUT /api/mcp/servers/:serverId
 */

import { Request, Response } from 'express';
import { updateMCPServer } from '../../services/mcp-server-service';

export async function updateServerHandler(req: Request, res: Response) {
    try {
        const userId = req.user?.user_id;
        const { serverId } = req.params;
        const { name } = req.body;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        if (!name || typeof name !== 'string' || name.trim().length === 0) {
            return res.status(400).json({ error: 'Server name is required' });
        }

        const updatedServer = await updateMCPServer(serverId as string, userId, { name });

        if (!updatedServer) {
            return res.status(404).json({ error: 'Server not found or unauthorized' });
        }

        res.json({
            success: true,
            server: updatedServer
        });
    } catch (error) {
        console.error('Error updating server:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}
