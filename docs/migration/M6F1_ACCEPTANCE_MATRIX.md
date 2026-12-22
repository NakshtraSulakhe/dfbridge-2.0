# M6F-1 Acceptance Matrix — Single-Lead Hard Delete

**Date:** 2026-12-21  
**Overall M6F-1 Status:** **VERIFIED** (0 existing business leads modified; M7 **NOT STARTED**)

| # | Requirement / Test Case | Method | Status |
|---|---|---|---|
| 1 | Authorized `admin` deletion | `milestone6f1.test.js` | **VERIFIED** |
| 2 | Authorized `director` deletion | `milestone6f1.test.js` | **VERIFIED** |
| 3 | Authorized `manager_director` deletion | `milestone6f1.test.js` | **VERIFIED** |
| 4 | Authorized `operations_director` deletion | `milestone6f1.test.js` | **VERIFIED** |
| 5 | Unauthorized `operations_manager` rejection (`403`) | `milestone6f1.test.js` | **VERIFIED** |
| 6 | Unauthorized `sdr`/agent rejection (`403`) | `milestone6f1.test.js` | **VERIFIED** |
| 7 | Missing authentication (`401`) | Live HTTP probe (`DELETE /api/v1/leads/1`) | **VERIFIED** |
| 8 | Missing/short deletion reason (`400`) | `milestone6f1.test.js` | **VERIFIED** |
| 9 | Incorrect confirmation text (`400`) | `milestone6f1.test.js` | **VERIFIED** |
| 10 | Invalid lead ID (`0` → `400`, missing → `404`) | `milestone6f1.test.js` | **VERIFIED** |
| 11 | Cross-client IDOR attempt (`403`) | `milestone6f1.test.js` | **VERIFIED** |
| 12 | Cross-vendor IDOR attempt (`403`) | `milestone6f1.test.js` | **VERIFIED** |
| 13 | Invalid dynamic table identifier rejected | `milestone6f1.test.js` (`assertSafeIdentifier`) | **VERIFIED** |
| 14 | Duplicate delete request (`404`) | `milestone6f1.test.js` | **VERIFIED** |
| 15 | Transaction rollback on injected failure | `milestone6f1.test.js` | **VERIFIED** |
| 16 | Durable audit record survives `lead_activity` wipe | `milestone6f1.test.js` (`lead_deletion_audit`) | **VERIFIED** |
| 17 | QA/transcript retention counts recorded | `milestone6f1.test.js` | **VERIFIED** |
| 18 | Path traversal attempt blocked (`../../etc/passwd`) | `milestone6f1.test.js` | **VERIFIED** |
| 19 | Legacy PHP storage file protected (`uploads/...`) | `milestone6f1.test.js` | **VERIFIED** |
| 20 | Physical file cleanup disabled (`false`) & enabled (`true`) | `milestone6f1.test.js` | **VERIFIED** |
| 21 | Authenticated Browser QA (modal opened & cancelled on `/leads/12468665`, Light/Dark) | Browser subagent (`d5e04089-e992-4816-ad7b-14475ec17946`) | **VERIFIED** |
| 22 | M6A–M6E + M6F-1 regression suite | `node --test` (**34/34 PASS**) | **VERIFIED** |
| 23 | `@dfbridge/permissions` tests | `node --test` (**6/6 PASS**) | **VERIFIED** |
| 24 | API build, Web typecheck & Web production build | `nest build`, `tsc --noEmit`, `next build` (**43/43**) | **VERIFIED** |
| 25 | MySQL baseline row-count integrity (`0` delta) | Direct read-only query (`leads: 23812`) | **VERIFIED** |
