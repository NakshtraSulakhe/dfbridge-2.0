# M6F-1 Legacy Parity Gap Register

**Date:** 2026-12-21

| ID | Area | Legacy Behavior vs 2.0 | Severity | Status |
|---|---|---|---|---|
| GAP-M6F1-01 | Persistent Audit Trail | Legacy `deleteSingleLead()` deleted `lead_activity` leaving no durable audit; 2.0 writes `lead_deletion_audit` + `dbms_audit_logs` | Critical | **RESOLVED (Intentional Improvement)** |
| GAP-M6F1-02 | Orphaned QA/Transcript Evidence | Legacy left `qa_audit_logs`, `call_transcripts`, and `call_qa_analysis` unrecorded; 2.0 preserves them and logs retained counts in `lead_deletion_audit` | High | **RESOLVED (Intentional Improvement)** |
| GAP-M6F1-03 | Mandatory Deletion Reason | Legacy required only typed `DELETE`; 2.0 adds mandatory `reason` (3–500 chars) | Medium | **RESOLVED (Intentional Improvement)** |
| GAP-M6F1-04 | Legacy File Protection | 2.0 refuses to unlink files under `uploads/` or `../Demandflowbridge-main/` while parallel-running | High | **RESOLVED (Safety Control)** |
| GAP-M6F1-05 | M6F-2 Scope Boundary Note | `/leads/purge` (`M6F-2`) was implemented in an earlier turn prior to this M6F-1-scoped audit prompt; real global purge was never executed | Governance | **NOTE (Awaiting Confirmation)** |
