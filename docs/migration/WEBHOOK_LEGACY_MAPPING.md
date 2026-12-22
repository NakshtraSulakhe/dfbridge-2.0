# Webhook Legacy Mapping (M6E Phase 0)

**Source:** `../Demandflowbridge-main/api/v1/webhook_lead.php` (lines 1–271)

## 1. Inbound Endpoint Specification
- **Method:** `POST` (plus `OPTIONS` preflight; `CORS *`).
- **Authentication:** Checks `?secret=`, `X-Webhook-Secret`, `X-API-Key`, or `Authorization: Bearer <token>` using `hash_equals` against `WEBHOOK_SECRET_KEY`.
  - **Legacy Security Defect:** Legacy file defines a hardcoded fallback secret in source and skips auth if `WEBHOOK_SECRET_KEY === ''`. In 2.0, require non-empty `process.env.WEBHOOK_SECRET_KEY` (never hardcode secrets; fail closed with `503`/`401` if unconfigured).
- **Payload Formats:** Single JSON object, array of objects `[...]`, or `{ data: [...] }`.
- **Identifier:** Extracts `lead_id` / `lead_reference_number` / `lead_code` / `reference` / `ref` / `id` (required).
- **Persistence:** Executes `INSERT INTO leads (...) VALUES (...) ON DUPLICATE KEY UPDATE ...`, conditionally updating non-empty/non-zero fields and normalizing `Approved` → `Qualified`, `Rejected` → `Disqualified`.
- **Response:** HTTP `200` with `{ status: 'success', processed_count, leads: [...], errors: [...] }`.
- **2.0 Gaps to Close:** Add dynamic `leads_<campaign_code>` sync, `lead_activity` audit logging, idempotency key / replay protection, and rate limiting.
