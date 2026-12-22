# Lead Persistence Mapping (M6A)

All persistence runs inside `withTransaction` (`mysql2/promise`) guarded by `GET_LOCK('df_lead_dup_<campaignId>', 10)` to prevent concurrent duplicate-limit bypasses.

| Target Table | Key Columns Written | Legacy Source Parity |
|---|---|---|
| `leads` | `lead_id` (`LD<YYYYMMDD><6HEX>`), `campaign_id`, `campaign_name`, `agent_id`, `agent_name`, `first_name`, `last_name`, `job_title`, `email`, `linkedin_link`, `contact_phone`, `industry`, `company_name`, `company_size`, `country`, `recording_path`, `qa_status='Pending'`, `form_done='Yes'`, `ip_address`, `created_by`, `updated_by`, `created_at_utc`, `updated_at_utc`, `created_at_source='agent_create_utc'`, `timezone_migrated=1`, `lead_comment`, `client_id`, `lead_source`, `assigned_to_user`, `client_delivery_status='Pending'`, `company_domain`, `company_website`, `company_linkedin`, `software_implementation_timeline` | `modules/leads/agent.php` INSERT |
| `form_submissions` | `form_id`, `campaign_id`, `lead_id` (numeric `leads.id`), `submitted_by`, `submitted_at` (`UTC_TIMESTAMP()`), `data_json` | `modules/leads/agent.php` form submission log |
| `leads_<campaign_code>` | `id` (numeric `leads.id`), `campaign_id`, `campaign_code`, `client_id`, `lead_code` (`LD*`), `created_by`, `updated_by`, `qa_status`, `client_delivery_status`, `lead_status`, `ip_address`, `recording_file_path`, `lead_source`, `assigned_to_user`, `agent_id`, `agent_name`, core mapped columns + custom schema columns | `upsertCampaignLeadRow()` |
| `lead_activity` | `lead_id` (numeric `leads.id`), `actor_id`, `action='lead_created'`, `meta_json`, `created_at` | `logLeadActivity('lead_created')` |
| `lead_files` | `lead_id` (numeric `leads.id`), `field_id` (`'call_recording'` or schema `key`), `file_path`, `uploaded_at` | `addLeadRecording()` & `saveLeadFieldFile()` |
