/**
 * Generate API Key Endpoint
 * POST /api/mcp/servers/:serverId/api-key - Generate API key for server
 */

import { Request, Response } from 'express';
import { generateAndStoreAPIKey } from '../../services/mcp-server-service';

/**
 * POST /api/mcp/servers/:serverId/api-key
 * Generate API key for MCP server (requires ownership)
 */
export async function generateAPIKeyHandler(req: Request, res: Response): Promise<void> {
    try {
        // Check if user is authenticated
        if (!req.user) {
            res.status(401).json({
                success: false,
                error: 'User not authenticated',
            });
            return;
        }

        const { serverId } = req.params;

        // Validate server ID
        if (!serverId || typeof serverId !== 'string') {
            res.status(400).json({
                success: false,
                error: 'Server ID is required',
            });
            return;
        }

        // Generate and store API key
        const result = await generateAndStoreAPIKey(serverId as string, req.user.user_id);

        // Return plain API key (shown only once)
        res.status(200).json({
            success: true,
            message: 'API key generated successfully. Save this key - it will not be shown again.',
            apiKey: result.apiKey,
            server: {
                id: result.server.id,
                name: result.server.name,
                created_at: result.server.created_at,
            },
        });
    } catch (error) {
        console.error('Generate API key error:', error);

        if (error instanceof Error) {
            if (error.message.includes('not found')) {
                res.status(404).json({
                    success: false,
                    error: 'Server not found',
                });
                return;
            }
            if (error.message.includes('Unauthorized')) {
                res.status(403).json({
                    success: false,
                    error: 'You do not have permission to generate API keys for this server',
                });
                return;
            }
        }

        res.status(500).json({
            success: false,
            error: 'Failed to generate API key',
        });
    }
}
