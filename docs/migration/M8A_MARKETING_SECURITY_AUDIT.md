# M8A Marketing Security Audit

**Date:** 2026-12-22

- **Campaign Scope:** Enforce `getOpsVisibleCampaignIdsForUser` on all Marketing & Email Leads queries and mutations.
- **File & Recording Access:** Reuse M7C `QaRecordingService` + `LeadStorageService` (no physical path exposure, path traversal protection).
- **Delivery Authorization:** Restrict `client_delivery_status` transitions to authorized `admin`, `director`, `manager_director`, `operations_director` roles, with transactional `lead_activity` audit logging.
