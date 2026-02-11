export interface CrawlOptions {
  maxPages: number;
  maxDepth: number;
  timeoutMs: number;
}

export interface CrawledPage {
  url: string;
  html: string;
  links: string[];
}

export interface CrawlResult {
  pages: CrawledPage[];
  visited: number;
  linkReport: LinkReport;
}

export interface LinkReport {
  total: number;
  ok: number;
  broken: Array<{ url: string; status: number }>;
  serverError: Array<{ url: string; status: number }>;
  blocked: Array<{ url: string; status: number }>;
  failed: Array<{ url: string; status: number }>;
}
