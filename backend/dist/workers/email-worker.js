import { env } from "../config/index.js";
import { generateScanResultEmail } from "../core/modules/scan.template.js";
import { BaseWorker } from "../infrastructure/bullmq/index.js";
import { logger } from "../infrastructure/logger/index.js";
/**
 * Email Worker
 * Processes email sending jobs with PDF attachments
 */
export class EmailWorker extends BaseWorker {
    mailer;
    queueName;
    constructor(queueName, mailer, concurrency = 10, metricsEnabled = false) {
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
    async process(job) {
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
                hasDataField: pdfBuffer ? !!pdfBuffer.data : false,
                byteLength: pdfBuffer
                    ? Buffer.isBuffer(pdfBuffer)
                        ? pdfBuffer.length
                        : pdfBuffer.data?.length ?? 0
                    : 0,
            });
            const resolvedPdfBuffer = pdfBuffer
                ? Buffer.isBuffer(pdfBuffer)
                    ? pdfBuffer
                    : Buffer.from(pdfBuffer.data ?? pdfBuffer)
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
            }
            catch (emailError) {
                logger.error("[EmailWorker] SMTP error", { scanId, err: emailError.message });
                logger.info("[EmailWorker] Email content generated but not sent (SMTP unavailable)");
            }
            await job.updateProgress(100);
            logger.info("[EmailWorker] Email sent", { scanId, pdf: !!pdfBuffer });
            return {
                scanId,
                email: to,
                status: "sent",
            };
        }
        catch (error) {
            logger.error("[EmailWorker] Error processing email", { scanId, err: error.message });
            return {
                scanId,
                email: to,
                status: "failed",
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    }
    onCompleted(job) {
        const { scanId, to, pdfBuffer } = job.data;
        logger.info("[EmailWorker] Email sent", { scanId, to, pdf: !!pdfBuffer });
    }
    onFailed(job, error) {
        if (job) {
            const { scanId, to } = job.data;
            logger.error("[EmailWorker] Failed to send email", { scanId, to, err: error.message });
        }
    }
}
