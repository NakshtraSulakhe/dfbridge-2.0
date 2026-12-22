# Lead Purge Database Impact Mapping

**Database:** `leads` (MySQL, inspected read-only)

| Table | Baseline Rows | PK / Unique | FK to `leads` | Legacy `leads-purge.php` | Legacy `deleteSingleLead()` | Impact / Risk |
|---|---|---|---|---|---|---|
| `leads` | `23812` | `PRIMARY (id)` | — | `DELETE FROM leads` (all) | `DELETE FROM leads WHERE id = ?` | Core lead removed |
| `leads_<code` (100 tables) | Dynamic | `PRIMARY (id)` | None | `DELETE FROM \`$tn\`` (all) | `DELETE FROM \`$ct\` WHERE id = ?` | Synchronized removal |
| `lead_files` | `19383` | `PRIMARY (id)` | None | `DELETE FROM lead_files` (all) | `DELETE FROM lead_files WHERE lead_id = ?` | Attachment metadata removed |
| `lead_activity` | `117428` | `PRIMARY (id)` | None | `DELETE FROM lead_activity` (all) | `DELETE FROM lead_activity WHERE lead_id = ?` | Activity history wiped |
| `form_submissions` | `27433` | `PRIMARY (id)` | None | `DELETE FROM form_submissions` (all) | `DELETE FROM form_submissions WHERE lead_id = ?` | Submission JSON removed |
| `lead_tags` | `1` | `lead_tags_ibfk_1` | **`ON DELETE CASCADE`** | Auto-cascades when `leads` deleted | Auto-cascades when `leads` deleted | Cascades automatically |
| `qa_audit_logs` | `35741` | `PRIMARY (id)` | None | **Left orphaned** | **Left orphaned** | Orphaned `lead_id` references |
| `call_transcripts` | `1` | `PRIMARY (id)` | None (`recording_id`) | **Left orphaned** | **Left orphaned** | Orphaned `recording_id` after `lead_files` wipe |
| `call_qa_analysis` | `1` | `PRIMARY (recording_id)` | None (`recording_id`) | **Left orphaned** | **Left orphaned** | Orphaned `recording_id` after `lead_files` wipe |
| `campaign_delivery_files` | `49` | `PRIMARY (id)` | None (`campaign_id`) | Preserved | Preserved | Campaign delivery packages unaffected |
| `lead_upload_runs` / `rejections` | `262` / `2398` | `PRIMARY (id)` | None | Preserved | Preserved | Bulk upload logs unaffected |
