# Lead Edit Mapping (M6B)

| Rule (`my-leads.php` `edit_lead` / `leads-edit.php`) | M6B Implementation (`LeadsMyService.updateLead`) |
|---|---|
| Who may edit | `admin`, privileged internal roles (`director`, `manager_director`, `operations_*`, `sales_*`), owning `agent`, matching `vendor_admin` (`vendor_id`), or matching `vendor_user` (`vendor_id` + `agent_id`). `client_admin`/`client_sdr` blocked (`403`). |
| Status lock (`my-leads.php` line 486) | Non-admin users may edit ONLY when `qa_status` is `'Pending'` or `'Rework Needed'`. Leads in `'Qualified'`, `'Disqualified'`, `'Rectified'`, or `'Duplicate'` throw `403 ForbiddenException`. |
| Editable core fields | `first_name`, `last_name`, `job_title`, `email`, `linkedin_link`, `contact_phone`, `industry`, `company_linkedin`, `company_name`, `company_website`, `company_size`, `country`, `software_implementation_timeline`, `lead_comment` (`company_domain` re-derived on website/email update). |
| Locked / read-only fields | `id`, `lead_id`, `campaign_id`, `agent_id`, `vendor_id`, `client_id`, `qa_status`, `client_delivery_status`, `form_done` cannot be altered via agent edit. |
| Validation & persistence | Validates required `first_name`/`last_name`, schema `required` fields, and `valueInAllowedOptions()` for `select`/`radio`; updates `leads`, inserts `form_submissions` snapshot, syncs `leads_<campaign_code>`, replaces/deletes `lead_files`, and logs `lead_updated` in `lead_activity` inside `withTransaction`. |
