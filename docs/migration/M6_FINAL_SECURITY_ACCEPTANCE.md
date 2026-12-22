# M6 Final Security Acceptance

**Date:** 2026-12-21

- **RBAC & IDOR:** Enforced across all M6A–M6F2 + Manage Leads endpoints (`AuthGuard`, `RolesGuard`, `PermissionsGuard`, `clientId`/`vendorId` isolation).
- **Export Consistency:** `operations_manager` restricted to 5 base columns; `ResponseTransformInterceptor` bypasses `StreamableFile` and `Buffer`.
- **Webhooks & External APIs:** Fail-closed `503` when `WEBHOOK_SECRET_KEY` unset, `crypto.timingSafeEqual`, rate limiting, SHA-256 hashed scoped API keys with expiry/revocation.
- **Destructive Safety (M6F-1 & M6F-2):** Typed `DELETE` / `DELETE ALL`, mandatory reason, `GET_LOCK` advisory lock, SHA-256 `previewSnapshotHash`, atomic `withTransaction()` rollback, 2.0-only storage cleanup (`../Demandflowbridge-main/` protected), durable `lead_deletion_audit` + `dbms_audit_logs`, and explicit `qa_audit_logs` / `call_transcripts` / `call_qa_analysis` retention.
