import nodemailer from "nodemailer";
import { env } from "../../config/index.js";
import { logger } from "../logger/index.js";
class Mailer {
    transporter = null;
    constructor(config) {
        if (!config?.user || !config?.pass) {
            logger.warn("[Mailer] No email service configured - emails will not be sent");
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
            logger.info("[Mailer] Using Gmail with App Password");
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
            logger.info("[Mailer] Using SMTP");
            this.verifyConnection();
        }
        else {
            logger.warn("[Mailer] Invalid email configuration - emails will not be sent");
        }
    }
    verifyConnection() {
        if (!this.transporter)
            return;
        this.transporter.verify((error) => {
            if (error) {
                logger.error("[Mailer] SMTP connection error", error);
                logger.warn("[Mailer] Emails will not be sent until SMTP is properly configured");
            }
            else {
                logger.info("[Mailer] SMTP server is ready to send emails");
            }
        });
    }
    async sendEmail(params) {
        if (!this.transporter) {
            logger.warn("[Mailer] SMTP not configured, skipping email send");
            return;
        }
        const { to, subject, html, text, from, replyTo, cc, bcc, attachments } = params;
        if (!html && !text) {
            throw new Error("Either html or text content must be provided");
        }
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
            const attachmentCount = attachments?.length ?? 0;
            logger.info("[Mailer] Email sent successfully", {
                to: recipients,
                attachments: attachmentCount,
            });
        }
        catch (error) {
            logger.error("[Mailer] Failed to send email", error);
            throw error;
        }
    }
}
export { Mailer };
