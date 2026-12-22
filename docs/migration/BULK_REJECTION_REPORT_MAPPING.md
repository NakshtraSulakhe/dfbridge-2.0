# Bulk Rejection Report Mapping (M6D)

- **Source:** `lead_upload_rejections` (`run_id`, `row_num`, `row_json`, `reason_json`) joined with `lead_upload_runs`.
- **Columns:** `row_num`, `field`, `error_reason`, plus sanitized input columns from `row_json` (never exposing existing DB lead PII).
- **Security:**
  - CSV formula-injection neutralization (`=`, `+`, `-`, `@` prefixed with `'`).
  - Strict authorization: only `run.uploaded_by === user.id` or `PRIVILEGED_BULK_ROLES` may download `GET /api/v1/leads/bulk-upload/runs/:runId/rejections`.
  - Supports both `format=csv` and `format=xlsx` downloads.
