import { fetchHtml } from "./fetcher.js";

export interface RobotsData {
  sitemaps: string[];
  allowedPaths: string[];
}

export async function fetchRobotsTxt(baseUrl: string, timeoutMs: number): Promise<RobotsData> {
  const url = new URL(baseUrl);
  const robotsUrl = `${url.origin}/robots.txt`;

  const result: RobotsData = {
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
          } catch {
            // Skip invalid paths
          }
        }
      }
    }
  } catch (err) {
    // robots.txt not found or error fetching - continue without it
    console.warn(`[robots] Could not fetch robots.txt: ${(err as Error).message}`);
  }

  return result;
}

export async function fetchSitemap(sitemapUrl: string, timeoutMs: number): Promise<string[]> {
  const urls: string[] = [];

  try {
    const content = await fetchHtml(sitemapUrl, timeoutMs);

    // Simple XML parsing for <loc> tags
    const locRegex = /<loc>([^<]+)<\/loc>/gi;
    let match;

    while ((match = locRegex.exec(content)) !== null) {
      const url = match[1].trim();
      if (url) {
        urls.push(url);
      }
    }
  } catch (err) {
    console.warn(`[sitemap] Could not fetch sitemap ${sitemapUrl}: ${(err as Error).message}`);
  }

  return urls;
}
