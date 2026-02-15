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
}
