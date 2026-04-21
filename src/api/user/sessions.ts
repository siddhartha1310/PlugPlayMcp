import { Request, Response } from 'express';
import { getUserSessions, revokeSession, revokeAllUserSessions } from '../../services/session-service';

/**
 * GET /api/user/sessions
 * List active sessions
 */
export async function listSessions(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const sessions = await getUserSessions(req.user.user_id);

        // Sanitize sensitive data (token hash) and mark current session
        const safeSessions = sessions.map(s => ({
            id: s.id,
            ip_address: s.ip_address,
            user_agent: s.user_agent,
            created_at: s.created_at,
            last_used_at: s.last_used_at,
            is_current: s.id === req.user?.session_id
        }));

        res.json({
            success: true,
            sessions: safeSessions
        });
    } catch (error) {
        console.error('List sessions error:', error);
        res.status(500).json({ error: 'Failed to fetch sessions' });
    }
}

/**
 * DELETE /api/user/sessions/:id
 * Revoke specific session
 */
export async function revokeSessionHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const sessionId = req.params.id;
        const userId = req.user.user_id;

        if (!sessionId) {
            res.status(400).json({ error: 'Session ID required' });
            return;
        }

        // Prevent revoking current session via this endpoint? 
        // No, user might want to log out current device explicitly.
        // But usually "Logout" button is separate on frontend.

        const deleted = await revokeSession(sessionId as string, userId);

        if (!deleted) {
            res.status(404).json({ error: 'Session not found' });
            return;
        }

        res.json({
            success: true,
            message: 'Session revoked'
        });
    } catch (error) {
        console.error('Revoke session error:', error);
        res.status(500).json({ error: 'Failed to revoke session' });
    }
}

/**
 * DELETE /api/user/sessions
 * Revoke ALL sessions (Logout everywhere)
 * Optionally keep current session if ?keepCurrent=true
 */
export async function revokeAllSessionsHandler(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const userId = req.user.user_id;
        const currentSessionId = req.user.session_id;
        const keepCurrent = req.query.keepCurrent === 'true';

        const revokedCount = await revokeAllUserSessions(
            userId,
            keepCurrent && currentSessionId ? currentSessionId : undefined
        );

        res.json({
            success: true,
            message: `Revoked ${revokedCount} sessions`,
            currentSessionActive: keepCurrent
        });

    } catch (error) {
        console.error('Revoke all sessions error:', error);
        res.status(500).json({ error: 'Failed to revoke sessions' });
    }
}
