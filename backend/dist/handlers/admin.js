import { z } from "zod";
import { totpManager } from "../infrastructure/auth/totp.js";
/**
 * Middleware to verify admin authentication
 */
async function verifyAdminAuth(request, reply) {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return reply.status(401).send({
            message: "Unauthorized: Missing or invalid authorization header",
        });
    }
    const token = authHeader.substring(7); // Remove "Bearer " prefix
    const email = totpManager.verifySession(token);
    if (!email) {
        return reply.status(401).send({
            message: "Unauthorized: Invalid or expired session",
        });
    }
    // Add email to request object for use in handlers
    request.adminEmail = email;
}
class AdminHandler {
    scanRepository;
    mailer;
    app;
    allowedAdminEmails;
    constructor(scanRepository, mailer, app, allowedAdminEmails) {
        this.scanRepository = scanRepository;
        this.mailer = mailer;
        this.app = app;
        this.allowedAdminEmails = new Set(allowedAdminEmails);
    }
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
                const code = totpManager.generateCode(email);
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
                console.error("Error sending login code:", err);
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
                        token: z.string(),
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
                const token = totpManager.verifyCode(email, code);
                if (!token) {
                    return reply.status(401).send({
                        message: "Invalid or expired code",
                    });
                }
                return reply.status(200).send({
                    token,
                    message: "Login successful",
                });
            }
            catch (err) {
                console.error("Error verifying code:", err);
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
            preHandler: verifyAdminAuth,
        }, async (req, reply) => {
            const authHeader = req.headers.authorization;
            const token = authHeader.substring(7);
            totpManager.invalidateSession(token);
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
                        token: z.string(),
                        message: z.string(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                },
            },
            preHandler: verifyAdminAuth,
        }, async (req, reply) => {
            const authHeader = req.headers.authorization;
            const token = authHeader.substring(7);
            const newToken = totpManager.refreshSession(token);
            if (!newToken) {
                return reply.status(401).send({
                    message: "Failed to refresh session",
                });
            }
            return reply.status(200).send({
                token: newToken,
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
            preHandler: verifyAdminAuth,
        }, async (req, reply) => {
            const { limit, cursor } = req.query;
            try {
                const { results, nextCursor } = await this.scanRepository.findWithCursor(limit, cursor);
                // Transform database records to API response format
                const submissions = results.map((scan) => ({
                    id: scan.serial,
                    url: scan.url,
                    email: scan.email || "",
                    checks: JSON.parse(scan.checks),
                    status: scan.status,
                    createdAt: scan.created_at instanceof Date
                        ? scan.created_at.toISOString()
                        : String(scan.created_at),
                }));
                return reply.status(200).type('application/json').send({
                    submissions,
                    nextCursor,
                });
            }
            catch (err) {
                console.error("Error fetching submissions:", err);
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
            preHandler: verifyAdminAuth,
        }, async (req, reply) => {
            const { id } = req.params;
            try {
                const scan = await this.scanRepository.findById(id);
                if (!scan) {
                    return reply.status(404).send({
                        message: "Submission not found",
                    });
                }
                // Transform database record to API response format
                const submission = {
                    serial: scan.serial,
                    url: scan.url,
                    email: scan.email || "",
                    status: scan.status,
                    completedAt: scan.created_at instanceof Date
                        ? scan.created_at.toISOString()
                        : String(scan.created_at),
                    checks: JSON.parse(scan.checks),
                    result: scan.result ? JSON.parse(scan.result) : null,
                };
                return reply.status(200).type('application/json').send(submission);
            }
            catch (err) {
                console.error("Error fetching submission:", err);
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
            preHandler: verifyAdminAuth,
        }, async (req, reply) => {
            const { limit, cursor } = req.query;
            try {
                const { results, nextCursor } = await this.scanRepository.findUniqueEmailsWithCursor(limit, cursor);
                // Transform to ensure consistent date format
                const formattedEmails = results.map((item) => ({
                    email: item.email,
                    count: item.count,
                    lastSubmitted: item.lastSubmitted instanceof Date
                        ? item.lastSubmitted.toISOString()
                        : String(item.lastSubmitted),
                }));
                return reply.status(200).type('application/json').send({
                    emails: formattedEmails,
                    nextCursor,
                });
            }
            catch (err) {
                console.error("Error fetching unique emails:", err);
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
            preHandler: verifyAdminAuth,
        }, async (req, reply) => {
            const { startDate, endDate } = req.query;
            try {
                const results = await this.scanRepository.findByDateRange(startDate, endDate);
                // Transform database records to API response format
                const submissions = results.map((scan) => ({
                    id: scan.serial,
                    url: scan.url,
                    email: scan.email || "",
                    checks: JSON.parse(scan.checks),
                    status: scan.status,
                    createdAt: scan.created_at instanceof Date
                        ? scan.created_at.toISOString()
                        : String(scan.created_at),
                }));
                return reply.status(200).type('application/json').send({
                    submissions,
                });
            }
            catch (err) {
                console.error("Error exporting submissions:", err);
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
            preHandler: verifyAdminAuth,
        }, async (req, reply) => {
            const { startDate, endDate } = req.query;
            try {
                const results = await this.scanRepository.findUniqueEmailsByDateRange(startDate, endDate);
                // Transform to ensure consistent date format
                const formattedEmails = results.map((item) => ({
                    email: item.email,
                    count: item.count,
                    lastSubmitted: item.lastSubmitted instanceof Date
                        ? item.lastSubmitted.toISOString()
                        : String(item.lastSubmitted),
                }));
                return reply.status(200).type('application/json').send({
                    emails: formattedEmails,
                });
            }
            catch (err) {
                console.error("Error exporting emails:", err);
                return reply.status(500).send({
                    message: "Error exporting emails",
                });
            }
        });
    }
}
export { AdminHandler };
