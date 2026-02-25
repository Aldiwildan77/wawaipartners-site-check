import { logger } from "../../infrastructure/logger/index.js";
export class AdminService {
    cache;
    repository;
    constructor(config) {
        this.cache = config.cache;
        this.repository = config.repository;
    }
    /**
     * Get submissions with cursor-based pagination
     */
    async getSubmissions(limit, cursor) {
        const cacheKey = `submissions:${limit}`;
        const cachedResult = await this.cache?.get(cacheKey);
        if (cachedResult) {
            logger.debug("[AdminService] Cache hit for submissions");
            return JSON.parse(cachedResult);
        }
        const { results, nextCursor } = await this.repository.findWithCursor(limit, cursor);
        const submissions = results.map((scan) => this.transformScanToSubmission(scan));
        this.cache?.set(cacheKey, JSON.stringify({ submissions, nextCursor }), 60 * 5).catch(() => { });
        return {
            submissions,
            nextCursor,
        };
    }
    /**
     * Get single submission by ID
     */
    async getSubmissionById(id) {
        const cachedResult = await this.cache?.get(`submission:${id}`);
        if (cachedResult) {
            logger.debug("[AdminService] Cache hit for submission", { id });
            return JSON.parse(cachedResult);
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
            completedAt: scan.created_at instanceof Date ? scan.created_at.toISOString() : String(scan.created_at),
            checks: JSON.parse(scan.checks),
            result: scan.result ? JSON.parse(scan.result) : null,
        };
        this.cache?.set(`submission:${id}`, JSON.stringify(result), 60 * 5).catch(() => { });
        return result;
    }
    /**
     * Get submission metadata (no result field) by ID
     */
    async getSubmissionMeta(id) {
        const cachedResult = await this.cache?.get(`submission:meta:${id}`);
        if (cachedResult) {
            logger.debug("[AdminService] Cache hit for submission meta", { id });
            return JSON.parse(cachedResult);
        }
        const scan = await this.repository.findByIdMeta(id);
        if (!scan) {
            throw new Error("Submission not found");
        }
        const meta = {
            serial: scan.serial,
            url: scan.url,
            email: scan.email || "",
            status: scan.status,
            completedAt: scan.created_at instanceof Date ? scan.created_at.toISOString() : String(scan.created_at),
            checks: JSON.parse(scan.checks),
        };
        this.cache?.set(`submission:meta:${id}`, JSON.stringify(meta), 60 * 5).catch(() => { });
        return meta;
    }
    /**
     * Get submission result (heavy payload) by ID
     */
    async getSubmissionResult(id) {
        const cachedResult = await this.cache?.get(`submission:result:${id}`);
        if (cachedResult) {
            logger.debug("[AdminService] Cache hit for submission result", { id });
            return JSON.parse(cachedResult);
        }
        const scan = await this.repository.findById(id);
        if (!scan) {
            throw new Error("Submission not found");
        }
        const data = {
            result: scan.result ? JSON.parse(scan.result) : null,
        };
        this.cache?.set(`submission:result:${id}`, JSON.stringify(data), 60 * 5).catch(() => { });
        return data;
    }
    /**
     * Get unique emails with cursor-based pagination
     */
    async getUniqueEmails(limit, cursor) {
        const cacheKey = `unique-emails:${limit}`;
        const cachedResult = await this.cache?.get(cacheKey);
        if (cachedResult) {
            logger.debug("[AdminService] Cache hit for unique emails");
            return JSON.parse(cachedResult);
        }
        const { results, nextCursor } = await this.repository.findUniqueEmailsWithCursor(limit, cursor);
        const emails = results.map((item) => ({
            email: item.email,
            count: item.count,
            lastSubmitted: item.lastSubmitted instanceof Date
                ? item.lastSubmitted.toISOString()
                : String(item.lastSubmitted),
        }));
        this.cache?.set(cacheKey, JSON.stringify({ emails, nextCursor }), 60 * 5).catch(() => { });
        return {
            emails,
            nextCursor,
        };
    }
    /**
     * Export submissions by date range
     */
    async exportSubmissions(startDate, endDate) {
        const results = await this.repository.findByDateRange(startDate, endDate);
        const submissions = results.map((scan) => this.transformScanToSubmission(scan));
        return {
            submissions,
        };
    }
    /**
     * Export unique emails by date range
     */
    async exportEmails(startDate, endDate) {
        const results = await this.repository.findUniqueEmailsByDateRange(startDate, endDate);
        const emails = results.map((item) => ({
            email: item.email,
            count: item.count,
            lastSubmitted: item.lastSubmitted instanceof Date
                ? item.lastSubmitted.toISOString()
                : String(item.lastSubmitted),
        }));
        return {
            emails,
        };
    }
    /**
     * Transform database ScanResult to SubmissionResponse
     */
    transformScanToSubmission(scan) {
        return {
            id: scan.serial,
            url: scan.url,
            email: scan.email || "",
            checks: JSON.parse(scan.checks),
            status: scan.status,
            createdAt: scan.created_at instanceof Date ? scan.created_at.toISOString() : String(scan.created_at),
        };
    }
}
