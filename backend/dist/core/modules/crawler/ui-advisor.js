import * as cheerio from "cheerio";
import { fetch } from "undici";
import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";
/**
 * Calculate dynamic max_tokens based on input content length
 */
function calculateMaxTokens(contentLength) {
    const estimatedInputTokens = Math.ceil(contentLength / 4);
    const outputTokens = 2000 + Math.ceil(estimatedInputTokens * 0.2);
    return Math.min(outputTokens, env.LLM_MAX_TOKENS);
}
/**
 * Use OpenRouter API to generate a business-friendly UI/UX summary
 */
async function generateUIAdviceWithAI(html, url) {
    // Strip scripts/styles, keep full HTML structure
    const $stripped = cheerio.load(html);
    $stripped("script, style, noscript, svg").remove();
    const strippedHtml = $stripped.html()?.substring(0, 80000) ?? "";
    const systemPrompt = `You are a senior business consultant reviewing websites for non-technical management. Write in plain English. No code, no technical jargon.`;
    const userPrompt = `Analyze the following HTML from the website at ${url}. Scripts and styles have been stripped; all visible content, structure, and attributes are preserved.

<site_html>
${strippedHtml}
</site_html>

Return ONLY a JSON object (no markdown fences, no extra text) with this exact shape:

{
  "summary": "2-3 sentence business-friendly overview of the site's strengths and main opportunity areas. Be specific to what you actually see on this site.",
  "improvements": [
    "Plain-English improvement idea specific to this site e.g. 'The contact form is buried at the bottom moving it higher would help visitors reach you faster'",
    "..."
  ]
}

Rules:
- summary: 2-3 sentences, plain English, mention what works and the biggest opportunity. No technical terms.
- improvements: 3-5 items. Each item must be 2-3 sentences:
  Sentence 1: Describe the specific issue you observed on this site (what is currently wrong or missing).
  Sentence 2: State the concrete action to take (what should be changed or added).
  Sentence 3: Explain the business benefit (how it helps visitors or the business).
  Written as a business person would describe it no code, no HTML tags, no jargon.
  Example: "The contact form is buried at the bottom of the page, requiring visitors to scroll past all the content before they can reach out. Moving it to a prominent spot near the top, or adding a floating 'Contact Us' button, would make it immediately accessible. This typically increases enquiry rates because visitors can act on their interest the moment it arises."
- Output valid JSON only no markdown, no explanation outside the JSON`;
    const maxTokens = calculateMaxTokens(strippedHtml.length);
    logger.info("[ui-advisor] LLM call starting", {
        model: env.LLM_MODEL,
        temperature: env.LLM_TEMPERATURE,
        max_tokens: maxTokens,
        reasoning_effort: env.LLM_REASONING_EFFORT,
        input_chars: strippedHtml.length,
        estimated_input_tokens: Math.ceil(strippedHtml.length / 4),
        url,
    });
    const llmStart = Date.now();
    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://sitecheck.wawaipartners.com",
                "X-Title": "Wawai SiteCheck - UI Advisor",
            },
            body: JSON.stringify({
                model: env.LLM_MODEL,
                messages: [
                    {
                        role: "system",
                        content: systemPrompt,
                    },
                    {
                        role: "user",
                        content: userPrompt,
                    },
                ],
                temperature: env.LLM_TEMPERATURE,
                max_tokens: maxTokens,
                ...(env.LLM_REASONING_EFFORT !== "none" && {
                    reasoning: { effort: env.LLM_REASONING_EFFORT },
                }),
            }),
        });
        const llmDuration = Date.now() - llmStart;
        if (!response.ok) {
            const errorBody = await response.text().catch(() => "(unreadable)");
            logger.error("[ui-advisor] OpenRouter API error", {
                status: response.status,
                duration_ms: llmDuration,
                body: errorBody,
            });
            return { summary: "", improvements: [], metrics: null };
        }
        logger.info("[ui-advisor] LLM response received", {
            status: response.status,
            duration_ms: llmDuration,
        });
        const data = (await response.json());
        const promptTokens = data.usage?.prompt_tokens ?? 0;
        const completionTokens = data.usage?.completion_tokens ?? 0;
        const totalTokens = data.usage?.total_tokens ?? promptTokens + completionTokens;
        const model = data.model || env.LLM_MODEL;
        logger.info("[ui-advisor] LLM token usage", {
            model,
            prompt_tokens: promptTokens,
            completion_tokens: completionTokens,
            total_tokens: totalTokens,
        });
        const metrics = { model, promptTokens, completionTokens, totalTokens };
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
            logger.warn("[ui-advisor] LLM returned empty content", {
                finish_reason: data.choices?.[0]?.finish_reason,
            });
            return { summary: "", improvements: [], metrics };
        }
        // Parse JSON response strip markdown code fences if present
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) || content.match(/(\{[\s\S]*\})/);
        if (!jsonMatch) {
            logger.warn("[ui-advisor] LLM response did not contain valid JSON", {
                content_preview: content.substring(0, 300),
            });
            return { summary: "", improvements: [], metrics };
        }
        const raw = jsonMatch[1] || jsonMatch[0];
        const result = JSON.parse(raw);
        logger.info("[ui-advisor] LLM parsed result", {
            has_summary: Boolean(result.summary),
            improvements_count: result.improvements?.length ?? 0,
        });
        return {
            summary: result.summary || "",
            improvements: result.improvements || [],
            metrics,
        };
    }
    catch (err) {
        const llmDuration = Date.now() - llmStart;
        logger.error("[ui-advisor] Error calling OpenRouter", {
            error: err instanceof Error ? err.message : String(err),
            stack: err instanceof Error ? err.stack : undefined,
            duration_ms: llmDuration,
        });
        return { summary: "", improvements: [], metrics: null };
    }
}
/**
 * Main UI advice function
 */
export async function analyzeUI(html, url) {
    const aiResult = await generateUIAdviceWithAI(html, url);
    return {
        report: { url, summary: aiResult.summary, improvements: aiResult.improvements },
        aiMetrics: aiResult.metrics,
    };
}
