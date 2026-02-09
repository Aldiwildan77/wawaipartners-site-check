# Copilot Instructions for Wawai Website QA Tool

## Architecture Overview

**Single-page SPA** for scanning websites without authentication. Frontend (Vite+React) streams requests to a Go backend that crawls the target domain and runs one or more concurrent checks.

### Data Flow

1. User enters website URL → selects QA checks (page_counter, link_checker, content_checker, ui_advice)
2. Frontend → `POST /api/scan` → Backend generates scan_id and starts async job
3. Frontend polls `GET /api/scan/:id/status` for progress
4. Scan completes → Frontend shows email modal → `POST /api/scan/:id/results` with email
5. Results displayed on-screen + sent via Resend/SMTP

### Tech Stack Rationale

- **Frontend:** Vite (speed) + shadcn/ui (minimal flat design + customizable theming) + Tailwind (responsive)
- **Backend:** Go with Echo (lightweight, concurrent, low memory) + context.Context for cancellation
- **AI/UX:** OpenRouter API for UI advice generation (cost-effective, no vendor lock-in)
- **Crawler:** Custom pkg/crawler for SSRF safety (allowlist public IPs, block private ranges)

## Project Conventions

### Language-Specific

- **TypeScript:** camelCase, PascalCase for components, one component per file with co-located types
- **Go:** snake_case, context.Context everywhere, return structured errors

### Backend Architecture (Go)

```
backend/
├── cmd/server/main.go          # Entry point
├── core/{module,entity}         # Business logic (page_counter, link_checker, content_checker, ui_advice)
├── handler/http/scan.go         # HTTP handlers
├── infrastructure/              # External integrations (AI, email, logger, middleware, crawler)
├── pkg/                         # Utilities (security, conversion, string helpers, crawler logic)
└── repository/                  # Data persistence (optional; no persistent DB for v1)
```

**Key Pattern: Check Interface**  
All QA checks implement:

```go
type Check interface {
    Run(ctx context.Context, targetURL string) (json.RawMessage, error)
}
```

See `core/module/{page_counter,link_checker,content_checker,ui_advice}.go` for implementations.

### Frontend Architecture (React)

```
frontend/src/
├── App.tsx                          # Main single-page layout
├── lib/api.ts                       # API client (startScan, getScanStatus, getResults)
├── components/
│   ├── ui/                          # shadcn/ui primitives (button, input, dialog, card, etc.)
│   ├── ScanForm.tsx                 # URL input + QA check selection + submit button
│   ├── ScanProgress.tsx             # Progress indicator during scan
│   ├── EmailDialog.tsx              # Modal requesting email after completion
│   ├── ResultsDisplay.tsx           # Routes results to check-specific sub-components
│   ├── PageCounterResult.tsx        # Renders crawled pages list
│   ├── LinkCheckerResult.tsx        # Renders broken links grouped by page
│   ├── ContentResult.tsx            # Renders spelling/grammar/placeholder issues
│   └── UIAdviceResult.tsx           # Renders AI-generated UX feedback by viewport
└── index.css                        # Theme tokens (CSS variables from CLAUDE.md)
```

**Key Pattern: Component Co-location**  
Types live in the same file as components. Example:

```tsx
interface ScanFormProps {
  onSubmit: (url: string, checks: string[]) => void;
  isLoading: boolean;
}
export function ScanForm({ ... }: ScanFormProps) { ... }
```

## Critical Patterns

### Adding a New QA Check

1. Create `backend/core/module/{check_name}.go` implementing the Check interface
2. Create `backend/core/entity/{check_name}.go` for result types
3. Register in `core/module/facade.go` to run it with others
4. Create frontend `components/{CheckName}Result.tsx` to display results
5. Update `components/CheckSelector.tsx` to list the new check
6. Update CLAUDE.md and API docs

### Building a New Component

1. Place in `frontend/src/components/{ComponentName}.tsx` (PascalCase)
2. Use only shadcn/ui primitives—no custom button/input/dialog implementations
3. Import theme colors via Tailwind (e.g., `bg-primary`, `text-text-primary`)
4. Always include responsive design: mobile-first with Tailwind breakpoints
5. Co-locate TypeScript interfaces/types in same file

## Build & Run Commands

```bash
# Frontend (pnpm)
cd frontend && pnpm install
cd frontend && pnpm dev           # Dev server (http://localhost:5173)
cd frontend && pnpm build         # Production build
cd frontend && pnpm lint          # Run linter

# Backend (Go)
cd backend && go mod tidy
cd backend && go run ./cmd/server  # Dev server (http://localhost:8080)
cd backend && go test ./...       # Run all tests
cd backend && go build ./cmd/server
```

## Theme System

Use **CSS variables** in `frontend/src/index.css`. Defined in light/dark modes per CLAUDE.md:

```css
--background, --surface, --border, --text-primary, --text-secondary, --primary, --primary-hover, --primary-subtle
```

Access via Tailwind: `bg-background`, `text-text-primary`, `border-border`, etc.

Dark mode toggle managed at app root; use `prefers-color-scheme` or a context provider.

## Integration Points

### Email

- **Provider:** Resend API or SMTP (configured via env)
- **When:** After scan completes and user provides email
- **Format:** Attach scan results JSON + HTML summary

### OpenRouter (UI Advice)

- **Endpoint:** `infrastructure/ai/openrouter.go`
- **Usage:** Generate UX feedback for desktop/mobile/tablet viewports
- **Prompt:** "Review this HTML/screenshot and provide high-level UX feedback only" (avoid generic advice)

### Crawler

- **Module:** `pkg/crawler/crawler.go`
- **Safety:** Block private IPs, enforce domain allowlist, no JavaScript execution
- **Used By:** All checks (page_counter, link_checker, content_checker, ui_advice)

## Security Constraints

- **SSRF Prevention:** Allowlist public IP ranges; block 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 127.0.0.1
- **No Script Execution:** Scan HTML/DOM only; never `eval()` or execute JS from target domain
- **URL Sanitization:** Validate input URLs before crawling; reject malformed or suspicious patterns
- **Rate Limiting:** Apply per-IP limits to prevent abuse (middleware)

## No Over-Engineering

- **No persistent auth/accounts:** Email collected post-scan for one-time results delivery
- **No multi-step workflows:** Single-page experience only
- **Partial results OK:** If scan times out, return what was collected with a clear warning
- **Temporary storage:** Scan results need not persist beyond email delivery (Redis or in-memory cache is fine)

## Files to Know

| File                                                  | Purpose                                              |
| ----------------------------------------------------- | ---------------------------------------------------- |
| [CLAUDE.md](../CLAUDE.md)                             | Project spec, tech stack, theme tokens, API contract |
| `.claude/skills/scaffold-{frontend,backend}/SKILL.md` | Scaffolding checklists for new projects              |
| `.claude/skills/add-check/SKILL.md`                   | How to implement a new QA check                      |
| `.claude/skills/build-component/SKILL.md`             | How to build a new React component                   |
| `.github/copilot-instructions.md`                     | This file                                            |

## Questions?

Refer to CLAUDE.md for the canonical spec. If a decision is not documented there, check `.claude/skills/` for implementation examples.
