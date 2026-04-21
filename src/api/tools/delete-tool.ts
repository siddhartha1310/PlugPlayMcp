/**
 * Delete Tool API Endpoint
 * DELETE /api/tools/:toolId - Delete a tool
 */

import { Request, Response } from 'express';
import { deleteTool, getToolById } from '../../services/tool-service';
import { getMCPServerById } from '../../services/mcp-server-service';
import { sendNotification } from '../../runtime/mcp-server';

export async function deleteToolHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const { toolId } = req.params as { toolId: string };

        // 1. Get tool to find its server
        const tool = await getToolById(toolId);
        if (!tool) {
            res.status(404).json({ success: false, error: 'Tool not found' });
            return;
        }

        // 2. Verify server ownership
        const server = await getMCPServerById(tool.server_id);
        if (!server || server.user_id !== req.user.user_id) {
            res.status(403).json({ success: false, error: 'You do not have permission to delete this tool' });
            return;
        }

        // 3. Delete
        const success = await deleteTool(toolId, tool.server_id);

        if (success) {
            // Notify active clients
            try {
                sendNotification(tool.server_id, 'notifications/tools/list_changed');
            } catch (err) {
                console.error('Failed to send notification:', err);
            }

            res.json({ success: true, message: 'Tool deleted successfully' });
        } else {
            res.status(500).json({ success: false, error: 'Failed to delete tool' });
        }

    } catch (error) {
        console.error('Delete tool error:', error);
        res.status(500).json({ success: false, error: 'Failed to delete tool' });
    }
}
