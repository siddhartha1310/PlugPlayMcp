/**
 * Google Token Validator
 * Verifies Google ID tokens using google-auth-library
 */

import { OAuth2Client } from 'google-auth-library';

export interface GoogleTokenPayload {
    google_id: string;
    email: string;
    name: string;
    picture?: string;
    email_verified?: boolean;
}

/**
 * Verify Google ID token and extract user profile
 * @param token - Google ID token from frontend
 * @param clientId - Google OAuth Client ID
 * @returns User profile data
 * @throws Error if token is invalid
 */
export async function verifyGoogleToken(
    token: string,
    clientId: string
): Promise<GoogleTokenPayload> {
    const client = new OAuth2Client(clientId);

    try {
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: clientId,
        });

        const payload = ticket.getPayload();

        if (!payload) {
            throw new Error('No payload in token');
        }

        // Verify required fields
        if (!payload.sub || !payload.email || !payload.name) {
            throw new Error('Missing required fields in token payload');
        }

        return {
            google_id: payload.sub,
            email: payload.email,
            name: payload.name,
            picture: payload.picture,
            email_verified: payload.email_verified,
        };
    } catch (error) {
        if (error instanceof Error) {
            throw new Error(`Token verification failed: ${error.message}`);
        }
        throw new Error('Token verification failed: Unknown error');
    }
}

/**
 * Check if error is due to invalid token
 * @param error - Error object
 * @returns true if error is due to invalid token
 */
export function isInvalidTokenError(error: unknown): boolean {
    if (error instanceof Error) {
        return (
            error.message.includes('invalid') ||
            error.message.includes('expired') ||
            error.message.includes('malformed')
        );
    }
    return false;
}
