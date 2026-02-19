import { STATUS_CODES } from "http";
import pLimit from "p-limit";
import { fetch } from "undici";
const BROWSER_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
};
/**
 * Domains that reliably block automated HTTP requests but are always
 * considered valid/live links. Skip the network check and count as OK.
 */
const WHITELISTED_DOMAINS = new Set([
    "facebook.com",
    "www.facebook.com",
    "fb.com",
    "www.fb.com",
    "instagram.com",
    "www.instagram.com",
    "twitter.com",
    "www.twitter.com",
    "x.com",
    "www.x.com",
    "linkedin.com",
    "www.linkedin.com",
    "tiktok.com",
    "www.tiktok.com",
    "wa.me",
    "api.whatsapp.com",
    "whatsapp.com",
    "www.whatsapp.com",
    "youtube.com",
    "www.youtube.com",
    "youtu.be",
    "pinterest.com",
    "www.pinterest.com",
]);
function isWhitelisted(url) {
    try {
        const { hostname } = new URL(url);
        return WHITELISTED_DOMAINS.has(hostname);
    }
    catch {
        return false;
    }
}
export async function checkLinkStatus(url, timeoutMs) {
    // Skip network check for platforms that always block bots
    if (isWhitelisted(url)) {
        return { url, status: 200 };
    }
    // Try HEAD first (fast, no body download); fall back to GET if server rejects HEAD
    for (const method of ["HEAD", "GET"]) {
        try {
            const response = await fetch(url, {
                method,
                headers: BROWSER_HEADERS,
                signal: AbortSignal.timeout(timeoutMs),
                redirect: "follow",
            });
            // 405 Method Not Allowed → HEAD rejected, retry with GET
            if (method === "HEAD" && response.status === 405)
                continue;
            return { url, status: response.status };
        }
        catch {
            if (method === "HEAD")
                continue; // network error on HEAD → try GET
            return { url, status: 0 };
        }
    }
    return { url, status: 0 };
}
export async function checkLinks(links, timeoutMs) {
    const limit = pLimit(5);
    const results = await Promise.all(links.map((link) => limit(async () => {
        const status = await checkLinkStatus(link.url, timeoutMs);
        return { ...status, foundOn: link.foundOn };
    })));
    const report = {
        total: results.length,
        ok: 0,
        broken: [],
        serverError: [],
        blocked: [],
        failed: [],
    };
    for (const r of results) {
        const { url, status, foundOn } = r;
        // 2xx/3xx are OK, 429 (rate limit) and 999 (LinkedIn bot-block) mean site is reachable
        if ((status >= 200 && status < 400) || status === 429 || status === 999) {
            report.ok++;
            continue;
        }
        // 404 / 410 → truly broken
        if (status === 404 || status === 410) {
            report.broken.push({
                url,
                httpCode: status,
                httpCodeText: STATUS_CODES[status],
                foundOn,
            });
            continue;
        }
        // 500–599 → server problem
        if (status >= 500 && status < 600) {
            report.serverError.push({
                url,
                httpCode: status,
                httpCodeText: STATUS_CODES[status] || "Server Error",
                foundOn,
            });
            continue;
        }
        // Common bot-block responses
        if (status === 401 || status === 403) {
            report.blocked.push({
                url,
                httpCode: status,
                httpCodeText: STATUS_CODES[status] || "Blocked",
                foundOn,
            });
            continue;
        }
        // Network failure or unknown
        report.failed.push({
            url,
            httpCode: status,
            httpCodeText: STATUS_CODES[status] || "Failed",
            foundOn,
        });
    }
    return report;
}
