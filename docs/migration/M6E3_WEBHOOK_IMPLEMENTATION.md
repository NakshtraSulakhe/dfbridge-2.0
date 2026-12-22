# M6E-3 Hardened Webhook Implementation

**Date:** 2026-12-19  
**Source:** `../Demandflowbridge-main/api/v1/webhook_lead.php`

## 1. Endpoints & Services
- **Controller:** `apps/api/src/modules/leads/leads-external.controller.ts` (`LeadsWebhooksController`, `POST /api/v1/webhooks/leads`)
- **Service:** `apps/api/src/modules/leads/leads-external.service.ts` (`LeadsExternalService.processWebhookLeads`)

## 2. Hardening Applied
- **Fail-closed secret verification:** Returns `503 ServiceUnavailableException` if `process.env.WEBHOOK_SECRET_KEY` is missing or empty (no hardcoded fallback secret, never skips auth).
- **Constant-time comparison:** Uses `crypto.timingSafeEqual` with byte-length guard.
- **Rate limiting:** In-memory sliding window per IP (`WEBHOOK_RATE_LIMIT_PER_MIN`, default `60/min`) returning HTTP `429`.
- **Idempotency:** Supports `Idempotency-Key` / `X-Idempotency-Key` header (15-min TTL cache returning `idempotent_replay: true`).
- **Batch & normalization:** Accepts single object, array `[...]`, or `{ data: [...] }` (capped at `200` leads/request); maps `Approved` → `Qualified` and `Rejected` → `Disqualified`; defaults `client_delivery_status` to `'Pending'` on insert without overwriting on update.
- **Legacy schema parity & dynamic table sync:** Uses exact MySQL columns (`leads.contact_phone`, `leads.qa_comment`, `leads_<campaign_code>.id = dbLeadId`, `lead_code`, `phone`, `lead_comment`, `lead_activity.actor_id`, `lead_activity.meta_json`) inside `withTransaction()`.
- **Audit trail:** Writes `dbms_audit_logs` (`module_source = 'm6e_webhook'`, `action = 'webhook_lead_upsert'`) without logging raw secrets.
