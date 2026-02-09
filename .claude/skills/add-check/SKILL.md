---
name: add-check
description: Implement or update a specific QA check (page_counter, link_checker, content_checker, ui_advice)
argument-hint: <check-name>
disable-model-invocation: true
---

Implement or update the QA check specified by `$ARGUMENTS`. Follow CLAUDE.md for conventions and requirements.

## Check Specifications

### page_counter

- Crawl the submitted domain using the crawler in `pkg/crawler/crawler.go`
- Count and list all accessible internal pages (same domain only)
- Ignore external domains
- Return structured results: `{ "total": N, "pages": ["url1", "url2", ...] }`

### link_checker

- Use the shared crawler to scan internal pages
- Detect broken links (HTTP 4xx / 5xx responses)
- Detect buttons/anchors without valid href
- Detect links to unreachable destinations
- Return results grouped by page: `{ "issues": [{ "page": "url", "link": "url", "status": 404, "type": "broken_link" }] }`

### content_checker

- Extract visible text from each crawled page
- Detect spelling issues, grammar issues, and placeholder content (e.g., "lorem ipsum", "placeholder", "TODO")
- Return issues per page: `{ "issues": [{ "page": "url", "text": "...", "type": "spelling|grammar|placeholder", "suggestion": "..." }] }`

### ui_advice

- Capture or analyze the homepage and key internal pages
- Generate high-level UI/UX feedback separately for desktop, mobile, and tablet viewports
- Use OpenRouter AI client in `infrastructure/ai/openrouter.go` to generate advice
- Focus on major usability issues only
- Return: `{ "advice": [{ "page": "url", "viewport": "desktop|mobile|tablet", "issues": ["..."] }] }`

## Implementation Guidelines

- The check must implement a common interface: `type Check interface { Run(ctx context.Context, targetURL string) (json.RawMessage, error) }`
- Use `context.Context` for cancellation and timeouts
- Handle errors gracefully — return partial results when possible
