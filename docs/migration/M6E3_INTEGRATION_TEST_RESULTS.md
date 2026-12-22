# M6E-3 Integration Test Results

**Date:** 2026-12-19  
**Command:** `pnpm --filter @dfbridge/api build; node --env-file=.env --test apps/api/dist/modules/leads/milestone6e1.test.js apps/api/dist/modules/campaigns/milestone6e2.test.js apps/api/dist/modules/leads/milestone6e3.test.js`  
**Result:** Exit code `0` — **10 pass, 0 fail, 0 cancelled, 0 skipped** (`1678.6751ms`)

- **M6E-1 (`milestone6e1.test.js`):** 4/4 PASS
- **M6E-2 (`milestone6e2.test.js`):** 3/3 PASS
- **M6E-3 (`milestone6e3.test.js`):** 3/3 PASS
  - `fails closed when WEBHOOK_SECRET_KEY is missing or wrong` — PASS
  - `processes webhook batch upserts, syncs dynamic campaign table, and enforces idempotency` — PASS
  - `enforces scoped external API keys, client/campaign isolation, expiry, and revocation` — PASS
