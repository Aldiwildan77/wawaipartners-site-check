import { env } from "../../../config/index.js";
import { logger } from "../../../infrastructure/logger/index.js";
import { checkContent } from "./content-checker.js";
import { fetchHtml, isBlockError } from "./fetcher.js";
import { checkLinks } from "./link.js";
import { extractLinks } from "./parser.js";
import { fetchRobotsTxt, fetchSitemap } from "./robots.js";
import { analyzeUI } from "./ui-advisor.js";
import { isHtmlUrl, isSameRootDomain, isSubdomain, normalizeUrl } from "./url.js";
/**
 * Convert raw fetcher/Puppeteer error messages into short, user-friendly strings
 * that are safe to surface in the UI and email reports.
 */
function normalizeCrawlError(msg) {
    const lower = msg.toLowerCase();
    if (lower.includes("navigation timeout") || lower.includes("timeout exceeded")) {
        return "The website did not respond in time.";
    }
    if (lower.includes("fetch failed") || lower.includes("network error") || lower.includes("econnrefused") || lower.includes("enotfound")) {
        return "Could not connect to the website.";
    }
    if (lower.includes("ssl") || lower.includes("tls") || lower.includes("certificate")) {
        return "Could not establish a secure connection to the website.";
    }
    if (lower.includes("not html")) {
        return "The URL does not point to a webpage.";
    }
    // Truncate long raw messages so they don't overflow the UI
    return msg.length > 120 ? msg.substring(0, 120) + "…" : msg;
}
export async function crawl(startUrl, options) {
    const base = new URL(startUrl);
    const visited = new Set();
    const pages = [];
    const allLinks = [];
    const allEmails = new Set();
    const sitemapPages = new Set(); // Track pages discovered from sitemap
    // Shared Puppeteer browser context lazily launched on first JS-rendered page,
    // reused for all subsequent pages, closed in the finally block below.
    const browserCtx = { browser: null };
    try {
        // Determine which checks to run
        const checks = options.checks || [
            "page_counter",
            "link_checker",
            "content_checker",
            "ui_advice",
        ];
        const shouldCheckLinks = checks.includes("link_checker");
        const shouldCheckContent = checks.includes("content_checker");
        const shouldCheckUI = checks.includes("ui_advice");
        let contentReport = null;
        const allContentIssues = [];
        let contentPagesChecked = 0;
        let uiAdviceReport = null;
        let sitemapUrlsFound = 0;
        let crawlError;
        let isBlocked = false;
        // AI token usage accumulators
        let contentCheckerMetrics = null;
        let uiAdviceMetrics = null;
        let contentPromptTokens = 0;
        let contentCompletionTokens = 0;
        let contentTotalTokens = 0;
        let contentModel = "";
        const normalizedStartUrl = normalizeUrl(startUrl);
        const queue = [];
        // --- Phase 1: Crawl the start URL first and discover links from it ---
        logger.info("[crawler] Phase 1: Fetching start URL", { url: normalizedStartUrl, checks });
        visited.add(normalizedStartUrl);
        try {
            const html = await fetchHtml(normalizedStartUrl, options.timeoutMs, browserCtx);
            const extracted = extractLinks(html, normalizedStartUrl);
            const { links, emails } = extracted;
            allLinks.push(...links.map((link) => ({ url: link, foundOn: normalizedStartUrl })));
            emails.forEach((email) => allEmails.add(email));
            // Run content checker and UI advisor on the start URL
            if (shouldCheckContent) {
                const { report: pageReport, aiMetrics: pageAIMetrics } = await checkContent(html, normalizedStartUrl);
                allContentIssues.push(...pageReport.issues);
                contentPagesChecked++;
                if (pageAIMetrics) {
                    contentPromptTokens += pageAIMetrics.promptTokens;
                    contentCompletionTokens += pageAIMetrics.completionTokens;
                    contentTotalTokens += pageAIMetrics.totalTokens;
                    contentModel = pageAIMetrics.model;
                }
            }
            if (shouldCheckUI) {
                const { report: uiReport, aiMetrics: uiAIMetrics } = await analyzeUI(html, normalizedStartUrl);
                uiAdviceReport = uiReport;
                uiAdviceMetrics = uiAIMetrics;
            }
            pages.push({ url: normalizedStartUrl, html, links });
            options.onProgress?.(visited.size, options.maxPages);
            // Add discovered same-domain links to the traversal queue
            for (const link of links) {
                try {
                    const normalized = normalizeUrl(link);
                    const url = new URL(normalized);
                    if (!isSameRootDomain(base, url))
                        continue;
                    if (!isHtmlUrl(url))
                        continue;
                    if (visited.has(normalized))
                        continue;
                    queue.push({ url: normalized, depth: 1 });
                }
                catch {
                    // Skip invalid URLs
                }
            }
            logger.info("[crawler] Phase 1 complete", {
                linksFound: links.length,
                internalQueued: queue.length,
            });
        }
        catch (err) {
            const msg = err.message;
            crawlError = normalizeCrawlError(msg);
            isBlocked = isBlockError(err);
            logger.warn("[crawler] Failed to fetch start URL", {
                url: normalizedStartUrl,
                err: msg,
                isBlocked,
            });
        }
        // --- Phase 2: Supplement with robots.txt and sitemap discovery ---
        logger.info("[crawler] Phase 2: Discovering pages from robots.txt and sitemaps");
        try {
            const robotsData = await fetchRobotsTxt(startUrl, options.timeoutMs);
            // Add allowed paths from robots.txt
            for (const path of robotsData.allowedPaths) {
                const normalized = normalizeUrl(path);
                if (!visited.has(normalized)) {
                    queue.push({ url: normalized, depth: 1 });
                }
            }
            // Fetch and parse sitemaps from robots.txt
            const sitemapsToFetch = [...robotsData.sitemaps];
            // If no sitemaps found in robots.txt, try default locations
            if (sitemapsToFetch.length === 0) {
                logger.info("[crawler] No sitemaps in robots.txt, trying default locations");
                const defaultSitemaps = [`${base.origin}/sitemap.xml`, `${base.origin}/sitemap_index.xml`];
                sitemapsToFetch.push(...defaultSitemaps);
            }
            // Fetch and parse sitemaps
            for (const sitemapUrl of sitemapsToFetch) {
                const sitemapUrls = await fetchSitemap(sitemapUrl, options.timeoutMs);
                for (const url of sitemapUrls) {
                    const normalized = normalizeUrl(url);
                    const urlObj = new URL(normalized);
                    // Count and track all valid sitemap URLs (same domain + HTML)
                    if (isSameRootDomain(base, urlObj) && isHtmlUrl(urlObj)) {
                        sitemapPages.add(normalized);
                        sitemapUrlsFound++;
                        // Add to crawl queue if not already visited or queued
                        if (!visited.has(normalized)) {
                            queue.push({ url: normalized, depth: 1 });
                        }
                    }
                }
            }
            logger.info("[crawler] Phase 2 complete", { sitemapUrlsFound, queueSize: queue.length });
        }
        catch (err) {
            logger.warn("[crawler] Error processing robots.txt/sitemaps", {
                err: err.message,
            });
        }
        // --- Phase 3: BFS traversal of discovered pages ---
        logger.info("[crawler] Phase 3: Traversing discovered pages", { queueSize: queue.length });
        while (queue.length > 0 && visited.size < options.maxPages) {
            const current = queue.shift();
            if (visited.has(current.url))
                continue;
            if (current.depth > options.maxDepth)
                continue;
            visited.add(current.url);
            try {
                const html = await fetchHtml(current.url, options.timeoutMs, browserCtx);
                const extracted = extractLinks(html, current.url);
                const { links, emails } = extracted;
                // Collect all links for link checking with source page info
                allLinks.push(...links.map((link) => ({ url: link, foundOn: current.url })));
                // Collect all emails
                emails.forEach((email) => allEmails.add(email));
                // Run content checker on additional pages up to configured limit
                if (shouldCheckContent && contentPagesChecked < env.CONTENT_CHECK_MAX_PAGES) {
                    const { report: pageReport, aiMetrics: pageAIMetrics } = await checkContent(html, current.url);
                    allContentIssues.push(...pageReport.issues);
                    contentPagesChecked++;
                    if (pageAIMetrics) {
                        contentPromptTokens += pageAIMetrics.promptTokens;
                        contentCompletionTokens += pageAIMetrics.completionTokens;
                        contentTotalTokens += pageAIMetrics.totalTokens;
                        contentModel = pageAIMetrics.model;
                    }
                }
                pages.push({
                    url: current.url,
                    html,
                    links,
                });
                options.onProgress?.(visited.size, options.maxPages);
                for (const link of links) {
                    try {
                        const normalized = normalizeUrl(link);
                        const url = new URL(normalized);
                        if (!isSameRootDomain(base, url))
                            continue;
                        if (!isHtmlUrl(url))
                            continue;
                        if (visited.has(normalized))
                            continue;
                        queue.push({
                            url: normalized,
                            depth: current.depth + 1,
                        });
                    }
                    catch {
                        // Skip invalid URLs
                    }
                }
            }
            catch (err) {
                logger.warn("[crawler] Skipping URL", { url: current.url, err: err.message });
                continue;
            }
        }
        // Aggregate content issues from all checked pages into a single report
        if (shouldCheckContent) {
            const hasPlaceholder = allContentIssues.some((i) => i.type === "placeholder");
            const highCount = allContentIssues.filter((i) => i.severity === "high").length;
            const mediumCount = allContentIssues.filter((i) => i.severity === "medium").length;
            const lowCount = allContentIssues.filter((i) => i.severity === "low").length;
            const summary = allContentIssues.length > 0
                ? `Found ${allContentIssues.length} issue(s) across ${contentPagesChecked} page(s): ${highCount} high, ${mediumCount} medium, ${lowCount} low severity.`
                : `No significant issues found across ${contentPagesChecked} page(s).`;
            contentReport = {
                url: normalizedStartUrl,
                issues: allContentIssues,
                totalIssues: allContentIssues.length,
                hasPlaceholder,
                summary,
                pagesChecked: contentPagesChecked,
            };
        }
        // Only check links if link_checker is requested
        const checkLinkResult = shouldCheckLinks
            ? await checkLinks(allLinks, options.timeoutMs, options.isURLWhitelisted)
            : { total: 0, ok: 0, broken: [], serverError: [], blocked: [], failed: [] };
        // Separate subdomain pages from main domain pages
        const subdomainPages = pages.filter((p) => isSubdomain(base, new URL(p.url)));
        const subdomainUrls = subdomainPages.map((p) => p.url);
        // Combine crawled pages with sitemap-only pages for comprehensive page list
        const allPageUrls = new Set([...pages.map((p) => p.url), ...sitemapPages]);
        const sitemapOnlyPages = [...sitemapPages].filter((url) => !visited.has(url));
        if (pages.length === 0) {
            logger.warn("[crawler] No pages could be crawled", {
                startUrl: normalizedStartUrl,
                queueProcessed: visited.size,
                sitemapPages: sitemapPages.size,
            });
        }
        logger.info("[crawler] Crawl complete", {
            total: allPageUrls.size,
            crawled: pages.length,
            sitemapOnly: sitemapOnlyPages.length,
        });
        // Build content checker metrics from accumulators
        if (contentModel) {
            contentCheckerMetrics = {
                model: contentModel,
                promptTokens: contentPromptTokens,
                completionTokens: contentCompletionTokens,
                totalTokens: contentTotalTokens,
            };
        }
        // Build aggregated AI metrics
        const totalPromptTokens = (contentCheckerMetrics?.promptTokens ?? 0) + (uiAdviceMetrics?.promptTokens ?? 0);
        const totalCompletionTokens = (contentCheckerMetrics?.completionTokens ?? 0) + (uiAdviceMetrics?.completionTokens ?? 0);
        const aiMetrics = contentCheckerMetrics || uiAdviceMetrics
            ? {
                contentChecker: contentCheckerMetrics ?? undefined,
                uiAdvice: uiAdviceMetrics ?? undefined,
                totalPromptTokens,
                totalCompletionTokens,
                totalTokens: totalPromptTokens + totalCompletionTokens,
            }
            : undefined;
        return {
            pages,
            visited: visited.size,
            pageCount: allPageUrls.size, // Total unique pages (crawled + sitemap)
            pageUrls: [...allPageUrls].sort(), // All discovered page URLs
            subdomainPageCount: subdomainPages.length,
            subdomainPageUrls: subdomainUrls,
            emails: [...allEmails],
            sitemapUrlsFound: sitemapUrlsFound > 0 ? sitemapUrlsFound : undefined,
            sitemapOnlyPages: sitemapOnlyPages.length > 0 ? sitemapOnlyPages : undefined,
            contentReport,
            uiAdviceReport,
            linkReport: checkLinkResult,
            crawlError,
            isBlocked: isBlocked || undefined,
            aiMetrics,
        };
    }
    finally {
        // Close the shared Puppeteer browser if it was ever launched for this crawl
        if (browserCtx.browser) {
            await browserCtx.browser.close();
            logger.info("[crawler] Shared Puppeteer browser closed");
        }
    }
}
