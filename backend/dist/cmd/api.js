import { Kysely, MysqlDialect } from "kysely";
import { createPool } from "mysql2";
import { app } from "../app.js";
import { env } from "../config/index.js";
import { AdminService } from "../core/modules/admin.js";
import { AIUsageService } from "../core/modules/ai-usage.js";
import { AuthService } from "../core/modules/auth.js";
import { ScanService } from "../core/modules/scan.js";
import { URLListService } from "../core/modules/url-list.js";
import { AdminHandler } from "../handlers/admin.js";
import { ScanHandler } from "../handlers/scan.js";
import { JoseTokenRepository } from "../infrastructure/auth/jose-token-repository.js";
import { queueManager } from "../infrastructure/bullmq/index.js";
import { logger } from "../infrastructure/logger/index.js";
import { Mailer } from "../infrastructure/mailer/mailer.js";
import { queueDepth, registerMetricsHooks, registry } from "../infrastructure/metrics/index.js";
import { pdfGenerator } from "../infrastructure/pdf/index.js";
import { RateLimiter } from "../infrastructure/rate-limiter/rate-limiter.js";
import { RedisClient } from "../infrastructure/redis/redis-client.js";
import { AdminTOTPRepository } from "../repositories/admin-totp/repository.js";
import { ScanRepository } from "../repositories/scan/repository.js";
import { URLListRepository } from "../repositories/url-list/repository.js";
// Queue names (must match worker queue names)
const QUEUE_NAMES = {
    CRAWL: "sitecheck-crawl",
    EMAIL: "sitecheck-email",
};
/**
 * API Server Only - No Workers
 * This process handles HTTP requests and queues jobs for workers
 */
async function startApiServer() {
    logger.info("[API] Starting REST API server (workers disabled)...");
    if (env.METRICS_ENABLED) {
        registerMetricsHooks(app);
        app.get("/metrics", async (req, reply) => {
            if (env.METRICS_TOKEN) {
                const auth = req.headers.authorization;
                if (auth !== `Bearer ${env.METRICS_TOKEN}`) {
                    reply.code(401).send({ error: "Unauthorized" });
                    return;
                }
            }
            reply.header("Content-Type", registry.contentType);
            return registry.metrics();
        });
        logger.info("[API] Metrics enabled at /metrics");
    }
    // Swagger setup (development only)
    if (env.NODE_ENV === "development") {
        const swagger = (await import("@fastify/swagger")).default;
        const swaggerUI = (await import("@fastify/swagger-ui")).default;
        const { jsonSchemaTransform } = await import("fastify-type-provider-zod");
        await app.register(swagger, {
            openapi: {
                info: {
                    title: "WawaiPartners SiteCheck API",
                    description: "API for website scanning and QA checks for WawaiPartners",
                    version: "1.0.0",
                },
                servers: [{ url: `http://${env.HOST}:${env.PORT}` }],
            },
            transform: jsonSchemaTransform,
        });
        await app.register(swaggerUI, {
            routePrefix: "/docs",
            uiConfig: {
                docExpansion: "list",
                deepLinking: false,
            },
        });
    }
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
    // Redis connection (for rate limiting, caching, and queue communication)
    const redis = new RedisClient({
        host: env.REDIS_HOST || "localhost",
        port: parseInt(env.REDIS_PORT || "6379", 10),
        ...(env.REDIS_USERNAME && { username: env.REDIS_USERNAME }),
        ...(env.REDIS_PASSWORD && { password: env.REDIS_PASSWORD }),
        ...(env.REDIS_KEY_PREFIX && { keyPrefix: env.REDIS_KEY_PREFIX }),
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
    });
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
        logger.info("[API] PDF generator initialized");
    }
    // Rate limiters
    const scanRateLimiter = new RateLimiter(redis, {
        windowSeconds: 60,
        maxRequests: 5,
        keyPrefix: "rate-limit:scan:",
    });
    const emailRateLimiter = new RateLimiter(redis, {
        windowSeconds: 60,
        maxRequests: 10,
        keyPrefix: "rate-limit:email:",
    });
    // Repository
    const scanRepository = new ScanRepository(db);
    const urlListRepository = new URLListRepository(db);
    // Services (for queuing jobs, NOT processing them)
    const scanService = new ScanService({
        mailer,
        repository: scanRepository,
        maxPages: env.MAX_PAGES,
        timeoutMs: env.SCAN_TIMEOUT_MS,
        crawlQueueName: QUEUE_NAMES.CRAWL,
        emailQueueName: QUEUE_NAMES.EMAIL,
        maxQueueLength: env.MAX_QUEUE_LENGTH,
        cache: redis,
    });
    const adminService = new AdminService({
        repository: scanRepository,
        cache: redis,
        emailQueueName: QUEUE_NAMES.EMAIL,
    });
    const urlListService = new URLListService({ repository: urlListRepository, cache: redis });
    // Decorate app with services
    app.decorate("scanRepository", scanRepository);
    app.decorate("mailer", mailer);
    app.decorate("pdfGenerator", pdfGenerator);
    app.decorate("redis", redis);
    app.decorate("scanService", scanService);
    app.decorate("adminService", adminService);
    app.decorate("scanRateLimiter", scanRateLimiter);
    app.decorate("emailRateLimiter", emailRateLimiter);
    // Register HTTP handlers
    const scan = new ScanHandler(scanService, app, scanRateLimiter, emailRateLimiter, urlListService);
    const tokenRepo = new JoseTokenRepository(env.JWT_SECRET);
    const totpRepo = new AdminTOTPRepository(db);
    const auth = new AuthService({ tokenRepo, totpRepo });
    const aiUsageService = new AIUsageService({
        apiKey: env.OPENROUTER_MANAGEMENT_KEY ?? env.OPENROUTER_API_KEY,
        cache: redis,
    });
    const admin = new AdminHandler(adminService, mailer, app, env.ADMIN_EMAILS, auth, aiUsageService, urlListService);
    await app.register(scan.handleScan.bind(scan));
    await app.register(scan.handleGetScanStatus.bind(scan));
    await app.register(scan.handleGetScanResult.bind(scan));
    await app.register(scan.handleSubmitEmailScan.bind(scan));
    await app.register(scan.handleCancelScan.bind(scan));
    await app.register(scan.handleGetShareResult.bind(scan));
    if (env.ADMIN_EMAILS.length > 0) {
        logger.info(`[API] Registering admin routes`, { adminCount: env.ADMIN_EMAILS.length });
        await app.register(admin.handleLogin.bind(admin));
        await app.register(admin.handleRequestOTP.bind(admin));
        await app.register(admin.handleVerifyOTP.bind(admin));
        await app.register(admin.handleVerifyTOTP.bind(admin));
        await app.register(admin.handleTOTPSetup.bind(admin));
        await app.register(admin.handleTOTPSetupGenerate.bind(admin));
        await app.register(admin.handleTOTPSetupRemove.bind(admin));
        await app.register(admin.handleTOTPSetupConfirm.bind(admin));
        await app.register(admin.handleLogout.bind(admin));
        await app.register(admin.handleRefresh.bind(admin));
        await app.register(admin.handleGetSubmissions.bind(admin));
        await app.register(admin.handleGetSubmissionById.bind(admin));
        await app.register(admin.handleGetSubmissionResult.bind(admin));
        await app.register(admin.handleGetUniqueEmails.bind(admin));
        await app.register(admin.handleExportSubmissions.bind(admin));
        await app.register(admin.handleExportEmails.bind(admin));
        await app.register(admin.handleGetAIUsage.bind(admin));
        await app.register(admin.handleGetQueues.bind(admin));
        await app.register(admin.handleGetQueueJobs.bind(admin));
        await app.register(admin.handleGetQueueJob.bind(admin));
        await app.register(admin.handleRetryQueueJob.bind(admin));
        await app.register(admin.handleCancelQueueJob.bind(admin));
        await app.register(admin.handleDrainQueue.bind(admin));
        await app.register(admin.handleGetURLLists.bind(admin));
        await app.register(admin.handleCreateURLList.bind(admin));
        await app.register(admin.handleDeleteURLList.bind(admin));
        await app.register(admin.handleUpdateVisibility.bind(admin));
        await app.register(admin.handleResendResultsEmail.bind(admin));
        await app.register(admin.handleGetSettings.bind(admin));
        await app.register(admin.handleUpdateSettings.bind(admin));
        await app.register(admin.handleTruncateResults.bind(admin));
    }
    // Declared before gracefulShutdown so the closure can reference it
    let queuePollTimer;
    // Graceful shutdown
    const gracefulShutdown = async (signal) => {
        logger.info(`[API] ${signal} received, starting graceful shutdown...`);
        try {
            clearInterval(queuePollTimer);
            await app.close();
            logger.info("[API] Fastify server closed");
            if (env.ENABLE_PDF_GENERATION) {
                await pdfGenerator.close();
                logger.info("[API] PDF generator closed");
            }
            await db.destroy();
            logger.info("[API] Database connection closed");
            logger.info("[API] Graceful shutdown completed");
            process.exit(0);
        }
        catch (err) {
            logger.error("[API] Error during graceful shutdown", err);
            process.exit(1);
        }
    };
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    // Start server
    await app.listen({ port: env.PORT, host: env.HOST });
    logger.info(`[API] Server listening`, { host: env.HOST, port: env.PORT });
    if (process.send)
        process.send("ready"); // signal PM2 wait_ready
    logger.info("[API] Workers are DISABLED - run 'pnpm start:worker' separately");
    if (env.METRICS_ENABLED) {
        const QUEUE_POLL_INTERVAL = 15_000;
        const pollQueueDepth = async () => {
            for (const queueName of Object.values(QUEUE_NAMES)) {
                try {
                    const counts = await queueManager.getJobCounts(queueName);
                    for (const [state, count] of Object.entries(counts)) {
                        queueDepth.set({ queue: queueName, state }, count);
                    }
                }
                catch {
                    // Redis may be temporarily unavailable skip this tick
                }
            }
        };
        await pollQueueDepth();
        queuePollTimer = setInterval(pollQueueDepth, QUEUE_POLL_INTERVAL);
    }
}
startApiServer().catch((err) => {
    app.log.error(err);
    process.exit(1);
});
