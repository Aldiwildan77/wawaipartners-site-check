import { GenerateScanResultEmailData } from "../entities/scan.js";

/**
 * Generate scan result email (compact version with PDF attachment expected)
 */
export function generateScanResultEmail(data: GenerateScanResultEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const { url, checks, result, serial, completedAt } = data;

  if (!result) {
    return {
      subject: `❌ Scan Failed for ${url}`,
      html: "<p>The scan could not be completed. Please try again.</p>",
      text: "The scan could not be completed. Please try again.",
    };
  }

  const subject = `✅ Your Website QA Results for ${url}`;

  const totalBroken = (result.linkReport?.broken.length || 0) +
                     (result.linkReport?.serverError.length || 0) +
                     (result.linkReport?.failed.length || 0);

  // Text version (compact)
  const text = `
Website QA Scan Results
=======================

Thank you for using SiteCheck by Wawai Partners!

Your website quality assessment has been completed.

URL: ${url}
Scan ID: ${serial}
Completed: ${new Date(completedAt).toLocaleString()}
Checks Performed: ${checks.map(c => c.replace(/_/g, ' ').toUpperCase()).join(', ')}

RESULTS SUMMARY
---------------
📊 Pages Found: ${result.pageCount || 0}
🔗 Total Links: ${result.linkReport?.total || 0}
⚠️  Broken Links: ${totalBroken}
📝 Content Issues: ${result.contentReport?.totalIssues || 0}
💡 UI Suggestions: ${result.uiAdviceReport?.totalAdvice || 0}

Please see the attached PDF report for detailed results.

---
Need help improving your website? Contact us at https://wawaipartners.com
Made with love by Wawai Partners • https://sitecheck.wawaipartners.com
  `.trim();

  // HTML version (compact - detailed results in PDF attachment)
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
      line-height: 1.6;
      color: #111827;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f3f4f6;
    }
    .container {
      background-color: #ffffff;
      border-radius: 12px;
      padding: 32px;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    .header {
      text-align: center;
      margin-bottom: 28px;
      padding-bottom: 20px;
      border-bottom: 3px solid #2563eb;
    }
    .header h1 {
      color: #2563eb;
      font-size: 26px;
      margin-bottom: 8px;
    }
    .header p {
      color: #6b7280;
      font-size: 15px;
    }
    .thank-you {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 24px;
      text-align: center;
    }
    .thank-you h2 {
      margin: 0 0 6px 0;
      font-size: 20px;
    }
    .thank-you p {
      margin: 0;
      opacity: 0.95;
      font-size: 14px;
    }
    .meta {
      background-color: #f9fafb;
      padding: 18px;
      border-radius: 8px;
      margin-bottom: 24px;
      border-left: 4px solid #2563eb;
    }
    .meta-item {
      margin-bottom: 10px;
      font-size: 14px;
    }
    .meta-item:last-child {
      margin-bottom: 0;
    }
    .meta-label {
      font-weight: 600;
      color: #6b7280;
      display: inline-block;
      min-width: 120px;
    }
    .meta-value {
      color: #111827;
    }
    .meta-value a {
      color: #2563eb;
      text-decoration: none;
    }
    .summary-section {
      margin-bottom: 24px;
    }
    .summary-section h3 {
      color: #374151;
      font-size: 16px;
      margin-bottom: 14px;
    }
    .stat-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      margin-bottom: 20px;
    }
    .stat-card {
      background: #f9fafb;
      padding: 16px;
      border-radius: 8px;
      text-align: center;
      border: 2px solid #e5e7eb;
    }
    .stat-card.warning {
      background: #fffbeb;
      border-color: #f59e0b;
    }
    .stat-card.success {
      background: #d1fae5;
      border-color: #10b981;
    }
    .stat-value {
      font-size: 28px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 4px;
    }
    .stat-label {
      font-size: 11px;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .pdf-notice {
      background: #eff6ff;
      border: 2px solid #2563eb;
      border-radius: 8px;
      padding: 18px;
      text-align: center;
      margin: 24px 0;
    }
    .pdf-notice h3 {
      color: #2563eb;
      margin: 0 0 8px 0;
      font-size: 16px;
    }
    .pdf-notice p {
      color: #374151;
      margin: 0;
      font-size: 14px;
    }
    .cta {
      background-color: #2563eb;
      color: white;
      padding: 14px 28px;
      border-radius: 8px;
      text-align: center;
      margin: 20px 0;
    }
    .cta a {
      color: white;
      text-decoration: none;
      font-weight: 600;
      font-size: 15px;
    }
    .footer {
      margin-top: 32px;
      padding-top: 20px;
      border-top: 2px solid #e5e7eb;
      text-align: center;
      color: #6b7280;
    }
    .footer p {
      margin: 6px 0;
      font-size: 13px;
    }
    .footer a {
      color: #2563eb;
      text-decoration: none;
      font-weight: 500;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎉 Website QA Results</h1>
      <p>Your website quality assessment is complete</p>
    </div>

    <div class="thank-you">
      <h2>Thank You for Using SiteCheck!</h2>
      <p>We've completed a thorough analysis of your website.</p>
    </div>

    <div class="meta">
      <div class="meta-item">
        <span class="meta-label">📍 Website URL:</span>
        <span class="meta-value"><a href="${url}" target="_blank">${url}</a></span>
      </div>
      <div class="meta-item">
        <span class="meta-label">🆔 Scan ID:</span>
        <span class="meta-value">${serial}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">⏰ Completed:</span>
        <span class="meta-value">${new Date(completedAt).toLocaleString()}</span>
      </div>
    </div>

    <div class="summary-section">
      <h3>📊 Results Summary</h3>
      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-value">${result.pageCount || 0}</div>
          <div class="stat-label">Pages Found</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${result.linkReport?.total || 0}</div>
          <div class="stat-label">Links Checked</div>
        </div>
        <div class="stat-card ${totalBroken > 0 ? 'warning' : 'success'}">
          <div class="stat-value">${totalBroken}</div>
          <div class="stat-label">Broken Links</div>
        </div>
        <div class="stat-card ${(result.contentReport?.totalIssues || 0) > 0 ? 'warning' : 'success'}">
          <div class="stat-value">${result.contentReport?.totalIssues || 0}</div>
          <div class="stat-label">Content Issues</div>
        </div>
      </div>
    </div>

    <div class="pdf-notice">
      <h3>📄 Detailed Report Attached</h3>
      <p>Please see the attached PDF for a complete breakdown of all findings, issues, and recommendations.</p>
    </div>

    <div class="cta">
      <a href="https://wawaipartners.com">Need help improving your website? Contact us →</a>
    </div>

    <div class="footer">
      <p><strong>Made with love by Wawai Partners</strong></p>
      <p>
        <a href="https://sitecheck.wawaipartners.com">Run Another Scan</a> •
        <a href="https://wawaipartners.com">Visit Our Website</a>
      </p>
      <p style="font-size: 12px; margin-top: 12px;">
        This is an automated email. Please do not reply to this message.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  return { subject, html, text };
}
