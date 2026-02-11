import * as cheerio from "cheerio";

export function extractLinks(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html);
  const links = new Set<string>();

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;

    try {
      const url = new URL(href, baseUrl);
      links.add(url.toString());
    } catch {
      throw new Error(`Invalid URL found: ${href}`);
    }
  });

  return [...links];
}
