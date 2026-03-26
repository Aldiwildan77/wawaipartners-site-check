import { env } from "../../config/index.js";
import { queueManager } from "../../infrastructure/bullmq/queue-manager.js";
import { ScanResult } from "../../infrastructure/database/types.js";
import { logger } from "../../infrastructure/logger/index.js";
import { pdfGenerator } from "../../infrastructure/pdf/index.js";
import { RedisClient } from "../../infrastructure/redis/redis-client.js";
import {
  EmailsExportResponse,
  PaginatedEmailsResponse,
  PaginatedSubmissionsResponse,
  SubmissionDetailResponse,
  SubmissionMetaResponse,
  SubmissionResponse,
  SubmissionResultResponse,
  SubmissionsExportResponse,
} from "../entities/admin.js";
import { IScanRepository } from "../repositories/scan.js";
import { CrawlResult } from "./crawler/types.js";
import { generateScanReportPdf } from "./pdf-report.js";
import { SETTINGS_KEY_MAX_QUEUE_LENGTH } from "./scan.js";

/**
 * Safely parse the `checks` field which may be:
 * - a JSON string: '["page_count","link_checker"]'
 * - already parsed by mysql2: string[]
 * - legacy comma-separated: "page_count,link_checker"
 */
function parseChecks(value: unknown): string[] {
  if (Array.isArray(value)) return value as string[];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [String(parsed)];
    } catch {
      return value.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

/**
 * Safely parse a JSON field that mysql2 may have already deserialized.
 * Returns null if the value is null/undefined.
 */
function parseJsonField<T>(value: unknown): T | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return JSON.parse(value) as T;
  return value as T;
}

type AdminServiceConfig = {
  repository: IScanRepository;
  cache?: RedisClient;
  emailQueueName?: string;
};

export class AdminService {
  private cache?: RedisClient;
  private repository: IScanRepository;
  private emailQueueName?: string;

  constructor(config: AdminServiceConfig) {
    this.cache = config.cache;
    this.repository = config.repository;
    this.emailQueueName = config.emailQueueName;
  }

  /**
   * Get submissions with cursor-based pagination
   */
  async getSubmissions(limit: number, cursor?: string): Promise<PaginatedSubmissionsResponse> {
    const cacheKey = `submissions:${limit}`;

    const cachedResult = await this.cache?.get(cacheKey);

    if (cachedResult) {
      logger.debug("[AdminService] Cache hit for submissions");
      return JSON.parse(cachedResult) as PaginatedSubmissionsResponse;
    }

    const { results, nextCursor } = await this.repository.findWithCursor(limit, cursor);

    const submissions = results.map((scan) => this.transformScanToSubmission(scan));

    this.cache?.set(cacheKey, JSON.stringify({ submissions, nextCursor }), 60 * 5).catch(() => {});

    return {
      submissions,
      nextCursor,
    };
  }

  /**
   * Get single submission by ID
   */
  async getSubmissionById(id: string): Promise<SubmissionDetailResponse> {
    const cachedResult = await this.cache?.get(`submission:${id}`);
    if (cachedResult) {
      logger.debug("[AdminService] Cache hit for submission", { id });
      return JSON.parse(cachedResult) as SubmissionDetailResponse;
    }

    const scan = await this.repository.findById(id);

    if (!scan) {
      throw new Error("Submission not found");
    }

    const result = {
      serial: scan.serial,
      url: scan.url,
      email: scan.email || "",
      status: scan.status,
      completedAt:
        scan.created_at instanceof Date ? scan.created_at.toISOString() : String(scan.created_at),
      checks: parseChecks(scan.checks),
      result: parseJsonField(scan.result),
    };

    this.cache?.set(`submission:${id}`, JSON.stringify(result), 60 * 5).catch(() => {});

    return result;
  }

  /**
   * Get submission metadata (no result field) by ID
   */
  async getSubmissionMeta(id: string): Promise<SubmissionMetaResponse> {
    const cachedResult = await this.cache?.get(`submission:meta:${id}`);
    if (cachedResult) {
      logger.debug("[AdminService] Cache hit for submission meta", { id });
      return JSON.parse(cachedResult) as SubmissionMetaResponse;
    }

    const scan = await this.repository.findByIdMeta(id);

    if (!scan) {
      throw new Error("Submission not found");
    }

    const meta: SubmissionMetaResponse = {
      serial: scan.serial,
      url: scan.url,
      email: scan.email || "",
      status: scan.status,
      completedAt:
        scan.created_at instanceof Date ? scan.created_at.toISOString() : String(scan.created_at),
      checks: parseChecks(scan.checks),
      shareVisibility: (scan.share_visibility ?? "private") as "private" | "unlisted" | "public",
    };

    this.cache?.set(`submission:meta:${id}`, JSON.stringify(meta), 60 * 5).catch(() => {});

    return meta;
  }

  /**
   * Get submission result (heavy payload) by ID
   */
  async getSubmissionResult(id: string): Promise<SubmissionResultResponse> {
    const cachedResult = await this.cache?.get(`submission:result:${id}`);
    if (cachedResult) {
      logger.debug("[AdminService] Cache hit for submission result", { id });
      return JSON.parse(cachedResult) as SubmissionResultResponse;
    }

    const scan = await this.repository.findById(id);

    if (!scan) {
      throw new Error("Submission not found");
    }

    const data: SubmissionResultResponse = {
      result: parseJsonField(scan.result),
    };

    this.cache?.set(`submission:result:${id}`, JSON.stringify(data), 60 * 5).catch(() => {});

    return data;
  }

  /**
   * Get unique emails with cursor-based pagination
   */
  async getUniqueEmails(limit: number, cursor?: string): Promise<PaginatedEmailsResponse> {
    const cacheKey = `unique-emails:${limit}`;

    const cachedResult = await this.cache?.get(cacheKey);

    if (cachedResult) {
      logger.debug("[AdminService] Cache hit for unique emails");
      return JSON.parse(cachedResult) as PaginatedEmailsResponse;
    }

    const { results, nextCursor } = await this.repository.findUniqueEmailsWithCursor(limit, cursor);

    const emails = results.map((item) => ({
      email: item.email,
      count: item.count,
      lastSubmitted:
        item.lastSubmitted instanceof Date
          ? item.lastSubmitted.toISOString()
          : String(item.lastSubmitted),
    }));

    this.cache?.set(cacheKey, JSON.stringify({ emails, nextCursor }), 60 * 5).catch(() => {});

    return {
      emails,
      nextCursor,
    };
  }

  /**
   * Update share visibility for a submission
   */
  async updateSubmissionVisibility(
    id: string,
    visibility: "private" | "unlisted" | "public",
  ): Promise<void> {
    const scan = await this.repository.findByIdMeta(id);
    if (!scan) throw new Error("Submission not found");
    await this.repository.updateVisibility(id, visibility);
    this.cache?.del(`submission:meta:${id}`).catch(() => {});
  }

  /**
   * Resend results email for a completed submission
   */
  async resendResultsEmail(id: string, emailOverride?: string): Promise<void> {
    const scan = await this.repository.findById(id);
    if (!scan) throw new Error("Submission not found");
    if (scan.status !== "completed") throw new Error("Scan is not completed");
    const email = emailOverride?.trim() || scan.email;
    if (!email) throw new Error("No email address available");
    const result = parseJsonField<CrawlResult>(scan.result);
    if (!result) throw new Error("No results available to send");
    if (!this.emailQueueName) throw new Error("Email queue not configured");
    const checks = parseChecks(scan.checks);
    const completedAt =
      scan.completed_at instanceof Date
        ? scan.completed_at.toISOString()
        : String(scan.completed_at || scan.created_at);

    let pdfBuffer: Buffer | undefined;
    if (env.ENABLE_PDF_GENERATION) {
      logger.info("[AdminService] Generating PDF report for resend", { scanId: scan.serial });
      pdfBuffer = await generateScanReportPdf(pdfGenerator, {
        url: scan.url,
        scanId: scan.serial,
        completedAt,
        checks,
        result,
      });
      logger.info("[AdminService] PDF generated for resend", {
        scanId: scan.serial,
        bytes: pdfBuffer.length,
      });
    }

    await queueManager.addJob(
      this.emailQueueName,
      "send-email",
      {
        scanId: scan.serial,
        to: email,
        url: scan.url,
        checks,
        result,
        completedAt,
        pdfBuffer,
      },
      { attempts: 3, backoff: { type: "exponential", delay: 1000 } },
    );
  }

  /**
   * Export submissions by date range
   */
  async exportSubmissions(startDate: string, endDate: string): Promise<SubmissionsExportResponse> {
    const results = await this.repository.findByDateRange(startDate, endDate);

    const submissions = results.map((scan) => this.transformScanToSubmission(scan));

    return {
      submissions,
    };
  }

  /**
   * Export unique emails by date range
   */
  async exportEmails(startDate: string, endDate: string): Promise<EmailsExportResponse> {
    const results = await this.repository.findUniqueEmailsByDateRange(startDate, endDate);

    const emails = results.map((item) => ({
      email: item.email,
      count: item.count,
      lastSubmitted:
        item.lastSubmitted instanceof Date
          ? item.lastSubmitted.toISOString()
          : String(item.lastSubmitted),
    }));

    return {
      emails,
    };
  }

  /**
   * Get runtime-configurable settings.
   * Values stored in Redis override the env-based defaults.
   */
  async getSettings(): Promise<{ maxQueueLength: number; maxQueueLengthDefault: number }> {
    const defaultValue = env.MAX_QUEUE_LENGTH;
    try {
      const stored = await this.cache?.get(SETTINGS_KEY_MAX_QUEUE_LENGTH);
      if (stored !== null && stored !== undefined) {
        const n = parseInt(stored, 10);
        if (!isNaN(n) && n > 0) {
          return { maxQueueLength: n, maxQueueLengthDefault: defaultValue };
        }
      }
    } catch {
      // Redis unavailable return env default
    }
    return { maxQueueLength: defaultValue, maxQueueLengthDefault: defaultValue };
  }

  /**
   * NULL the result field for completed scans older than the given number of days.
   */
  async truncateOldResults(olderThanDays = 3): Promise<{ truncated: number }> {
    const truncated = await this.repository.truncateOldResults(olderThanDays);
    logger.info('[AdminService] Old results truncated', { truncated, olderThanDays });
    return { truncated };
  }

  /**
   * Update a runtime-configurable setting in Redis.
   * Changes take effect immediately across all API instances.
   */
  async updateSettings(settings: { maxQueueLength?: number }): Promise<void> {
    if (settings.maxQueueLength !== undefined) {
      if (settings.maxQueueLength < 1 || settings.maxQueueLength > 1_000_000) {
        throw new Error("maxQueueLength must be between 1 and 1000000");
      }
      await this.cache?.set(SETTINGS_KEY_MAX_QUEUE_LENGTH, String(settings.maxQueueLength));
      logger.info("[AdminService] Settings updated", { maxQueueLength: settings.maxQueueLength });
    }
  }

  /**
   * Transform database ScanResult to SubmissionResponse
   */
  private transformScanToSubmission(scan: ScanResult): SubmissionResponse {
    return {
      id: scan.serial,
      url: scan.url,
      email: scan.email || "",
      checks: parseChecks(scan.checks),
      status: scan.status,
      createdAt:
        scan.created_at instanceof Date ? scan.created_at.toISOString() : String(scan.created_at),
    };
  }
}
