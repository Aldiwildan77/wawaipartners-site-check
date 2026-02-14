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
    this.transporter = nodemailer.createTransport({
      host: smptConfig?.host,
      port: smptConfig?.port,
      secure: smptConfig?.secure ?? false,
      auth: {
        user: smptConfig?.user,
        pass: smptConfig?.pass,
      },
    });

    this.verifyConnection();
  }

  private verifyConnection(): void {
    if (!this.transporter) return;

    this.transporter.verify((error) => {
      if (error) {
        console.error("SMTP connection error:", error);
      } else {
        console.log("SMTP server is ready to send emails");
      }
    });
  }

  async sendEmail(params: SendEmailParams): Promise<void> {
    if (!this.transporter) {
      console.warn("SMTP not configured, skipping email send");
      return;
    }

    const { to, subject, html, text, from, replyTo } = params;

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
      };

      await this.transporter.sendMail(emailOptions);

      const recipients = Array.isArray(to) ? to.join(", ") : to;
      console.log(`Email sent successfully to ${recipients}`);
    } catch (error) {
      console.error("Failed to send email:", error);
      throw error;
    }
  }
}

export { Mailer };
