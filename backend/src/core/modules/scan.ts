import { MailerService } from "../../infrastructure/mailer/index.js";
import { ScanResult } from "../entities/scan.js";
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
          result: JSON.parse(JSON.stringify(result)),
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

  async getScanResult(scanId: string): Promise<ScanResult | null> {
    if (!this.repository) {
      return null;
    }

    const scanResult = await this.repository.findById(scanId);

    if (!scanResult) {
      return null;
    }

    if (!scanResult.email) {
      throw new Error("Email not provided for this scan result");
    }

    const result: ScanResult = {
      serial: scanResult.serial,
      url: scanResult.url,
      email: scanResult.email,
      status: scanResult.status,
      completedAt: scanResult.completed_at
        ? scanResult.completed_at.toISOString()
        : new Date().toISOString(),
      checks: JSON.parse(scanResult.checks) as string[],
      result: scanResult.result as CrawlResult | null,
    };

    return result;
  }

  async sendScanResults(params: {
    to: string;
    url: string;
    checks: string[];
    results: CrawlResult;
    scanId: string;
    completedAt: string;
  }): Promise<void> {
    const { to, url, checks, results, scanId, completedAt } = params;
    const { subject, html, text } = generateScanResultEmail({
      url,
      checks,
      result: results,
      serial: scanId,
      completedAt,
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
