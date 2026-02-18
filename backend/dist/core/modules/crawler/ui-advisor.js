import * as cheerio from "cheerio";
import { fetch } from "undici";
import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";
/**
 * Extract rich UI-relevant context from HTML, including visible text and layout signals
 */
function extractUIContext(html, url) {
    const $ = cheerio.load(html);
    // --- Structural signals ---
    const hasViewport = $('meta[name="viewport"]').length > 0;
    const viewportContent = $('meta[name="viewport"]').attr("content") || "none";
    const title = $("title").text().trim().substring(0, 120);
    const metaDesc = $('meta[name="description"]').attr("content")?.trim().substring(0, 200) || "none";
    // --- Layout signals ---
    const usesTableLayout = $("table").length > 3 &&
        ($("table td[width]").length > 0 || $("table[width]").length > 0 || $("center").length > 2);
    const hasFlexbox = html.includes("display: flex") || html.includes("display:flex") || html.includes("flexbox");
    const hasGrid = html.includes("display: grid") || html.includes("display:grid");
    const hasInlineStyles = $("[style]").length;
    const hasMediaQueries = html.includes("@media");
    const hasExternalCSS = $('link[rel="stylesheet"]').length;
    // --- Heading structure ---
    const h1Texts = $("h1")
        .map((_, el) => $(el).text().trim())
        .get()
        .slice(0, 3);
    const h2Texts = $("h2")
        .map((_, el) => $(el).text().trim())
        .get()
        .slice(0, 5);
    const h3Texts = $("h3")
        .map((_, el) => $(el).text().trim())
        .get()
        .slice(0, 4);
    // --- Navigation ---
    const navLinks = $("nav a, header a, #nav a, #menu a, .nav a, .menu a")
        .map((_, el) => $(el).text().trim())
        .get()
        .filter(Boolean)
        .slice(0, 12);
    // --- Visible body text (first ~1500 chars) ---
    $("script, style, noscript, head").remove();
    const bodyText = $("body").text().replace(/\s+/g, " ").trim().substring(0, 1500);
    // --- Images ---
    const totalImages = $("img").length;
    const imagesWithAlt = $("img[alt]").length;
    const imagesWithSrc = $("img[src]").length;
    const lazyImages = $("img[loading='lazy']").length;
    // --- Forms ---
    const forms = $("form").length;
    const inputs = $("input, textarea, select").length;
    const labels = $("label").length;
    // --- CTAs and contact signals ---
    const buttons = $("button, input[type='submit'], a.btn, .btn, .button, .cta").length;
    const phonePattern = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g;
    const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const fullText = $("body").text();
    const phoneNumbers = fullText.match(phonePattern) || [];
    const emails = fullText.match(emailPattern) || [];
    // --- Trust signals ---
    const hasTestimonials = html.toLowerCase().includes("testimonial") ||
        html.toLowerCase().includes("review") ||
        html.toLowerCase().includes("rating");
    const hasSocialLinks = $('a[href*="facebook"], a[href*="twitter"], a[href*="instagram"], a[href*="linkedin"]').length >
        0;
    const hasCopyright = html.toLowerCase().includes("copyright") || html.toLowerCase().includes("©");
    const hasSSL = url.startsWith("https://");
    // --- Semantic structure ---
    const semanticTags = {
        header: $("header").length > 0,
        footer: $("footer").length > 0,
        main: $("main").length > 0,
        nav: $("nav").length > 0,
        article: $("article").length > 0,
        section: $("section").length > 0,
        aside: $("aside").length > 0,
    };
    // --- Footer text sample ---
    const footerText = $("footer").text().replace(/\s+/g, " ").trim().substring(0, 300);
    // --- Hero / above-the-fold detection ---
    const hasHeroImage = $("img").first().length > 0 ||
        html.toLowerCase().includes("hero") ||
        html.toLowerCase().includes("banner");
    const hasSlider = html.toLowerCase().includes("slider") ||
        html.toLowerCase().includes("carousel") ||
        html.toLowerCase().includes("swiper");
    const context = {
        url,
        title,
        metaDescription: metaDesc,
        layout: {
            usesTableLayout,
            hasFlexbox,
            hasGrid,
            hasMediaQueries,
            hasExternalCSS,
            inlineStyleCount: hasInlineStyles,
            hasHeroImage,
            hasSlider,
        },
        responsive: {
            hasViewportMeta: hasViewport,
            viewportContent,
        },
        headings: {
            h1Count: $("h1").length,
            h1Text: h1Texts,
            h2Count: $("h2").length,
            h2Text: h2Texts,
            h3Count: $("h3").length,
            h3Text: h3Texts,
        },
        navigation: {
            hasNavElement: $("nav").length > 0,
            navLinkCount: navLinks.length,
            navLinks,
        },
        images: {
            total: totalImages,
            withAlt: imagesWithAlt,
            withoutAlt: totalImages - imagesWithAlt,
            withSrc: imagesWithSrc,
            lazyLoaded: lazyImages,
        },
        forms: {
            count: forms,
            inputs,
            labels,
            hasLabelsForAllInputs: labels >= inputs,
        },
        cta: {
            buttonCount: buttons,
            phoneNumbers: [...new Set(phoneNumbers)].slice(0, 3),
            emailAddresses: [...new Set(emails)].slice(0, 3),
        },
        trust: {
            hasTestimonials,
            hasSocialLinks,
            hasCopyright,
            hasSSL,
        },
        semanticHTML: semanticTags,
        footerSample: footerText,
        bodyTextSample: bodyText,
    };
    return JSON.stringify(context, null, 2);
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
 * Use OpenRouter API to generate detailed UI/UX advice
 */
async function generateUIAdviceWithAI(context, url) {
    const systemPrompt = `You are a senior UI/UX consultant and web design expert with 15+ years of experience reviewing websites across industries. You give direct, specific, actionable feedback — not generic advice. You write like a real expert who has seen thousands of sites.

Your reviews are balanced: you acknowledge what works well before diving into issues. You tailor feedback to the site's industry and audience. You always produce valid JSON output and nothing else.`;
    const userPrompt = `Analyze the following extracted data from the website at ${url}:

<site_data>
${context}
</site_data>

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

For each issue found, write a detailed, specific paragraph explaining:
- What exactly is wrong and why it matters for this type of site
- The real-world impact on users and conversions
- Concrete steps to fix it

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
      "detail": "2-4 sentence paragraph explaining the specific problem, its impact, and why it matters for this site's industry and audience. Be specific — reference actual content from the site where possible.",
      "recommendation": "Concrete, actionable steps to fix this. Be specific — mention specific technologies, patterns, or techniques where relevant."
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
- Output valid JSON only — no markdown, no explanation outside the JSON`;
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
                max_tokens: calculateMaxTokens(context.length),
                ...(env.LLM_REASONING_EFFORT !== "none" && {
                    reasoning: { effort: env.LLM_REASONING_EFFORT },
                }),
            }),
        });
        if (!response.ok) {
            logger.error("[ui-advisor] OpenRouter API error", { status: response.status });
            return { advice: [], quickWins: [], executiveSummary: "" };
        }
        const data = (await response.json());
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
            return { advice: [], quickWins: [], executiveSummary: "" };
        }
        // Parse JSON response — strip markdown code fences if present
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) || content.match(/(\{[\s\S]*\})/);
        if (!jsonMatch) {
            return { advice: [], quickWins: [], executiveSummary: "" };
        }
        const raw = jsonMatch[1] || jsonMatch[0];
        const result = JSON.parse(raw);
        return {
            advice: result.advice || [],
            quickWins: result.quickWins || [],
            executiveSummary: result.executiveSummary || "",
        };
    }
    catch (err) {
        logger.error("[ui-advisor] Error calling OpenRouter", err);
        return { advice: [], quickWins: [], executiveSummary: "" };
    }
}
/**
 * Quick deterministic checks (no AI) for critical issues
 */
function performQuickUIChecks(html) {
    const $ = cheerio.load(html);
    const advice = [];
    if ($('meta[name="viewport"]').length === 0) {
        advice.push({
            device: "mobile",
            category: "responsive",
            severity: "high",
            issue: "Missing viewport meta tag",
            detail: "Without a viewport meta tag, mobile browsers render the page at desktop width and scale it down, making text tiny and the site nearly unusable on phones. This is a fundamental mobile requirement.",
            recommendation: "Add <meta name='viewport' content='width=device-width, initial-scale=1'> inside <head> immediately.",
        });
    }
    const imagesWithoutAlt = $("img:not([alt])").length;
    if (imagesWithoutAlt > 0) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "high",
            issue: `${imagesWithoutAlt} image(s) missing alt attributes`,
            detail: `${imagesWithoutAlt} image(s) have no alt text, making them invisible to screen readers and failing WCAG 2.1 accessibility standards. Search engines also use alt text to understand image content.`,
            recommendation: "Add descriptive alt text to every <img>. For decorative images use alt=''. For content images describe what the image shows.",
        });
    }
    const h1Count = $("h1").length;
    if (h1Count > 1) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "low",
            issue: `Multiple H1 headings (${h1Count} found)`,
            detail: "Having multiple H1 tags confuses both search engines (which use the H1 to understand the page topic) and screen reader users who rely on heading structure to navigate.",
            recommendation: "Use exactly one H1 per page — typically the main page title or hero headline. Convert the others to H2 or H3.",
        });
    }
    else if (h1Count === 0) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "medium",
            issue: "No H1 heading found",
            detail: "A missing H1 tag means the page has no clear primary topic signal for search engines or assistive technologies. It also weakens the visual hierarchy for sighted users.",
            recommendation: "Add one H1 heading that clearly states the page's main topic or value proposition.",
        });
    }
    const inputs = $("input[type='text'], input[type='email'], input[type='password'], textarea").length;
    const labels = $("label").length;
    if (inputs > 0 && labels < inputs) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "medium",
            issue: "Form inputs missing labels",
            detail: "Form fields without visible <label> elements are inaccessible to screen reader users and fail WCAG 2.1 Level A. Placeholder text alone is not a substitute — it disappears when the user starts typing.",
            recommendation: "Add a <label for='inputId'> for every form input. If you must hide them visually, use a visually-hidden CSS class rather than removing them from the DOM.",
        });
    }
    return advice;
}
/**
 * Main UI advice function
 */
export async function analyzeUI(html, url) {
    const quickAdvice = performQuickUIChecks(html);
    const context = extractUIContext(html, url);
    const aiResult = await generateUIAdviceWithAI(context, url);
    logger.info("[ui-advisor] Quick checks found", { count: quickAdvice.length });
    logger.info("[ui-advisor] AI generated advice", { count: aiResult.advice.length });
    // Merge: quick checks first, then AI (deduplicate by issue title)
    const seenIssues = new Set(quickAdvice.map((a) => a.issue.toLowerCase()));
    const deduplicatedAiAdvice = aiResult.advice.filter((a) => !seenIssues.has(a.issue.toLowerCase()));
    const allAdvice = [...quickAdvice, ...deduplicatedAiAdvice];
    const desktopIssues = allAdvice.filter((a) => a.device === "desktop").length;
    const mobileIssues = allAdvice.filter((a) => a.device === "mobile").length;
    const tabletIssues = allAdvice.filter((a) => a.device === "tablet").length;
    const highCount = allAdvice.filter((a) => a.severity === "high").length;
    const mediumCount = allAdvice.filter((a) => a.severity === "medium").length;
    const lowCount = allAdvice.filter((a) => a.severity === "low").length;
    const summary = allAdvice.length === 0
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
