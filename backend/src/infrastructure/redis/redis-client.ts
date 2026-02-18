import { Redis } from "ioredis";

import { logger } from "../logger/index.js";
import { RedisConfig, RedisHealth, toRedisOptions } from "./types.js";

/**
 * Redis Client
 * Class-based Redis client for dependency injection
 */
export class RedisClient {
  private client: Redis;
  private config: RedisConfig;
  private isConnected: boolean = false;

  constructor(config: RedisConfig) {
    this.config = config;
    const options = toRedisOptions(config);
    this.client = new Redis(options);
    this.setupEventHandlers();
  }

  /**
   * Setup event handlers for Redis client
   */
  private setupEventHandlers(): void {
    this.client.on("connect", () => {
      this.isConnected = true;
      logger.info("[RedisClient] Connected to Redis");
    });

    this.client.on("ready", () => {
      logger.info("[RedisClient] Redis is ready");
    });

    this.client.on("error", (error: Error) => {
      logger.error("[RedisClient] Redis error", error);
    });

    this.client.on("close", () => {
      this.isConnected = false;
      logger.info("[RedisClient] Redis connection closed");
    });

    this.client.on("reconnecting", () => {
      logger.info("[RedisClient] Reconnecting to Redis");
    });

    this.client.on("end", () => {
      this.isConnected = false;
      logger.info("[RedisClient] Redis connection ended");
    });
  }

  /**
   * Get the underlying Redis instance
   */
  getInstance(): Redis {
    return this.client;
  }

  /**
   * Check if client is connected
   */
  connected(): boolean {
    return this.isConnected && this.client.status === "ready";
  }

  /**
   * Connect to Redis (if using lazyConnect)
   */
  async connect(): Promise<void> {
    if (!this.connected()) {
      await this.client.connect();
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    await this.client.quit();
    logger.info("[RedisClient] Disconnected from Redis");
  }

  /**
   * Force disconnect (ungraceful)
   */
  async forceDisconnect(): Promise<void> {
    this.client.disconnect();
    logger.info("[RedisClient] Force disconnected from Redis");
  }

  /**
   * Ping Redis server
   */
  async ping(): Promise<string> {
    return this.client.ping();
  }

  /**
   * Get health status
   */
  async getHealth(): Promise<RedisHealth> {
    try {
      if (!this.connected()) {
        return {
          status: "disconnected",
        };
      }

      const info = await this.client.info();
      const lines = info.split("\r\n");

      const stats: Record<string, string> = {};
      for (const line of lines) {
        const [key, value] = line.split(":");
        if (key && value) {
          stats[key] = value;
        }
      }

      return {
        status: "connected",
        uptime: parseInt(stats.uptime_in_seconds || "0", 10),
        connectedClients: parseInt(stats.connected_clients || "0", 10),
        usedMemory: stats.used_memory_human,
      };
    } catch (error) {
      return {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Flush all data (use with caution!)
   */
  async flushAll(): Promise<void> {
    await this.client.flushall();
    logger.info("[RedisClient] Flushed all data");
  }

  /**
   * Flush current database
   */
  async flushDb(): Promise<void> {
    await this.client.flushdb();
    logger.info("[RedisClient] Flushed current database");
  }

  /**
   * Get a value by key
   */
  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  /**
   * Set a value
   */
  async set(key: string, value: string, ttl?: number): Promise<"OK" | null> {
    if (ttl) {
      return this.client.set(key, value, "EX", ttl);
    }
    return this.client.set(key, value);
  }

  /**
   * Delete a key
   */
  async del(key: string): Promise<number> {
    return this.client.del(key);
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<number> {
    return this.client.exists(key);
  }

  /**
   * Set expiration on a key
   */
  async expire(key: string, seconds: number): Promise<number> {
    return this.client.expire(key, seconds);
  }

  /**
   * Get time to live for a key
   */
  async ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  /**
   * Get all keys matching pattern
   */
  async keys(pattern: string): Promise<string[]> {
    return this.client.keys(pattern);
  }

  /**
   * Increment a value
   */
  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  /**
   * Increment by amount
   */
  async incrBy(key: string, amount: number): Promise<number> {
    return this.client.incrby(key, amount);
  }

  /**
   * Decrement a value
   */
  async decr(key: string): Promise<number> {
    return this.client.decr(key);
  }

  /**
   * Decrement by amount
   */
  async decrBy(key: string, amount: number): Promise<number> {
    return this.client.decrby(key, amount);
  }

  /**
   * Get configuration
   */
  getConfig(): RedisConfig {
    return { ...this.config };
  }
}
