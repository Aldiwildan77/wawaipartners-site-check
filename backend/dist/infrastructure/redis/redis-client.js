import { Redis } from "ioredis";
import { logger } from "../logger/index.js";
import { toRedisOptions } from "./types.js";
/**
 * Redis Client
 * Class-based Redis client for dependency injection
 */
export class RedisClient {
    client;
    config;
    isConnected = false;
    constructor(config) {
        this.config = config;
        const options = toRedisOptions(config);
        this.client = new Redis(options);
        this.setupEventHandlers();
    }
    /**
     * Setup event handlers for Redis client
     */
    setupEventHandlers() {
        this.client.on("connect", () => {
            this.isConnected = true;
            logger.info("[RedisClient] Connected to Redis");
        });
        this.client.on("ready", () => {
            logger.info("[RedisClient] Redis is ready");
        });
        this.client.on("error", (error) => {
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
    getInstance() {
        return this.client;
    }
    /**
     * Check if client is connected
     */
    connected() {
        return this.isConnected && this.client.status === "ready";
    }
    /**
     * Connect to Redis (if using lazyConnect)
     */
    async connect() {
        if (!this.connected()) {
            await this.client.connect();
        }
    }
    /**
     * Disconnect from Redis
     */
    async disconnect() {
        await this.client.quit();
        logger.info("[RedisClient] Disconnected from Redis");
    }
    /**
     * Force disconnect (ungraceful)
     */
    async forceDisconnect() {
        this.client.disconnect();
        logger.info("[RedisClient] Force disconnected from Redis");
    }
    /**
     * Ping Redis server
     */
    async ping() {
        return this.client.ping();
    }
    /**
     * Get health status
     */
    async getHealth() {
        try {
            if (!this.connected()) {
                return {
                    status: "disconnected",
                };
            }
            const info = await this.client.info();
            const lines = info.split("\r\n");
            const stats = {};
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
        }
        catch (error) {
            return {
                status: "error",
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    }
    /**
     * Flush all data (use with caution!)
     */
    async flushAll() {
        await this.client.flushall();
        logger.info("[RedisClient] Flushed all data");
    }
    /**
     * Flush current database
     */
    async flushDb() {
        await this.client.flushdb();
        logger.info("[RedisClient] Flushed current database");
    }
    /**
     * Get a value by key
     */
    async get(key) {
        return this.client.get(key);
    }
    /**
     * Set a value
     */
    async set(key, value, ttl) {
        if (ttl) {
            return this.client.set(key, value, "EX", ttl);
        }
        return this.client.set(key, value);
    }
    /**
     * Delete a key
     */
    async del(key) {
        return this.client.del(key);
    }
    /**
     * Check if key exists
     */
    async exists(key) {
        return this.client.exists(key);
    }
    /**
     * Set expiration on a key
     */
    async expire(key, seconds) {
        return this.client.expire(key, seconds);
    }
    /**
     * Get time to live for a key
     */
    async ttl(key) {
        return this.client.ttl(key);
    }
    /**
     * Get all keys matching pattern
     */
    async keys(pattern) {
        return this.client.keys(pattern);
    }
    /**
     * Increment a value
     */
    async incr(key) {
        return this.client.incr(key);
    }
    /**
     * Increment by amount
     */
    async incrBy(key, amount) {
        return this.client.incrby(key, amount);
    }
    /**
     * Decrement a value
     */
    async decr(key) {
        return this.client.decr(key);
    }
    /**
     * Decrement by amount
     */
    async decrBy(key, amount) {
        return this.client.decrby(key, amount);
    }
    /**
     * Get configuration
     */
    getConfig() {
        return { ...this.config };
    }
}
