/**
 * Create External API Config Endpoint
 * POST /api/external-apis
 */

import { Request, Response } from 'express';
import { createExternalApiConfig } from '../../services/external-api-service';

export async function createExternalApiHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const { name, headers } = req.body;

        if (!name || !headers || typeof headers !== 'object') {
            res.status(400).json({ success: false, error: 'Invalid name or headers' });
            return;
        }

        const config = await createExternalApiConfig(req.user.user_id, name, headers);

        res.json({ success: true, config });

    } catch (error) {
        console.error('Create external config error:', error);
        res.status(500).json({ success: false, error: 'Failed to create configuration' });
    }
}
