# M6F Legacy Parity Gap Register

**Date:** 2026-12-19

| ID | Area | Description | Severity | Status |
|---|---|---|---|---|
| GAP-M6F-01 | Persistent Audit Trail | Legacy `leads-purge.php` & `deleteSingleLead()` wrote no surviving audit log; 2.0 writes `lead_deletion_audit` + `dbms_audit_logs` | Critical | **RESOLVED** |
| GAP-M6F-02 | Orphaned QA/Transcript Rows | Legacy deletion left `qa_audit_logs`, `call_transcripts`, and `call_qa_analysis` dangling; 2.0 retains them explicitly and records counts in `lead_deletion_audit` | High | **RESOLVED** |
| GAP-M6F-03 | Global Purge Safety | Legacy had no dry-run preview, drift protection, concurrency lock, or mandatory reason; 2.0 adds SHA-256 `previewSnapshotHash`, `GET_LOCK`, reason, and two-step confirmation | High | **RESOLVED** |
| GAP-M6F-04 | Legacy Physical File Protection | 2.0 unlinks only verified regular files inside `storage/lead_files/` (blocks traversal, escaping symlinks, and `uploads/` / `Demandflowbridge-main` paths) | High | **RESOLVED** |
| GAP-M6F-05 | M6F Authenticated Browser QA | Verified read-only on `/leads/purge` (`8/8` viewports, Light/Dark, gating) & `/leads/12468665` (Delete Lead modal opened & cancelled) | QA | **RESOLVED** |
| GAP-M6F-06 | Real Global Purge Execution | Intentionally **NOT EXECUTED** against the `23,812` baseline leads; verified on isolated synthetic schema `m6f2_syn_*` | Policy | **VERIFIED (Safe)** |
