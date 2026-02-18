import * as cheerio from "cheerio";
import { fetch } from "undici";
import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";
/**
 * Extract UI-relevant information from HTML
 */
function extractUIContext(html) {
    const $ = cheerio.load(html);
    const context = {
        hasViewportMeta: $('meta[name="viewport"]').length > 0,
        viewportContent: $('meta[name="viewport"]').attr("content") || "none",
        title: $("title").text().substring(0, 100),
        headings: {
            h1: $("h1").length,
            h2: $("h2").length,
            h3: $("h3").length,
        },
        navigation: {
            navElements: $("nav").length,
            menuItems: $("nav a, header a").length,
        },
        forms: {
            total: $("form").length,
            inputs: $("input").length,
            labels: $("label").length,
            buttons: $("button").length,
        },
        images: {
            total: $("img").length,
            withAlt: $("img[alt]").length,
            withoutAlt: $("img:not([alt])").length,
        },
        links: {
            total: $("a").length,
            withoutText: $("a:not(:has(*))").filter((_, el) => !$(el).text().trim()).length,
        },
        semanticHTML: {
            hasHeader: $("header").length > 0,
            hasFooter: $("footer").length > 0,
            hasMain: $("main").length > 0,
            hasNav: $("nav").length > 0,
        },
        responsiveElements: {
            hasMediaQueries: html.includes("@media"),
            hasFlexbox: html.includes("display: flex") || html.includes("display:flex"),
            hasGrid: html.includes("display: grid") || html.includes("display:grid"),
        },
    };
    // Get a sample of the HTML structure (first 3000 chars of body)
    const bodyHtml = $("body").html()?.substring(0, 3000) || "";
    return JSON.stringify(context, null, 2) + "\n\nSample HTML:\n" + bodyHtml;
}
/**
 * Use OpenRouter API to generate UI/UX advice
 */
async function generateUIAdviceWithAI(context, url) {
    const prompt = `You are a UX/UI expert reviewing a website. Analyze the following HTML structure and metadata, then provide actionable UX advice for different devices (desktop, mobile, tablet).

Context:
${context}

Provide specific, actionable advice for improving the user experience across different devices. Focus on:
1. **Mobile UX** - Touch targets, viewport, mobile navigation, text readability
2. **Desktop UX** - Layout, whitespace, navigation patterns
3. **Tablet UX** - Hybrid considerations, orientation handling
4. **Accessibility** - ARIA labels, semantic HTML, image alt text, form labels
5. **General UX** - Navigation clarity, content hierarchy, user flow

Return your analysis as a JSON array of advice items. Each item should have:
- device: "desktop" | "mobile" | "tablet" | "general"
- category: "layout" | "navigation" | "typography" | "accessibility" | "performance" | "responsive" | "ux"
- severity: "low" | "medium" | "high"
- issue: brief description of the problem
- recommendation: specific actionable advice

Example:
{
  "advice": [
    {
      "device": "mobile",
      "category": "accessibility",
      "severity": "high",
      "issue": "Missing viewport meta tag",
      "location": "<head>...</head>",
      "recommendation": "Add <meta name='viewport' content='width=device-width, initial-scale=1'> to ensure proper mobile rendering"
    },
    {
      "device": "general",
      "category": "accessibility",
      "severity": "medium",
      "issue": "Images missing alt attributes",
      "location": "<img src='...' />",
      "recommendation": "Add descriptive alt text to all images for screen reader accessibility"
    }
  ]
}

Focus on real issues found in the provided context. Limit to max 8 most important issues.`;
    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
                "Content-Type": "application/json",
                "HTTP-Referer": url,
                "X-Title": "Wawai SiteCheck - UI Advisor",
            },
            body: JSON.stringify({
                model: "anthropic/claude-3.5-haiku", // Fast and cost-effective
                messages: [
                    {
                        role: "user",
                        content: prompt,
                    },
                ],
                temperature: 0.4,
                max_tokens: 2000,
            }),
        });
        if (!response.ok) {
            logger.error("[ui-advisor] OpenRouter API error", { status: response.status });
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
        return result.advice || [];
    }
    catch (err) {
        logger.error("[ui-advisor] Error calling OpenRouter", err);
        return [];
    }
}
/**
 * Quick checks for common UI issues (no AI needed)
 */
function performQuickUIChecks(html) {
    const $ = cheerio.load(html);
    const advice = [];
    // Check viewport meta tag
    if ($('meta[name="viewport"]').length === 0) {
        advice.push({
            device: "mobile",
            category: "responsive",
            severity: "high",
            issue: "Missing viewport meta tag",
            recommendation: "Add <meta name='viewport' content='width=device-width, initial-scale=1'> to ensure proper mobile rendering",
        });
    }
    // Check for images without alt text
    const imagesWithoutAlt = $("img:not([alt])").length;
    if (imagesWithoutAlt > 0) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "high",
            issue: `${imagesWithoutAlt} image(s) missing alt attributes`,
            recommendation: "Add descriptive alt text to all images for screen reader accessibility",
        });
    }
    // Check for forms without labels
    const inputs = $("input[type='text'], input[type='email'], input[type='password'], textarea").length;
    const labels = $("label").length;
    if (inputs > 0 && labels < inputs) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "medium",
            issue: "Form inputs may be missing labels",
            recommendation: "Ensure all form inputs have associated <label> elements for accessibility",
        });
    }
    // Check for multiple h1 tags
    const h1Count = $("h1").length;
    if (h1Count > 1) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "low",
            issue: "Multiple H1 headings detected",
            recommendation: "Use only one H1 per page for proper content hierarchy and SEO",
        });
    }
    else if (h1Count === 0) {
        advice.push({
            device: "general",
            category: "accessibility",
            severity: "medium",
            issue: "No H1 heading found",
            recommendation: "Add a main H1 heading to establish page hierarchy and improve SEO",
        });
    }
    // Check for touch target sizes (buttons)
    const tinyButtons = $("button, a.btn, .button").filter((_, el) => {
        const text = $(el).text().trim();
        return text.length > 0 && text.length < 3;
    }).length;
    if (tinyButtons > 0) {
        advice.push({
            device: "mobile",
            category: "ux",
            severity: "medium",
            issue: "Potentially small touch targets detected",
            recommendation: "Ensure buttons and links are at least 44x44px for comfortable mobile tapping",
        });
    }
    return advice;
}
/**
 * Main UI advice function
 */
export async function analyzeUI(html, url) {
    // Quick checks (pattern-based, no API)
    const quickAdvice = performQuickUIChecks(html);
    // Extract UI context for AI analysis
    const context = extractUIContext(html);
    // Get AI-powered advice
    const aiAdvice = await generateUIAdviceWithAI(context, url);
    // Combine all advice
    const allAdvice = [...quickAdvice, ...aiAdvice];
    // Count by device
    const desktopIssues = allAdvice.filter((a) => a.device === "desktop").length;
    const mobileIssues = allAdvice.filter((a) => a.device === "mobile").length;
    const tabletIssues = allAdvice.filter((a) => a.device === "tablet").length;
    // Generate summary
    let summary = "No significant UI/UX issues found.";
    if (allAdvice.length > 0) {
        const highCount = allAdvice.filter((a) => a.severity === "high").length;
        const mediumCount = allAdvice.filter((a) => a.severity === "medium").length;
        const lowCount = allAdvice.filter((a) => a.severity === "low").length;
        summary = `Found ${allAdvice.length} UX recommendation(s): ${highCount} high priority, ${mediumCount} medium, ${lowCount} low.`;
    }
    return {
        url,
        advice: allAdvice,
        totalAdvice: allAdvice.length,
        desktopIssues,
        mobileIssues,
        tabletIssues,
        summary,
    };
}
