import { env } from "../../config/index.js";
import { queueManager } from "../../infrastructure/bullmq/index.js";
import { pdfGenerator } from "../../infrastructure/pdf/index.js";
import { generateScanReportPdf } from "./pdf-report.js";
export class ScanService {
    mailer;
    repository;
    maxPages;
    timeoutMs;
    crawlQueueName;
    emailQueueName;
    constructor(config) {
        this.mailer = config.mailer;
        this.repository = config.repository;
        this.maxPages = config.maxPages;
        this.timeoutMs = config.timeoutMs;
        this.crawlQueueName = config.crawlQueueName;
        this.emailQueueName = config.emailQueueName;
    }
    async executeScan(params) {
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
            const jobPayload = {
                scanId,
                url,
                checks,
                maxPages: this.maxPages,
                timeoutMs: this.timeoutMs,
            };
            await queueManager.addJob(this.crawlQueueName, "crawl", jobPayload, {
                attempts: 3,
                backoff: {
                    type: "exponential",
                    delay: 2000,
                },
            });
            console.log(`[ScanService] Crawl job queued for scan ${scanId}`);
            return {
                scanId,
                status: "pending",
            };
        }
        catch (err) {
            console.error("Failed to queue scan:", err);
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
    async getScanResult(scanId) {
        if (!this.repository) {
            return null;
        }
        const scanResult = await this.repository.findById(scanId);
        if (!scanResult) {
            return null;
        }
        const result = {
            serial: scanResult.serial,
            url: scanResult.url,
            email: scanResult.email,
            status: scanResult.status,
            completedAt: scanResult.completed_at
                ? scanResult.completed_at.toISOString()
                : new Date().toISOString(),
            checks: JSON.parse(scanResult.checks),
            result: scanResult.result ? JSON.parse(scanResult.result) : null,
        };
        return result;
    }
    async submitEmail(scanId, email) {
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
        const checks = JSON.parse(scanResult.checks);
        const result = JSON.parse(scanResult.result);
        const completedAt = scanResult.completed_at?.toISOString() || new Date().toISOString();
        // Conditionally generate PDF report in module layer
        let pdfBuffer;
        if (env.ENABLE_PDF_GENERATION) {
            console.log(`[ScanService] Generating PDF report for scan ${scanId}`);
            pdfBuffer = await generateScanReportPdf(pdfGenerator, {
                url: scanResult.url,
                scanId,
                completedAt,
                checks,
                result,
            });
            console.log(`[ScanService] PDF generated (${pdfBuffer.length} bytes)`);
        }
        else {
            console.log(`[ScanService] PDF generation disabled, skipping PDF for scan ${scanId}`);
        }
        // Queue email job with optional PDF buffer
        const emailPayload = {
            scanId,
            to: email,
            url: scanResult.url,
            checks,
            result,
            completedAt,
            pdfBuffer,
        };
        await queueManager.addJob(this.emailQueueName, "send-email", emailPayload, {
            attempts: 3,
            backoff: {
                type: "exponential",
                delay: 1000,
            },
        });
        console.log(`[ScanService] Email job queued for scan ${scanId}`);
    }
    async getJobStatus(scanId) {
        // Get scan from database
        const scan = await this.repository.findById(scanId);
        if (!scan) {
            throw new Error("Scan not found");
        }
        // If scan is still pending or running, try to get job progress
        if (scan.status === "pending" || scan.status === "running") {
            try {
                const jobs = await queueManager.getJobs(this.crawlQueueName, ["active", "waiting"]);
                const job = jobs.find((j) => j.data.scanId === scanId);
                if (job) {
                    const progress = await job.progress;
                    return {
                        status: scan.status,
                        progress: typeof progress === "number" ? progress : 0,
                    };
                }
            }
            catch (err) {
                console.error("Error getting job status:", err);
            }
        }
        return {
            status: scan.status,
            progress: scan.status === "completed" ? 100 : undefined,
        };
    }
    async cancelScan(scanId) {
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
            const job = jobs.find((j) => j.data.scanId === scanId);
            if (job && job.id) {
                await queueManager.removeJob(this.crawlQueueName, job.id);
                console.log(`[ScanService] Removed queued job for scan ${scanId}`);
            }
        }
        catch (err) {
            console.error(`[ScanService] Error removing job for scan ${scanId}:`, err);
        }
        console.log(`[ScanService] Scan ${scanId} cancelled`);
    }
}
