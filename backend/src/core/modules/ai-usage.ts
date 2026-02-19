import {
  AIUsageResponse,
  OpenRouterActivityDTO,
  OpenRouterCreditsDTO,
} from "../entities/ai-usage.js";
import { logger } from "../../infrastructure/logger/index.js";
import { RedisClient } from "../../infrastructure/redis/redis-client.js";

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

type AIUsageServiceConfig = {
  apiKey: string;
  cache?: RedisClient;
};

export class AIUsageService {
  private apiKey: string;
  private cache?: RedisClient;

  constructor(config: AIUsageServiceConfig) {
    this.apiKey = config.apiKey;
    this.cache = config.cache;
  }

  /**
   * Get AI usage stats, with Redis cache-aside
   */
  async getAIUsage(date?: string): Promise<AIUsageResponse> {
    const cacheKey = `ai-usage:${date ?? "all"}`;

    const cached = await this.cache?.get(cacheKey);
    if (cached) {
      logger.debug("[AIUsageService] Cache hit", { cacheKey });
      return JSON.parse(cached) as AIUsageResponse;
    }

    const result = await this.fetchFromOpenRouter(date);

    this.cache?.set(cacheKey, JSON.stringify(result), this.cacheTtl(date)).catch(() => {});

    return result;
  }

  /**
   * Fetch and transform data from OpenRouter APIs
   */
  private async fetchFromOpenRouter(date?: string): Promise<AIUsageResponse> {
    const headers = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    };

    const activityUrl = new URL(`${OPENROUTER_BASE}/activity`);
    if (date) activityUrl.searchParams.set("date", date);

    const [creditsRes, activityRes] = await Promise.all([
      fetch(`${OPENROUTER_BASE}/credits`, { headers }),
      fetch(activityUrl.toString(), { headers }),
    ]);

    if (!creditsRes.ok) {
      const body = await creditsRes.text().catch(() => "(no body)");
      throw new Error(`OpenRouter credits API error: ${creditsRes.status} — ${body}`);
    }

    const creditsData = (await creditsRes.json()) as OpenRouterCreditsDTO;

    // Activity endpoint requires a management key — degrade gracefully if unavailable,
    // but throw if a date filter was provided so the caller gets a useful error.
    let activityData: OpenRouterActivityDTO = { data: [] };
    if (activityRes.ok) {
      activityData = (await activityRes.json()) as OpenRouterActivityDTO;
    } else if (date) {
      const body = await activityRes.text().catch(() => "(no body)");
      throw new Error(`OpenRouter activity API error: ${activityRes.status} — ${body}`);
    }

    const totalCredits = creditsData?.data?.total_credits ?? 0;
    const totalUsage = creditsData?.data?.total_usage ?? 0;

    const activity = (activityData.data ?? [])
      .map((item) => ({
        date: item.date,
        model: item.model,
        requests: item.requests,
        promptTokens: item.prompt_tokens,
        completionTokens: item.completion_tokens,
        reasoningTokens: item.reasoning_tokens ?? 0,
        costUsd: item.usage,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const summary = activity.reduce(
      (acc, item) => ({
        totalRequests: acc.totalRequests + item.requests,
        totalTokens: acc.totalTokens + item.promptTokens + item.completionTokens,
        totalCostUsd: acc.totalCostUsd + item.costUsd,
      }),
      { totalRequests: 0, totalTokens: 0, totalCostUsd: 0 },
    );

    return {
      credits: { totalCredits, totalUsage, remaining: totalCredits - totalUsage },
      activity,
      summary,
    };
  }

  /**
   * TTL: historical dates are immutable → 24 h; yesterday/all-30-days may still update → 5 min
   */
  private cacheTtl(date?: string): number {
    if (!date) return 300;
    const yesterdayUTC = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    return date < yesterdayUTC ? 86_400 : 300;
  }
}
