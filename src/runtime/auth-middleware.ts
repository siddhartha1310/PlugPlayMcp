/**
 * Runtime Authentication Middleware
 * Validates API keys for runtime server access
 */

import { Request, Response, NextFunction } from 'express';
import { query } from '../db';

import { MCPServer } from '../services/mcp-server-service';

// Extend Express Request to include server context
declare global {
    namespace Express {
        interface Request {
            server?: MCPServer;
        }
    }
}

/**
 * Runtime authentication middleware
 * Validates API key from Authorization header
 */
export async function runtimeAuthMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        // Extract API key from Authorization header
        // Extract API key from Authorization header OR Query Param (for SSE callbacks)
        let apiKey = '';
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            apiKey = authHeader.substring(7);
        } else if (req.query.apiKey) {
            apiKey = req.query.apiKey as string;
        }

        if (!apiKey) {
            console.log(`[AUTH] Missing API key in request to ${req.path}`);
            res.status(401).json({ error: 'Missing or invalid Authorization header or apiKey param' });
            return;
        }

        // 1. Parse Key Format: mcp_sk_<ServerID>_<Random>
        const parts = apiKey.split('_');
        if (parts.length < 4 || parts[0] !== 'mcp' || parts[1] !== 'sk') {
            console.log(`[AUTH] Invalid API key format: ${apiKey.substring(0, 10)}...`);
            res.status(401).json({ error: 'Invalid API key format' });
            return;
        }

        const serverId = parts[2];

        // 2. Fetch Server by ID
        const result = await query(
            'SELECT * FROM mcp_servers WHERE id = $1',
            [serverId]
        );

        if (result.rows.length === 0) {
            console.log(`[AUTH] Server not found for ID: ${serverId}`);
            res.status(401).json({ error: 'Invalid API key (server not found)' });
            return;
        }

        const server = result.rows[0] as MCPServer;

        // 3. Verify Key
        if (!server.encrypted_api_key) {
            console.log(`[AUTH] Legacy key detected for server ${serverId}`);
            res.status(401).json({ error: 'API key not configured or legacy key used (please regenerate)' });
            return;
        }

        const { decrypt } = await import('../services/encryption-service');
        try {
            const decryptedKey = decrypt(server.encrypted_api_key);

            if (decryptedKey !== apiKey) {
                console.log(`[AUTH] Key mismatch for server ${serverId}`);
                res.status(401).json({ error: 'Invalid API key' });
                return;
            }
        } catch (e) {
            console.error('[AUTH] Decryption failed:', e);
            res.status(500).json({ error: 'Internal server error' });
            return;
        }

        // Attach server to request for downstream handlers
        req.server = server;

        // Continue to next middleware/handler
        next();
    } catch (error) {
        console.error('Runtime auth error:', error);
        res.status(500).json({
            error: 'Authentication error',
        });
    }
}
