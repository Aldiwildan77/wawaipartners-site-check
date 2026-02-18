import { logger } from "../logger/index.js";
import { RedisClient } from "../redis/redis-client.js";

export interface RateLimiterConfig {
  /**
   * Time window in seconds
   */
  windowSeconds: number;
  /**
   * Maximum number of requests allowed in the window
   */
  maxRequests: number;
  /**
   * Key prefix for Redis keys
   */
  keyPrefix?: string;
}

export interface RateLimitResult {
  /**
   * Whether the request is allowed
   */
  allowed: boolean;
  /**
   * Number of requests remaining in the current window
   */
  remaining: number;
  /**
   * Total limit
   */
  limit: number;
  /**
   * Time in seconds until the window resets
   */
  resetIn: number;
}

/**
 * Redis-based rate limiter using sliding window algorithm
 */
export class RateLimiter {
  private redis: RedisClient;
  private config: Required<RateLimiterConfig>;

  constructor(redis: RedisClient, config: RateLimiterConfig) {
    this.redis = redis;
    this.config = {
      keyPrefix: "rate-limit:",
      ...config,
    };
  }

  /**
   * Check if a request is allowed for the given identifier
   * @param identifier - Unique identifier (e.g., IP address, user ID, email)
   * @returns Rate limit result
   */
  async check(identifier: string): Promise<RateLimitResult> {
    const key = `${this.config.keyPrefix}${identifier}`;
    const now = Date.now();
    const windowMs = this.config.windowSeconds * 1000;
    const windowStart = now - windowMs;

    try {
      // Get the underlying Redis instance
      const client = this.redis.getInstance();

      // Use Redis pipeline for atomic operations
      const pipeline = client.pipeline();

      // Remove old entries outside the sliding window
      pipeline.zremrangebyscore(key, 0, windowStart);

      // Count requests in the current window
      pipeline.zcard(key);

      // Add current request
      pipeline.zadd(key, now, `${now}`);

      // Set expiry on the key
      pipeline.expire(key, this.config.windowSeconds);

      const results = await pipeline.exec();

      if (!results) {
        throw new Error("Redis pipeline execution failed");
      }

      // Get the count before adding the current request
      const count = (results[1][1] as number) || 0;

      const allowed = count < this.config.maxRequests;
      const remaining = Math.max(0, this.config.maxRequests - count - 1);

      // Calculate reset time
      const oldestEntry = await client.zrange(key, 0, 0, "WITHSCORES");
      const resetIn = oldestEntry.length > 0
        ? Math.ceil((parseInt(oldestEntry[1]) + windowMs - now) / 1000)
        : this.config.windowSeconds;

      return {
        allowed,
        remaining,
        limit: this.config.maxRequests,
        resetIn: Math.max(0, resetIn),
      };
    } catch (error) {
      logger.error("Rate limiter error", error as Error);
      // On error, allow the request to proceed (fail open)
      return {
        allowed: true,
        remaining: this.config.maxRequests,
        limit: this.config.maxRequests,
        resetIn: this.config.windowSeconds,
      };
    }
  }

  /**
   * Reset the rate limit for a given identifier
   * @param identifier - Unique identifier to reset
   */
  async reset(identifier: string): Promise<void> {
    const key = `${this.config.keyPrefix}${identifier}`;
    await this.redis.getInstance().del(key);
  }
}
