/**
 * JWT Service
 * Handles JSON Web Token generation and verification
 */

import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRATION = '24h'; // Token expires in 24 hours

export interface JWTPayload {
    user_id: string;
    email: string;
    session_id: string;
}

/**
 * Generate JWT token containing user information
 * @param userId - User UUID
 * @param email - User email
 * @param sessionId - Session UUID
 * @returns JWT token string
 */
export function generateToken(userId: string, email: string, sessionId: string): string {
    const payload: JWTPayload = {
        user_id: userId,
        email: email,
        session_id: sessionId,
    };

    const token = jwt.sign(payload, JWT_SECRET, {
        expiresIn: JWT_EXPIRATION,
    });

    return token;
}

/**
 * Verify and decode JWT token
 * @param token - JWT token string
 * @returns Decoded payload
 * @throws Error if token is invalid or expired
 */
export function verifyToken(token: string): JWTPayload {
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
        return decoded;
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            throw new Error('Token has expired');
        } else if (error instanceof jwt.JsonWebTokenError) {
            throw new Error('Invalid token');
        }
        throw new Error('Token verification failed');
    }
}

/**
 * Check if token is expired without throwing error
 * @param token - JWT token string
 * @returns true if expired, false if valid
 */
export function isTokenExpired(token: string): boolean {
    try {
        verifyToken(token);
        return false;
    } catch (error) {
        if (error instanceof Error && error.message.includes('expired')) {
            return true;
        }
        return false;
    }
}
