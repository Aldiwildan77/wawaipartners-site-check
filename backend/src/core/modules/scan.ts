import { MailerService } from "../../infrastructure/mailer/index.js";
import { IScanRepository } from "../repositories/scan.js";
import { crawl } from "./crawler/crawler.js";
import { CrawlOptions, CrawlResult } from "./crawler/types.js";
import { generateScanResultEmail } from "./scan.template.js";

interface ScanServiceConfig {
  mailer: MailerService;
  repository?: IScanRepository;
  maxPages: number;
  timeoutMs: number;
}

export class ScanService {
  private mailer: MailerService;
  private repository?: IScanRepository;
  private maxPages: number;
  private timeoutMs: number;

  constructor(config: ScanServiceConfig) {
    this.mailer = config.mailer;
    this.repository = config.repository;
    this.maxPages = config.maxPages;
    this.timeoutMs = config.timeoutMs;
  }

  async executeScan(params: {
    scanId: string;
    url: string;
    checks: string[];
  }): Promise<{ status: string; result: CrawlResult | null }> {
    const { scanId, url, checks } = params;

    try {
      // Save initial scan state if repository exists
      if (this.repository) {
        await this.repository.create({
          id: scanId,
          url,
          status: "running",
          checks: JSON.parse(JSON.stringify(checks)),
        });
      }

      const options: CrawlOptions = {
        maxDepth: 3,
        maxPages: this.maxPages,
        timeoutMs: this.timeoutMs,
        checks: checks as never,
      };

      const result = await crawl(url, options);

      // Update scan state if repository exists
      if (this.repository) {
        await this.repository.update(scanId, {
          status: "completed",
          results: JSON.parse(JSON.stringify(result)),
        });
      }

      return {
        status: "completed",
        result,
      };
    } catch (err) {
      console.error("Scan failed:", err);

      // Update scan state if repository exists
      if (this.repository) {
        await this.repository.update(scanId, {
          status: "failed",
        });
      }

      return {
        status: "failed",
        result: null,
      };
    }
  }

  async sendScanResults(params: {
    to: string;
    url: string;
    checks: string[];
    results: Record<string, unknown>;
    scanId: string;
    completedAt: string;
  }): Promise<void> {
    const { to, url, checks, results, scanId, completedAt } = params;
    const { subject, html, text } = generateScanResultEmail({
      url,
      checks,
      results: JSON.parse(JSON.stringify(results)),
      serial: scanId,
      completedAt: new Date(Date.parse(completedAt)),
    });

    await this.mailer.sendEmail({
      to,
      subject,
      html,
      text,
    });
  }
}

// Factory function to create service instance
export function createScanService(config: ScanServiceConfig): ScanService {
  return new ScanService(config);
}
