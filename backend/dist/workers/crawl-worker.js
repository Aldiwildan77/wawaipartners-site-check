import { env } from "../config/index.js";
import { crawl } from "../core/modules/crawler/crawler.js";
import { generateScanReportPdf } from "../core/modules/pdf-report.js";
import { queueManager } from "../infrastructure/bullmq/index.js";
import { BaseWorker } from "../infrastructure/bullmq/index.js";
import { pdfGenerator } from "../infrastructure/pdf/index.js";
/**
 * Crawl Worker
 * Processes website crawl jobs
 */
export class CrawlWorker extends BaseWorker {
    repository;
    queueName;
    emailQueueName;
    constructor(queueName, repository, emailQueueName, concurrency = 3) {
        super(queueName, {
            concurrency,
            limiter: {
                max: 5,
                duration: 1000, // 5 crawls per second max
            },
        });
        this.queueName = queueName;
        this.repository = repository;
        this.emailQueueName = emailQueueName;
    }
    async process(job) {
        const { scanId, url, checks, maxPages, timeoutMs } = job.data;
        try {
            console.log(`[CrawlWorker] Processing crawl ${scanId} for URL: ${url}`);
            // Update scan status to running
            await this.repository.update(scanId, {
                status: "running",
            });
            await job.updateProgress(10);
            // Prepare crawl options
            const options = {
                maxDepth: 3,
                maxPages,
                timeoutMs,
                checks: checks,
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
        }
        catch (error) {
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
    async onCompleted(job) {
        const { scanId, url, checks } = job.data;
        const result = job.returnvalue;
        console.log(`[CrawlWorker] Crawl completed for ${url} (scan: ${scanId})`);
        // Queue email job if scan completed successfully and email exists
        if (result && result.status === "completed" && result.result) {
            try {
                // Get scan data to retrieve email
                const scanData = await this.repository.findById(scanId);
                if (scanData && scanData.email && scanData.email.trim() !== "") {
                    console.log(`[CrawlWorker] Queueing email for ${scanData.email}`);
                    // Generate PDF if enabled
                    let pdfBuffer;
                    if (env.ENABLE_PDF_GENERATION) {
                        try {
                            pdfBuffer = await generateScanReportPdf(pdfGenerator, {
                                url,
                                scanId,
                                completedAt: scanData.completed_at?.toISOString() || new Date().toISOString(),
                                checks,
                                result: result.result,
                            });
                            console.log(`[CrawlWorker] PDF generated for scan ${scanId}`);
                        }
                        catch (pdfError) {
                            console.error(`[CrawlWorker] Failed to generate PDF for scan ${scanId}:`, pdfError);
                            // Continue without PDF
                        }
                    }
                    // Queue email job
                    const emailPayload = {
                        scanId,
                        to: scanData.email,
                        url,
                        checks,
                        result: result.result,
                        completedAt: scanData.completed_at?.toISOString() || new Date().toISOString(),
                        pdfBuffer,
                    };
                    await queueManager.addJob(this.emailQueueName, "send-result-email", emailPayload, {
                        attempts: 3,
                        backoff: {
                            type: "exponential",
                            delay: 2000,
                        },
                    });
                    console.log(`[CrawlWorker] Email job queued for scan ${scanId}`);
                }
                else {
                    console.log(`[CrawlWorker] No email provided for scan ${scanId}, skipping email`);
                }
            }
            catch (error) {
                console.error(`[CrawlWorker] Failed to queue email for scan ${scanId}:`, error);
            }
        }
    }
    onFailed(job, error) {
        if (job) {
            const { scanId, url } = job.data;
            console.error(`[CrawlWorker] Crawl failed for ${url} (scan: ${scanId}):`, error.message);
        }
    }
}
