/**
 * Create MCP Server API Endpoint
 * POST /api/mcp/servers - Create a new MCP server
 */

import { Request, Response } from 'express';
import { createMCPServer } from '../../services/mcp-server-service';

interface CreateServerRequest {
    name: string;
    apiKeyHash?: string;
}

/**
 * POST /api/mcp/servers
 * Create a new MCP server for the authenticated user
 */
export async function createServerHandler(req: Request, res: Response): Promise<void> {
    try {
        // Check if user is authenticated (middleware should ensure this)
        if (!req.user) {
            res.status(401).json({
                success: false,
                error: 'User not authenticated',
            });
            return;
        }

        const { name, apiKeyHash } = req.body as CreateServerRequest;

        // Validate input
        if (!name || name.trim().length === 0) {
            res.status(400).json({
                success: false,
                error: 'Server name is required',
            });
            return;
        }

        // Create MCP server
        const server = await createMCPServer(
            req.user.user_id,
            name.trim(),
            apiKeyHash || null
        );

        // Return created server
        res.status(201).json({
            success: true,
            server: {
                id: server.id,
                user_id: server.user_id,
                name: server.name,
                created_at: server.created_at,
            },
        });
    } catch (error) {
        console.error('Create MCP server error:', error);

        res.status(500).json({
            success: false,
            error: 'Failed to create MCP server',
        });
    }
}
