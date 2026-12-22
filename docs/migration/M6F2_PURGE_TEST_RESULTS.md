# M6F-2 Global Purge Test Results

**Date:** 2026-12-21  
**Test File:** `apps/api/src/modules/leads/milestone6f2.test.ts` (Isolated Temporary Schema `m6f2_syn_*` — **0** impact on real `23,812` leads)

- **2/2 PASS** in `milestone6f2.test.js`:
  1. `enforces leads.purge authorization, confirmation, reason, dry-run integrity, and drift detection` — **PASS**
  2. `rolls back cleanly on injected failure and then executes full isolated purge with retained QA & durable audit` — **PASS**
- **Combined Regression:** M6A–M6F-2 + Manage Leads (`milestone6_manage_leads.test.js`) all executed against `apps/api/dist/`.
