# M6E Gap & Blocker Register (Phase 0)

| ID | Category | Finding / Risk | Status | Resolution Plan |
|---|---|---|---|---|
| GAP-M6E-01 | Security (Critical) | Legacy `api/get_lead.php`, `api/get_clients.php`, and `api/get_recording.php` have **no authentication** (`CORS *`). | **VERIFIED** (Code Inspected) | Do NOT replicate unauthenticated endpoints; require scoped API key / Bearer token in 2.0. |
| GAP-M6E-02 | Security (Critical) | Legacy `api/v1/webhook_lead.php` has a hardcoded fallback secret and skips auth if constant is empty. | **VERIFIED** (Code Inspected) | Require non-empty env `WEBHOOK_SECRET_KEY`, fail closed, add `leads_<code` sync & `lead_activity` logging. |
| GAP-M6E-03 | Audit Logging | Legacy `export.php` does not write export audit logs. | **VERIFIED** (Code Inspected) | Log export events in `audit_logs` and offload large exports (`> 2,000` rows) to BullMQ `exports` queue. |
| BLK-M6E-01 | Live External Consumer | No external CRM webhook caller or remote consumer credentials exist in local dev. | **BLOCKED** | Verify inbound webhook & scoped REST APIs via automated integration tests; mark remote consumer E2E `BLOCKED`. |
