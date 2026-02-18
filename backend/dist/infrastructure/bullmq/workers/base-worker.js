import { Worker } from "bullmq";
import { logger } from "../../logger/index.js";
import { defaultWorkerOptions, redisConnection } from "../config.js";
/**
 * Base Worker class
 * Provides common functionality for all workers
 */
export class BaseWorker {
    worker;
    workerName;
    constructor(queueName, options) {
        this.workerName = queueName;
        this.worker = new Worker(queueName, async (job) => {
            return this.process(job);
        }, {
            connection: redisConnection,
            ...defaultWorkerOptions,
            ...options,
        });
        this.setupEventHandlers();
    }
    /**
     * Setup event handlers for the worker
     */
    setupEventHandlers() {
        this.worker.on("completed", (job) => {
            logger.info(`[${this.workerName}] Job ${job.id} completed`);
            this.onCompleted(job);
        });
        this.worker.on("failed", (job, error) => {
            logger.error(`[${this.workerName}] Job ${job?.id} failed`, error);
            this.onFailed(job, error);
        });
        this.worker.on("active", (job) => {
            logger.info(`[${this.workerName}] Job ${job.id} started`);
            this.onActive(job);
        });
        this.worker.on("stalled", (jobId) => {
            logger.warn(`[${this.workerName}] Job ${jobId} stalled`);
            this.onStalled(jobId);
        });
        this.worker.on("error", (error) => {
            logger.error(`[${this.workerName}] Worker error`, error);
            this.onError(error);
        });
        this.worker.on("ready", () => {
            logger.info(`[${this.workerName}] Worker ready`);
        });
        this.worker.on("closing", () => {
            logger.info(`[${this.workerName}] Worker closing`);
        });
    }
    /**
     * Hook: Called when a job is completed
     */
    onCompleted(job) {
        // Override in subclass if needed
    }
    /**
     * Hook: Called when a job fails
     */
    onFailed(job, error) {
        // Override in subclass if needed
    }
    /**
     * Hook: Called when a job becomes active
     */
    onActive(job) {
        // Override in subclass if needed
    }
    /**
     * Hook: Called when a job is stalled
     */
    onStalled(jobId) {
        // Override in subclass if needed
    }
    /**
     * Hook: Called when worker encounters an error
     */
    onError(error) {
        // Override in subclass if needed
    }
    /**
     * Close the worker
     */
    async close() {
        await this.worker.close();
        logger.info(`[${this.workerName}] Worker closed`);
    }
    /**
     * Pause the worker
     */
    async pause() {
        await this.worker.pause();
        logger.info(`[${this.workerName}] Worker paused`);
    }
    /**
     * Resume the worker
     */
    async resume() {
        await this.worker.resume();
        logger.info(`[${this.workerName}] Worker resumed`);
    }
    /**
     * Get worker instance
     */
    getWorker() {
        return this.worker;
    }
}
