# VETXUILT automated test agents

## Agent suites

- **Code/runtime agent**: checks homepage runtime exceptions and local request failures. Static checks are separate commands.
- **Navigation agent**: checks all public and protected routes (`/`, `/projects`, `/projects/demo-1`, `/developers`, `/developers/demo-dev-1`, `/how-it-works`, `/trust`, `/login`, `/signup`, `/post-project`, `/dashboard`, `/verification`, `/profile`, `/messages`, `/notifications`, `/admin`), expected headings, redirects, key navigation, and internal links.
- **Marketplace workflow agent**: smoke-tests auth forms, marketplace filters/sorting, developer directory filters, post-project form, and protected-route access checks without mutating production data.
- **Security baseline agent**: checks baseline response headers, 404 behavior, unauthenticated admin UI controls, and that the payment endpoint refuses to process or report a payment as paid without configured provider credentials.

These are independent automated test suites. They report observed behavior on the local app and sample/unconfigured mode.

## Install and run

```bash
npm ci
npx playwright install chromium
npm run lint
npm run typecheck
npm run build
npm run test:agents
npm run test:report
```

The Playwright config starts `next dev` on port `3100` (configurable via `PLAYWRIGHT_PORT`) when `PLAYWRIGHT_BASE_URL` is not set. If you want to test an existing server on port 3000, set `PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000`. The HTML report is at `playwright-report/index.html`; the chart dashboard is at `test-results/agent-dashboard.html`.

## Supabase and integration tests

The public-route and protected-redirect smoke tests run safely with placeholder values in the public `.env` file (`isSupabaseConfigured()` treats placeholder values as unconfigured). To test authenticated user flows end-to-end, configure a dedicated Supabase test project in `.env.local` and run migrations `0001`–`0003`. Never put service-role keys in browser-visible `NEXT_PUBLIC_*` variables.

## One-command full run

```bash
npm run test:all
```

The runner executes lint, TypeScript checking, the production build, browser agents, then creates the chart dashboard.
