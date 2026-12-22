# Lead Export Field & Filter Mapping (M6E Phase 0)

**Source:** `../Demandflowbridge-main/modules/leads/export.php` (lines 71–137, 325–458)

## 1. Filters (`POST` / `GET`)
- `campaign_id`, `agent_id` (privileged internal only), `client_code`, `date_from`, `date_to`, `qa_status`, `client_delivery_status`, `form_done` (fallback `form_filled`), `search`, `columns[]`.

## 2. Base Columns (40 Available Keys)
`lead_id`, `campaign_name`, `campaign_code`, `campaign_status`, `campaign_type`, `campaign_start_date`, `campaign_end_date`, `client_code`, `first_name`, `last_name`, `job_title`, `email`, `contact_phone`, `linkedin_link`, `company_name`, `company_website`, `company_domain`, `company_linkedin`, `industry`, `company_size`, `country`, `software_implementation_timeline`, `lead_source`, `lead_comment`, `agent_name`, `created_by_user`, `email_status`, `email_status_comment`, `email_status_updated_at`, `client_delivery_status`, `qa_status`, `qa_updated_at`, `qa_reviewed_by_name`, `qa_comment`, `qa_client_comment`, `form_done`, `form_filled_time`, `form_submitted_at`, `created_at`, `updated_at`.

## 3. Dynamic Form Columns
- When `campaign_id > 0` (and role is not `operations_manager`), loads `forms.schema_json` keys plus any extra keys found in `form_submissions.data_json`.
- Excludes keys matching `$baseColumnKeysToExclude` to avoid duplicate columns.
- Labels dynamic columns as `Form - <Field Label>`.
