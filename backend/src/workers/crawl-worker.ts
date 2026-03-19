import { Job } from "bullmq";

import { env } from "../config/index.js";
import { crawl } from "../core/modules/crawler/crawler.js";
import { CrawlOptions, CrawlResult } from "../core/modules/crawler/types.js";
import { generateScanReportPdf } from "../core/modules/pdf-report.js";
import { URLListService } from "../core/modules/url-list.js";
import { IScanRepository } from "../core/repositories/scan.js";
import { BaseWorker, queueManager } from "../infrastructure/bullmq/index.js";
import { logger } from "../infrastructure/logger/index.js";
import { pdfGenerator } from "../infrastructure/pdf/index.js";
import { EmailJobPayload } from "./email-worker.js";

/**
 * Crawl job payload
 */
export interface CrawlJobPayload {
  scanId: string;
  url: string;
  checks: string[];
  maxPages: number;
  timeoutMs: number;
  emailQueueName?: string;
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
  private emailQueueName: string;
  private urlListService: URLListService;

  constructor(
    crawlQueueName: string,
    emailQueueName: string,
    repository: IScanRepository,
    urlListService: URLListService,
    concurrency = 3,
    isMetricsEnabled = false,
  ) {
    super(
      crawlQueueName,
      {
        concurrency,
        limiter: {
          max: 5,
          duration: 1000, // 5 crawls per second max
        },
      },
      isMetricsEnabled,
    );

    this.queueName = crawlQueueName;
    this.repository = repository;
    this.emailQueueName = emailQueueName;
    this.urlListService = urlListService;
  }

  protected async process(job: Job<CrawlJobPayload>): Promise<CrawlJobResult> {
    const { scanId, url, checks, maxPages, timeoutMs } = job.data;

    try {
      logger.info("[CrawlWorker] Processing crawl", { scanId, url });

      // Update scan status to running
      await this.repository.update(scanId, {
        status: "running",
      });

      await job.updateProgress(10);

      // Prepare crawl options
      const urlListService = this.urlListService;
      const options: CrawlOptions = {
        maxDepth: 3,
        maxPages,
        timeoutMs,
        checks: checks as never,
        // Map pagesVisited/maxPages → 20-85% progress range
        onProgress: (pagesVisited, max) => {
          const crawlPct = 20 + Math.round((pagesVisited / max) * 65);
          job.updateProgress(Math.min(crawlPct, 85)).catch(() => {});
        },
        // Whitelist check: skip HTTP check and count as OK if domain is whitelisted
        isURLWhitelisted: async (url: string) => {
          const match = await urlListService.checkURL(url);
          return match?.type === "whitelist";
        },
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

      logger.info("[CrawlWorker] Crawl completed successfully", { scanId });

      return {
        scanId,
        status: "completed",
        result,
      };
    } catch (error) {
      logger.error("[CrawlWorker] Error processing crawl", {
        scanId,
        err: (error as Error).message,
      });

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

  protected async onCompleted(job: Job<CrawlJobPayload>): Promise<void> {
    const { scanId, url, checks } = job.data;
    const result = job.returnvalue as CrawlJobResult;
    logger.info("[CrawlWorker] Crawl completed", { scanId, url });

    // Queue email job if scan completed successfully and email exists
    if (result && result.status === "completed" && result.result) {
      try {
        // Get scan data to retrieve email
        const scanData = await this.repository.findById(scanId);

        if (scanData && scanData.email && scanData.email.trim() !== "") {
          logger.info("[CrawlWorker] Queueing email", { scanId, to: scanData.email });

          // Generate PDF if enabled
          let pdfBuffer: Buffer | undefined;
          if (env.ENABLE_PDF_GENERATION) {
            try {
              pdfBuffer = await generateScanReportPdf(pdfGenerator, {
                url,
                scanId,
                completedAt: scanData.completed_at?.toISOString() || new Date().toISOString(),
                checks,
                result: result.result,
              });
              logger.info("[CrawlWorker] PDF generated", { scanId });
            } catch (pdfError) {
              logger.error("[CrawlWorker] Failed to generate PDF", {
                scanId,
                err: (pdfError as Error).message,
              });
              // Continue without PDF
            }
          }

          // Queue email job
          const emailPayload: EmailJobPayload = {
            scanId,
            to: scanData.email,
            url,
            checks,
            result: result.result,
            completedAt: scanData.completed_at?.toISOString() || new Date().toISOString(),
            pdfBuffer,
          };

          await queueManager.addJob<EmailJobPayload>(
            this.emailQueueName,
            "send-result-email",
            emailPayload,
            {
              attempts: 3,
              backoff: {
                type: "exponential",
                delay: 2000,
              },
            },
          );

          logger.info("[CrawlWorker] Email job queued", { scanId });
        } else {
          logger.info("[CrawlWorker] No email provided, skipping email", { scanId });
        }
      } catch (error) {
        logger.error("[CrawlWorker] Failed to queue email", {
          scanId,
          err: (error as Error).message,
        });
      }
    }
  }

  protected onFailed(job: Job<CrawlJobPayload> | undefined, error: Error): void {
    if (job) {
      const { scanId, url } = job.data;
      logger.error("[CrawlWorker] Crawl failed", { scanId, url, err: error.message });
    }
  }
}
