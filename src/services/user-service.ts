/**
 * User Service
 * Handles user-related database operations
 */

import { query } from '../db';
import bcrypt from 'bcrypt';
import { GoogleTokenPayload } from '../auth/google-token-validator';

export interface User {
    id: string;
    google_id?: string; // Optional: nullable for email/password users
    email: string;
    name: string;
    created_at: Date;
    timezone?: string;
    password_hash?: string; // Optional: only for email/password users
}

export interface UserStats {
    totalServers: number;
    totalTools: number;
    totalExecutions: number;
}

/**
 * Find user by Google ID or create new user
 * This implements auto-provisioning: if user exists, return existing; if not, create new
 * @param profile - Google user profile from verified token
 * @returns User object
 */
export async function findOrCreateUser(
    profile: GoogleTokenPayload
): Promise<User> {
    try {
        // First, try to find existing user by google_id
        const existingUser = await query<User>(
            'SELECT * FROM users WHERE google_id = $1',
            [profile.google_id]
        );

        if (existingUser.rows.length > 0) {
            // User exists - return existing user
            console.log(`User found: ${profile.email} (${profile.google_id})`);
            return existingUser.rows[0];
        }

        // User doesn't exist - create new user
        const newUser = await query<User>(
            `INSERT INTO users (google_id, email, name) 
       VALUES ($1, $2, $3) 
       RETURNING *`,
            [profile.google_id, profile.email, profile.name]
        );

        console.log(`New user created: ${profile.email} (${profile.google_id})`);
        return newUser.rows[0];
    } catch (error) {
        // Check if it's a unique constraint violation (race condition)
        if (
            error instanceof Error &&
            error.message.includes('duplicate key value')
        ) {
            // Another request created the user concurrently, fetch it
            const existingUser = await query<User>(
                'SELECT * FROM users WHERE google_id = $1',
                [profile.google_id]
            );

            if (existingUser.rows.length > 0) {
                console.log(
                    `User created concurrently, fetched: ${profile.email} (${profile.google_id})`
                );
                return existingUser.rows[0];
            }
        }

        // Re-throw if it's a different error
        throw new Error(`Failed to find or create user: ${(error as Error).message}`);
    }
}

/**
 * Find user by ID
 * @param userId - User UUID
 * @returns User object or null if not found
 */
export async function findUserById(userId: string): Promise<User | null> {
    const result = await query<User>('SELECT * FROM users WHERE id = $1', [
        userId,
    ]);

    return result.rows.length > 0 ? result.rows[0] : null;
}

/**
 * Find user by Google ID
 * @param googleId - Google user ID
 * @returns User object or null if not found
 */
export async function findUserByGoogleId(
    googleId: string
): Promise<User | null> {
    const result = await query<User>(
        'SELECT * FROM users WHERE google_id = $1',
        [googleId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
}

export async function updateUserTimezone(userId: string, timezone: string): Promise<User | null> {
    const result = await query<User>(
        'UPDATE users SET timezone = $1 WHERE id = $2 RETURNING *',
        [timezone, userId]
    );
    return result.rows.length > 0 ? result.rows[0] : null;
}

export async function deleteUser(userId: string): Promise<boolean> {
    const result = await query('DELETE FROM users WHERE id = $1', [userId]);
    return (result.rowCount ?? 0) > 0;
}

export async function getUserStats(userId: string): Promise<UserStats> {
    const servers = await query<{ count: string }>(
        'SELECT COUNT(*) FROM mcp_servers WHERE user_id = $1',
        [userId]
    );

    // Tools are linked to servers owned by user
    const tools = await query<{ count: string }>(
        `SELECT COUNT(t.*) FROM tools t
         JOIN mcp_servers s ON t.server_id = s.id
         WHERE s.user_id = $1`,
        [userId]
    );

    // Tool executions are linked to tools linked to servers owned by user
    const executions = await query<{ count: string }>(
        `SELECT COUNT(e.*) FROM tool_executions e
         JOIN tools t ON e.tool_id = t.id
         JOIN mcp_servers s ON t.server_id = s.id
         WHERE s.user_id = $1`,
        [userId]
    );

    return {
        totalServers: parseInt(servers.rows[0].count),
        totalTools: parseInt(tools.rows[0].count),
        totalExecutions: parseInt(executions.rows[0].count)
    };
}

/**
 * Create user with email/password
 */
export async function createUserWithPassword(
    email: string,
    name: string,
    password: string
): Promise<User> {
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await query<User>(
        `INSERT INTO users (email, name, password_hash) 
         VALUES ($1, $2, $3) 
         RETURNING *`,
        [email, name, passwordHash]
    );

    console.log(`New user created with password: ${email}`);
    return result.rows[0];
}

/**
 * Find user by email
 */
export async function findUserByEmail(email: string): Promise<User | null> {
    const result = await query<User>(
        'SELECT * FROM users WHERE email = $1',
        [email]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
}

/**
 * Verify password for user
 */
export async function verifyPassword(email: string, password: string): Promise<User | null> {
    const result = await query<User>(
        'SELECT * FROM users WHERE email = $1',
        [email]
    );

    if (result.rows.length === 0) {
        return null;
    }

    const user = result.rows[0];

    if (!user.password_hash) {
        return null; // User exists but has no password (Google-only)
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    return isValid ? user : null;
}

/**
 * Link Google account to existing user
 */
export async function linkGoogleAccount(userId: string, googleId: string): Promise<void> {
    await query(
        'UPDATE users SET google_id = $1 WHERE id = $2',
        [googleId, userId]
    );
    console.log(`Linked Google account ${googleId} to user ${userId}`);
}

