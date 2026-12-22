# M10B Test Results

**Date:** 2026-12-23

| Suite / Check | Scope | Result | Exit Code |
|---|---|---|---|
| `pnpm --filter @dfbridge/api build` | `@dfbridge/api` (`RevenueModule`) | **PASS** | `0` |
| `pnpm --filter @dfbridge/web exec tsc --noEmit` | `@dfbridge/web` (`/revenue`, `/revenue/agent-roi`, `/revenue/vendors`) | **PASS** | `0` |
| `pnpm --filter @dfbridge/web build` | Next.js production build (`53/53` routes) | **PASS** | `0` |
| `milestone10b.test.js` | FX rounding, PHP-vs-JS numerical parity, NY->UTC date boundaries, RBAC, sales/vendor IDOR | **PASS (4/4)** | `0` |
| `milestone3a.test.js` | M3 Sales hierarchy & conversion regression | **PASS (6/6)** | `0` |
| `milestone5de.test.js` | M5 Campaign allocation & `getSalesRevenueProgress` regression | **PASS (2/2)** | `0` |
| `milestone6_manage_leads.test.js` | M6 Manage Leads visibility & IDOR regression | **PASS (3/3)** | `0` |
| `milestone8b.test.js` | M8 Marketing operations & delivery regression | **PASS (3/3)** | `0` |
| `milestone9c.test.js` | M9 Productivity & incentives regression | **PASS (2/2)** | `0` |
| Live HTTP Route Check | `/api/v1/health/database`, `/revenue`, `/revenue/agent-roi`, `/revenue/vendors` | **PASS (200 OK)** | `0` |
| Authenticated Browser QA (Chrome DevTools) | `/revenue`, `/revenue/agent-roi`, `/revenue/vendors` across Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`375×812`), Light & Dark | **PASS** | `0` console errors, `0` failed API requests, visual no-overflow verified; pagination, sorting, and `Overall` preset verified |
