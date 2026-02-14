import { Resend } from "resend";

import { env } from "../../config/index.js";
import { SendEmailParams } from "./index.js";

let resend: Resend | null = null;

if (env.RESEND_API_KEY) {
  resend = new Resend(env.RESEND_API_KEY);
}

interface MailerService {
  sendEmail(params: SendEmailParams): Promise<void>;
}

export { MailerService, resend };
