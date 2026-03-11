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
      displayHeaderFooter: true,
      headerTemplate: `<div style="font-size:0;"></div>`,
      footerTemplate: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 8px; color: #9ca3af; width: 100%; padding: 6px 24px; display: flex; justify-content: space-between; box-sizing: border-box;">
          <span>${escapeHtml(data.url)}</span>
          <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
        </div>
      `,
      margin: {
        top: "15mm",
        right: "20mm",
        bottom: "20mm",
        left: "20mm",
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
    generateWawaiOfferSection(),
  ]
    .filter(Boolean)
    .join("\n");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Site Check Report - ${escapeHtml(url)}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 11px;
      line-height: 1.6;
      color: #1a1a1a;
      background: #fff;
    }

    .container {
      max-width: 100%;
      padding: 24px 28px;
    }

    /* Header */
    .header {
      border-bottom: 2px solid #1a1a1a;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }

    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }

    .header h1 {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.3px;
      color: #1a1a1a;
      margin-bottom: 4px;
    }

    .header .subtitle {
      font-size: 11px;
      color: #555;
    }

    .header .brand {
      font-size: 10px;
      color: #888;
      text-align: right;
    }

    /* Meta info */
    .meta-info {
      background: #f7f7f7;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      padding: 14px 16px;
      margin-bottom: 24px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px 20px;
    }

    .meta-item {}

    .meta-label {
      font-size: 9px;
      font-weight: 700;
      color: #777;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      margin-bottom: 2px;
    }

    .meta-value {
      font-size: 11px;
      color: #1a1a1a;
      word-break: break-all;
    }

    /* Sections */
    .section {
      margin-bottom: 32px;
    }

    .section-title {
      font-size: 14px;
      font-weight: 700;
      color: #1a1a1a;
      margin-bottom: 12px;
      padding-bottom: 6px;
      border-bottom: 1px solid #1a1a1a;
      letter-spacing: -0.2px;
    }

    .subsection-title {
      font-size: 11px;
      font-weight: 700;
      color: #333;
      margin: 14px 0 8px;
      padding-bottom: 4px;
      border-bottom: 1px solid #d0d0d0;
    }

    /* Stats grid */
    .stats-grid {
      display: grid;
      gap: 10px;
      margin-bottom: 16px;
    }

    .stats-grid-3 { grid-template-columns: repeat(3, 1fr); }
    .stats-grid-4 { grid-template-columns: repeat(4, 1fr); }

    .stat-card {
      background: #f7f7f7;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      padding: 10px 12px;
      text-align: center;
    }

    .stat-value {
      font-size: 22px;
      font-weight: 700;
      color: #1a1a1a;
      margin-bottom: 2px;
      line-height: 1.2;
    }

    .stat-label {
      font-size: 9px;
      color: #666;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Callout blocks */
    .callout {
      border: 1px solid #d0d0d0;
      border-left: 3px solid #1a1a1a;
      border-radius: 0 4px 4px 0;
      padding: 10px 14px;
      margin-bottom: 14px;
      background: #fafafa;
    }

    .callout-label {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #555;
      margin-bottom: 4px;
    }

    .callout-text {
      font-size: 11px;
      color: #1a1a1a;
      line-height: 1.5;
    }

    .callout-warning {
      border-left-color: #b45309;
      background: #fffbf0;
    }

    .callout-warning .callout-label {
      color: #b45309;
    }

    /* Quick wins list */
    .quick-wins {
      border: 1px solid #d0d0d0;
      border-radius: 4px;
      padding: 10px 14px;
      margin-bottom: 14px;
      background: #f9fafb;
    }

    .quick-wins-label {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #555;
      margin-bottom: 6px;
    }

    .quick-wins ol {
      margin-left: 16px;
    }

    .quick-wins li {
      font-size: 11px;
      color: #1a1a1a;
      margin-bottom: 3px;
      line-height: 1.4;
    }

    /* Issue list */
    .issue-list {
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      overflow: hidden;
    }

    .issue-item {
      padding: 9px 12px;
      border-bottom: 1px solid #efefef;
    }

    .issue-item:last-child {
      border-bottom: none;
    }

    .issue-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 3px;
      flex-wrap: wrap;
    }

    /* Labels (no colored backgrounds) */
    .label {
      display: inline-block;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #444;
      border: 1px solid #bbb;
      border-radius: 2px;
      padding: 1px 5px;
    }

    .label-high { color: #7f1d1d; border-color: #7f1d1d; }
    .label-medium { color: #78350f; border-color: #78350f; }
    .label-low { color: #1e3a5f; border-color: #1e3a5f; }

    .issue-title {
      font-size: 11px;
      font-weight: 600;
      color: #1a1a1a;
      margin-bottom: 2px;
    }

    .issue-body {
      font-size: 10px;
      color: #444;
      line-height: 1.4;
      margin-bottom: 2px;
    }

    .issue-detail {
      font-size: 10px;
      color: #333;
      line-height: 1.4;
      font-style: italic;
      margin-bottom: 2px;
    }

    .issue-suggestion {
      font-size: 10px;
      color: #1a5f1a;
      margin-top: 3px;
    }

    .url-mono {
      font-size: 9px;
      color: #555;
      font-family: "Courier New", Courier, monospace;
      word-break: break-all;
      margin-top: 2px;
    }

    .url-mono-found {
      font-size: 9px;
      color: #888;
      font-family: "Courier New", Courier, monospace;
      word-break: break-all;
      margin-top: 1px;
    }

    /* URL list */
    .url-list {
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      overflow: hidden;
    }

    .url-list-item {
      padding: 5px 10px;
      border-bottom: 1px solid #f0f0f0;
      font-size: 10px;
      font-family: "Courier New", Courier, monospace;
      color: #333;
      word-break: break-all;
    }

    .url-list-item:last-child {
      border-bottom: none;
    }

    .url-list-counter {
      display: inline-block;
      min-width: 24px;
      color: #999;
      font-size: 9px;
      margin-right: 6px;
    }

    /* Empty state */
    .empty-state {
      padding: 16px;
      text-align: center;
      color: #666;
      font-size: 11px;
      background: #f7f7f7;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
    }

    .status-ok {
      font-size: 11px;
      color: #166534;
      font-weight: 600;
    }

    .code-block {
      background: #1a1a1a;
      color: #e5e7eb;
      font-family: "Courier New", Courier, monospace;
      font-size: 9px;
      line-height: 1.5;
      padding: 8px 10px;
      border-radius: 3px;
      margin-top: 5px;
      white-space: pre-wrap;
      word-break: break-all;
    }

    @media print {
      body {
        print-color-adjust: exact;
        -webkit-print-color-adjust: exact;
      }
      .section { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-top">
        <div>
          <h1>Website Quality Check Report</h1>
          <div class="subtitle">${escapeHtml(url)}</div>
        </div>
        <div class="brand">Wawai Partners SiteCheck<br/>sitecheck.wawaipartners.com</div>
      </div>
    </div>

    ${sections}
  </div>
</body>
</html>
  `.trim();
}

const CONTENT_TYPE_LABEL: Record<string, string> = {
  spelling: "Spelling Error",
  grammar: "Grammar Issue",
  placeholder: "Placeholder Content",
};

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
  const { subdomainPageCount, pageUrls, subdomainPageUrls, sitemapUrlsFound, emails } = result;

  const allPages = [...(pageUrls || []), ...(subdomainPageUrls || [])];
  const totalPages = allPages.length;
  const hasSubdomain = subdomainPageCount > 0;
  const hasSitemap = sitemapUrlsFound != null && sitemapUrlsFound > 0;
  const statsCount = 1 + (hasSubdomain ? 1 : 0) + (hasSitemap ? 1 : 0);
  const statsClass = statsCount >= 3 ? "stats-grid-3" : "stats-grid-2";

  const emailList = emails || [];

  return `
    <div class="section">
      <h2 class="section-title">Page Counter</h2>
      <div class="stats-grid ${statsClass}">
        <div class="stat-card">
          <div class="stat-value">${totalPages}</div>
          <div class="stat-label">Total Unique Pages</div>
        </div>
        ${
          hasSubdomain
            ? `
        <div class="stat-card">
          <div class="stat-value">${subdomainPageCount}</div>
          <div class="stat-label">Subdomain Pages</div>
        </div>
        `
            : ""
        }
        ${
          hasSitemap
            ? `
        <div class="stat-card">
          <div class="stat-value">${sitemapUrlsFound}</div>
          <div class="stat-label">Sitemap URLs Found</div>
        </div>
        `
            : ""
        }
      </div>

      ${
        allPages.length > 0
          ? `
        <h3 class="subsection-title">All Pages (${allPages.length})</h3>
        <div class="url-list">
          ${allPages
            .map(
              (url, i) => `
            <div class="url-list-item">
              <span class="url-list-counter">${i + 1}.</span>${escapeHtml(url)}
            </div>
          `,
            )
            .join("")}
        </div>
      `
          : ""
      }

      ${
        emailList.length > 0
          ? `
        <h3 class="subsection-title">Email Addresses Found (${emailList.length})</h3>
        <div class="url-list">
          ${emailList
            .map(
              (email) => `
            <div class="url-list-item">${escapeHtml(email)}</div>
          `,
            )
            .join("")}
        </div>
      `
          : ""
      }
    </div>
  `;
}

/**
 * Generate link checker section
 */
function generateLinkCheckerSection(result: CrawlResult): string {
  const { linkReport } = result;
  const { total, ok, broken, serverError, blocked, failed } = linkReport;

  const totalIssues = broken.length + serverError.length + blocked.length + failed.length;

  function renderLinkGroup(
    title: string,
    items: Array<{ url: string; httpCode: number; httpCodeText?: string; foundOn?: string }>,
    labelText: string,
  ): string {
    if (items.length === 0) return "";
    return `
      <h3 class="subsection-title">${escapeHtml(title)} (${items.length})</h3>
      <div class="issue-list">
        ${items
          .map(
            (link) => `
          <div class="issue-item">
            <div class="issue-header">
              <span class="label">${escapeHtml(labelText)}</span>
              <span class="issue-body">${link.httpCode}${link.httpCodeText ? " " + escapeHtml(link.httpCodeText) : ""}</span>
            </div>
            <div class="url-mono">${escapeHtml(link.url)}</div>
            ${link.foundOn ? `<div class="url-mono-found">Found on: ${escapeHtml(link.foundOn)}</div>` : ""}
          </div>
        `,
          )
          .join("")}
      </div>
    `;
  }

  return `
    <div class="section">
      <h2 class="section-title">Link Checker</h2>
      <div class="stats-grid stats-grid-4">
        <div class="stat-card">
          <div class="stat-value">${total}</div>
          <div class="stat-label">Total Links</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${ok}</div>
          <div class="stat-label">Working</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${totalIssues}</div>
          <div class="stat-label">Issues Found</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${blocked.length}</div>
          <div class="stat-label">Blocked</div>
        </div>
      </div>

      ${
        totalIssues === 0
          ? `<div class="empty-state"><span class="status-ok">All links are working properly.</span></div>`
          : `
          <div style="background:#f7f7f7; border:1px solid #e0e0e0; border-radius:4px; padding:14px 16px; margin-bottom:16px;">
            <div style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; color:#555; margin-bottom:10px;">What do these errors mean?</div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px 16px; margin-bottom:12px;">
              <div style="display:flex; align-items:flex-start; gap:7px;">
                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#ef4444; margin-top:3px; flex-shrink:0;"></span>
                <div>
                  <div style="font-size:10px; font-weight:700; color:#1a1a1a;">Broken</div>
                  <div style="font-size:10px; color:#444; line-height:1.4;">Page no longer exists visitors see a 404. Fix or remove the link.</div>
                </div>
              </div>
              <div style="display:flex; align-items:flex-start; gap:7px;">
                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#f97316; margin-top:3px; flex-shrink:0;"></span>
                <div>
                  <div style="font-size:10px; font-weight:700; color:#1a1a1a;">Server Error</div>
                  <div style="font-size:10px; color:#444; line-height:1.4;">The linked site has technical problems. Usually temporary.</div>
                </div>
              </div>
              <div style="display:flex; align-items:flex-start; gap:7px;">
                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#eab308; margin-top:3px; flex-shrink:0;"></span>
                <div>
                  <div style="font-size:10px; font-weight:700; color:#1a1a1a;">Blocked</div>
                  <div style="font-size:10px; color:#444; line-height:1.4;">Works for real visitors but blocked automated tools (e.g. Facebook, LinkedIn). Safe to ignore.</div>
                </div>
              </div>
              <div style="display:flex; align-items:flex-start; gap:7px;">
                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#6b7280; margin-top:3px; flex-shrink:0;"></span>
                <div>
                  <div style="font-size:10px; font-weight:700; color:#1a1a1a;">Failed to Load</div>
                  <div style="font-size:10px; color:#444; line-height:1.4;">Checker couldn't reach it may be temporarily down or a mistyped URL.</div>
                </div>
              </div>
            </div>
            <div style="background:#fffbf0; border:1px solid #fde68a; border-radius:3px; padding:9px 12px;">
              <div style="font-size:9px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; color:#b45309; margin-bottom:4px;">Why the numbers might not be 100% accurate</div>
              <div style="font-size:10px; color:#444; line-height:1.4;">Some sites block automated tools, so Blocked and Failed to Load counts may be inflated. Focus on fixing Broken links first, and manually verify any Blocked or Failed ones that look suspicious.</div>
            </div>
          </div>
          ${renderLinkGroup("Broken Links (4xx)", broken, "Broken")}
          ${renderLinkGroup("Server Errors (5xx)", serverError, "Server Error")}
          ${renderLinkGroup("Blocked", blocked, "Blocked")}
          ${renderLinkGroup("Failed", failed, "Failed")}
        `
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
        <h2 class="section-title">Content Checker</h2>
        <div class="empty-state">No content data available.</div>
      </div>
    `;
  }

  const { totalIssues, hasPlaceholder, summary, issues, pagesChecked } = contentReport;
  const high = issues.filter((i) => i.severity === "high").length;
  const medium = issues.filter((i) => i.severity === "medium").length;
  const low = issues.filter((i) => i.severity === "low").length;

  // Group issues by pageUrl for display
  const pageMap = new Map<string, typeof issues>();
  for (const issue of issues) {
    const key = issue.pageUrl ?? "";
    if (!pageMap.has(key)) pageMap.set(key, []);
    pageMap.get(key)!.push(issue);
  }
  const groups = [...pageMap.entries()].sort(
    ([a], [b]) => a.length - b.length || a.localeCompare(b),
  );

  return `
    <div class="section">
      <h2 class="section-title">Content Checker</h2>

      ${
        summary
          ? `
        <div class="callout" style="margin-bottom:14px;">
          <div class="callout-label">Summary</div>
          <div class="callout-text">${escapeHtml(summary)}</div>
        </div>
      `
          : ""
      }

      ${
        hasPlaceholder
          ? `
        <div class="callout callout-warning" style="margin-bottom:14px;">
          <div class="callout-label">Warning</div>
          <div class="callout-text">Placeholder content (e.g. Lorem Ipsum) was detected on this site. Replace it with real content before launch.</div>
        </div>
      `
          : ""
      }

      <div class="stats-grid stats-grid-4">
        <div class="stat-card">
          <div class="stat-value">${totalIssues}</div>
          <div class="stat-label">Total Issues</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${high}</div>
          <div class="stat-label">High Severity</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${medium}</div>
          <div class="stat-label">Medium Severity</div>
        </div>
        <div class="stat-card">
          <div class="stat-value">${low}</div>
          <div class="stat-label">Low Severity</div>
        </div>
      </div>

      ${
        pagesChecked !== undefined
          ? `
        <div style="font-size:11px;color:#6b7280;margin-bottom:12px;">Checked ${pagesChecked} page${pagesChecked !== 1 ? "s" : ""}</div>
      `
          : ""
      }

      ${
        issues.length > 0
          ? `
          <div class="issue-list">
            ${groups
              .map(
                ([pageUrl, pageIssues]) => `
              ${
                pageUrl
                  ? `
                <div style="margin-top:12px;margin-bottom:6px;font-size:11px;color:#6b7280;">
                  Page: <a href="${escapeHtml(pageUrl)}" style="color:#2563eb;word-break:break-all;">${escapeHtml(pageUrl)}</a>
                  (${pageIssues.length} issue${pageIssues.length !== 1 ? "s" : ""})
                </div>
              `
                  : ""
              }
              ${pageIssues
                .map(
                  (issue) => `
                <div class="issue-item">
                  <div class="issue-header">
                    <span class="label label-${issue.severity}">${escapeHtml(issue.severity)} severity</span>
                    <span class="label">${escapeHtml(CONTENT_TYPE_LABEL[issue.type] ?? issue.type)}</span>
                  </div>
                  ${issue.message ? `<div class="issue-title">${escapeHtml(issue.message)}</div>` : ""}
                  ${issue.context ? `<div class="issue-body">"${escapeHtml(issue.context)}"</div>` : ""}
                  ${issue.suggestion ? `<div class="issue-suggestion">Suggestion: ${escapeHtml(issue.suggestion)}</div>` : ""}
                  ${issue.location ? `<div class="url-mono">Location: ${escapeHtml(issue.location)}</div>` : ""}
                  ${issue.pageUrl ? `<div class="url-mono-found"><a href="${escapeHtml(issue.pageUrl)}" style="color:#2563eb;">View page →</a></div>` : ""}
                </div>
              `,
                )
                .join("")}
            `,
              )
              .join("")}
          </div>
        `
          : `<div class="empty-state"><span class="status-ok">No content issues found.</span></div>`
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
        <h2 class="section-title">UI/UX Advice</h2>
        <div class="empty-state">No UI/UX recommendations available.</div>
      </div>
    `;
  }

  const simpleItems = uiAdviceReport.improvements ?? uiAdviceReport.quickWins ?? [];
  const displaySummary = uiAdviceReport.executiveSummary ?? uiAdviceReport.summary;

  return `
    <div class="section">
      <h2 class="section-title">UI/UX Advice</h2>

      ${
        displaySummary
          ? `
        <div class="callout" style="margin-bottom:14px;">
          <div class="callout-label">Overview</div>
          <div class="callout-text">${escapeHtml(displaySummary)}</div>
        </div>
      `
          : ""
      }

      ${
        uiAdviceReport.advice && uiAdviceReport.advice.length > 0
          ? `
        <div class="quick-wins">
          <div class="quick-wins-label">Recommendations</div>
          <ol>
            ${uiAdviceReport.advice.map((item) => `<li><strong>[${item.severity}] ${escapeHtml(item.issue)}</strong><br/><span style="font-size:0.9em;opacity:0.85;">${escapeHtml(item.recommendation)}</span></li>`).join("")}
          </ol>
        </div>
        ${
          simpleItems.length > 0
            ? `
        <div class="quick-wins" style="margin-top:12px;">
          <div class="quick-wins-label">Quick Wins</div>
          <ol>
            ${simpleItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
          </ol>
        </div>
        `
            : ""
        }
      `
          : simpleItems.length > 0
            ? `
        <div class="quick-wins">
          <div class="quick-wins-label">Improvement Opportunities</div>
          <ol>
            ${simpleItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
          </ol>
        </div>
      `
            : `<div class="empty-state"><span class="status-ok">No UI/UX improvements identified.</span></div>`
      }
    </div>
  `;
}

/**
 * Generate Wawai Partners offer section at end of report
 */
function generateWawaiOfferSection(): string {
  return `
    <div class="section" style="background:#f0f7ff; border:1px solid #bfdbfe; border-radius:6px; padding:18px 20px;">
      <h2 style="font-size:13px; font-weight:700; color:#1e40af; margin-bottom:10px; letter-spacing:-0.1px;">Ready to Fix These Issues? Wawai Partners Can Help.</h2>
      <p style="font-size:11px; color:#1e3a8a; line-height:1.6; margin-bottom:10px;">
        This report has identified areas where your website can be improved from broken links and content errors to user experience gaps that may be costing you visitors and enquiries. Addressing these issues quickly can make a real difference to how your site performs and how potential customers perceive your business.
      </p>
      <p style="font-size:11px; color:#1e3a8a; line-height:1.6; margin-bottom:10px;">
        Wawai Partners is a digital agency specialising in website optimisation, UX improvement, and content quality for businesses. Our team can review your full site, prioritise the fixes that matter most, and implement improvements in a structured, efficient way so you're not left guessing what to tackle first or spending time on issues that won't move the needle.
      </p>
      <p style="font-size:11px; color:#1e3a8a; line-height:1.6; margin-bottom:14px;">
        Whether you need a quick clean-up or a more comprehensive website overhaul, we offer flexible engagements tailored to your goals and budget. Our work is practical, jargon-free, and focused on outcomes that matter to your business.
      </p>
      <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
        <a href="https://wawaipartners.com" style="display:inline-block; background:#1d4ed8; color:#fff; font-size:11px; font-weight:700; text-decoration:none; padding:8px 16px; border-radius:4px; letter-spacing:0.2px;">Contact Wawai Partners →</a>
        <span style="font-size:10px; color:#3b82f6;">wawaipartners.com</span>
      </div>
    </div>
  `;
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text: string): string {
  if (!text) return "";
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}
