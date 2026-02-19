import { PdfGenerator } from "../../infrastructure/pdf/pdf-generator.js";
import { TemplateBuilder } from "../../infrastructure/pdf/template-builder.js";
import { CrawlResult } from "./crawler/types.js";

/**
 * Generate PDF report from scan results
 */
export async function generateScanReportPdf(
  pdfGenerator: PdfGenerator,
  data: {
    url: string;
    scanId: string;
    completedAt: string;
    checks: string[];
    result: CrawlResult;
  },
): Promise<Buffer> {
  const { url, scanId, completedAt, checks, result } = data;

  // Build HTML content for PDF
  const content = buildReportContent(url, scanId, completedAt, checks, result);

  // Generate PDF
  const pdfResult = await pdfGenerator.generateFromHtml({
    html: content,
    options: {
      format: "A4",
      orientation: "portrait",
      printBackground: true,
      margin: {
        top: "20mm",
        right: "15mm",
        bottom: "20mm",
        left: "15mm",
      },
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="font-size: 10px; text-align: center; width: 100%; color: #6b7280; margin: 10px 15px 0;">
          <span>SiteCheck Report - ${url}</span>
        </div>
      `,
      footerTemplate: `
        <div style="font-size: 10px; text-align: center; width: 100%; color: #6b7280; margin: 0 15px 10px;">
          <span class="pageNumber"></span> / <span class="totalPages"></span>
        </div>
      `,
    },
  });

  return pdfResult.buffer;
}

/**
 * Build HTML content for PDF report
 */
function buildReportContent(
  url: string,
  scanId: string,
  completedAt: string,
  checks: string[],
  result: CrawlResult,
): string {
  const checksSections = buildChecksSections(result);

  const html = TemplateBuilder.create()
    .setBaseHtml(
      `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 11pt;
      line-height: 1.6;
      color: #111827;
    }
    .container {
      padding: 20px;
    }
    .header {
      text-align: center;
      border-bottom: 3px solid #2563eb;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .header h1 {
      color: #2563eb;
      font-size: 28pt;
      margin-bottom: 10px;
    }
    .header p {
      color: #6b7280;
      font-size: 12pt;
    }
    .meta-box {
      background-color: #f9fafb;
      border-left: 4px solid #2563eb;
      padding: 15px;
      margin-bottom: 25px;
    }
    .meta-item {
      margin-bottom: 8px;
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
    .checks-box {
      margin-bottom: 25px;
    }
    .check-badge {
      display: inline-block;
      background-color: #eff6ff;
      color: #2563eb;
      padding: 4px 10px;
      border-radius: 4px;
      margin-right: 6px;
      margin-bottom: 6px;
      font-size: 9pt;
      font-weight: 500;
    }
    h2 {
      color: #111827;
      font-size: 18pt;
      margin-top: 25px;
      margin-bottom: 15px;
      padding-bottom: 8px;
      border-bottom: 2px solid #e5e7eb;
    }
    .section {
      background-color: #f9fafb;
      border-left: 4px solid #10b981;
      padding: 15px;
      margin-bottom: 15px;
      page-break-inside: avoid;
    }
    .section.has-issues {
      border-left-color: #f59e0b;
      background-color: #fffbeb;
    }
    .section h3 {
      color: #111827;
      font-size: 14pt;
      margin-bottom: 10px;
    }
    .section p {
      margin: 6px 0;
      font-size: 10pt;
    }
    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 3px;
      font-weight: 600;
      font-size: 9pt;
    }
    .badge-success {
      background-color: #d1fae5;
      color: #065f46;
    }
    .badge-error {
      background-color: #fee2e2;
      color: #991b1b;
    }
    .badge-warning {
      background-color: #fef3c7;
      color: #92400e;
    }
    .badge-info {
      background-color: #dbeafe;
      color: #1e40af;
    }
    .success-msg {
      color: #065f46;
      font-weight: 500;
    }
    ul {
      margin: 10px 0;
      padding-left: 20px;
    }
    li {
      margin-bottom: 8px;
      font-size: 10pt;
    }
    a {
      color: #2563eb;
      text-decoration: underline;
    }
    .url-link {
      color: #2563eb;
      word-break: break-all;
    }
    .summary-box {
      background-color: #eff6ff;
      border: 1px solid #2563eb;
      padding: 15px;
      margin: 20px 0;
      border-radius: 6px;
    }
    .summary-box h3 {
      color: #2563eb;
      margin-bottom: 10px;
    }
    .footer {
      margin-top: 40px;
      padding-top: 15px;
      border-top: 2px solid #e5e7eb;
      text-align: center;
      color: #6b7280;
      font-size: 9pt;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Website QA Report</h1>
      <p>Comprehensive Quality Assessment</p>
    </div>

    <div class="meta-box">
      <div class="meta-item">
        <span class="meta-label">Website URL:</span>
        <span class="meta-value">${url}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">Scan ID:</span>
        <span class="meta-value">${scanId}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">Completed:</span>
        <span class="meta-value">${new Date(completedAt).toLocaleString()}</span>
      </div>
    </div>

    <div class="checks-box">
      <strong>Checks Performed:</strong><br>
      ${checks.map((check) => `<span class="check-badge">${check.replace(/_/g, " ").toUpperCase()}</span>`).join("")}
    </div>

    <div class="summary-box">
      <h3>Summary</h3>
      <p><strong>Pages Found:</strong> ${result.pageCount}</p>
      <p><strong>Links Checked:</strong> ${result.linkReport?.total || 0} (${result.linkReport?.ok || 0} working, ${(result.linkReport?.broken.length || 0) + (result.linkReport?.serverError.length || 0) + (result.linkReport?.blocked.length || 0) + (result.linkReport?.failed.length || 0)} broken)</p>
      <p><strong>Content Issues:</strong> ${result.contentReport?.totalIssues || 0}</p>
      <p><strong>UI Suggestions:</strong> ${result.uiAdviceReport?.totalAdvice || 0}</p>
    </div>

    <h2>Detailed Results</h2>
    ${checksSections}

    <div class="footer">
      <p><strong>Made with love by Wawai Partners</strong></p>
      <p>https://sitecheck.wawaipartners.com</p>
    </div>
  </div>
</body>
</html>
    `,
    )
    .build();

  return html;
}

/**
 * Build checks sections for PDF
 */
function buildChecksSections(result: CrawlResult): string {
  const sections: string[] = [];

  // Page Counter
  if (result.pageUrls || result.pages) {
    const totalPages = result.pageCount || result.pages?.length || 0;
    const allPageUrls = result.pageUrls || result.pages?.map((p) => p.url) || [];

    sections.push(`
      <div class="section">
        <h3>📊 Page Counter</h3>
        <p><strong>Total Pages:</strong> ${totalPages}</p>
        <p><strong>Subdomain Pages:</strong> ${result.subdomainPageCount || 0}</p>
        ${result.sitemapUrlsFound ? `<p><strong>Found in Sitemap:</strong> ${result.sitemapUrlsFound}</p>` : ""}
        ${
          totalPages > 0
            ? `
          <p><strong>All Pages (${totalPages}):</strong></p>
          <ul>
            ${allPageUrls.map((url) => `<li><a href="${url}" target="_blank">${url}</a></li>`).join("")}
          </ul>
        `
            : ""
        }
      </div>
    `);
  }

  // Link Checker
  if (result.linkReport) {
    const linkReport = result.linkReport;
    const totalBroken =
      linkReport.broken.length +
      linkReport.serverError.length +
      linkReport.blocked.length +
      linkReport.failed.length;

    const renderLinkList = (
      links: Array<{ url: string; httpCode: number; httpCodeText?: string; foundOn?: string }>,
      label: string,
      badgeClass: string,
    ) =>
      links.length === 0
        ? ""
        : `
        <p><strong>${label} (${links.length}):</strong></p>
        <ul>
          ${links
            .map(
              (link) => `
            <li>
              <strong><a href="${link.url}" target="_blank">${link.url}</a></strong>
              — <span class="badge ${badgeClass}">${link.httpCode} ${link.httpCodeText || ""}</span>
              ${link.foundOn ? `<br><em style="color: #6b7280; font-size: 9pt;">Found on: <a href="${link.foundOn}" target="_blank">${link.foundOn}</a></em>` : ""}
            </li>
          `,
            )
            .join("")}
        </ul>
      `;

    sections.push(`
      <div class="section ${totalBroken > 0 ? "has-issues" : ""}">
        <h3>🔗 Link Checker</h3>
        <p><strong>Total Links:</strong> ${linkReport.total}</p>
        <p><strong>Working:</strong> <span class="badge badge-success">${linkReport.ok}</span></p>
        <p><strong>Issues:</strong> <span class="badge ${totalBroken > 0 ? "badge-error" : "badge-success"}">${totalBroken}</span></p>

        ${
          totalBroken > 0
            ? `
          ${renderLinkList(linkReport.broken, "Broken Links (404/410)", "badge-error")}
          ${renderLinkList(linkReport.serverError, "Server Errors (5xx)", "badge-error")}
          ${renderLinkList(linkReport.blocked, "Blocked / Forbidden (401/403)", "badge-warning")}
          ${renderLinkList(linkReport.failed, "Connection Failed (timeout/network)", "badge-warning")}
        `
            : `<p class="success-msg">✓ All links are working correctly!</p>`
        }
      </div>
    `);
  }

  // Content Checker
  if (result.contentReport) {
    const contentReport = result.contentReport;

    sections.push(`
      <div class="section ${contentReport.totalIssues > 0 ? "has-issues" : ""}">
        <h3>Content Checker</h3>
        <p><strong>Total Issues:</strong> <span class="badge ${contentReport.totalIssues > 0 ? "badge-warning" : "badge-success"}">${contentReport.totalIssues}</span></p>
        <p><strong>Has Placeholder:</strong> ${contentReport.hasPlaceholder ? "Yes" : "No"}</p>
        <p><strong>Summary:</strong> ${contentReport.summary}</p>

        ${
          contentReport.issues.length > 0
            ? `
          <p><strong>Issues (${contentReport.issues.length}):</strong></p>
          <ul>
            ${contentReport.issues
              .map(
                (issue) => `
              <li>
                <span class="badge badge-${issue.severity === "high" ? "error" : issue.severity === "medium" ? "warning" : "info"}">${issue.severity}</span>
                ${issue.type}: ${issue.message}
              </li>
            `,
              )
              .join("")}
          </ul>
        `
            : `<p class="success-msg">No content issues found!</p>`
        }
      </div>
    `);
  }

  // UI Advice
  if (result.uiAdviceReport) {
    const uiReport = result.uiAdviceReport;

    sections.push(`
      <div class="section">
        <h3>UI Advice</h3>
        ${uiReport.executiveSummary ? `<p><strong>Summary:</strong> ${uiReport.executiveSummary}</p>` : ""}
        <p><strong>Desktop:</strong> ${uiReport.desktopIssues} • <strong>Mobile:</strong> ${uiReport.mobileIssues} • <strong>Tablet:</strong> ${uiReport.tabletIssues}</p>

        ${
          uiReport.quickWins?.length > 0
            ? `
          <p><strong>Quick Wins:</strong></p>
          <ul>
            ${uiReport.quickWins.map((w) => `<li>${w}</li>`).join("")}
          </ul>
        `
            : ""
        }

        ${
          uiReport.advice.length > 0
            ? `
          <p><strong>Detailed Findings (${uiReport.advice.length}):</strong></p>
          <ul>
            ${uiReport.advice
              .map(
                (item) => `
              <li>
                <span class="badge badge-${item.severity === "high" ? "error" : item.severity === "medium" ? "warning" : "info"}">${item.severity}</span>
                <span class="badge badge-info">${item.device}</span>
                <strong>${item.issue}</strong><br/>
                ${item.detail}<br/>
                <em>Fix: ${item.recommendation}</em>
              </li>
            `,
              )
              .join("")}
          </ul>
        `
            : `<p class="success-msg">No UI issues detected!</p>`
        }
      </div>
    `);
  }

  return sections.join("\n");
}
