import { fetchHtml } from "./fetcher.js";
import * as cheerio from "cheerio";
import { gunzipSync } from "zlib";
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
/**
 * Fetches and parses XML content from a sitemap URL
 * Handles both compressed (.xml.gz) and uncompressed (.xml) sitemaps
 */
async function fetchSitemapXml(sitemapUrl, timeoutMs) {
    try {
        // Fetch as raw buffer to handle both text and gzip
        const response = await fetch(sitemapUrl, {
            signal: AbortSignal.timeout(timeoutMs),
            headers: {
                "User-Agent": "SiteCheck-Bot/1.0",
                Accept: "application/xml, text/xml, application/x-gzip, */*",
            },
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const contentType = response.headers.get("content-type") || "";
        const buffer = await response.arrayBuffer();
        // Check if content is gzipped (by URL extension or content-type)
        const isGzipped = sitemapUrl.endsWith(".gz") ||
            contentType.includes("gzip") ||
            contentType.includes("x-gzip") ||
            contentType.includes("application/octet-stream");
        if (isGzipped) {
            try {
                const decompressed = gunzipSync(Buffer.from(buffer));
                return decompressed.toString("utf-8");
            }
            catch (gzipErr) {
                // If gunzip fails, try to parse as plain text
                console.warn(`[sitemap] Failed to decompress ${sitemapUrl}, trying as plain text`);
                return Buffer.from(buffer).toString("utf-8");
            }
        }
        return Buffer.from(buffer).toString("utf-8");
    }
    catch (err) {
        throw new Error(`Failed to fetch sitemap: ${err.message}`);
    }
}
/**
 * Parses sitemap XML content and extracts URLs
 * Handles both sitemap index files and regular sitemap files
 */
function parseSitemapXml(xmlContent) {
    const urls = [];
    const childSitemaps = [];
    try {
        // Load XML content with cheerio (works for both HTML and XML)
        const $ = cheerio.load(xmlContent, { xmlMode: true });
        // Check if this is a sitemap index (contains <sitemapindex> or <sitemap> elements)
        const sitemapElements = $("sitemapindex > sitemap, sitemap");
        if (sitemapElements.length > 0) {
            // This is a sitemap index - extract child sitemap locations
            sitemapElements.each((_, element) => {
                const loc = $(element).find("loc").first().text().trim();
                if (loc) {
                    childSitemaps.push(loc);
                }
            });
        }
        else {
            // Regular sitemap - extract URL locations
            // Handle both <url> elements and direct <loc> elements
            const urlElements = $("urlset > url, url");
            if (urlElements.length > 0) {
                urlElements.each((_, element) => {
                    const loc = $(element).find("loc").first().text().trim();
                    if (loc) {
                        urls.push(loc);
                    }
                });
            }
            else {
                // Fallback: extract all <loc> tags if no <url> wrapper
                $("loc").each((_, element) => {
                    const loc = $(element).text().trim();
                    if (loc) {
                        urls.push(loc);
                    }
                });
            }
        }
    }
    catch (err) {
        console.warn(`[sitemap] XML parsing error: ${err.message}`);
    }
    return { urls, childSitemaps };
}
/**
 * Recursively fetches and parses sitemaps (including sitemap indexes)
 * Supports:
 * - sitemap.xml (regular sitemap)
 * - sitemap_index.xml (sitemap index)
 * - Compressed sitemaps (.xml.gz)
 * - Nested sitemap indexes
 */
export async function fetchSitemap(sitemapUrl, timeoutMs, depth = 0) {
    const allUrls = [];
    // Prevent infinite recursion with sitemap indexes
    if (depth > 5) {
        console.warn(`[sitemap] Max depth (5) reached for ${sitemapUrl}`);
        return allUrls;
    }
    try {
        console.log(`[sitemap] Fetching ${sitemapUrl} (depth: ${depth})`);
        // Fetch and decompress sitemap XML
        const xmlContent = await fetchSitemapXml(sitemapUrl, timeoutMs);
        // Parse XML to extract URLs and child sitemaps
        const { urls, childSitemaps } = parseSitemapXml(xmlContent);
        // If this is a sitemap index, recursively fetch child sitemaps
        if (childSitemaps.length > 0) {
            console.log(`[sitemap] Found sitemap index with ${childSitemaps.length} child sitemaps`);
            for (const childSitemapUrl of childSitemaps) {
                const childUrls = await fetchSitemap(childSitemapUrl, timeoutMs, depth + 1);
                allUrls.push(...childUrls);
            }
        }
        // Add URLs from current sitemap (if any)
        if (urls.length > 0) {
            console.log(`[sitemap] Found ${urls.length} URLs in ${sitemapUrl}`);
            allUrls.push(...urls);
        }
        // If we found neither URLs nor child sitemaps, log a warning
        if (urls.length === 0 && childSitemaps.length === 0) {
            console.warn(`[sitemap] No URLs or child sitemaps found in ${sitemapUrl}`);
        }
    }
    catch (err) {
        console.warn(`[sitemap] Could not fetch sitemap ${sitemapUrl}: ${err.message}`);
    }
    return allUrls;
}
