# M6D Bulk Upload Implementation

## Scope
Milestone 6D implements **Bulk Lead Upload (`/leads/bulk-upload`)** and resolves **`GAP-M6C-02`** (`evaluateDuplicateLimit` shared legacy duplicate threshold parity across M6A and M6D).

## Implemented Components
- **Shared Duplicate Threshold Helper (`apps/api/src/modules/leads/lead-duplicate-rules.util.ts`):**
  - `evaluateDuplicateLimit(existingCount, inBatchCount, acceptedDuplicates)` reproduces legacy `dfDuplicateValidateInput()` (`limit = max(1, accepted_duplicates)`, blocked when `current >= limit`) across `0`, `1`, `2`, `3`.
  - Wired into both `LeadsEntryService` (M6A) and `LeadsBulkService` (M6D).
- **Bulk Upload Service (`apps/api/src/modules/leads/leads-bulk.service.ts`):**
  - Campaign-specific 15 base fields + visible non-file custom fields from `forms.schema_json` (`getBulkCampaignMeta`).
  - Real `.xlsx` (SheetJS) & UTF-8 `.csv` template generation with `#ACCEPTED_VALUES` and `#SAMPLE` rows (`generateTemplate`).
  - Row-by-row partial-success import (`processBulkUpload`) with optional recording ZIP (`AdmZip`, zip-slip/path-traversal guard, entry/size bomb limits, audio extension check, duplicate ZIP filename rejection), `GET_LOCK('df_lead_dup_<campaignId>', 10)`, 90-day client `Delivered` suppression, idempotency token replay, and `lead_upload_runs` / `lead_upload_rejections` tracking.
  - Scoped run history (`listUploadRuns`) and formula-neutralized CSV/XLSX rejection reports (`getRejectionReport`).
- **Controller & Frontend:**
  - `LeadsController` endpoints under `/api/v1/leads/bulk-upload/*`.
  - `/leads/bulk-upload` ([page.tsx](file:///c:/Users/nakshtra_sulakhe/Desktop/CRM_2.0/demandflow-bridge-2/apps/web/src/app/leads/bulk-upload/page.tsx)) using `@dfbridge/ui` Neumorphism Light/Dark components.
