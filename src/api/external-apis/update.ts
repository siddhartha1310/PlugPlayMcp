/**
 * Update External API Config Endpoint
 * PUT /api/external-apis/:configId
 */

import { Request, Response } from 'express';
import { updateExternalApiConfig } from '../../services/external-api-service';

export async function updateExternalApiHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const { configId } = req.params as { configId: string };
        const { name, headers } = req.body;

        const updated = await updateExternalApiConfig(configId, req.user.user_id, { name, headers });

        if (updated) {
            res.json({ success: true, config: updated });
        } else {
            res.status(404).json({ success: false, error: 'Configuration not found' });
        }

    } catch (error) {
        console.error('Update external config error:', error);
        res.status(500).json({ success: false, error: 'Failed to update configuration' });
    }
}
