# M6F-2 Global Lead Purge Implementation

**Date:** 2026-12-19  
**Backend:** `apps/api/src/modules/leads/leads-purge.service.ts` (`previewGlobalPurge`, `executeGlobalPurge`, `listPurgeAudits`), `apps/api/src/modules/leads/leads.controller.ts` (`GET /api/v1/leads/purge/preview`, `GET /api/v1/leads/purge/audits`, `POST /api/v1/leads/purge`)  
**Frontend:** `apps/web/src/app/leads/purge/page.tsx`

## 1. Architecture & Safety Controls
- **RBAC:** Protected by `@RequirePermission('leads.purge', 'leads.purge.page')` + `LeadsPurgeService.assertCanPurgeLeads()`.
- **Read-Only Dry-Run Preview:** Computes live counts across `leads`, `lead_activity`, `lead_files`, `form_submissions`, all `leads_<campaign_code>` tables, retained QA/transcript/delivery tables, and 2.0-eligible vs protected legacy file paths, returning a SHA-256 `previewSnapshotHash`.
- **Two-Step Execution & Concurrency Lock:** Requires `DELETE ALL`, mandatory `reason`, `finalConfirmed === true`, `GET_LOCK` advisory lock, and fresh `previewSnapshotHash` match (`409 Conflict` if counts drifted).
- **Transaction & Filesystem Separation:** Executes `DELETE` statements in `withTransaction()`, commits, releases lock, and then performs safe 2.0-only file cleanup (`cleanupStorageFiles()`).
- **Durable Audit:** Records `lead_deletion_audit` (`operation_type = 'global_purge'`) and `dbms_audit_logs` (`module_source = 'm6f_lead_purge'`).
