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
