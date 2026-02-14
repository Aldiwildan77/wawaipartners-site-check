/**
 * BullMQ Infrastructure
 *
 * Generic, reusable queue and worker management.
 *
 * ## Basic Usage
 *
 * ### Queue Operations
 * ```ts
 * import { queueManager } from './infrastructure/bullmq';
 *
 * // Add a job
 * const job = await queueManager.addJob('my-queue', 'process-data', { id: 123 });
 *
 * // Get job status
 * const myJob = await queueManager.getJob('my-queue', job.id);
 *
 * // Get job counts
 * const counts = await queueManager.getJobCounts('my-queue');
 * ```
 *
 * ### Worker Setup
 * ```ts
 * import { BaseWorker, workerManager } from './infrastructure/bullmq';
 *
 * // Define your worker
 * class MyWorker extends BaseWorker<MyJobData, MyJobResult> {
 *   protected async process(job: Job<MyJobData>): Promise<MyJobResult> {
 *     // Your processing logic
 *     return { success: true };
 *   }
 * }
 *
 * // Register worker
 * const worker = new MyWorker('my-queue', { concurrency: 3 });
 * workerManager.registerWorker('my-worker', worker);
 * ```
 *
 * ### Cleanup
 * ```ts
 * // On shutdown
 * await workerManager.closeAll();
 * await queueManager.closeAll();
 * ```
 */

export * from "./config.js";
export * from "./queue-manager.js";
export * from "./types.js";
export * from "./worker-manager.js";
export * from "./workers/index.js";
