import { randomInt } from "crypto";
import { generateSecret, generateURI, verifySync } from "otplib";
import { RedisClient } from "../redis/redis-client.js";

const CODE_TTL_S = 5 * 60;        // 5 minutes
const SESSION_TTL_S = 24 * 60 * 60; // 24 hours
const TOTP_PENDING_TTL_S = 10 * 60; // 10 minutes

/**
 * Redis-backed TOTP manager for admin authentication.
 * Stores OTP codes and session tokens in Redis so they are shared
 * across all processes / PM2 instances.
 */
export class TOTPManager {
  private redis: RedisClient;

  constructor(redis: RedisClient) {
    this.redis = redis;
  }

  private otpKey(email: string): string {
    return `admin:otp:${email.trim().toLowerCase()}`;
  }

  private sessionKey(token: string): string {
    return `admin:session:${token}`;
  }

  private totpPendingKey(email: string): string {
    return `admin:totp:pending:${email.trim().toLowerCase()}`;
  }

  private otpPendingAuthKey(email: string): string {
    return `admin:otp:pending:${email.trim().toLowerCase()}`;
  }

  private totpConfirmedKey(email: string): string {
    return `admin:totp:confirmed:${email.trim().toLowerCase()}`;
  }

  /**
   * Generate a new 6-digit OTP for the given email and store it in Redis.
   */
  async generateCode(email: string): Promise<string> {
    const code = randomInt(100000, 999999).toString();
    await this.redis.set(this.otpKey(email), code, CODE_TTL_S);
    return code;
  }

  /**
   * Verify a OTP code. Returns a session token on success, null otherwise.
   */
  async verifyCode(email: string, code: string): Promise<string | null> {
    const key = this.otpKey(email);
    const stored = await this.redis.get(key);

    if (!stored || stored !== code.trim()) {
      return null;
    }

    // Consume the code (one-time use)
    await this.redis.del(key);

    // Create session
    return this.createSession(email);
  }

  /**
   * Create a new session for the given email. Returns the session token.
   */
  async createSession(email: string): Promise<string> {
    const token = this.generateSessionToken();
    await this.redis.set(
      this.sessionKey(token),
      email.trim().toLowerCase(),
      SESSION_TTL_S,
    );
    return token;
  }

  /**
   * Generate a TOTP secret for the given email and store it pending confirmation.
   * Returns the base32 secret and otpauth URL for QR code generation.
   */
  async generateTOTPSecret(email: string): Promise<{ secret: string; otpauthUrl: string }> {
    const secret = generateSecret();
    const otpauthUrl = generateURI({ issuer: "SiteCheck", label: email.trim().toLowerCase(), secret });
    await this.redis.set(this.totpPendingKey(email), secret, TOTP_PENDING_TTL_S);
    return { secret, otpauthUrl };
  }

  /**
   * Confirm a TOTP setup by verifying the first code against the pending secret.
   * On success, moves the secret from pending to confirmed (no TTL).
   */
  async confirmTOTPSetup(email: string, token: string): Promise<boolean> {
    const pendingKey = this.totpPendingKey(email);
    const secret = await this.redis.get(pendingKey);

    if (!secret) {
      return false;
    }

    const result = verifySync({ token: token.trim(), secret });

    if (!result.valid) {
      return false;
    }

    await this.redis.del(pendingKey);
    // Store confirmed secret without TTL (persistent)
    await this.redis.set(this.totpConfirmedKey(email), secret);
    return true;
  }

  /**
   * Check if the given email has a confirmed TOTP secret.
   */
  async hasConfirmedSecret(email: string): Promise<boolean> {
    const exists = await this.redis.exists(this.totpConfirmedKey(email));
    return exists === 1;
  }

  /**
   * Verify a TOTP token for the given email using the confirmed secret.
   */
  async verifyTOTPToken(email: string, token: string): Promise<boolean> {
    const secret = await this.redis.get(this.totpConfirmedKey(email));

    if (!secret) {
      return false;
    }

    return verifySync({ token: token.trim(), secret }).valid;
  }

  /**
   * Verify an OTP code without creating a session. Deletes the code on success (one-time use).
   * Returns true if the code matched, false if missing or wrong.
   */
  async checkOTPCode(email: string, code: string): Promise<boolean> {
    const key = this.otpKey(email);
    const stored = await this.redis.get(key);

    if (!stored || stored !== code.trim()) {
      return false;
    }

    await this.redis.del(key);
    return true;
  }

  /**
   * After email OTP passes and TOTP is required, store a pending-TOTP-auth marker.
   * Key: admin:otp:pending:{email}, TTL: 5 minutes.
   */
  async setPendingTOTPAuth(email: string): Promise<void> {
    await this.redis.set(this.otpPendingAuthKey(email), "1", CODE_TTL_S);
  }

  /**
   * Atomically consume the pending-TOTP-auth marker.
   * Returns true and deletes the key if it exists; false if missing.
   */
  async consumePendingTOTPAuth(email: string): Promise<boolean> {
    const key = this.otpPendingAuthKey(email);
    const value = await this.redis.get(key);

    if (!value) {
      return false;
    }

    await this.redis.del(key);
    return true;
  }

  /**
   * Verify a session token. Returns the email if valid, null otherwise.
   */
  async verifySession(token: string): Promise<string | null> {
    return this.redis.get(this.sessionKey(token));
  }

  /**
   * Invalidate a session token (logout).
   */
  async invalidateSession(token: string): Promise<void> {
    await this.redis.del(this.sessionKey(token));
  }

  /**
   * Extend a session's TTL without rotating the token.
   * Returns the token if successful, null if the session does not exist.
   */
  async refreshSession(token: string): Promise<string | null> {
    const key = this.sessionKey(token);
    const email = await this.redis.get(key);
    if (!email) return null;
    await this.redis.expire(key, SESSION_TTL_S);
    return token;
  }

  private generateSessionToken(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
}
