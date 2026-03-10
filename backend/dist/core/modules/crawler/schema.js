import { z } from "zod";
export const linkItemSchema = z.object({
    url: z.string(),
    httpCode: z.number().optional(),
    httpCodeText: z.string().optional(),
    foundOn: z.string().optional(),
});
export const linkReportSchema = z.object({
    total: z.number(),
    ok: z.number(),
    broken: z.array(linkItemSchema),
    serverError: z.array(linkItemSchema),
    blocked: z.array(linkItemSchema),
    failed: z.array(linkItemSchema),
});
export const contentIssueSchema = z.object({
    type: z.enum(["spelling", "grammar", "placeholder"]),
    severity: z.enum(["low", "medium", "high"]),
    message: z.string(),
    context: z.string().optional(),
    suggestion: z.string().optional(),
    location: z.string().optional(),
    pageUrl: z.string().optional(),
});
export const contentCheckReportSchema = z.object({
    url: z.string().url(),
    issues: z.array(contentIssueSchema),
    totalIssues: z.number(),
    hasPlaceholder: z.boolean(),
    summary: z.string(),
    pagesChecked: z.number().optional(),
});
export const uiAdviceItemSchema = z.object({
    device: z.enum(["desktop", "mobile", "tablet", "general"]),
    category: z.enum([
        "layout",
        "navigation",
        "typography",
        "accessibility",
        "performance",
        "responsive",
        "ux",
        "visual_design",
        "content",
        "trust",
        "cta",
    ]),
    severity: z.enum(["low", "medium", "high"]),
    issue: z.string(),
    detail: z.string(),
    recommendation: z.string(),
    codeExample: z.string().optional(),
});
export const uiAdviceReportSchema = z.object({
    url: z.string().url(),
    advice: z.array(uiAdviceItemSchema),
    quickWins: z.array(z.string()),
    executiveSummary: z.string(),
    totalAdvice: z.number(),
    desktopIssues: z.number(),
    mobileIssues: z.number(),
    tabletIssues: z.number(),
    summary: z.string(),
});
export const crawledPageSchema = z.object({
    url: z.string().url(),
    links: z.array(z.string()),
});
export const crawlResultSchema = z.object({
    pages: z.array(crawledPageSchema),
    visited: z.number(),
    pageCount: z.number(),
    pageUrls: z.array(z.string().url()),
    subdomainPageCount: z.number(),
    subdomainPageUrls: z.array(z.string().url()),
    emails: z.array(z.string()),
    sitemapUrlsFound: z.number().optional(),
    sitemapOnlyPages: z.array(z.string().url()).optional(),
    contentReport: contentCheckReportSchema.nullable(),
    uiAdviceReport: uiAdviceReportSchema.nullable(),
    linkReport: linkReportSchema,
});
