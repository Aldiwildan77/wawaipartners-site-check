import { env } from "../../config/index.js";
import { logger } from "../../infrastructure/logger/index.js";
import { queueManager } from "../../infrastructure/bullmq/index.js";
import { MailerService } from "../../infrastructure/mailer/index.js";
import { pdfGenerator } from "../../infrastructure/pdf/index.js";
import { CrawlJobPayload } from "../../workers/crawl-worker.js";
import { EmailJobPayload } from "../../workers/email-worker.js";
import { ScanResult } from "../entities/scan.js";
import { IScanRepository } from "../repositories/scan.js";
import { CrawlResult } from "./crawler/types.js";
import { generateScanReportPdf } from "./pdf-report.js";

interface ScanServiceConfig {
  mailer: MailerService;
  repository: IScanRepository;
  maxPages: number;
  timeoutMs: number;
  crawlQueueName: string;
  emailQueueName: string;
}

export class ScanService {
  private mailer: MailerService;
  private repository: IScanRepository;
  private maxPages: number;
  private timeoutMs: number;
  private crawlQueueName: string;
  private emailQueueName: string;

  constructor(config: ScanServiceConfig) {
    this.mailer = config.mailer;
    this.repository = config.repository;
    this.maxPages = config.maxPages;
    this.timeoutMs = config.timeoutMs;
    this.crawlQueueName = config.crawlQueueName;
    this.emailQueueName = config.emailQueueName;
  }

  async executeScan(params: {
    scanId: string;
    url: string;
    checks: string[];
    email?: string;
  }): Promise<{ scanId: string; status: string }> {
    const { scanId, url, checks, email } = params;

    try {
      // Create initial scan record
      await this.repository.create({
        id: scanId,
        url,
        status: "pending",
        checks: JSON.parse(JSON.stringify(checks)),
        email,
      });

      // Add job to crawl queue
      const jobPayload: CrawlJobPayload = {
        scanId,
        url,
        checks,
        maxPages: this.maxPages,
        timeoutMs: this.timeoutMs,
      };

      await queueManager.addJob<CrawlJobPayload>(this.crawlQueueName, "crawl", jobPayload, {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2000,
        },
      });

      logger.info("[ScanService] Crawl job queued", { scanId });

      return {
        scanId,
        status: "pending",
      };
    } catch (err) {
      logger.error("[ScanService] Failed to queue scan", err);

      // Update scan state to failed
      await this.repository.update(scanId, {
        status: "failed",
      });

      return {
        scanId,
        status: "failed",
      };
    }
  }

  async getScanResult(scanId: string): Promise<ScanResult | null> {
    if (!this.repository) {
      return null;
    }

    const scanResult = await this.repository.findById(scanId);

    if (!scanResult) {
      return null;
    }

    const rawResult = scanResult.result
      ? (JSON.parse(scanResult.result) as Record<string, unknown>)
      : null;

    const safeUrls = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? (arr as string[]).filter((u) => {
            try {
              new URL(u);
              return true;
            } catch {
              return false;
            }
          })
        : [];

    const safeEmails = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? (arr as string[]).filter((e) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
        : [];

    const normalizedResult: CrawlResult | null = rawResult
      ? ({
          ...rawResult,
          subdomainPageCount: (rawResult.subdomainPageCount as number) ?? 0,
          subdomainPageUrls: safeUrls(rawResult.subdomainPageUrls),
          pageUrls: safeUrls(rawResult.pageUrls),
          emails: safeEmails(rawResult.emails),
          sitemapOnlyPages: rawResult.sitemapOnlyPages
            ? safeUrls(rawResult.sitemapOnlyPages)
            : undefined,
        } as CrawlResult)
      : null;

    const result: ScanResult = {
      serial: scanResult.serial,
      url: scanResult.url,
      email: scanResult.email,
      status: scanResult.status,
      completedAt: scanResult.completed_at
        ? scanResult.completed_at.toISOString()
        : new Date().toISOString(),
      checks: JSON.parse(scanResult.checks) as string[],
      result: normalizedResult,
    };

    return result;
  }

  async submitEmail(scanId: string, email: string): Promise<void> {
    const scanResult = await this.repository?.findById(scanId);

    if (!scanResult) {
      throw new Error("Scan not found");
    }

    if (scanResult.status !== "completed") {
      throw new Error("Scan is not completed yet");
    }

    if (scanResult.email && scanResult.email !== email) {
      throw new Error("Email already submitted for this scan");
    }

    // Add email to database
    await this.repository.addEmail(scanId, email);

    const checks = JSON.parse(scanResult.checks) as string[];
    const result = JSON.parse(scanResult.result!) as CrawlResult;
    const completedAt = scanResult.completed_at?.toISOString() || new Date().toISOString();

    // Conditionally generate PDF report in module layer
    let pdfBuffer: Buffer | undefined;
    if (env.ENABLE_PDF_GENERATION) {
      logger.info("[ScanService] Generating PDF report", { scanId });
      pdfBuffer = await generateScanReportPdf(pdfGenerator, {
        url: scanResult.url,
        scanId,
        completedAt,
        checks,
        result,
      });
      logger.info("[ScanService] PDF generated", { scanId, bytes: pdfBuffer.length });
    } else {
      logger.info("[ScanService] PDF generation disabled, skipping", { scanId });
    }

    logger.info("[ScanService] Queuing email job", {
      scanId,
      hasPdf: !!pdfBuffer,
      pdfBytes: pdfBuffer?.length ?? 0,
    });

    // Queue email job with optional PDF buffer
    const emailPayload: EmailJobPayload = {
      scanId,
      to: email,
      url: scanResult.url,
      checks,
      result,
      completedAt,
      pdfBuffer,
    };

    await queueManager.addJob<EmailJobPayload>(this.emailQueueName, "send-email", emailPayload, {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1000,
      },
    });

    logger.info("[ScanService] Email job queued", { scanId });
  }

  async getJobStatus(scanId: string): Promise<{
    status: string;
    progress?: number;
  }> {
    // Get scan from database
    const scan = await this.repository.findById(scanId);

    if (!scan) {
      throw new Error("Scan not found");
    }

    // If scan is still pending or running, try to get job progress
    if (scan.status === "pending" || scan.status === "running") {
      try {
        const jobs = await queueManager.getJobs(this.crawlQueueName, ["active", "waiting"]);
        const job = jobs.find((j) => (j.data as CrawlJobPayload).scanId === scanId);

        if (job) {
          const progress = await job.progress;
          return {
            status: scan.status,
            progress: typeof progress === "number" ? progress : 0,
          };
        }
      } catch (err) {
        logger.error("[ScanService] Error getting job status", err);
      }
    }

    return {
      status: scan.status,
      progress: scan.status === "completed" ? 100 : undefined,
    };
  }

  async createAutoResult(
    scanId: string,
    url: string,
    checks: string[],
    match: { type: 'whitelist' | 'blacklist'; note: string | null },
    email: string,
  ): Promise<{ scanId: string; status: string }> {
    const isWhitelist = match.type === 'whitelist';
    const status = isWhitelist ? 'completed' as const : 'failed' as const;

    const stubResult: CrawlResult = {
      pages: [],
      visited: 0,
      pageCount: 0,
      pageUrls: [],
      subdomainPageCount: 0,
      subdomainPageUrls: [],
      emails: [],
      contentReport: null,
      uiAdviceReport: null,
      linkReport: { total: 0, ok: 0, broken: [], serverError: [], blocked: [], failed: [] },
    };

    await this.repository.create({
      id: scanId,
      url,
      email,
      status,
      checks,
    });

    await this.repository.update(scanId, {
      status,
      result: stubResult,
    });

    logger.info("[ScanService] Auto result created", { scanId, type: match.type });

    return { scanId, status };
  }

  async getShareResult(id: string): Promise<
    { forbidden: true } |
    { forbidden: false; url: string; checks: string[]; completedAt: string; shareVisibility: 'unlisted' | 'public'; result: unknown }
  > {
    const scan = await this.repository.findById(id);
    if (!scan) throw new Error('Scan not found');
    if (scan.share_visibility === 'private') return { forbidden: true };
    return {
      forbidden: false,
      url: scan.url,
      checks: JSON.parse(scan.checks) as string[],
      completedAt: scan.completed_at instanceof Date
        ? scan.completed_at.toISOString()
        : String(scan.completed_at || scan.created_at),
      shareVisibility: scan.share_visibility as 'unlisted' | 'public',
      result: scan.result ? JSON.parse(scan.result as string) : null,
    };
  }

  async cancelScan(scanId: string): Promise<void> {
    const scan = await this.repository.findById(scanId);

    if (!scan) {
      throw new Error("Scan not found");
    }

    if (scan.status !== "pending" && scan.status !== "running") {
      throw new Error("Scan cannot be cancelled");
    }

    // Update scan status to cancelled
    await this.repository.update(scanId, {
      status: "cancelled",
    });

    // Try to remove waiting job from queue
    try {
      const jobs = await queueManager.getJobs(this.crawlQueueName, ["waiting", "delayed"]);
      const job = jobs.find((j) => (j.data as CrawlJobPayload).scanId === scanId);
      if (job && job.id) {
        await queueManager.removeJob(this.crawlQueueName, job.id);
        logger.info("[ScanService] Removed queued job", { scanId });
      }
    } catch (err) {
      logger.error("[ScanService] Error removing job", { scanId, err });
    }

    logger.info("[ScanService] Scan cancelled", { scanId });
  }
}
