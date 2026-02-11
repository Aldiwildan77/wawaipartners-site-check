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
  pageCount: number;
  pageUrls: string[];
  subdomainPageCount: number;
  subdomainPageUrls: string[];
  emails: string[];
  linkReport: LinkReport;
}

export interface LinkReport {
  total: number;
  ok: number;
  broken: Array<{ url: string; httpCode: number; httpCodeText?: string }>;
  serverError: Array<{ url: string; httpCode: number; httpCodeText?: string }>;
  blocked: Array<{ url: string; httpCode: number; httpCodeText?: string }>;
  failed: Array<{ url: string; httpCode: number; httpCodeText?: string }>;
}
