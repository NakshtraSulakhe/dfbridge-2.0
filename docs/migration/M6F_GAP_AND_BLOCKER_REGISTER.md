# M6F Gap & Blocker Register (Phase 0)

**Date:** 2026-12-19

| ID | Area | Legacy Finding / Gap | Severity | Recommendation |
|---|---|---|---|---|
| GAP-M6F-01 | Audit Trail | Legacy `leads-purge.php` and `deleteSingleLead()` write **zero** persistent audit logs (`lead_activity` is itself deleted). | Critical | Always write `dbms_audit_logs` (`module_source = 'm6f_lead_purge'`) with actor ID, IP, target count/IDs, and reason. |
| GAP-M6F-02 | Orphaned QA/Transcript Rows | Legacy deletion leaves `qa_audit_logs`, `call_transcripts`, and `call_qa_analysis` orphaned. | High | Explicitly clean up or archive dependent QA/transcript rows (or block deletion of delivered/invoiced leads unless overridden). |
| GAP-M6F-03 | Global Wipe Risk (`leads-purge.php`) | Legacy `leads-purge.php` has no campaign/date filter — only global `DELETE ALL`. | High | Preserve `leads.purge` gate, require dry-run preview + reason + `DELETE ALL` confirmation, and add optional scoped purge (campaign/date) if approved. |
| GAP-M6F-04 | Legacy Physical File Protection | Unlinking files inside `../Demandflowbridge-main/uploads/` from 2.0 would disrupt the parallel legacy PHP app. | High | Only unlink files inside 2.0 `storage/lead_files/`; never delete files inside `../Demandflowbridge-main/`. |
| GAP-M6F-05 | No Soft Delete / Restore | Legacy has no soft delete or restore capability. | Medium | Confirm with product owner before implementation whether 2.0 should preserve hard-delete parity or add a soft-delete staging/retention period. |
