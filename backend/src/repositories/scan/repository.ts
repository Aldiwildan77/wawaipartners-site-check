import { Kysely } from "kysely";

import { uuidv4 } from "zod";
import { CreateScanRequest } from "../../core/entities/scan.js";
import { IScanRepository } from "../../core/repositories/scan.js";
import { Database, ScanResult } from "../../infrastructure/database/types.js";

export class ScanRepository implements IScanRepository {
  private db: Kysely<Database>;

  constructor(db: Kysely<Database>) {
    this.db = db;
  }

  async create(scan: CreateScanRequest): Promise<void> {
    await this.db
      .insertInto("scan_results")
      .values({
        serial: String(uuidv4()),
        email: "", // Will be updated later when user provides email
        status: scan.status as "pending" | "completed" | "failed",
        checks: scan.checks as string[],
        result: null,
      })
      .execute();
  }

  async update(id: string, data: { status: string; result?: unknown }): Promise<void> {
    const updateData: {
      status: "pending" | "completed" | "failed";
      result?: unknown;
    } = {
      status: data.status as "pending" | "completed" | "failed",
    };

    if (data.result) {
      updateData.result = data.result;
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
}
