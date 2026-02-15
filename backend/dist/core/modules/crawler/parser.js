import * as cheerio from "cheerio";
export function extractLinks(html, baseUrl) {
    const $ = cheerio.load(html);
    const links = new Set();
    const emails = new Set();
    $("a[href]").each((_, el) => {
        const href = $(el).attr("href");
        if (!href)
            return;
        // Extract mailto: links
        if (href.startsWith("mailto:")) {
            const email = href.replace("mailto:", "").split("?")[0].trim();
            if (email) {
                emails.add(email);
            }
            return;
        }
        try {
            const url = new URL(href, baseUrl);
            // Skip non-http(s) protocols
            if (url.protocol !== "http:" && url.protocol !== "https:") {
                return;
            }
            links.add(url.toString());
        }
        catch {
            // Skip invalid URLs
            return;
        }
    });
    return {
        links: [...links],
        emails: [...emails],
    };
}
