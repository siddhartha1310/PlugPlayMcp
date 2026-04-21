/**
 * List External API Configs Endpoint
 * GET /api/external-apis
 */

import { Request, Response } from 'express';
import { listExternalApiConfigs } from '../../services/external-api-service';

export async function listExternalApisHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const configs = await listExternalApiConfigs(req.user.user_id);

        res.json({ success: true, configs });

    } catch (error) {
        console.error('List external configs error:', error);
        res.status(500).json({ success: false, error: 'Failed to list configurations' });
    }
}
