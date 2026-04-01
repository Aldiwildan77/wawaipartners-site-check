export class ScanRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async create(scan) {
        await this.db
            .insertInto("scan_results")
            .values({
            serial: scan.id,
            url: scan.url,
            email: scan.email || "", // Use provided email or empty string
            status: scan.status,
            checks: JSON.stringify(scan.checks), // Serialize array to JSON string
            result: null,
        })
            .execute();
    }
    async update(id, data) {
        const updateData = {
            status: data.status,
        };
        if (data.result !== undefined) {
            // Serialize result to JSON string
            updateData.result = data.result ? JSON.stringify(data.result) : null;
        }
        await this.db.updateTable("scan_results").set(updateData).where("serial", "=", id).execute();
    }
    async findById(id) {
        const result = await this.db
            .selectFrom("scan_results")
            .selectAll()
            .where("serial", "=", id)
            .executeTakeFirst();
        return result || null;
    }
    async findByIdMeta(id) {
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
    async addEmail(scanId, email) {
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
    async findAll(limit = 100, offset = 0) {
        const results = await this.db
            .selectFrom("scan_results")
            .selectAll()
            .orderBy("created_at", "desc")
            .limit(limit)
            .offset(offset)
            .execute();
        return results;
    }
    async findWithCursor(limit = 10, cursor) {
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
        const nextCursor = hasMore && items.length > 0
            ? items[items.length - 1].created_at instanceof Date
                ? items[items.length - 1].created_at.toISOString()
                : String(items[items.length - 1].created_at)
            : null;
        return {
            results: items,
            nextCursor,
        };
    }
    async findUniqueEmails() {
        const results = await this.db
            .selectFrom("scan_results")
            .select((eb) => [
            "email",
            eb.fn.count("id").as("count"),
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
    async findUniqueEmailsWithCursor(limit = 10, cursor) {
        let query = this.db
            .selectFrom("scan_results")
            .select((eb) => [
            "email",
            eb.fn.count("id").as("count"),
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
        const nextCursor = hasMore && items.length > 0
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
    async findByDateRange(startDate, endDate) {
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
    async updateVisibility(id, visibility) {
        await this.db
            .updateTable('scan_results')
            .set({ share_visibility: visibility })
            .where('serial', '=', id)
            .execute();
    }
    async truncateOldResults(olderThanDays) {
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
    async findUniqueEmailsByDateRange(startDate, endDate) {
        // Parse dates and set time boundaries
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        const results = await this.db
            .selectFrom("scan_results")
            .select((eb) => [
            "email",
            eb.fn.count("id").as("count"),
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
