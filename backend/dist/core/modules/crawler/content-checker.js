import * as cheerio from "cheerio";
import { fetch } from "undici";
import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";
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
        { pattern: /\[placeholder\]/gi, name: "Placeholder text" },
        { pattern: /\[your\s+(text|content|name|company)\s+here\]/gi, name: "Placeholder brackets" },
        { pattern: /\{\{[^}]+\}\}/g, name: "Template variables" },
        { pattern: /xxx+/gi, name: "XXX placeholder" },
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
 * Calculate dynamic max_tokens based on input content length
 */
function calculateMaxTokens(contentLength) {
    const estimatedInputTokens = Math.ceil(contentLength / 4);
    const outputTokens = 4000 + Math.ceil(estimatedInputTokens * 0.5);
    return Math.min(outputTokens, env.LLM_MAX_TOKENS);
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
        return [];
    }
    const systemPrompt = `You are an expert content quality checker, proofreader, and web auditor with 15+ years of experience. You detect spelling errors, grammar issues, capitalization problems, awkward phrasing, unprofessional content, and placeholder/template remnants. You are thorough and precise — you always include the correction for each issue you find. You always produce valid JSON output and nothing else.`;
    const userPrompt = `Analyze the following HTML content from ${url}. Scripts and styles have been stripped; all visible content, structure, and attributes (including href, src, alt) are preserved.

HTML:
"""
${strippedHtml}
"""

Identify ALL content quality issues across these categories:
1. **Spelling errors** — misspelled words, typos
2. **Grammar issues** — subject-verb agreement, tense inconsistency, sentence fragments, run-on sentences
3. **Capitalization problems** — inconsistent capitalization, improper title case, all-caps abuse
4. **Awkward phrasing / quality** — unclear sentences, redundant wording, incomplete sentences, vague claims, unprofessional tone
5. **Placeholder content** — Lorem Ipsum text, [placeholder] brackets, {{template variables}}, XXX patterns, AND smart placeholders such as:
   - Generic template email addresses in href attributes (e.g. mailto:contact@mysite.com, mailto:email@example.com, mailto:info@yourcompany.com)
   - Default/fake phone numbers in href or visible text (e.g. tel:123-456-7890, tel:000-000-0000, (123) 456-7890)
   - Links pointing to theme demo or template sites (e.g. href containing "websitedemos.net", "themeforest.net", "demo.", "themename", "wptheme")
   - Obviously unfinished or truncated text (headings or sentences that end mid-thought)

Return ONLY a JSON object (no markdown fences, no extra text) with this exact shape:

{
  "issues": [
    {
      "type": "spelling" | "grammar" | "placeholder" | "quality",
      "severity": "high" | "medium" | "low",
      "message": "Brief description of the issue",
      "context": "The exact problematic text snippet (max 50 chars)",
      "suggestion": "The corrected or recommended replacement",
      "location": "CSS selector or tag path where it appears (e.g. footer a[href='mailto:contact@mysite.com'])"
    }
  ]
}

Severity guide:
- high: broken functionality (wrong contact info, demo links, incomplete headings) or content that damages trust
- medium: grammar/spelling errors visible to users, awkward phrasing in prominent areas
- low: minor polish issues, style inconsistencies

If no significant issues are found, return {"issues": []}.`;
    const maxTokens = calculateMaxTokens(strippedHtml.length);
    logger.info("[content-checker] LLM call starting", {
        model: env.LLM_MODEL,
        temperature: env.LLM_TEMPERATURE,
        max_tokens: maxTokens,
        reasoning_effort: env.LLM_REASONING_EFFORT,
        input_chars: strippedHtml.length,
        estimated_input_tokens: Math.ceil(strippedHtml.length / 4),
        url,
    });
    logger.debug("[content-checker] LLM system prompt", { system_prompt: systemPrompt });
    logger.debug("[content-checker] LLM user prompt", { user_prompt: userPrompt });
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
            return [];
        }
        logger.info("[content-checker] LLM response received", {
            status: response.status,
            duration_ms: llmDuration,
        });
        const data = (await response.json());
        logger.info("[content-checker] LLM token usage", {
            model: data.model,
            prompt_tokens: data.usage?.prompt_tokens,
            completion_tokens: data.usage?.completion_tokens,
            total_tokens: data.usage?.total_tokens,
        });
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
            logger.warn("[content-checker] LLM returned empty content", {
                finish_reason: data.choices?.[0]?.finish_reason,
            });
            return [];
        }
        logger.debug("[content-checker] LLM raw response content", { content });
        // Parse JSON response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            logger.warn("[content-checker] LLM response did not contain valid JSON", {
                content_preview: content.substring(0, 300),
            });
            return [];
        }
        const result = JSON.parse(jsonMatch[0]);
        logger.info("[content-checker] LLM parsed result", { issues_found: result.issues?.length ?? 0 });
        return result.issues || [];
    }
    catch (err) {
        const llmDuration = Date.now() - llmStart;
        logger.error("[content-checker] Error calling OpenRouter", {
            error: err instanceof Error ? err.message : String(err),
            stack: err instanceof Error ? err.stack : undefined,
            duration_ms: llmDuration,
        });
        return [];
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
    const aiIssues = await checkContentWithAI(html, url);
    // Combine all issues (deduplicate by context to avoid regex + AI double-reporting the same thing)
    const seenContexts = new Set(placeholderIssues.map((i) => i.context?.toLowerCase()));
    const filteredAiIssues = aiIssues.filter((i) => !i.context || !seenContexts.has(i.context.toLowerCase()));
    const allIssues = [...placeholderIssues, ...filteredAiIssues];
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
        url,
        issues: allIssues,
        totalIssues: allIssues.length,
        hasPlaceholder,
        summary,
    };
}
