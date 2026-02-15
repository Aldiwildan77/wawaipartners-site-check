/**
 * Redis Infrastructure
 *
 * Class-based Redis client for dependency injection.
 *
 * ## Basic Usage
 *
 * ### Using the default instance
 * ```ts
 * import { redis } from './infrastructure/redis';
 *
 * await redis.set('key', 'value');
 * const value = await redis.get('key');
 * ```
 *
 * ### Creating a custom instance (DI)
 * ```ts
 * import { RedisClient } from './infrastructure/redis';
 *
 * const client = new RedisClient({
 *   host: 'localhost',
 *   port: 6379,
 *   password: 'secret'
 * });
 *
 * await client.connect();
 * ```
 *
 * ### Health check
 * ```ts
 * const health = await redis.getHealth();
 * console.log(health.status); // 'connected' | 'disconnected' | 'error'
 * ```
 */
export * from "./redis-client.js";
export * from "./types.js";
import { env } from "../../config/index.js";
import { RedisClient } from "./redis-client.js";
/**
 * Default Redis client instance
 * This is a singleton for convenience, but you can create your own instances
 */
export const redis = new RedisClient({
    host: env.REDIS_HOST || "localhost",
    port: parseInt(env.REDIS_PORT || "6379", 10),
    ...(env.REDIS_USERNAME && { username: env.REDIS_USERNAME }),
    ...(env.REDIS_PASSWORD && { password: env.REDIS_PASSWORD }),
    ...(env.REDIS_KEY_PREFIX && { keyPrefix: env.REDIS_KEY_PREFIX }),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
});
