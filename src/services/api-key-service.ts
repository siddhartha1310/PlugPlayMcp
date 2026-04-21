/**
 * API Key Service
 * Handles API key generation and hashing
 */

import crypto from 'crypto';

const SALT_ROUNDS = 10;
const API_KEY_LENGTH = 32; // 32 bytes = 256 bits

/**
 * Generate a random API key with format mcp_sk_<ServerID>_<Random>
 * @param serverId - Server UUID to embed in key
 * @returns Formatted API key string
 */
export function generateAPIKey(serverId: string): string {
    const randomBytes = crypto.randomBytes(API_KEY_LENGTH);
    const randomString = randomBytes.toString('base64url'); // URL-safe base64
    return `mcp_sk_${serverId}_${randomString}`;
}
