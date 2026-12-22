# M8A Marketing Table Mapping

**Date:** 2026-12-22  
**Database:** `leads` (MySQL via `mysql2/promise`)

## Inspected Tables & Live Counts
1. `leads` (`23,812` rows)
   - `client_delivery_status` distribution: `Delivered` (`15,644`), `Pending` (`8,119`), `Accepted` (`30`), `Rejected` (`19`).
   - Email marketing columns: `email_status`, `email_status_comment`, `email_status_updated_by`, `email_status_updated_at`.
2. `campaign_delivery_files` (`49` rows)
   - Stores `campaign_id`, `file_name`, `file_path`, `format`, `notes`, `uploaded_by`, `created_at`.
3. `lead_activity` (`117,428` rows) & `qa_audit_logs` (`35,741` rows)
   - Audit trail for status transitions and delivery updates.
