# M6F-2 Global Purge Gap Register

**Date:** 2026-12-21

| ID | Area | Description | Severity | Status |
|---|---|---|---|---|
| GAP-M6F2-01 | Real Global Purge Execution | Intentionally **NOT EXECUTED** against `23,812` baseline leads; verified on isolated `m6f2_syn_*` schema | Policy | **VERIFIED (Safe)** |
| GAP-M6F2-02 | Persistent Audit & QA Retention | Legacy `leads-purge.php` wiped `lead_activity` with no audit and left QA/transcripts unrecorded; 2.0 writes `lead_deletion_audit` and retains QA/transcripts | Critical | **RESOLVED** |
