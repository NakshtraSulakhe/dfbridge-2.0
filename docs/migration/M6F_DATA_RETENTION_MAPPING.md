# M6F Data Retention & Recovery Mapping

## 1. Legacy Retention Behavior
- **Soft Delete:** Not implemented in legacy PHP (`leads` has no `deleted_at` or `is_deleted` column).
- **Archive / Restore:** Not implemented in legacy PHP — both `leads-purge.php` and `deleteSingleLead()` execute irreversible `DELETE FROM` SQL statements.
- **Recovery:** Only possible from external MySQL backups if executed.

## 2. Impact on Duplicate, Suppression & Downstream Systems
| Downstream Area | Legacy Behavior After Deletion |
|---|---|
| Duplicate check (`findDuplicateLeads`) | Deleted leads are no longer matched (because `leads` rows are removed). |
| 90-day Delivered-domain suppression (`findClientDomainSuppressionLead`) | Deleted delivered leads no longer trigger 90-day domain suppression. |
| Campaign target progress & CPL (`getSalesRevenueProgress`) | Lead counts drop immediately because `leads` rows are removed. |
| QA & Transcripts (`qa_audit_logs`, `call_transcripts`, `call_qa_analysis`) | Left orphaned in DB with dangling `lead_id` / `recording_id`. |
| Incentives & Revenue (`M8`, `M9`) | Historical payout snapshots remain, but live lead-level recalculations lose deleted leads. |
