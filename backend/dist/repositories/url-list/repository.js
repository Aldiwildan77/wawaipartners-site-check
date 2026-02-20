function toEntry(row) {
    return {
        id: row.id,
        type: row.type,
        matchType: row.match_type,
        value: row.value,
        note: row.note,
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
}
export class URLListRepository {
    db;
    constructor(db) {
        this.db = db;
    }
    async findAll(filter) {
        let query = this.db
            .selectFrom("url_lists")
            .selectAll()
            .orderBy("created_at", "desc");
        if (filter?.type) {
            query = query.where("type", "=", filter.type);
        }
        const rows = await query.execute();
        return rows.map((r) => toEntry(r));
    }
    async findWithCursor(limit, cursor, filter) {
        let query = this.db
            .selectFrom("url_lists")
            .selectAll()
            .orderBy("created_at", "desc");
        if (filter?.type) {
            query = query.where("type", "=", filter.type);
        }
        if (filter?.search) {
            query = query.where("value", "like", `%${filter.search}%`);
        }
        if (cursor) {
            query = query.where("created_at", "<", new Date(cursor));
        }
        const rows = await query.limit(limit + 1).execute();
        const hasMore = rows.length > limit;
        const items = hasMore ? rows.slice(0, limit) : rows;
        const nextCursor = hasMore && items.length > 0
            ? (() => {
                const last = items[items.length - 1];
                return last.created_at instanceof Date
                    ? last.created_at.toISOString()
                    : String(last.created_at);
            })()
            : null;
        return { results: items.map((r) => toEntry(r)), nextCursor };
    }
    async findAllDomains() {
        const rows = await this.db
            .selectFrom("url_lists")
            .selectAll()
            .where("match_type", "=", "domain")
            .execute();
        return rows.map((r) => toEntry(r));
    }
    async findExact(value) {
        const row = await this.db
            .selectFrom("url_lists")
            .selectAll()
            .where("value", "=", value)
            .where("match_type", "=", "exact")
            .executeTakeFirst();
        return row ? toEntry(row) : null;
    }
    async create(entry) {
        await this.db
            .insertInto("url_lists")
            .values({
            type: entry.type,
            match_type: entry.matchType,
            value: entry.value,
            note: entry.note || null,
        })
            .execute();
        const created = await this.db
            .selectFrom("url_lists")
            .selectAll()
            .where("value", "=", entry.value)
            .where("match_type", "=", entry.matchType)
            .executeTakeFirstOrThrow();
        return toEntry(created);
    }
    async delete(id) {
        await this.db
            .deleteFrom("url_lists")
            .where("id", "=", id)
            .execute();
    }
}
