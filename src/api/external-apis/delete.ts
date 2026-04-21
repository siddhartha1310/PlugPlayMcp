/**
 * Delete External API Config Endpoint
 * DELETE /api/external-apis/:configId
 */

import { Request, Response } from 'express';
import { deleteExternalApiConfig } from '../../services/external-api-service';

export async function deleteExternalApiHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, error: 'User not authenticated' });
            return;
        }

        const { configId } = req.params as { configId: string };
        const success = await deleteExternalApiConfig(configId, req.user.user_id);

        if (success) {
            res.json({ success: true, message: 'Configuration deleted' });
        } else {
            res.status(404).json({ success: false, error: 'Configuration not found' });
        }

    } catch (error) {
        console.error('Delete external config error:', error);
        res.status(500).json({ success: false, error: 'Failed to delete configuration' });
    }
}
