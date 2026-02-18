import { logger } from "../logger/index.js";
import { BaseWorker } from "./workers/index.js";

/**
 * Worker Manager
 * Manages all BullMQ workers in the application
 */
class WorkerManager {
  private workers: Map<string, BaseWorker<unknown, unknown>>;

  constructor() {
    this.workers = new Map();
  }

  /**
   * Register a worker
   */
  registerWorker(name: string, worker: BaseWorker<unknown, unknown>): void {
    if (this.workers.has(name)) {
      logger.warn(`[WorkerManager] Worker already registered, replacing...`, { worker: name });
    }

    this.workers.set(name, worker);
    logger.info(`[WorkerManager] Worker registered`, { worker: name });
  }

  /**
   * Get a worker by name
   */
  getWorker<T = unknown, R = unknown>(name: string): BaseWorker<T, R> | undefined {
    return this.workers.get(name) as BaseWorker<T, R> | undefined;
  }

  /**
   * Check if a worker exists
   */
  hasWorker(name: string): boolean {
    return this.workers.has(name);
  }

  /**
   * Unregister a worker
   */
  async unregisterWorker(name: string): Promise<void> {
    const worker = this.workers.get(name);
    if (worker) {
      await worker.close();
      this.workers.delete(name);
      logger.info(`[WorkerManager] Worker unregistered`, { worker: name });
    }
  }

  /**
   * Pause a specific worker
   */
  async pauseWorker(name: string): Promise<void> {
    const worker = this.workers.get(name);
    if (worker) {
      await worker.pause();
    } else {
      throw new Error(`Worker "${name}" not found`);
    }
  }

  /**
   * Resume a specific worker
   */
  async resumeWorker(name: string): Promise<void> {
    const worker = this.workers.get(name);
    if (worker) {
      await worker.resume();
    } else {
      throw new Error(`Worker "${name}" not found`);
    }
  }

  /**
   * Pause all workers
   */
  async pauseAll(): Promise<void> {
    const promises = Array.from(this.workers.values()).map((worker) => worker.pause());
    await Promise.all(promises);
    logger.info("[WorkerManager] All workers paused");
  }

  /**
   * Resume all workers
   */
  async resumeAll(): Promise<void> {
    const promises = Array.from(this.workers.values()).map((worker) => worker.resume());
    await Promise.all(promises);
    logger.info("[WorkerManager] All workers resumed");
  }

  /**
   * Close all workers
   */
  async closeAll(): Promise<void> {
    const promises = Array.from(this.workers.values()).map((worker) => worker.close());
    await Promise.all(promises);
    this.workers.clear();
    logger.info("[WorkerManager] All workers closed");
  }

  /**
   * Get all worker names
   */
  getWorkerNames(): string[] {
    return Array.from(this.workers.keys());
  }

  /**
   * Get worker count
   */
  getWorkerCount(): number {
    return this.workers.size;
  }
}

// Export singleton instance
export const workerManager = new WorkerManager();
