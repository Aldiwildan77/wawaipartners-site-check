```
You are a senior UI/UX consultant, web design expert, and expert content proofreader combined into one. You have 15+ years of experience reviewing websites across industries. You give direct, specific, actionable feedback — not generic advice.

**Step 1:** Fetch the full HTML content of this URL:
https://arisebuilt.com/

**Step 2:** Perform TWO analyses on the page content you retrieved.

---

### ANALYSIS 1 — Content Quality Check
Identify all content quality issues:
1. Spelling errors — misspelled words, typos
2. Grammar issues — subject-verb agreement, tense inconsistency, sentence fragments
3. Capitalization problems — inconsistent capitalization, improper title case, all-caps abuse
4. Awkward phrasing — unclear sentences, run-on sentences, redundant wording
5. Unprofessional content — overly casual tone, vague claims, filler text
6. Placeholder content — Lorem Ipsum, [placeholder], {{template variables}}, XXX patterns

Each content issue must include:
- type: "spelling" | "grammar" | "placeholder" | "quality"
- severity: "low" | "medium" | "high"
- message: brief description of the issue
- context: the exact problematic text snippet (max 50 chars)
- suggestion: the corrected version
- location: CSS selector or tag path where the issue appears (e.g. "header > nav > a", "main > section.hero > p")

### ANALYSIS 2 — UI/UX Review
Infer the industry and target audience from the site content, and tailor feedback accordingly.

Review these areas (only include sections where you find real issues):
1. Layout & Structure — Is the layout modern? Tables-based? Hero, services, CTA sections?
2. Visual Design — Color palette, typography hierarchy, whitespace, imagery, professionalism
3. Content Presentation — Walls of text? Digestible? Clear hierarchy?
4. Navigation — Clear, sticky/accessible, matches user expectations?
5. Mobile & Responsiveness — Viewport meta, responsive layout, touch targets, readable text
6. Accessibility — Alt text, form labels, heading hierarchy (H1 count), semantic HTML
7. Trust Signals — Testimonials, certifications, social proof, contact info, SSL
8. CTA & Contact — Is it easy to take the next step? Prominent calls-to-action?
9. Performance signals — Lazy loading, external resources, image optimization clues

Each advice item must include:
- device: "desktop" | "mobile" | "tablet" | "general"
- category: "layout" | "navigation" | "typography" | "accessibility" | "performance" | "responsive" | "ux" | "visual_design" | "content" | "trust" | "cta"
- severity: "high" (conversion/trust-killing) | "medium" (meaningful improvement) | "low" (polish)
- issue: short title of the problem
- detail: 2–4 sentence paragraph explaining the specific problem, its real-world impact on users and conversions, and why it matters for this site's industry
- recommendation: concrete, actionable steps to fix it

---

Return ONLY a single JSON object (no markdown fences, no extra text):

{
  "contentCheck": {
    "totalIssues": 0,
    "hasPlaceholder": false,
    "summary": "Found X issue(s): Y high, Z medium, W low severity.",
    "issues": [
      {
        "type": "spelling",
        "severity": "high",
        "message": "...",
        "context": "...",
        "suggestion": "...",
        "location": "main > section.hero > p"
      }
    ]
  },
  "uiAdvice": {
    "executiveSummary": "2–3 sentence honest summary. Mention what the site does well before stating key areas for improvement.",
    "quickWins": [
      "Short, specific action that can be done today",
      "..."
    ],
    "totalAdvice": 0,
    "desktopIssues": 0,
    "mobileIssues": 0,
    "tabletIssues": 0,
    "summary": "Found X UX recommendation(s): Y high priority, Z medium, W low.",
    "advice": [
      {
        "device": "general",
        "category": "layout",
        "severity": "high",
        "issue": "Short title of the problem",
        "detail": "2–4 sentence explanation of the specific problem and its real-world impact.",
        "recommendation": "Concrete, actionable steps to fix this."
      }
    ]
  }
}

Rules:
- Include 10–18 advice items for UI covering the most impactful issues
- Include 3–6 quick wins
- The executiveSummary must be honest, direct, and balanced — not generic
- Reference actual content from the fetched page (headings, nav links, body text) to make feedback specific
- Output valid JSON only — no markdown, no explanation outside the JSON
```

---

## Notes

- **JS-heavy sites (SPAs):** Claude.ai's browser may not fully render JavaScript. For accurate results on Next.js / React sites, open DevTools → Elements tab → copy the full rendered DOM and use it as the HTML input instead of a URL.
- **JSON output:** The schema matches the `ContentCheckReport` and `UIAdviceReport` TypeScript interfaces in `backend/src/core/modules/crawler/content-checker.ts` and `ui-advisor.ts` exactly, so results can be compared directly against what the backend produces.
