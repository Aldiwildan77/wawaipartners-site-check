import { Job } from "bullmq";

import { crawl } from "../core/modules/crawler/crawler.js";
import { CrawlOptions, CrawlResult } from "../core/modules/crawler/types.js";
import { IScanRepository } from "../core/repositories/scan.js";
import { BaseWorker } from "../infrastructure/bullmq/index.js";

/**
 * Crawl job payload
 */
export interface CrawlJobPayload {
  scanId: string;
  url: string;
  checks: string[];
  maxPages: number;
  timeoutMs: number;
}

/**
 * Crawl job result
 */
export interface CrawlJobResult {
  scanId: string;
  status: "completed" | "failed";
  result?: CrawlResult;
  error?: string;
}

/**
 * Crawl Worker
 * Processes website crawl jobs
 */
export class CrawlWorker extends BaseWorker<CrawlJobPayload, CrawlJobResult> {
  private repository: IScanRepository;
  private queueName: string;

  constructor(queueName: string, repository: IScanRepository, concurrency = 3) {
    super(queueName, {
      concurrency,
      limiter: {
        max: 5,
        duration: 1000, // 5 crawls per second max
      },
    });

    this.queueName = queueName;
    this.repository = repository;
  }

  protected async process(job: Job<CrawlJobPayload>): Promise<CrawlJobResult> {
    const { scanId, url, checks, maxPages, timeoutMs } = job.data;

    try {
      console.log(`[CrawlWorker] Processing crawl ${scanId} for URL: ${url}`);

      // Update scan status to running
      await this.repository.update(scanId, {
        status: "running",
      });

      await job.updateProgress(10);

      // Prepare crawl options
      const options: CrawlOptions = {
        maxDepth: 3,
        maxPages,
        timeoutMs,
        checks: checks as never,
      };

      await job.updateProgress(20);

      // Execute crawl
      const result = await crawl(url, options);

      await job.updateProgress(90);

      // Update scan with results
      await this.repository.update(scanId, {
        status: "completed",
        result: result,
      });

      await job.updateProgress(100);

      console.log(`[CrawlWorker] Crawl ${scanId} completed successfully`);

      return {
        scanId,
        status: "completed",
        result,
      };
    } catch (error) {
      console.error(`[CrawlWorker] Error processing crawl ${scanId}:`, error);

      // Update scan with failure status
      await this.repository.update(scanId, {
        status: "failed",
      });

      return {
        scanId,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  protected onCompleted(job: Job<CrawlJobPayload>): void {
    const { scanId, url } = job.data;
    console.log(`[CrawlWorker] Crawl completed for ${url} (scan: ${scanId})`);
  }

  protected onFailed(job: Job<CrawlJobPayload> | undefined, error: Error): void {
    if (job) {
      const { scanId, url } = job.data;
      console.error(`[CrawlWorker] Crawl failed for ${url} (scan: ${scanId}):`, error.message);
    }
  }
}
