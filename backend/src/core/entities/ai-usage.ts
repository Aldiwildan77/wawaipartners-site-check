// OpenRouter response DTOs (raw shapes)
type OpenRouterCreditsDTO = {
  data: { total_credits: number; total_usage: number };
};

type OpenRouterActivityItemDTO = {
  date: string; // "YYYY-MM-DD"
  model: string;
  model_permaslug: string;
  endpoint_id: string;
  provider_name: string;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  reasoning_tokens: number;
  usage: number; // cost in USD
  byok_usage_inference: number; // BYOK cost in USD
};

type OpenRouterActivityDTO = {
  data: OpenRouterActivityItemDTO[];
};

// Our API response entities
type AIUsageCredits = {
  totalCredits: number;
  totalUsage: number;
  remaining: number;
};

type AIUsageActivityItem = {
  date: string;
  model: string;
  requests: number;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  costUsd: number;
};

type AIUsageSummary = {
  totalRequests: number;
  totalTokens: number;
  totalCostUsd: number;
};

type AIUsageResponse = {
  credits: AIUsageCredits;
  activity: AIUsageActivityItem[];
  summary: AIUsageSummary;
};

export {
  OpenRouterCreditsDTO,
  OpenRouterActivityItemDTO,
  OpenRouterActivityDTO,
  AIUsageCredits,
  AIUsageActivityItem,
  AIUsageSummary,
  AIUsageResponse,
};
