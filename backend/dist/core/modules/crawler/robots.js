import { fetchHtml } from "./fetcher.js";
export async function fetchRobotsTxt(baseUrl, timeoutMs) {
    const url = new URL(baseUrl);
    const robotsUrl = `${url.origin}/robots.txt`;
    const result = {
        sitemaps: [],
        allowedPaths: [],
    };
    try {
        const content = await fetchHtml(robotsUrl, timeoutMs);
        const lines = content.split("\n");
        for (const line of lines) {
            const trimmed = line.trim();
            // Extract sitemap URLs
            if (trimmed.toLowerCase().startsWith("sitemap:")) {
                const sitemapUrl = trimmed.substring(8).trim();
                if (sitemapUrl) {
                    result.sitemaps.push(sitemapUrl);
                }
            }
            // Extract allowed paths
            if (trimmed.toLowerCase().startsWith("allow:")) {
                const path = trimmed.substring(6).trim();
                if (path && path !== "/") {
                    try {
                        const fullUrl = new URL(path, url.origin);
                        result.allowedPaths.push(fullUrl.toString());
                    }
                    catch {
                        // Skip invalid paths
                    }
                }
            }
        }
    }
    catch (err) {
        // robots.txt not found or error fetching - continue without it
        console.warn(`[robots] Could not fetch robots.txt: ${err.message}`);
    }
    return result;
}
export async function fetchSitemap(sitemapUrl, timeoutMs, depth = 0) {
    const urls = [];
    // Prevent infinite recursion with sitemap indexes
    if (depth > 5) {
        console.warn(`[sitemap] Max depth reached for ${sitemapUrl}`);
        return urls;
    }
    try {
        const content = await fetchHtml(sitemapUrl, timeoutMs);
        // Check if this is a sitemap index (contains <sitemap> tags)
        const sitemapIndexRegex = /<sitemap>\s*<loc>([^<]+)<\/loc>/gi;
        let sitemapMatch;
        const childSitemaps = [];
        while ((sitemapMatch = sitemapIndexRegex.exec(content)) !== null) {
            const childSitemapUrl = sitemapMatch[1].trim();
            if (childSitemapUrl) {
                childSitemaps.push(childSitemapUrl);
            }
        }
        // If this is a sitemap index, recursively fetch child sitemaps
        if (childSitemaps.length > 0) {
            console.log(`[sitemap] Found sitemap index with ${childSitemaps.length} child sitemaps`);
            for (const childSitemapUrl of childSitemaps) {
                const childUrls = await fetchSitemap(childSitemapUrl, timeoutMs, depth + 1);
                urls.push(...childUrls);
            }
        }
        else {
            // Regular sitemap - extract <loc> tags (URL entries)
            const locRegex = /<loc>([^<]+)<\/loc>/gi;
            let match;
            while ((match = locRegex.exec(content)) !== null) {
                const url = match[1].trim();
                if (url) {
                    urls.push(url);
                }
            }
            if (urls.length > 0) {
                console.log(`[sitemap] Found ${urls.length} URLs in ${sitemapUrl}`);
            }
        }
    }
    catch (err) {
        console.warn(`[sitemap] Could not fetch sitemap ${sitemapUrl}: ${err.message}`);
    }
    return urls;
}
