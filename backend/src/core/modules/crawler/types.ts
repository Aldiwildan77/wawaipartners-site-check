export type CheckType = "page_counter" | "link_checker" | "content_checker" | "ui_advice";

export interface CrawlOptions {
  maxPages: number;
  maxDepth: number;
  timeoutMs: number;
  checks?: CheckType[];
  /** Called after each page is crawled with current counts */
  onProgress?: (pagesVisited: number, maxPages: number) => void;
  /** Optional external whitelist checker if returns true, skip HTTP check and count link as OK (status 200) */
  isURLWhitelisted?: (url: string) => Promise<boolean>;
}

export interface CrawledPage {
  url: string;
  html: string;
  links: string[];
}

export interface ContentIssue {
  type: "spelling" | "grammar" | "placeholder";
  severity: "low" | "medium" | "high";
  message: string;
  context?: string;
  suggestion?: string;
  location?: string;
  /** URL of the page where this issue was found */
  pageUrl?: string;
}

export interface ContentCheckReport {
  url: string;
  issues: ContentIssue[];
  totalIssues: number;
  hasPlaceholder: boolean;
  summary: string;
  /** Number of pages that were content-checked */
  pagesChecked?: number;
}

export interface UIAdviceAdviceItem {
  device: string;
  category: string;
  severity: string;
  issue: string;
  detail: string;
  recommendation: string;
  codeExample?: string;
}

export interface UIAdviceReport {
  url: string;
  summary: string;
  // Old format
  improvements?: string[];
  // New format
  advice?: UIAdviceAdviceItem[];
  quickWins?: string[];
  executiveSummary?: string;
  totalAdvice?: number;
  desktopIssues?: number;
  mobileIssues?: number;
  tabletIssues?: number;
}

export interface AICheckMetrics {
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AIMetrics {
  contentChecker?: AICheckMetrics;
  uiAdvice?: AICheckMetrics;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
}

/**
 * Result of a website crawl operation
 */
export interface CrawlResult {
  pages: CrawledPage[];
  visited: number;
  pageCount: number;
  pageUrls: string[];
  subdomainPageCount: number;
  subdomainPageUrls: string[];
  emails: string[];
  sitemapUrlsFound?: number; // Number of URLs discovered from sitemap.xml
  sitemapOnlyPages?: string[]; // URLs found in sitemap but not crawled
  contentReport: ContentCheckReport | null;
  uiAdviceReport: UIAdviceReport | null;
  linkReport: LinkReport;
  /** Set when the start URL could not be fetched (blocked, unreachable, etc.) */
  crawlError?: string;
  /** True when the site actively blocked the crawler (4xx rate-limit/firewall response) */
  isBlocked?: boolean;
  /** AI token usage metrics for checks that used LLM */
  aiMetrics?: AIMetrics;
}

export interface LinkReport {
  total: number;
  ok: number;
  broken: Array<{ url: string; httpCode: number; httpCodeText?: string; foundOn?: string }>;
  serverError: Array<{ url: string; httpCode: number; httpCodeText?: string; foundOn?: string }>;
  blocked: Array<{ url: string; httpCode: number; httpCodeText?: string; foundOn?: string }>;
  failed: Array<{ url: string; httpCode: number; httpCodeText?: string; foundOn?: string }>;
}
