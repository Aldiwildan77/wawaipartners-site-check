import { Job, Queue, QueueOptions } from "bullmq";

import { logger } from "../logger/index.js";
import { defaultQueueOptions, redisConnection } from "./config.js";
import { JobOptions, JobStatus } from "./types.js";

/**
 * Queue Manager
 * Generic queue management for BullMQ
 */
class QueueManager {
  private queues: Map<string, Queue>;

  constructor() {
    this.queues = new Map();
  }

  /**
   * Create or get a queue
   */
  getQueue(name: string, options?: Partial<QueueOptions>): Queue {
    let queue = this.queues.get(name);

    if (!queue) {
      queue = new Queue(name, {
        connection: redisConnection,
        ...defaultQueueOptions,
        ...options,
      });

      this.queues.set(name, queue);
      logger.info(`[QueueManager] Queue created`, { queue: name });
    }

    return queue;
  }

  /**
   * Add a job to a queue
   */
  async addJob<T = unknown>(
    queueName: string,
    jobName: string,
    data: T,
    options?: JobOptions
  ): Promise<Job<T>> {
    const queue = this.getQueue(queueName);
    return queue.add(jobName, data, options);
  }

  /**
   * Add multiple jobs to a queue in bulk
   */
  async addBulk<T = unknown>(
    queueName: string,
    jobs: Array<{ name: string; data: T; opts?: JobOptions }>
  ): Promise<Job<T>[]> {
    const queue = this.getQueue(queueName);
    return queue.addBulk(jobs);
  }

  /**
   * Get a job by ID
   */
  async getJob<T = unknown>(queueName: string, jobId: string): Promise<Job<T> | undefined> {
    const queue = this.getQueue(queueName);
    return queue.getJob(jobId);
  }

  /**
   * Get jobs by status
   */
  async getJobs<T = unknown>(
    queueName: string,
    status?: JobStatus | JobStatus[],
    start = 0,
    end = -1
  ): Promise<Job<T>[]> {
    const queue = this.getQueue(queueName);
    return queue.getJobs(status, start, end);
  }

  /**
   * Get job counts for a queue
   */
  async getJobCounts(queueName: string) {
    const queue = this.getQueue(queueName);
    return queue.getJobCounts();
  }

  /**
   * Remove a job by ID
   */
  async removeJob(queueName: string, jobId: string): Promise<void> {
    const job = await this.getJob(queueName, jobId);
    if (job) {
      await job.remove();
    }
  }

  /**
   * Pause a queue
   */
  async pauseQueue(queueName: string): Promise<void> {
    const queue = this.getQueue(queueName);
    await queue.pause();
    logger.info(`[QueueManager] Queue paused`, { queue: queueName });
  }

  /**
   * Resume a queue
   */
  async resumeQueue(queueName: string): Promise<void> {
    const queue = this.getQueue(queueName);
    await queue.resume();
    logger.info(`[QueueManager] Queue resumed`, { queue: queueName });
  }

  /**
   * Check if a queue is paused
   */
  async isPaused(queueName: string): Promise<boolean> {
    const queue = this.getQueue(queueName);
    return queue.isPaused();
  }

  /**
   * Drain a queue (remove all jobs)
   */
  async drainQueue(queueName: string, delayed = false): Promise<void> {
    const queue = this.getQueue(queueName);
    await queue.drain(delayed);
    logger.info(`[QueueManager] Queue drained`, { queue: queueName });
  }

  /**
   * Clean old jobs from a queue
   */
  async cleanQueue(
    queueName: string,
    grace: number,
    limit: number,
    type: "completed" | "failed" | "delayed" | "wait" | "active" | "paused" = "completed"
  ): Promise<string[]> {
    const queue = this.getQueue(queueName);
    return queue.clean(grace, limit, type);
  }

  /**
   * Obliterate a queue (remove all jobs and metadata)
   */
  async obliterateQueue(queueName: string): Promise<void> {
    const queue = this.getQueue(queueName);
    await queue.obliterate({ force: true });
    logger.info(`[QueueManager] Queue obliterated`, { queue: queueName });
  }

  /**
   * Close a specific queue
   */
  async closeQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    if (queue) {
      await queue.close();
      this.queues.delete(queueName);
      logger.info(`[QueueManager] Queue closed`, { queue: queueName });
    }
  }

  /**
   * Close all queues
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.queues.values()).map((queue) => queue.close());
    await Promise.all(closePromises);
    this.queues.clear();
    logger.info("[QueueManager] All queues closed");
  }

  /**
   * Get all queue names
   */
  getQueueNames(): string[] {
    return Array.from(this.queues.keys());
  }

  /**
   * Check if a queue exists
   */
  hasQueue(queueName: string): boolean {
    return this.queues.has(queueName);
  }
}

// Export singleton instance
export const queueManager = new QueueManager();
