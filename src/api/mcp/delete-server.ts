/**
 * Delete MCP Server Handler
 * Handles DELETE /api/mcp/servers/:serverId
 */

import { Request, Response } from 'express';
import { deleteMCPServer } from '../../services/mcp-server-service';

export async function deleteServerHandler(req: Request, res: Response) {
    try {
        const userId = req.user?.user_id;
        const { serverId } = req.params;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const success = await deleteMCPServer(serverId as string, userId);

        if (!success) {
            return res.status(404).json({ error: 'Server not found or unauthorized' });
        }

        res.json({
            success: true,
            message: 'Server deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting server:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}
