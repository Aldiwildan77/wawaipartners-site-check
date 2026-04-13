import { z } from "zod";
import { randomUUID } from "crypto";
import { QueueFullError } from "../core/modules/scan.js";
import { createRateLimitHook } from "../infrastructure/rate-limiter/fastify-hook.js";
import { logger } from "../infrastructure/logger/index.js";
class ScanHandler {
    scanService;
    app;
    scanRateLimiter;
    emailRateLimiter;
    urlListService;
    constructor(scanService, app, scanRateLimiter, emailRateLimiter, urlListService) {
        this.scanService = scanService;
        this.app = app;
        this.scanRateLimiter = scanRateLimiter;
        this.emailRateLimiter = emailRateLimiter;
        this.urlListService = urlListService;
    }
    async handleScan() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/scan", {
            schema: {
                tags: ["Scan"],
                summary: "Start website scan",
                body: z.object({
                    url: z.url(),
                    checks: z
                        .array(z.enum(["page_counter", "link_checker", "content_checker", "ui_advice"]))
                        .default(["page_counter", "link_checker", "content_checker", "ui_advice"]),
                    email: z.string().email(),
                }),
                response: {
                    201: z.object({
                        scanId: z.string(),
                        status: z.string(),
                    }),
                    429: z.object({
                        error: z.string(),
                        message: z.string(),
                        retryAfter: z.number(),
                    }),
                    503: z.object({
                        error: z.string(),
                        message: z.string(),
                        retryAfter: z.number(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: createRateLimitHook(this.scanRateLimiter, (request) => {
                // Use email as identifier if provided, otherwise use IP
                const body = request.body;
                return body.email || request.ip || request.socket.remoteAddress || "unknown";
            }),
        }, async (req, reply) => {
            const { url, checks, email } = req.body;
            const scanId = randomUUID();
            try {
                // Check URL against whitelist/blacklist before queuing
                const listMatch = await this.urlListService.checkURL(url);
                if (listMatch) {
                    logger.info("[ScanHandler] URL matched list entry, creating auto result", {
                        url,
                        type: listMatch.type,
                        matchType: listMatch.matchType,
                    });
                    const result = await this.scanService.createAutoResult(scanId, url, checks, listMatch, email);
                    return reply.status(201).send(result);
                }
                const result = await this.scanService.executeScan({
                    scanId,
                    url,
                    checks: checks,
                    email,
                });
                return reply.status(201).send(result);
            }
            catch (err) {
                if (err instanceof QueueFullError) {
                    return reply.status(503).send({
                        error: "queue_full",
                        message: "Our scan queue is currently full. Please try again in a moment.",
                        retryAfter: 30,
                    });
                }
                logger.error("[ScanHandler] Request error", err);
                return reply.status(500).send({
                    message: "Error executing scan",
                });
            }
        });
    }
    async handleGetScanMeta() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/scan/:id/meta", {
            schema: {
                tags: ["Scan"],
                summary: "Get scan metadata without full results",
                params: z.object({
                    id: z.string().uuid(),
                }),
                response: {
                    200: z.object({
                        serial: z.string(),
                        url: z.string(),
                        email: z.string().optional(),
                        status: z.enum(["pending", "running", "completed", "failed"]),
                        checks: z.array(z.string()),
                        completedAt: z.string(),
                        progress: z.number().optional(),
                        queueLength: z.number().optional(),
                    }),
                    404: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                const meta = await this.scanService.getScanMeta(id);
                return reply.status(200).send(meta);
            }
            catch (err) {
                if (err instanceof Error && err.message === "Scan not found") {
                    return reply.status(404).send({ message: "Scan not found" });
                }
                logger.error("[ScanHandler] Request error", err);
                return reply.status(500).send({ message: "Error retrieving scan metadata" });
            }
        });
    }
    async handleGetScanStatus() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/scan/:id/status", {
            schema: {
                tags: ["Scan"],
                summary: "Get scan status and progress",
                params: z.object({
                    id: z.string().uuid(),
                }),
                response: {
                    200: z.object({
                        status: z.string(),
                        progress: z.number().optional(),
                        queueLength: z.number().optional(),
                    }),
                    404: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                const status = await this.scanService.getJobStatus(id);
                return reply.status(200).send(status);
            }
            catch (err) {
                if (err instanceof Error && err.message === "Scan not found") {
                    return reply.status(404).send({
                        message: "Scan not found",
                    });
                }
                logger.error("[ScanHandler] Request error", err);
                return reply.status(500).send({
                    message: "Error retrieving scan status",
                });
            }
        });
    }
    async handleGetScanResult() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/scan/:id", {
            schema: {
                tags: ["Scan"],
                summary: "Get scan result by ID",
                params: z.object({
                    id: z.string().uuid(),
                }),
                response: {
                    200: z.object({
                        serial: z.string(),
                        url: z.string(),
                        email: z.string().optional(),
                        status: z.string(),
                        completedAt: z.string(),
                        checks: z.array(z.string()),
                        result: z.any().nullable(),
                    }),
                    400: z.object({
                        message: z.string(),
                        err_code: z.string().optional(),
                    }),
                    404: z.object({
                        message: z.string(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                const scanResult = await this.scanService.getScanResult(id);
                if (!scanResult) {
                    return reply.status(404).send({
                        message: "Scan not found",
                    });
                }
                if (!scanResult.email) {
                    return reply.status(400).send({
                        message: "Email not provided for this scan result",
                        err_code: "EMAIL_NOT_PROVIDED",
                    });
                }
                return reply.status(200).send(scanResult);
            }
            catch (err) {
                logger.error("[ScanHandler] Request error", err);
                return reply.status(500).send({
                    message: "Error retrieving scan result",
                });
            }
        });
    }
    async handleSubmitEmailScan() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/scan/:id/email", {
            schema: {
                tags: ["Scan"],
                summary: "Submit email for scan result",
                params: z.object({
                    id: z.string().uuid(),
                }),
                body: z.object({
                    email: z.string().email(),
                }),
                response: {
                    200: z.object({
                        message: z.string(),
                    }),
                    400: z.object({
                        message: z.string(),
                    }),
                    404: z.object({
                        message: z.string(),
                    }),
                    429: z.object({
                        error: z.string(),
                        message: z.string(),
                        retryAfter: z.number(),
                    }),
                    500: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: createRateLimitHook(this.emailRateLimiter, (request) => {
                // Use email from body as identifier
                const body = request.body;
                return body.email;
            }),
        }, async (req, reply) => {
            const { id } = req.params;
            const { email } = req.body;
            try {
                await this.scanService.submitEmail(id, email);
                return reply.status(200).send({
                    message: "Email added successfully",
                });
            }
            catch (err) {
                if (err instanceof Error && err.message === "Scan not found") {
                    return reply.status(404).send({
                        message: "Scan not found",
                    });
                }
                if (err instanceof Error && err.message === "Scan is not completed yet") {
                    return reply.status(400).send({
                        message: "Scan is not completed yet",
                    });
                }
                if (err instanceof Error && err.message === "Email already submitted for this scan") {
                    return reply.status(400).send({
                        message: "Email already submitted for this scan",
                    });
                }
                logger.error("[ScanHandler] Request error", err);
                return reply.status(500).send({
                    message: "Error adding email to scan result",
                });
            }
        });
    }
    async handleGetShareResult() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/scan/:id/share", {
            schema: {
                tags: ["Scan"],
                summary: "Get publicly shared scan result",
                params: z.object({
                    id: z.string().uuid(),
                }),
                response: {
                    200: z.object({
                        url: z.string(),
                        checks: z.array(z.string()),
                        completedAt: z.string(),
                        shareVisibility: z.enum(["unlisted", "public"]),
                        result: z.any().nullable(),
                    }),
                    403: z.object({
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
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                const shareResult = await this.scanService.getShareResult(id);
                if (shareResult.forbidden) {
                    return reply.status(403).send({
                        message: "This report is private",
                    });
                }
                return reply.status(200).send(shareResult);
            }
            catch (err) {
                if (err instanceof Error && err.message === "Scan not found") {
                    return reply.status(404).send({
                        message: "Scan not found",
                    });
                }
                logger.error("[ScanHandler] Request error", err);
                return reply.status(500).send({
                    message: "Error retrieving shared result",
                });
            }
        });
    }
    async handleCancelScan() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/scan/:id/cancel", {
            schema: {
                tags: ["Scan"],
                summary: "Cancel a running or pending scan",
                params: z.object({
                    id: z.string().uuid(),
                }),
                response: {
                    200: z.object({
                        message: z.string(),
                    }),
                    400: z.object({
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
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                await this.scanService.cancelScan(id);
                return reply.status(200).send({
                    message: "Scan cancelled",
                });
            }
            catch (err) {
                if (err instanceof Error && err.message === "Scan not found") {
                    return reply.status(404).send({
                        message: "Scan not found",
                    });
                }
                if (err instanceof Error && err.message === "Scan cannot be cancelled") {
                    return reply.status(400).send({
                        message: "Scan cannot be cancelled (already completed or failed)",
                    });
                }
                logger.error("[ScanHandler] Request error", err);
                return reply.status(500).send({
                    message: "Error cancelling scan",
                });
            }
        });
    }
}
export { ScanHandler };
