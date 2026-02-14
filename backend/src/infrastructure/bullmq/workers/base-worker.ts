import { Job, Worker, WorkerOptions } from "bullmq";

import { defaultWorkerOptions, redisConnection } from "../config.js";

/**
 * Base Worker class
 * Provides common functionality for all workers
 */
export abstract class BaseWorker<T = unknown, R = unknown> {
  protected worker: Worker;
  protected workerName: string;

  constructor(queueName: string, options?: Partial<WorkerOptions>) {
    this.workerName = queueName;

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
      console.log(`[${this.workerName}] Job ${job.id} completed`);
      this.onCompleted(job);
    });

    this.worker.on("failed", (job: Job<T> | undefined, error: Error) => {
      console.error(`[${this.workerName}] Job ${job?.id} failed:`, error.message);
      this.onFailed(job, error);
    });

    this.worker.on("active", (job: Job<T>) => {
      console.log(`[${this.workerName}] Job ${job.id} started`);
      this.onActive(job);
    });

    this.worker.on("stalled", (jobId: string) => {
      console.warn(`[${this.workerName}] Job ${jobId} stalled`);
      this.onStalled(jobId);
    });

    this.worker.on("error", (error: Error) => {
      console.error(`[${this.workerName}] Worker error:`, error);
      this.onError(error);
    });

    this.worker.on("ready", () => {
      console.log(`[${this.workerName}] Worker ready`);
    });

    this.worker.on("closing", () => {
      console.log(`[${this.workerName}] Worker closing`);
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
    console.log(`[${this.workerName}] Worker closed`);
  }

  /**
   * Pause the worker
   */
  async pause(): Promise<void> {
    await this.worker.pause();
    console.log(`[${this.workerName}] Worker paused`);
  }

  /**
   * Resume the worker
   */
  async resume(): Promise<void> {
    await this.worker.resume();
    console.log(`[${this.workerName}] Worker resumed`);
  }

  /**
   * Get worker instance
   */
  getWorker(): Worker {
    return this.worker;
  }
}
