import { RedisClient } from "../../infrastructure/redis/redis-client.js";
import { CreateURLListEntry, URLListCheckResult, URLListEntry } from "../entities/url-list.js";
import { IURLListRepository } from "../repositories/url-list.js";

const DOMAIN_CACHE_KEY = "url-lists:domains";
const DOMAIN_CACHE_TTL = 60; // seconds

type URLListServiceConfig = {
  repository: IURLListRepository;
  cache?: RedisClient;
};

export class URLListService {
  constructor(private config: URLListServiceConfig) {}

  async checkURL(url: string): Promise<URLListCheckResult> {
    let hostname: string;
    let normalized: string;

    try {
      const parsed = new URL(url);
      hostname = parsed.hostname.toLowerCase();
      normalized = (parsed.origin + parsed.pathname).toLowerCase().replace(/\/$/, "");
    } catch {
      return null;
    }

    // 1. Check exact match (direct DB query indexed)
    const exactMatch = await this.config.repository.findExact(normalized);
    if (exactMatch) {
      return {
        type: exactMatch.type,
        matchType: "exact",
        value: exactMatch.value,
        note: exactMatch.note,
      };
    }

    // 2. Check domain match (cached list)
    const domains = await this.getCachedDomains();
    for (const entry of domains) {
      const d = entry.value.toLowerCase();
      if (hostname === d || hostname.endsWith("." + d)) {
        return {
          type: entry.type,
          matchType: "domain",
          value: entry.value,
          note: entry.note,
        };
      }
    }

    return null;
  }

  async getAllEntries(filter?: { type?: "whitelist" | "blacklist" }): Promise<URLListEntry[]> {
    return this.config.repository.findAll(filter);
  }

  async getEntriesPaginated(
    limit: number,
    cursor?: string,
    filter?: { type?: "whitelist" | "blacklist"; search?: string },
  ): Promise<{ entries: URLListEntry[]; nextCursor: string | null }> {
    const { results, nextCursor } = await this.config.repository.findWithCursor(
      limit,
      cursor,
      filter,
    );
    return { entries: results, nextCursor };
  }

  async createEntry(data: CreateURLListEntry): Promise<URLListEntry> {
    // Normalize value before storing
    const normalizedValue =
      data.matchType === "domain"
        ? data.value.toLowerCase().trim()
        : data.value.toLowerCase().trim().replace(/\/$/, "");

    const entry = await this.config.repository.create({
      ...data,
      value: normalizedValue,
    });

    // Write-through: immediately add domain entries to the cache
    if (entry.matchType === "domain") {
      await this.addToDomainCache(entry);
    }

    return entry;
  }

  async deleteEntry(id: number): Promise<void> {
    await this.config.repository.delete(id);
    // Write-through: immediately remove entry from the cache
    await this.removeFromDomainCache(id);
  }

  private async getCachedDomains(): Promise<URLListEntry[]> {
    if (this.config.cache) {
      const cached = await this.config.cache.get(DOMAIN_CACHE_KEY);
      if (cached) {
        return JSON.parse(cached) as URLListEntry[];
      }
    }

    const domains = await this.config.repository.findAllDomains();

    if (this.config.cache) {
      await this.config.cache.set(DOMAIN_CACHE_KEY, JSON.stringify(domains), DOMAIN_CACHE_TTL);
    }

    return domains;
  }

  private async addToDomainCache(entry: URLListEntry): Promise<void> {
    if (!this.config.cache) return;

    const cached = await this.config.cache.get(DOMAIN_CACHE_KEY);
    if (cached) {
      const domains = JSON.parse(cached) as URLListEntry[];
      domains.unshift(entry);
      await this.config.cache.set(DOMAIN_CACHE_KEY, JSON.stringify(domains), DOMAIN_CACHE_TTL);
    }
    // If cache is cold, the next read will populate it from DB
  }

  private async removeFromDomainCache(id: number): Promise<void> {
    if (!this.config.cache) return;

    const cached = await this.config.cache.get(DOMAIN_CACHE_KEY);
    if (cached) {
      const domains = (JSON.parse(cached) as URLListEntry[]).filter((e) => e.id !== id);
      await this.config.cache.set(DOMAIN_CACHE_KEY, JSON.stringify(domains), DOMAIN_CACHE_TTL);
    }
  }
}
