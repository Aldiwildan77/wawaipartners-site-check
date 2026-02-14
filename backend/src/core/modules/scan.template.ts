import { GenerateScanResultEmailData } from "../entities/scan.js";
import { CrawlResult } from "./crawler/types.js";

/**
 * Format check results as HTML
 */
function formatCheckResults(result: CrawlResult): string {
  const sections: string[] = [];

  // Page Counter Results
  if (result.pages) {
    const totalPages = result.pageCount || result.pages.length;
    const samplePages = result.pages.slice(0, 10);

    sections.push(`
      <div class="check-section">
        <h3>📊 Page Counter</h3>
        <p><strong>Total Pages Found:</strong> ${totalPages}</p>
        <p><strong>Subdomain Pages:</strong> ${result.subdomainPageCount || 0}</p>
        ${
          totalPages > 0
            ? `
          <details>
            <summary>View discovered pages (showing ${Math.min(10, totalPages)} of ${totalPages})</summary>
            <ul class="page-list">
              ${samplePages.map((page) => `<li><a href="${page.url}">${page.url}</a></li>`).join("")}
              ${totalPages > 10 ? `<li><em>... and ${totalPages - 10} more pages</em></li>` : ""}
            </ul>
          </details>
        `
            : ""
        }
      </div>
    `);
  }

  // Link Checker Results
  if (result.linkReport) {
    const linkReport = result.linkReport;
    const totalBroken =
      linkReport.broken.length + linkReport.serverError.length + linkReport.failed.length;

    sections.push(`
      <div class="check-section ${totalBroken > 0 ? "has-issues" : ""}">
        <h3>🔗 Link Checker</h3>
        <p><strong>Total Links:</strong> ${linkReport.total}</p>
        <p><strong>Working Links:</strong> <span class="badge-success">${linkReport.ok}</span></p>
        <p><strong>Broken Links:</strong> <span class="${totalBroken > 0 ? "badge-error" : "badge-success"}">${totalBroken}</span></p>

        ${
          linkReport.broken.length > 0
            ? `
          <details open>
            <summary>View broken links (${linkReport.broken.length})</summary>
            <ul class="issue-list">
              ${linkReport.broken
                .slice(0, 20)
                .map(
                  (link) => `
                <li>
                  <strong>URL:</strong> <a href="${link.url}" target="_blank">${link.url}</a><br>
                  <strong>Status:</strong> ${link.httpCode} ${link.httpCodeText || ""}
                </li>
              `,
                )
                .join("")}
              ${linkReport.broken.length > 20 ? `<li><em>... and ${linkReport.broken.length - 20} more</em></li>` : ""}
            </ul>
          </details>
        `
            : ""
        }

        ${
          linkReport.serverError.length > 0
            ? `
          <details>
            <summary>Server errors (${linkReport.serverError.length})</summary>
            <ul class="issue-list">
              ${linkReport.serverError
                .slice(0, 10)
                .map(
                  (link) => `
                <li>
                  <strong>URL:</strong> <a href="${link.url}" target="_blank">${link.url}</a><br>
                  <strong>Status:</strong> ${link.httpCode} ${link.httpCodeText || ""}
                </li>
              `,
                )
                .join("")}
            </ul>
          </details>
        `
            : ""
        }

        ${totalBroken === 0 ? `<p class="success-message">✅ All links are working correctly!</p>` : ""}
      </div>
    `);
  }

  // Content Checker Results
  if (result.contentReport) {
    const contentReport = result.contentReport;
    const totalIssues = contentReport.totalIssues;

    sections.push(`
      <div class="check-section ${totalIssues > 0 ? "has-issues" : ""}">
        <h3>📝 Content Checker</h3>
        <p><strong>Total Issues:</strong> <span class="${totalIssues > 0 ? "badge-warning" : "badge-success"}">${totalIssues}</span></p>
        <p><strong>Has Placeholder Content:</strong> <span class="${contentReport.hasPlaceholder ? "badge-warning" : "badge-success"}">${contentReport.hasPlaceholder ? "Yes" : "No"}</span></p>
        <p><strong>Summary:</strong> ${contentReport.summary}</p>

        ${
          contentReport.issues.length > 0
            ? `
          <details>
            <summary>View issues (${contentReport.issues.length})</summary>
            <ul class="issue-list">
              ${contentReport.issues
                .slice(0, 20)
                .map(
                  (issue) => `
                <li>
                  <span class="badge-${issue.severity === "high" ? "error" : issue.severity === "medium" ? "warning" : "info"}">${issue.severity}</span>
                  <strong>${issue.type}:</strong> ${issue.message}<br>
                  ${issue.context ? `<em>Context: "${issue.context}"</em>` : ""}
                </li>
              `,
                )
                .join("")}
              ${contentReport.issues.length > 20 ? `<li><em>... and ${contentReport.issues.length - 20} more</em></li>` : ""}
            </ul>
          </details>
        `
            : `<p class="success-message">✅ No content issues found!</p>`
        }
      </div>
    `);
  }

  // UI Advice Results
  if (result.uiAdviceReport) {
    const uiReport = result.uiAdviceReport;

    sections.push(`
      <div class="check-section">
        <h3>💡 UI Advice</h3>
        <p><strong>Total Suggestions:</strong> ${uiReport.totalAdvice}</p>
        <p><strong>Desktop Issues:</strong> ${uiReport.desktopIssues} • <strong>Mobile Issues:</strong> ${uiReport.mobileIssues} • <strong>Tablet Issues:</strong> ${uiReport.tabletIssues}</p>
        <p><strong>Summary:</strong> ${uiReport.summary}</p>

        ${
          uiReport.advice.length > 0
            ? `
          <details>
            <summary>View suggestions (${uiReport.advice.length})</summary>
            <ul class="advice-list">
              ${uiReport.advice
                .slice(0, 20)
                .map(
                  (item) => `
                <li>
                  <span class="badge-${item.severity === "high" ? "error" : item.severity === "medium" ? "warning" : "info"}">${item.severity}</span>
                  <span class="badge-info">${item.device}</span>
                  <span class="badge-info">${item.category}</span>
                  <br>
                  <strong>Issue:</strong> ${item.issue}<br>
                  <strong>Recommendation:</strong> ${item.recommendation}
                </li>
              `,
                )
                .join("")}
              ${uiReport.advice.length > 20 ? `<li><em>... and ${uiReport.advice.length - 20} more</em></li>` : ""}
            </ul>
          </details>
        `
            : `<p class="success-message">✅ No UI issues detected!</p>`
        }
      </div>
    `);
  }

  return sections.join("\n");
}

/**
 * Generate scan result email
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

  // Text version
  const text = `
Website QA Scan Results
=======================

Thank you for using SiteCheck by Wawai Partners!

Your website quality assessment has been completed. Here are your results:

URL: ${url}
Scan ID: ${serial}
Completed: ${completedAt}
Checks Performed: ${checks.join(", ")}

RESULTS SUMMARY
---------------
Pages Found: ${result.pageCount}
Links Checked: ${result.linkReport?.total || 0}
Content Issues: ${result.contentReport?.totalIssues || 0}
UI Suggestions: ${result.uiAdviceReport?.totalAdvice || 0}

DETAILED RESULTS (JSON)
-----------------------
${JSON.stringify(result, null, 2)}

---
Need help improving your website? Contact us at https://wawaipartners.com
Made with love by Wawai Partners • https://sitecheck.wawaipartners.com
  `.trim();

  // HTML version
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
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f3f4f6;
    }
    .container {
      background-color: #ffffff;
      border-radius: 12px;
      padding: 40px;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    }
    .header {
      text-align: center;
      margin-bottom: 32px;
      padding-bottom: 24px;
      border-bottom: 3px solid #2563eb;
    }
    .header h1 {
      color: #2563eb;
      font-size: 28px;
      margin-bottom: 12px;
    }
    .header p {
      color: #6b7280;
      font-size: 16px;
    }
    .thank-you {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 24px;
      border-radius: 8px;
      margin-bottom: 32px;
      text-align: center;
    }
    .thank-you h2 {
      margin: 0 0 8px 0;
      font-size: 22px;
    }
    .thank-you p {
      margin: 0;
      opacity: 0.95;
    }
    .meta {
      background-color: #f9fafb;
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 32px;
      border-left: 4px solid #2563eb;
    }
    .meta-item {
      margin-bottom: 12px;
      display: flex;
      align-items: baseline;
    }
    .meta-item:last-child {
      margin-bottom: 0;
    }
    .meta-label {
      font-weight: 600;
      color: #6b7280;
      min-width: 140px;
      flex-shrink: 0;
    }
    .meta-value {
      color: #111827;
      word-break: break-all;
    }
    .meta-value a {
      color: #2563eb;
      text-decoration: none;
    }
    .checks-performed {
      margin-bottom: 32px;
    }
    .checks-performed h3 {
      color: #374151;
      font-size: 18px;
      margin-bottom: 12px;
    }
    .check-badge {
      display: inline-block;
      background-color: #eff6ff;
      color: #2563eb;
      padding: 6px 14px;
      border-radius: 6px;
      margin-right: 8px;
      margin-bottom: 8px;
      font-size: 14px;
      font-weight: 500;
    }
    .results-section {
      margin-bottom: 32px;
    }
    .results-section h2 {
      color: #111827;
      font-size: 22px;
      margin-bottom: 20px;
      padding-bottom: 12px;
      border-bottom: 2px solid #e5e7eb;
    }
    .check-section {
      background-color: #f9fafb;
      padding: 24px;
      border-radius: 8px;
      margin-bottom: 20px;
      border-left: 4px solid #10b981;
    }
    .check-section.has-issues {
      border-left-color: #f59e0b;
      background-color: #fffbeb;
    }
    .check-section h3 {
      color: #111827;
      font-size: 18px;
      margin: 0 0 16px 0;
    }
    .check-section p {
      margin: 8px 0;
      color: #374151;
    }
    .badge-success {
      background-color: #d1fae5;
      color: #065f46;
      padding: 2px 8px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 14px;
    }
    .badge-error {
      background-color: #fee2e2;
      color: #991b1b;
      padding: 2px 8px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 14px;
    }
    .badge-warning {
      background-color: #fef3c7;
      color: #92400e;
      padding: 2px 8px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 14px;
    }
    .badge-info {
      background-color: #dbeafe;
      color: #1e40af;
      padding: 2px 8px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 13px;
      margin-right: 4px;
    }
    .success-message {
      color: #065f46;
      font-weight: 500;
      margin: 12px 0;
    }
    details {
      margin-top: 16px;
    }
    summary {
      cursor: pointer;
      color: #2563eb;
      font-weight: 500;
      padding: 8px 0;
    }
    summary:hover {
      color: #1d4ed8;
    }
    .page-list, .issue-list, .advice-list {
      margin: 12px 0;
      padding-left: 20px;
    }
    .page-list li, .issue-list li, .advice-list li {
      margin-bottom: 12px;
      color: #374151;
      line-height: 1.8;
    }
    .page-list a, .issue-list a {
      color: #2563eb;
      text-decoration: none;
      word-break: break-all;
    }
    .page-list a:hover, .issue-list a:hover {
      text-decoration: underline;
    }
    .json-section {
      background-color: #1f2937;
      padding: 20px;
      border-radius: 8px;
      margin-top: 32px;
    }
    .json-section h3 {
      color: #f9fafb;
      font-size: 16px;
      margin: 0 0 12px 0;
    }
    .json-section pre {
      margin: 0;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-size: 13px;
      color: #d1d5db;
      font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
      line-height: 1.5;
    }
    .footer {
      margin-top: 40px;
      padding-top: 24px;
      border-top: 2px solid #e5e7eb;
      text-align: center;
      color: #6b7280;
    }
    .footer p {
      margin: 8px 0;
    }
    .footer a {
      color: #2563eb;
      text-decoration: none;
      font-weight: 500;
    }
    .footer a:hover {
      text-decoration: underline;
    }
    .cta {
      background-color: #2563eb;
      color: white;
      padding: 16px 32px;
      border-radius: 8px;
      text-align: center;
      margin: 24px 0;
    }
    .cta a {
      color: white;
      text-decoration: none;
      font-weight: 600;
      font-size: 16px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🎉 Website QA Results</h1>
      <p>Your comprehensive website quality assessment</p>
    </div>

    <div class="thank-you">
      <h2>Thank You for Using SiteCheck!</h2>
      <p>We've completed a thorough analysis of your website. Review your results below.</p>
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

    <div class="checks-performed">
      <h3>Checks Performed</h3>
      ${checks.map((check) => `<span class="check-badge">${check.replace(/_/g, " ").toUpperCase()}</span>`).join("")}
    </div>

    <div class="results-section">
      <h2>📊 Detailed Results</h2>
      ${formatCheckResults(result)}
    </div>

    <div class="cta">
      <a href="https://wawaipartners.com/contact">Need help improving your website? Contact us →</a>
    </div>

    <div class="footer">
      <p><strong>Made with love by Wawai Partners</strong></p>
      <p>
        <a href="https://sitecheck.wawaipartners.com">Run Another Scan</a> •
        <a href="https://wawaipartners.com">Visit Our Website</a>
      </p>
      <p style="font-size: 12px; margin-top: 16px;">
        This is an automated email. Please do not reply to this message.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  return { subject, html, text };
}
