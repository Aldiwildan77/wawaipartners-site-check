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
            console.warn(`[WorkerManager] Worker "${name}" already registered, replacing...`);
        }
        this.workers.set(name, worker);
        console.log(`[WorkerManager] Worker "${name}" registered`);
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
            console.log(`[WorkerManager] Worker "${name}" unregistered`);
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
        console.log("[WorkerManager] All workers paused");
    }
    /**
     * Resume all workers
     */
    async resumeAll() {
        const promises = Array.from(this.workers.values()).map((worker) => worker.resume());
        await Promise.all(promises);
        console.log("[WorkerManager] All workers resumed");
    }
    /**
     * Close all workers
     */
    async closeAll() {
        const promises = Array.from(this.workers.values()).map((worker) => worker.close());
        await Promise.all(promises);
        this.workers.clear();
        console.log("[WorkerManager] All workers closed");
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
