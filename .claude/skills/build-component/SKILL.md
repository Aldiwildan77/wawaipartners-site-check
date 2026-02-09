---
name: build-component
description: Create or update a frontend React component for the Website QA Tool
argument-hint: <component-name>
disable-model-invocation: true
---

Create or update the frontend component `$ARGUMENTS` for the Wawai Website QA Tool. Follow CLAUDE.md for all conventions.

## Guidelines

- Place the component in `frontend/src/components/` (PascalCase filename, e.g., `ScanForm.tsx`)
- Use shadcn/ui primitives from `frontend/src/components/ui/` — do not build custom buttons, inputs, dialogs, etc.
- Use the theme tokens defined in CLAUDE.md (CSS variables via Tailwind classes)
- TypeScript only — co-locate types in the same file
- Keep components focused: one component per file
- Use React Server Components where possible; add `"use client"` only when needed (event handlers, state, effects)
- Ensure responsive design (mobile-first with Tailwind breakpoints)

## Key Components Reference

| Component         | Purpose                                            |
| ----------------- | -------------------------------------------------- |
| ScanForm          | URL input + QA check selection + submit button     |
| CheckSelector     | Checkbox group for the 4 QA checks                 |
| ScanProgress      | Progress bar + status text during scan             |
| EmailDialog       | Modal dialog requesting email after scan completes |
| ResultsDisplay    | Renders scan results by check type                 |
| PageCounterResult | Sub-component for Page Counter results             |
| LinkCheckerResult | Sub-component for Link Checker results             |
| ContentResult     | Sub-component for Content Checker results          |
| UIAdviceResult    | Sub-component for UI Advice results                |
| Header            | Top bar with Wawai branding and dark mode toggle   |

When building `$ARGUMENTS`, check if it needs to interact with other components above and ensure proper prop drilling or state management.
