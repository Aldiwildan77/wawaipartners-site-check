import { CreateURLListEntry, URLListEntry } from "../entities/url-list.js";

export interface IURLListRepository {
  findAll(filter?: { type?: 'whitelist' | 'blacklist' }): Promise<URLListEntry[]>;
  findWithCursor(
    limit: number,
    cursor?: string,
    filter?: { type?: 'whitelist' | 'blacklist'; search?: string },
  ): Promise<{ results: URLListEntry[]; nextCursor: string | null }>;
  findAllDomains(): Promise<URLListEntry[]>;
  findExact(value: string): Promise<URLListEntry | null>;
  create(entry: CreateURLListEntry): Promise<URLListEntry>;
  delete(id: number): Promise<void>;
}
