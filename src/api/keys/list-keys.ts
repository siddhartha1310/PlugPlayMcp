/**
 * List API Keys Endpoint
 * GET /api/keys - List all API keys with status
 */

import { Request, Response } from 'express';
import { getAllAPIKeys } from '../../services/mcp-server-service';

export async function listKeysHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const keys = await getAllAPIKeys(req.user.user_id);

        res.json({
            success: true,
            keys
        });

    } catch (error) {
        console.error('List keys error:', error);
        res.status(500).json({ success: false, error: 'Failed to list API keys' });
    }
}
