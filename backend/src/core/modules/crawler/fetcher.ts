import puppeteer, { Browser } from "puppeteer";
import { fetch } from "undici";
import { logger } from "../../../infrastructure/logger/index.js";

export type { Browser };

/**
 * Mutable context object passed between the crawler and fetchHtml so that
 * a single Puppeteer browser can be lazily created on first use and reused
 * for every subsequent page in the same crawl. The caller owns the lifecycle
 * and must call `ctx.browser?.close()` when done.
 */
export interface BrowserContext {
  browser: Browser | null;
}

/** HTTP status codes that indicate the server is actively blocking us */
const BLOCK_CODES = new Set([401, 403, 407, 429, 503]);

export async function fetchHtml(
  url: string,
  timeoutMs: number,
  ctx?: BrowserContext,
): Promise<string> {
  // --- Fast path: plain HTTP fetch via undici ---
  try {
    const html = await fetchWithUndici(url, timeoutMs);
    return html;
  } catch (err: any) {
    const msg: string = err?.message ?? String(err);
    logger.warn("[fetcher] undici fetch failed, trying Puppeteer fallback", { url, err: msg });
  }

  // --- Fallback: headless Chrome (handles JS challenges and some WAFs) ---
  return fetchWithPuppeteer(url, timeoutMs, ctx);
}

async function fetchWithUndici(url: string, timeoutMs: number): Promise<string> {
  const signal = AbortSignal.timeout(timeoutMs);

  const response = await fetch(url, {
    signal,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.5",
    },
  });

  if (!response.ok) {
    const err = new Error(`HTTP ${response.status} ${response.statusText}`);
    (err as any).httpStatus = response.status;
    throw err;
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("text/html") && contentType !== "") {
    throw new Error(`Not HTML (content-type: ${contentType})`);
  }

  const html = await response.text();
  if (html.length === 0) {
    throw new Error("Received empty response body from server.");
  }

  logger.info("[fetcher] HTML fetched via undici", { url: response.url, length: html.length });
  return html;
}

export async function launchBrowser(): Promise<Browser> {
  return puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-blink-features=AutomationControlled",
    ],
    handleSIGINT: true,
    handleSIGHUP: true,
    handleSIGTERM: true,
  });
}

async function fetchWithPuppeteer(
  url: string,
  timeoutMs: number,
  ctx?: BrowserContext,
): Promise<string> {
  // If a shared context is provided, lazily init the browser in it and reuse it.
  // The caller is responsible for closing ctx.browser when the crawl finishes.
  // If no context is provided, launch a one-off browser and close it ourselves.
  let ownsBrowser = false;
  let browser: Browser;

  if (ctx) {
    if (!ctx.browser) {
      ctx.browser = await launchBrowser();
      logger.info("[fetcher] Shared Puppeteer browser launched");
    }
    browser = ctx.browser;
  } else {
    browser = await launchBrowser();
    ownsBrowser = true;
  }

  const page = await browser.newPage();

  try {
    // Block images, fonts, and media — we only need HTML for crawling
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      if (["image", "font", "media"].includes(req.resourceType())) {
        void req.abort();
      } else {
        void req.continue();
      }
    });

    // Mimic a real browser as closely as possible
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    );
    await page.setExtraHTTPHeaders({
      "Accept-Language": "en-US,en;q=0.9",
    });
    // Hide the headless flag from navigator.webdriver checks
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    });

    let response;
    try {
      response = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: timeoutMs,
      });
    } catch (navErr: any) {
      const isTimeout =
        navErr?.name === "TimeoutError" || navErr?.message?.includes("Navigation timeout");
      if (isTimeout) {
        // Page may have partial content loaded — attempt recovery before giving up
        const partial = await page.content().catch(() => "");
        if (partial.length > 500) {
          logger.warn("[fetcher] Puppeteer navigation timed out, using partial content", {
            url,
            length: partial.length,
          });
          return partial;
        }
      }
      throw navErr;
    }

    if (response && !response.ok()) {
      const status = response.status();
      const err = new Error(`HTTP ${status} (Puppeteer)`);
      (err as any).httpStatus = status;
      throw err;
    }

    // Wait a moment for any JS-rendered content to settle
    await new Promise((r) => setTimeout(r, 300));

    const html = await page.content();
    logger.info("[fetcher] HTML fetched via Puppeteer", { url, length: html.length });
    return html;
  } finally {
    await page.close();
    // Only close the browser if we launched it (no shared context)
    if (ownsBrowser) {
      await browser.close();
    }
  }
}

/**
 * Check if an error looks like an active block (rate-limit / firewall / auth wall).
 * Used by the crawler to set `isBlocked` on the result.
 */
export function isBlockError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  const status: number | undefined = (err as any)?.httpStatus;

  if (status && BLOCK_CODES.has(status)) return true;

  return (
    msg.includes("403") ||
    msg.includes("429") ||
    msg.includes("401") ||
    msg.includes("503") ||
    msg.includes("blocked") ||
    msg.includes("forbidden") ||
    msg.includes("too many requests") ||
    msg.includes("rate limit")
  );
}
