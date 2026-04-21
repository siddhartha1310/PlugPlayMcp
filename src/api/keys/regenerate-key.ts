/**
 * Regenerate API Key Endpoint
 * POST /api/keys/:serverId/regenerate - Generate new key
 */

import { Request, Response } from 'express';
import { generateAndStoreAPIKey } from '../../services/mcp-server-service';

export async function regenerateKeyHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const { serverId } = req.params as { serverId: string };

        // This service method already checks ownership
        const { apiKey } = await generateAndStoreAPIKey(serverId, req.user.user_id);

        res.json({
            success: true,
            apiKey: apiKey // Return plain text key ONCE
        });

    } catch (error: any) {
        console.error('Regenerate key error:', error);
        if (error.message.includes('Unauthorized') || error.message.includes('not found')) {
            res.status(403).json({ success: false, error: error.message });
        } else {
            res.status(500).json({ success: false, error: 'Failed to regenerate API key' });
        }
    }
}
