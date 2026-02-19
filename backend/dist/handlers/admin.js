import "@fastify/cookie";
import { z } from "zod";
import { getAIUsage } from "../core/modules/ai-usage.js";
import { logger } from "../infrastructure/logger/index.js";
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
    openrouterApiKey;
    constructor(adminService, mailer, app, allowedAdminEmails, totp, openrouterApiKey) {
        this.adminService = adminService;
        this.mailer = mailer;
        this.app = app;
        this.allowedAdminEmails = new Set(allowedAdminEmails);
        this.totp = totp;
        this.openrouterApiKey = openrouterApiKey;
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
                const result = await getAIUsage(this.openrouterApiKey, req.query.date);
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
