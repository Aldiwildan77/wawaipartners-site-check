import { env } from "../config/index.js";

/**
 * Calculate dynamic max_tokens for content checking LLM calls.
 * Uses a higher output budget since content issues can be verbose.
 */
export function calculateContentMaxTokens(contentLength: number): number {
  const estimatedInputTokens = Math.ceil(contentLength / 4);
  const outputTokens = 4000 + Math.ceil(estimatedInputTokens * 0.5);
  return Math.min(outputTokens, env.LLM_MAX_TOKENS);
}

/**
 * Calculate dynamic max_tokens for UI advice LLM calls.
 * Uses a smaller output budget since advice summaries are more concise.
 */
export function calculateUIAdviceMaxTokens(contentLength: number): number {
  const estimatedInputTokens = Math.ceil(contentLength / 4);
  const outputTokens = 2000 + Math.ceil(estimatedInputTokens * 0.2);
  return Math.min(outputTokens, env.LLM_MAX_TOKENS);
}
