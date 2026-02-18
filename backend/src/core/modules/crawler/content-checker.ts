import * as cheerio from "cheerio";
import { fetch } from "undici";
import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";

export interface ContentIssue {
  type: "spelling" | "grammar" | "placeholder";
  severity: "low" | "medium" | "high";
  message: string;
  context?: string;
}

export interface ContentCheckReport {
  url: string;
  issues: ContentIssue[];
  totalIssues: number;
  hasPlaceholder: boolean;
  summary: string;
}

/**
 * Extract visible text content from HTML
 */
function extractTextContent(html: string): string {
  const $ = cheerio.load(html);

  // Remove script, style, and other non-visible elements
  $("script, style, noscript, svg").remove();

  // Get text from body
  const text = $("body").text();

  // Clean up whitespace
  return text.replace(/\s+/g, " ").trim().substring(0, 8000); // Limit to 8000 chars to avoid token limits
}

/**
 * Check for common placeholder content patterns
 */
function detectPlaceholderContent(text: string): ContentIssue[] {
  const issues: ContentIssue[] = [];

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
 * Use OpenRouter API to check content quality
 */
async function checkContentWithAI(text: string, url: string): Promise<ContentIssue[]> {
  if (!text || text.trim().length < 50) {
    return [];
  }

  const prompt = `You are a content quality checker for websites. Analyze the following website text and identify:
1. Spelling errors (if any)
2. Grammar issues (if any)
3. Any unprofessional or low-quality content

Text to analyze:
"""
${text}
"""

Return your analysis in JSON format with an array of issues. Each issue should have:
- type: "spelling" | "grammar" | "quality"
- severity: "low" | "medium" | "high"
- message: brief description of the issue
- context: the problematic text snippet (max 50 chars)

If no significant issues found, return an empty array.

Example:
{
  "issues": [
    {
      "type": "spelling",
      "severity": "medium",
      "message": "Misspelled word 'occured' should be 'occurred'",
      "context": "an error occured"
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
        model: "anthropic/claude-3.5-haiku", // Fast and cost-effective
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3,
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      logger.error("[content-checker] OpenRouter API error", { status: response.status });
      return [];
    }

    const data = (await response.json()) as any;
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
  } catch (err) {
    logger.error("[content-checker] Error calling OpenRouter", err as Error);
    return [];
  }
}

/**
 * Main content checker function
 */
export async function checkContent(html: string, url: string): Promise<ContentCheckReport> {
  const text = extractTextContent(html);

  // Check for placeholder content (fast, no API call)
  const placeholderIssues = detectPlaceholderContent(text);

  // Check content quality with AI (slower, API call)
  const aiIssues = await checkContentWithAI(text, url);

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
