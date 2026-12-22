# M6E Final Security Acceptance Audit

**Date:** 2026-12-19  
**Verification Basis:** Direct source inspection + automated unit/integration suites (`10/10 PASS`) + live unauthenticated HTTP probe (`http://localhost:4000`)

## 1. Live Unauthenticated HTTP Probe Results

| Endpoint | Method | HTTP Status | Expected | Result |
|---|---|---|---|---|
| `/api/v1/webhooks/leads` | `POST` | **`503`** | Fail closed when `WEBHOOK_SECRET_KEY` unset | **VERIFIED** |
| `/api/v1/external/leads` | `GET` | **`401`** | Require scoped API key | **VERIFIED** |
| `/api/v1/external/clients` | `GET` | **`401`** | Require scoped API key | **VERIFIED** |
| `/api/v1/external/recordings/1` | `GET` | **`401`** | Require scoped API key | **VERIFIED** |
| `/api/v1/leads/export` | `POST` | **`401`** | Require authenticated session | **VERIFIED** |
| `/api/v1/campaigns/87/delivery-files` | `GET` | **`401`** | Require authenticated session | **VERIFIED** |

## 2. Code-Level Security Controls Verified

| Control | File | Status |
|---|---|---|
| Export `operations_manager` 5-column restriction (`campaign_name`, `created_at`, `email`, `created_by_user`, `qa_status`) | `apps/api/src/modules/leads/leads-export.service.ts` | **VERIFIED** |
| CSV UTF-8 BOM, Excel text-forcing (`="1-10"`), formula-injection neutralization (`'`) | `apps/api/src/modules/leads/leads-export.service.ts` | **VERIFIED** |
| Export audit trail (`dbms_audit_logs`, `module_source = 'm6e_lead_export'`) | `apps/api/src/modules/leads/leads-export.service.ts` | **VERIFIED** |
| Delivery-file role gating (`PRIVILEGED_DELIVERY_UPLOAD_ROLES`), 50 MB limit, allowed extension whitelist (`csv`, `xls`, `xlsx`, `zip`, `pdf`, `json`) | `apps/api/src/modules/campaigns/campaign-delivery.service.ts` | **VERIFIED** |
| Delivery-file path traversal guard (`absPath.startsWith(this.storageRoot + path.sep)`) & IDOR protection (`WHERE id = ? AND campaign_id = ?`) | `apps/api/src/modules/campaigns/campaign-delivery.service.ts` | **VERIFIED** |
| Webhook fail-closed (`503`) on missing `WEBHOOK_SECRET_KEY`, `crypto.timingSafeEqual`, rate limit (`429`), idempotency cache, `200`-item batch cap | `apps/api/src/modules/leads/leads-external.service.ts` | **VERIFIED** |
| Dynamic table identifier validation (`DynamicTableService.resolveTableName`) & explicit `id = dbLeadId` sync inside `withTransaction()` | `apps/api/src/modules/leads/leads-external.service.ts` | **VERIFIED** |
| External API keys stored only as SHA-256 `key_hash`; expiry, revocation, `client_id`, `campaign_ids`, and scope checks (`401`/`403`) | `apps/api/src/modules/leads/leads-external.service.ts` | **VERIFIED** |
| Recording stream authorization & safe path resolution (`LeadStorageService.resolveDownload`) | `apps/api/src/modules/leads/leads-external.service.ts` | **VERIFIED** |
| No hardcoded real secrets in source, tests, or docs | Inspected M6E files | **VERIFIED** |
| Live remote external consumer integration | No remote endpoints/credentials | **BLOCKED** |
