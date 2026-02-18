import { fetch } from "undici";
import { logger } from "../../../infrastructure/logger/index.js";
export async function fetchHtml(url, timeoutMs) {
    const signal = AbortSignal.timeout(timeoutMs);
    try {
        const response = await fetch(url, {
            signal,
            headers: {
                // High-quality headers to avoid bot detection
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.5",
            },
            // redirect: "follow" is the default for fetch
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }
        const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
        if (!contentType.includes("text/html") && contentType !== "") {
            throw new Error(`Not HTML (content-type: ${contentType})`);
        }
        const html = await response.text();
        if (html.length === 0) {
            throw new Error("Received empty response body from server.");
        }
        logger.info("[fetcher] HTML successfully fetched", {
            url: response.url,
            length: html.length,
        });
        return html;
    }
    catch (error) {
        if (error.name === "TimeoutError") {
            throw new Error(`Request timed out after ${timeoutMs}ms`, { cause: error });
        }
        throw error;
    }
}
