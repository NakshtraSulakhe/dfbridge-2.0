# M6F-1 Single-Lead Delete Data Integrity

**Date:** 2026-12-19

- All M6F-1 tests executed exclusively against synthetic `M6F1_*` lead records and temporary files inside `storage/lead_files/recordings/`, cleaned up in `after()`.
- Verified `qa_audit_logs` retention (`retainedCounts.qa_audit_logs = 1`) and `lead_deletion_audit` survival after `lead_activity` deletion.
- Baseline production-like counts remain untouched (`leads: 23812`, `campaign_delivery_files: 49`, `lead_files: 19383`, `lead_activity: 117428`, `form_submissions: 27433`).
