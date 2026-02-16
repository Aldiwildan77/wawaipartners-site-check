import { STATUS_CODES } from "http";
import { constants } from "http2";
import pLimit from "p-limit";
import { fetch } from "undici";
export async function checkLinkStatus(url, timeoutMs) {
    try {
        const response = await fetch(url, {
            method: "GET",
            signal: AbortSignal.timeout(timeoutMs),
            redirect: "follow",
        });
        const categoryMap = {
            [constants.HTTP_STATUS_OK]: "ok",
            [constants.HTTP_STATUS_NOT_FOUND]: "broken",
            [constants.HTTP_STATUS_FORBIDDEN]: "blocked",
            [constants.HTTP_STATUS_TOO_MANY_REQUESTS]: "ok", // Rate limit means site is reachable
            [constants.HTTP_STATUS_INTERNAL_SERVER_ERROR]: "server_error",
            999: "blocked",
        };
        return {
            url,
            status: response.status,
            category: categoryMap[response.status] || null,
        };
    }
    catch {
        return {
            url,
            status: 0,
            category: "failed",
        };
    }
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
        // 2xx/3xx are OK, and 429 (rate limit) means site is reachable
        if ((status >= 200 && status < 400) || status === 429) {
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
        if (status === 401 || status === 403 || status === 999) {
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
