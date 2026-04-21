/**
 * Email/Password Authentication Endpoints
 */

import { Request, Response } from 'express';
import { createUserWithPassword, findUserByEmail, verifyPassword, linkGoogleAccount } from '../../services/user-service';
import { createSession, revokeAllUserSessions } from '../../services/session-service';
import { generateToken } from '../../services/jwt-service';

/**
 * POST /api/auth/register
 * Register new user with email/password
 */
export async function registerHandler(req: Request, res: Response): Promise<void> {
    try {
        const { email, password, name } = req.body;

        // Validation
        if (!email || !password || !name) {
            res.status(400).json({ error: 'Email, password, and name are required' });
            return;
        }

        if (password.length < 8) {
            res.status(400).json({ error: 'Password must be at least 8 characters' });
            return;
        }

        // Check if user already exists
        const existing = await findUserByEmail(email);
        if (existing) {
            res.status(409).json({ error: 'User with this email already exists' });
            return;
        }

        // Create user
        const user = await createUserWithPassword(email, name, password);

        // Create session
        const session = await createSession(user.id, 'password', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)); // 30 days

        // Generate JWT
        const token = generateToken(user.id, user.email, session.id);

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name
            }
        });
    } catch (error: any) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Failed to register user' });
    }
}

/**
 * POST /api/auth/login
 * Login with email/password
 */
export async function loginHandler(req: Request, res: Response): Promise<void> {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            res.status(400).json({ error: 'Email and password are required' });
            return;
        }

        // Verify credentials
        const user = await verifyPassword(email, password);
        if (!user) {
            res.status(401).json({ error: 'Invalid email or password' });
            return;
        }

        // Create session
        const session = await createSession(user.id, 'password', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));

        // Generate JWT
        const token = generateToken(user.id, user.email, session.id);

        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name
            }
        });
    } catch (error: any) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Failed to login' });
    }
}
