/**
 * Redis Configuration Types
 */

import type { RedisOptions } from "ioredis";

/**
 * Redis client configuration
 */
export interface RedisConfig {
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  db?: number;
  keyPrefix?: string;
  maxRetriesPerRequest?: number | null;
  enableReadyCheck?: boolean;
  enableOfflineQueue?: boolean;
  connectTimeout?: number;
  lazyConnect?: boolean;
}

/**
 * Redis health status
 */
export interface RedisHealth {
  status: "connected" | "disconnected" | "connecting" | "reconnecting" | "error";
  uptime?: number;
  connectedClients?: number;
  usedMemory?: string;
  error?: string;
}

/**
 * Convert RedisConfig to ioredis RedisOptions
 */
export function toRedisOptions(config: RedisConfig): RedisOptions {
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
