# M6 Final Regression Results

**Date:** 2026-12-21

## 1. Temp-Table Collision Resolution
- **Root Cause:** `milestone6e3.test.ts` queried `INFORMATION_SCHEMA.TABLES` for `leads_%` and picked up temporary `leads_m6btst_*` tables created concurrently by `milestone6b.test.ts`.
- **Fix:** Excluded `t.table_name NOT LIKE 'leads_m6%'` in `milestone6e3.test.ts` and used `assert.ok(res.total >= expectedTotal)` in `milestone6_manage_leads.test.ts` for concurrent safety.

## 2. Suite Results
- **Concurrent M6A–M6F2 + Manage Leads (10 suites):** **39 pass, 0 fail, 0 cancelled, 0 skipped**
- **`@dfbridge/permissions`:** **6 pass, 0 fail** (`19` roles, `67` permissions, `125` route matchers)
- **Builds & Typecheck:**
  - `pnpm --filter @dfbridge/api build` (`nest build`): **exit `0`**
  - `pnpm --filter @dfbridge/web typecheck` (`tsc --noEmit`): **exit `0`**
  - `NEXT_DIST_DIR=.next-verify pnpm --filter @dfbridge/web build`: **exit `0`** (`44/44` static pages)
