import { query } from '../db';

export interface UserSession {
    id: string;
    user_id: string;
    token_hash: string;
    ip_address?: string;
    user_agent?: string;
    expires_at: Date;
    created_at: Date;
    last_used_at: Date;
}

export async function createSession(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    ipAddress?: string,
    userAgent?: string
): Promise<UserSession> {
    const result = await query<UserSession>(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at, ip_address, user_agent)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [userId, tokenHash, expiresAt, ipAddress, userAgent]
    );
    return result.rows[0];
}

export async function getSessionById(sessionId: string): Promise<UserSession | null> {
    const result = await query<UserSession>(
        'SELECT * FROM user_sessions WHERE id = $1',
        [sessionId]
    );
    return result.rows.length > 0 ? result.rows[0] : null;
}

export async function getUserSessions(userId: string): Promise<UserSession[]> {
    const result = await query<UserSession>(
        'SELECT * FROM user_sessions WHERE user_id = $1 ORDER BY last_used_at DESC',
        [userId]
    );
    return result.rows;
}

export async function revokeSession(sessionId: string, userId: string): Promise<boolean> {
    const result = await query(
        'DELETE FROM user_sessions WHERE id = $1 AND user_id = $2',
        [sessionId, userId]
    );
    return (result.rowCount ?? 0) > 0;
}

export async function revokeAllUserSessions(userId: string, exceptSessionId?: string): Promise<number> {
    let sql = 'DELETE FROM user_sessions WHERE user_id = $1';
    const params: any[] = [userId];

    if (exceptSessionId) {
        sql += ' AND id != $2';
        params.push(exceptSessionId);
    }

    const result = await query(sql, params);
    return result.rowCount ?? 0;
}

export async function updateSessionActivity(sessionId: string): Promise<void> {
    await query(
        'UPDATE user_sessions SET last_used_at = NOW() WHERE id = $1',
        [sessionId]
    );
}
