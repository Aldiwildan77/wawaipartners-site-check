const API_BASE =
  import.meta.env.PROD && import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL
    : '';

// -- Types matching backend CrawlResult --

export interface LinkItem {
  url: string;
  httpCode: number;
  httpCodeText?: string;
  foundOn?: string;
}

export interface ContentIssue {
  type: string;
  severity: string;
  message: string;
  context?: string;
  suggestion?: string;
  location?: string;
  pageUrl?: string;
}

export interface CrawlResult {
  visited: number;
  pageCount: number;
  subdomainPageCount: number;
  pages?: Array<{ url: string }>;
  pageUrls?: string[];
  subdomainPageUrls?: string[];
  sitemapUrlsFound?: number;
  sitemapOnlyPages?: string[];
  emails?: string[];
  linkReport: {
    total: number;
    ok: number;
    broken: LinkItem[];
    serverError: LinkItem[];
    blocked: LinkItem[];
    failed: LinkItem[];
  };
  contentReport?: {
    totalIssues: number;
    hasPlaceholder: boolean;
    summary: string;
    issues: ContentIssue[];
    pagesChecked?: number;
  };
  uiAdviceReport?: {
    summary: string;
    // Old format
    improvements?: string[];
    // New format
    advice?: Array<{
      device: string;
      category: string;
      severity: string;
      issue: string;
      detail: string;
      recommendation: string;
      codeExample?: string;
    }>;
    quickWins?: string[];
    executiveSummary?: string;
    totalAdvice?: number;
    desktopIssues?: number;
    mobileIssues?: number;
    tabletIssues?: number;
    url?: string;
  };
  /** Error message when the start URL could not be fetched */
  crawlError?: string;
  /** True when the site actively blocked the crawler */
  isBlocked?: boolean;
  /** AI token usage metrics for checks that used LLM */
  aiMetrics?: {
    contentChecker?: { model: string; promptTokens: number; completionTokens: number; totalTokens: number };
    uiAdvice?: { model: string; promptTokens: number; completionTokens: number; totalTokens: number };
    totalPromptTokens: number;
    totalCompletionTokens: number;
    totalTokens: number;
  };
}

// -- API request/response types --

export interface ScanRequest {
  url: string;
  checks: string[];
  email?: string;
}

export interface ScanResponse {
  scanId: string;
  status: string;
}

export interface StatusResponse {
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress?: number;
  queueLength?: number;
}

export interface ScanMetaResponse {
  serial: string;
  url: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  checks: string[];
  completedAt: string;
  progress?: number;
  queueLength?: number;
  email?: string;
}

export interface ScanResultResponse {
  serial: string;
  url: string;
  email?: string;
  status: string;
  completedAt: string;
  checks: string[];
  result: CrawlResult | null;
}

// -- Custom errors --

export class EmailRequiredError extends Error {
  constructor() {
    super('Email not provided');
    this.name = 'EmailRequiredError';
  }
}

export class ScanNotFoundError extends Error {
  constructor() {
    super('Scan not found');
    this.name = 'ScanNotFoundError';
  }
}

// -- API functions --

export async function startScan(request: ScanRequest): Promise<ScanResponse> {
  const response = await fetch(`${API_BASE}/api/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: request.url,
      checks: request.checks,
      ...(request.email && { email: request.email }),
    }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 503) {
      throw new Error(data.message || 'Our scan queue is currently full. Please try again in a moment.');
    }
    throw new Error(data.message || `Failed to start scan: ${response.statusText}`);
  }

  return response.json();
}

export async function getScanMeta(scanId: string): Promise<ScanMetaResponse> {
  const response = await fetch(`${API_BASE}/api/scan/${scanId}/meta`);

  if (!response.ok) {
    if (response.status === 404) throw new ScanNotFoundError();
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Failed to get scan meta: ${response.statusText}`);
  }

  return response.json();
}

export async function getScanStatus(scanId: string): Promise<StatusResponse> {
  const response = await fetch(`${API_BASE}/api/scan/${scanId}/status`);

  if (!response.ok) {
    if (response.status === 404) throw new ScanNotFoundError();
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Failed to get status: ${response.statusText}`);
  }

  return response.json();
}

export async function getScanResult(scanId: string): Promise<ScanResultResponse> {
  const response = await fetch(`${API_BASE}/api/scan/${scanId}`);

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 400 && data.err_code === 'EMAIL_NOT_PROVIDED') {
      throw new EmailRequiredError();
    }
    throw new Error(data.message || `Failed to get results: ${response.statusText}`);
  }

  return response.json();
}

export function cancelScan(scanId: string): void {
  navigator.sendBeacon(
    `${API_BASE}/api/scan/${scanId}/cancel`,
    new Blob([JSON.stringify({})], { type: 'application/json' }),
  );
}

export async function submitEmail(scanId: string, email: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/scan/${scanId}/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Failed to submit email: ${response.statusText}`);
  }
}
