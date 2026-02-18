import { Queue } from "bullmq";
import { logger } from "../logger/index.js";
import { defaultQueueOptions, redisConnection } from "./config.js";
/**
 * Queue Manager
 * Generic queue management for BullMQ
 */
class QueueManager {
    queues;
    constructor() {
        this.queues = new Map();
    }
    /**
     * Create or get a queue
     */
    getQueue(name, options) {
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
    async addJob(queueName, jobName, data, options) {
        const queue = this.getQueue(queueName);
        return queue.add(jobName, data, options);
    }
    /**
     * Add multiple jobs to a queue in bulk
     */
    async addBulk(queueName, jobs) {
        const queue = this.getQueue(queueName);
        return queue.addBulk(jobs);
    }
    /**
     * Get a job by ID
     */
    async getJob(queueName, jobId) {
        const queue = this.getQueue(queueName);
        return queue.getJob(jobId);
    }
    /**
     * Get jobs by status
     */
    async getJobs(queueName, status, start = 0, end = -1) {
        const queue = this.getQueue(queueName);
        return queue.getJobs(status, start, end);
    }
    /**
     * Get job counts for a queue
     */
    async getJobCounts(queueName) {
        const queue = this.getQueue(queueName);
        return queue.getJobCounts();
    }
    /**
     * Remove a job by ID
     */
    async removeJob(queueName, jobId) {
        const job = await this.getJob(queueName, jobId);
        if (job) {
            await job.remove();
        }
    }
    /**
     * Pause a queue
     */
    async pauseQueue(queueName) {
        const queue = this.getQueue(queueName);
        await queue.pause();
        logger.info(`[QueueManager] Queue paused`, { queue: queueName });
    }
    /**
     * Resume a queue
     */
    async resumeQueue(queueName) {
        const queue = this.getQueue(queueName);
        await queue.resume();
        logger.info(`[QueueManager] Queue resumed`, { queue: queueName });
    }
    /**
     * Check if a queue is paused
     */
    async isPaused(queueName) {
        const queue = this.getQueue(queueName);
        return queue.isPaused();
    }
    /**
     * Drain a queue (remove all jobs)
     */
    async drainQueue(queueName, delayed = false) {
        const queue = this.getQueue(queueName);
        await queue.drain(delayed);
        logger.info(`[QueueManager] Queue drained`, { queue: queueName });
    }
    /**
     * Clean old jobs from a queue
     */
    async cleanQueue(queueName, grace, limit, type = "completed") {
        const queue = this.getQueue(queueName);
        return queue.clean(grace, limit, type);
    }
    /**
     * Obliterate a queue (remove all jobs and metadata)
     */
    async obliterateQueue(queueName) {
        const queue = this.getQueue(queueName);
        await queue.obliterate({ force: true });
        logger.info(`[QueueManager] Queue obliterated`, { queue: queueName });
    }
    /**
     * Close a specific queue
     */
    async closeQueue(queueName) {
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
    async closeAll() {
        const closePromises = Array.from(this.queues.values()).map((queue) => queue.close());
        await Promise.all(closePromises);
        this.queues.clear();
        logger.info("[QueueManager] All queues closed");
    }
    /**
     * Get all queue names
     */
    getQueueNames() {
        return Array.from(this.queues.keys());
    }
    /**
     * Check if a queue exists
     */
    hasQueue(queueName) {
        return this.queues.has(queueName);
    }
}
// Export singleton instance
export const queueManager = new QueueManager();
