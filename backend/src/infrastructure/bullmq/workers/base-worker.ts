import { Job, Worker, WorkerOptions } from "bullmq";

import { logger } from "../../logger/index.js";
import {
  workerActiveJobs,
  workerJobDuration,
  workerJobsTotal,
} from "../../metrics/worker-registry.js";
import { defaultWorkerOptions, redisConnection } from "../config.js";

/**
 * Base Worker class
 * Provides common functionality for all workers
 */
export abstract class BaseWorker<T = unknown, R = unknown> {
  protected worker: Worker;
  protected workerName: string;
  private jobStartTimes = new Map<string, bigint>();
  private isMetricsEnabled: boolean;

  constructor(queueName: string, options?: Partial<WorkerOptions>, metricsEnabled = false) {
    this.workerName = queueName;
    this.isMetricsEnabled = metricsEnabled;

    this.worker = new Worker(
      queueName,
      async (job: Job<T>) => {
        return this.process(job);
      },
      {
        connection: redisConnection,
        ...defaultWorkerOptions,
        ...options,
      },
    );

    this.setupEventHandlers();
  }

  /**
   * Process job - to be implemented by concrete workers
   */
  protected abstract process(job: Job<T>): Promise<R>;

  /**
   * Setup event handlers for the worker
   */
  protected setupEventHandlers(): void {
    this.worker.on("completed", (job: Job<T>) => {
      if (this.isMetricsEnabled) {
        const start = this.jobStartTimes.get(job.id!);
        if (start) {
          workerJobDuration.observe(
            { queue: this.workerName },
            Number(process.hrtime.bigint() - start) / 1e9,
          );
          this.jobStartTimes.delete(job.id!);
        }
        workerJobsTotal.inc({ queue: this.workerName, result: "completed" });
        workerActiveJobs.dec({ queue: this.workerName });
      }
      logger.info(`[${this.workerName}] Job ${job.id} completed`);
      this.onCompleted(job);
    });

    this.worker.on("failed", (job: Job<T> | undefined, error: Error) => {
      if (this.isMetricsEnabled && job?.id) {
        const start = this.jobStartTimes.get(job.id);
        if (start) {
          workerJobDuration.observe(
            { queue: this.workerName },
            Number(process.hrtime.bigint() - start) / 1e9,
          );
          this.jobStartTimes.delete(job.id);
        }
        workerJobsTotal.inc({ queue: this.workerName, result: "failed" });
        workerActiveJobs.dec({ queue: this.workerName });
      }
      logger.error(`[${this.workerName}] Job ${job?.id} failed`, error);
      this.onFailed(job, error);
    });

    this.worker.on("active", (job: Job<T>) => {
      if (this.isMetricsEnabled) {
        this.jobStartTimes.set(job.id!, process.hrtime.bigint());
        workerActiveJobs.inc({ queue: this.workerName });
      }
      logger.info(`[${this.workerName}] Job ${job.id} started`);
      this.onActive(job);
    });

    this.worker.on("stalled", (jobId: string) => {
      if (this.isMetricsEnabled) {
        this.jobStartTimes.delete(jobId);
        workerJobsTotal.inc({ queue: this.workerName, result: "stalled" });
        workerActiveJobs.dec({ queue: this.workerName });
      }
      logger.warn(`[${this.workerName}] Job ${jobId} stalled`);
      this.onStalled(jobId);
    });

    this.worker.on("error", (error: Error) => {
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
  protected onCompleted(job: Job<T>): void {
    // Override in subclass if needed
  }

  /**
   * Hook: Called when a job fails
   */
  protected onFailed(job: Job<T> | undefined, error: Error): void {
    // Override in subclass if needed
  }

  /**
   * Hook: Called when a job becomes active
   */
  protected onActive(job: Job<T>): void {
    // Override in subclass if needed
  }

  /**
   * Hook: Called when a job is stalled
   */
  protected onStalled(jobId: string): void {
    // Override in subclass if needed
  }

  /**
   * Hook: Called when worker encounters an error
   */
  protected onError(error: Error): void {
    // Override in subclass if needed
  }

  /**
   * Close the worker
   */
  async close(): Promise<void> {
    await this.worker.close();
    logger.info(`[${this.workerName}] Worker closed`);
  }

  /**
   * Pause the worker
   */
  async pause(): Promise<void> {
    await this.worker.pause();
    logger.info(`[${this.workerName}] Worker paused`);
  }

  /**
   * Resume the worker
   */
  async resume(): Promise<void> {
    await this.worker.resume();
    logger.info(`[${this.workerName}] Worker resumed`);
  }

  /**
   * Get worker instance
   */
  getWorker(): Worker {
    return this.worker;
  }
}
