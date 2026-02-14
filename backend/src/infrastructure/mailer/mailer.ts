import type { Transporter } from "nodemailer";
import nodemailer from "nodemailer";

import { env } from "../../config/index.js";
import { SendEmailParams } from "./index.js";

let transporter: Transporter | null = null;

if (env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASSWORD) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE, // true for 465, false for other ports
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASSWORD,
    },
  });

  transporter.verify((error) => {
    if (error) {
      console.error("SMTP connection error:", error);
    } else {
      console.log("SMTP server is ready to send emails");
    }
  });
}

interface MailerService {
  sendEmail(params: SendEmailParams): Promise<void>;
}

export { MailerService, transporter };
