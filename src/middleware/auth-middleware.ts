/**
 * Auth Middleware
 * Verifies JWT tokens for protected routes
 */

import { Request, Response, NextFunction } from 'express';
import { verifyToken, JWTPayload } from '../services/jwt-service';

// Extend Express Request interface to include user
declare global {
    namespace Express {
        interface Request {
            user?: JWTPayload;
        }
    }
}

/**
 * Middleware to verify JWT token and attach user to request
 * Expects token in Authorization header: "Bearer <token>"
 */
export async function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        // Get token from Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            res.status(401).json({
                success: false,
                error: 'No authorization header provided',
            });
            return;
        }

        // Check if it's a Bearer token
        if (!authHeader.startsWith('Bearer ')) {
            res.status(401).json({
                success: false,
                error: 'Invalid authorization format. Use: Bearer <token>',
            });
            return;
        }

        // Extract token
        const token = authHeader.substring(7); // Remove "Bearer " prefix

        if (!token) {
            res.status(401).json({
                success: false,
                error: 'No token provided',
            });
            return;
        }

        // Verify token
        const payload = verifyToken(token);

        // Verify Session in DB
        if (payload.session_id) {
            const { getSessionById, updateSessionActivity } = await import('../services/session-service');
            const session = await getSessionById(payload.session_id);

            if (!session) {
                res.status(401).json({
                    success: false,
                    error: 'Session invalid or expired'
                });
                return;
            }

            // Optional: Check expiry (JWT already checks it, but DB might have earlier expiry or revocation)
            if (new Date() > new Date(session.expires_at)) {
                res.status(401).json({
                    success: false,
                    error: 'Session expired'
                });
                return;
            }

            // Update last activity (async, don't await blocking)
            updateSessionActivity(session.id).catch(console.error);
        } else {
            // Backward compatibility for old tokens? No, spec says invalidate.
            // But for now, if session_id is missing, it's an old token.
            res.status(401).json({
                success: false,
                error: 'Invalid token format (missing session)'
            });
            return;
        }

        // Attach user to request
        req.user = payload;

        // Continue to next middleware/handler
        next();
    } catch (error) {
        if (error instanceof Error) {
            res.status(401).json({
                success: false,
                error: error.message,
            });
        } else {
            res.status(401).json({
                success: false,
                error: 'Authentication failed',
            });
        }
    }
}

/**
 * Optional auth middleware - doesn't reject if no token
 * Attaches user if token is valid, otherwise continues without user
 */
export function optionalAuthMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            const payload = verifyToken(token);
            req.user = payload;
        }

        next();
    } catch (error) {
        // Continue without user if token is invalid
        next();
    }
}
