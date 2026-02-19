import { randomInt } from "crypto";
import { RedisClient } from "../redis/redis-client.js";

const CODE_TTL_S = 5 * 60;        // 5 minutes
const SESSION_TTL_S = 24 * 60 * 60; // 24 hours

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
    const token = this.generateSessionToken();
    await this.redis.set(
      this.sessionKey(token),
      email.trim().toLowerCase(),
      SESSION_TTL_S,
    );

    return token;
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
