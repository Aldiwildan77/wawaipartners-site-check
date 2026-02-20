import "@fastify/cookie";
import { z } from "zod";
import { logger } from "../infrastructure/logger/index.js";
import { queueManager } from "../infrastructure/bullmq/queue-manager.js";
const KNOWN_QUEUES = ["sitecheck-crawl", "sitecheck-email"];
const COOKIE_NAME = "admin_session";
function cookieOptions(maxAge = 24 * 60 * 60 /* 24 h in seconds */) {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge,
    };
}
class AdminHandler {
    adminService;
    mailer;
    app;
    allowedAdminEmails;
    totp;
    aiUsageService;
    urlListService;
    constructor(adminService, mailer, app, allowedAdminEmails, totp, aiUsageService, urlListService) {
        this.adminService = adminService;
        this.mailer = mailer;
        this.app = app;
        this.allowedAdminEmails = new Set(allowedAdminEmails);
        this.totp = totp;
        this.aiUsageService = aiUsageService;
        this.urlListService = urlListService;
    }
    /**
     * Middleware to verify admin authentication via HttpOnly cookie
     */
    verifyAdminAuth = async (request, reply) => {
        const token = request.cookies[COOKIE_NAME];
        if (!token) {
            return reply.status(401).send({
                message: "Unauthorized: Missing session cookie",
            });
        }
        const email = await this.totp.verifySession(token);
        if (!email) {
            return reply.status(401).send({
                message: "Unauthorized: Invalid or expired session",
            });
        }
        request.adminEmail = email;
    };
    /**
     * POST /api/admin/login
     * Send TOTP code to admin email
     */
    async handleLogin() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/login", {
            schema: {
                tags: ["Admin"],
                summary: "Request admin login TOTP code",
                body: z.object({
                    email: z.string().email(),
                }),
                response: {
                    200: z.object({
                        message: z.string(),
                    }),
                    403: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
        }, async (req, reply) => {
            const { email } = req.body;
            // Check if email is allowed
            if (!this.allowedAdminEmails.has(email)) {
                return reply.status(403).send({
                    message: "Access denied: Email not authorized",
                });
            }
            try {
                // Generate TOTP code
                const code = await this.totp.generateCode(email);
                // Send email with TOTP code
                await this.mailer.sendEmail({
                    to: email,
                    subject: "Admin Login Code - SiteCheck",
                    html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #2563eb;">Admin Login Code</h2>
                <p>Your login code is:</p>
                <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                  <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #111827;">${code}</span>
                </div>
                <p style="color: #6b7280;">This code will expire in 5 minutes.</p>
                <p style="color: #6b7280;">If you didn't request this code, please ignore this email.</p>
              </div>
            `,
                });
                return reply.status(200).send({
                    message: "Login code sent to your email",
                });
            }
            catch (err) {
                logger.error("[AdminHandler] Error sending login code", err);
                return reply.status(500).send({
                    message: "Error sending login code",
                });
            }
        });
    }
    /**
     * POST /api/admin/verify
     * Verify TOTP code and return session token
     */
    async handleVerify() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/verify", {
            schema: {
                tags: ["Admin"],
                summary: "Verify TOTP code and get session token",
                body: z.object({
                    email: z.string().email(),
                    code: z.string().length(6),
                }),
                response: {
                    200: z.object({
                        message: z.string(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
        }, async (req, reply) => {
            const { email, code } = req.body;
            try {
                const token = await this.totp.verifyCode(email, code);
                if (!token) {
                    return reply.status(401).send({
                        message: "Invalid or expired code",
                    });
                }
                reply.setCookie(COOKIE_NAME, token, cookieOptions());
                return reply.status(200).send({
                    message: "Login successful",
                });
            }
            catch (err) {
                logger.error("[AdminHandler] Error verifying code", err);
                return reply.status(500).send({
                    message: "Error verifying code",
                });
            }
        });
    }
    /**
     * POST /api/admin/logout
     * Invalidate session token
     */
    async handleLogout() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/logout", {
            schema: {
                tags: ["Admin"],
                summary: "Logout and invalidate session",
                response: {
                    200: z.object({
                        message: z.string(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const token = req.cookies[COOKIE_NAME];
            if (token) {
                await this.totp.invalidateSession(token);
            }
            reply.clearCookie(COOKIE_NAME, { path: "/" });
            return reply.status(200).send({
                message: "Logged out successfully",
            });
        });
    }
    /**
     * POST /api/admin/refresh
     * Refresh session token to extend expiry
     */
    async handleRefresh() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/refresh", {
            schema: {
                tags: ["Admin"],
                summary: "Refresh session token",
                response: {
                    200: z.object({
                        message: z.string(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const token = req.cookies[COOKIE_NAME];
            const refreshed = await this.totp.refreshSession(token);
            if (!refreshed) {
                return reply.status(401).send({
                    message: "Failed to refresh session",
                });
            }
            // Re-set cookie to extend the maxAge from now
            reply.setCookie(COOKIE_NAME, token, cookieOptions());
            return reply.status(200).send({
                message: "Session refreshed successfully",
            });
        });
    }
    /**
     * GET /api/admin/submissions
     * Get scan submissions with cursor-based pagination
     */
    async handleGetSubmissions() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/submissions", {
            schema: {
                tags: ["Admin"],
                summary: "Get scan submissions with cursor pagination (admin only)",
                querystring: z.object({
                    limit: z.coerce.number().min(1).max(50).optional().default(10),
                    cursor: z.string().optional(),
                }),
                response: {
                    200: z.object({
                        submissions: z.array(z.object({
                            id: z.string(),
                            url: z.string(),
                            email: z.string(),
                            checks: z.array(z.string()),
                            status: z.string(),
                            createdAt: z.string(),
                        })),
                        nextCursor: z.string().nullable(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { limit, cursor } = req.query;
            try {
                const result = await this.adminService.getSubmissions(limit, cursor);
                return reply.status(200).type("application/json").send(result);
            }
            catch (err) {
                logger.error("[AdminHandler] Error fetching submissions", err);
                return reply.status(500).send({
                    message: "Error fetching submissions",
                });
            }
        });
    }
    /**
     * GET /api/admin/submissions/:id
     * Get single submission detail by ID
     */
    async handleGetSubmissionById() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/submissions/:id", {
            schema: {
                tags: ["Admin"],
                summary: "Get submission detail by ID (admin only)",
                params: z.object({
                    id: z.string().uuid(),
                }),
                response: {
                    200: z.object({
                        serial: z.string(),
                        url: z.string(),
                        email: z.string(),
                        status: z.string(),
                        completedAt: z.string(),
                        checks: z.array(z.string()),
                        result: z.any().nullable(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                    404: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                const submission = await this.adminService.getSubmissionById(id);
                return reply.status(200).type("application/json").send(submission);
            }
            catch (err) {
                if (err instanceof Error && err.message === "Submission not found") {
                    return reply.status(404).send({
                        message: "Submission not found",
                    });
                }
                logger.error("[AdminHandler] Error fetching submission", err);
                return reply.status(500).send({
                    message: "Error fetching submission",
                });
            }
        });
    }
    /**
     * GET /api/admin/emails
     * Get list of unique submitted emails with count and cursor-based pagination
     */
    async handleGetUniqueEmails() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/emails", {
            schema: {
                tags: ["Admin"],
                summary: "Get unique submitted emails with cursor pagination (admin only)",
                querystring: z.object({
                    limit: z.coerce.number().min(1).max(50).optional().default(10),
                    cursor: z.string().optional(),
                }),
                response: {
                    200: z.object({
                        emails: z.array(z.object({
                            email: z.string(),
                            count: z.number(),
                            lastSubmitted: z.string(),
                        })),
                        nextCursor: z.string().nullable(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { limit, cursor } = req.query;
            try {
                const result = await this.adminService.getUniqueEmails(limit, cursor);
                return reply.status(200).type("application/json").send(result);
            }
            catch (err) {
                logger.error("[AdminHandler] Error fetching unique emails", err);
                return reply.status(500).send({
                    message: "Error fetching unique emails",
                });
            }
        });
    }
    /**
     * GET /api/admin/submissions/export
     * Export submissions by date range
     */
    async handleExportSubmissions() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/submissions/export", {
            schema: {
                tags: ["Admin"],
                summary: "Export submissions by date range (admin only)",
                querystring: z.object({
                    startDate: z.string(),
                    endDate: z.string(),
                }),
                response: {
                    200: z.object({
                        submissions: z.array(z.object({
                            id: z.string(),
                            url: z.string(),
                            email: z.string(),
                            checks: z.array(z.string()),
                            status: z.string(),
                            createdAt: z.string(),
                        })),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { startDate, endDate } = req.query;
            try {
                const result = await this.adminService.exportSubmissions(startDate, endDate);
                return reply.status(200).type("application/json").send(result);
            }
            catch (err) {
                logger.error("[AdminHandler] Error exporting submissions", err);
                return reply.status(500).send({
                    message: "Error exporting submissions",
                });
            }
        });
    }
    /**
     * GET /api/admin/emails/export
     * Export unique emails by date range
     */
    async handleExportEmails() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/emails/export", {
            schema: {
                tags: ["Admin"],
                summary: "Export unique emails by date range (admin only)",
                querystring: z.object({
                    startDate: z.string(),
                    endDate: z.string(),
                }),
                response: {
                    200: z.object({
                        emails: z.array(z.object({
                            email: z.string(),
                            count: z.number(),
                            lastSubmitted: z.string(),
                        })),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { startDate, endDate } = req.query;
            try {
                const result = await this.adminService.exportEmails(startDate, endDate);
                return reply.status(200).type("application/json").send(result);
            }
            catch (err) {
                logger.error("[AdminHandler] Error exporting emails", err);
                return reply.status(500).send({
                    message: "Error exporting emails",
                });
            }
        });
    }
    /**
     * GET /api/admin/queues
     * Get job counts and paused state for all known queues
     */
    async handleGetQueues() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/queues", {
            schema: {
                tags: ["Admin"],
                summary: "Get BullMQ queue stats (admin only)",
                response: {
                    200: z.object({
                        queues: z.array(z.object({
                            name: z.string(),
                            counts: z.object({
                                active: z.number(),
                                waiting: z.number(),
                                completed: z.number(),
                                failed: z.number(),
                                delayed: z.number(),
                            }),
                            isPaused: z.boolean(),
                        })),
                    }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (_req, reply) => {
            try {
                const queues = await Promise.all(KNOWN_QUEUES.map(async (name) => {
                    const [counts, isPaused] = await Promise.all([
                        queueManager.getJobCounts(name),
                        queueManager.isPaused(name),
                    ]);
                    return {
                        name,
                        counts: {
                            active: counts.active ?? 0,
                            waiting: counts.waiting ?? 0,
                            completed: counts.completed ?? 0,
                            failed: counts.failed ?? 0,
                            delayed: counts.delayed ?? 0,
                        },
                        isPaused,
                    };
                }));
                return reply.status(200).send({ queues });
            }
            catch (err) {
                logger.error("[AdminHandler] Error fetching queue stats", err);
                return reply.status(500).send({ message: "Error fetching queue stats" });
            }
        });
    }
    /**
     * GET /api/admin/queues/:queueName/jobs
     * Get jobs for a specific queue filtered by status
     */
    async handleGetQueueJobs() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/queues/:queueName/jobs", {
            schema: {
                tags: ["Admin"],
                summary: "Get jobs from a BullMQ queue (admin only)",
                params: z.object({
                    queueName: z.string(),
                }),
                querystring: z.object({
                    status: z.enum(["active", "waiting", "completed", "failed", "delayed"]).optional().default("active"),
                    start: z.coerce.number().min(0).optional().default(0),
                    end: z.coerce.number().min(0).optional().default(49),
                }),
                response: {
                    200: z.object({
                        jobs: z.array(z.object({
                            id: z.string().nullable(),
                            name: z.string(),
                            data: z.any(),
                            progress: z.union([z.number(), z.record(z.string(), z.unknown())]),
                            attemptsMade: z.number(),
                            timestamp: z.number(),
                            processedOn: z.number().nullable(),
                            finishedOn: z.number().nullable(),
                            returnvalue: z.any(),
                            failedReason: z.string().nullable(),
                            stacktrace: z.array(z.string()).nullable(),
                        })),
                    }),
                    400: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { queueName } = req.params;
            if (!KNOWN_QUEUES.includes(queueName)) {
                return reply.status(400).send({
                    message: `Unknown queue: "${queueName}". Valid queues: ${KNOWN_QUEUES.join(", ")}`,
                });
            }
            const { status, start, end } = req.query;
            try {
                const rawJobs = await queueManager.getJobs(queueName, status, start, end);
                const jobs = rawJobs
                    .filter((job) => job != null)
                    .map((job) => ({
                    id: job.id ?? null,
                    name: job.name,
                    data: job.data,
                    progress: job.progress,
                    attemptsMade: job.attemptsMade,
                    timestamp: job.timestamp,
                    processedOn: job.processedOn ?? null,
                    finishedOn: job.finishedOn ?? null,
                    returnvalue: job.returnvalue ?? null,
                    failedReason: job.failedReason ?? null,
                    stacktrace: job.stacktrace?.length ? job.stacktrace : null,
                }));
                return reply.status(200).send({ jobs });
            }
            catch (err) {
                logger.error("[AdminHandler] Error fetching queue jobs", err);
                return reply.status(500).send({ message: "Error fetching queue jobs" });
            }
        });
    }
    /**
     * GET /api/admin/queues/:queueName/jobs/:jobId
     * Get a single job by ID
     */
    async handleGetQueueJob() {
        const appRouter = this.app.withTypeProvider();
        const jobSchema = z.object({
            id: z.string().nullable(),
            name: z.string(),
            data: z.any(),
            progress: z.union([z.number(), z.record(z.string(), z.unknown())]),
            attemptsMade: z.number(),
            timestamp: z.number(),
            processedOn: z.number().nullable(),
            finishedOn: z.number().nullable(),
            returnvalue: z.any(),
            failedReason: z.string().nullable(),
            stacktrace: z.array(z.string()).nullable(),
        });
        appRouter.get("/api/admin/queues/:queueName/jobs/:jobId", {
            schema: {
                tags: ["Admin"],
                summary: "Get a single BullMQ job by ID (admin only)",
                params: z.object({
                    queueName: z.string(),
                    jobId: z.string(),
                }),
                response: {
                    200: z.object({ job: jobSchema }),
                    400: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    404: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { queueName, jobId } = req.params;
            if (!KNOWN_QUEUES.includes(queueName)) {
                return reply.status(400).send({
                    message: `Unknown queue: "${queueName}". Valid queues: ${KNOWN_QUEUES.join(", ")}`,
                });
            }
            try {
                const rawJob = await queueManager.getJob(queueName, jobId);
                if (!rawJob) {
                    return reply.status(404).send({ message: "Job not found" });
                }
                const job = {
                    id: rawJob.id ?? null,
                    name: rawJob.name,
                    data: rawJob.data,
                    progress: rawJob.progress,
                    attemptsMade: rawJob.attemptsMade,
                    timestamp: rawJob.timestamp,
                    processedOn: rawJob.processedOn ?? null,
                    finishedOn: rawJob.finishedOn ?? null,
                    returnvalue: rawJob.returnvalue ?? null,
                    failedReason: rawJob.failedReason ?? null,
                    stacktrace: rawJob.stacktrace?.length ? rawJob.stacktrace : null,
                };
                return reply.status(200).send({ job });
            }
            catch (err) {
                logger.error("[AdminHandler] Error fetching queue job", err);
                return reply.status(500).send({ message: "Error fetching queue job" });
            }
        });
    }
    /**
     * POST /api/admin/queues/:queueName/jobs/:jobId/retry
     * Manually retry a failed job
     */
    async handleRetryQueueJob() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/queues/:queueName/jobs/:jobId/retry", {
            schema: {
                tags: ["Admin"],
                summary: "Retry a failed BullMQ job (admin only)",
                params: z.object({
                    queueName: z.string(),
                    jobId: z.string(),
                }),
                response: {
                    200: z.object({ message: z.string() }),
                    400: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    404: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { queueName, jobId } = req.params;
            if (!KNOWN_QUEUES.includes(queueName)) {
                return reply.status(400).send({
                    message: `Unknown queue: "${queueName}". Valid queues: ${KNOWN_QUEUES.join(", ")}`,
                });
            }
            try {
                const job = await queueManager.getJob(queueName, jobId);
                if (!job) {
                    return reply.status(404).send({ message: "Job not found" });
                }
                await job.retry("failed");
                logger.info("[AdminHandler] Job retried", { queueName, jobId });
                return reply.status(200).send({ message: "Job queued for retry" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error retrying job", err);
                return reply.status(500).send({ message: "Error retrying job" });
            }
        });
    }
    /**
     * GET /api/admin/url-lists
     * Get all URL list entries, optionally filtered by type
     */
    async handleGetURLLists() {
        const appRouter = this.app.withTypeProvider();
        const entrySchema = z.object({
            id: z.number(),
            type: z.enum(["whitelist", "blacklist"]),
            matchType: z.enum(["domain", "exact"]),
            value: z.string(),
            note: z.string().nullable(),
            createdAt: z.string(),
        });
        appRouter.get("/api/admin/url-lists", {
            schema: {
                tags: ["Admin"],
                summary: "Get URL whitelist/blacklist entries (admin only)",
                querystring: z.object({
                    type: z.enum(["whitelist", "blacklist"]).optional(),
                    limit: z.coerce.number().min(1).max(50).optional().default(20),
                    cursor: z.string().optional(),
                    search: z.string().optional(),
                }),
                response: {
                    200: z.object({
                        entries: z.array(entrySchema),
                        nextCursor: z.string().nullable(),
                    }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            try {
                const { type, limit, cursor, search } = req.query;
                const filter = {};
                if (type)
                    filter.type = type;
                if (search)
                    filter.search = search;
                const result = await this.urlListService.getEntriesPaginated(limit, cursor, Object.keys(filter).length > 0 ? filter : undefined);
                return reply.status(200).send(result);
            }
            catch (err) {
                logger.error("[AdminHandler] Error fetching URL lists", err);
                return reply.status(500).send({ message: "Error fetching URL lists" });
            }
        });
    }
    /**
     * POST /api/admin/url-lists
     * Create a new URL list entry
     */
    async handleCreateURLList() {
        const appRouter = this.app.withTypeProvider();
        const entrySchema = z.object({
            id: z.number(),
            type: z.enum(["whitelist", "blacklist"]),
            matchType: z.enum(["domain", "exact"]),
            value: z.string(),
            note: z.string().nullable(),
            createdAt: z.string(),
        });
        appRouter.post("/api/admin/url-lists", {
            schema: {
                tags: ["Admin"],
                summary: "Create a URL whitelist/blacklist entry (admin only)",
                body: z.object({
                    type: z.enum(["whitelist", "blacklist"]),
                    matchType: z.enum(["domain", "exact"]),
                    value: z.string().min(1).max(500),
                    note: z.string().max(1000).optional(),
                }),
                response: {
                    201: z.object({ entry: entrySchema }),
                    401: z.object({ message: z.string() }),
                    409: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { type, matchType, value, note } = req.body;
            try {
                const entry = await this.urlListService.createEntry({ type, matchType, value, note });
                return reply.status(201).send({ entry });
            }
            catch (err) {
                if (err instanceof Error && err.message.includes("Duplicate entry")) {
                    return reply.status(409).send({ message: "Entry already exists" });
                }
                logger.error("[AdminHandler] Error creating URL list entry", err);
                return reply.status(500).send({ message: "Error creating URL list entry" });
            }
        });
    }
    /**
     * DELETE /api/admin/url-lists/:id
     * Delete a URL list entry
     */
    async handleDeleteURLList() {
        const appRouter = this.app.withTypeProvider();
        appRouter.delete("/api/admin/url-lists/:id", {
            schema: {
                tags: ["Admin"],
                summary: "Delete a URL whitelist/blacklist entry (admin only)",
                params: z.object({
                    id: z.coerce.number().int().positive(),
                }),
                response: {
                    200: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                await this.urlListService.deleteEntry(id);
                return reply.status(200).send({ message: "Entry deleted" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error deleting URL list entry", err);
                return reply.status(500).send({ message: "Error deleting URL list entry" });
            }
        });
    }
    /**
     * GET /api/admin/ai-usage
     * Get AI/LLM usage stats from OpenRouter
     */
    async handleGetAIUsage() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/ai-usage", {
            schema: {
                tags: ["Admin"],
                summary: "Get AI/LLM usage stats from OpenRouter (admin only)",
                querystring: z.object({
                    date: z
                        .string()
                        .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
                        .optional(),
                }),
                response: {
                    200: z.object({
                        credits: z.object({
                            totalCredits: z.number(),
                            totalUsage: z.number(),
                            remaining: z.number(),
                        }),
                        activity: z.array(z.object({
                            date: z.string(),
                            model: z.string(),
                            requests: z.number(),
                            promptTokens: z.number(),
                            completionTokens: z.number(),
                            reasoningTokens: z.number(),
                            costUsd: z.number(),
                        })),
                        summary: z.object({
                            totalRequests: z.number(),
                            totalTokens: z.number(),
                            totalCostUsd: z.number(),
                        }),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            try {
                const result = await this.aiUsageService.getAIUsage(req.query.date);
                return reply.status(200).type("application/json").send(result);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : "Error fetching AI usage data";
                logger.error("[AdminHandler] Error fetching AI usage", err);
                return reply.status(500).send({ message });
            }
        });
    }
}
export { AdminHandler };
