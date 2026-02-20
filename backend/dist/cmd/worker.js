import { Kysely, MysqlDialect } from "kysely";
import { createPool } from "mysql2";
import { env } from "../config/index.js";
import { workerManager } from "../infrastructure/bullmq/index.js";
import { logger } from "../infrastructure/logger/index.js";
import { Mailer } from "../infrastructure/mailer/mailer.js";
import { pdfGenerator } from "../infrastructure/pdf/index.js";
import { ScanRepository } from "../repositories/scan/repository.js";
import { CrawlWorker } from "../workers/crawl-worker.js";
import { EmailWorker } from "../workers/email-worker.js";
// Queue names (must match API queue names)
const QUEUE_NAMES = {
    CRAWL: "sitecheck-crawl",
    EMAIL: "sitecheck-email",
};
/**
 * Worker Process Only - No HTTP Server
 * This process handles background job processing (crawling, email sending)
 */
async function startWorkers() {
    logger.info("[Worker] Starting background workers (API server disabled)...");
    // Database connection
    const dialect = new MysqlDialect({
        pool: createPool({
            database: env.DATABASE_NAME,
            host: env.DATABASE_HOST,
            user: env.DATABASE_USER,
            password: env.DATABASE_PASSWORD,
            port: env.DATABASE_PORT,
            connectionLimit: env.DATABASE_CONNECTION_LIMIT,
            debug: env.DATABASE_DEBUG,
        }),
    });
    const db = new Kysely({ dialect });
    // Email service
    const mailer = new Mailer(env.SMTP_USER && env.SMTP_PASSWORD
        ? {
            provider: env.EMAIL_PROVIDER,
            user: env.SMTP_USER,
            pass: env.SMTP_PASSWORD,
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_SECURE,
        }
        : undefined);
    // Initialize PDF generator (if enabled)
    if (env.ENABLE_PDF_GENERATION) {
        await pdfGenerator.initialize();
        logger.info("[Worker] PDF generator initialized");
    }
    // Repository
    const scanRepository = new ScanRepository(db);
    // Initialize workers
    logger.info("[Worker] Initializing workers...");
    const crawlWorker = new CrawlWorker(QUEUE_NAMES.CRAWL, scanRepository, QUEUE_NAMES.EMAIL, 10);
    const emailWorker = new EmailWorker(QUEUE_NAMES.EMAIL, mailer, 10);
    workerManager.registerWorker("crawl-worker", crawlWorker);
    workerManager.registerWorker("email-worker", emailWorker);
    logger.info("[Worker] Workers initialized and running", {
        crawlQueue: QUEUE_NAMES.CRAWL,
        emailQueue: QUEUE_NAMES.EMAIL,
    });
    // Graceful shutdown
    const gracefulShutdown = async (signal) => {
        logger.info(`[Worker] ${signal} received, starting graceful shutdown...`);
        try {
            await workerManager.closeAll();
            logger.info("[Worker] All workers closed");
            if (env.ENABLE_PDF_GENERATION) {
                await pdfGenerator.close();
                logger.info("[Worker] PDF generator closed");
            }
            await db.destroy();
            logger.info("[Worker] Database connection closed");
            logger.info("[Worker] Graceful shutdown completed");
            process.exit(0);
        }
        catch (err) {
            logger.error("[Worker] Error during graceful shutdown", err);
            process.exit(1);
        }
    };
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    logger.info("[Worker] All workers started");
    if (process.send)
        process.send('ready'); // signal PM2 wait_ready
    logger.info("[Worker] Workers running - Press Ctrl+C to stop");
}
startWorkers().catch((err) => {
    logger.error("[Worker] Fatal error", err);
    process.exit(1);
});
