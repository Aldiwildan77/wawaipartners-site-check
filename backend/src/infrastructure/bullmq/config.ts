import { ConnectionOptions, QueueOptions, WorkerOptions } from "bullmq";

import { env } from "../../config/index.js";

/**
 * Redis connection configuration for BullMQ
 */
export const redisConnection: ConnectionOptions = {
  host: env.REDIS_HOST || "localhost",
  port: parseInt(env.REDIS_PORT || "6379", 10),
  ...(env.REDIS_USERNAME && { username: env.REDIS_USERNAME }),
  ...(env.REDIS_PASSWORD && { password: env.REDIS_PASSWORD }),
  ...(env.REDIS_KEY_PREFIX && { keyPrefix: env.REDIS_KEY_PREFIX }),
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: false,
};

/**
 * Default queue options
 */
export const defaultQueueOptions: Omit<QueueOptions, "connection"> = {
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: {
      age: 86400, // Keep completed jobs for 24 hours
      count: 1000, // Keep last 1000 completed jobs
    },
    removeOnFail: {
      age: 604800, // Keep failed jobs for 7 days
      count: 5000, // Keep last 5000 failed jobs
    },
  },
};

/**
 * Default worker options
 */
export const defaultWorkerOptions: Omit<WorkerOptions, "connection"> = {
  concurrency: 5,
  limiter: {
    max: 10,
    duration: 1000, // 10 jobs per second
  },
  autorun: true,
};
