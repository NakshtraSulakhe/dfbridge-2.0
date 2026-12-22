# Lead Migration Gap Analysis — M6 Phase 0

| Area | Legacy State (`leads` + PHP) | Current 2.0 State | Action for M6 |
|---|---|---|---|
| **Lead Entry (`/leads/entry`)** | `agent.php` (1092 lines), `form-filler.php` | Not implemented (only M5 `DynamicTableService` exists) | Build `LeadsModule` (`POST /leads`), dynamic form renderer, recording upload, dual-write to `leads`, `form_submissions`, and `leads_<code` |
| **My Leads (`/leads/my`)** | `my-leads.php` (574 lines) | Not implemented | Build agent/vendor-scoped list + edit workflow with strict `agent_id`/`vendor_id` IDOR guards |
| **Manage Leads (`/leads`)** | `leads-edit.php` (1329 lines) | Not implemented | Build filterable, sortable, paginated (`perPage=25`) lead directory + detail/edit/export |
| **Duplicate & 90-Day Suppression** | `dfDuplicateValidateInput()`, `findClientDomainSuppressionLead()`, `check_duplicates.php` | Not implemented | Port exact per-field `accepted_duplicates` check, 90-day `Delivered` domain suppression, and live check endpoint |
| **Bulk Upload (`/leads/bulk-upload`)** | `bulk-upload.php` (`262` runs, `2,398` rejections) | BullMQ `lead-imports` queue registered in M1 | Build template generator, CSV/XLSX parser, BullMQ worker processor, and `lead_upload_runs`/`lead_upload_rejections` tracking |
