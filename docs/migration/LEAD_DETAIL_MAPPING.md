# Lead Detail Mapping (M6B)

| Legacy Section (`lead-details.php` / `get_lead_details.php`) | `/leads/[id]` & `GET /api/v1/leads/:id` | Parity & Security Rule |
|---|---|---|
| Lead identity & QA/Delivery badges | `lead.lead_id`, `qa_status`, `client_delivery_status`, `form_done`, `agent_name` | `canUserAccessLead()` enforced server-side |
| Contact & Company fields | `first_name`, `last_name`, `job_title`, `email`, `contact_phone`, `linkedin_link`, `company_name`, `company_size`, `industry`, `country`, `company_website`, `company_linkedin`, `software_implementation_timeline`, `lead_comment` | Read-only display or inline edit when `can_edit` |
| Campaign dynamic table & submission | `dynamic_data` (`leads_<campaign_code>`) + `form.fields` + `submission.data` | Table name resolved via `DynamicTableService.resolveTableName(campaign_id)` (never from browser input) |
| Attachments & call recordings | `files[]` (`id`, `field_id`, `is_recording`, `uploaded_at`, `download_url`) | Physical `file_path` never exposed; downloads served via `/api/v1/leads/files/:id` |
| Lead activity timeline | `activities[]` (`lead_activity` + `users`) | Visible only to non-client privileged internal & QA roles (`lead-details.php` line 70 parity) |
