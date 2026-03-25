import "@fastify/cookie";
import QRCode from "qrcode";
import { z } from "zod";
import { queueManager } from "../infrastructure/bullmq/queue-manager.js";
import { logger } from "../infrastructure/logger/index.js";
const KNOWN_QUEUES = ["sitecheck-crawl", "sitecheck-email"];
const COOKIE_ACCESS = "admin_session";
const COOKIE_REFRESH = "admin_refresh";
const COOKIE_OTP_STATE = "admin_otp_state";
function accessCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 60 * 60, // 1 hour
    };
}
function refreshCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 7 * 24 * 60 * 60, // 7 days
    };
}
function otpStateCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 5 * 60, // 5 minutes
    };
}
class AdminHandler {
    adminService;
    mailer;
    app;
    allowedAdminEmails;
    auth;
    aiUsageService;
    urlListService;
    constructor(adminService, mailer, app, allowedAdminEmails, auth, aiUsageService, urlListService) {
        this.adminService = adminService;
        this.mailer = mailer;
        this.app = app;
        this.allowedAdminEmails = new Set(allowedAdminEmails);
        this.auth = auth;
        this.aiUsageService = aiUsageService;
        this.urlListService = urlListService;
    }
    /**
     * Middleware to verify admin authentication via HttpOnly cookie
     */
    verifyAdminAuth = async (request, reply) => {
        const token = request.cookies[COOKIE_ACCESS];
        if (!token) {
            return reply.status(401).send({
                message: "Unauthorized: Missing session cookie",
            });
        }
        const email = await this.auth.verifyAccessToken(token);
        if (!email) {
            return reply.status(401).send({
                message: "Unauthorized: Invalid or expired session",
            });
        }
        request.adminEmail = email;
    };
    /**
     * POST /api/admin/login
     * Check if email is allowed, generate OTP, send email, return hasTOTP flag
     */
    async handleLogin() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/login", {
            schema: {
                tags: ["Admin"],
                summary: "Initiate admin login sends OTP email",
                body: z.object({
                    email: z.string().email(),
                }),
                response: {
                    200: z.object({
                        message: z.string(),
                        hasTOTP: z.boolean(),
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
            if (!this.allowedAdminEmails.has(email)) {
                return reply.status(403).send({
                    message: "Access denied: Email not authorized",
                });
            }
            try {
                const hasTOTP = await this.auth.hasConfirmedTOTP(email);
                if (!hasTOTP) {
                    const { code, stateToken } = await this.auth.generateOTPCode(email);
                    await this.mailer.sendEmail(this.buildOTPEmail(email, code));
                    reply.setCookie(COOKIE_OTP_STATE, stateToken, otpStateCookieOptions());
                    return reply.status(200).send({
                        message: "Check your email for a login code",
                        hasTOTP: false,
                    });
                }
                return reply.status(200).send({
                    message: "Choose your verification method",
                    hasTOTP: true,
                });
            }
            catch (err) {
                logger.error("[AdminHandler] Error initiating login", err);
                return reply.status(500).send({
                    message: "Error initiating login",
                });
            }
        });
    }
    /**
     * POST /api/admin/request-otp
     * For TOTP users who choose email code: generate + send OTP email
     */
    async handleRequestOTP() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/request-otp", {
            schema: {
                tags: ["Admin"],
                summary: "Request an OTP email (for users who have TOTP enrolled but want email code)",
                body: z.object({
                    email: z.string().email(),
                }),
                response: {
                    200: z.object({ message: z.string() }),
                    403: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
        }, async (req, reply) => {
            const { email } = req.body;
            if (!this.allowedAdminEmails.has(email)) {
                return reply.status(403).send({ message: "Access denied: Email not authorized" });
            }
            try {
                const { code, stateToken } = await this.auth.generateOTPCode(email);
                await this.mailer.sendEmail(this.buildOTPEmail(email, code));
                reply.setCookie(COOKIE_OTP_STATE, stateToken, otpStateCookieOptions());
                return reply.status(200).send({ message: "Check your email for a login code" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error sending OTP", err);
                return reply.status(500).send({ message: "Error sending OTP" });
            }
        });
    }
    buildOTPEmail(email, code) {
        return {
            to: email,
            subject: "Your Admin Login Code",
            html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Login Code</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.8;
      color: #111827;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f9fafb;
    }
    .container {
      background-color: #ffffff;
      border-radius: 8px;
      padding: 40px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
    .content {
      font-size: 15px;
      color: #374151;
      margin-bottom: 24px;
    }
    .content p {
      margin: 0 0 16px 0;
    }
    .code-box {
      background-color: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 8px;
      padding: 24px;
      text-align: center;
      margin: 24px 0;
    }
    .code {
      font-family: 'Courier New', Courier, monospace;
      font-size: 36px;
      font-weight: 700;
      letter-spacing: 0.3em;
      color: #1d4ed8;
    }
    .expiry {
      font-size: 13px;
      color: #6b7280;
      margin-top: 8px;
    }
    .divider {
      border: 0;
      border-top: 1px solid #e5e7eb;
      margin: 32px 0;
    }
    .footer {
      color: #6b7280;
      font-size: 13px;
    }
    .footer p {
      margin: 8px 0;
    }
    .footer a {
      color: #2563eb;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="content">
      <p>Hi,</p>
      <p>Use the code below to sign in to the SiteCheck admin panel. It expires in 5 minutes.</p>
    </div>

    <div class="code-box">
      <div class="code">${code}</div>
      <div class="expiry">Expires in 5 minutes &middot; Do not share this code</div>
    </div>

    <div class="content">
      <p>If you did not request this code, you can safely ignore this email.</p>
    </div>

    <hr class="divider">

    <div class="footer">
      <p><strong>SiteCheck Team</strong><br>Wawai Partners</p>
      <p><a href="https://sitecheck.wawaipartners.com">https://sitecheck.wawaipartners.com</a></p>
    </div>
  </div>
</body>
</html>`,
            text: `Your admin login code is: ${code}\n\nIt expires in 5 minutes. Do not share this code.\n\nIf you did not request this, ignore this email.\n\n---\nSiteCheck Team\nWawai Partners\nhttps://sitecheck.wawaipartners.com`,
        };
    }
    /**
     * POST /api/admin/verify-otp
     * Verify email OTP and create session.
     */
    async handleVerifyOTP() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/verify-otp", {
            schema: {
                tags: ["Admin"],
                summary: "Verify email OTP code",
                body: z.object({
                    code: z.string().length(6),
                }),
                response: {
                    200: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
        }, async (req, reply) => {
            const { code } = req.body;
            const stateToken = req.cookies[COOKIE_OTP_STATE];
            if (!stateToken) {
                return reply.status(401).send({ message: "OTP session expired" });
            }
            try {
                const email = await this.auth.verifyOTPCode(stateToken, code);
                if (!email) {
                    return reply.status(401).send({ message: "Invalid or expired code" });
                }
                const [accessToken, refreshToken] = await Promise.all([
                    this.auth.signAccessToken(email),
                    this.auth.signRefreshToken(email),
                ]);
                reply.clearCookie(COOKIE_OTP_STATE, { path: "/" });
                reply.setCookie(COOKIE_ACCESS, accessToken, accessCookieOptions());
                reply.setCookie(COOKIE_REFRESH, refreshToken, refreshCookieOptions());
                return reply.status(200).send({ message: "Login successful" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error verifying OTP", err);
                return reply.status(500).send({ message: "Error verifying code" });
            }
        });
    }
    /**
     * POST /api/admin/verify-totp
     * Verify TOTP from authenticator app and create session.
     */
    async handleVerifyTOTP() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/verify-totp", {
            schema: {
                tags: ["Admin"],
                summary: "Verify TOTP code from authenticator app",
                body: z.object({
                    email: z.string().email(),
                    code: z.string().length(6),
                }),
                response: {
                    200: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
        }, async (req, reply) => {
            const { email, code } = req.body;
            if (!this.allowedAdminEmails.has(email)) {
                return reply.status(401).send({ message: "Unauthorized" });
            }
            try {
                const isValid = await this.auth.verifyTOTPToken(email, code);
                if (!isValid) {
                    return reply.status(401).send({ message: "Invalid TOTP code" });
                }
                const [accessToken, refreshToken] = await Promise.all([
                    this.auth.signAccessToken(email),
                    this.auth.signRefreshToken(email),
                ]);
                reply.setCookie(COOKIE_ACCESS, accessToken, accessCookieOptions());
                reply.setCookie(COOKIE_REFRESH, refreshToken, refreshCookieOptions());
                return reply.status(200).send({ message: "Login successful" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error verifying TOTP", err);
                return reply.status(500).send({ message: "Error verifying code" });
            }
        });
    }
    /**
     * GET /api/admin/totp/setup
     * Check whether the authenticated user already has a confirmed TOTP secret.
     * No side effects does not generate or overwrite anything.
     */
    async handleTOTPSetup() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/totp/setup", {
            schema: {
                tags: ["Admin"],
                summary: "Check TOTP setup status for the current session (no side effects)",
                response: {
                    200: z.object({ alreadySetup: z.boolean() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: [this.verifyAdminAuth],
        }, async (req, reply) => {
            const email = req.adminEmail;
            try {
                const alreadySetup = await this.auth.hasConfirmedTOTP(email);
                return reply.status(200).send({ alreadySetup });
            }
            catch (err) {
                logger.error("[AdminHandler] Error checking TOTP status", err);
                return reply.status(500).send({ message: "Error checking TOTP status" });
            }
        });
    }
    /**
     * POST /api/admin/totp/setup
     * Generate a new TOTP secret and return the QR code.
     * Overwrites any existing pending secret only call after user explicitly chooses to replace.
     */
    async handleTOTPSetupGenerate() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/totp/setup", {
            schema: {
                tags: ["Admin"],
                summary: "Generate a new TOTP secret and QR code (requires session)",
                response: {
                    200: z.object({ qrCodeDataUrl: z.string(), secret: z.string() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: [this.verifyAdminAuth],
        }, async (req, reply) => {
            const email = req.adminEmail;
            try {
                const { secret, otpauthUrl } = await this.auth.generateTOTPSetup(email);
                const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);
                return reply.status(200).send({ qrCodeDataUrl, secret });
            }
            catch (err) {
                logger.error("[AdminHandler] Error generating TOTP setup", err);
                return reply.status(500).send({ message: "Error generating TOTP setup" });
            }
        });
    }
    /**
     * DELETE /api/admin/totp/setup
     * Remove the TOTP secret for the authenticated user.
     */
    async handleTOTPSetupRemove() {
        const appRouter = this.app.withTypeProvider();
        appRouter.delete("/api/admin/totp/setup", {
            schema: {
                tags: ["Admin"],
                summary: "Remove TOTP secret for the current session (requires session)",
                response: {
                    200: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: [this.verifyAdminAuth],
        }, async (req, reply) => {
            const email = req.adminEmail;
            try {
                await this.auth.removeTOTP(email);
                return reply.status(200).send({ message: "Authenticator removed successfully" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error removing TOTP", err);
                return reply.status(500).send({ message: "Error removing authenticator" });
            }
        });
    }
    /**
     * POST /api/admin/totp/setup/confirm
     * Confirm TOTP setup by verifying the first code from the authenticator app (authenticated)
     */
    async handleTOTPSetupConfirm() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/totp/setup/confirm", {
            schema: {
                tags: ["Admin"],
                summary: "Confirm TOTP setup with first authenticator code (requires session)",
                body: z.object({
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
            preHandler: [this.verifyAdminAuth],
        }, async (req, reply) => {
            const email = req.adminEmail;
            const { code } = req.body;
            try {
                const confirmed = await this.auth.confirmTOTPSetup(email, code);
                if (!confirmed) {
                    return reply.status(401).send({ message: "Invalid or expired code" });
                }
                return reply.status(200).send({ message: "TOTP setup complete" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error confirming TOTP setup", err);
                return reply.status(500).send({ message: "Error confirming TOTP setup" });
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
        }, async (_req, reply) => {
            reply.clearCookie(COOKIE_ACCESS, { path: "/" });
            reply.clearCookie(COOKIE_REFRESH, { path: "/" });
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
                summary: "Refresh session token using refresh cookie",
                response: {
                    200: z.object({
                        message: z.string(),
                    }),
                    401: z.object({
                        message: z.string(),
                    }),
                },
            },
        }, async (req, reply) => {
            const refreshToken = req.cookies[COOKIE_REFRESH];
            if (!refreshToken) {
                return reply.status(401).send({ message: "Missing refresh token" });
            }
            const email = await this.auth.verifyRefreshToken(refreshToken);
            if (!email) {
                return reply.status(401).send({ message: "Invalid or expired refresh token" });
            }
            // Rotate both tokens
            const [newAccessToken, newRefreshToken] = await Promise.all([
                this.auth.signAccessToken(email),
                this.auth.signRefreshToken(email),
            ]);
            reply.setCookie(COOKIE_ACCESS, newAccessToken, accessCookieOptions());
            reply.setCookie(COOKIE_REFRESH, newRefreshToken, refreshCookieOptions());
            return reply.status(200).send({ message: "Session refreshed successfully" });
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
     * Get submission metadata (no result) by ID
     */
    async handleGetSubmissionById() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/submissions/:id", {
            schema: {
                tags: ["Admin"],
                summary: "Get submission metadata by ID no result payload (admin only)",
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
                        shareVisibility: z.enum(["private", "unlisted", "public"]),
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
                const meta = await this.adminService.getSubmissionMeta(id);
                return reply.status(200).type("application/json").send(meta);
            }
            catch (err) {
                if (err instanceof Error && err.message === "Submission not found") {
                    return reply.status(404).send({
                        message: "Submission not found",
                    });
                }
                logger.error("[AdminHandler] Error fetching submission meta", err);
                return reply.status(500).send({
                    message: "Error fetching submission",
                });
            }
        });
    }
    /**
     * GET /api/admin/submissions/:id/result
     * Get submission result payload (heavy) by ID
     */
    async handleGetSubmissionResult() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/submissions/:id/result", {
            schema: {
                tags: ["Admin"],
                summary: "Get submission result payload by ID (admin only)",
                params: z.object({
                    id: z.string().uuid(),
                }),
                response: {
                    200: z.object({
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
                const data = await this.adminService.getSubmissionResult(id);
                return reply.status(200).type("application/json").send(data);
            }
            catch (err) {
                if (err instanceof Error && err.message === "Submission not found") {
                    return reply.status(404).send({
                        message: "Submission not found",
                    });
                }
                logger.error("[AdminHandler] Error fetching submission result", err);
                return reply.status(500).send({
                    message: "Error fetching submission result",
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
                    status: z
                        .enum(["active", "waiting", "completed", "failed", "delayed"])
                        .optional()
                        .default("active"),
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
     * POST /api/admin/queues/:queueName/jobs/:jobId/cancel
     * Remove an active or waiting job from the queue
     */
    async handleCancelQueueJob() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/queues/:queueName/jobs/:jobId/cancel", {
            schema: {
                tags: ["Admin"],
                summary: "Remove an active or waiting BullMQ job (admin only)",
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
                const state = await job.getState();
                if (state === "active") {
                    return reply
                        .status(400)
                        .send({ message: "Cannot cancel a job that is currently active" });
                }
                await job.remove();
                logger.info("[AdminHandler] Job cancelled", { queueName, jobId, state });
                return reply.status(200).send({ message: "Job removed from queue" });
            }
            catch (err) {
                logger.error("[AdminHandler] Error cancelling job", err);
                return reply.status(500).send({ message: "Error cancelling job" });
            }
        });
    }
    /**
     * POST /api/admin/queues/:queueName/drain
     * Remove all waiting jobs from the queue (does not affect active jobs)
     */
    async handleDrainQueue() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/queues/:queueName/drain", {
            schema: {
                tags: ["Admin"],
                summary: "Remove all waiting jobs from a BullMQ queue (admin only)",
                params: z.object({
                    queueName: z.string(),
                }),
                response: {
                    200: z.object({ message: z.string(), removed: z.number() }),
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
            try {
                const before = await queueManager.getJobCounts(queueName);
                const waitingBefore = (before.waiting ?? 0) + (before.paused ?? 0);
                await queueManager.drainQueue(queueName);
                logger.info("[AdminHandler] Queue drained", { queueName, waitingBefore });
                return reply.status(200).send({
                    message: `Removed ${waitingBefore} waiting job(s)`,
                    removed: waitingBefore,
                });
            }
            catch (err) {
                logger.error("[AdminHandler] Error draining queue", err);
                return reply.status(500).send({ message: "Error draining queue" });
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
    /**
     * PUT /api/admin/submissions/:id/visibility
     * Update share visibility for a submission
     */
    async handleUpdateVisibility() {
        const appRouter = this.app.withTypeProvider();
        appRouter.put("/api/admin/submissions/:id/visibility", {
            schema: {
                tags: ["Admin"],
                summary: "Update share visibility of a submission (admin only)",
                params: z.object({
                    id: z.string().uuid(),
                }),
                body: z.object({
                    visibility: z.enum(["private", "unlisted", "public"]),
                }),
                response: {
                    200: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    404: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { id } = req.params;
            const { visibility } = req.body;
            try {
                await this.adminService.updateSubmissionVisibility(id, visibility);
                return reply.status(200).send({ message: "Visibility updated" });
            }
            catch (err) {
                if (err instanceof Error && err.message === "Submission not found") {
                    return reply.status(404).send({ message: "Submission not found" });
                }
                logger.error("[AdminHandler] Error updating visibility", err);
                return reply.status(500).send({ message: "Error updating visibility" });
            }
        });
    }
    /**
     * POST /api/admin/submissions/:id/resend-email
     * Re-queue results email for a completed submission
     */
    async handleResendResultsEmail() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/submissions/:id/resend-email", {
            schema: {
                tags: ["Admin"],
                summary: "Resend results email for a completed submission (admin only)",
                params: z.object({
                    id: z.string().uuid(),
                }),
                body: z.object({
                    email: z.string().email().optional(),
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
            const { id } = req.params;
            const { email } = req.body;
            try {
                await this.adminService.resendResultsEmail(id, email);
                return reply.status(200).send({ message: "Email queued for delivery" });
            }
            catch (err) {
                if (err instanceof Error && err.message === "Submission not found") {
                    return reply.status(404).send({ message: "Submission not found" });
                }
                if (err instanceof Error &&
                    (err.message === "Scan is not completed" ||
                        err.message === "No email address available" ||
                        err.message === "No results available to send" ||
                        err.message === "Email queue not configured")) {
                    return reply.status(400).send({ message: err.message });
                }
                logger.error("[AdminHandler] Error resending results email", err);
                return reply.status(500).send({ message: "Error queuing email" });
            }
        });
    }
    /**
     * POST /api/admin/maintenance/truncate-results
     * NULL the result field for completed scans older than N days.
     */
    async handleTruncateResults() {
        const appRouter = this.app.withTypeProvider();
        appRouter.post("/api/admin/maintenance/truncate-results", {
            schema: {
                tags: ["Admin"],
                summary: "NULL result field for completed scans older than N days (admin only)",
                body: z.object({
                    olderThanDays: z.number().int().min(1).max(365).optional().default(3),
                }),
                response: {
                    200: z.object({
                        truncated: z.number(),
                        message: z.string(),
                    }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            const { olderThanDays } = req.body;
            try {
                const { truncated } = await this.adminService.truncateOldResults(olderThanDays);
                return reply.status(200).send({
                    truncated,
                    message: `Cleaned ${truncated} record(s) older than ${olderThanDays} day(s)`,
                });
            }
            catch (err) {
                logger.error("[AdminHandler] Error truncating old results", err);
                return reply.status(500).send({ message: "Error truncating old results" });
            }
        });
    }
    /**
     * GET /api/admin/settings
     * Returns current runtime-configurable settings (Redis override + env defaults).
     */
    async handleGetSettings() {
        const appRouter = this.app.withTypeProvider();
        appRouter.get("/api/admin/settings", {
            schema: {
                tags: ["Admin"],
                summary: "Get runtime settings (admin only)",
                response: {
                    200: z.object({
                        maxQueueLength: z.number(),
                        maxQueueLengthDefault: z.number(),
                    }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (_req, reply) => {
            try {
                const settings = await this.adminService.getSettings();
                return reply.status(200).send(settings);
            }
            catch (err) {
                logger.error("[AdminHandler] Error fetching settings", err);
                return reply.status(500).send({ message: "Error fetching settings" });
            }
        });
    }
    /**
     * PATCH /api/admin/settings
     * Update runtime-configurable settings in Redis. Takes effect immediately across all instances.
     */
    async handleUpdateSettings() {
        const appRouter = this.app.withTypeProvider();
        appRouter.patch("/api/admin/settings", {
            schema: {
                tags: ["Admin"],
                summary: "Update runtime settings (admin only)",
                body: z.object({
                    maxQueueLength: z.number().int().min(1).max(1_000_000).optional(),
                }),
                response: {
                    200: z.object({ message: z.string() }),
                    400: z.object({ message: z.string() }),
                    401: z.object({ message: z.string() }),
                    500: z.object({ message: z.string() }),
                },
            },
            preHandler: this.verifyAdminAuth,
        }, async (req, reply) => {
            try {
                await this.adminService.updateSettings(req.body);
                return reply.status(200).send({ message: "Settings updated" });
            }
            catch (err) {
                if (err instanceof Error && err.message.includes("must be between")) {
                    return reply.status(400).send({ message: err.message });
                }
                logger.error("[AdminHandler] Error updating settings", err);
                return reply.status(500).send({ message: "Error updating settings" });
            }
        });
    }
}
export { AdminHandler };
