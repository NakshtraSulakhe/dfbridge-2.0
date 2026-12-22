# M6F-1 Security Audit — Single-Lead Hard Delete

**Date:** 2026-12-21  
**Scope:** `DELETE /api/v1/leads/:id` (`LeadsPurgeService.deleteSingleLead`) + `/leads/[id]` confirmation modal

| Security Control | Implementation | Evidence | Status |
|---|---|---|---|
| Authentication required | Global `AuthGuard` (unauthenticated returns `401`) | Live HTTP check: `DELETE /api/v1/leads/1` → `401` | **VERIFIED** |
| Legacy role allowlist | `@RequireRole('admin', 'director', 'manager_director', 'operations_director')` + `normalizeRole()` in `assertCanDeleteLead()` | `milestone6f1.test.js` (`4/4 PASS`) | **VERIFIED** |
| Unauthorized role rejection | `operations_manager` and `sdr` rejected with `ForbiddenException` (`403`) | `milestone6f1.test.js` | **VERIFIED** |
| Cross-client & cross-vendor IDOR | `if (user.clientId || user.vendorId) return false;` blocks scoped actors even if role matches | `clientIdorActor` & `vendorIdorActor` rejected (`403`) | **VERIFIED** |
| Input validation | `singleLeadDeleteZ` + `leadId > 0` + exact `DELETE` + `reason` (`3–500` chars) | `BadRequestException` on `0`, `WRONG`, `ab` | **VERIFIED** |
| Duplicate delete safety | Second delete of already-deleted lead returns `NotFoundException` (`404`) | `milestone6f1.test.js` | **VERIFIED** |
| SQL identifier safety | `DynamicTableService.resolveTableName()` + `assertSafeIdentifier()` + `INFORMATION_SCHEMA.TABLES` check | Rejects `'leads; DROP TABLE leads'` | **VERIFIED** |
| Atomic DB transaction | `withTransaction()` deletes `lead_activity`, `lead_files`, `form_submissions`, `leads_<campaign_code>`, and `leads` | Injected failure (`before_lead_delete`) rolls back cleanly | **VERIFIED** |
| Path traversal & symlink guard | `realpath()` / `lstat()` check against `LeadStorageService.getRootDir()`; blocks `..` and `uploads/` / `Demandflowbridge-main` | `../../etc/passwd` & `uploads/recordings/legacy_php_file.mp3` skipped | **VERIFIED** |
| Durable audit survival | `lead_deletion_audit` (`pending` → `completed` / `completed_with_file_warnings` / `failed`) + `dbms_audit_logs` | Survives `lead_activity` wipe; failed attempt recorded as `'failed'` | **VERIFIED** |
| QA & transcript retention | Retains `qa_audit_logs`, `call_transcripts`, `call_qa_analysis`; stores retained counts in `lead_deletion_audit` | `retainedCounts.qa_audit_logs === 1` | **VERIFIED** |
