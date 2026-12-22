# M6F-1 Single-Lead Hard Delete Implementation

**Date:** 2026-12-19  
**Backend:** `apps/api/src/modules/leads/leads-purge.service.ts` (`LeadsPurgeService.deleteSingleLead`), `apps/api/src/modules/leads/leads.controller.ts` (`DELETE /api/v1/leads/:id`)  
**Frontend:** `apps/web/src/app/leads/[id]/page.tsx` (`Delete Lead` action & confirmation modal)

## 1. Legacy Parity & Hardening
- **RBAC:** Enforces `SINGLE_DELETE_ALLOWED_ROLES` (`admin`, `director`, `manager_director`, `operations_director`) via `normalizeRole()` in both `@RequireRole(...)` and `LeadsPurgeService.assertCanDeleteLead()`. Blocks `clientId`/`vendorId` actors (IDOR).
- **Confirmation & Reason:** Requires typed `DELETE` (`confirmText`), mandatory `reason` (3–500 chars), and optional `deleteFiles` boolean.
- **Transaction:** Atomically deletes `lead_activity`, `lead_files`, `form_submissions`, `leads_<campaign_code> WHERE id = ? LIMIT 1` (resolved via `DynamicTableService.resolveTableName()`), and `leads WHERE id = ? LIMIT 1` (cascading `lead_tags` via `lead_tags_ibfk_1`).
- **QA & Transcript Retention (Deliberate Improvement over Legacy):** Preserves `qa_audit_logs`, `call_transcripts`, and `call_qa_analysis`, recording retained counts in `lead_deletion_audit`.
- **Durable Audit:** Writes `lead_deletion_audit` (`pending` → `completed` / `completed_with_file_warnings` / `failed`) and `dbms_audit_logs` (`module_source = 'm6f_lead_purge'`).
- **Physical File Safety:** When `deleteFiles === true`, unlinks only regular files inside `LeadStorageService.getRootDir()` after `realpath`/symlink checks; blocks `..` traversal and `uploads/` / `Demandflowbridge-main` paths.
