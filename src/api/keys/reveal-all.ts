/**
 * Reveal All API Keys Endpoint
 * GET /api/keys/reveal-all - Retrieve all API keys for user's servers
 * Used for auto-syncing keys to localStorage on Connect page
 */

import { Request, Response } from 'express';
import { getMCPServersByUser } from '../../services/mcp-server-service';
import { decrypt } from '../../services/encryption-service';

export const revealAllKeysHandler = async (req: Request, res: Response) => {
    try {
        const userId = req.user!.user_id;

        // 1. Get all servers for this user
        const servers = await getMCPServersByUser(userId);

        // 2. Decrypt keys for servers that have encrypted_api_key
        const keys: Array<{ serverId: string; apiKey: string }> = [];

        for (const server of servers) {
            if (server.encrypted_api_key) {
                try {
                    const apiKey = decrypt(server.encrypted_api_key);
                    keys.push({
                        serverId: server.id,
                        apiKey
                    });
                } catch (e) {
                    console.error(`Failed to decrypt key for server ${server.id}:`, e);
                    // Skip this server but continue with others
                }
            }
        }

        res.json({
            success: true,
            keys
        });

    } catch (error) {
        console.error('Error revealing all keys:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
};
