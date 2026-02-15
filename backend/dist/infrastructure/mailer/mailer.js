import nodemailer from "nodemailer";
import { env } from "../../config/index.js";
class Mailer {
    transporter = null;
    constructor(config) {
        if (!config?.user || !config?.pass) {
            console.warn("[Mailer] No email service configured - emails will not be sent");
            return;
        }
        // Gmail with App Password
        if (config.provider === "gmail") {
            this.transporter = nodemailer.createTransport({
                service: "gmail",
                auth: {
                    user: config.user,
                    pass: config.pass,
                },
            });
            console.log("[Mailer] Using Gmail with App Password");
            this.verifyConnection();
        }
        // Standard SMTP
        else if (config.provider === "smtp" && config.host) {
            this.transporter = nodemailer.createTransport({
                host: config.host,
                port: config.port || 587,
                secure: config.secure ?? false,
                auth: {
                    user: config.user,
                    pass: config.pass,
                },
            });
            console.log("[Mailer] Using SMTP");
            this.verifyConnection();
        }
        else {
            console.warn("[Mailer] Invalid email configuration - emails will not be sent");
        }
    }
    verifyConnection() {
        if (!this.transporter)
            return;
        this.transporter.verify((error) => {
            if (error) {
                console.error("[Mailer] SMTP connection error:", error.message);
                console.warn("[Mailer] Emails will not be sent until SMTP is properly configured");
            }
            else {
                console.log("[Mailer] SMTP server is ready to send emails");
            }
        });
    }
    async sendEmail(params) {
        if (!this.transporter) {
            console.warn("[Mailer] SMTP not configured, skipping email send");
            return;
        }
        const { to, subject, html, text, from, replyTo, cc, bcc, attachments } = params;
        if (!html && !text) {
            throw new Error("Either html or text content must be provided");
        }
        // Use CC/BCC from params, or fall back to config
        const ccList = cc;
        const bccList = bcc;
        try {
            const emailOptions = {
                from: from || env.EMAIL_FROM,
                to: Array.isArray(to) ? to.join(", ") : to,
                subject,
                html,
                text,
                replyTo,
                cc: ccList ? (Array.isArray(ccList) ? ccList.join(", ") : ccList) : undefined,
                bcc: bccList ? (Array.isArray(bccList) ? bccList.join(", ") : bccList) : undefined,
                attachments: attachments?.map((att) => ({
                    filename: att.filename,
                    content: att.content,
                    contentType: att.contentType,
                })),
            };
            await this.transporter.sendMail(emailOptions);
            const recipients = Array.isArray(to) ? to.join(", ") : to;
            const attachmentInfo = attachments ? ` with ${attachments.length} attachment(s)` : "";
            console.log(`[Mailer] Email sent successfully to ${recipients}${attachmentInfo}`);
        }
        catch (error) {
            console.error("[Mailer] Failed to send email:", error);
            throw error;
        }
    }
}
export { Mailer };
