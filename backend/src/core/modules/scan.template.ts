import { env } from "../../config/index.js";
import { GenerateScanResultEmailData } from "../entities/scan.js";

/**
 * Generate scan result email (compact version with PDF attachment expected)
 */
export function generateScanResultEmail(data: GenerateScanResultEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const { url, result } = data;

  if (!result) {
    return {
      subject: `❌ Scan Failed for ${url}`,
      html: "<p>The scan could not be completed. Please try again.</p>",
      text: "The scan could not be completed. Please try again.",
    };
  }

  const subject = `✅ Your Website QA Results for ${url}`;

  // Text version (simple)
  const text = `
Hi,

Thank you for using SiteCheck.

The analysis of the URL you submitted (${url}) has been completed.
Please find the full result and summary attached in the PDF file.

You can also view your results online at:
https://sitecheck.wawaipartners.com/result/${data.serial}

Note: This link will expire after ${env.RESULT_RETENTION_DAYS} days. The attached PDF can be downloaded and kept for your permanent records.

If you have any questions or need further assistance, feel free to contact joncoss@wawaipartners.com

---

SiteCheck Team
Wawai Partners
https://sitecheck.wawaipartners.com
  `.trim();

  // HTML version (simple)
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Website QA Results</title>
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
    .url-box {
      background-color: #f3f4f6;
      padding: 12px 16px;
      border-radius: 6px;
      border-left: 3px solid #2563eb;
      margin: 20px 0;
    }
    .url-box a {
      color: #2563eb;
      text-decoration: none;
      word-break: break-all;
    }
    .divider {
      border: 0;
      border-top: 1px solid #e5e7eb;
      margin: 32px 0;
    }
    .footer {
      color: #6b7280;
      font-size: 13px;
      margin-top: 32px;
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

      <p>Thank you for using SiteCheck.</p>

      <p>The analysis of the URL you submitted has been completed.<br>
      Please find the full result and summary attached in the PDF file.</p>

      <p>You can also view your results online anytime by visiting the link below:</p>

      <div class="url-box">
        <p style="margin: 0 0 12px 0;">
          <strong>Scanned URL:</strong><br>
          <a href="${url}" target="_blank">${url}</a>
        </p>

        <p style="margin: 0;">
          <strong>Results URL:</strong><br>
          <a href="https://sitecheck.wawaipartners.com/result/${data.serial}" target="_blank">
            https://sitecheck.wawaipartners.com/result/${data.serial}
          </a>
        </p>
      </div>

      <p style="font-size: 13px; color: #6b7280; background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px 16px; margin: 0 0 16px 0;">
        ⏳ <strong>Note:</strong> This results link will expire after ${env.RESULT_RETENTION_DAYS} days. The attached PDF can be downloaded and kept for your permanent records.
      </p>

      <p>If you have any questions or need further assistance, feel free to contact <a href="mailto:joncoss@wawaipartners.com">joncoss@wawaipartners.com</a></p>
    </div>

    <hr class="divider">

    <div class="footer">
      <p><strong>SiteCheck Team</strong><br>
      Wawai Partners</p>
      <p><a href="https://sitecheck.wawaipartners.com">https://sitecheck.wawaipartners.com</a></p>
    </div>
  </div>
</body>
</html>
  `.trim();

  return { subject, html, text };
}
