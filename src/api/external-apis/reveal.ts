
import { Request, Response } from 'express';
import { getDecryptedConfig } from '../../services/external-api-service';
import { query } from '../../db';

export const revealExternalApiConfigHandler = async (req: Request, res: Response) => {
    try {
        const configId = req.params.configId as string;
        const userId = req.user!.user_id;

        // 1. Verify Ownership
        const ownershipCheck = await query(
            'SELECT id FROM external_api_configs WHERE id = $1 AND user_id = $2',
            [configId, userId]
        );

        if (ownershipCheck.rows.length === 0) {
            return res.status(404).json({ success: false, error: 'Configuration not found or unauthorized' });
        }

        // 2. Get Decrypted Config
        const secrets = await getDecryptedConfig(configId);

        if (!secrets) {
            return res.status(500).json({ success: false, error: 'Failed to retrieve secrets' });
        }

        // 3. Return Secrets
        res.json({
            success: true,
            secrets
        });

    } catch (error) {
        console.error('Error revealing config:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
};
