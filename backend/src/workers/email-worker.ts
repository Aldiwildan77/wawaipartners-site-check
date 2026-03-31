import { Job } from "bullmq";

import { env } from "../config/index.js";
import { CrawlResult } from "../core/modules/crawler/types.js";
import { generateScanReportPdf } from "../core/modules/pdf-report.js";
import { generateScanResultEmail } from "../core/modules/scan.template.js";
import { IScanRepository } from "../core/repositories/scan.js";
import { BaseWorker } from "../infrastructure/bullmq/index.js";
import { logger } from "../infrastructure/logger/index.js";
import { MailerService } from "../infrastructure/mailer/index.js";
import { pdfGenerator } from "../infrastructure/pdf/index.js";
import { safeParse } from "../utils/json.js";

/**
 * Email job payload — kept small intentionally.
 * Large data (crawl result, PDF) is fetched/generated inside the worker
 * to avoid storing megabytes of data in Redis per job.
 */
export interface EmailJobPayload {
  scanId: string;
  to: string;
  url: string;
  checks: string[];
  completedAt: string;
}

/**
 * Email job result
 */
export interface EmailJobResult {
  scanId: string;
  email: string;
  status: "sent" | "failed";
  error?: string;
}

/**
 * Email Worker
 * Processes email sending jobs with PDF attachments
 */
export class EmailWorker extends BaseWorker<EmailJobPayload, EmailJobResult> {
  private mailer: MailerService;
  private queueName: string;
  private repository: IScanRepository;

  constructor(
    queueName: string,
    mailer: MailerService,
    repository: IScanRepository,
    concurrency = 10,
    metricsEnabled = false,
  ) {
    super(
      queueName,
      {
        concurrency,
        limiter: {
          max: 20,
          duration: 1000, // 20 emails per second max
        },
      },
      metricsEnabled,
    );

    this.queueName = queueName;
    this.mailer = mailer;
    this.repository = repository;
  }

  protected async process(job: Job<EmailJobPayload>): Promise<EmailJobResult> {
    const { scanId, to, url, checks, completedAt } = job.data;

    try {
      logger.info("[EmailWorker] Sending results", { scanId, to });

      await job.updateProgress(10);

      // Fetch crawl result from DB (not from Redis job payload)
      const scanData = await this.repository.findById(scanId);
      if (!scanData || !scanData.result) {
        throw new Error(`Scan result not found in DB for scanId=${scanId}`);
      }
      // mysql2 may auto-deserialize JSON columns into objects; safeParse handles both cases
      const result = safeParse<CrawlResult>(scanData.result);
      if (!result) {
        throw new Error(`Failed to parse scan result for scanId=${scanId}`);
      }

      await job.updateProgress(20);

      // Generate email content
      const { subject, html, text } = generateScanResultEmail({
        url,
        checks,
        result,
        serial: scanId,
        completedAt,
      });

      await job.updateProgress(60);

      // Generate PDF if enabled
      let pdfBuffer: Buffer | undefined;
      if (env.ENABLE_PDF_GENERATION) {
        try {
          pdfBuffer = await generateScanReportPdf(pdfGenerator, {
            url,
            scanId,
            completedAt,
            checks,
            result,
          });
          logger.info("[EmailWorker] PDF generated", { scanId });
        } catch (pdfError) {
          logger.error("[EmailWorker] Failed to generate PDF", {
            scanId,
            err: (pdfError as Error).message,
          });
          // Continue without PDF
        }
      }

      // Send email (will skip if SMTP not configured)
      try {
        await this.mailer.sendEmail({
          to,
          subject,
          html,
          text,
          attachments: pdfBuffer
            ? [
                {
                  filename: `sitecheck-report-${scanId}.pdf`,
                  content: pdfBuffer,
                  contentType: "application/pdf",
                },
              ]
            : undefined,
          cc: env.CC_EMAIL ? env.CC_EMAIL.split(",").map((email) => email.trim()) : undefined,
          bcc: env.BCC_EMAIL ? env.BCC_EMAIL.split(",").map((email) => email.trim()) : undefined,
        });
      } catch (emailError) {
        logger.error("[EmailWorker] SMTP error", { scanId, err: (emailError as Error).message });
        logger.info("[EmailWorker] Email content generated but not sent (SMTP unavailable)");
      }

      await job.updateProgress(100);

      logger.info("[EmailWorker] Email sent", { scanId, pdf: !!pdfBuffer });

      return {
        scanId,
        email: to,
        status: "sent",
      };
    } catch (error) {
      logger.error("[EmailWorker] Error processing email", {
        scanId,
        err: (error as Error).message,
      });

      return {
        scanId,
        email: to,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  protected onCompleted(job: Job<EmailJobPayload>): void {
    const { scanId, to } = job.data;
    logger.info("[EmailWorker] Email sent", { scanId, to });
  }

  protected onFailed(job: Job<EmailJobPayload> | undefined, error: Error): void {
    if (job) {
      const { scanId, to } = job.data;
      logger.error("[EmailWorker] Failed to send email", { scanId, to, err: error.message });
    }
  }
}
