import {
  AIUsageResponse,
  OpenRouterActivityDTO,
  OpenRouterCreditsDTO,
} from "../entities/ai-usage.js";

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

export async function getAIUsage(apiKey: string, date?: string): Promise<AIUsageResponse> {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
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

  const creditsRaw = await creditsRes.json();
  const creditsData = creditsRaw as OpenRouterCreditsDTO;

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

  const credits = {
    totalCredits,
    totalUsage,
    remaining: totalCredits - totalUsage,
  };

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

  return { credits, activity, summary };
}
