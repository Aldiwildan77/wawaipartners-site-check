import type { Transporter } from "nodemailer";
import nodemailer from "nodemailer";

import { env } from "../../config/index.js";
import { SendEmailParams } from "./type.js";

class Mailer {
  private transporter: Transporter | null = null;

  constructor(smptConfig?: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
  }) {
    // Only create transporter if SMTP config is provided
    if (smptConfig?.host && smptConfig?.user) {
      this.transporter = nodemailer.createTransport({
        host: smptConfig.host,
        port: smptConfig.port,
        secure: smptConfig.secure ?? false,
        auth: {
          user: smptConfig.user,
          pass: smptConfig.pass,
        },
      });

      this.verifyConnection();
    } else {
      console.warn("[Mailer] SMTP not configured - emails will not be sent");
    }
  }

  private verifyConnection(): void {
    if (!this.transporter) return;

    this.transporter.verify((error) => {
      if (error) {
        console.error("[Mailer] SMTP connection error:", error.message);
        console.warn("[Mailer] Emails will not be sent until SMTP is properly configured");
      } else {
        console.log("[Mailer] SMTP server is ready to send emails");
      }
    });
  }

  async sendEmail(params: SendEmailParams): Promise<void> {
    if (!this.transporter) {
      console.warn("[Mailer] SMTP not configured, skipping email send");
      return;
    }

    const { to, subject, html, text, from, replyTo, attachments } = params;

    if (!html && !text) {
      throw new Error("Either html or text content must be provided");
    }

    try {
      const emailOptions = {
        from: from || env.EMAIL_FROM,
        to: Array.isArray(to) ? to.join(", ") : to,
        subject,
        html,
        text,
        replyTo,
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
    } catch (error) {
      console.error("[Mailer] Failed to send email:", error);
      throw error;
    }
  }
}

export { Mailer };
