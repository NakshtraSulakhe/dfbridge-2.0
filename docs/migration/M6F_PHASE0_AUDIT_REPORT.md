# M6F Phase 0 Audit Report — Legacy Lead Purge & Deletion

**Date:** 2026-12-19  
**Status:** **PHASE 0 COMPLETE (READ-ONLY)** — Awaiting user approval before any implementation.

## 1. Executive Summary
Legacy PHP implements two distinct lead deletion mechanisms:
1. **Single-Lead Hard Delete** (`modules/leads/leads-edit.php:240–268`, `includes/functions.php:5840–5930`): Restricted to `admin`, `director`, `manager_director`, and `operations_director` via `canDeleteLeadForUser()` / `canDeleteLeadForActor()`, requiring CSRF + typing `DELETE`. Deletes `lead_activity`, `lead_files`, `form_submissions`, `leads_<campaign_code> WHERE id = ?`, and `leads WHERE id = ?` in a transaction, with optional disk unlinking (`delete_files=1`).
2. **Global Lead Purge** (`modules/leads/leads-purge.php:1–172`): Guarded by `leads.purge.page` / `leads.purge`, requiring CSRF + typing `DELETE ALL`. Wipes all rows from `lead_activity`, `lead_files`, `form_submissions`, `leads`, and every `leads_<campaign_code>` table in a transaction, with optional disk unlinking (`delete_files=1`).

## 2. Key Risks Identified
- **No persistent audit log** in legacy PHP (`lead_activity` is deleted during purge/delete).
- **Orphaned records** in `qa_audit_logs` (`35,741` rows), `call_transcripts` (`1` row), and `call_qa_analysis` (`1` row).
- **No soft delete, archive, or restore** in legacy PHP.
- **Parallel-run hazard:** 2.0 must never unlink files inside `../Demandflowbridge-main/`.

## 3. Recommended Implementation Phases (Pending Approval)
1. **M6F-1:** Single-Lead Delete API (`DELETE /api/v1/leads/:id`) + UI confirmation modal on `/leads/my` / `/leads/[id]` with mandatory reason & `dbms_audit_logs`.
2. **M6F-2:** Scoped/Global Purge API + `/leads/purge` UI (`leads.purge` / `leads.purge.page`) with dry-run count preview, typed confirmation, mandatory reason, and `dbms_audit_logs`.
3. **M6F-3:** Automated isolation/transaction/audit tests on synthetic test leads only (`0` impact on real `23,812` leads) + authenticated browser QA.

## 4. Acceptance Criteria (For Future M6F Implementation)
- Unauthorized roles (`agent`, `operations_manager`, `sales_*`, `client_*`, `vendor_*`) receive `403`.
- Missing CSRF or confirmation text returns `400`.
- Single/purge deletion removes `leads`, `leads_<campaign_code>`, `lead_files`, `lead_activity`, `form_submissions` atomically and logs to `dbms_audit_logs`.
- Real production/baseline `23,812` leads remain untouched during all QA tests.
