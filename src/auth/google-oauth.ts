/**
 * Google OAuth Helper Module
 * Handles Google Sign-In integration and ID token management
 */

export interface GoogleUser {
    id: string;
    email: string;
    name: string;
    picture: string;
}

export interface GoogleCredentialResponse {
    credential: string; // ID token
    select_by: string;
}

/**
 * Initialize Google OAuth
 * @param clientId - Google OAuth Client ID
 * @param callback - Function to handle the credential response
 */
export function initializeGoogleAuth(
    clientId: string,
    callback: (response: GoogleCredentialResponse) => void
): void {
    if (typeof google === 'undefined') {
        throw new Error('Google Identity Services library not loaded');
    }

    google.accounts.id.initialize({
        client_id: clientId,
        callback: callback,
    });
}

/**
 * Render Google Sign-In button
 * @param elementId - ID of the HTML element to render the button in
 * @param options - Optional button configuration
 */
export function renderSignInButton(
    elementId: string,
    options?: {
        theme?: 'outline' | 'filled_blue' | 'filled_black';
        size?: 'large' | 'medium' | 'small';
        text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
        shape?: 'rectangular' | 'pill' | 'circle' | 'square';
    }
): void {
    const element = document.getElementById(elementId);
    if (!element) {
        throw new Error(`Element with id "${elementId}" not found`);
    }

    google.accounts.id.renderButton(element, {
        theme: options?.theme || 'filled_blue',
        size: options?.size || 'large',
        text: options?.text || 'signin_with',
        shape: options?.shape || 'rectangular',
    });
}

/**
 * Parse JWT token to extract user information
 * WARNING: This is for display purposes only. Token verification MUST be done on the backend.
 * @param token - JWT ID token from Google
 * @returns Decoded user information
 */
export function parseIdToken(token: string): GoogleUser {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );

        const payload = JSON.parse(jsonPayload);

        return {
            id: payload.sub,
            email: payload.email,
            name: payload.name,
            picture: payload.picture,
        };
    } catch (error) {
        throw new Error('Failed to parse ID token: ' + (error as Error).message);
    }
}

/**
 * Send ID token to backend for verification and authentication
 * @param token - Google ID token
 * @param backendUrl - Backend API endpoint for authentication
 * @returns Backend response
 */
export async function sendTokenToBackend(
    token: string,
    backendUrl: string = '/api/auth/google'
): Promise<any> {
    try {
        const response = await fetch(backendUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ idToken: token }),
        });

        if (!response.ok) {
            throw new Error(`Backend authentication failed: ${response.statusText}`);
        }

        return await response.json();
    } catch (error) {
        throw new Error(
            'Error sending token to backend: ' + (error as Error).message
        );
    }
}

/**
 * Prompt user to select Google account (One Tap)
 */
export function promptGoogleOneTap(): void {
    google.accounts.id.prompt();
}

// Type definitions for Google Identity Services
declare global {
    interface Window {
        google: {
            accounts: {
                id: {
                    initialize: (config: any) => void;
                    renderButton: (element: HTMLElement, options: any) => void;
                    prompt: () => void;
                };
            };
        };
    }
}
