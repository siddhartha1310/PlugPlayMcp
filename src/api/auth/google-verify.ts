/**
 * Google OAuth Authentication API Endpoint
 * POST /api/auth/google - Verify Google ID token
 */

import { Request, Response } from 'express';
import { verifyGoogleToken, isInvalidTokenError } from '../../auth/google-token-validator';
import dotenv from 'dotenv';

dotenv.config();

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;

interface GoogleAuthRequest {
    idToken: string;
}

/**
 * POST /api/auth/google
 * Verify Google ID token and return user profile
 */
export async function googleAuthHandler(req: Request, res: Response): Promise<void> {
    try {
        const { idToken } = req.body as GoogleAuthRequest;

        // Validate request
        if (!idToken) {
            res.status(400).json({ error: 'ID token is required' });
            return;
        }

        if (!GOOGLE_CLIENT_ID) {
            console.error('GOOGLE_CLIENT_ID not configured');
            res.status(500).json({ error: 'Server configuration error' });
            return;
        }

        // Verify token
        const profile = await verifyGoogleToken(idToken, GOOGLE_CLIENT_ID);

        // Check if user exists with this email (email/password account)
        const { findUserByEmail, linkGoogleAccount, findOrCreateUser } = await import('../../services/user-service');
        const existingUser = await findUserByEmail(profile.email);

        let user;
        if (existingUser && !existingUser.google_id) {
            // User exists with email/password but no Google account - link them
            await linkGoogleAccount(existingUser.id, profile.google_id);
            user = { ...existingUser, google_id: profile.google_id };
            console.log(`Linked Google account to existing user: ${profile.email}`);
        } else {
            // Normal flow: find or create user by google_id
            user = await findOrCreateUser(profile);
        }

        // Create User Session
        const { createSession, revokeAllUserSessions } = await import('../../services/session-service');

        // Revoke all existing sessions (Single Session Policy)
        await revokeAllUserSessions(user.id);

        const session = await createSession(
            user.id,
            'google-oauth', // Placeholder for hash in this flow
            new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
            req.ip,
            req.get('User-Agent')
        );

        // Generate JWT session token
        const { generateToken } = await import('../../services/jwt-service');
        const jwt = generateToken(user.id, user.email, session.id);

        // Return user data with JWT
        res.status(200).json({
            success: true,
            token: jwt,
            user: {
                id: user.id,
                google_id: user.google_id,
                email: user.email,
                name: user.name,
                created_at: user.created_at,
            },
            profile: {
                picture: profile.picture,
            },
        });
    } catch (error) {
        console.error('Google auth error:', error);

        // Check if it's an invalid token error
        if (isInvalidTokenError(error)) {
            res.status(401).json({
                success: false,
                error: 'Invalid or expired token',
            });
            return;
        }

        // Generic error
        res.status(500).json({
            success: false,
            error: 'Authentication failed',
        });
    }
}
