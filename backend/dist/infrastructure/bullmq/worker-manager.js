import { logger } from "../logger/index.js";
/**
 * Worker Manager
 * Manages all BullMQ workers in the application
 */
class WorkerManager {
    workers;
    constructor() {
        this.workers = new Map();
    }
    /**
     * Register a worker
     */
    registerWorker(name, worker) {
        if (this.workers.has(name)) {
            logger.warn(`[WorkerManager] Worker already registered, replacing...`, { worker: name });
        }
        this.workers.set(name, worker);
        logger.info(`[WorkerManager] Worker registered`, { worker: name });
    }
    /**
     * Get a worker by name
     */
    getWorker(name) {
        return this.workers.get(name);
    }
    /**
     * Check if a worker exists
     */
    hasWorker(name) {
        return this.workers.has(name);
    }
    /**
     * Unregister a worker
     */
    async unregisterWorker(name) {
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
    async pauseWorker(name) {
        const worker = this.workers.get(name);
        if (worker) {
            await worker.pause();
        }
        else {
            throw new Error(`Worker "${name}" not found`);
        }
    }
    /**
     * Resume a specific worker
     */
    async resumeWorker(name) {
        const worker = this.workers.get(name);
        if (worker) {
            await worker.resume();
        }
        else {
            throw new Error(`Worker "${name}" not found`);
        }
    }
    /**
     * Pause all workers
     */
    async pauseAll() {
        const promises = Array.from(this.workers.values()).map((worker) => worker.pause());
        await Promise.all(promises);
        logger.info("[WorkerManager] All workers paused");
    }
    /**
     * Resume all workers
     */
    async resumeAll() {
        const promises = Array.from(this.workers.values()).map((worker) => worker.resume());
        await Promise.all(promises);
        logger.info("[WorkerManager] All workers resumed");
    }
    /**
     * Close all workers
     */
    async closeAll() {
        const promises = Array.from(this.workers.values()).map((worker) => worker.close());
        await Promise.all(promises);
        this.workers.clear();
        logger.info("[WorkerManager] All workers closed");
    }
    /**
     * Get all worker names
     */
    getWorkerNames() {
        return Array.from(this.workers.keys());
    }
    /**
     * Get worker count
     */
    getWorkerCount() {
        return this.workers.size;
    }
}
// Export singleton instance
export const workerManager = new WorkerManager();
