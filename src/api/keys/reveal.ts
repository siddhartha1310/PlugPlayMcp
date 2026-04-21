
import { Request, Response } from 'express';
import { getMCPServerById } from '../../services/mcp-server-service';
import { decrypt } from '../../services/encryption-service';

export const revealServerKeyHandler = async (req: Request, res: Response) => {
    try {
        const serverId = req.params.serverId as string;
        const userId = req.user!.user_id;

        // 1. Verify Ownership
        const server = await getMCPServerById(serverId);

        if (!server) {
            return res.status(404).json({ success: false, error: 'Server not found' });
        }

        if (server.user_id !== userId) {
            return res.status(403).json({ success: false, error: 'Unauthorized' });
        }

        // 2. Check for Encrypted Key
        if (!server.encrypted_api_key) {
            return res.status(400).json({ success: false, error: 'Key not found or is in legacy hash format' });
        }

        // 3. Decrypt
        try {
            const apiKey = decrypt(server.encrypted_api_key);

            res.json({
                success: true,
                apiKey
            });
        } catch (e) {
            console.error('Decryption failed:', e);
            res.status(500).json({ success: false, error: 'Failed to decrypt key' });
        }

    } catch (error) {
        console.error('Error revealing server key:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
};
