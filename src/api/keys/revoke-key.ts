/**
 * Revoke API Key Endpoint
 * POST /api/keys/:serverId/revoke - Revoke a key
 */

import { Request, Response } from 'express';
import { revokeAPIKey } from '../../services/mcp-server-service';

export async function revokeKeyHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const { serverId } = req.params as { serverId: string };
        const success = await revokeAPIKey(serverId, req.user.user_id);

        if (success) {
            res.json({ success: true, message: 'API key revoked successfully' });
        } else {
            res.status(404).json({ success: false, error: 'Server not found or unauthorized' });
        }

    } catch (error) {
        console.error('Revoke key error:', error);
        res.status(500).json({ success: false, error: 'Failed to revoke API key' });
    }
}
