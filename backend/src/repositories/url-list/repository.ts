import { Kysely } from "kysely";
import { CreateURLListEntry, URLListEntry } from "../../core/entities/url-list.js";
import { IURLListRepository } from "../../core/repositories/url-list.js";
import { Database } from "../../infrastructure/database/types.js";

type URLListRow = {
  id: number;
  type: 'whitelist' | 'blacklist';
  match_type: 'domain' | 'exact';
  value: string;
  note: string | null;
  created_at: Date;
  updated_at: Date;
};

function toEntry(row: URLListRow): URLListEntry {
  return {
    id: row.id,
    type: row.type,
    matchType: row.match_type,
    value: row.value,
    note: row.note,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export class URLListRepository implements IURLListRepository {
  constructor(private db: Kysely<Database>) {}

  async findAll(filter?: { type?: 'whitelist' | 'blacklist' }): Promise<URLListEntry[]> {
    let query = this.db
      .selectFrom("url_lists")
      .selectAll()
      .orderBy("created_at", "desc");

    if (filter?.type) {
      query = query.where("type", "=", filter.type);
    }

    const rows = await query.execute();
    return rows.map((r) => toEntry(r as unknown as URLListRow));
  }

  async findWithCursor(
    limit: number,
    cursor?: string,
    filter?: { type?: 'whitelist' | 'blacklist'; search?: string },
  ): Promise<{ results: URLListEntry[]; nextCursor: string | null }> {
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

    const nextCursor =
      hasMore && items.length > 0
        ? (() => {
            const last = items[items.length - 1] as unknown as URLListRow;
            return last.created_at instanceof Date
              ? last.created_at.toISOString()
              : String(last.created_at);
          })()
        : null;

    return { results: items.map((r) => toEntry(r as unknown as URLListRow)), nextCursor };
  }

  async findAllDomains(): Promise<URLListEntry[]> {
    const rows = await this.db
      .selectFrom("url_lists")
      .selectAll()
      .where("match_type", "=", "domain")
      .execute();

    return rows.map((r) => toEntry(r as unknown as URLListRow));
  }

  async findExact(value: string): Promise<URLListEntry | null> {
    const row = await this.db
      .selectFrom("url_lists")
      .selectAll()
      .where("value", "=", value)
      .where("match_type", "=", "exact")
      .executeTakeFirst();

    return row ? toEntry(row as unknown as URLListRow) : null;
  }

  async create(entry: CreateURLListEntry): Promise<URLListEntry> {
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

    return toEntry(created as unknown as URLListRow);
  }

  async delete(id: number): Promise<void> {
    await this.db
      .deleteFrom("url_lists")
      .where("id", "=", id)
      .execute();
  }
}
