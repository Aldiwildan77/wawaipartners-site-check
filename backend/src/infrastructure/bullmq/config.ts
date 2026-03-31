import { ConnectionOptions, QueueOptions, WorkerOptions } from "bullmq";

import { env } from "../../config/index.js";

/**
 * Redis connection configuration for BullMQ
 * NOTE: BullMQ does not support ioredis-level keyPrefix — use the prefix option
 * on Queue/Worker instead (see defaultQueueOptions / defaultWorkerOptions below).
 */
export const redisConnection: ConnectionOptions = {
  host: env.REDIS_HOST || "localhost",
  port: parseInt(env.REDIS_PORT || "6379", 10),
  ...(env.REDIS_USERNAME && { username: env.REDIS_USERNAME }),
  ...(env.REDIS_PASSWORD && { password: env.REDIS_PASSWORD }),
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: false,
};

/**
 * Default queue options
 */
export const defaultQueueOptions: Omit<QueueOptions, "connection"> = {
  ...(env.REDIS_KEY_PREFIX && { prefix: env.REDIS_KEY_PREFIX }),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: {
      age: 3600, // Keep completed jobs for 1 hour
      count: 100, // Keep last 100 completed jobs
    },
    removeOnFail: {
      age: 24 * 3600, // Keep failed jobs for 1 day
      count: 200, // Keep last 200 failed jobs
    },
  },
};

/**
 * Default worker options
 */
export const defaultWorkerOptions: Omit<WorkerOptions, "connection"> = {
  ...(env.REDIS_KEY_PREFIX && { prefix: env.REDIS_KEY_PREFIX }),
  concurrency: 5,
  limiter: {
    max: 10,
    duration: 1000, // 10 jobs per second
  },
  autorun: true,
};
