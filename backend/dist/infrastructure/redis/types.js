/**
 * Redis Configuration Types
 */
/**
 * Convert RedisConfig to ioredis RedisOptions
 */
export function toRedisOptions(config) {
    return {
        host: config.host,
        port: config.port,
        username: config.username,
        password: config.password,
        db: config.db,
        keyPrefix: config.keyPrefix,
        maxRetriesPerRequest: config.maxRetriesPerRequest,
        enableReadyCheck: config.enableReadyCheck,
        enableOfflineQueue: config.enableOfflineQueue,
        connectTimeout: config.connectTimeout,
        lazyConnect: config.lazyConnect,
    };
}
