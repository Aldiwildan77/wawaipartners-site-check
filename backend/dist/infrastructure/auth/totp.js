import { randomInt } from "crypto";
/**
 * Simple TOTP manager for admin authentication
 * In production, consider using Redis for distributed systems
 */
export class TOTPManager {
    codes = new Map();
    sessions = new Map();
    CODE_LENGTH = 6;
    CODE_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
    SESSION_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours
    /**
     * Generate a new TOTP code for the given email
     */
    generateCode(email) {
        const normalizedEmail = email.trim().toLowerCase();
        // Generate 6-digit code
        const code = randomInt(100000, 999999).toString();
        const expiresAt = Date.now() + this.CODE_EXPIRY_MS;
        // Store code (overwrite any existing code for this email)
        this.codes.set(normalizedEmail, {
            code,
            email: normalizedEmail,
            expiresAt,
        });
        // Clean up expired codes
        this.cleanupExpiredCodes();
        return code;
    }
    /**
     * Verify a TOTP code for the given email
     * Returns a session token if valid, null otherwise
     */
    verifyCode(email, code) {
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedCode = code.trim();
        const storedCode = this.codes.get(normalizedEmail);
        if (!storedCode) {
            return null;
        }
        // Check if code has expired
        if (Date.now() > storedCode.expiresAt) {
            this.codes.delete(normalizedEmail);
            return null;
        }
        // Check if code matches
        if (storedCode.code !== normalizedCode) {
            return null;
        }
        // Code is valid, delete it and create a session
        this.codes.delete(normalizedEmail);
        // Generate session token
        const token = this.generateSessionToken();
        const expiresAt = Date.now() + this.SESSION_EXPIRY_MS;
        this.sessions.set(token, {
            email,
            token,
            expiresAt,
        });
        // Clean up expired sessions
        this.cleanupExpiredSessions();
        return token;
    }
    /**
     * Verify a session token
     * Returns the email if valid, null otherwise
     */
    verifySession(token) {
        const session = this.sessions.get(token);
        if (!session) {
            return null;
        }
        // Check if session has expired
        if (Date.now() > session.expiresAt) {
            this.sessions.delete(token);
            return null;
        }
        return session.email;
    }
    /**
     * Invalidate a session token (logout)
     */
    invalidateSession(token) {
        this.sessions.delete(token);
    }
    /**
     * Refresh a session token by extending its expiry in-place.
     * The same token remains valid — no rotation — so parallel requests
     * using the existing token are not broken.
     * Returns the same token if successful, null if the session doesn't exist or is expired.
     */
    refreshSession(token) {
        const session = this.sessions.get(token);
        if (!session) {
            return null;
        }
        // Check if session has expired
        if (Date.now() > session.expiresAt) {
            this.sessions.delete(token);
            return null;
        }
        // Extend expiry in-place, keeping the same token
        session.expiresAt = Date.now() + this.SESSION_EXPIRY_MS;
        return token;
    }
    /**
     * Generate a random session token
     */
    generateSessionToken() {
        const array = new Uint8Array(32);
        crypto.getRandomValues(array);
        return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");
    }
    /**
     * Clean up expired codes
     */
    cleanupExpiredCodes() {
        const now = Date.now();
        for (const [email, code] of this.codes.entries()) {
            if (now > code.expiresAt) {
                this.codes.delete(email);
            }
        }
    }
    /**
     * Clean up expired sessions
     */
    cleanupExpiredSessions() {
        const now = Date.now();
        for (const [token, session] of this.sessions.entries()) {
            if (now > session.expiresAt) {
                this.sessions.delete(token);
            }
        }
    }
}
export const totpManager = new TOTPManager();
