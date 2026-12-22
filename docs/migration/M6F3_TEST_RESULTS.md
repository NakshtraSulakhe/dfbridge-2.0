# M6F-3 Regression & Test Results

**Date:** 2026-12-19

## 1. Combined M6A–M6F Backend Regression Suite
**Command:** `pnpm --filter @dfbridge/api build; node --env-file=.env --test apps/api/dist/modules/leads/milestone6a.test.js apps/api/dist/modules/leads/milestone6b.test.js apps/api/dist/modules/leads/milestone6c.test.js apps/api/dist/modules/leads/milestone6d.test.js apps/api/dist/modules/leads/milestone6e1.test.js apps/api/dist/modules/campaigns/milestone6e2.test.js apps/api/dist/modules/leads/milestone6e3.test.js apps/api/dist/modules/leads/milestone6f1.test.js apps/api/dist/modules/leads/milestone6f2.test.js`  
**Result:** Exit code `0` — **35 pass, 0 fail, 0 cancelled, 0 skipped** (`3285.7585ms`)

| Suite | Passed | Notes |
|---|---|---|
| `milestone6a.test.js` (Agent Lead Entry) | 6/6 | PASS |
| `milestone6b.test.js` (My Leads & Edit) | 5/5 | PASS |
| `milestone6c.test.js` (Duplicate & Suppression) | 4/4 | PASS |
| `milestone6d.test.js` (Bulk Upload) | 5/5 | PASS |
| `milestone6e1.test.js` (Lead Export) | 4/4 | PASS |
| `milestone6e2.test.js` (Campaign Delivery Files) | 3/3 | PASS |
| `milestone6e3.test.js` (Hardened Webhooks & External APIs) | 3/3 | PASS |
| `milestone6f1.test.js` (Single-Lead Hard Delete) | 3/3 | PASS |
| `milestone6f2.test.js` (Global Purge — Isolated Synthetic Schema) | 2/2 | PASS |

## 2. Permissions, Typecheck & Builds
- `@dfbridge/permissions` test: **6/6 PASS** (`19` canonical roles, `67` permission keys, `125` route matchers)
- `@dfbridge/api` (`nest build`): **PASS** (exit code `0`)
- `@dfbridge/web` (`tsc --noEmit`): **PASS** (exit code `0`)
- `@dfbridge/web` production build (`NEXT_DIST_DIR=.next-verify pnpm --filter @dfbridge/web build`): **PASS** (exit code `0`, `43/43` static pages including `/leads/purge`)

## 3. Live Unauthenticated HTTP Protections (`http://localhost:4000`)
- `GET /api/v1/leads/purge/preview` → **`401`**
- `GET /api/v1/leads/purge/audits` → **`401`**
- `POST /api/v1/leads/purge` → **`401`**
- `DELETE /api/v1/leads/1` → **`401`**

## 4. Baseline MySQL Row Counts (Post-Test)
- `leads`: `23812`
- `campaign_delivery_files`: `49`
- `lead_files`: `19383`
- `lead_activity`: `117428`
- `form_submissions`: `27433`
- `qa_audit_logs`: `35741`
- `call_transcripts`: `1`
- `call_qa_analysis`: `1`
- `external_api_keys`: `0`
- `lead_deletion_audit`: `0`
- `dbms_audit_logs`: `147`
