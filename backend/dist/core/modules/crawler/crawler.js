import { checkContent } from "./content-checker.js";
import { logger } from "../../../infrastructure/logger/index.js";
import { fetchHtml } from "./fetcher.js";
import { checkLinks } from "./link.js";
import { extractLinks } from "./parser.js";
import { fetchRobotsTxt, fetchSitemap } from "./robots.js";
import { analyzeUI } from "./ui-advisor.js";
import { isHtmlUrl, isSameRootDomain, isSubdomain, normalizeUrl } from "./url.js";
export async function crawl(startUrl, options) {
    const base = new URL(startUrl);
    const visited = new Set();
    const pages = [];
    const allLinks = [];
    const allEmails = new Set();
    const sitemapPages = new Set(); // Track pages discovered from sitemap
    // Determine which checks to run
    const checks = options.checks || ["page_counter", "link_checker", "content_checker", "ui_advice"];
    const shouldCheckLinks = checks.includes("link_checker");
    const shouldCheckContent = checks.includes("content_checker");
    const shouldCheckUI = checks.includes("ui_advice");
    let contentReport = null;
    let uiAdviceReport = null;
    let sitemapUrlsFound = 0;
    const normalizedStartUrl = normalizeUrl(startUrl);
    const queue = [{ url: normalizedStartUrl, depth: 0 }];
    // Fetch and parse robots.txt to discover additional URLs
    try {
        const robotsData = await fetchRobotsTxt(startUrl, options.timeoutMs);
        // Add allowed paths from robots.txt
        for (const path of robotsData.allowedPaths) {
            const normalized = normalizeUrl(path);
            if (!visited.has(normalized)) {
                queue.push({ url: normalized, depth: 0 });
            }
        }
        // Fetch and parse sitemaps from robots.txt
        const sitemapsToFetch = [...robotsData.sitemaps];
        // If no sitemaps found in robots.txt, try default locations
        if (sitemapsToFetch.length === 0) {
            logger.info("[crawler] No sitemaps in robots.txt, trying default locations");
            const defaultSitemaps = [
                `${base.origin}/sitemap.xml`,
                `${base.origin}/sitemap_index.xml`,
            ];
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
                    // Add to crawl queue if not visited
                    if (!visited.has(normalized)) {
                        queue.push({ url: normalized, depth: 0 });
                    }
                }
            }
        }
        logger.info("[crawler] Sitemap pages found", { count: sitemapUrlsFound });
    }
    catch (err) {
        logger.warn("[crawler] Error processing robots.txt", { err: err.message });
    }
    while (queue.length > 0 && visited.size < options.maxPages) {
        const current = queue.shift();
        if (visited.has(current.url))
            continue;
        if (current.depth > options.maxDepth)
            continue;
        visited.add(current.url);
        try {
            const html = await fetchHtml(current.url, options.timeoutMs);
            const extracted = extractLinks(html, current.url);
            const { links, emails } = extracted;
            // Collect all links for link checking with source page info
            allLinks.push(...links.map((link) => ({ url: link, foundOn: current.url })));
            // Collect all emails
            emails.forEach((email) => allEmails.add(email));
            // Run content checker and UI advisor ONLY on the main requested URL (not subdomains)
            if (current.url === normalizedStartUrl) {
                if (shouldCheckContent && !contentReport) {
                    contentReport = await checkContent(html, current.url);
                }
                if (shouldCheckUI && !uiAdviceReport) {
                    uiAdviceReport = await analyzeUI(html, current.url);
                }
            }
            pages.push({
                url: current.url,
                html,
                links,
            });
            for (const link of links) {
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
        }
        catch (err) {
            logger.warn("[crawler] Skipping URL", { url: current.url, err: err.message });
            continue;
        }
    }
    // Only check links if link_checker is requested
    const checkLinkResult = shouldCheckLinks
        ? await checkLinks(allLinks, options.timeoutMs)
        : { total: 0, ok: 0, broken: [], serverError: [], blocked: [], failed: [] };
    // Separate subdomain pages from main domain pages
    const subdomainPages = pages.filter((p) => isSubdomain(base, new URL(p.url)));
    const subdomainUrls = subdomainPages.map((p) => p.url);
    // Combine crawled pages with sitemap-only pages for comprehensive page list
    const allPageUrls = new Set([...pages.map((p) => p.url), ...sitemapPages]);
    const sitemapOnlyPages = [...sitemapPages].filter((url) => !visited.has(url));
    logger.info("[crawler] Crawl complete", {
        total: allPageUrls.size,
        crawled: pages.length,
        sitemapOnly: sitemapOnlyPages.length,
    });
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
    };
}
