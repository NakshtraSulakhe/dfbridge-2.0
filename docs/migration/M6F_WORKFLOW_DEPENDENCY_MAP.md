# M6F Workflow Dependency Map

## 1. Upstream Dependencies (Verified)
- **M1 Auth & RBAC:** `AuthGuard`, `RolesGuard`, `PermissionsGuard`, CSRF protection (`leads.purge`, `leads.purge.page`).
- **M5 Dynamic Tables:** `DynamicTableService.resolveTableName()` to synchronize `DELETE FROM \`leads_<campaign_code>\``.
- **M6A–M6E Lead Storage & Audit:** `LeadStorageService`, `dbms_audit_logs`.

## 2. Downstream Dependencies (Future Milestones)
- **M7 QA & AI Transcription:** `qa_audit_logs`, `call_transcripts`, `call_qa_analysis` — must decide whether purge/delete cascades or retains anonymized audit records.
- **M8 Performance & Incentives / M9 Revenue:** Deleting delivered/qualified leads affects live campaign counts and revenue calculations if not guarded against delivered/invoiced leads.
