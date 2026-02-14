import { GenerateScanResultEmailData } from "../entities/scan.js";

export function generateScanResultEmail(data: GenerateScanResultEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  const { url, checks, results: result, serial, completedAt } = data;

  const subject = `Website QA Results for ${url}`;

  const text = `
Website QA Scan Results
=======================

URL: ${url}
Scan ID: ${serial}
Completed: ${completedAt}
Checks Performed: ${checks.join(", ")}

Results:
${JSON.stringify(result, null, 2)}

---
Powered by Wawai Partners
https://sitecheck.wawaipartners.com
  `.trim();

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
      background-color: #f9fafb;
    }
    .container {
      background-color: #ffffff;
      border-radius: 8px;
      padding: 32px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
    h1 {
      color: #2563eb;
      font-size: 24px;
      margin-bottom: 24px;
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 12px;
    }
    .meta {
      background-color: #f9fafb;
      padding: 16px;
      border-radius: 6px;
      margin-bottom: 24px;
    }
    .meta-item {
      margin-bottom: 8px;
    }
    .meta-label {
      font-weight: 600;
      color: #6b7280;
      display: inline-block;
      width: 120px;
    }
    .meta-value {
      color: #111827;
    }
    .checks {
      margin-bottom: 24px;
    }
    .check-badge {
      display: inline-block;
      background-color: #eff6ff;
      color: #2563eb;
      padding: 4px 12px;
      border-radius: 4px;
      margin-right: 8px;
      margin-bottom: 8px;
      font-size: 14px;
    }
    .results {
      background-color: #f9fafb;
      padding: 16px;
      border-radius: 6px;
      overflow-x: auto;
    }
    pre {
      margin: 0;
      white-space: pre-wrap;
      word-wrap: break-word;
      font-size: 14px;
      color: #374151;
    }
    .footer {
      margin-top: 32px;
      padding-top: 16px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      color: #6b7280;
      font-size: 14px;
    }
    .footer a {
      color: #2563eb;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>Website QA Scan Results</h1>

    <div class="meta">
      <div class="meta-item">
        <span class="meta-label">URL:</span>
        <span class="meta-value">${url}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">Scan ID:</span>
        <span class="meta-value">${serial}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">Completed:</span>
        <span class="meta-value">${completedAt}</span>
      </div>
    </div>

    <div class="checks">
      <strong>Checks Performed:</strong><br>
      ${checks.map((check) => `<span class="check-badge">${check}</span>`).join("")}
    </div>

    <div class="results">
      <strong>Results:</strong>
      <pre>${JSON.stringify(result, null, 2)}</pre>
    </div>

    <div class="footer">
      Powered by <a href="https://sitecheck.wawaipartners.com">Wawai Partners</a>
    </div>
  </div>
</body>
</html>
  `.trim();

  return { subject, html, text };
}
