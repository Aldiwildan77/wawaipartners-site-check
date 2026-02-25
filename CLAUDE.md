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

## Backend Architecture — Hexagonal (Ports & Adapters)

The backend follows strict hexagonal architecture. Every layer has exactly one responsibility.

### Layer rules

| Layer                             | Path                                | Rule                                                                                                                                                                               |
| --------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Entities**                      | `core/entities/`                    | Plain TypeScript types/interfaces. No imports from any other layer.                                                                                                                |
| **Repository interfaces (ports)** | `core/repositories/`                | Interfaces only. Defines _what_ is needed, not _how_. No third-party imports.                                                                                                      |
| **Core modules (domain)**         | `core/modules/`                     | Business logic. May import entities and repository interfaces. May use Node.js built-ins (`crypto`, etc.). **Must not** import infrastructure, third-party libraries, or handlers. |
| **Repository adapters**           | `repositories/<name>/repository.ts` | Implements a `core/repositories/` interface. Owns all DB/ORM calls (Kysely). May import third-party libraries (e.g. `otplib`).                                                     |
| **Infrastructure adapters**       | `infrastructure/<name>/`            | Implements a `core/repositories/` interface using external services (e.g. `jose`, Redis, mailer).                                                                                  |
| **Handlers**                      | `handlers/`                         | HTTP layer only — receive request, call a core module method, send response. No business logic, no direct DB calls, no third-party library calls.                                  |
| **Composition root**              | `cmd/api.ts` / `cmd/worker.ts`      | Only place where adapters are instantiated and wired together.                                                                                                                     |

### Dependency direction

```
handlers → core/modules → core/repositories ← repositories/adapters
                                            ← infrastructure/adapters
```

Arrows point **inward**. The core never depends on the outer layers.

### Checklist for new features

1. Define entity type in `core/entities/`
2. Define repository interface (port) in `core/repositories/`
3. Write business logic in `core/modules/` using the interface
4. Implement the interface in `repositories/` (DB) or `infrastructure/` (external APIs)
5. Wire everything in `cmd/api.ts`
6. Handler calls core module — nothing else

## Key Constraints

- Single-page experience — no multi-page routing on frontend
- No user accounts or authentication
- Email collected post-scan only (in a modal/dialog)
- Scans are one-time, results stored temporarily
- Must be responsive (desktop + mobile + tablet)
- Use OpenRouter for AI-powered UI advice generation
