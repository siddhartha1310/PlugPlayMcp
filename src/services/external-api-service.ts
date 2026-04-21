/**
 * External API Configuration Service
 * Handles secure storage and retrieval of external API credentials.
 */

import { query } from '../db';
import { encrypt, decrypt } from './encryption-service';

export interface ExternalApiConfig {
    id: string;
    user_id: string;
    name: string;
    encrypted_headers: string;
    created_at: Date;
}

export interface ExternalApiConfigSummary {
    id: string;
    name: string;
    createdAt: Date;
    headerCount: number;
}

/**
 * Create a new external API configuration
 * @param userId - User UUID
 * @param name - Config name
 * @param headers - Object containing header key/values (will be encrypted)
 * @returns Created config summary
 */
export async function createExternalApiConfig(
    userId: string,
    name: string,
    headers: Record<string, string>
): Promise<ExternalApiConfigSummary> {
    const headersJson = JSON.stringify(headers);
    const encrypted = encrypt(headersJson);

    const result = await query<ExternalApiConfig>(
        `INSERT INTO external_api_configs (user_id, name, encrypted_headers) 
         VALUES ($1, $2, $3) 
         RETURNING *`,
        [userId, name, encrypted]
    );

    const row = result.rows[0];
    return {
        id: row.id,
        name: row.name,
        createdAt: row.created_at,
        headerCount: Object.keys(headers).length
    };
}

/**
 * List all external API configs for a user (masked)
 * @param userId - User UUID
 * @returns Array of config summaries
 */
export async function listExternalApiConfigs(userId: string): Promise<ExternalApiConfigSummary[]> {
    const result = await query<ExternalApiConfig>(
        `SELECT * FROM external_api_configs WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
    );

    return result.rows.map(row => {
        // We don't decrypt here for list view, just counting keys would be expensive if we had to decrypt
        // But to be accurate we might need to. For now, let's assume we don't need exact count or 
        // we can decrypt strictly for metadata if needed. 
        // For performance, let's just return 0 or placeholder if we don't want to decrypt everything.
        // Actually, let's decrypt to get the count, it's fast enough for typical list sizes.
        try {
            const headers = JSON.parse(decrypt(row.encrypted_headers));
            return {
                id: row.id,
                name: row.name,
                createdAt: row.created_at,
                headerCount: Object.keys(headers).length
            };
        } catch (e) {
            console.error(`Failed to decrypt config ${row.id}`, e);
            return {
                id: row.id,
                name: row.name,
                createdAt: row.created_at,
                headerCount: 0
            };
        }
    });
}

/**
 * Update an external API configuration
 * @param configId - Config UUID
 * @param userId - User UUID
 * @param updates - Name and/or Headers
 */
export async function updateExternalApiConfig(
    configId: string,
    userId: string,
    updates: { name?: string; headers?: Record<string, string> }
): Promise<ExternalApiConfigSummary | null> {

    // Build update query dynamically
    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (updates.name) {
        fields.push(`name = $${idx++}`);
        values.push(updates.name);
    }

    if (updates.headers) {
        const encrypted = encrypt(JSON.stringify(updates.headers));
        fields.push(`encrypted_headers = $${idx++}`);
        values.push(encrypted);
    }

    if (fields.length === 0) return null;

    values.push(configId);
    values.push(userId);

    const result = await query<ExternalApiConfig>(
        `UPDATE external_api_configs 
         SET ${fields.join(', ')} 
         WHERE id = $${idx++} AND user_id = $${idx++} 
         RETURNING *`,
        values
    );

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    const headers = JSON.parse(decrypt(row.encrypted_headers));

    return {
        id: row.id,
        name: row.name,
        createdAt: row.created_at,
        headerCount: Object.keys(headers).length
    };
}

/**
 * Delete configuration
 * @param configId - Config UUID
 * @param userId - User UUID
 */
export async function deleteExternalApiConfig(configId: string, userId: string): Promise<boolean> {
    const result = await query(
        'DELETE FROM external_api_configs WHERE id = $1 AND user_id = $2',
        [configId, userId]
    );
    return result.rowCount !== null && result.rowCount > 0;
}

/**
 * Get DECRYPTED headers for runtime use
 * @param configId - Config UUID
 * @returns Headers object or null if not found
 */
export async function getDecryptedConfig(configId: string): Promise<Record<string, string> | null> {
    const result = await query<ExternalApiConfig>(
        'SELECT encrypted_headers FROM external_api_configs WHERE id = $1',
        [configId]
    );

    if (result.rows.length === 0) return null;

    try {
        return JSON.parse(decrypt(result.rows[0].encrypted_headers));
    } catch (e) {
        console.error(`Failed to decrypt config ${configId}`, e);
        return null; // Fail safe
    }
}
