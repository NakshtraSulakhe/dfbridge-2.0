# Lead Workflow & Dependency Map — M6 Phase 0

## Upstream Dependencies
- **M2A (HRMS):** `users` (`agent_id`, `created_by`, `updated_by`, `assigned_to_user`) and `teams`.
- **M4 (Clients):** `clients.id` (`client_id` for 90-day domain suppression).
- **M5 (Campaigns & Forms):** `campaigns`, `campaign_details` (`status`, `start_date`, `end_date`), `campaign_forms`, `forms.schema_json`, `DynamicTableService` (`leads_<campaign_code>`), `team_campaigns`, `operations_campaign_assignments`.

## Downstream Dependents (M7–M9)
- **M7 (QA & AI Transcription):** Consumes `leads` (`qa_status = 'Pending'`), `recording_path` (`call_transcripts`), and updates `qa_status`, `client_delivery_status`, and `leads_<code` via `updateLeadQuality()`.
- **M8 (Performance & Incentives):** Consumes `leads` (`agent_id`, `qa_status = 'Qualified'`, `created_at_utc`) + `campaign_type` points.
- **M9 (Revenue & Invoices):** Consumes `leads` (`client_delivery_status = 'Delivered'`) * `cpl`.
