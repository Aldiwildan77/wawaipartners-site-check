import * as cheerio from "cheerio";
import { fetch } from "undici";
import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";

export interface UIAdviceItem {
  device: "desktop" | "mobile" | "tablet" | "general";
  category:
    | "layout"
    | "navigation"
    | "typography"
    | "accessibility"
    | "performance"
    | "responsive"
    | "ux"
    | "visual_design"
    | "content"
    | "trust"
    | "cta";
  severity: "low" | "medium" | "high";
  issue: string;
  detail: string;
  recommendation: string;
  codeExample?: string;
}

export interface UIAdviceReport {
  url: string;
  advice: UIAdviceItem[];
  quickWins: string[];
  executiveSummary: string;
  totalAdvice: number;
  desktopIssues: number;
  mobileIssues: number;
  tabletIssues: number;
  summary: string;
}

/**
 * Calculate dynamic max_tokens based on input content length
 */
function calculateMaxTokens(contentLength: number): number {
  const estimatedInputTokens = Math.ceil(contentLength / 4);
  const outputTokens = 4000 + Math.ceil(estimatedInputTokens * 0.5);
  return Math.min(outputTokens, env.LLM_MAX_TOKENS);
}

/**
 * Use OpenRouter API to generate detailed UI/UX advice
 */
async function generateUIAdviceWithAI(
  html: string,
  url: string,
): Promise<{
  advice: UIAdviceItem[];
  quickWins: string[];
  executiveSummary: string;
}> {
  // Strip scripts/styles, keep full HTML structure
  const $stripped = cheerio.load(html);
  $stripped("script, style, noscript, svg").remove();
  const strippedHtml = $stripped.html()?.substring(0, 80000) ?? "";

  const systemPrompt = `You are a senior UI/UX consultant and web design expert with 15+ years of experience reviewing websites across industries. You give direct, specific, actionable feedback — not generic advice. You write like a real expert who has seen thousands of sites.

Your reviews are balanced: you acknowledge what works well before diving into issues. You tailor feedback to the site's industry and audience. You always produce valid JSON output and nothing else.`;

  const userPrompt = `Analyze the following HTML from the website at ${url}. Scripts and styles have been stripped; all visible content, structure, and attributes are preserved.

<site_html>
${strippedHtml}
</site_html>

Try to infer the industry and target audience from the site content, and tailor your feedback accordingly.

Provide a thorough, expert-level review covering these areas (only include sections where you find real issues):

1. **Layout & Structure** — Is the layout modern? Does it use tables (1990s/2000s)? Is content organized well with a hero, services, CTA sections?
2. **Visual Design** — Color palette, typography hierarchy, whitespace, imagery. Does it look professional and trustworthy for its industry?
3. **Content Presentation** — Is content digestible? Are there walls of text? Is the hierarchy clear?
4. **Navigation** — Is the nav clear, sticky/accessible, does it match user expectations for the industry?
5. **Mobile & Responsiveness** — Viewport meta, responsive layout, touch targets, readable text on small screens.
6. **Accessibility** — Alt text, form labels, heading hierarchy, semantic HTML, color contrast signals.
7. **Trust Signals** — Testimonials, certifications, social proof, contact info visibility, SSL.
8. **CTA & Contact** — Is it easy to take the next step? Are calls-to-action prominent?
9. **Performance signals** — Lazy loading, external resources, image optimization clues.

For each issue found, provide:
- A detailed explanation of what is wrong and why it matters for this specific site
- The real-world impact on users and conversions
- Concrete steps to fix it
- A code example showing exactly what to change — include the BEFORE snippet from the actual page HTML and the AFTER corrected version

Return ONLY a JSON object (no markdown fences, no extra text) with this exact shape:

{
  "executiveSummary": "2-3 sentence honest summary of the site's overall state and biggest opportunity. Mention what the site does well before stating the key areas for improvement.",
  "quickWins": [
    "Short, specific action item that can be done today — be concrete (e.g. 'Fix 3 spelling errors on homepage: speciallizing → specializing')",
    "..."
  ],
  "advice": [
    {
      "device": "general",
      "category": "layout",
      "severity": "high",
      "issue": "Short title of the problem",
      "detail": "2-4 sentence paragraph explaining the specific problem, its impact, and why it matters for this site's industry and audience. Reference actual elements or text from the site.",
      "recommendation": "Concrete, actionable steps to fix this. Be specific — mention exact selectors, attributes, or techniques.",
      "codeExample": "// BEFORE (from the page):\n<img src=\"logo.png\">\n\n// AFTER (fixed):\n<img src=\"logo.png\" alt=\"Acme Corp - Commercial Construction\">"
    }
  ]
}

Rules:
- device: "desktop" | "mobile" | "tablet" | "general"
- category: "layout" | "navigation" | "typography" | "accessibility" | "performance" | "responsive" | "ux" | "visual_design" | "content" | "trust" | "cta"
- severity: "high" (conversion/trust killing), "medium" (meaningful improvement), "low" (polish)
- Include 10–18 advice items covering the most impactful issues
- Include 3–6 quick wins
- The executiveSummary should be honest, direct, and balanced — not generic
- Reference actual site data (title, headings, nav links, body text) when relevant to make feedback specific
- codeExample MUST be included for every advice item. Use real HTML/CSS/JS snippets from the page — show a BEFORE and AFTER. For CSS fixes, show the CSS rule. For missing attributes, show the corrected element. Use \\n for line breaks within the JSON string.
- Output valid JSON only — no markdown, no explanation outside the JSON`;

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
  logger.debug("[ui-advisor] LLM system prompt", { system_prompt: systemPrompt });
  logger.debug("[ui-advisor] LLM user prompt", { user_prompt: userPrompt });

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
      return { advice: [], quickWins: [], executiveSummary: "" };
    }

    logger.info("[ui-advisor] LLM response received", {
      status: response.status,
      duration_ms: llmDuration,
    });

    const data = (await response.json()) as any;

    logger.info("[ui-advisor] LLM token usage", {
      model: data.model,
      prompt_tokens: data.usage?.prompt_tokens,
      completion_tokens: data.usage?.completion_tokens,
      total_tokens: data.usage?.total_tokens,
    });

    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      logger.warn("[ui-advisor] LLM returned empty content", {
        finish_reason: data.choices?.[0]?.finish_reason,
      });
      return { advice: [], quickWins: [], executiveSummary: "" };
    }

    logger.debug("[ui-advisor] LLM raw response content", { content });

    // Parse JSON response — strip markdown code fences if present
    const jsonMatch =
      content.match(/```(?:json)?\s*([\s\S]*?)```/) || content.match(/(\{[\s\S]*\})/);
    if (!jsonMatch) {
      logger.warn("[ui-advisor] LLM response did not contain valid JSON", {
        content_preview: content.substring(0, 300),
      });
      return { advice: [], quickWins: [], executiveSummary: "" };
    }

    const raw = jsonMatch[1] || jsonMatch[0];
    const result = JSON.parse(raw);

    logger.info("[ui-advisor] LLM parsed result", {
      advice_count: result.advice?.length ?? 0,
      quick_wins_count: result.quickWins?.length ?? 0,
      has_executive_summary: Boolean(result.executiveSummary),
    });

    return {
      advice: result.advice || [],
      quickWins: result.quickWins || [],
      executiveSummary: result.executiveSummary || "",
    };
  } catch (err) {
    const llmDuration = Date.now() - llmStart;
    logger.error("[ui-advisor] Error calling OpenRouter", {
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
      duration_ms: llmDuration,
    });
    return { advice: [], quickWins: [], executiveSummary: "" };
  }
}

/**
 * Quick deterministic checks (no AI) for critical issues
 */
function performQuickUIChecks(html: string): UIAdviceItem[] {
  const $ = cheerio.load(html);
  const advice: UIAdviceItem[] = [];

  if ($('meta[name="viewport"]').length === 0) {
    advice.push({
      device: "mobile",
      category: "responsive",
      severity: "high",
      issue: "Missing viewport meta tag",
      detail:
        "Without a viewport meta tag, mobile browsers render the page at desktop width and scale it down, making text tiny and the site nearly unusable on phones. This is a fundamental mobile requirement.",
      recommendation:
        "Add the viewport meta tag inside <head> immediately.",
      codeExample:
        "<!-- BEFORE: missing from <head> -->\n\n<!-- AFTER: add this line inside <head> -->\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
    });
  }

  const imagesWithoutAlt = $("img:not([alt])").length;
  if (imagesWithoutAlt > 0) {
    // Collect up to 3 example src values for illustration
    const exampleSrcs: string[] = [];
    $("img:not([alt])").each((_, el) => {
      if (exampleSrcs.length < 3) {
        const src = $(el).attr("src") || "image.png";
        exampleSrcs.push(src.split("/").pop() || src);
      }
    });
    const examples = exampleSrcs
      .map((src) => `<img src="${src}">  →  <img src="${src}" alt="Describe the image here">`)
      .join("\n");
    advice.push({
      device: "general",
      category: "accessibility",
      severity: "high",
      issue: `${imagesWithoutAlt} image(s) missing alt attributes`,
      detail: `${imagesWithoutAlt} image(s) have no alt text, making them invisible to screen readers and failing WCAG 2.1 accessibility standards. Search engines also use alt text to understand image content.`,
      recommendation:
        "Add descriptive alt text to every <img>. For decorative images use alt=''. For content images describe what the image shows.",
      codeExample: `<!-- BEFORE (found on page): -->\n${exampleSrcs.map((src) => `<img src="${src}">`).join("\n")}\n\n<!-- AFTER (add meaningful alt text): -->\n${examples}`,
    });
  }

  const h1Count = $("h1").length;
  if (h1Count > 1) {
    const h1Texts = $("h1")
      .map((_, el) => `<h1>${$(el).text().trim().substring(0, 60)}</h1>`)
      .get()
      .join("\n");
    advice.push({
      device: "general",
      category: "accessibility",
      severity: "low",
      issue: `Multiple H1 headings (${h1Count} found)`,
      detail:
        "Having multiple H1 tags confuses both search engines (which use the H1 to understand the page topic) and screen reader users who rely on heading structure to navigate.",
      recommendation:
        "Use exactly one H1 per page — typically the main page title or hero headline. Convert the others to H2 or H3.",
      codeExample: `<!-- BEFORE: ${h1Count} H1s found on page -->\n${h1Texts}\n\n<!-- AFTER: keep only the primary H1, demote others -->\n${$("h1").first().text().trim().substring(0, 60) ? `<h1>${$("h1").first().text().trim().substring(0, 60)}</h1>` : "<h1>Main Page Title</h1>"}\n<!-- remaining headings should use <h2> or <h3> -->`,
    });
  } else if (h1Count === 0) {
    advice.push({
      device: "general",
      category: "accessibility",
      severity: "medium",
      issue: "No H1 heading found",
      detail:
        "A missing H1 tag means the page has no clear primary topic signal for search engines or assistive technologies. It also weakens the visual hierarchy for sighted users.",
      recommendation:
        "Add one H1 heading that clearly states the page's main topic or value proposition.",
      codeExample:
        "<!-- BEFORE: no H1 on page -->\n\n<!-- AFTER: add a single H1 as the primary page heading -->\n<h1>Your Main Page Title or Value Proposition</h1>",
    });
  }

  const inputs = $(
    "input[type='text'], input[type='email'], input[type='password'], textarea",
  ).length;
  const labels = $("label").length;
  if (inputs > 0 && labels < inputs) {
    const exampleInput = $("input[type='text'], input[type='email']").first();
    const exampleId = exampleInput.attr("id") || "email";
    const examplePlaceholder = exampleInput.attr("placeholder") || "Enter your email";
    advice.push({
      device: "general",
      category: "accessibility",
      severity: "medium",
      issue: "Form inputs missing labels",
      detail:
        "Form fields without visible <label> elements are inaccessible to screen reader users and fail WCAG 2.1 Level A. Placeholder text alone is not a substitute — it disappears when the user starts typing.",
      recommendation:
        "Add a <label for='inputId'> for every form input. If you must hide them visually, use a visually-hidden CSS class rather than removing them from the DOM.",
      codeExample:
        `<!-- BEFORE: input with no label -->\n<input type="email" id="${exampleId}" placeholder="${examplePlaceholder}">\n\n<!-- AFTER: paired label + input -->\n<label for="${exampleId}">${examplePlaceholder.replace(/enter\s*/i, "") || "Email address"}</label>\n<input type="email" id="${exampleId}" placeholder="${examplePlaceholder}">`,
    });
  }

  return advice;
}

/**
 * Main UI advice function
 */
export async function analyzeUI(html: string, url: string): Promise<UIAdviceReport> {
  const quickAdvice = performQuickUIChecks(html);
  const aiResult = await generateUIAdviceWithAI(html, url);

  logger.info("[ui-advisor] Quick checks found", { count: quickAdvice.length });
  logger.info("[ui-advisor] AI generated advice", { count: aiResult.advice.length });

  // Merge: quick checks first, then AI (deduplicate by issue title)
  const seenIssues = new Set(quickAdvice.map((a) => a.issue.toLowerCase()));
  const deduplicatedAiAdvice = aiResult.advice.filter(
    (a) => !seenIssues.has(a.issue.toLowerCase()),
  );
  const allAdvice = [...quickAdvice, ...deduplicatedAiAdvice];

  const desktopIssues = allAdvice.filter((a) => a.device === "desktop").length;
  const mobileIssues = allAdvice.filter((a) => a.device === "mobile").length;
  const tabletIssues = allAdvice.filter((a) => a.device === "tablet").length;

  const highCount = allAdvice.filter((a) => a.severity === "high").length;
  const mediumCount = allAdvice.filter((a) => a.severity === "medium").length;
  const lowCount = allAdvice.filter((a) => a.severity === "low").length;

  const summary =
    allAdvice.length === 0
      ? "No significant UI/UX issues found."
      : `Found ${allAdvice.length} UX recommendation(s): ${highCount} high priority, ${mediumCount} medium, ${lowCount} low.`;

  return {
    url,
    advice: allAdvice,
    quickWins: aiResult.quickWins,
    executiveSummary: aiResult.executiveSummary,
    totalAdvice: allAdvice.length,
    desktopIssues,
    mobileIssues,
    tabletIssues,
    summary,
  };
}
