import { redis } from "../redis/index.js";
import { RateLimiter } from "./rate-limiter.js";
export * from "./rate-limiter.js";
export * from "./fastify-hook.js";
/**
 * Default rate limiter for scan submissions
 * Allows 5 scans per 60 seconds per IP/email
 */
export const scanRateLimiter = new RateLimiter(redis, {
    windowSeconds: 60, // 1 minute window
    maxRequests: 5, // 5 requests per minute
    keyPrefix: "rate-limit:scan:",
});
/**
 * Rate limiter for email submissions
 * Allows 10 email submissions per 60 seconds per IP
 */
export const emailRateLimiter = new RateLimiter(redis, {
    windowSeconds: 60, // 1 minute window
    maxRequests: 10, // 10 requests per minute
    keyPrefix: "rate-limit:email:",
});
