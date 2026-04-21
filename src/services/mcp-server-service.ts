/**
 * MCP Server Service
 * Handles MCP server-related database operations
 */

import { query } from '../db';

export interface MCPServer {
    id: string;
    user_id: string;
    name: string;
    api_key_hash: string | null; // Deprecated, kept for migration if needed
    encrypted_api_key: string | null;
    created_at: Date;
}

/**
 * Create a new MCP server for a user
 * @param userId - User UUID who owns the server
 * @param name - Server name
 * @param apiKeyHash - Hashed API key (optional for now)
 * @returns Created MCP server object
 */
export async function createMCPServer(
    userId: string,
    name: string,
    apiKeyHash: string | null = null
): Promise<MCPServer> {
    const result = await query<MCPServer>(
        `INSERT INTO mcp_servers (user_id, name, api_key_hash) 
     VALUES ($1, $2, $3) 
     RETURNING *`,
        [userId, name, apiKeyHash]
    );

    console.log(`MCP server created: ${name} for user ${userId}`);
    return result.rows[0];
}

/**
 * Generate and store API key for MCP server
 * @param serverId - Server UUID
 * @param userId - User UUID (for ownership verification)
 * @returns Object with plain API key (show once) and updated server
 */
export async function generateAndStoreAPIKey(
    serverId: string,
    userId: string
): Promise<{ apiKey: string; server: MCPServer }> {
    // Import services
    const { generateAPIKey } = await import('./api-key-service');
    const { encrypt } = await import('./encryption-service');

    // Verify ownership
    const server = await getMCPServerById(serverId);
    if (!server) {
        throw new Error('Server not found');
    }
    if (server.user_id !== userId) {
        throw new Error('Unauthorized: Server does not belong to user');
    }

    // Generate Key: mcp_sk_<ServerID>_<Random>
    const apiKey = generateAPIKey(serverId);

    // Encrypt the FULL key (so we can restore it exactly)
    // Actually we only need to verify the random part if we trust the ID, but for simplicity/security of "reveal", we store the full key encrypted.
    // Wait, if we reveal, we return the full key.
    // When we verify, we decrypt and compare.
    const encryptedKey = encrypt(apiKey);

    // Update server
    const result = await query<MCPServer>(
        'UPDATE mcp_servers SET encrypted_api_key = $1, api_key_hash = NULL WHERE id = $2 RETURNING *',
        [encryptedKey, serverId]
    );

    console.log(`API key generated for server ${serverId}`);

    return {
        apiKey,
        server: result.rows[0],
    };
}

/**
 * Get all MCP servers for a user
 * @param userId - User UUID
 * @returns Array of MCP servers
 */
export async function getMCPServersByUser(userId: string): Promise<MCPServer[]> {
    const result = await query<MCPServer>(
        'SELECT * FROM mcp_servers WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
    );

    return result.rows;
}

/**
 * Get MCP server by ID
 * @param serverId - Server UUID
 * @returns MCP server or null if not found
 */
export async function getMCPServerById(serverId: string): Promise<MCPServer | null> {
    const result = await query<MCPServer>(
        'SELECT * FROM mcp_servers WHERE id = $1',
        [serverId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
}

/**
 * Update MCP server details
 * @param serverId - Server UUID
 * @param userId - User UUID (for ownership verification)
 * @param updates - Object containing fields to update
 * @returns Updated MCPServer or null if not found/unauthorized
 */
export async function updateMCPServer(
    serverId: string,
    userId: string,
    updates: { name?: string }
): Promise<MCPServer | null> {
    const { name } = updates;

    const result = await query<MCPServer>(
        `UPDATE mcp_servers 
         SET name = COALESCE($1, name)
         WHERE id = $2 AND user_id = $3 
         RETURNING *`,
        [name, serverId, userId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
}

/**
 * Delete MCP server
 * @param serverId - Server UUID
 * @param userId - User UUID (for ownership verification)
 * @returns true if deleted, false if not found or not owned
 */
export async function deleteMCPServer(
    serverId: string,
    userId: string
): Promise<boolean> {
    const result = await query(
        'DELETE FROM mcp_servers WHERE id = $1 AND user_id = $2',
        [serverId, userId]
    );

    return result.rowCount !== null && result.rowCount > 0;
}

/**
 * Revoke API key for a server
 * @param serverId - Server UUID
 * @param userId - User UUID
 * @returns true if revoked, false if not found
 */
export async function revokeAPIKey(
    serverId: string,
    userId: string
): Promise<boolean> {
    const result = await query(
        'UPDATE mcp_servers SET api_key_hash = NULL, encrypted_api_key = NULL WHERE id = $1 AND user_id = $2',
        [serverId, userId]
    );
    return result.rowCount !== null && result.rowCount > 0;
}

export interface APIKeySummary {
    serverId: string;
    serverName: string;
    createdAt: Date;
    isActive: boolean;
    hasEncryptedKey: boolean;
    lastUsedAt: Date | null;
}

/**
 * Get all API keys summary for a user
 * @param userId - User UUID
 * @returns Array of API Key summaries
 */
export async function getAllAPIKeys(userId: string): Promise<APIKeySummary[]> {
    const result = await query<any>(
        `SELECT 
            s.id as server_id, 
            s.name as server_name, 
            s.created_at, 
            (s.api_key_hash IS NOT NULL OR s.encrypted_api_key IS NOT NULL) as is_active,
            (s.encrypted_api_key IS NOT NULL) as has_encrypted_key,
            MAX(te.created_at) as last_used_at
        FROM mcp_servers s
        LEFT JOIN tools t ON t.server_id = s.id
        LEFT JOIN tool_executions te ON te.tool_id = t.id
        WHERE s.user_id = $1
        GROUP BY s.id
        ORDER BY s.created_at DESC`,
        [userId]
    );

    return result.rows.map(row => ({
        serverId: row.server_id,
        serverName: row.server_name,
        createdAt: row.created_at,
        isActive: row.is_active,
        hasEncryptedKey: row.has_encrypted_key,
        lastUsedAt: row.last_used_at || null
    }));
}
