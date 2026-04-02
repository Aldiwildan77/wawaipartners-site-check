import * as cheerio from "cheerio";
import { fetch } from "undici";
import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";
import { calculateContentMaxTokens } from "../../../utils/ai.js";
/**
 * Extract visible text content from HTML with location context
 */
function extractTextContent(html) {
    const $ = cheerio.load(html);
    // Remove script, style, and other non-visible elements
    $("script, style, noscript, svg").remove();
    // Get text from body
    const text = $("body").text();
    // Clean up whitespace
    return text.replace(/\s+/g, " ").trim().substring(0, env.CONTENT_TEXT_LIMIT);
}
/**
 * Build an HTML path string for an element (e.g. "header > nav > a")
 */
function getElementPath($, el) {
    const parts = [];
    let current = el;
    while (current && current.type === "tag") {
        const tag = current.tagName?.toLowerCase();
        if (!tag || tag === "body" || tag === "html")
            break;
        const id = $(current).attr("id");
        const cls = $(current).attr("class")?.split(/\s+/).filter(Boolean).slice(0, 2).join(".");
        let label = tag;
        if (id)
            label += `#${id}`;
        else if (cls)
            label += `.${cls}`;
        parts.unshift(label);
        current = $(current).parent().get(0) || null;
    }
    return parts.join(" > ") || "body";
}
/**
 * Extract structured text segments with HTML location context
 */
function extractStructuredText(html) {
    const $ = cheerio.load(html);
    $("script, style, noscript, svg").remove();
    const segments = [];
    let totalLength = 0;
    const limit = env.CONTENT_TEXT_LIMIT;
    const textElements = "h1, h2, h3, h4, h5, h6, p, li, a, span, td, th, label, button, figcaption, blockquote, dt, dd, caption";
    $(textElements).each((_, el) => {
        if (totalLength >= limit)
            return false;
        const text = $(el).clone().children().remove().end().text().replace(/\s+/g, " ").trim();
        if (!text || text.length < 3)
            return;
        const path = getElementPath($, el);
        const segment = `[${path}]: ${text}`;
        segments.push(segment);
        totalLength += segment.length;
    });
    return segments.join("\n");
}
/**
 * Check for common placeholder content patterns
 */
function detectPlaceholderContent(text) {
    const issues = [];
    const placeholderPatterns = [
        { pattern: /lorem\s+ipsum/gi, name: "Lorem Ipsum" },
        { pattern: /dolor\s+sit\s+amet/gi, name: "Lorem Ipsum (dolor sit amet)" },
        { pattern: /consectetur\s+adipiscing/gi, name: "Lorem Ipsum (consectetur)" },
    ];
    for (const { pattern, name } of placeholderPatterns) {
        const matches = text.match(pattern);
        if (matches && matches.length > 0) {
            issues.push({
                type: "placeholder",
                severity: "high",
                message: `Found ${matches.length} instance(s) of ${name}`,
                context: matches[0],
            });
        }
    }
    return issues;
}
/**
 * Use OpenRouter API to check content quality
 */
async function checkContentWithAI(html, url) {
    // Strip scripts/styles, keep full HTML structure
    const $stripped = cheerio.load(html);
    $stripped("script, style, noscript, svg").remove();
    const strippedHtml = $stripped.html()?.substring(0, env.CONTENT_TEXT_LIMIT) ?? "";
    if (!strippedHtml || strippedHtml.trim().length < 50) {
        return { issues: [], metrics: null };
    }
    const systemPrompt = `You are an expert proofreader. You detect spelling errors and grammar issues. You are thorough and precise you always include the correction for each issue you find. You always produce valid JSON output and nothing else.`;
    const userPrompt = `Analyze the following HTML content from ${url}. Scripts and styles have been stripped; all visible content, structure, and attributes are preserved.

HTML:
"""
${strippedHtml}
"""

Identify ALL issues across these two categories:
1. **Spelling errors** misspelled words, typos
2. **Grammar issues** subject-verb agreement, tense inconsistency, sentence fragments, run-on sentences

Return ONLY a JSON object (no markdown fences, no extra text) with this exact shape:

{
  "issues": [
    {
      "type": "spelling" | "grammar",
      "severity": "high" | "medium" | "low",
      "message": "Brief description of the issue",
      "context": "The exact problematic text snippet (max 50 chars)",
      "suggestion": "The corrected or recommended replacement",
      "location": "CSS selector or tag path where it appears"
    }
  ]
}

Severity guide:
- high: errors visible in prominent areas (headings, hero, navigation)
- medium: errors visible to users in body content
- low: minor issues in less prominent areas

If no significant issues are found, return {"issues": []}.`;
    const maxTokens = calculateContentMaxTokens(strippedHtml.length);
    logger.info("[content-checker] LLM call starting", {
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
                "HTTP-Referer": url,
                "X-Title": "Wawai SiteCheck - Content Checker",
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
            logger.error("[content-checker] OpenRouter API error", {
                status: response.status,
                duration_ms: llmDuration,
                body: errorBody,
            });
            return { issues: [], metrics: null };
        }
        logger.info("[content-checker] LLM response received", {
            status: response.status,
            duration_ms: llmDuration,
        });
        const data = (await response.json());
        const promptTokens = data.usage?.prompt_tokens ?? 0;
        const completionTokens = data.usage?.completion_tokens ?? 0;
        const totalTokens = data.usage?.total_tokens ?? promptTokens + completionTokens;
        const model = data.model || env.LLM_MODEL;
        logger.info("[content-checker] LLM token usage", {
            model,
            prompt_tokens: promptTokens,
            completion_tokens: completionTokens,
            total_tokens: totalTokens,
        });
        const metrics = { model, promptTokens, completionTokens, totalTokens };
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
            logger.warn("[content-checker] LLM returned empty content", {
                finish_reason: data.choices?.[0]?.finish_reason,
            });
            return { issues: [], metrics };
        }
        // Parse JSON response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            logger.warn("[content-checker] LLM response did not contain valid JSON", {
                content_preview: content.substring(0, 300),
            });
            return { issues: [], metrics };
        }
        let result;
        try {
            result = JSON.parse(jsonMatch[0]);
        }
        catch {
            // LLM occasionally returns invalid JSON (e.g. single-quoted CSS selectors).
            // Log as warning and skip AI issues rather than failing the whole crawl.
            logger.warn("[content-checker] LLM returned unparseable JSON, skipping AI issues", {
                content_preview: jsonMatch[0].substring(0, 200),
            });
            return { issues: [], metrics };
        }
        logger.info("[content-checker] LLM parsed result", {
            issues_found: result.issues?.length ?? 0,
        });
        return { issues: result.issues || [], metrics };
    }
    catch (err) {
        const llmDuration = Date.now() - llmStart;
        logger.error("[content-checker] Error calling OpenRouter", {
            error: err instanceof Error ? err.message : String(err),
            stack: err instanceof Error ? err.stack : undefined,
            duration_ms: llmDuration,
        });
        return { issues: [], metrics: null };
    }
}
/**
 * Main content checker function
 */
export async function checkContent(html, url) {
    const text = extractTextContent(html);
    // Check for placeholder content (fast, no API call)
    const placeholderIssues = detectPlaceholderContent(text);
    // Check content quality with AI (slower, API call)
    const aiResult = await checkContentWithAI(html, url);
    // Combine all issues (deduplicate by context to avoid regex + AI double-reporting the same thing)
    const seenContexts = new Set(placeholderIssues.map((i) => i.context?.toLowerCase()));
    const filteredAiIssues = aiResult.issues.filter((i) => !i.context || !seenContexts.has(i.context.toLowerCase()));
    // Tag every issue with the page URL where it was found
    const allIssues = [...placeholderIssues, ...filteredAiIssues].map((issue) => ({
        ...issue,
        pageUrl: url,
    }));
    const hasPlaceholder = allIssues.some((i) => i.type === "placeholder");
    // Generate summary
    let summary = "No significant issues found.";
    if (allIssues.length > 0) {
        const highCount = allIssues.filter((i) => i.severity === "high").length;
        const mediumCount = allIssues.filter((i) => i.severity === "medium").length;
        const lowCount = allIssues.filter((i) => i.severity === "low").length;
        summary = `Found ${allIssues.length} issue(s): ${highCount} high, ${mediumCount} medium, ${lowCount} low severity.`;
    }
    return {
        report: {
            url,
            issues: allIssues,
            totalIssues: allIssues.length,
            hasPlaceholder,
            summary,
        },
        aiMetrics: aiResult.metrics,
    };
}
