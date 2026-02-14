/**
 * Generic BullMQ Types
 */

import type { JobsOptions, JobType } from "bullmq";

/**
 * Re-export BullMQ types for convenience
 */
export type JobOptions = JobsOptions;
export type JobStatus = JobType;
