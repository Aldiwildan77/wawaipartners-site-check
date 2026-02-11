// In development, use Vite proxy by omitting the base URL
// In production, use VITE_API_URL environment variable
const API_BASE =
  import.meta.env.PROD && import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL
    : '';

export interface ScanRequest {
  url: string;
  checks: string[];
}

export interface ScanResponse {
  scan_id: string;
}

export interface StatusResponse {
  status: 'running' | 'completed' | 'failed';
  progress: number;
}

export interface ResultsRequest {
  email: string;
}

export interface ContentCheckerIssue {
  page: string;
  text: string;
  type: string;
  suggestion?: string;
}

export interface UIAdvice {
  page: string;
  viewport: string;
  issues: string[];
}

export interface LinkCheckerIssue {
  page: string;
  link: string;
  status: number;
  type: string;
}

export interface ScanResult {
  scan_id: string;
  url: string;
  status: string;
  timestamp: string;
  page_counter?: {
    total: number;
    pages: string[];
    subdomain_count?: number;
    subdomain_pages?: string[];
  };
  emails?: string[];
  link_checker?: {
    total?: number;
    ok?: number;
    issues: Array<LinkCheckerIssue & {
      status_text?: string;
      type?: 'broken' | 'server_error' | 'blocked' | 'failed';
    }>;
  };
  content_checker?: {
    summary: string;
    total_issues?: number;
    has_placeholder?: boolean;
    issues: Array<ContentCheckerIssue & {
      severity?: string;
      message?: string;
    }>;
  };
  ui_advice?: {
    summary: string;
    total_advice?: number;
    desktop_issues?: number;
    mobile_issues?: number;
    tablet_issues?: number;
    advice: Array<UIAdvice & {
      device?: string;
      category?: string;
      severity?: string;
      issue?: string;
      recommendation?: string;
    }>;
  };
}

export interface ResultsResponse {
  results: ScanResult;
}

// Temporary storage for scan results (since backend returns immediately)
interface CachedScan {
  url: string;
  result: Record<string, unknown>;
}

const scanCache = new Map<string, CachedScan>();

export async function startScan(request: ScanRequest): Promise<ScanResponse> {
  const response = await fetch(`${API_BASE}/api/scan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url: request.url, checks: request.checks }),
  });

  if (!response.ok) {
    throw new Error(`Failed to start scan: ${response.statusText}`);
  }

  const data = await response.json();

  // Store the complete result for later retrieval
  if (data.result) {
    scanCache.set(data.scanId, {
      url: request.url,
      result: data.result,
    });
  }

  return {
    scan_id: data.scanId,
  };
}

export async function getScanStatus(scanId: string): Promise<StatusResponse> {
  // Since backend returns results immediately, always return completed
  const cached = scanCache.get(scanId);
  if (cached) {
    return {
      status: 'completed',
      progress: 1,
    };
  }

  return {
    status: 'failed',
    progress: 0,
  };
}

export async function getResults(
  scanId: string,
  email: string,
): Promise<ResultsResponse> {
  // Email is collected for future email delivery feature
  console.log(`Results requested for ${email}`);

  const cached = scanCache.get(scanId);

  if (!cached) {
    throw new Error('Scan results not found');
  }

  // Transform backend result to frontend format
  const result = cached.result as Record<string, unknown>;

  const linkReport = result.linkReport as {
    total?: number;
    ok?: number;
    broken?: Array<{ url: string; httpCode?: number; httpCodeText?: string }>;
    serverError?: Array<{ url: string; httpCode?: number; httpCodeText?: string }>;
    blocked?: Array<{ url: string; httpCode?: number; httpCodeText?: string }>;
    failed?: Array<{ url: string; httpCode?: number; httpCodeText?: string }>;
  };

  const contentReport = result.contentReport as {
    url?: string;
    issues?: Array<{ type: string; severity: string; message: string; context?: string }>;
    totalIssues?: number;
    hasPlaceholder?: boolean;
    summary?: string;
  } | null;

  const uiAdviceReport = result.uiAdviceReport as {
    url?: string;
    advice?: Array<{
      device: string;
      category: string;
      severity: string;
      issue: string;
      recommendation: string;
    }>;
    totalAdvice?: number;
    desktopIssues?: number;
    mobileIssues?: number;
    tabletIssues?: number;
    summary?: string;
  } | null;

  return {
    results: {
      scan_id: scanId,
      url: cached.url,
      status: 'completed',
      timestamp: new Date().toISOString(),
      page_counter: {
        total: (result.pageCount as number) || 0,
        pages: (result.pageUrls as string[]) || [],
        subdomain_count: (result.subdomainPageCount as number) || 0,
        subdomain_pages: (result.subdomainPageUrls as string[]) || [],
      },
      emails: (result.emails as string[]) || [],
      link_checker: {
        total: linkReport?.total || 0,
        ok: linkReport?.ok || 0,
        issues: [
          ...(linkReport?.broken || []).map((item) => ({
            page: '',
            link: item.url,
            status: item.httpCode || 0,
            status_text: item.httpCodeText || 'Broken',
            type: 'broken' as const,
          })),
          ...(linkReport?.serverError || []).map((item) => ({
            page: '',
            link: item.url,
            status: item.httpCode || 0,
            status_text: item.httpCodeText || 'Server Error',
            type: 'server_error' as const,
          })),
          ...(linkReport?.blocked || []).map((item) => ({
            page: '',
            link: item.url,
            status: item.httpCode || 0,
            status_text: item.httpCodeText || 'Blocked',
            type: 'blocked' as const,
          })),
          ...(linkReport?.failed || []).map((item) => ({
            page: '',
            link: item.url,
            status: item.httpCode || 0,
            status_text: item.httpCodeText || 'Failed',
            type: 'failed' as const,
          })),
        ],
      },
      content_checker: contentReport
        ? {
            summary: contentReport.summary || 'No summary available',
            total_issues: contentReport.totalIssues || 0,
            has_placeholder: contentReport.hasPlaceholder || false,
            issues: (contentReport.issues || []).map((issue) => ({
              page: '',
              text: issue.context || '',
              type: issue.type,
              severity: issue.severity,
              message: issue.message,
              suggestion: issue.message,
            })),
          }
        : undefined,
      ui_advice: uiAdviceReport
        ? {
            summary: uiAdviceReport.summary || 'No summary available',
            total_advice: uiAdviceReport.totalAdvice || 0,
            desktop_issues: uiAdviceReport.desktopIssues || 0,
            mobile_issues: uiAdviceReport.mobileIssues || 0,
            tablet_issues: uiAdviceReport.tabletIssues || 0,
            advice: (uiAdviceReport.advice || []).map((item) => ({
              page: '',
              viewport: item.device,
              device: item.device,
              category: item.category,
              severity: item.severity,
              issue: item.issue,
              recommendation: item.recommendation,
              issues: [item.issue],
            })),
          }
        : undefined,
    },
  };
}
