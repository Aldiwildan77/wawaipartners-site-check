import console from "console";
import { Kysely, MysqlDialect } from "kysely";
import { createPool } from "mysql2";
import { app } from "./app.js";
import { env } from "./config/index.js";
import { AdminService } from "./core/modules/admin.js";
import { ScanService } from "./core/modules/scan.js";
import { AdminHandler } from "./handlers/admin.js";
import { ScanHandler } from "./handlers/scan.js";
import { workerManager } from "./infrastructure/bullmq/index.js";
import { Mailer } from "./infrastructure/mailer/mailer.js";
import { pdfGenerator } from "./infrastructure/pdf/index.js";
import { RateLimiter } from "./infrastructure/rate-limiter/rate-limiter.js";
import { RedisClient } from "./infrastructure/redis/redis-client.js";
import { ScanRepository } from "./repositories/scan/repository.js";
import { CrawlWorker } from "./workers/crawl-worker.js";
import { EmailWorker } from "./workers/email-worker.js";
// Queue names (cannot contain colons)
const QUEUE_NAMES = {
    CRAWL: "sitecheck-crawl",
    EMAIL: "sitecheck-email",
};
async function start() {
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
    // Third party service clients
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
    const db = new Kysely({
        dialect,
    });
    const redis = new RedisClient({
        host: env.REDIS_HOST || "localhost",
        port: parseInt(env.REDIS_PORT || "6379", 10),
        ...(env.REDIS_USERNAME && { username: env.REDIS_USERNAME }),
        ...(env.REDIS_PASSWORD && { password: env.REDIS_PASSWORD }),
        ...(env.REDIS_KEY_PREFIX && { keyPrefix: env.REDIS_KEY_PREFIX }),
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
    });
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
        console.log("[Main] PDF generator initialized");
    }
    // Initialize rate limiters
    const scanRateLimiter = new RateLimiter(redis, {
        windowSeconds: 60, // 1 minute window
        maxRequests: 5, // 5 requests per minute
        keyPrefix: "rate-limit:scan:",
    });
    const emailRateLimiter = new RateLimiter(redis, {
        windowSeconds: 60, // 1 minute window
        maxRequests: 10, // 10 requests per minute
        keyPrefix: "rate-limit:email:",
    });
    // Initialize repositories
    const scanRepository = new ScanRepository(db);
    // Initialize workers
    console.log("[Main] Initializing workers...");
    const crawlWorker = new CrawlWorker(QUEUE_NAMES.CRAWL, scanRepository, QUEUE_NAMES.EMAIL, 10);
    const emailWorker = new EmailWorker(QUEUE_NAMES.EMAIL, mailer, 10);
    workerManager.registerWorker("crawl-worker", crawlWorker);
    workerManager.registerWorker("email-worker", emailWorker);
    console.log("[Main] Workers initialized");
    const scanService = new ScanService({
        mailer,
        repository: scanRepository,
        maxPages: env.MAX_PAGES,
        timeoutMs: env.SCAN_TIMEOUT_MS,
        crawlQueueName: QUEUE_NAMES.CRAWL,
        emailQueueName: QUEUE_NAMES.EMAIL,
    });
    const adminService = new AdminService({
        repository: scanRepository,
        cache: redis,
    });
    // Decorate app with services
    app.decorate("scanRepository", scanRepository);
    app.decorate("mailer", mailer);
    app.decorate("pdfGenerator", pdfGenerator);
    app.decorate("redis", redis);
    app.decorate("scanService", scanService);
    app.decorate("adminService", adminService);
    app.decorate("scanRateLimiter", scanRateLimiter);
    app.decorate("emailRateLimiter", emailRateLimiter);
    // Register handlers
    const scan = new ScanHandler(scanService, app, scanRateLimiter, emailRateLimiter);
    const admin = new AdminHandler(adminService, mailer, app, env.ADMIN_EMAILS);
    await app.register(scan.handleScan.bind(scan));
    await app.register(scan.handleGetScanStatus.bind(scan));
    await app.register(scan.handleGetScanResult.bind(scan));
    await app.register(scan.handleSubmitEmailScan.bind(scan));
    await app.register(scan.handleCancelScan.bind(scan));
    if (env.ADMIN_EMAILS.length > 0) {
        console.log(`[Main] Registering admin routes for ${env.ADMIN_EMAILS.length} admin(s)`);
        await app.register(admin.handleLogin.bind(admin));
        await app.register(admin.handleVerify.bind(admin));
        await app.register(admin.handleLogout.bind(admin));
        await app.register(admin.handleRefresh.bind(admin));
        await app.register(admin.handleGetSubmissions.bind(admin));
        await app.register(admin.handleGetSubmissionById.bind(admin));
        await app.register(admin.handleGetUniqueEmails.bind(admin));
        await app.register(admin.handleExportSubmissions.bind(admin));
        await app.register(admin.handleExportEmails.bind(admin));
    }
    // Graceful shutdown handlers
    const gracefulShutdown = async (signal) => {
        console.log(`\n[Main] ${signal} received, starting graceful shutdown...`);
        try {
            await app.close();
            await workerManager.closeAll();
            console.log("[Main] Fastify server closed");
            console.log("[Main] Workers closed");
            if (env.ENABLE_PDF_GENERATION) {
                await pdfGenerator.close();
                console.log("[Main] PDF generator closed");
            }
            await db.destroy();
            console.log("[Main] Database connection closed");
            console.log("[Main] Graceful shutdown completed");
            process.exit(0);
        }
        catch (err) {
            console.error("[Main] Error during graceful shutdown:", err);
            process.exit(1);
        }
    };
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    // Start server
    await app.listen({ port: env.PORT, host: env.HOST });
    console.log(`[Main] Server listening on ${env.HOST}:${env.PORT}`);
}
start().catch((err) => {
    app.log.error(err);
    process.exit(1);
});
