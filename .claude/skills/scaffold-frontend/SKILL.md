---
name: scaffold-frontend
description: Initialize the Vite + React frontend project with shadcn/ui, Tailwind, TypeScript, and the theme from CLAUDE.md
disable-model-invocation: true
---

Scaffold the frontend for the Wawai Website QA Tool using Vite. Follow CLAUDE.md for all conventions.

## Steps

1. Initialize a Vite + React + TypeScript project inside `frontend/`:
   ```bash
   cd frontend && pnpm create vite@latest . --template react-ts
   ```

2. Install dependencies:
   ```bash
   pnpm install
   pnpm add -D tailwindcss postcss autoprefixer
   pnpm add react-router-dom
   ```

3. Initialize Tailwind CSS:
   ```bash
   pnpm dlx tailwindcss init -p
   ```

   Update `tailwind.config.js`:
   ```js
   content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"]
   ```

4. Install and initialize shadcn/ui for Vite:
   ```bash
   pnpm dlx shadcn@latest init
   ```
   Select: Vite, TypeScript, default style

5. Configure the theme tokens in `src/index.css` using the exact color values from CLAUDE.md (Light Mode and Dark Mode CSS variables). Map them to shadcn/ui's CSS variable system.

6. Install these shadcn/ui components (minimum needed for v1):
   - button
   - input
   - card
   - dialog
   - checkbox
   - progress
   - alert

7. Create the base single-page layout in `src/App.tsx` with:
   - A header with the Wawai branding
   - The URL input form area
   - QA check selection (checkboxes)
   - A "Perform Website Check" primary CTA button
   - A results area (hidden until scan completes)

8. Create an API client utility in `src/lib/api.ts` that matches the API contract from CLAUDE.md:
   - `startScan(url, checks)` → POST /api/scan
   - `getScanStatus(scanId)` → GET /api/scan/:id/status
   - `getResults(scanId, email)` → POST /api/scan/:id/results

9. Set up dark mode using a simple theme provider (since we don't have next-themes in Vite).

10. Verify the project builds cleanly with `pnpm build`.
