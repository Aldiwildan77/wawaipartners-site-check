# Wawai Website QA Tool

## Project Overview

Free, single-page website quality checker (lead magnet). Users scan a website for common issues without an account. Email is required **only to view results** after scan completes.

**URLs:** `sitecheck.wawaipartners.com`

## Architecture

```
sitecheck/
├── frontend/          # Next.js 14+ (App Router) with TypeScript
│   └── ...
├── backend/           # Go service with echo router
│   └── ...
└── CLAUDE.md
```

## Tech Stack

| Layer    | Technology                                     |
| -------- | ---------------------------------------------- |
| Frontend | Next.js 14+ (App Router), TypeScript, Tailwind |
| UI       | shadcn/ui (flat/minimal)                       |
| Backend  | Go (echo router)                               |
| Email    | Resend or SMTP                                 |

## Design System — Theme Tokens

Use CSS variables. shadcn/ui theming via `globals.css`.

### Light Mode

- `--background: #ffffff`
- `--surface: #f9fafb`
- `--border: #e5e7eb`
- `--text-primary: #111827`
- `--text-secondary: #6b7280`
- `--primary: #2563eb`
- `--primary-hover: #1d4ed8`
- `--primary-subtle: #eff6ff`

### Dark Mode

- `--background: #0b0f19`
- `--surface: #111827`
- `--border: #1f2937`
- `--text-primary: #f9fafb`
- `--text-secondary: #9ca3af`
- `--primary: #3b82f6`
- `--primary-hover: #60a5fa`
- `--primary-subtle: #1e3a8a`

## User Flow

1. Enter website URL
2. Select QA checks (one or more)
3. Click **Perform Website Check**
4. Progress indicator shown during scan
5. Scan completes → modal requests email
6. Email entered → results displayed on-screen + sent via email

## QA Checks

| Check           | What it does                                                              |
| --------------- | ------------------------------------------------------------------------- |
| Page Counter    | Crawl domain, count/list internal pages                                   |
| Link Checker    | Find broken links (4xx/5xx), buttons without links, bad destinations      |
| Content Checker | Detect spelling/grammar issues and placeholder content (lorem ipsum)      |
| UI Advice       | High-level UX feedback for homepage + key pages (desktop, mobile, tablet) |

## API Contract (suggested)

```
POST /api/scan
Body: { "url": "https://example.com", "checks": ["page_counter", "link_checker", "content_checker", "ui_advice"] }
Response: { "scan_id": "uuid" }

GET /api/scan/:id/status
Response: { "status": "running|completed|failed", "progress": 0.65 }

POST /api/scan/:id/results
Body: { "email": "user@example.com" }
Response: { "results": { ... } }
```

## Conventions

- **Frontend:** Use `pnpm`. Components in PascalCase. One component per file. Co-locate types.
- **Backend:** Standard Go project layout. Use `context.Context` everywhere. Return structured errors.
- **Naming:** camelCase in TS, snake_case in Go.
- **No over-engineering:** No auth, no user accounts, no persistent profiles. Keep it minimal.
- **Security:** Sanitize all URL inputs. Prevent SSRF (allowlist public IPs, block private ranges). Never execute JS from scanned pages.
- **Error handling:** Graceful fallback for unreachable URLs. Partial results for large sites with clear messaging.

## Commands

```bash
# Frontend
cd frontend && pnpm dev          # Dev server
cd frontend && pnpm build        # Production build
cd frontend && pnpm lint         # Lint

# Backend
cd backend && go run ./cmd/server   # Dev server
cd backend && go test ./...         # Tests
cd backend && go build ./cmd/server # Build binary
```

## Key Constraints

- Single-page experience — no multi-page routing on frontend
- No user accounts or authentication
- Email collected post-scan only (in a modal/dialog)
- Scans are one-time, results stored temporarily
- Must be responsive (desktop + mobile + tablet)
- Use OpenRouter for AI-powered UI advice generation
