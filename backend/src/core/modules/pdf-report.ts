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

  const content = buildReportContent(url, scanId, completedAt, checks, result);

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
  const totalLinkIssues =
    (result.linkReport?.broken.length || 0) +
    (result.linkReport?.serverError.length || 0) +
    (result.linkReport?.blocked.length || 0) +
    (result.linkReport?.failed.length || 0);

  const summaryCards = buildSummaryCards(result, totalLinkIssues);
  const checksSections = buildChecksSections(result, totalLinkIssues);

  const html = TemplateBuilder.create()
    .setBaseHtml(
      `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 10pt;
      line-height: 1.5;
      color: #111827;
      background: #ffffff;
    }

    .container { padding: 20px; }

    /* ── Header ── */
    .header {
      text-align: center;
      border-bottom: 3px solid #2563eb;
      padding-bottom: 20px;
      margin-bottom: 24px;
    }
    .header h1 { color: #2563eb; font-size: 26pt; margin-bottom: 6px; }
    .header .subtitle { color: #6b7280; font-size: 11pt; }

    /* ── Meta box ── */
    .meta-box {
      background: #f9fafb;
      border-left: 4px solid #2563eb;
      padding: 12px 16px;
      margin-bottom: 20px;
      border-radius: 0 6px 6px 0;
    }
    .meta-item { margin-bottom: 5px; font-size: 9.5pt; }
    .meta-label { font-weight: 600; color: #6b7280; display: inline-block; min-width: 120px; }
    .meta-value { color: #111827; }

    /* ── Checks performed ── */
    .checks-row { margin-bottom: 20px; }
    .check-badge {
      display: inline-block;
      background: #eff6ff;
      color: #2563eb;
      padding: 3px 9px;
      border-radius: 4px;
      margin-right: 5px;
      font-size: 8.5pt;
      font-weight: 600;
    }

    /* ── Stat card grid ── */
    .stat-grid {
      display: grid;
      gap: 10px;
      margin-bottom: 20px;
    }
    .stat-grid-5 { grid-template-columns: repeat(5, 1fr); }
    .stat-grid-3 { grid-template-columns: repeat(3, 1fr); }
    .stat-grid-2 { grid-template-columns: repeat(2, 1fr); }

    .stat-card {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .stat-label {
      font-size: 8.5pt;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 4px;
    }
    .stat-value {
      font-size: 18pt;
      font-weight: 700;
      line-height: 1.1;
    }
    .stat-blue   { color: #2563eb; }
    .stat-green  { color: #22c55e; }
    .stat-red    { color: #ef4444; }
    .stat-yellow { color: #f59e0b; }
    .stat-dark   { color: #111827; }

    /* ── Section wrapper ── */
    .section { margin-bottom: 28px; page-break-inside: avoid; }

    /* ── Section heading row (icon + title) ── */
    .section-head {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
      padding-bottom: 10px;
      border-bottom: 2px solid #e5e7eb;
    }
    .icon-badge {
      width: 40px;
      height: 40px;
      background: #eff6ff;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18pt;
      flex-shrink: 0;
    }
    .section-title { font-size: 15pt; font-weight: 700; color: #111827; }
    .section-sub   { font-size: 9pt; color: #6b7280; margin-top: 2px; }

    /* ── Page list card ── */
    .page-card {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 6px;
      font-family: 'Courier New', Courier, monospace;
      font-size: 8.5pt;
      color: #2563eb;
      word-break: break-all;
    }

    /* ── Success message ── */
    .success-msg {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 6px;
      padding: 10px 14px;
      color: #166534;
      font-weight: 500;
      font-size: 9.5pt;
    }

    /* ── Link issue card ── */
    .link-card {
      border-left: 3px solid #e5e7eb;
      background: #f9fafb;
      border-radius: 0 6px 6px 0;
      padding: 10px 12px;
      margin-bottom: 8px;
      page-break-inside: avoid;
    }
    .link-card.broken       { border-left-color: #ef4444; }
    .link-card.server_error { border-left-color: #f97316; }
    .link-card.blocked      { border-left-color: #eab308; }
    .link-card.failed       { border-left-color: #6b7280; }

    .link-url {
      font-family: 'Courier New', Courier, monospace;
      font-size: 8.5pt;
      color: #2563eb;
      word-break: break-all;
      margin-bottom: 4px;
    }
    .link-meta { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 3px; }
    .link-founda {
      font-size: 8pt;
      color: #6b7280;
      font-family: 'Courier New', Courier, monospace;
      word-break: break-all;
    }

    /* ── Type badges ── */
    .type-badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 8pt;
      font-weight: 600;
    }
    /* Link type badge colors */
    .tb-broken       { background: #fee2e2; color: #dc2626; }
    .tb-server_error { background: #ffedd5; color: #ea580c; }
    .tb-blocked      { background: #fef9c3; color: #a16207; }
    .tb-failed       { background: #f3f4f6; color: #4b5563; }
    /* Content type badge colors */
    .tb-spelling     { background: #fee2e2; color: #dc2626; }
    .tb-grammar      { background: #ffedd5; color: #ea580c; }
    .tb-placeholder  { background: #f3e8ff; color: #9333ea; }
    .tb-quality      { background: #e0f2fe; color: #0284c7; }
    /* Severity badge colors */
    .sb-high         { background: #fee2e2; color: #dc2626; }
    .sb-medium       { background: #fef9c3; color: #a16207; }
    .sb-low          { background: #dbeafe; color: #1d4ed8; }

    /* ── HTTP code chip ── */
    .http-chip {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 3px;
      font-size: 8pt;
      font-weight: 700;
      font-family: 'Courier New', Courier, monospace;
    }
    .hc-broken       { background: #fecaca; color: #991b1b; }
    .hc-server_error { background: #fed7aa; color: #9a3412; }
    .hc-blocked      { background: #fef08a; color: #854d0e; }
    .hc-failed       { background: #e5e7eb; color: #374151; }

    /* ── Content issue card ── */
    .content-card {
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 8px;
      page-break-inside: avoid;
    }
    .content-card.high   { background: #fef2f2; border: 1px solid #fca5a5; }
    .content-card.medium { background: #fefce8; border: 1px solid #fde68a; }
    .content-card.low    { background: #eff6ff; border: 1px solid #bfdbfe; }

    .content-card-head { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; flex-wrap: wrap; }
    .content-msg   { font-size: 9.5pt; font-weight: 600; color: #111827; margin-bottom: 4px; }
    .content-ctx   { font-size: 8.5pt; color: #6b7280; font-style: italic; margin-bottom: 3px; }
    .content-sug   { font-size: 8.5pt; color: #166534; margin-bottom: 3px; }
    .content-loc   {
      font-size: 8pt;
      color: #6b7280;
      font-family: 'Courier New', Courier, monospace;
    }

    /* ── Placeholder warning box ── */
    .warn-box {
      background: #fefce8;
      border-left: 3px solid #f59e0b;
      padding: 10px 12px;
      border-radius: 0 6px 6px 0;
      margin-bottom: 12px;
      font-size: 9pt;
      color: #78350f;
    }

    /* ── Executive summary box ── */
    .exec-box {
      background: #eff6ff;
      border-left: 3px solid #2563eb;
      padding: 12px 14px;
      border-radius: 0 6px 6px 0;
      margin-bottom: 14px;
      font-size: 9.5pt;
      color: #1e3a8a;
      line-height: 1.6;
    }

    /* ── Quick wins box ── */
    .qw-box {
      background: #f0fdf4;
      border-left: 3px solid #22c55e;
      padding: 12px 14px;
      border-radius: 0 6px 6px 0;
      margin-bottom: 14px;
    }
    .qw-title { font-size: 9.5pt; font-weight: 700; color: #166534; margin-bottom: 6px; }
    .qw-item  { font-size: 9pt; color: #14532d; margin-bottom: 4px; padding-left: 4px; }

    /* ── UI advice card ── */
    .advice-card {
      border-left: 3px solid #e5e7eb;
      background: #f9fafb;
      border-radius: 0 6px 6px 0;
      padding: 10px 14px;
      margin-bottom: 10px;
      page-break-inside: avoid;
    }
    .advice-card.high   { border-left-color: #ef4444; }
    .advice-card.medium { border-left-color: #f59e0b; }
    .advice-card.low    { border-left-color: #3b82f6; }

    .advice-card-head { display: flex; gap: 6px; align-items: center; margin-bottom: 6px; flex-wrap: wrap; }
    .advice-issue  { font-size: 9.5pt; font-weight: 700; color: #111827; margin-bottom: 4px; }
    .advice-detail { font-size: 9pt; color: #6b7280; margin-bottom: 6px; }
    .advice-rec    { font-size: 9pt; color: #111827; margin-bottom: 6px; }

    /* ── Code example block ── */
    .code-block {
      background: #1a1a1a;
      color: #4ade80;
      font-family: 'Courier New', Courier, monospace;
      font-size: 8pt;
      padding: 8px 12px;
      border-radius: 6px;
      white-space: pre-wrap;
      word-break: break-all;
      margin-top: 4px;
    }

    /* ── Stat pill row ── */
    .pill-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; align-items: center; }
    .pill {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 8.5pt;
      font-weight: 600;
    }
    .pill-blue   { background: #dbeafe; color: #1d4ed8; }
    .pill-red    { background: #fee2e2; color: #dc2626; }
    .pill-yellow { background: #fef9c3; color: #a16207; }
    .pill-gray   { background: #f3f4f6; color: #4b5563; }

    /* ── Footer ── */
    .footer {
      margin-top: 36px;
      padding-top: 14px;
      border-top: 2px solid #e5e7eb;
      text-align: center;
      color: #6b7280;
      font-size: 8.5pt;
    }
    .footer strong { color: #111827; }

    /* ── Section divider label ── */
    .sub-label {
      font-size: 9pt;
      font-weight: 600;
      color: #374151;
      margin: 12px 0 8px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
  </style>
</head>
<body>
  <div class="container">

    <!-- Header -->
    <div class="header">
      <h1>Website QA Report</h1>
      <p class="subtitle">Comprehensive Quality Assessment by Wawai Partners</p>
    </div>

    <!-- Meta -->
    <div class="meta-box">
      <div class="meta-item">
        <span class="meta-label">Website URL:</span>
        <span class="meta-value">${url}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">Scan ID:</span>
        <a href="https://sitecheck.wawaipartners.com/result/${scanId}" target="_blank" class="meta-value">${scanId}</a>
      </div>
      <div class="meta-item">
        <span class="meta-label">Completed:</span>
        <span class="meta-value">${new Date(completedAt).toLocaleString()}</span>
      </div>
    </div>

    <!-- Checks performed -->
    <div class="checks-row">
      <span style="font-size:9pt; color:#6b7280; font-weight:600; margin-right:8px;">CHECKS PERFORMED:</span>
      ${checks.map((c) => `<span class="check-badge">${c.replace(/_/g, " ").toUpperCase()}</span>`).join("")}
    </div>

    <!-- Crawl error banner (if any) -->
    ${result.crawlError ? buildCrawlErrorBanner(result.crawlError, result.isBlocked) : ""}

    <!-- Summary stat cards -->
    ${summaryCards}

    <!-- Detailed sections -->
    ${checksSections}

    <!-- Wawai Partners offer -->
    <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:20px 22px;margin-top:32px;page-break-before:always;">
      <div style="font-size:13pt;font-weight:700;color:#1e40af;margin-bottom:10px;">Ready to Fix These Issues? Wawai Partners Can Help.</div>
      <p style="font-size:9.5pt;color:#1e3a8a;line-height:1.7;margin-bottom:10px;">
        This report has identified areas where your website can be improved from broken links and content errors to user experience gaps that may be costing you visitors and enquiries. Addressing these issues quickly can make a real difference to how your site performs and how potential customers perceive your business.
      </p>
      <p style="font-size:9.5pt;color:#1e3a8a;line-height:1.7;margin-bottom:10px;">
        Wawai Partners is a digital agency specialising in website optimisation, UX improvement, and content quality for businesses. Our team can review your full site, prioritise the fixes that matter most, and implement improvements in a structured, efficient way so you're not left guessing what to tackle first or spending time on issues that won't move the needle.
      </p>
      <p style="font-size:9.5pt;color:#1e3a8a;line-height:1.7;margin-bottom:16px;">
        Whether you need a quick clean-up or a more comprehensive website overhaul, we offer flexible engagements tailored to your goals and budget. Our work is practical, jargon-free, and focused on outcomes that matter to your business.
      </p>
      <a href="https://wawaipartners.com" style="display:inline-block;background:#1d4ed8;color:#ffffff;font-size:10pt;font-weight:700;text-decoration:none;padding:9px 18px;border-radius:5px;">Contact Wawai Partners →</a>
      <span style="font-size:9pt;color:#3b82f6;margin-left:16px;">wawaipartners.com</span>
    </div>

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

/** Five-card summary row */
function buildSummaryCards(result: CrawlResult, totalLinkIssues: number): string {
  const contentIssues = result.contentReport?.totalIssues || 0;
  const uiTips =
    result.uiAdviceReport?.improvements?.length ??
    result.uiAdviceReport?.advice?.length ??
    result.uiAdviceReport?.totalAdvice ??
    0;
  const linksOk = result.linkReport?.ok || 0;

  return `
    <div class="stat-grid stat-grid-5" style="margin-bottom:28px;">
      <div class="stat-card">
        <div class="stat-label">Pages Found</div>
        <div class="stat-value stat-blue">${result.pageCount || 0}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Links OK</div>
        <div class="stat-value stat-green">${linksOk}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Link Issues</div>
        <div class="stat-value ${totalLinkIssues > 0 ? "stat-red" : "stat-green"}">${totalLinkIssues}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Content Issues</div>
        <div class="stat-value ${contentIssues > 0 ? "stat-yellow" : "stat-green"}">${contentIssues}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">UI Tips</div>
        <div class="stat-value stat-blue">${uiTips}</div>
      </div>
    </div>
  `;
}

/**
 * Build checks sections for PDF
 */
function buildChecksSections(result: CrawlResult, totalLinkIssues: number): string {
  const sections: string[] = [];

  // ── Page Counter ──────────────────────────────────────────────────────
  if (result.pageUrls || result.pages) {
    const mainPageUrls = result.pageUrls || result.pages?.map((p) => p.url) || [];
    const subdomainUrls = result.subdomainPageUrls || [];
    const allPageUrls = [...mainPageUrls, ...subdomainUrls];
    const totalPages = allPageUrls.length;
    const sitemapCount = result.sitemapUrlsFound || 0;

    const statCards = [
      `<div class="stat-card"><div class="stat-label">Total Pages</div><div class="stat-value stat-blue">${totalPages}</div></div>`,
      sitemapCount > 0
        ? `<div class="stat-card"><div class="stat-label">Sitemap URLs</div><div class="stat-value stat-dark">${sitemapCount}</div></div>`
        : "",
    ]
      .filter(Boolean)
      .join("");

    const gridClass = sitemapCount > 0 ? "stat-grid-2" : "stat-grid-2";

    sections.push(`
      <div class="section" style="page-break-before:always;">
        <div class="section-head">
          <div class="icon-badge">PG</div>
          <div>
            <div class="section-title">Page Counter</div>
            <div class="section-sub">${totalPages} page${totalPages !== 1 ? "s" : ""} discovered</div>
          </div>
        </div>

        <div class="stat-grid ${gridClass}" style="margin-bottom:14px;">
          ${statCards}
        </div>

        ${
          allPageUrls.length > 0
            ? `
          <div class="sub-label">All Pages (${allPageUrls.length})</div>
          ${allPageUrls.map((u) => `<div class="page-card">${escapeHtml(u)}</div>`).join("")}
        `
            : ""
        }
      </div>
    `);
  }

  // ── Link Checker ──────────────────────────────────────────────────────
  if (result.linkReport) {
    const lr = result.linkReport;

    const renderLinkCards = (
      links: Array<{ url: string; httpCode: number; httpCodeText?: string; foundOn?: string }>,
      typeKey: string,
      typeLabel: string,
    ) => {
      if (links.length === 0) return "";
      return `
        <div class="sub-label">${typeLabel} (${links.length})</div>
        ${links
          .map(
            (lk) => `
          <div class="link-card ${typeKey}">
            <div class="link-url">${escapeHtml(lk.url)}</div>
            <div class="link-meta">
              <span class="http-chip hc-${typeKey}">${lk.httpCode}${lk.httpCodeText ? " " + lk.httpCodeText : ""}</span>
              <span class="type-badge tb-${typeKey}">${typeLabel}</span>
            </div>
            ${lk.foundOn ? `<div class="link-founda">Found on: ${escapeHtml(lk.foundOn)}</div>` : ""}
          </div>
        `,
          )
          .join("")}
      `;
    };

    sections.push(`
      <div class="section" style="page-break-before:always;">
        <div class="section-head">
          <div class="icon-badge">LK</div>
          <div>
            <div class="section-title">Link Checker</div>
            <div class="section-sub">${lr.total} link${lr.total !== 1 ? "s" : ""} checked</div>
          </div>
        </div>

        <div class="stat-grid stat-grid-3" style="margin-bottom:14px;">
          <div class="stat-card">
            <div class="stat-label">Total Links</div>
            <div class="stat-value stat-dark">${lr.total}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Working</div>
            <div class="stat-value stat-green">${lr.ok}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Issues</div>
            <div class="stat-value ${totalLinkIssues > 0 ? "stat-red" : "stat-green"}">${totalLinkIssues}</div>
          </div>
        </div>

        ${
          totalLinkIssues === 0
            ? `<div class="success-msg">All links are working correctly!</div>`
            : `
          <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:14px 16px;margin-bottom:16px;">
            <div style="font-size:9pt;font-weight:700;color:#111827;margin-bottom:10px;">What do these errors mean?</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
              <div style="display:flex;gap:8px;align-items:flex-start;">
                <span style="margin-top:3px;width:8px;height:8px;border-radius:50%;background:#ef4444;flex-shrink:0;display:inline-block;"></span>
                <div>
                  <div style="font-size:8.5pt;font-weight:700;color:#dc2626;margin-bottom:2px;">Broken Link</div>
                  <div style="font-size:8pt;color:#6b7280;line-height:1.5;">This link leads to a page that no longer exists. When a visitor clicks it, they will see a "Page Not Found" error. Update the link to the correct address or remove it entirely.</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;align-items:flex-start;">
                <span style="margin-top:3px;width:8px;height:8px;border-radius:50%;background:#f97316;flex-shrink:0;display:inline-block;"></span>
                <div>
                  <div style="font-size:8.5pt;font-weight:700;color:#ea580c;margin-bottom:2px;">Server Error</div>
                  <div style="font-size:8pt;color:#6b7280;line-height:1.5;">The linked website is having technical problems on their end. Visitors may see an error page. Usually temporary if it persists, consider replacing the link.</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;align-items:flex-start;">
                <span style="margin-top:3px;width:8px;height:8px;border-radius:50%;background:#eab308;flex-shrink:0;display:inline-block;"></span>
                <div>
                  <div style="font-size:8.5pt;font-weight:700;color:#a16207;margin-bottom:2px;">Blocked</div>
                  <div style="font-size:8pt;color:#6b7280;line-height:1.5;">The link works for real visitors, but the website blocked our automated checker. Common for Facebook, LinkedIn, Instagram, and banking sites. You can safely ignore these.</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;align-items:flex-start;">
                <span style="margin-top:3px;width:8px;height:8px;border-radius:50%;background:#6b7280;flex-shrink:0;display:inline-block;"></span>
                <div>
                  <div style="font-size:8.5pt;font-weight:700;color:#4b5563;margin-bottom:2px;">Failed to Load</div>
                  <div style="font-size:8pt;color:#6b7280;line-height:1.5;">Our checker could not reach this link at all it may be temporarily down, very slow, or the address is mistyped. Try clicking the link yourself to confirm.</div>
                </div>
              </div>
            </div>
            <div style="background:#fefce8;border:1px solid #fde68a;border-radius:6px;padding:10px 12px;">
              <div style="font-size:8.5pt;font-weight:700;color:#a16207;margin-bottom:4px;">Why the numbers might not be 100% accurate</div>
              <div style="font-size:8pt;color:#78350f;line-height:1.5;margin-bottom:6px;">Our checker works like an automated visitor browsing your site. Some websites especially large platforms like Instagram, Facebook, LinkedIn, Google, or e-commerce sites are designed to block automated tools. This means:</div>
              <div style="font-size:8pt;color:#78350f;line-height:1.5;">• Links that are perfectly fine for real visitors may still appear as <strong>Blocked</strong> or <strong>Failed</strong> in this report.</div>
              <div style="font-size:8pt;color:#78350f;line-height:1.5;">• The total "Issues" count may be slightly inflated. The actual number of real broken links is likely lower.</div>
              <div style="font-size:8pt;color:#78350f;line-height:1.5;">• We recommend manually clicking any <strong>Blocked</strong> or <strong>Failed</strong> links yourself to confirm whether they are truly broken before making changes.</div>
              <div style="font-size:8pt;color:#78350f;margin-top:6px;padding-top:6px;border-top:1px solid #fde68a;"><strong>Tip:</strong> Focus on fixing <strong style="color:#dc2626;">Broken</strong> links first these directly impact your visitors.</div>
            </div>
          </div>
          ${renderLinkCards(lr.broken, "broken", "Broken (404/410)")}
          ${renderLinkCards(lr.serverError, "server_error", "Server Error (5xx)")}
          ${renderLinkCards(lr.blocked, "blocked", "Blocked (401/403)")}
          ${renderLinkCards(lr.failed, "failed", "Connection Failed")}
        `
        }
      </div>
    `);
  }

  // ── Content Checker ───────────────────────────────────────────────────
  if (result.contentReport) {
    const cr = result.contentReport;
    const highCount = cr.issues.filter((i) => i.severity === "high").length;
    const medCount = cr.issues.filter((i) => i.severity === "medium").length;
    const lowCount = cr.issues.filter((i) => i.severity === "low").length;

    sections.push(`
      <div class="section" style="page-break-before:always;">
        <div class="section-head">
          <div class="icon-badge">CQ</div>
          <div>
            <div class="section-title">Content Quality</div>
            <div class="section-sub">${cr.summary}</div>
          </div>
        </div>

        ${
          cr.hasPlaceholder
            ? `
          <div class="warn-box">
            <strong>Warning: Placeholder content detected</strong> Lorem ipsum or similar filler text was found on one or more pages.
          </div>
        `
            : ""
        }

        <div class="pill-row">
          <span class="pill pill-blue">Total: ${cr.totalIssues}</span>
          ${highCount > 0 ? `<span class="pill pill-red">High: ${highCount}</span>` : ""}
          ${medCount > 0 ? `<span class="pill pill-yellow">Medium: ${medCount}</span>` : ""}
          ${lowCount > 0 ? `<span class="pill" style="background:#dbeafe;color:#1d4ed8;">Low: ${lowCount}</span>` : ""}
        </div>

        ${
          cr.issues.length === 0
            ? `<div class="success-msg">No content issues found!</div>`
            : cr.issues
                .map(
                  (issue) => `
          <div class="content-card ${issue.severity}">
            <div class="content-card-head">
              <span class="type-badge tb-${issue.type}">${capitalize(issue.type)}</span>
              <span class="type-badge sb-${issue.severity}">${capitalize(issue.severity)}</span>
            </div>
            <div class="content-msg">${escapeHtml(issue.message)}</div>
            ${issue.context ? `<div class="content-ctx">"${escapeHtml(issue.context)}"</div>` : ""}
            ${issue.suggestion ? `<div class="content-sug">Suggestion: ${escapeHtml(issue.suggestion)}</div>` : ""}
            ${issue.location ? `<div class="content-loc">${escapeHtml(issue.location)}</div>` : ""}
            ${issue.pageUrl ? `<div class="content-loc" style="margin-top:4px;"><a href="${escapeHtml(issue.pageUrl)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(issue.pageUrl)}</a></div>` : ""}
          </div>
        `,
                )
                .join("")
        }
      </div>
    `);
  }

  // ── UI Advice ─────────────────────────────────────────────────────────
  if (result.uiAdviceReport) {
    const ur = result.uiAdviceReport;
    const urItems = ur.improvements ?? ur.quickWins ?? [];
    const urCount = urItems.length || ur.advice?.length || ur.totalAdvice || 0;
    const urSummary = ur.executiveSummary ?? ur.summary;

    sections.push(`
      <div class="section" style="page-break-before:always;">
        <div class="section-head">
          <div class="icon-badge">UI</div>
          <div>
            <div class="section-title">UI/UX Recommendations</div>
            <div class="section-sub">${urCount} improvement${urCount !== 1 ? "s" : ""} identified</div>
          </div>
        </div>

        ${urSummary ? `<div class="exec-box">${escapeHtml(urSummary)}</div>` : ""}

        ${
          ur.advice && ur.advice.length > 0
            ? `
          <div class="qw-box">
            <div class="qw-title">Recommendations</div>
            ${ur.advice.map((item, i) => `<div class="qw-item"><strong>${i + 1}. [${item.severity}] ${escapeHtml(item.issue)}</strong><div style="font-size:8pt;margin-top:2px;opacity:0.8;">${escapeHtml(item.recommendation)}</div></div>`).join("")}
          </div>
        `
            : urItems.length > 0
              ? `
          <div class="qw-box">
            <div class="qw-title">Improvement Opportunities</div>
            ${urItems.map((item, i) => `<div class="qw-item">${i + 1}. ${escapeHtml(item)}</div>`).join("")}
          </div>
        `
              : `<div class="success-msg">No UI/UX improvements identified.</div>`
        }
        ${
          ur.advice && ur.advice.length > 0 && urItems.length > 0
            ? `
          <div class="qw-box" style="margin-top:12px;">
            <div class="qw-title">Quick Wins</div>
            ${urItems.map((item, i) => `<div class="qw-item">${i + 1}. ${escapeHtml(item)}</div>`).join("")}
          </div>
        `
            : ""
        }
      </div>
    `);
  }

  return sections.join("\n");
}

/** Banner shown when the start URL could not be crawled */
function buildCrawlErrorBanner(crawlError: string, isBlocked?: boolean): string {
  const bg = isBlocked ? "#fefce8" : "#fef2f2";
  const border = isBlocked ? "#f59e0b" : "#ef4444";
  const color = isBlocked ? "#78350f" : "#991b1b";
  const title = isBlocked ? "This site blocked our crawler" : "Could not fully crawl this site";
  const detail = isBlocked
    ? "The website actively rejected requests (likely Cloudflare / WAF bot protection). Results below may be incomplete."
    : `Crawl error: ${escapeHtml(crawlError)}`;

  return `
    <div style="background:${bg};border-left:4px solid ${border};padding:12px 16px;border-radius:0 8px 8px 0;margin-bottom:20px;color:${color};">
      <strong style="font-size:10pt;">${title}</strong>
      <p style="font-size:9pt;margin-top:4px;">${detail}</p>
    </div>
  `;
}

/** HTML-escape a string for safe embedding */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Capitalize first letter */
function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
