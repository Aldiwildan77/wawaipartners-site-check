import { env } from "../../config/index.js";
import { resend } from "./mailer.js";

export interface SendEmailParams {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  from?: string;
  replyTo?: string;
}

export async function sendEmail(params: SendEmailParams): Promise<void> {
  if (!resend) {
    console.warn("Resend not configured, skipping email send");
    return;
  }

  const { to, subject, html, text, from, replyTo } = params;

  if (!html && !text) {
    throw new Error("Either html or text content must be provided");
  }

  try {
    const emailOptions: {
      from: string;
      to: string | string[];
      subject: string;
      html?: string;
      text?: string;
      replyTo?: string;
    } = {
      from: from || env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
    };

    if (replyTo) {
      emailOptions.replyTo = replyTo;
    }

    await resend.emails.send(emailOptions as never);
    const recipients = Array.isArray(to) ? to.join(", ") : to;
    console.log(`Email sent successfully to ${recipients}`);
  } catch (error) {
    console.error("Failed to send email:", error);
    throw error;
  }
}
