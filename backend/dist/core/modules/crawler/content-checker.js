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
    const structuredText = extractStructuredText(html);
    if (!structuredText || structuredText.trim().length < 50) {
        return [];
    }
    const systemPrompt = `You are an expert content quality checker and proofreader for websites. You detect spelling errors, grammar issues, capitalization problems, awkward phrasing, and unprofessional content. You are thorough and precise — you always include the correction for each issue you find. You always produce valid JSON output and nothing else.`;
    const userPrompt = `Analyze the following website text from ${url}. Each line is formatted as [HTML location]: text content.

Text to analyze:
"""
${structuredText}
"""

Identify all content quality issues:
1. **Spelling errors** — misspelled words, typos
2. **Grammar issues** — subject-verb agreement, tense inconsistency, sentence fragments
3. **Capitalization problems** — inconsistent capitalization, improper title case, all-caps abuse
4. **Awkward phrasing** — unclear sentences, run-on sentences, redundant wording
5. **Unprofessional content** — overly casual tone, vague claims, filler text

Return ONLY a JSON object (no markdown fences, no extra text) with an array of issues. Each issue should have:
- type: "spelling" | "grammar" | "quality"
- severity: "low" | "medium" | "high"
- message: brief description of the issue
- context: the problematic text snippet (max 50 chars)
- suggestion: the corrected version of the problematic text
- location: the HTML path where the issue was found (from the [location] prefix)

If no significant issues are found, return {"issues": []}.

Example:
{
  "issues": [
    {
      "type": "spelling",
      "severity": "medium",
      "message": "Misspelled word 'occured' should be 'occurred'",
      "context": "an error occured",
      "suggestion": "an error occurred",
      "location": "main > section.hero > p"
    },
    {
      "type": "grammar",
      "severity": "low",
      "message": "Inconsistent capitalization: 'our Services' should be 'our services' or 'Our Services'",
      "context": "learn about our Services",
      "suggestion": "learn about our services",
      "location": "main > section.about > p"
    }
  ]
}`;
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
                max_tokens: calculateMaxTokens(structuredText.length),
                ...(env.LLM_REASONING_EFFORT !== "none" && {
                    reasoning: { effort: env.LLM_REASONING_EFFORT },
                }),
            }),
        });
        if (!response.ok) {
            logger.error("[content-checker] OpenRouter API error", { status: response.status });
            return [];
        }
        const data = (await response.json());
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
            return [];
        }
        // Parse JSON response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            return [];
        }
        const result = JSON.parse(jsonMatch[0]);
        return result.issues || [];
    }
    catch (err) {
        logger.error("[content-checker] Error calling OpenRouter", err);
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
    // Combine all issues
    const allIssues = [...placeholderIssues, ...aiIssues];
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
        hasPlaceholder: placeholderIssues.length > 0,
        summary,
    };
}
