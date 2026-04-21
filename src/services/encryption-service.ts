/**
 * Encryption Service
 * Handles reversible encryption using AES-256-GCM
 */

import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

function getKey(): Buffer {
    const ENCRYPTION_KEY_HEX = process.env.ENCRYPTION_KEY || '';
    if (!ENCRYPTION_KEY_HEX || ENCRYPTION_KEY_HEX.length !== 64) {
        throw new Error('ENCRYPTION_KEY is missing or invalid (must be 32 bytes hex)');
    }
    return Buffer.from(ENCRYPTION_KEY_HEX, 'hex');
}

/**
 * Encrypt text
 * @param text - Plain text to encrypt
 * @returns format: "iv:authTag:encryptedContent" (hex strings)
 */
export function encrypt(text: string): string {
    const key = getKey();
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt text
 * @param text - Encrypted text in "iv:authTag:encryptedContent" format
 * @returns Decrypted plain text
 */
export function decrypt(text: string): string {
    const [ivHex, authTagHex, encryptedHex] = text.split(':');

    if (!ivHex || !authTagHex || !encryptedHex) {
        throw new Error('Invalid encrypted text format');
    }

    const key = getKey();
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);

    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
}
