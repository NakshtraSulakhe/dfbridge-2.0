# M6C Final Legacy-Parity Acceptance Audit

**Date:** 2026-12-18  
**Scope:** Duplicate Detection, Live Duplicate Lookup, Duplicate/Supp Review & Override, and 90-Day Client Domain Suppression (`LeadsDuplicatesService`, `LeadsEntryService`, `/leads/duplicates`, `/leads/suppression`).

## 1. Legacy Duplicate-Check Parity
- **`modules/leads/check_duplicates.php` + `findDuplicateLeads()` (`includes/functions.php:6065–6142`):**
  - Ported in `LeadsDuplicatesService.searchDuplicates()` (`POST /api/v1/leads/duplicates/search`).
  - Preserves matching across `first_name`, `last_name`, `email` (exact + `@domain` extraction), `company_name`, `search` (`email`, `first_name`, `last_name`, `company_name`, `lead_id`), `d.client_id` scoping when `campaign_id > 0`, and global `all_data` for privileged roles.
  - Hardens legacy behavior by masking cross-agent PII (`email = 'Protected'`, `can_open_detail = false`) and enforcing strict `vendor_id` / `client_id` / `agent_id` isolation.
- **`dfDuplicateValidateInput()` (`includes/functions.php:6286–6326`) & `findClientDomainSuppressionLead()` (`6358–6383`):**
  - Ported in `LeadsEntryService.runDuplicateAndSuppressionChecks()` under MySQL advisory lock `GET_LOCK('df_lead_dup_<campaignId>', 10)`.
  - Preserves 90-day client `Delivered` domain suppression (`client_delivery_status = 'Delivered'`, `LOWER(TRIM(company_domain))`, `UTC_TIMESTAMP() - INTERVAL 90 DAY`).

## 2. Suppression-File Behavior (`campaign_details.suppression_path`)
- Inspected all legacy callers (`includes/functions.php:4657, 10942, 11631`, `campaign-create.php`, `campaign-edit.php`, `campaign-details.php`).
- **Finding:** Legacy PHP stores `.csv`/`.xls`/`.xlsx` files in `uploads/campaign_files/suppression/` as downloadable campaign attachments; it does **not** parse or auto-match `suppression_path` during `agent.php`, `bulk-upload.php`, or `check_duplicates.php`.
- M6C preserves this behavior (`campaign_files[]` surfaced in `GET /api/v1/leads/suppression` without exposing raw server paths) and does not replace any hidden suppression-file matching logic.

## 3. Duplicate Resolution Parity (`Duplicate/Supp`)
- Verified MySQL `leads.qa_status` ENUM includes `'Duplicate/Supp'` (`includes/functions.php:4306, 8026`).
- Verified `modules/qa/action.php:22–23` permits `qa.action.endpoint` OR `leads.list.page` (`leads.manage`), matching `PRIVILEGED_REVIEW_ROLES` (`admin`, `director`, `manager_director`, `operations_director`, `operations_manager`, `qa`, `qa_agent`, `qa_manager`, `qa_director`).
- `LeadsDuplicatesService.resolveDuplicateLead()` updates `leads`, syncs `leads_<campaign_code>`, writes `qa_audit_logs`, and logs `lead_activity` (`duplicate_resolution`) inside `withTransaction`.

## 4. Regression & Database Integrity
- `milestone6a.test.ts` (**6/6**), `milestone6b.test.ts` (**5/5**), `milestone6c.test.ts` (**4/4**) — **15/15 PASS**.
- MySQL row counts unchanged (`leads: 23812`, `lead_files: 19383`, `lead_activity: 117428`, `form_submissions: 27433`, `qa_audit_logs: 35741` — **Delta = 0**).

## 5. Closure Decision
- **M6C is formally VERIFIED and CLOSED.** M6D (Bulk Upload) has not been started.
