import { Kysely } from "kysely";

import { CreateScanRequest } from "../../core/entities/scan.js";
import { IScanRepository } from "../../core/repositories/scan.js";
import { Database, ScanResult, ScanResultMeta } from "../../infrastructure/database/types.js";

export class ScanRepository implements IScanRepository {
  private db: Kysely<Database>;

  constructor(db: Kysely<Database>) {
    this.db = db;
  }

  async create(scan: CreateScanRequest): Promise<void> {
    await this.db
      .insertInto("scan_results")
      .values({
        serial: scan.id,
        url: scan.url,
        email: scan.email || "", // Use provided email or empty string
        status: scan.status as "pending" | "running" | "completed" | "failed",
        checks: JSON.stringify(scan.checks), // Serialize array to JSON string
        result: null,
      })
      .execute();
  }

  async update(id: string, data: { status: string; result?: unknown }): Promise<void> {
    const updateData: {
      status: "pending" | "running" | "completed" | "failed";
      result?: string | null;
    } = {
      status: data.status as "pending" | "running" | "completed" | "failed",
    };

    if (data.result !== undefined) {
      // Serialize result to JSON string
      updateData.result = data.result ? JSON.stringify(data.result) : null;
    }

    await this.db.updateTable("scan_results").set(updateData).where("serial", "=", id).execute();
  }

  async findById(id: string): Promise<ScanResult | null> {
    const result = await this.db
      .selectFrom("scan_results")
      .selectAll()
      .where("serial", "=", id)
      .executeTakeFirst();

    return result || null;
  }

  async findByIdMeta(id: string): Promise<ScanResultMeta | null> {
    const row = await this.db
      .selectFrom("scan_results")
      .select([
        "id",
        "serial",
        "url",
        "email",
        "status",
        "checks",
        "share_visibility",
        "created_at",
        "updated_at",
        "completed_at",
        "deleted_at",
      ])
      .where("serial", "=", id)
      .executeTakeFirst();

    return row ?? null;
  }

  async addEmail(scanId: string, email: string): Promise<void> {
    const scanResult = await this.db
      .selectFrom("scan_results")
      .select("id")
      .where("serial", "=", scanId)
      .executeTakeFirst();

    if (!scanResult) {
      throw new Error(`Scan not found: ${scanId}`);
    }

    await this.db.updateTable("scan_results").set({ email }).where("serial", "=", scanId).execute();
  }

  async findAll(limit: number = 100, offset: number = 0): Promise<ScanResult[]> {
    const results = await this.db
      .selectFrom("scan_results")
      .selectAll()
      .orderBy("created_at", "desc")
      .limit(limit)
      .offset(offset)
      .execute();

    return results;
  }

  async findWithCursor(
    limit: number = 10,
    cursor?: string,
  ): Promise<{ results: ScanResultMeta[]; nextCursor: string | null }> {
    let query = this.db
      .selectFrom("scan_results")
      .select([
        "id", "serial", "email", "url", "status", "checks",
        "share_visibility", "completed_at", "created_at", "updated_at", "deleted_at",
      ])
      .orderBy("created_at", "desc");

    // If cursor is provided, fetch records created before the cursor
    if (cursor) {
      query = query.where("created_at", "<", new Date(cursor));
    }

    // Fetch limit + 1 to determine if there are more results
    const results = await query.limit(limit + 1).execute();

    // Check if there are more results
    const hasMore = results.length > limit;
    const items = hasMore ? results.slice(0, limit) : results;

    // Get the cursor for the next page (last item's created_at)
    const nextCursor =
      hasMore && items.length > 0
        ? items[items.length - 1].created_at instanceof Date
          ? items[items.length - 1].created_at.toISOString()
          : String(items[items.length - 1].created_at)
        : null;

    return {
      results: items,
      nextCursor,
    };
  }

  async findUniqueEmails(): Promise<
    Array<{ email: string; count: number; lastSubmitted: Date | string }>
  > {
    const results = await this.db
      .selectFrom("scan_results")
      .select((eb) => [
        "email",
        eb.fn.count<number>("id").as("count"),
        eb.fn.max("created_at").as("lastSubmitted"),
      ])
      .where("email", "!=", "")
      .groupBy("email")
      .orderBy("lastSubmitted", "desc")
      .execute();

    return results.map((r) => ({
      email: r.email,
      count: Number(r.count),
      lastSubmitted: r.lastSubmitted,
    }));
  }

  async findUniqueEmailsWithCursor(
    limit: number = 10,
    cursor?: string,
  ): Promise<{
    results: Array<{ email: string; count: number; lastSubmitted: Date | string }>;
    nextCursor: string | null;
  }> {
    let query = this.db
      .selectFrom("scan_results")
      .select((eb) => [
        "email",
        eb.fn.count<number>("id").as("count"),
        eb.fn.max("created_at").as("lastSubmitted"),
      ])
      .where("email", "!=", "")
      .groupBy("email")
      .orderBy("lastSubmitted", "desc");

    // If cursor is provided, fetch records with lastSubmitted before the cursor
    if (cursor) {
      query = query.having((eb) => eb.fn.max("created_at"), "<", cursor);
    }

    // Fetch limit + 1 to determine if there are more results
    const results = await query.limit(limit + 1).execute();

    // Check if there are more results
    const hasMore = results.length > limit;
    const items = hasMore ? results.slice(0, limit) : results;

    // Get the cursor for the next page (last item's lastSubmitted)
    const nextCursor =
      hasMore && items.length > 0
        ? items[items.length - 1].lastSubmitted instanceof Date
          ? items[items.length - 1].lastSubmitted.toISOString()
          : String(items[items.length - 1].lastSubmitted)
        : null;

    return {
      results: items.map((r) => ({
        email: r.email,
        count: Number(r.count),
        lastSubmitted: r.lastSubmitted,
      })),
      nextCursor,
    };
  }

  async findByDateRange(startDate: string, endDate: string): Promise<ScanResult[]> {
    // Parse dates and set time boundaries
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const results = await this.db
      .selectFrom("scan_results")
      .selectAll()
      .where("created_at", ">=", start)
      .where("created_at", "<=", end)
      .orderBy("created_at", "desc")
      .execute();

    return results;
  }

  async updateVisibility(id: string, visibility: 'private' | 'unlisted' | 'public'): Promise<void> {
    await this.db
      .updateTable('scan_results')
      .set({ share_visibility: visibility })
      .where('serial', '=', id)
      .execute();
  }

  async truncateOldResults(olderThanDays: number): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - olderThanDays);

    const result = await this.db
      .updateTable("scan_results")
      .set({ result: null })
      .where("status", "=", "completed")
      .where("result", "is not", null)
      .where("created_at", "<", cutoff)
      .executeTakeFirst();

    return Number(result.numUpdatedRows ?? 0);
  }

  async findUniqueEmailsByDateRange(
    startDate: string,
    endDate: string,
  ): Promise<Array<{ email: string; count: number; lastSubmitted: Date | string }>> {
    // Parse dates and set time boundaries
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const results = await this.db
      .selectFrom("scan_results")
      .select((eb) => [
        "email",
        eb.fn.count<number>("id").as("count"),
        eb.fn.max("created_at").as("lastSubmitted"),
      ])
      .where("email", "!=", "")
      .where("created_at", ">=", start)
      .where("created_at", "<=", end)
      .groupBy("email")
      .orderBy("lastSubmitted", "desc")
      .execute();

    return results.map((r) => ({
      email: r.email,
      count: Number(r.count),
      lastSubmitted: r.lastSubmitted,
    }));
  }
}
