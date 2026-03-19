import { Job } from "bullmq";

import { env } from "../config/index.js";
import { CrawlResult } from "../core/modules/crawler/types.js";
import { generateScanResultEmail } from "../core/modules/scan.template.js";
import { BaseWorker } from "../infrastructure/bullmq/index.js";
import { logger } from "../infrastructure/logger/index.js";
import { MailerService } from "../infrastructure/mailer/index.js";

/**
 * Email job payload
 */
export interface EmailJobPayload {
  scanId: string;
  to: string;
  url: string;
  checks: string[];
  result: CrawlResult;
  completedAt: string;
  pdfBuffer?: Buffer;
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

  constructor(queueName: string, mailer: MailerService, concurrency = 10, metricsEnabled = false) {
    super(queueName, {
      concurrency,
      limiter: {
        max: 20,
        duration: 1000, // 20 emails per second max
      },
    }, metricsEnabled);

    this.queueName = queueName;
    this.mailer = mailer;
  }

  protected async process(job: Job<EmailJobPayload>): Promise<EmailJobResult> {
    const { scanId, to, url, checks, result, completedAt, pdfBuffer } = job.data;

    try {
      logger.info("[EmailWorker] Sending results", { scanId, to });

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

      // Prepare attachments (PDF if enabled)
      logger.info("[EmailWorker] PDF buffer check", {
        scanId,
        pdfBufferExists: !!pdfBuffer,
        pdfBufferType: pdfBuffer ? typeof pdfBuffer : "none",
        isBuffer: pdfBuffer ? Buffer.isBuffer(pdfBuffer) : false,
        hasDataField: pdfBuffer ? !!(pdfBuffer as any).data : false,
        byteLength: pdfBuffer
          ? Buffer.isBuffer(pdfBuffer)
            ? pdfBuffer.length
            : (pdfBuffer as any).data?.length ?? 0
          : 0,
      });
      const resolvedPdfBuffer = pdfBuffer
        ? Buffer.isBuffer(pdfBuffer)
          ? pdfBuffer
          : Buffer.from((pdfBuffer as any).data ?? (pdfBuffer as any))
        : undefined;
      const attachments = resolvedPdfBuffer
        ? [
            {
              filename: `sitecheck-report-${scanId}.pdf`,
              content: resolvedPdfBuffer,
              contentType: "application/pdf",
            },
          ]
        : undefined;
      logger.info("[EmailWorker] Attachment prepared", {
        scanId,
        hasAttachment: !!attachments,
        attachmentCount: attachments?.length ?? 0,
      });

      // Send email (will skip if SMTP not configured)
      try {
        await this.mailer.sendEmail({
          to,
          subject,
          html,
          text,
          attachments,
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
      logger.error("[EmailWorker] Error processing email", { scanId, err: (error as Error).message });

      return {
        scanId,
        email: to,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  protected onCompleted(job: Job<EmailJobPayload>): void {
    const { scanId, to, pdfBuffer } = job.data;
    logger.info("[EmailWorker] Email sent", { scanId, to, pdf: !!pdfBuffer });
  }

  protected onFailed(job: Job<EmailJobPayload> | undefined, error: Error): void {
    if (job) {
      const { scanId, to } = job.data;
      logger.error("[EmailWorker] Failed to send email", { scanId, to, err: error.message });
    }
  }
}
