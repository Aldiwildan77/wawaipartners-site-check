/**
 * PDF Report Generation for Scan Results
 */

import type { CrawlResult } from "../../core/modules/crawler/types.js";
import type { PdfGenerator } from "./pdf-generator.js";

export interface ScanReportData {
  url: string;
  scanId: string;
  completedAt: string;
  checks: string[];
  result: CrawlResult;
}

/**
 * Generate a PDF report from scan results
 */
export async function generateScanReportPdf(
  pdfGenerator: PdfGenerator,
  data: ScanReportData,
): Promise<Buffer> {
  const html = generateScanReportHtml(data);

  const pdfResult = await pdfGenerator.generateFromHtml({
    html,
    options: {
      format: "A4",
      orientation: "portrait",
      printBackground: true,
      margin: {
        top: "20px",
        right: "20px",
        bottom: "20px",
        left: "20px",
      },
    },
  });

  return pdfResult.buffer;
}

/**
 * Generate HTML for PDF report
 */
function generateScanReportHtml(data: ScanReportData): string {
  const { url, scanId, completedAt, checks, result } = data;

  const checksSummary = checks.map((check) => formatCheckName(check)).join(", ");

  const sections = [
    generateOverviewSection(url, scanId, completedAt, checksSummary),
    checks.includes("page_counter") ? generatePageCounterSection(result) : "",
    checks.includes("link_checker") ? generateLinkCheckerSection(result) : "",
    checks.includes("content_checker") ? generateContentCheckerSection(result) : "",
    checks.includes("ui_advice") ? generateUIAdviceSection(result) : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Site Check Report - ${url}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 11px;
      line-height: 1.5;
      color: #1f2937;
      background: #fff;
    }

    .container {
      max-width: 100%;
      padding: 20px;
    }

    .header {
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      color: #fff;
      padding: 30px;
      margin: -20px -20px 30px -20px;
      border-radius: 0;
    }

    .header h1 {
      font-size: 24px;
      font-weight: 700;
      margin-bottom: 8px;
    }

    .header p {
      font-size: 13px;
      opacity: 0.95;
    }

    .meta-info {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 16px;
      margin-bottom: 24px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }

    .meta-item {
      display: flex;
      flex-direction: column;
    }

    .meta-label {
      font-size: 10px;
      font-weight: 600;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    }

    .meta-value {
      font-size: 12px;
      color: #111827;
      word-break: break-all;
    }

    .section {
      margin-bottom: 28px;
      page-break-inside: avoid;
    }

    .section-title {
      font-size: 16px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 14px;
      padding-bottom: 8px;
      border-bottom: 2px solid #2563eb;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }

    .stat-card {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 12px;
      text-align: center;
    }

    .stat-value {
      font-size: 20px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 4px;
    }

    .stat-label {
      font-size: 10px;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .issue-list {
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      overflow: hidden;
    }

    .issue-item {
      padding: 10px 12px;
      border-bottom: 1px solid #f3f4f6;
    }

    .issue-item:last-child {
      border-bottom: none;
    }

    .issue-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }

    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 9px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    .badge-high {
      background: #fee2e2;
      color: #991b1b;
    }

    .badge-medium {
      background: #fef3c7;
      color: #92400e;
    }

    .badge-low {
      background: #dbeafe;
      color: #1e40af;
    }

    .badge-success {
      background: #d1fae5;
      color: #065f46;
    }

    .badge-error {
      background: #fee2e2;
      color: #991b1b;
    }

    .badge-warning {
      background: #fef3c7;
      color: #92400e;
    }

    .issue-text {
      font-size: 10px;
      color: #374151;
      line-height: 1.4;
    }

    .url-text {
      font-size: 9px;
      color: #6b7280;
      font-family: monospace;
      word-break: break-all;
      margin-top: 4px;
    }

    .empty-state {
      padding: 20px;
      text-align: center;
      color: #6b7280;
      font-size: 11px;
      background: #f9fafb;
      border-radius: 6px;
    }

    .footer {
      margin-top: 40px;
      padding-top: 16px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      font-size: 9px;
      color: #9ca3af;
    }

    @media print {
      body {
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🔍 Site Check Report</h1>
      <p>Comprehensive website quality analysis made with love by Wawai Partners</p>
    </div>

    ${sections}

    <div class="footer">
      <p>Generated by Wawai Partners SiteCheck • Visit us at sitecheck.wawaipartners.com</p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Format check name for display
 */
function formatCheckName(check: string): string {
  const names: Record<string, string> = {
    page_counter: "Page Counter",
    link_checker: "Link Checker",
    content_checker: "Content Checker",
    ui_advice: "UI/UX Advice",
  };
  return names[check] || check;
}

/**
 * Generate overview section
 */
function generateOverviewSection(
  url: string,
  scanId: string,
  completedAt: string,
  checks: string,
): string {
  return `
    <div class="meta-info">
      <div class="meta-item">
        <div class="meta-label">Website URL</div>
        <div class="meta-value">${escapeHtml(url)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Scan ID</div>
        <div class="meta-value">${escapeHtml(scanId)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Completed At</div>
        <div class="meta-value">${escapeHtml(completedAt)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-label">Checks Performed</div>
        <div class="meta-value">${escapeHtml(checks)}</div>
      </div>
    </div>
  `;
}

/**
 * Generate page counter section
 */
function generatePageCounterSection(result: CrawlResult): string {
  const { visited, pageCount, subdomainPageCount } = result;

  return `
    <div class="section">
      <h2 class="section-title">📊 Page Counter</h2>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">${visited}</div>
          <div class="stat-label">Pages Visited</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${pageCount}</div>
          <div class="stat-label">Main Domain Pages</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${subdomainPageCount}</div>
          <div class="stat-label">Subdomain Pages</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Generate link checker section
 */
function generateLinkCheckerSection(result: CrawlResult): string {
  const { linkReport } = result;
  const { total, ok, broken, serverError, blocked, failed } = linkReport;

  const allIssues = [...broken, ...serverError, ...blocked, ...failed];

  return `
    <div class="section">
      <h2 class="section-title">🔗 Link Checker</h2>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">${total}</div>
          <div class="stat-label">Total Links</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${ok}</div>
          <div class="stat-label">Working Links</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${allIssues.length}</div>
          <div class="stat-label">Issues Found</div>
        </div>
      </div>
      ${
        allIssues.length > 0
          ? `
        <div class="issue-list">
          ${broken
            .map(
              (link) => `
            <div class="issue-item">
              <div class="issue-header">
                <span class="badge badge-error">Broken</span>
                <span class="issue-text">${link.httpCode} ${escapeHtml(link.httpCodeText || "")}</span>
              </div>
              <div class="url-text">${escapeHtml(link.url)}</div>
            </div>
          `,
            )
            .join("")}
          ${serverError
            .map(
              (link) => `
            <div class="issue-item">
              <div class="issue-header">
                <span class="badge badge-error">Server Error</span>
                <span class="issue-text">${link.httpCode} ${escapeHtml(link.httpCodeText || "")}</span>
              </div>
              <div class="url-text">${escapeHtml(link.url)}</div>
            </div>
          `,
            )
            .join("")}
          ${blocked
            .map(
              (link) => `
            <div class="issue-item">
              <div class="issue-header">
                <span class="badge badge-warning">Blocked</span>
                <span class="issue-text">${link.httpCode} ${escapeHtml(link.httpCodeText || "")}</span>
              </div>
              <div class="url-text">${escapeHtml(link.url)}</div>
            </div>
          `,
            )
            .join("")}
          ${failed
            .map(
              (link) => `
            <div class="issue-item">
              <div class="issue-header">
                <span class="badge badge-error">Failed</span>
                <span class="issue-text">${link.httpCode} ${escapeHtml(link.httpCodeText || "")}</span>
              </div>
              <div class="url-text">${escapeHtml(link.url)}</div>
            </div>
          `,
            )
            .join("")}
        </div>
      `
          : `<div class="empty-state">✅ All links are working properly!</div>`
      }
    </div>
  `;
}

/**
 * Generate content checker section
 */
function generateContentCheckerSection(result: CrawlResult): string {
  const { contentReport } = result;

  if (!contentReport) {
    return `
      <div class="section">
        <h2 class="section-title">📝 Content Checker</h2>
        <div class="empty-state">No content issues detected</div>
      </div>
    `;
  }

  const { totalIssues, hasPlaceholder, issues } = contentReport;

  return `
    <div class="section">
      <h2 class="section-title">📝 Content Checker</h2>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">${totalIssues}</div>
          <div class="stat-label">Total Issues</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${hasPlaceholder ? "Yes" : "No"}</div>
          <div class="stat-label">Has Placeholder</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${issues.filter((i) => i.severity === "high").length}</div>
          <div class="stat-label">High Severity</div>
        </div>
      </div>
      ${
        issues.length > 0
          ? `
        <div class="issue-list">
          ${issues
            .map(
              (issue) => `
            <div class="issue-item">
              <div class="issue-header">
                <span class="badge badge-${issue.severity}">${issue.severity}</span>
                <span class="issue-text">${escapeHtml(issue.type)}</span>
              </div>
              <div class="issue-text">${escapeHtml(issue.message)}</div>
              ${issue.context ? `<div class="url-text">"${escapeHtml(issue.context)}"</div>` : ""}
              ${issue.suggestion ? `<div class="issue-text" style="color: #16a34a; margin-top: 2px;">Suggestion: "${escapeHtml(issue.suggestion)}"</div>` : ""}
              ${issue.location ? `<div class="url-text" style="font-family: monospace; margin-top: 2px;">Location: ${escapeHtml(issue.location)}</div>` : ""}
            </div>
          `,
            )
            .join("")}
        </div>
      `
          : `<div class="empty-state">✅ No content issues found!</div>`
      }
    </div>
  `;
}

/**
 * Generate UI advice section
 */
function generateUIAdviceSection(result: CrawlResult): string {
  const { uiAdviceReport } = result;

  if (!uiAdviceReport) {
    return `
      <div class="section">
        <h2 class="section-title">🎨 UI/UX Advice</h2>
        <div class="empty-state">No UI/UX recommendations available</div>
      </div>
    `;
  }

  const { totalAdvice, desktopIssues, mobileIssues, tabletIssues, advice } = uiAdviceReport;

  return `
    <div class="section">
      <h2 class="section-title">🎨 UI/UX Advice</h2>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value">${totalAdvice}</div>
          <div class="stat-label">Total Recommendations</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${desktopIssues}</div>
          <div class="stat-label">Desktop Issues</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${mobileIssues}</div>
          <div class="stat-label">Mobile Issues</div>
        </div>
      </div>
      ${
        advice.length > 0
          ? `
        <div class="issue-list">
          ${advice
            .map(
              (item) => `
            <div class="issue-item">
              <div class="issue-header">
                <span class="badge badge-${item.severity}">${item.severity}</span>
                <span class="badge badge-low">${item.device}</span>
                <span class="issue-text">${escapeHtml(item.category)}</span>
              </div>
              <div class="issue-text"><strong>Issue:</strong> ${escapeHtml(item.issue)}</div>
              <div class="issue-text"><strong>Recommendation:</strong> ${escapeHtml(item.recommendation)}</div>
            </div>
          `,
            )
            .join("")}
        </div>
      `
          : `<div class="empty-state">✅ No UI/UX improvements needed!</div>`
      }
    </div>
  `;
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}
