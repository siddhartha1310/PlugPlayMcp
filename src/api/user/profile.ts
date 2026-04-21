import { Request, Response } from 'express';
import { findUserById, updateUserTimezone, getUserStats, deleteUser } from '../../services/user-service';
import { revokeAllUserSessions } from '../../services/session-service';

/**
 * GET /api/user/profile
 * Returns user profile, stats, and preferences
 */
export async function getUserProfile(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const user = await findUserById(req.user.user_id);
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        const stats = await getUserStats(user.id);

        res.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                google_id: user.google_id,
                created_at: user.created_at,
                timezone: user.timezone || 'UTC'
            },
            stats
        });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
}

/**
 * PUT /api/user/profile
 * Updates user preferences (timezone)
 */
export async function updateUserProfile(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { timezone } = req.body;

        if (!timezone) {
            res.status(400).json({ error: 'Timezone is required' });
            return;
        }

        const updatedUser = await updateUserTimezone(req.user.user_id, timezone);

        if (!updatedUser) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        res.json({
            success: true,
            message: 'Profile updated successfully',
            user: {
                timezone: updatedUser.timezone
            }
        });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Failed to update profile' });
    }
}

/**
 * DELETE /api/user/account
 * Deletes user account and validation
 */
export async function deleteUserAccount(req: Request, res: Response): Promise<void> {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const userId = req.user.user_id;

        // Revoke all sessions first (good practice, though cascade deletes them)
        await revokeAllUserSessions(userId);

        const deleted = await deleteUser(userId);

        if (!deleted) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        res.json({
            success: true,
            message: 'Account deleted successfully'
        });
    } catch (error) {
        console.error('Delete account error:', error);
        res.status(500).json({ error: 'Failed to delete account' });
    }
}
