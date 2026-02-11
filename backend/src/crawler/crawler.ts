import { fetchHtml } from "./fetcher.js";
import { checkLinks } from "./link.js";
import { extractLinks } from "./parser.js";
import { CrawlOptions, CrawlResult } from "./types.js";
import { isHtmlUrl, isSameOrigin, normalizeUrl } from "./url.js";

export async function crawl(startUrl: string, options: CrawlOptions): Promise<CrawlResult> {
  const base = new URL(startUrl);
  const visited = new Set<string>();
  const pages = [];
  const allLinks = [];

  const queue: Array<{ url: string; depth: number }> = [{ url: normalizeUrl(startUrl), depth: 0 }];

  while (queue.length > 0 && visited.size < options.maxPages) {
    const current = queue.shift()!;
    if (visited.has(current.url)) continue;
    if (current.depth > options.maxDepth) continue;

    visited.add(current.url);

    try {
      const html = await fetchHtml(current.url, options.timeoutMs);
      const links = extractLinks(html, current.url);

      allLinks.push(...links);

      pages.push({
        url: current.url,
        html,
        links,
      });

      for (const link of links) {
        const normalized = normalizeUrl(link);
        const url = new URL(normalized);

        if (!isSameOrigin(base, url)) continue;
        if (!isHtmlUrl(url)) continue;
        if (visited.has(normalized)) continue;

        queue.push({
          url: normalized,
          depth: current.depth + 1,
        });
      }
    } catch (err) {
      console.warn(`[crawler] skip ${current.url}:`, (err as Error).message);
      continue;
    }
  }

  const checkLinkResult = await checkLinks(allLinks, options.timeoutMs);

  return {
    pages,
    visited: visited.size,
    linkReport: { ...checkLinkResult },
  };
}
